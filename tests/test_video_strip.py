"""Video filmstrips for library tiles (app/library.py, "video filmstrips").

    python -m unittest tests.test_video_strip

Everything runs in a temporary folder; skipped when no ffmpeg is found.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

from PIL import Image

from app.library import THUMB_SIZE, Library, find_ffmpeg


class StripCountTest(unittest.TestCase):
    def test_auto_count_grows_with_length_within_bounds(self) -> None:
        f = Library.strip_frames
        self.assertEqual(f(0), 5)
        self.assertEqual(f(4), 5)
        self.assertEqual(f(60), 20)
        self.assertEqual(f(150), 50)
        self.assertEqual(f(3600), 50)
        self.assertLessEqual(Library.STRIP_BOX, THUMB_SIZE)

    def test_set_count_is_clamped(self) -> None:
        f = Library.strip_frames
        self.assertEqual(f(3600, 1), 2)
        self.assertEqual(f(3600, 12), 12)
        self.assertEqual(f(1, 999), 50)


class VideoStripTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.ffmpeg = find_ffmpeg()
        if not cls.ffmpeg:
            raise unittest.SkipTest("no ffmpeg")

    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="sight-strip-"))
        self.lib = Library(self.tmp / "home")
        self.media = self.tmp / "media"
        self.media.mkdir()

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    def _clip(self, name: str, size: str, seconds: float) -> Path:
        out = self.media / name
        subprocess.run(
            [self.ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
             "-f", "lavfi", "-i", f"testsrc=size={size}:rate=25:duration={seconds}",
             "-c:v", "mpeg4", "-q:v", "5", str(out)],
            check=True, timeout=120,
        )
        return out

    def _use(self, aid: str, path: Path) -> None:
        self.lib._ephemeral[aid] = {"id": aid, "kind": "video", "path": str(path)}

    def test_auto_strip_small_frames_named_and_cached(self) -> None:
        self._use("v1", self._clip("a.mp4", "1280x720", 20))
        made = self.lib.video_strip("v1")
        self.assertIsNotNone(made)
        p, frames = made
        self.assertEqual(frames, 7)  # 20 s / 3 s per frame
        with Image.open(p) as im:
            w, h = im.size
        self.assertEqual(w % frames, 0)
        self.assertEqual((w // frames, h), (240, 136))  # long side STRIP_BOX, even sizes
        again = self.lib.video_strip("v1")
        self.assertEqual(again, made)  # served from disk, not made again

    def test_no_upscale_and_portrait_fits_the_box(self) -> None:
        self._use("v2", self._clip("tall.mp4", "360x640", 2))
        p, frames = self.lib.video_strip("v2", n=4)
        self.assertEqual(frames, 4)
        with Image.open(p) as im:
            self.assertEqual((im.width // 4, im.height), (136, 240))
        self._use("v3", self._clip("tiny.mp4", "96x64", 2))
        p, frames = self.lib.video_strip("v3", n=3)
        with Image.open(p) as im:
            self.assertEqual((im.width // 3, im.height), (96, 64))

    def test_new_count_replaces_the_old_strip(self) -> None:
        self._use("v4", self._clip("b.mp4", "320x240", 3))
        old, _ = self.lib.video_strip("v4")
        new, frames = self.lib.video_strip("v4", n=3)
        self.assertEqual(frames, 3)
        self.assertFalse(old.exists())
        self.assertTrue(new.exists())
        self.assertEqual(self.lib.strip_stats()["files"], 1)

    def test_cap_drops_least_recently_used(self) -> None:
        for i in range(3):
            self._use(f"c{i}", self._clip(f"c{i}.mp4", "640x360", 3))
        a, _ = self.lib.video_strip("c0")
        b, _ = self.lib.video_strip("c1")
        past = time.time() - 100
        os.utime(a, (past, past))
        os.utime(b, (past + 10, past + 10))
        size = a.stat().st_size
        # room for about two strips: the oldest-used (c0) goes, the new one always stays
        c, _ = self.lib.video_strip("c2", cap_mb=(size * 2.5) / (1024 * 1024))
        self.assertFalse(a.exists())
        self.assertTrue(b.exists())
        self.assertTrue(c.exists())
        left = self.lib.clear_strips()
        self.assertEqual(left["files"], 0)

    def test_lowered_cap_applies_at_once(self) -> None:
        for i in range(2):
            self._use(f"d{i}", self._clip(f"d{i}.mp4", "640x360", 3))
            self.lib.video_strip(f"d{i}")
        self.assertEqual(self.lib.strip_stats()["files"], 2)
        self.assertEqual(self.lib.strip_stats(cap_mb=0)["files"], 0)

    def test_failed_build_is_not_retried_at_once(self) -> None:
        bad = self.media / "bad.mp4"
        bad.write_bytes(b"not a video" * 100)
        self._use("bad", bad)
        calls = []
        real = self.lib._make_strip
        self.lib._make_strip = lambda *a: calls.append(1) or real(*a)
        self.assertIsNone(self.lib.video_strip("bad"))
        self.assertIsNone(self.lib.video_strip("bad"))
        self.assertEqual(len(calls), 1)
        self.lib.clear_strips()  # Clear forgets the failures too
        self.assertIsNone(self.lib.video_strip("bad"))
        self.assertEqual(len(calls), 2)

    def test_not_a_video_or_gone(self) -> None:
        self.assertIsNone(self.lib.video_strip("nope"))
        self.lib._ephemeral["gone"] = {"id": "gone", "kind": "video", "path": str(self.media / "x.mp4")}
        self.assertIsNone(self.lib.video_strip("gone"))


class ModelStripTest(unittest.TestCase):
    """3D models: the page renders the turntable and uploads it (Library.save_model_strip); GET only looks it up."""

    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="sight-mstrip-"))
        self.lib = Library(self.tmp / "home")
        self.model = self.tmp / "m.glb"
        self.model.write_bytes(b"glTF....")
        self.lib._ephemeral["m1"] = {"id": "m1", "kind": "model3d", "path": str(self.model)}

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp, ignore_errors=True)

    @staticmethod
    def _pic(fmt: str, frames: int = 8) -> bytes:
        from io import BytesIO
        b = BytesIO()
        Image.new("RGBA" if fmt != "JPEG" else "RGB", (24 * frames, 24)).save(b, fmt)
        return b.getvalue()

    def test_not_made_until_uploaded_then_found(self) -> None:
        self.assertIsNone(self.lib.video_strip("m1"))  # no ffmpeg build for a model: the page makes it
        made = self.lib.save_model_strip("m1", self._pic("PNG"), 8)
        self.assertIsNotNone(made)
        self.assertEqual(made[1], 8)
        self.assertEqual(made[0].suffix, ".png")
        self.assertEqual(self.lib.video_strip("m1"), made)
        self.assertEqual(self.lib.strip_stats()["files"], 1)

    def test_webp_replaces_png_one_strip_per_model(self) -> None:
        first = self.lib.save_model_strip("m1", self._pic("PNG"), 8)
        second = self.lib.save_model_strip("m1", self._pic("WEBP"), 8)
        self.assertEqual(second[0].suffix, ".webp")
        self.assertFalse(first[0].exists())
        self.assertEqual(self.lib.video_strip("m1"), second)

    def test_changed_model_file_is_stale(self) -> None:
        self.lib.save_model_strip("m1", self._pic("PNG"), 8)
        time.sleep(0.02)
        self.model.write_bytes(b"glTF......changed")
        self.assertIsNone(self.lib.video_strip("m1"))

    def test_rejects_bad_input(self) -> None:
        self.assertIsNone(self.lib.save_model_strip("m1", b"not a picture", 8))
        self.assertIsNone(self.lib.save_model_strip("m1", self._pic("PNG"), 1))
        self.assertIsNone(self.lib.save_model_strip("m1", self._pic("PNG"), 99))
        self.lib._ephemeral["v1"] = {"id": "v1", "kind": "video", "path": str(self.model)}
        self.assertIsNone(self.lib.save_model_strip("v1", self._pic("PNG"), 8))  # a video's strip is the server's
        self.assertIsNone(self.lib.save_model_strip("nope", self._pic("PNG"), 8))

    def test_clear_and_drop(self) -> None:
        made = self.lib.save_model_strip("m1", self._pic("JPEG"), 8)
        self.assertEqual(made[0].suffix, ".jpg")
        self.lib._drop_strips("m1")  # (save_uploaded_thumb does this for a model: a new look)
        self.assertIsNone(self.lib.video_strip("m1"))
        self.lib.save_model_strip("m1", self._pic("PNG"), 8)
        self.assertEqual(self.lib.clear_strips()["files"], 0)

    def test_stale_thumbnail_version_refused(self) -> None:
        now = self.lib.thumb_version("m1", fresh=True)
        self.assertIsNone(self.lib.save_model_strip("m1", self._pic("PNG"), 8, thumb_v=now + 1))
        self.assertIsNotNone(self.lib.save_model_strip("m1", self._pic("PNG"), 8, thumb_v=now))


if __name__ == "__main__":
    unittest.main()
