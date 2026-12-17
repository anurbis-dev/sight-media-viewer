"""Pictures in a sequence and the library's Export notes (0.195). tests/seq_stills_e2e.cjs lists the checks.

    python -m unittest tests.test_seq_stills
"""
from __future__ import annotations

import time
import unittest
from pathlib import Path
from unittest import mock

from tests.r0_harness import LiveCase, make_video, needs, png, png_quadrants

OBJ = "v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n"


def media(folder: Path) -> None:
    (folder / "p_a.png").write_bytes(png_quadrants(800, 600))
    (folder / "p_b.png").write_bytes(png(640, 480, (40, 120, 200)))
    make_video(folder / "v_a.mp4", 320, 240, 25, 2)
    (folder / "m_box.obj").write_text(OBJ, encoding="utf-8")


@needs(ffmpeg=True)
class SeqStills(LiveCase):
    """Exports land in a folder of this test (never the user's Downloads) and open no file manager."""
    make_media = staticmethod(media)
    ui_settings = {**LiveCase.ui_settings, "sight.reviewer": "Seq Tester"}

    @classmethod
    def _start(cls) -> None:
        cls.out = cls.tmp / "exports"
        cls.out.mkdir()
        cls.patches = [mock.patch("app.review.export_dir", lambda root: cls.out),
                       mock.patch("app.server.reveal_paths", lambda paths: 0)]
        for p in cls.patches:
            p.start()
            cls.addClassCleanup(p.stop)
        super()._start()

    @classmethod
    def seed(cls) -> None:
        now = int(time.time() * 1000)
        notes = {"p_a.png": None, "v_a.mp4": {"t": 1.0}, "m_box.obj": None}
        for i, (name, ctx) in enumerate(notes.items()):
            data = {"text": f"note on {name}", "status": "open", "created": now + i}
            if ctx:
                data["ctx"] = ctx
            cls.lib.add_annotation({"id": f"n{i}" * 8, "kind": "note", "scope": "asset",
                                    "target_asset_id": cls.ids[name], "data": data})

    def test_stills_in_sequence_and_grid_export(self) -> None:
        res = self.run_page("seq_stills_e2e.cjs", out=str(self.out))
        self.assertReport(res, min_checks=25)
        pdf = Path((res.get("data") or {}).get("pdf") or "")
        self.assertTrue(pdf.exists(), "the PDF")
        import fitz  # PyMuPDF (the PDF export's own library)
        with fitz.open(pdf) as doc:
            text = "".join(pg.get_text() for pg in doc)
        self.assertIn("note on p_a.png", text)
        self.assertIn("note on v_a.mp4", text)
        self.assertNotIn("note on m_box.obj", text)


if __name__ == "__main__":
    unittest.main()
