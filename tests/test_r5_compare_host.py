"""Coreline R5 (docs/PLAN-coreline.md, "version compare"): compare.js hostable by a page that is not Sight —
relative imports (served under /vendor/sight/ with /static/ blocked), host.container, the labels hook (compare.*
keys in labels.js). tests/r5_compare_host_e2e.cjs (its header lists the checks) drives the fake host page
tests/r5_compare_host.html, desktop and a phone. Sight's own compare is pinned by tests.test_r0_views (unchanged).

    python -m unittest tests.test_r5_compare_host
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, needs, png


def media(folder):
    (folder / "r5_pic.png").write_bytes(png(64, 64, (60, 70, 90)))


@needs()
class R5CompareHost(LiveCase):
    make_media = staticmethod(media)

    def test_compare_host(self) -> None:
        self.assertReport(self.run_page("r5_compare_host_e2e.cjs", timeout=180), min_checks=30)


if __name__ == "__main__":
    unittest.main()
