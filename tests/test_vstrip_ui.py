"""Video tile filmstrips in the page (filmstrip.js, Settings → Video): tests/vstrip_e2e.cjs (its header lists the
checks) on a temporary library, desktop and a phone-size touch screen.

    python -m unittest tests.test_vstrip_ui
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, make_video, needs, png


def media(folder):
    make_video(folder / "vs_clip.mp4", 320, 240, secs=9.0)
    (folder / "vs_pic.png").write_bytes(png(64, 64, (60, 70, 90)))


@needs(ffmpeg=True)
class VideoStripUi(LiveCase):
    make_media = staticmethod(media)

    def test_filmstrip(self) -> None:
        self.assertReport(self.run_page("vstrip_e2e.cjs", timeout=240), min_checks=24)


if __name__ == "__main__":
    unittest.main()
