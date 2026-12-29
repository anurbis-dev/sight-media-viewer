"""Coreline R5 (docs/PLAN-coreline.md, "version compare"): compare.js hostable by a page that is not Sight —
relative imports (served under /vendor/sight/ with /static/ blocked), host.container, the labels hook (compare.*
keys in labels.js), bar buttons only with their hooks, optional store calls, the layer cycle (X / Shift+X). tests/r5_compare_host_e2e.cjs (its header lists the checks) drives the fake host page
tests/r5_compare_host.html, desktop and a phone. Sight's own compare is pinned by tests.test_r0_views (unchanged).

    python -m unittest tests.test_r5_compare_host
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, make_video, needs, png


def media(folder):
    (folder / "r5_pic.png").write_bytes(png(64, 64, (60, 70, 90)))
    make_video(folder / "r5_clip.mp4", secs=4.0)
    make_video(folder / "r5_snd.mp4", secs=4.0, audio=True)   # (scrub sound: a clip with a sound track)


@needs(ffmpeg=True)
class R5CompareHost(LiveCase):
    make_media = staticmethod(media)

    def test_compare_host(self) -> None:
        self.assertReport(self.run_page("r5_compare_host_e2e.cjs", timeout=180), min_checks=50)

    def test_compare_sound_and_host_marks(self) -> None:
        """tests/r5_compare_sound_marks_e2e.cjs: scrub sound in compare (store.video.scrubAudio, the sound button) and
        host marks on the shared timeline (setHostMarks / host.onHostMark), desktop and an iPhone 13 profile."""
        self.assertReport(self.run_page("r5_compare_sound_marks_e2e.cjs", timeout=240), min_checks=60)


if __name__ == "__main__":
    unittest.main()
