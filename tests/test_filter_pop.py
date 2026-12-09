"""Filter ▾ (0.183.0): the menu stays open while conditions are picked; a condition's box turns it off / on.

    python -m unittest tests.test_filter_pop
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, png


def media(folder):
    (folder / "a_red.png").write_bytes(png(64, 48, (220, 40, 40)))
    (folder / "b_blue.png").write_bytes(png(64, 48, (40, 60, 220)))


class FilterPop(LiveCase):
    make_media = staticmethod(media)

    def test_filter_pop(self) -> None:
        res = self.run_page("filter_pop_e2e.cjs", timeout=300)
        self.assertReport(res, min_checks=25)


if __name__ == "__main__":
    unittest.main()
