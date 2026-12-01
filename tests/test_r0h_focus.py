"""Coreline host hook focusNote(id) (docs/ARCHITECTURE.md, host hooks): "Open in review" opens the review on a note
or a reply. tests/r0h_focus_e2e.cjs (its header lists the checks) drives the fake host page tests/r0a_host.html,
desktop and a narrow touch screen.

    python -m unittest tests.test_r0h_focus
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, needs, png


def media(folder):
    (folder / "r0h_pic.png").write_bytes(png(64, 64, (60, 70, 90)))


@needs()
class R0hFocus(LiveCase):
    make_media = staticmethod(media)

    def test_focus_note(self) -> None:
        self.assertReport(self.run_page("r0h_focus_e2e.cjs", timeout=180), min_checks=50)


if __name__ == "__main__":
    unittest.main()
