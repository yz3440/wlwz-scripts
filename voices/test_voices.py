"""Small regression tests with no recordings, GPU or model downloads."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from dataset import MS, RATE, audio_bounds, turns
from episode import LOCAL, key
from mix import place_gap, reduce_pauses
from synthesize import fit


class TestClips(unittest.TestCase):
    def test_grouping(self):
        cards = [
            {"start": 0, "end": 410, "line_id": "a"},
            {"start": 460, "end": 720, "line_id": "a"},
            {"start": 721, "end": 900, "line_id": "b"},
            {"start": 1400, "end": 1780, "line_id": "b"},
        ]
        self.assertEqual([len(g) for g in turns(cards)], [2, 1, 1])

    def test_overlapping_predictions(self):
        cues = [
            {"start": 100, "end": 250, "text": "甲", "line_id": "a"},
            {"start": 250, "end": 400, "text": "乙", "line_id": "b"},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "1.json"
            path.write_text(
                json.dumps(
                    [
                        {"start": 80, "end": 280, "id": "a", "text": "甲"},
                        {"start": 210, "end": 395, "id": "b", "text": "乙"},
                    ]
                )
            )
            resolved = audio_bounds(cues, path)
            self.assertEqual(resolved[0]["end"], resolved[1]["start"])
            self.assertTrue(all(c["uncertain"] for c in resolved))
            cues[1]["text"] = "丙"
            with self.assertRaises(ValueError):
                audio_bounds(cues, path)

    def test_no_self_reference(self):
        for speaker, ids in LOCAL.items():
            for uid in ids:
                self.assertNotEqual(
                    uid, key({"speaker": speaker, "id": uid, "start": 0, "end": 0})
                )

    def test_same_line_or_overlapping_prompt_is_excluded_after_reindexing(self):
        archive = {
            "first": {"line_id": "ep6-s2-l3", "start_ms": 300, "end_ms": 500},
            "second": {"line_id": "ep6-s2-l4", "start_ms": 900, "end_ms": 1400},
            "third": {"line_id": "ep6-s2-l5", "start_ms": 1750, "end_ms": 2250},
        }
        with patch.multiple(
            "episode", EP=6, LOCAL={"甲": list(archive)}, PROMPTS=archive, create=True
        ):
            line = {"speaker": "甲", "id": "ep6-s2-l3-c57", "start": 950, "end": 1550}
            self.assertEqual(key(line), "third")

    def test_pitch_and_slot(self):
        tone = np.sin(2 * np.pi * 340 * np.arange(RATE) / RATE).astype("float32")
        wave = fit(tone, 0.41)
        self.assertLessEqual(len(wave), 410 * MS)
        self.assertGreater(len(wave), 310 * MS)
        hz = np.argmax(np.abs(np.fft.rfft(wave))) * RATE / len(wave)
        self.assertAlmostEqual(hz, 340, delta=4)
        self.assertLessEqual(np.max(np.abs(wave)), 0.931)
        self.assertRaises(ValueError, fit, tone * 0, 0.5)

    def test_pause_and_gap_limits(self):
        tone = np.ones(120 * MS)
        clip = np.concatenate([tone, np.zeros(800 * MS), tone])
        short = reduce_pauses(clip, 480 * MS)
        self.assertLess(len(short), len(clip))
        self.assertEqual(np.sum(short), np.sum(clip))
        track = np.zeros(4000 * MS)
        original = np.ones(5000 * MS)
        place_gap(track, original, 1000, 2400, 1000)
        self.assertFalse(track.any())
        place_gap(track, original, 1600, 4500, 1000)
        self.assertTrue(track[2000 * MS])
        self.assertFalse(track[: 880 * MS].any())
        self.assertFalse(track[3220 * MS :].any())

    def test_ensemble_parts_keep_their_own_take_paths(self):
        from episode import dest, parts

        crowd = {"id": "ep1-s20-l36-c253", "speaker": "众人"}
        cast = parts(crowd)
        self.assertNotIn("白展堂", [p["speaker"] for p in cast])
        self.assertEqual(len({dest(p) for p in cast}), 3)
        self.assertTrue(all(dest(p) != dest(crowd) for p in cast))
        self.assertEqual(parts({"speaker": "王公子"}), [])
        pair = parts({"id": "ep2-s5-l11-c210", "speaker": "李大嘴、白展堂"})
        self.assertEqual([p["speaker"] for p in pair], ["李大嘴", "白展堂"])
