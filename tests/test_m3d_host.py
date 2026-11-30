"""The 3D viewer (app/static/viewers/model3d.js) under a host that is not Sight — the Coreline R2b requests: a failed
.ply splat sniff is not cached, a store's model.glbUrl may answer null (no .usdz conversion), and the opening framing
fits a narrow (portrait) frame.
tests/m3d_host_e2e.cjs serves a stub host page on Sight's dev server and lists the
checks. Sight's own 3D behaviour stays pinned by tests/test_r0_3d.py.

    python -m unittest tests.test_m3d_host
"""
from __future__ import annotations

import unittest

from tests.fixtures_3d import make_glb
from tests.r0_harness import LiveCase, needs, png


def media(folder):
    (folder / "m3d_pic.png").write_bytes(png(32, 32, (60, 70, 90)))
    make_glb(folder / "m3d_boxes.glb")   # two boxes side by side: red at x = -0.6, blue at x = +0.6


@needs()
class M3dHost(LiveCase):
    make_media = staticmethod(media)

    def test_stub_host(self) -> None:
        self.assertReport(self.run_page("m3d_host_e2e.cjs", timeout=300), min_checks=25)


if __name__ == "__main__":
    unittest.main()
