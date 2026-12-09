"""3D notes and the composer's view chips (and the video half: per-frame picture texts, timeline marks) (0.181.1): a view that is already in a note gets no chip, a chip is only for
drawings not added to a note yet. And per-drawing picture texts typed before the note exists (0.182.0).

    python -m unittest tests.test_note3d_chips
"""
from __future__ import annotations

import unittest

from tests.fixtures_3d import make_glb
from tests.r0_harness import LiveCase, make_video, needs


def media(folder):
    make_glb(folder / "m_boxes.glb")


class Note3DChips(LiveCase):
    make_media = staticmethod(media)

    def test_chips(self) -> None:
        self.assertReport(self.run_page("note3d_chips_e2e.cjs", timeout=600), min_checks=17)


def video_media(folder):
    make_video(folder / "v_clip.mp4", 320, 240, 25, 4)


@needs(ffmpeg=True)
class NoteVideoTexts(LiveCase):
    make_media = staticmethod(video_media)

    def test_video_texts(self) -> None:
        self.assertReport(self.run_page("note_video_texts_e2e.cjs", timeout=600), min_checks=17)


if __name__ == "__main__":
    unittest.main()
