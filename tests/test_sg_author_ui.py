"""Who writes a note while signed in to ShotGrid with the user's own account (0.193.2, annotate.js trkAuthor): the
user's ShotGrid name on a file linked to that site, the typed-in name elsewhere. tests/sg_author_e2e.cjs on a temporary
library and the fake ShotGrid (tests/sg_fake_server.cjs). No network.

    python -m unittest tests.test_sg_author_ui
"""
from __future__ import annotations

import json
import subprocess
import unittest
import urllib.request

from app.shotgrid import ShotGridService
from tests.r0_harness import NODE, LiveCase, needs, png


def media(folder):
    (folder / "a_linked.png").write_bytes(png(64, 48, (40, 90, 160)))
    (folder / "b_local.png").write_bytes(png(64, 48, (160, 90, 40)))


def call(method: str, url: str, data: bytes | None = None) -> dict:
    req = urllib.request.Request(url, method=method, data=data)
    return json.loads(urllib.request.urlopen(req).read() or b"{}")


@needs()
class SgAuthorUi(LiveCase):
    make_media = staticmethod(media)
    fake = None

    @classmethod
    def seed(cls) -> None:
        cls.fake = subprocess.Popen([NODE, "sg_fake_server.cjs"], stdout=subprocess.PIPE, text=True,
                                    cwd=str(__import__("pathlib").Path(__file__).resolve().parent))
        cls.site = json.loads(cls.fake.stdout.readline())["site"]
        # the browser sign-in as the site answers it (signin_start / signin_poll), approved as bob
        rid = call("POST", cls.site + "/internal_api/app_session_request", b"appName=Sight&machineId=t")["sessionRequestId"]
        call("POST", cls.site + "/__fake/approve", json.dumps({"login": "bob"}).encode())
        tok = call("PUT", cls.site + "/internal_api/app_session_request/" + rid, b"")["sessionToken"]
        # (a "Post as the reviewer" left from the script: ignored while signed in as the user)
        ShotGridService(cls.lib.root).configure({"site": cls.site, "auth": "user", "sudo": True, "logins": {"Ann": "ann"}},
                                                session=(tok, "bob"))

    @classmethod
    def tearDownClass(cls) -> None:
        super().tearDownClass()
        if cls.fake:
            cls.fake.terminate()
            cls.fake.wait(5)
            cls.fake.stdout.close()

    def test_author(self) -> None:
        self.assertReport(self.run_page("sg_author_e2e.cjs", timeout=180, site=self.site), min_checks=4)


if __name__ == "__main__":
    unittest.main()
