"""The tool preview (0.184.0): a change to a tool's settings shows a sample drawn with them under the props bar.

    python -m unittest tests.test_tool_preview
"""
from __future__ import annotations

import unittest

from tests.r0_harness import LiveCase, png


def media(folder):
    (folder / "pic.png").write_bytes(png(640, 400, (90, 110, 130)))


class ToolPreview(LiveCase):
    make_media = staticmethod(media)

    def test_tool_preview(self) -> None:
        res = self.run_page("tool_preview_e2e.cjs", timeout=300)
        self.assertReport(res, min_checks=45)


if __name__ == "__main__":
    unittest.main()
