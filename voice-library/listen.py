"""Create a file:// listening desk. The library does not need a web server."""

import json

from corpus import DATA, HERE, read_rows


def build():
    meta = json.loads((DATA / "profiles.json").read_text())
    library = {}
    for name, s in sorted(
        meta.items(), key=lambda pair: (-pair[1]["approved"], -pair[1]["clips"])
    ):
        folder = DATA / "characters" / name
        approved = {r["id"] for r in read_rows(folder / "approved.jsonl")}
        candidates = {r["id"] for r in read_rows(folder / "candidates.jsonl")}
        entries = []
        for r in read_rows(folder / "inventory.jsonl"):
            uid = r["id"]
            status = (
                "prompt"
                if uid == s.get("prompt")
                else "approved"
                if uid in approved
                else "candidate"
                if uid in candidates
                else "holdout"
                if r["split"] == "holdout"
                else "inventory"
            )
            entries.append(
                [
                    uid,
                    r["episode"],
                    r["text"],
                    status,
                    r["start_ms"],
                    r["end_ms"],
                    ",".join(r["flags"]),
                ]
            )
        library[name] = [s, entries]
    demo = DATA / "demo/comparison.json"
    payload = {
        "library": library,
        "demo": json.loads(demo.read_text()) if demo.exists() else [],
        "checks": json.loads((DATA / "verification.json").read_text())["counts"],
    }
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    html = (HERE / "listen.html").read_text().replace("/* DATA */", serialized)
    (DATA / "index.html").write_text(html)


if __name__ == "__main__":
    build()
