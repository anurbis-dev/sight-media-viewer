"""3D model tiles' turntable strips in the page (filmstrip.js, index.html renderModelStrip, POST /api/vstrip):
tests/mstrip_e2e.cjs (its header lists the checks) on a temporary library, desktop and a phone-size touch screen.
No ffmpeg needed (the page renders the strip with WebGL — SwiftShader here).

    python -m unittest tests.test_mstrip_ui
"""
from __future__ import annotations

import unittest

from tests.fixtures_3d import make_glb
from tests.r0_harness import LiveCase


def media(folder):
    make_glb(folder / "ms_model.glb")


class ModelStripUi(LiveCase):
    make_media = staticmethod(media)

    def test_turntable(self) -> None:
        self.assertReport(self.run_page("mstrip_e2e.cjs", timeout=240), min_checks=13)


if __name__ == "__main__":
    unittest.main()
