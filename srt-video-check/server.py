#!/usr/bin/env python3
"""
武林外传 Script & Subtitle Studio Backend Server

Serves the built React + Tailwind v4 Studio UI (`dist/`), local episode videos
(with HTTP Range support), and full JSON APIs for:
  - Episode progress catalog (all 80 episodes)
  - Workflow A: Raw OCR TSV clustering, raw-vs-clean diffing, clean SRT save
  - Workflow B: Recursive SRT <-> Screenplay matching, alignment audit &
    6-point Verification Gate, atomic clean_match/ save with SRT parity
  - Lockstep 4-file screenplay editing with JSON schema validation
  - Unified Timestamped Screenplay JSON generation & export

Usage:
    .venv/bin/python srt-video-check/server.py --port 8765
"""

import argparse
import copy
import difflib
import glob
import json
import mimetypes
import os
import re
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

try:
    import zhconv
except ImportError:
    zhconv = None

try:
    import jsonschema
    from jsonschema import ValidationError, validate as jsonschema_validate
except ImportError:
    jsonschema = None
    ValidationError = Exception
    jsonschema_validate = None


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(SCRIPT_DIR, "dist")
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
VIDEO_DIR = os.path.join(REPO_ROOT, "video")
VIDEO_META_PATH = os.path.join(VIDEO_DIR, "video_meta.json")
EPISODES_DIR = os.path.join(REPO_ROOT, "content-output", "episodes")
AUDITED_SCRIPTS_PATH = os.path.join(
    REPO_ROOT, "content-source", "community-scripts-audited.txt"
)

# In-memory cache for clustered subtitles.tsv keyed by ep -> (mtime, result)
_RAW_CLUSTER_CACHE = {}

LINE_TAG_RE = re.compile(r"\s*\[(ep\d+-s\d+-l\d+)\]\s*$")
CLEAN_PUNCT_RE = re.compile(r'[（）—().,!?;:，。！？；：、…~【】…‘’“”""\'\']')


# ---------------------------------------------------------------------------
# Authoritative Scene JSON Schemas (from src/utils/parser.py)
# ---------------------------------------------------------------------------

NORMAL_SCENE_SCHEMA = {
    "type": "object",
    "required": ["type", "rawDescription", "location", "timeOfDay", "performances"],
    "properties": {
        "type": {"type": "string", "enum": ["normal"]},
        "rawDescription": {"type": "string"},
        "location": {"type": "string"},
        "timeOfDay": {"type": ["string", "null"]},
        "context": {"type": ["string", "null"]},
        "performances": {
            "type": "array",
            "items": {
                "type": "object",
                "oneOf": [
                    {
                        "type": "object",
                        "required": ["type", "description"],
                        "properties": {
                            "type": {"type": "string", "enum": ["action"]},
                            "description": {"type": "string"},
                        },
                        "additionalProperties": False,
                    },
                    {
                        "type": "object",
                        "required": ["type", "speaker", "performances"],
                        "properties": {
                            "type": {"type": "string", "enum": ["dialog"]},
                            "speaker": {"type": "string"},
                            "performances": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "oneOf": [
                                        {
                                            "type": "object",
                                            "required": ["type", "line"],
                                            "properties": {
                                                "type": {"type": "string", "enum": ["line"]},
                                                "line": {"type": "string"},
                                            },
                                            "additionalProperties": False,
                                        },
                                        {
                                            "type": "object",
                                            "required": ["type", "description"],
                                            "properties": {
                                                "type": {
                                                    "type": "string",
                                                    "enum": ["speaker-action"],
                                                },
                                                "description": {"type": "string"},
                                            },
                                            "additionalProperties": False,
                                        },
                                        {
                                            "type": "object",
                                            "required": [
                                                "type",
                                                "reactor",
                                                "description",
                                            ],
                                            "properties": {
                                                "type": {
                                                    "type": "string",
                                                    "enum": ["reaction"],
                                                },
                                                "reactor": {"type": "string"},
                                                "description": {"type": "string"},
                                            },
                                            "additionalProperties": False,
                                        },
                                    ],
                                },
                                "minItems": 1,
                            },
                        },
                        "additionalProperties": False,
                    },
                ],
            },
            "minItems": 1,
        },
    },
    "additionalProperties": False,
}

CUTSCENE_SCHEMA = {
    "type": "object",
    "required": ["type", "rawDescription", "cutSceneName"],
    "properties": {
        "type": {"type": "string", "enum": ["cutscene"]},
        "rawDescription": {"type": "string"},
        "cutSceneName": {"type": "string"},
        "plot": {"type": "string"},
    },
    "additionalProperties": False,
}


def validate_scene_dict(scene_dict):
    if jsonschema_validate is None:
        return True, None
    # Strip runtime-added fields (sceneNumber) before schema check
    check_obj = {k: v for k, v in scene_dict.items() if k != "sceneNumber"}
    try:
        jsonschema_validate(instance=check_obj, schema=NORMAL_SCENE_SCHEMA)
        return True, None
    except ValidationError as normal_err:
        try:
            jsonschema_validate(instance=check_obj, schema=CUTSCENE_SCHEMA)
            return True, None
        except ValidationError:
            return False, normal_err.message


# ---------------------------------------------------------------------------
# Time & SRT Utilities
# ---------------------------------------------------------------------------

def ms_to_srt_time(ms: int) -> str:
    ms = max(0, int(round(ms)))
    hours = ms // 3_600_000
    ms %= 3_600_000
    minutes = ms // 60_000
    ms %= 60_000
    seconds = ms // 1_000
    milliseconds = ms % 1_000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def srt_time_to_ms(ts: str) -> int:
    hours, minutes, sec_ms = ts.strip().split(":")
    seconds, millis = sec_ms.split(",")
    return (
        int(hours) * 3_600_000
        + int(minutes) * 60_000
        + int(seconds) * 1_000
        + int(millis)
    )


def split_line_tag(text: str):
    m = LINE_TAG_RE.search(text)
    if m:
        return text[: m.start()].strip(), m.group(1)
    return text.strip(), None


def parse_srt_text(content: str, parse_tags: bool = False):
    normalized = content.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not normalized:
        return []
    blocks = re.split(r"\n{2,}", normalized)
    entries = []
    for block in blocks:
        lines = [line for line in block.split("\n") if line != ""]
        if len(lines) < 2:
            continue
        tc_idx = -1
        for i in range(len(lines)):
            if " --> " in lines[i]:
                tc_idx = i
                break
        if tc_idx == -1:
            continue
        start_s, end_s = lines[tc_idx].split(" --> ", 1)
        try:
            start_ms = srt_time_to_ms(start_s)
            end_ms = srt_time_to_ms(end_s)
        except Exception:
            continue
        raw_text = "\n".join(lines[tc_idx + 1 :]).strip()
        entry = {
            "index": len(entries) + 1,
            "startMs": start_ms,
            "endMs": end_ms,
            "startTime": ms_to_srt_time(start_ms),
            "endTime": ms_to_srt_time(end_ms),
            "text": raw_text,
        }
        if parse_tags:
            clean_txt, lid = split_line_tag(raw_text)
            entry["text"] = clean_txt
            entry["lineId"] = lid
        entries.append(entry)
    return entries


def format_srt(entries, include_line_id: bool = False) -> str:
    blocks = []
    for i, item in enumerate(entries, start=1):
        start_ms = int(round(item["startMs"]))
        end_ms = int(round(item["endMs"]))
        text = str(item.get("text", "")).strip()
        # Strip any accidental inline tag first so we never double-tag
        clean_txt, inline_lid = split_line_tag(text)
        lid = item.get("lineId") or inline_lid
        if include_line_id and lid:
            rendered = f"{clean_txt} [{lid}]"
        else:
            rendered = clean_txt
        blocks.append(
            f"{i}\n{ms_to_srt_time(start_ms)} --> {ms_to_srt_time(end_ms)}\n{rendered}\n"
        )
    return "\n".join(blocks)


def merge_adjacent_subtitles(entries, tolerance_ms: int = 1000):
    non_empty = [e for e in entries if str(e.get("text", "")).strip()]
    merged = []
    i = 0
    while i < len(non_empty):
        cur = dict(non_empty[i])
        cur["text"] = str(cur["text"]).strip()
        while i + 1 < len(non_empty):
            nxt = non_empty[i + 1]
            nxt_text = str(nxt.get("text", "")).strip()
            if (
                cur["text"] == nxt_text
                and abs(int(nxt["startMs"]) - int(cur["endMs"])) <= tolerance_ms
            ):
                cur["endMs"] = int(nxt["endMs"])
                cur["endTime"] = ms_to_srt_time(cur["endMs"])
                i += 1
            else:
                break
        merged.append(cur)
        i += 1
    for idx, item in enumerate(merged, start=1):
        item["index"] = idx
        item["startTime"] = ms_to_srt_time(item["startMs"])
        item["endTime"] = ms_to_srt_time(item["endMs"])
    return merged


def atomic_write(path: str, content: str):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(content)
    os.replace(tmp, path)


# ---------------------------------------------------------------------------
# Raw OCR TSV Clustering & Raw-vs-Clean Diff
# ---------------------------------------------------------------------------

def cluster_episode_tsv(ep: int, similarity_threshold: float = 0.8):
    tsv_path = os.path.join(EPISODES_DIR, str(ep), "subtitles.tsv")
    if not os.path.exists(tsv_path):
        return None
    mtime = os.path.getmtime(tsv_path)
    cached = _RAW_CLUSTER_CACHE.get(ep)
    if cached and cached[0] == mtime:
        return cached[1]

    rows = []
    zh_cache = {}
    with open(tsv_path, encoding="utf-8") as f:
        for line in f:
            parts = line.rstrip("\r\n").split("\t")
            if len(parts) < 4:
                continue
            raw_text = parts[1].strip()
            if not raw_text or raw_text in ("None", "none", "nan", "text"):
                try:
                    t_ms = int(parts[3])
                except Exception:
                    continue
                rows.append((t_ms, ""))
                continue
            try:
                t_ms = int(parts[3])
            except Exception:
                continue
            cleaned = zh_cache.get(raw_text)
            if cleaned is None:
                c = re.sub(r"[^\w\s]", "", raw_text)
                if zhconv is not None:
                    c = zhconv.convert(c, "zh-cn")
                cleaned = c.replace('"', "").replace("'", "").strip()
                zh_cache[raw_text] = cleaned
            rows.append((t_ms, cleaned))

    rows.sort(key=lambda r: r[0])
    clusters = []
    cur = None
    for t_ms, txt in rows:
        if not txt or txt.lower() in ("none", "nan"):
            if cur is not None:
                clusters.append(cur)
                cur = None
            continue
        if cur is None:
            cur = {"text": txt, "text_list": [txt], "start_ms": t_ms, "end_ms": t_ms}
        elif (
            cur["text"] == txt
            or difflib.SequenceMatcher(None, cur["text"], txt).ratio()
            >= similarity_threshold
        ):
            cur["end_ms"] = t_ms
            cur["text_list"].append(txt)
        else:
            clusters.append(cur)
            cur = {"text": txt, "text_list": [txt], "start_ms": t_ms, "end_ms": t_ms}
    if cur is not None:
        clusters.append(cur)

    result = []
    for idx, c in enumerate(clusters, start=1):
        mode_text = max(c["text_list"], key=c["text_list"].count)
        start_ms = c["start_ms"]
        end_ms = c["end_ms"] + 40
        result.append(
            {
                "index": idx,
                "startMs": start_ms,
                "endMs": end_ms,
                "startTime": ms_to_srt_time(start_ms),
                "endTime": ms_to_srt_time(end_ms),
                "text": mode_text,
                "frames": len(c["text_list"]),
            }
        )
    _RAW_CLUSTER_CACHE[ep] = (mtime, result)
    return result


def compute_raw_vs_clean_diff(raw_clusters, clean_entries):
    if raw_clusters is None or clean_entries is None:
        return None

    clean_matches = {i: [] for i in range(len(clean_entries))}
    deleted_clusters = []

    for rc in raw_clusters:
        overlaps = []
        for ci, ce in enumerate(clean_entries):
            ov_start = max(rc["startMs"], ce["startMs"])
            ov_end = min(rc["endMs"], ce["endMs"])
            overlap = ov_end - ov_start
            if overlap > 0 or (
                abs(rc["startMs"] - ce["startMs"]) <= 120
                and abs(rc["endMs"] - ce["endMs"]) <= 120
            ):
                overlaps.append((overlap, ci))
        if not overlaps:
            deleted_clusters.append(rc)
        else:
            overlaps.sort(reverse=True)
            best_ci = overlaps[0][1]
            clean_matches[best_ci].append(rc)

    clean_diff = {}
    counts = {"unchanged": 0, "modified": 0, "merged": 0, "added": 0}

    for ci, ce in enumerate(clean_entries):
        matched = clean_matches[ci]
        if not matched:
            counts["added"] += 1
            clean_diff[str(ci)] = {"status": "added", "rawTexts": [], "rawCount": 0}
        else:
            raw_texts = [m["text"] for m in matched]
            unique_raw = list(dict.fromkeys(raw_texts))
            if len(matched) == 1 and raw_texts[0].strip() == ce["text"].strip():
                status = "unchanged"
                counts["unchanged"] += 1
            elif len(matched) > 1 and all(
                t.strip() == ce["text"].strip() for t in raw_texts
            ):
                status = "merged"
                counts["merged"] += 1
            else:
                status = "modified"
                counts["modified"] += 1
            clean_diff[str(ci)] = {
                "status": status,
                "rawTexts": unique_raw,
                "rawCount": len(matched),
                "rawStartMs": matched[0]["startMs"],
                "rawEndMs": matched[-1]["endMs"],
            }

    return {
        "summary": {
            "rawCount": len(raw_clusters),
            "cleanCount": len(clean_entries),
            "unchanged": counts["unchanged"],
            "modified": counts["modified"],
            "merged": counts["merged"],
            "added": counts["added"],
            "deleted": len(deleted_clusters),
        },
        "byCleanIndex": clean_diff,
        "deletedClusters": deleted_clusters,
    }


# ---------------------------------------------------------------------------
# Screenplay Consolidation, Line IDs & Recursive Matcher
# ---------------------------------------------------------------------------

def clean_text_for_match(text: str) -> str:
    text = text.replace('\\"', "")
    parts = CLEAN_PUNCT_RE.split(text)
    parts = [p.strip() for p in parts if p and p.strip()]
    return " ".join(parts).strip()


def get_clean_match_dir(ep: int):
    ep_dir = os.path.join(EPISODES_DIR, str(ep))
    for name in ("clean_match", "clean-match"):
        p = os.path.join(ep_dir, name)
        if os.path.isdir(p):
            return p, name
    return None, None


def get_episode_title(ep: int) -> str:
    script_txt = os.path.join(EPISODES_DIR, str(ep), "script.txt")
    if os.path.exists(script_txt):
        with open(script_txt, encoding="utf-8") as sf:
            return sf.readline().strip()
    return f"Episode {ep}"


def load_raw_scene_files(ep: int):
    scenes_dir = os.path.join(EPISODES_DIR, str(ep), "scenes")
    if not os.path.isdir(scenes_dir):
        return []
    files = glob.glob(os.path.join(scenes_dir, "scene_*.json"))
    files = [f for f in files if not f.endswith(".error.json")]
    files.sort(key=lambda p: int(re.search(r"scene_(\d+)\.json$", p).group(1)))
    scenes = []
    for fpath in files:
        snum = int(re.search(r"scene_(\d+)\.json$", fpath).group(1))
        try:
            with open(fpath, encoding="utf-8") as f:
                sdata = json.load(f)
            scenes.append({"sceneNumber": snum, **sdata})
        except Exception as exc:
            scenes.append(
                {
                    "sceneNumber": snum,
                    "type": "normal",
                    "rawDescription": f"Scene {snum} (JSON parse error: {exc})",
                    "location": "",
                    "timeOfDay": None,
                    "performances": [],
                    "_parseError": str(exc),
                }
            )
    return scenes


def generate_script_with_ids(ep: int, scenes_list=None):
    if scenes_list is None:
        scenes_list = load_raw_scene_files(ep)
    script_w_id = {
        "name": get_episode_title(ep),
        "episodeNumber": ep,
        "scenes": [],
    }
    for scene_idx, scene in enumerate(scenes_list, 1):
        scene_copy = copy.deepcopy(scene)
        scene_copy["sceneNumber"] = scene.get("sceneNumber", scene_idx)
        snum = scene_copy["sceneNumber"]
        line_idx = 1
        for perf in scene_copy.get("performances", []):
            if perf.get("type") == "dialog":
                for dp in perf.get("performances", []):
                    if dp.get("type") == "line":
                        dp["lineId"] = f"ep{ep}-s{snum}-l{line_idx}"
                        dp["textToMatch"] = clean_text_for_match(dp.get("line", ""))
                        line_idx += 1
        script_w_id["scenes"].append(scene_copy)
    return script_w_id


def load_script_with_ids(ep: int, prefer_live_scenes: bool = False):
    cm_dir, _ = get_clean_match_dir(ep)
    cm_script = os.path.join(cm_dir, "script_w_id.json") if cm_dir else None
    if not prefer_live_scenes and cm_script and os.path.exists(cm_script):
        with open(cm_script, encoding="utf-8") as f:
            data = json.load(f)
        # Ensure every scene has sceneNumber and every line has textToMatch
        for s_idx, scene in enumerate(data.get("scenes", []), 1):
            scene.setdefault("sceneNumber", s_idx)
            snum = scene["sceneNumber"]
            l_idx = 1
            for perf in scene.get("performances", []):
                if perf.get("type") == "dialog":
                    for dp in perf.get("performances", []):
                        if dp.get("type") == "line":
                            dp.setdefault("lineId", f"ep{ep}-s{snum}-l{l_idx}")
                            dp.setdefault(
                                "textToMatch", clean_text_for_match(dp.get("line", ""))
                            )
                            l_idx += 1
        return data
    return generate_script_with_ids(ep)


def extract_flat_script_lines(script_w_id):
    lines = []
    for scene in script_w_id.get("scenes", []):
        snum = scene.get("sceneNumber", 0)
        for p_idx, perf in enumerate(scene.get("performances", [])):
            if perf.get("type") == "dialog":
                speaker = perf.get("speaker", "")
                for dp_idx, dp in enumerate(perf.get("performances", [])):
                    if dp.get("type") == "line" and "lineId" in dp:
                        lines.append(
                            {
                                "lineId": dp["lineId"],
                                "line": dp.get("line", ""),
                                "textToMatch": dp.get(
                                    "textToMatch",
                                    clean_text_for_match(dp.get("line", "")),
                                ),
                                "speaker": speaker,
                                "sceneNumber": snum,
                                "perfIndex": p_idx,
                                "dialogPerfIndex": dp_idx,
                            }
                        )
    return lines


def compute_char_coverage(srt_text: str, text_to_match: str) -> float:
    a = re.sub(r"\s+", "", srt_text or "")
    b = re.sub(r"\s+", "", text_to_match or "")
    if not a:
        return 0.0
    if not b:
        return 0.0
    sm = difflib.SequenceMatcher(None, a, b)
    matched_chars = sum(block.size for block in sm.get_matching_blocks())
    return round(matched_chars / len(a), 4)


def _ordered_char_match(srt_text: str, script_text: str) -> float:
    if not srt_text or not script_text:
        return 0.0
    n, m = len(srt_text), len(script_text)
    prev = [0] * (m + 1)
    for i in range(1, n + 1):
        ch = srt_text[i - 1]
        cur = [0] * (m + 1)
        for j in range(1, m + 1):
            if ch == script_text[j - 1]:
                cur[j] = prev[j - 1] + 1
            else:
                cur[j] = prev[j] if prev[j] >= cur[j - 1] else cur[j - 1]
        prev = cur
    return prev[m] / n


def _match_range(srt_lines, script_lines, s_lo, s_hi, sc_lo, sc_hi):
    matches = {}
    for si in range(s_lo, s_hi):
        txt = srt_lines[si]["text"]
        if not txt.strip():
            continue
        best_idx = -1
        best_score = 0.0
        for sci in range(sc_lo, sc_hi):
            t2m = script_lines[sci]["textToMatch"]
            ocm = _ordered_char_match(txt, t2m)
            std = difflib.SequenceMatcher(None, txt, t2m).ratio()
            score = ocm * 0.7 + std * 0.3
            if score > best_score:
                best_score = score
                best_idx = sci
        if best_score > 0.3:
            matches[si] = best_idx
    return matches


def _match_recursive(srt_lines, script_lines, s_lo, s_hi, sc_lo, sc_hi):
    if s_lo >= s_hi or sc_lo >= sc_hi:
        return {}
    if (s_hi - s_lo) <= 10 or (sc_hi - sc_lo) <= 10:
        return _match_range(srt_lines, script_lines, s_lo, s_hi, sc_lo, sc_hi)

    longest_idx = max(range(s_lo, s_hi), key=lambda i: len(srt_lines[i]["text"]))
    txt = srt_lines[longest_idx]["text"]
    best_idx = -1
    best_score = 0.0
    for sci in range(sc_lo, sc_hi):
        t2m = script_lines[sci]["textToMatch"]
        ocm = _ordered_char_match(txt, t2m)
        std = difflib.SequenceMatcher(None, txt, t2m).ratio()
        score = ocm * 0.7 + std * 0.3
        if score > best_score:
            best_score = score
            best_idx = sci

    if best_idx == -1 or best_score <= 0.3:
        mid = (s_lo + s_hi) // 2
        m1 = _match_recursive(srt_lines, script_lines, s_lo, mid, sc_lo, sc_hi)
        next_sc_lo = max(m1.values()) if m1 else sc_lo
        m2 = _match_recursive(srt_lines, script_lines, mid, s_hi, next_sc_lo, sc_hi)
        m1.update(m2)
        return m1

    matches = {longest_idx: best_idx}
    if longest_idx > s_lo:
        matches.update(
            _match_recursive(srt_lines, script_lines, s_lo, longest_idx, sc_lo, best_idx + 1)
        )
    if longest_idx < s_hi - 1:
        matches.update(
            _match_recursive(srt_lines, script_lines, longest_idx + 1, s_hi, best_idx, sc_hi)
        )
    return matches


def run_auto_match(srt_entries, script_w_id):
    flat_lines = extract_flat_script_lines(script_w_id)
    if not srt_entries or not flat_lines:
        return [dict(e, lineId=e.get("lineId")) for e in srt_entries]
    mapping = _match_recursive(
        srt_entries, flat_lines, 0, len(srt_entries), 0, len(flat_lines)
    )
    out = []
    for idx, e in enumerate(srt_entries):
        item = dict(e)
        sc_idx = mapping.get(idx)
        item["lineId"] = flat_lines[sc_idx]["lineId"] if sc_idx is not None else None
        out.append(item)
    return out


# ---------------------------------------------------------------------------
# Alignment + Timestamped Screenplay Builder & 6-Check Verification Gate
# ---------------------------------------------------------------------------

def build_alignment_payload(ep: int, override_subtitles=None, prefer_live_scenes: bool = False):
    ep_dir = os.path.join(EPISODES_DIR, str(ep))
    cm_dir, cm_name = get_clean_match_dir(ep)
    matched_srt_path = (
        os.path.join(cm_dir, "subtitles_with_id.srt") if cm_dir else None
    )
    clean_srt_path = os.path.join(ep_dir, "subtitles.srt")

    has_clean_match = bool(matched_srt_path and os.path.exists(matched_srt_path))
    has_clean_srt = os.path.exists(clean_srt_path)

    if override_subtitles is not None:
        raw_subs = [dict(s) for s in override_subtitles]
        source_kind = "override"
    elif has_clean_match:
        with open(matched_srt_path, encoding="utf-8") as f:
            raw_subs = parse_srt_text(f.read(), parse_tags=True)
        source_kind = "matched"
    elif has_clean_srt:
        with open(clean_srt_path, encoding="utf-8") as f:
            raw_subs = parse_srt_text(f.read(), parse_tags=True)
        source_kind = "clean"
    else:
        clusters = cluster_episode_tsv(ep) or []
        raw_subs = [dict(c, lineId=None) for c in clusters]
        source_kind = "raw" if clusters else "none"

    script_w_id = load_script_with_ids(ep, prefer_live_scenes=prefer_live_scenes)
    flat_lines = extract_flat_script_lines(script_w_id)
    line_order = {ln["lineId"]: idx for idx, ln in enumerate(flat_lines)}
    line_lookup = {ln["lineId"]: ln for ln in flat_lines}

    # Evaluate SRT entries against screenplay lines
    aligned_subs = []
    subs_by_line = {}
    max_order_seen = -1
    orphan_indices = []
    order_violation_indices = []
    untagged_indices = []
    low_sim_indices = []

    for idx, s in enumerate(raw_subs, start=1):
        clean_txt, inline_lid = split_line_tag(str(s.get("text", "")))
        lid = s.get("lineId") if "lineId" in s else inline_lid
        if lid == "":
            lid = None

        start_ms = int(round(s["startMs"]))
        end_ms = int(round(s["endMs"]))
        entry = {
            "index": idx,
            "startMs": start_ms,
            "endMs": end_ms,
            "startTime": ms_to_srt_time(start_ms),
            "endTime": ms_to_srt_time(end_ms),
            "text": clean_txt,
            "lineId": lid,
            "speaker": None,
            "coverage": None,
            "orphan": False,
            "orderViolation": False,
            "lowSim": False,
        }

        if lid is None:
            untagged_indices.append(idx)
        elif lid not in line_lookup:
            entry["orphan"] = True
            orphan_indices.append(idx)
        else:
            ln = line_lookup[lid]
            entry["speaker"] = ln["speaker"]
            cov = compute_char_coverage(clean_txt, ln["textToMatch"])
            entry["coverage"] = cov
            if cov < 0.75:
                entry["lowSim"] = True
                low_sim_indices.append(idx)
            ord_idx = line_order[lid]
            if ord_idx < max_order_seen:
                entry["orderViolation"] = True
                order_violation_indices.append(idx)
            else:
                max_order_seen = ord_idx
            subs_by_line.setdefault(lid, []).append(entry)

        aligned_subs.append(entry)

    # Validate raw scene files on disk for schema gate
    raw_scene_files = load_raw_scene_files(ep)
    schema_by_scene = {}
    schema_errors = []
    for rs in raw_scene_files:
        snum = rs.get("sceneNumber", 0)
        if "_parseError" in rs:
            schema_by_scene[snum] = (False, rs["_parseError"])
            schema_errors.append({"sceneNumber": snum, "error": rs["_parseError"]})
        else:
            ok, err = validate_scene_dict(rs)
            schema_by_scene[snum] = (ok, err)
            if not ok:
                schema_errors.append({"sceneNumber": snum, "error": err})

    # Compute sandwiched unmatched lines across the episode
    matched_order_indices = [
        line_order[lid] for lid in subs_by_line.keys() if lid in line_order
    ]
    first_matched_ord = min(matched_order_indices) if matched_order_indices else -1
    last_matched_ord = max(matched_order_indices) if matched_order_indices else -1

    # Enrich script scenes with derived timestamps & audit flags
    enriched_scenes = []
    total_script_lines = 0
    matched_script_lines = 0
    sandwiched_line_ids = []

    for scene in script_w_id.get("scenes", []):
        snum = scene.get("sceneNumber", 0)
        sc_copy = copy.deepcopy(scene)
        sc_starts = []
        sc_ends = []
        sc_total = 0
        sc_matched = 0

        for p_idx, perf in enumerate(sc_copy.get("performances", [])):
            perf["perfIndex"] = p_idx
            if perf.get("type") == "dialog":
                for dp_idx, dp in enumerate(perf.get("performances", [])):
                    dp["dialogPerfIndex"] = dp_idx
                    if dp.get("type") == "line":
                        sc_total += 1
                        total_script_lines += 1
                        lid = dp.get("lineId")
                        linked = subs_by_line.get(lid, []) if lid else []
                        if linked:
                            sc_matched += 1
                            matched_script_lines += 1
                            l_start = min(x["startMs"] for x in linked)
                            l_end = max(x["endMs"] for x in linked)
                            sc_starts.append(l_start)
                            sc_ends.append(l_end)
                            dp["startMs"] = l_start
                            dp["endMs"] = l_end
                            dp["startTime"] = ms_to_srt_time(l_start)
                            dp["endTime"] = ms_to_srt_time(l_end)
                            dp["subtitleIndices"] = [x["index"] for x in linked]
                            dp["subtitles"] = [
                                {
                                    "index": x["index"],
                                    "startMs": x["startMs"],
                                    "endMs": x["endMs"],
                                    "startTime": x["startTime"],
                                    "endTime": x["endTime"],
                                    "text": x["text"],
                                    "coverage": x["coverage"],
                                }
                                for x in linked
                            ]
                            dp["sandwichedUnmatched"] = False
                            dp["unmatchedReason"] = None
                            dp["unmatchedSource"] = None
                        else:
                            ord_idx = line_order.get(lid, -1)
                            sandwiched = (
                                first_matched_ord != -1
                                and first_matched_ord < ord_idx < last_matched_ord
                            )
                            reason = dp.get("unmatchedReason")
                            if reason not in ("unsubtitled", "dvd_cut"):
                                reason = None
                            source = dp.get("unmatchedSource")
                            if reason is None:
                                source = None
                            elif source not in ("human", "ai"):
                                source = "human"
                            if sandwiched and lid and reason is None:
                                sandwiched_line_ids.append(lid)
                            dp["startMs"] = None
                            dp["endMs"] = None
                            dp["startTime"] = None
                            dp["endTime"] = None
                            dp["subtitleIndices"] = []
                            dp["subtitles"] = []
                            dp["sandwichedUnmatched"] = sandwiched
                            dp["unmatchedReason"] = reason
                            dp["unmatchedSource"] = source

        sc_copy["totalLines"] = sc_total
        sc_copy["matchedLines"] = sc_matched
        if sc_starts:
            sc_copy["startMs"] = min(sc_starts)
            sc_copy["endMs"] = max(sc_ends)
            sc_copy["startTime"] = ms_to_srt_time(sc_copy["startMs"])
            sc_copy["endTime"] = ms_to_srt_time(sc_copy["endMs"])
        else:
            sc_copy["startMs"] = None
            sc_copy["endMs"] = None
            sc_copy["startTime"] = None
            sc_copy["endTime"] = None
        ok_schema, err_schema = schema_by_scene.get(snum, (True, None))
        sc_copy["schemaValid"] = ok_schema
        sc_copy["schemaError"] = err_schema
        enriched_scenes.append(sc_copy)

    # Check SRT parity with episodes/<ep>/subtitles.srt
    srt_parity = False
    if has_clean_srt:
        with open(clean_srt_path, encoding="utf-8") as f:
            disk_clean_norm = format_srt(parse_srt_text(f.read()), include_line_id=False)
        cur_clean_norm = format_srt(aligned_subs, include_line_id=False)
        srt_parity = disk_clean_norm == cur_clean_norm

    tagged_count = len(aligned_subs) - len(untagged_indices)
    gate = {
        "schemaOk": len(schema_errors) == 0,
        "schemaErrors": schema_errors,
        "zeroOrphans": len(orphan_indices) == 0,
        "orphanIndices": orphan_indices,
        "untaggedCount": len(untagged_indices),
        "untaggedIndices": untagged_indices,
        "monotonic": len(order_violation_indices) == 0,
        "orderViolationIndices": order_violation_indices,
        "lowSimCount": len(low_sim_indices),
        "lowSimIndices": low_sim_indices,
        "sandwichedUnmatchedCount": len(sandwiched_line_ids),
        "sandwichedLineIds": sandwiched_line_ids,
        "srtParity": srt_parity,
        "taggedSubtitles": tagged_count,
        "totalSubtitles": len(aligned_subs),
        "matchedLines": matched_script_lines,
        "totalLines": total_script_lines,
        "lineCoveragePct": round(
            (matched_script_lines / total_script_lines * 100.0)
            if total_script_lines
            else 0.0,
            1,
        ),
        "subtitleCoveragePct": round(
            (tagged_count / len(aligned_subs) * 100.0) if aligned_subs else 0.0, 1
        ),
        "allPassed": (
            len(schema_errors) == 0
            and len(orphan_indices) == 0
            and len(untagged_indices) == 0
            and len(order_violation_indices) == 0
            and srt_parity
            and len(aligned_subs) > 0
        ),
    }

    return {
        "episode": ep,
        "title": script_w_id.get("name", get_episode_title(ep)),
        "sourceKind": source_kind,
        "hasCleanMatch": has_clean_match,
        "cleanMatchDir": cm_name,
        "subtitles": aligned_subs,
        "script": {
            "name": script_w_id.get("name", get_episode_title(ep)),
            "episodeNumber": ep,
            "scenes": enriched_scenes,
        },
        "gate": gate,
    }


def build_clean_timestamped_export(alignment_payload):
    """Build a crisp, production-ready timestamped screenplay JSON."""
    script = alignment_payload["script"]
    out_scenes = []
    for sc in script["scenes"]:
        sc_out = {
            "sceneNumber": sc["sceneNumber"],
            "type": sc.get("type", "normal"),
            "rawDescription": sc.get("rawDescription", ""),
        }
        if sc_out["type"] == "cutscene":
            sc_out["cutSceneName"] = sc.get("cutSceneName", "")
            if sc.get("plot"):
                sc_out["plot"] = sc["plot"]
        else:
            sc_out["location"] = sc.get("location", "")
            sc_out["timeOfDay"] = sc.get("timeOfDay")
            if sc.get("context"):
                sc_out["context"] = sc["context"]
            sc_out["startMs"] = sc.get("startMs")
            sc_out["endMs"] = sc.get("endMs")
            sc_out["startTime"] = sc.get("startTime")
            sc_out["endTime"] = sc.get("endTime")
            perfs_out = []
            for perf in sc.get("performances", []):
                if perf["type"] == "action":
                    perfs_out.append(
                        {"type": "action", "description": perf["description"]}
                    )
                elif perf["type"] == "dialog":
                    d_out = []
                    for dp in perf.get("performances", []):
                        if dp["type"] == "line":
                            line_out = {
                                "type": "line",
                                "lineId": dp.get("lineId"),
                                "line": dp.get("line", ""),
                                "startMs": dp.get("startMs"),
                                "endMs": dp.get("endMs"),
                                "startTime": dp.get("startTime"),
                                "endTime": dp.get("endTime"),
                                "subtitles": [
                                    {
                                        "index": sub["index"],
                                        "startMs": sub["startMs"],
                                        "endMs": sub["endMs"],
                                        "startTime": sub["startTime"],
                                        "endTime": sub["endTime"],
                                        "text": sub["text"],
                                    }
                                    for sub in dp.get("subtitles", [])
                                ],
                            }
                            if dp.get("unmatchedReason") in ("unsubtitled", "dvd_cut"):
                                line_out["unmatchedReason"] = dp["unmatchedReason"]
                                line_out["unmatchedSource"] = (
                                    dp.get("unmatchedSource")
                                    if dp.get("unmatchedSource") in ("human", "ai")
                                    else "human"
                                )
                            d_out.append(line_out)
                        elif dp["type"] == "speaker-action":
                            d_out.append(
                                {
                                    "type": "speaker-action",
                                    "description": dp["description"],
                                }
                            )
                        elif dp["type"] == "reaction":
                            d_out.append(
                                {
                                    "type": "reaction",
                                    "reactor": dp["reactor"],
                                    "description": dp["description"],
                                }
                            )
                    perfs_out.append(
                        {
                            "type": "dialog",
                            "speaker": perf["speaker"],
                            "performances": d_out,
                        }
                    )
            sc_out["performances"] = perfs_out
        out_scenes.append(sc_out)

    return {
        "episodeNumber": script["episodeNumber"],
        "name": script["name"],
        "stats": {
            "totalLines": alignment_payload["gate"]["totalLines"],
            "matchedLines": alignment_payload["gate"]["matchedLines"],
            "lineCoveragePct": alignment_payload["gate"]["lineCoveragePct"],
            "totalSubtitles": alignment_payload["gate"]["totalSubtitles"],
            "taggedSubtitles": alignment_payload["gate"]["taggedSubtitles"],
        },
        "scenes": out_scenes,
    }


# ---------------------------------------------------------------------------
# 4-Layer Lockstep Screenplay Sync
# ---------------------------------------------------------------------------

def edit_screenplay_lockstep(ep: int, payload: dict):
    scene_num = int(payload["sceneNumber"])
    perf_idx = int(payload["perfIndex"])
    dialog_perf_idx = payload.get("dialogPerfIndex")
    if dialog_perf_idx is not None:
        dialog_perf_idx = int(dialog_perf_idx)

    ep_dir = os.path.join(EPISODES_DIR, str(ep))
    scene_json_path = os.path.join(ep_dir, "scenes", f"scene_{scene_num}.json")
    scene_txt_path = os.path.join(ep_dir, "scenes", f"scene_{scene_num}.txt")
    ep_script_txt_path = os.path.join(ep_dir, "script.txt")

    if not os.path.exists(scene_json_path):
        raise ValueError(f"Scene file not found: scene_{scene_num}.json")

    with open(scene_json_path, encoding="utf-8") as f:
        scene_data = json.load(f)

    perfs = scene_data.get("performances", [])
    if perf_idx < 0 or perf_idx >= len(perfs):
        raise ValueError(f"perfIndex {perf_idx} out of range")

    target_perf = perfs[perf_idx]
    old_text_for_txt = None
    new_text_for_txt = None
    old_speaker = None
    new_speaker = None

    if target_perf.get("type") == "action":
        if "description" not in payload:
            raise ValueError("Missing description for action edit")
        old_text_for_txt = target_perf["description"]
        new_text_for_txt = str(payload["description"]).strip()
        target_perf["description"] = new_text_for_txt
    elif target_perf.get("type") == "dialog":
        if "speaker" in payload and payload["speaker"] is not None:
            old_speaker = target_perf.get("speaker", "")
            new_speaker = str(payload["speaker"]).strip()
            target_perf["speaker"] = new_speaker
        if dialog_perf_idx is not None:
            dperfs = target_perf.get("performances", [])
            if dialog_perf_idx < 0 or dialog_perf_idx >= len(dperfs):
                raise ValueError(f"dialogPerfIndex {dialog_perf_idx} out of range")
            dp = dperfs[dialog_perf_idx]
            if dp.get("type") == "line" and "line" in payload:
                old_text_for_txt = dp["line"]
                new_text_for_txt = str(payload["line"]).strip()
                dp["line"] = new_text_for_txt
            elif dp.get("type") == "speaker-action" and "description" in payload:
                old_text_for_txt = dp["description"]
                new_text_for_txt = str(payload["description"]).strip()
                dp["description"] = new_text_for_txt
            elif dp.get("type") == "reaction":
                if "description" in payload:
                    old_text_for_txt = dp["description"]
                    new_text_for_txt = str(payload["description"]).strip()
                    dp["description"] = new_text_for_txt
                if "reactor" in payload:
                    dp["reactor"] = str(payload["reactor"]).strip()
    else:
        raise ValueError(f"Unsupported performance type: {target_perf.get('type')}")

    # Validate updated scene JSON before touching ANY file
    ok, err = validate_scene_dict(scene_data)
    if not ok:
        raise ValueError(f"Scene JSON schema validation failed: {err}")

    # Sync text layers (scene_<n>.txt -> script.txt -> community-scripts-audited.txt)
    synced_files = [os.path.relpath(scene_json_path, REPO_ROOT)]
    txt_warnings = []

    if os.path.exists(scene_txt_path):
        with open(scene_txt_path, encoding="utf-8") as f:
            old_scene_txt = f.read()
        new_scene_txt = old_scene_txt

        # Replace dialogue text (handle possible PDF line-wrap or quote difference)
        if old_text_for_txt and new_text_for_txt is not None and old_text_for_txt != new_text_for_txt:
            if old_text_for_txt in new_scene_txt:
                new_scene_txt = new_scene_txt.replace(old_text_for_txt, new_text_for_txt, 1)
            else:
                # Try matching with Chinese quotes converted back
                alt_old = old_text_for_txt.replace('"', "“", 1).replace('"', "”", 1)
                if alt_old in new_scene_txt:
                    new_scene_txt = new_scene_txt.replace(alt_old, new_text_for_txt, 1)
                else:
                    txt_warnings.append(
                        f"Could not locate exact substring in scene_{scene_num}.txt (likely line-wrapped); updated JSON only for text."
                    )

        if old_speaker and new_speaker and old_speaker != new_speaker:
            sp_old = f"{old_speaker}："
            sp_new = f"{new_speaker}："
            if sp_old in new_scene_txt:
                # Replace occurrence near the edited text if possible
                if new_text_for_txt and f"{sp_old}{new_text_for_txt}" in new_scene_txt:
                    new_scene_txt = new_scene_txt.replace(
                        f"{sp_old}{new_text_for_txt}", f"{sp_new}{new_text_for_txt}", 1
                    )
                else:
                    new_scene_txt = new_scene_txt.replace(sp_old, sp_new, 1)
            else:
                txt_warnings.append(
                    f"Speaker '{old_speaker}：' not found verbatim in scene_{scene_num}.txt."
                )

        if new_scene_txt != old_scene_txt:
            atomic_write(scene_txt_path, new_scene_txt)
            synced_files.append(os.path.relpath(scene_txt_path, REPO_ROOT))

            if os.path.exists(ep_script_txt_path):
                with open(ep_script_txt_path, encoding="utf-8") as f:
                    ep_txt = f.read()
                if old_scene_txt in ep_txt:
                    atomic_write(
                        ep_script_txt_path, ep_txt.replace(old_scene_txt, new_scene_txt, 1)
                    )
                    synced_files.append(os.path.relpath(ep_script_txt_path, REPO_ROOT))
                else:
                    txt_warnings.append("Scene block mismatch in episodes/<ep>/script.txt.")

            if os.path.exists(AUDITED_SCRIPTS_PATH):
                with open(AUDITED_SCRIPTS_PATH, encoding="utf-8") as f:
                    audited_txt = f.read()
                if old_scene_txt in audited_txt:
                    atomic_write(
                        AUDITED_SCRIPTS_PATH,
                        audited_txt.replace(old_scene_txt, new_scene_txt, 1),
                    )
                    synced_files.append(
                        os.path.relpath(AUDITED_SCRIPTS_PATH, REPO_ROOT)
                    )
                else:
                    txt_warnings.append(
                        "Scene block mismatch in community-scripts-audited.txt."
                    )

    # Write validated scene_<n>.json
    atomic_write(scene_json_path, json.dumps(scene_data, indent=2, ensure_ascii=False) + "\n")

    # Regenerate script.json and (if exists) clean_match/script_w_id.json
    scenes_all = load_raw_scene_files(ep)
    consolidated = {
        "name": get_episode_title(ep),
        "episodeNumber": ep,
        "scenes": scenes_all,
    }
    script_json_path = os.path.join(ep_dir, "script.json")
    atomic_write(
        script_json_path, json.dumps(consolidated, indent=2, ensure_ascii=False) + "\n"
    )
    synced_files.append(os.path.relpath(script_json_path, REPO_ROOT))

    script_w_id = generate_script_with_ids(ep, scenes_all)
    cm_dir, _ = get_clean_match_dir(ep)
    if cm_dir and os.path.exists(os.path.join(cm_dir, "script_w_id.json")):
        cm_script_path = os.path.join(cm_dir, "script_w_id.json")
        atomic_write(
            cm_script_path, json.dumps(script_w_id, indent=2, ensure_ascii=False) + "\n"
        )
        synced_files.append(os.path.relpath(cm_script_path, REPO_ROOT))

    return synced_files, txt_warnings


# ---------------------------------------------------------------------------
# Episode Catalog
# ---------------------------------------------------------------------------

def list_episodes():
    with open(VIDEO_META_PATH, encoding="utf-8") as f:
        meta = json.load(f)

    episodes = []
    for item in meta:
        ep = int(item["episode_number"])
        ep_dir = os.path.join(EPISODES_DIR, str(ep))
        title = get_episode_title(ep)

        video_file = os.path.basename(item["local_path"])
        has_video = os.path.exists(os.path.join(VIDEO_DIR, video_file))
        has_tsv = os.path.exists(os.path.join(ep_dir, "subtitles.tsv"))
        srt_path = os.path.join(ep_dir, "subtitles.srt")
        has_srt = os.path.exists(srt_path)

        scenes_dir = os.path.join(ep_dir, "scenes")
        scene_files = (
            [
                p
                for p in glob.glob(os.path.join(scenes_dir, "scene_*.json"))
                if not p.endswith(".error.json")
            ]
            if os.path.isdir(scenes_dir)
            else []
        )
        has_script = len(scene_files) > 0

        cm_dir, cm_name = get_clean_match_dir(ep)
        matched_srt_path = (
            os.path.join(cm_dir, "subtitles_with_id.srt") if cm_dir else None
        )
        has_matched = bool(matched_srt_path and os.path.exists(matched_srt_path))
        has_timestamped = bool(
            cm_dir and os.path.exists(os.path.join(cm_dir, "script_timestamped.json"))
        )

        srt_count = 0
        if has_srt:
            with open(srt_path, encoding="utf-8") as sf:
                srt_count = len(parse_srt_text(sf.read()))

        matched_srt_count = 0
        tagged_srt_count = 0
        missing_srt_tags = 0
        total_script_lines = 0
        unmatched_untagged_lines = 0
        unsubtitled_lines = 0
        dvd_cut_lines = 0
        ai_tagged_lines = 0
        if has_matched:
            with open(matched_srt_path, encoding="utf-8") as mf:
                m_subs = parse_srt_text(mf.read(), parse_tags=True)
            matched_srt_count = len(m_subs)
            matched_line_ids = set()
            for x in m_subs:
                lid = x.get("lineId")
                if lid:
                    tagged_srt_count += 1
                    matched_line_ids.add(lid)
            missing_srt_tags = matched_srt_count - tagged_srt_count

            swid_path = os.path.join(cm_dir, "script_w_id.json")
            if os.path.exists(swid_path):
                with open(swid_path, encoding="utf-8") as swf:
                    swid_data = json.load(swf)
                for sc in swid_data.get("scenes", []):
                    for perf in sc.get("performances", []):
                        if perf.get("type") != "dialog":
                            continue
                        for c in perf.get("performances", []):
                            if c.get("type") != "line":
                                continue
                            total_script_lines += 1
                            lid = c.get("lineId")
                            if lid not in matched_line_ids:
                                reason = c.get("unmatchedReason")
                                if reason == "unsubtitled":
                                    unsubtitled_lines += 1
                                    if c.get("unmatchedSource") == "ai":
                                        ai_tagged_lines += 1
                                elif reason == "dvd_cut":
                                    dvd_cut_lines += 1
                                    if c.get("unmatchedSource") == "ai":
                                        ai_tagged_lines += 1
                                else:
                                    unmatched_untagged_lines += 1

        if has_matched:
            status = "matched"
        elif has_srt:
            status = "srt_ready"
        elif has_tsv:
            status = "ocr_ready"
        else:
            status = "video_only"

        episodes.append(
            {
                "episode_number": ep,
                "title": title,
                "width": item["width"],
                "height": item["height"],
                "subtitle_boundingbox": item["subtitle_boundingbox"],
                "viewport_boundingbox": item["viewport_boundingbox"],
                "video_url": f"/video/{video_file}",
                "has_video": has_video,
                "has_tsv": has_tsv,
                "has_srt": has_srt,
                "has_script": has_script,
                "scene_count": len(scene_files),
                "has_matched": has_matched,
                "has_timestamped": has_timestamped,
                "clean_match_dir": cm_name,
                "srt_count": srt_count,
                "matched_srt_count": matched_srt_count,
                "tagged_srt_count": tagged_srt_count,
                "missing_srt_tags": missing_srt_tags,
                "total_script_lines": total_script_lines,
                "unmatched_untagged_lines": unmatched_untagged_lines,
                "unsubtitled_lines": unsubtitled_lines,
                "dvd_cut_lines": dvd_cut_lines,
                "ai_tagged_lines": ai_tagged_lines,
                "status": status,
            }
        )

    episodes.sort(key=lambda e: e["episode_number"])
    return episodes


# ---------------------------------------------------------------------------
# HTTP Handler
# ---------------------------------------------------------------------------

class StudioHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class StudioHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    MAX_RANGE_CHUNK = 8_388_608  # 8 MiB per open-ended video Range response (~2.5 min of WebM)
    STREAM_READ_SIZE = 262_144   # 256 KiB read buffer for smoother local playback

    def setup(self):
        super().setup()
        self.connection.settimeout(15.0)

    def handle_one_request(self):
        try:
            super().handle_one_request()
        except (BrokenPipeError, ConnectionResetError, TimeoutError, OSError):
            self.close_connection = True

    def log_message(self, format, *args):
        if (
            args
            and isinstance(args[0], str)
            and (
                "POST " in args[0]
                or (len(args) > 1 and str(args[1]).startswith(("4", "5")))
            )
        ):
            super().log_message(format, *args)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
        return json.loads(raw_body)

    def _send_json(self, payload, status=HTTPStatus.OK, filename=None):
        body = json.dumps(
            payload, ensure_ascii=False, indent=2 if filename else None
        ).encode("utf-8")
        self.close_connection = True
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _send_text(
        self,
        text: str,
        content_type="text/plain; charset=utf-8",
        status=HTTPStatus.OK,
        filename=None,
    ):
        body = text.encode("utf-8")
        self.close_connection = True
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _serve_file(self, file_path: str, head_only: bool = False):
        if not os.path.isfile(file_path):
            self.close_connection = True
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return

        st = os.stat(file_path)
        file_size = st.st_size
        etag = f'"{st.st_mtime_ns:x}-{file_size:x}"'
        last_mod = self.date_time_string(st.st_mtime)
        is_video = file_path.endswith((".webm", ".mp4", ".mkv", ".mov"))
        ctype, _ = mimetypes.guess_type(file_path)
        if file_path.endswith(".webm"):
            ctype = "video/webm"
        elif file_path.endswith(".woff2"):
            ctype = "font/woff2"
        elif not ctype:
            ctype = "application/octet-stream"
        if ctype.startswith(("text/", "application/javascript", "application/json")):
            ctype += "; charset=utf-8"

        self.close_connection = True
        range_header = self.headers.get("Range")
        if range_header and range_header.startswith("bytes="):
            byte_range = range_header.split("=", 1)[1].split(",")[0].strip()
            start_s, end_s = byte_range.split("-", 1)
            start = int(start_s) if start_s else 0
            if end_s:
                end = min(int(end_s), file_size - 1)
            else:
                # Cap open-ended video ranges to 8 MiB so browser buffers smoothly
                # while sockets finish fast on localhost and never starve the pool.
                end = min(start + self.MAX_RANGE_CHUNK - 1, file_size - 1)
            start = max(0, min(start, file_size - 1))
            end = max(start, min(end, file_size - 1))
            length = end - start + 1

            self.send_response(HTTPStatus.PARTIAL_CONTENT)
            self.send_header("Content-Type", ctype)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
            self.send_header("Content-Length", str(length))
            self.send_header("ETag", etag)
            self.send_header("Last-Modified", last_mod)
            if is_video:
                self.send_header("Cache-Control", "public, max-age=86400")
            self.send_header("Connection", "close")
            self.end_headers()
            if head_only:
                return

            with open(file_path, "rb") as f:
                f.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = f.read(min(self.STREAM_READ_SIZE, remaining))
                    if not chunk:
                        break
                    try:
                        self.wfile.write(chunk)
                    except (BrokenPipeError, ConnectionResetError, OSError):
                        break
                    remaining -= len(chunk)
            return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(file_size))
        self.send_header("ETag", etag)
        self.send_header("Last-Modified", last_mod)
        if is_video:
            self.send_header("Cache-Control", "public, max-age=86400")
        self.send_header("Connection", "close")
        self.end_headers()
        if head_only:
            return
        with open(file_path, "rb") as f:
            while True:
                chunk = f.read(self.STREAM_READ_SIZE)
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError, OSError):
                    break

    def do_HEAD(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if path.startswith("/video/"):
            fname = os.path.basename(path[len("/video/") :])
            full = os.path.abspath(os.path.join(VIDEO_DIR, fname))
            if full.startswith(VIDEO_DIR):
                return self._serve_file(full, head_only=True)
        self.close_connection = True
        self.send_response(HTTPStatus.OK)
        self.send_header("Connection", "close")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        query = parse_qs(parsed.query)

        if path == "/favicon.ico":
            self.close_connection = True
            self.send_response(HTTPStatus.NO_CONTENT)
            self.send_header("Connection", "close")
            self.end_headers()
            return

        # 1. Episode catalog
        if path == "/api/episodes":
            return self._send_json({"episodes": list_episodes()})

        # 2. Workflow A: Subtitle data + raw OCR diff
        m = re.match(r"^/api/episodes/(\d+)/data$", path)
        if m:
            ep = int(m.group(1))
            requested_source = (query.get("source") or ["auto"])[0]
            ep_dir = os.path.join(EPISODES_DIR, str(ep))
            srt_path = os.path.join(ep_dir, "subtitles.srt")
            cm_dir, _ = get_clean_match_dir(ep)
            matched_path = (
                os.path.join(cm_dir, "subtitles_with_id.srt") if cm_dir else None
            )

            raw_clusters = cluster_episode_tsv(ep)
            clean_entries = None
            if os.path.exists(srt_path):
                with open(srt_path, encoding="utf-8") as f:
                    clean_entries = parse_srt_text(f.read())
            matched_entries = None
            if matched_path and os.path.exists(matched_path):
                with open(matched_path, encoding="utf-8") as f:
                    matched_entries = parse_srt_text(f.read())

            available = []
            if clean_entries is not None:
                available.append("clean")
            if raw_clusters is not None:
                available.append("raw")
            if matched_entries is not None:
                available.append("matched")

            if requested_source == "auto":
                if clean_entries is not None:
                    source_loaded, active_subs = "clean", clean_entries
                elif raw_clusters is not None:
                    source_loaded, active_subs = "raw", raw_clusters
                else:
                    source_loaded, active_subs = "none", []
            elif requested_source == "clean":
                source_loaded = "clean" if clean_entries is not None else "none"
                active_subs = clean_entries or []
            elif requested_source == "raw":
                source_loaded = "raw" if raw_clusters is not None else "none"
                active_subs = raw_clusters or []
            elif requested_source == "matched":
                source_loaded = "matched" if matched_entries is not None else "none"
                active_subs = matched_entries or []
            else:
                return self._send_json({"error": "Invalid source"}, HTTPStatus.BAD_REQUEST)

            diff = (
                compute_raw_vs_clean_diff(raw_clusters, clean_entries)
                if (raw_clusters is not None and clean_entries is not None)
                else None
            )

            return self._send_json(
                {
                    "episode": ep,
                    "sourceLoaded": source_loaded,
                    "availableSources": available,
                    "subtitles": active_subs,
                    "diff": diff,
                }
            )

        # 3. Workflow B + Timestamped Screenplay alignment payload
        m = re.match(r"^/api/episodes/(\d+)/alignment$", path)
        if m:
            ep = int(m.group(1))
            prefer_live = (query.get("liveScenes") or ["0"])[0] == "1"
            return self._send_json(
                build_alignment_payload(ep, prefer_live_scenes=prefer_live)
            )

        # 4. Export Timestamped Screenplay JSON
        m = re.match(r"^/api/episodes/(\d+)/export/timestamped$", path)
        if m:
            ep = int(m.group(1))
            download = (query.get("download") or ["0"])[0] == "1"
            alignment = build_alignment_payload(ep)
            export_obj = build_clean_timestamped_export(alignment)
            return self._send_json(
                export_obj,
                filename=f"ep{ep}_script_timestamped.json" if download else None,
            )

        # 5. Download SRT
        m = re.match(r"^/api/episodes/(\d+)/download$", path)
        if m:
            ep = int(m.group(1))
            source = (query.get("source") or ["clean"])[0]
            if source == "raw":
                clusters = cluster_episode_tsv(ep) or []
                return self._send_text(
                    format_srt(clusters), filename=f"ep{ep}_raw_ocr.srt"
                )
            elif source == "matched":
                cm_dir, _ = get_clean_match_dir(ep)
                p = os.path.join(cm_dir, "subtitles_with_id.srt") if cm_dir else ""
                if os.path.exists(p):
                    return self._send_text(
                        open(p, encoding="utf-8").read(), filename=f"ep{ep}_matched.srt"
                    )
                return self.send_error(HTTPStatus.NOT_FOUND)
            else:
                p = os.path.join(EPISODES_DIR, str(ep), "subtitles.srt")
                if os.path.exists(p):
                    return self._send_text(
                        open(p, encoding="utf-8").read(),
                        filename=f"ep{ep}_subtitles.srt",
                    )
                return self.send_error(HTTPStatus.NOT_FOUND)

        # 6. Video streaming (HTTP Range 206)
        if path.startswith("/video/"):
            fname = os.path.basename(path[len("/video/") :])
            full = os.path.abspath(os.path.join(VIDEO_DIR, fname))
            if not full.startswith(VIDEO_DIR):
                return self.send_error(HTTPStatus.FORBIDDEN)
            return self._serve_file(full)

        # 7. Built SPA static files from dist/ with SPA fallback
        if os.path.isdir(DIST_DIR):
            rel = path.lstrip("/")
            if rel:
                candidate = os.path.abspath(os.path.join(DIST_DIR, rel))
                if candidate.startswith(DIST_DIR) and os.path.isfile(candidate):
                    return self._serve_file(candidate)
            index_file = os.path.join(DIST_DIR, "index.html")
            if os.path.isfile(index_file):
                return self._serve_file(index_file)

        self.send_error(
            HTTPStatus.NOT_FOUND,
            "Frontend bundle not built yet. Run `cd srt-video-check && npm run build`.",
        )

    def do_POST(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)

        # POST /api/episodes/<ep>/srt -> Save clean subtitles.srt
        m = re.match(r"^/api/episodes/(\d+)/srt$", path)
        if m:
            ep = int(m.group(1))
            ep_dir = os.path.join(EPISODES_DIR, str(ep))
            if not os.path.isdir(ep_dir):
                return self._send_json(
                    {"error": f"Episode {ep} directory not found"},
                    HTTPStatus.NOT_FOUND,
                )
            try:
                payload = self._read_json_body()
            except Exception as exc:
                return self._send_json(
                    {"error": f"Invalid JSON body: {exc}"}, HTTPStatus.BAD_REQUEST
                )
            subtitles = payload.get("subtitles")
            if not isinstance(subtitles, list):
                return self._send_json(
                    {"error": "Missing subtitles list"}, HTTPStatus.BAD_REQUEST
                )
            if payload.get("merge"):
                subtitles = merge_adjacent_subtitles(
                    subtitles, tolerance_ms=int(payload.get("toleranceMs", 1000))
                )
            else:
                cleaned = []
                for item in subtitles:
                    text = str(item.get("text", "")).strip()
                    if not text:
                        continue
                    start_ms = max(0, int(round(item["startMs"])))
                    end_ms = max(start_ms, int(round(item["endMs"])))
                    cleaned.append(
                        {
                            "index": len(cleaned) + 1,
                            "startMs": start_ms,
                            "endMs": end_ms,
                            "startTime": ms_to_srt_time(start_ms),
                            "endTime": ms_to_srt_time(end_ms),
                            "text": text,
                        }
                    )
                subtitles = cleaned

            srt_content = format_srt(subtitles, include_line_id=False)
            target_path = os.path.join(ep_dir, "subtitles.srt")
            atomic_write(target_path, srt_content)

            raw_clusters = cluster_episode_tsv(ep)
            diff = (
                compute_raw_vs_clean_diff(raw_clusters, subtitles)
                if raw_clusters is not None
                else None
            )
            return self._send_json(
                {
                    "ok": True,
                    "savedPath": os.path.relpath(target_path, REPO_ROOT),
                    "count": len(subtitles),
                    "subtitles": subtitles,
                    "diff": diff,
                }
            )

        # POST /api/episodes/<ep>/match/auto -> Run recursive auto-matcher in memory
        m = re.match(r"^/api/episodes/(\d+)/match/auto$", path)
        if m:
            ep = int(m.group(1))
            try:
                payload = self._read_json_body()
            except Exception as exc:
                return self._send_json(
                    {"error": f"Invalid JSON body: {exc}"}, HTTPStatus.BAD_REQUEST
                )
            subtitles = payload.get("subtitles")
            if subtitles is None:
                srt_path = os.path.join(EPISODES_DIR, str(ep), "subtitles.srt")
                if os.path.exists(srt_path):
                    with open(srt_path, encoding="utf-8") as f:
                        subtitles = parse_srt_text(f.read(), parse_tags=True)
                else:
                    subtitles = cluster_episode_tsv(ep) or []

            script_w_id = generate_script_with_ids(ep)
            matched = run_auto_match(subtitles, script_w_id)
            result = build_alignment_payload(
                ep, override_subtitles=matched, prefer_live_scenes=True
            )
            return self._send_json({"ok": True, "alignment": result})

        # POST /api/episodes/<ep>/match/save -> Save clean_match/ + parity subtitles.srt + timestamped JSON
        m = re.match(r"^/api/episodes/(\d+)/match/save$", path)
        if m:
            ep = int(m.group(1))
            ep_dir = os.path.join(EPISODES_DIR, str(ep))
            if not os.path.isdir(ep_dir):
                return self._send_json(
                    {"error": f"Episode {ep} directory not found"}, HTTPStatus.NOT_FOUND
                )
            try:
                payload = self._read_json_body()
            except Exception as exc:
                return self._send_json(
                    {"error": f"Invalid JSON body: {exc}"}, HTTPStatus.BAD_REQUEST
                )
            subtitles = payload.get("subtitles")
            if not isinstance(subtitles, list):
                return self._send_json(
                    {"error": "Missing subtitles list"}, HTTPStatus.BAD_REQUEST
                )

            normalized = []
            for item in subtitles:
                clean_txt, inline_lid = split_line_tag(str(item.get("text", "")))
                if not clean_txt:
                    continue
                start_ms = max(0, int(round(item["startMs"])))
                end_ms = max(start_ms, int(round(item["endMs"])))
                lid = item.get("lineId") if "lineId" in item else inline_lid
                if lid == "":
                    lid = None
                normalized.append(
                    {
                        "index": len(normalized) + 1,
                        "startMs": start_ms,
                        "endMs": end_ms,
                        "startTime": ms_to_srt_time(start_ms),
                        "endTime": ms_to_srt_time(end_ms),
                        "text": clean_txt,
                        "lineId": lid,
                    }
                )

            # Regenerate script.json & script_w_id.json from live scenes
            scenes_all = load_raw_scene_files(ep)
            consolidated = {
                "name": get_episode_title(ep),
                "episodeNumber": ep,
                "scenes": scenes_all,
            }
            script_w_id = generate_script_with_ids(ep, scenes_all)

            existing_cm_dir, existing_cm_name = get_clean_match_dir(ep)
            cm_dir = existing_cm_dir or os.path.join(ep_dir, "clean_match")

            clean_srt_path = os.path.join(ep_dir, "subtitles.srt")
            script_json_path = os.path.join(ep_dir, "script.json")
            cm_srt_path = os.path.join(cm_dir, "subtitles_with_id.srt")
            cm_script_path = os.path.join(cm_dir, "script_w_id.json")
            cm_ts_path = os.path.join(cm_dir, "script_timestamped.json")

            # Preserve existing unmatchedReason & unmatchedSource annotations + apply any from payload
            saved_reasons = {}
            saved_sources = {}
            if os.path.exists(cm_script_path):
                try:
                    with open(cm_script_path, encoding="utf-8") as f:
                        prev_script = json.load(f)
                    for sc in prev_script.get("scenes", []):
                        for pf in sc.get("performances", []):
                            if pf.get("type") == "dialog":
                                for dp in pf.get("performances", []):
                                    if dp.get("type") == "line" and dp.get("lineId") and dp.get("unmatchedReason") in ("unsubtitled", "dvd_cut"):
                                        saved_reasons[dp["lineId"]] = dp["unmatchedReason"]
                                        src = dp.get("unmatchedSource")
                                        saved_sources[dp["lineId"]] = src if src in ("human", "ai") else "human"
                except Exception:
                    pass
            incoming_reasons = payload.get("unmatchedReasons")
            if isinstance(incoming_reasons, dict):
                for k, v in incoming_reasons.items():
                    if v in ("unsubtitled", "dvd_cut"):
                        saved_reasons[str(k)] = v
                    elif v is None or v == "":
                        saved_reasons.pop(str(k), None)
                        saved_sources.pop(str(k), None)
            incoming_sources = payload.get("unmatchedSources")
            if isinstance(incoming_sources, dict):
                for k, v in incoming_sources.items():
                    if v in ("human", "ai"):
                        saved_sources[str(k)] = v
            matched_lids = {item["lineId"] for item in normalized if item.get("lineId")}
            for sc in script_w_id.get("scenes", []):
                for pf in sc.get("performances", []):
                    if pf.get("type") == "dialog":
                        for dp in pf.get("performances", []):
                            if dp.get("type") == "line":
                                lid = dp.get("lineId")
                                if lid and lid not in matched_lids and lid in saved_reasons:
                                    dp["unmatchedReason"] = saved_reasons[lid]
                                    dp["unmatchedSource"] = saved_sources.get(lid, "human")

            # Guarantee SRT parity between subtitles.srt and subtitles_with_id.srt
            atomic_write(clean_srt_path, format_srt(normalized, include_line_id=False))
            atomic_write(cm_srt_path, format_srt(normalized, include_line_id=True))
            atomic_write(
                script_json_path,
                json.dumps(consolidated, indent=2, ensure_ascii=False) + "\n",
            )
            atomic_write(
                cm_script_path,
                json.dumps(script_w_id, indent=2, ensure_ascii=False) + "\n",
            )

            fresh_alignment = build_alignment_payload(ep)
            ts_export = build_clean_timestamped_export(fresh_alignment)
            atomic_write(
                cm_ts_path, json.dumps(ts_export, indent=2, ensure_ascii=False) + "\n"
            )

            return self._send_json(
                {
                    "ok": True,
                    "savedFiles": [
                        os.path.relpath(p, REPO_ROOT)
                        for p in (
                            clean_srt_path,
                            cm_srt_path,
                            script_json_path,
                            cm_script_path,
                            cm_ts_path,
                        )
                    ],
                    "alignment": fresh_alignment,
                }
            )

        # POST /api/episodes/<ep>/match/status -> Set unmatchedReason on a line in script_w_id.json
        m = re.match(r"^/api/episodes/(\d+)/match/status$", path)
        if m:
            ep = int(m.group(1))
            try:
                payload = self._read_json_body()
            except Exception as exc:
                return self._send_json(
                    {"error": f"Invalid JSON body: {exc}"}, HTTPStatus.BAD_REQUEST
                )
            line_ids = payload.get("lineIds")
            if not isinstance(line_ids, list):
                single = payload.get("lineId")
                line_ids = [single] if single else []
            reason = payload.get("unmatchedReason")
            if reason not in ("unsubtitled", "dvd_cut", None):
                return self._send_json(
                    {"error": "unmatchedReason must be 'unsubtitled', 'dvd_cut', or null"},
                    HTTPStatus.BAD_REQUEST,
                )
            source = payload.get("unmatchedSource", "human")
            if reason is not None and source not in ("human", "ai"):
                return self._send_json(
                    {"error": "unmatchedSource must be 'human' or 'ai'"},
                    HTTPStatus.BAD_REQUEST,
                )
            if not line_ids:
                return self._send_json(
                    {"error": "Missing lineId or lineIds"}, HTTPStatus.BAD_REQUEST
                )
            existing_cm_dir, _ = get_clean_match_dir(ep)
            cm_dir = existing_cm_dir or os.path.join(EPISODES_DIR, str(ep), "clean_match")
            cm_script_path = os.path.join(cm_dir, "script_w_id.json")
            if not os.path.exists(cm_script_path):
                return self._send_json(
                    {"error": "Save alignment first before tagging unmatched line status"},
                    HTTPStatus.BAD_REQUEST,
                )
            with open(cm_script_path, encoding="utf-8") as f:
                script_data = json.load(f)
            target_set = set(str(x) for x in line_ids)
            updated = 0
            for sc in script_data.get("scenes", []):
                for pf in sc.get("performances", []):
                    if pf.get("type") == "dialog":
                        for dp in pf.get("performances", []):
                            if dp.get("type") == "line" and dp.get("lineId") in target_set:
                                if reason is None:
                                    dp.pop("unmatchedReason", None)
                                    dp.pop("unmatchedSource", None)
                                else:
                                    dp["unmatchedReason"] = reason
                                    dp["unmatchedSource"] = source
                                updated += 1
            atomic_write(
                cm_script_path,
                json.dumps(script_data, indent=2, ensure_ascii=False) + "\n",
            )
            fresh_alignment = build_alignment_payload(ep)
            cm_ts_path = os.path.join(cm_dir, "script_timestamped.json")
            if os.path.exists(cm_ts_path):
                ts_export = build_clean_timestamped_export(fresh_alignment)
                atomic_write(
                    cm_ts_path,
                    json.dumps(ts_export, indent=2, ensure_ascii=False) + "\n",
                )
            return self._send_json(
                {"ok": True, "updated": updated, "alignment": fresh_alignment}
            )

        # POST /api/episodes/<ep>/script/line -> Lockstep 4-file screenplay edit
        m = re.match(r"^/api/episodes/(\d+)/script/line$", path)
        if m:
            ep = int(m.group(1))
            try:
                payload = self._read_json_body()
                synced_files, warnings = edit_screenplay_lockstep(ep, payload)
            except ValueError as exc:
                return self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            except Exception as exc:
                return self._send_json(
                    {"error": f"Lockstep save failed: {exc}"},
                    HTTPStatus.INTERNAL_SERVER_ERROR,
                )
            fresh_alignment = build_alignment_payload(ep)
            return self._send_json(
                {
                    "ok": True,
                    "syncedFiles": synced_files,
                    "warnings": warnings,
                    "alignment": fresh_alignment,
                }
            )

        return self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)


def main():
    parser = argparse.ArgumentParser(description="Run 武林外传 Studio backend server")
    parser.add_argument(
        "--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1)"
    )
    parser.add_argument(
        "--port", type=int, default=8765, help="Port to listen on (default: 8765)"
    )
    args = parser.parse_args()

    server = StudioHTTPServer((args.host, args.port), StudioHandler)
    print(f"武林外传 Studio running at http://{args.host}:{args.port}/", flush=True)
    print(f"Repo root: {REPO_ROOT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down studio server.")
        server.server_close()


if __name__ == "__main__":
    main()
