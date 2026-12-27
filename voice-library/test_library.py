import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from corpus import dump, measure, read_cards, role, turns
from profiles import aggregate, diverse, verify_source
from public_mix import allowed_old, jaw, previous_references


def example(ep):
    return {
        "id": f"ep{ep}-s1-l1-c5",
        "speaker": "小米",
        "kind": "solo",
        "flags": [],
        "episode": ep,
        "line_id": f"ep{ep}-s1-l1",
        "text": f"这一回是第{ep}集！",
        "split": "source",
        "score": 2,
        "alignment": {"flags": []},
        "sha256": f"hash{ep}",
        "cross_episode_cosine": 0.5,
        "margin": 0.2,
    }


class LibraryTests(unittest.TestCase):
    def test_unknown_and_ensemble(self):
        for name in (
            "众人",
            "众山贼",
            "吕白李",
            "怪声",
            "白展堂、李大嘴",
            "郭芙蓉，祝无双",
            "",
        ):
            self.assertEqual(role(name), "unknown_or_group")
        for name in ("食客甲", "村 民", "游客", "老人", "客人"):
            self.assertEqual(role(name), "unresolved_role")
        self.assertEqual(role("白展堂"), "solo")

    def test_untagged_not_combined(self):
        cards = [
            {"line_id": x, "start": i * 1000, "end": i * 1000 + 900}
            for i, x in enumerate(["a", "a", None, None, "b"])
        ]
        self.assertEqual([len(x) for x in turns(cards)], [2, 1, 1, 1])

    def test_script_and_srt_parity(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            dump(
                folder / "script_w_id.json",
                {
                    "scenes": [
                        {
                            "sceneNumber": 1,
                            "performances": [
                                {
                                    "type": "dialog",
                                    "speaker": "小米",
                                    "performances": [
                                        {
                                            "type": "line",
                                            "lineId": "ep1-s1-l1",
                                            "line": "开饭了",
                                        }
                                    ],
                                }
                            ],
                        }
                    ]
                },
            )
            plain = "1\n00:00:00,200 --> 00:00:02,100\n开饭了\n\n2\n00:00:02,000 --> 00:00:03,000\n来啦\n\n"
            (folder / "plain.srt").write_text(plain)
            (folder / "subtitles_with_id.srt").write_text(
                plain.replace("开饭了", "开饭了 [ep1-s1-l1]")
            )
            cards, _ = read_cards(1, folder, folder / "plain.srt")
            self.assertIn("overlap", cards[0]["flags"])
            self.assertIn("untagged", cards[1]["flags"])
            (folder / "plain.srt").write_text(plain.replace("开饭了", "打烊了"))
            with self.assertRaises(ValueError):
                read_cards(1, folder, folder / "plain.srt")

    def test_noise_and_clipping(self):
        y = np.ones(72000, dtype="int16") * 32767
        flags = measure(y, "这些是不能作为参考的录音")["flags"]
        self.assertTrue({"edge", "noise_bed", "clipping"}.issubset(flags))

    def test_direction_and_scale(self):
        x = np.array([[3.0, 4.0], [6.0, 8.0], [9.0, 12.0]])
        np.testing.assert_allclose(aggregate(x), [6, 8])

    def test_diversity_and_margin(self):
        a, b, c, d = map(example, [8, 9, 10, 11])
        b["text"] = a["text"][:-1]
        c["margin"] = -0.2
        self.assertEqual(diverse([a, a, b, c, d]), [a, d])

    def test_holdout_and_target_leakage(self):
        source = example(11)
        ok = example(1)
        verify_source([source], "小米", [ok])
        for bad in (
            dict(source, episode=2),
            dict(source, kind="unknown_or_group"),
            dict(source, speaker="小青"),
            dict(source, flags=["edge"]),
            dict(source, alignment={"flags": ["timing"]}),
        ):
            with self.assertRaises(ValueError):
                verify_source([bad], "小米", [ok])
        for target in (
            dict(ok, id="ep11-s2-l5-c77"),
            dict(ok, text=source["text"][:-1]),
            dict(ok, sha256=source["sha256"]),
        ):
            with self.assertRaises(ValueError):
                verify_source([source], "小米", [target])

    def test_legacy_full_line_and_overlap(self):
        clip = dict(example(1), start_ms=1010, end_ms=1500)
        target = dict(
            example(1),
            start=1500,
            end=1900,
            id="ep1-s1-l1-c6",
            source="synthetic",
            reference=clip["id"],
        )
        self.assertFalse(allowed_old(clip, target))
        self.assertIsNone(
            previous_references(
                target,
                {"references": {}, "local": {"小米": [clip["id"]]}},
                {clip["id"]: clip},
            )
        )
        target["id"] = "ep1-s1-l2-c6"
        self.assertTrue(allowed_old(clip, target))
        target["start"] = 1499
        self.assertFalse(allowed_old(clip, target))

    def test_frame_clock(self):
        self.assertEqual(jaw(np.zeros(961, dtype="int16")), [0, 0])
        self.assertEqual(jaw(np.full(960, 18000, dtype="int16")), [15])


class ExtensionTests(unittest.TestCase):
    def test_role_aliases_and_group_membership(self):
        from extension import jobs, resolve

        self.assertEqual(resolve({"speaker": "吕白李"}), ["吕秀才", "白展堂", "李大嘴"])
        self.assertEqual(resolve({"speaker": "喻恩泰、沙溢"}), ["吕秀才", "白展堂"])
        item = {
            "speaker": "众人",
            "cast": ["佟湘玉", "郭芙蓉"],
            "id": "ep9-s1-l1-c1",
            "text": "去",
        }
        self.assertFalse(jobs([item], {"佟湘玉": 1}))
        full = jobs([item], {"佟湘玉": 1, "郭芙蓉": 1})
        self.assertEqual(full["佟湘玉"][0]["id"], "ep9-s1-l1-c1-佟湘玉")

    def test_target_episode_exclusion(self):
        from extension import independent

        for ep in range(1, 11):
            self.assertFalse(independent(dict(example(ep), script="台词"), set()))
        self.assertFalse(independent(dict(example(14), script="台词。"), {"台词"}))
        self.assertTrue(independent(dict(example(14), script="台词。"), set()))

    def test_guarded_guest_requires_different_scene_time_text(self):
        from extension import guest_check

        source = {
            "id": "ep9-s9-l7-c434",
            "scene": 9,
            "speaker": "窦先生",
            "line_id": "ep9-s9-l7",
            "episode": 9,
            "script": "你来学画？",
            "text": "学画",
            "start_ms": 100,
            "end_ms": 300,
        }
        target = {
            "id": "ep9-s7-l7-c360",
            "voice": "窦先生",
            "text": "握笔",
            "start": 400,
            "end": 700,
        }
        guest_check(source, target)
        for bad in (
            dict(target, id="ep9-s9-l3-c432"),
            dict(target, text="学画。"),
            dict(target, text="你来学画"),
            dict(target, start=280),
        ):
            with self.assertRaises(ValueError):
                guest_check(source, bad)


if __name__ == "__main__":
    unittest.main()
