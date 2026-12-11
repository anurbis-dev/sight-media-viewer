"""serve_video's range responses: an open range (``bytes=N-``, what a media element asks for) is answered with at
most VIDEO_RANGE_CAP bytes, so the browser's few sockets to the server are not held by paused players
(app/server.py serve_video)."""
import asyncio
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.server import VIDEO_RANGE_CAP, serve_video  # noqa: E402


class _Req:
    def __init__(self, rng: str | None) -> None:
        self.headers = {"range": rng} if rng else {}


class _Cache:
    def stream(self, path: str, start: int, end: int):
        with open(path, "rb") as fh:
            fh.seek(start)
            yield fh.read(end - start)


async def _body(resp) -> bytes:
    out = b""
    async for chunk in resp.body_iterator:
        out += chunk if isinstance(chunk, bytes) else chunk.encode()
    return out


class VideoRangeTest(unittest.TestCase):
    def setUp(self) -> None:
        fd, self.path = tempfile.mkstemp(suffix=".mp4")
        self.size = VIDEO_RANGE_CAP * 3 + 123
        self.data = os.urandom(self.size)
        with os.fdopen(fd, "wb") as fh:
            fh.write(self.data)

    def tearDown(self) -> None:
        os.unlink(self.path)

    def get(self, rng: str | None):
        resp = serve_video(_Req(rng), self.path, _Cache())
        body = asyncio.run(_body(resp)) if resp.status_code in (200, 206) else b""
        return resp, body

    def test_an_open_range_is_capped_and_says_so(self) -> None:
        resp, body = self.get("bytes=100-")
        self.assertEqual(resp.status_code, 206)
        self.assertEqual(resp.headers["content-range"], f"bytes 100-{100 + VIDEO_RANGE_CAP - 1}/{self.size}")
        self.assertEqual(int(resp.headers["content-length"]), VIDEO_RANGE_CAP)
        self.assertEqual(body, self.data[100 : 100 + VIDEO_RANGE_CAP])

    def test_a_small_range_and_the_tail_are_sent_whole(self) -> None:
        resp, body = self.get("bytes=0-1")
        self.assertEqual((resp.status_code, resp.headers["content-range"], body), (206, f"bytes 0-1/{self.size}", self.data[:2]))
        start = self.size - 50
        resp, body = self.get(f"bytes={start}-")
        self.assertEqual((resp.headers["content-range"], body), (f"bytes {start}-{self.size - 1}/{self.size}", self.data[start:]))
        resp, body = self.get("bytes=-10")
        self.assertEqual(body, self.data[-10:])

    def test_no_range_is_the_whole_file_and_a_bad_range_is_416(self) -> None:
        resp, body = self.get(None)
        self.assertEqual((resp.status_code, len(body)), (200, self.size))
        resp, _ = self.get(f"bytes={self.size + 5}-")
        self.assertEqual(resp.status_code, 416)


if __name__ == "__main__":
    unittest.main()
