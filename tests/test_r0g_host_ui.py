"""Coreline R3 host hooks (docs/PLAN-coreline.md): store.exportKinds narrows the Export menu; a host with no
host.userPanel gets no person button. Sight passes neither change (every export, its user panel): the R0-0 tests,
unchanged, prove it. tests/r0g_host_ui_e2e.cjs (its header lists the checks) drives the fake host page
tests/r0a_host.html, desktop and a touch screen.

    python -m unittest tests.test_r0g_host_ui
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, needs, png


def media(folder):
    (folder / "r0g_pic.png").write_bytes(png(64, 64, (60, 70, 90)))


@needs()
class R0gHostUi(LiveCase):
    make_media = staticmethod(media)

    def test_host_ui(self) -> None:
        self.assertReport(self.run_page("r0g_host_ui_e2e.cjs", timeout=180), min_checks=20)


if __name__ == "__main__":
    unittest.main()
