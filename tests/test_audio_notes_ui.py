"""Notes on audio files in the page (annotate.js audio kind, index.html mountWave → annot.bindAudio):
tests/audio_notes_e2e.cjs (its header lists the checks) on a temporary library, desktop and a phone-size touch screen.

    python -m unittest tests.test_audio_notes_ui
"""
from __future__ import annotations

import math
import struct
import unittest
import wave

from tests.r0_harness import LiveCase, needs


def media(folder):
    rate, secs = 22050, 6
    with wave.open(str(folder / "an_tone.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"".join(struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / rate))) for i in range(rate * secs)))


@needs()
class AudioNotesUi(LiveCase):
    make_media = staticmethod(media)

    def test_audio_notes(self) -> None:
        self.assertReport(self.run_page("audio_notes_e2e.cjs", timeout=180), min_checks=17)


if __name__ == "__main__":
    unittest.main()
