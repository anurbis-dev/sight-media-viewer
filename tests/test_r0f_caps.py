"""R0f (docs/PLAN-coreline.md): the permissions hook — host.can(cap) for "write", "noteState" and "reviewState",
re-read on annotator.refreshCaps(). Sight passes no hook (everything allowed): the R0-0 tests, unchanged, prove it.
tests/r0f_caps_e2e.cjs (its header lists the checks) drives a fake host page, desktop and a touch screen.

    python -m unittest tests.test_r0f_caps
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, needs, png


def media(folder):
    (folder / "r0f_pic.png").write_bytes(png(64, 64, (60, 70, 90)))


@needs()
class R0fCaps(LiveCase):
    make_media = staticmethod(media)

    def test_caps(self) -> None:
        self.assertReport(self.run_page("r0f_caps_e2e.cjs", timeout=300), min_checks=40)


if __name__ == "__main__":
    unittest.main()
