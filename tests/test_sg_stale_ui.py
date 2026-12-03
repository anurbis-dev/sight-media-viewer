"""The review panel against the tracker's notes (annotate.js trkCheck / trkStale / paintSyncing): a linked file with no
notes here syncs as soon as it opens; one with notes of its own gets an amber link button while it and the tracker
differ; a sync shuts the panel under a "Syncing…" cover. tests/sg_stale_e2e.cjs (its header lists the checks) on a
temporary library and the fake ShotGrid (tests/sg_fake_server.cjs). No network.

    python -m unittest tests.test_sg_stale_ui
"""
from __future__ import annotations

import json
import subprocess
import time
import unittest
import urllib.request

from app.shotgrid import ShotGridService
from tests.r0_harness import NODE, LiveCase, needs, png


def media(folder):
    (folder / "a_mine.png").write_bytes(png(64, 48, (40, 90, 160)))
    (folder / "b_empty.png").write_bytes(png(64, 48, (160, 90, 40)))


def sg_add(site: str, body: dict) -> dict:
    req = urllib.request.Request(site + "/__fake/add", method="POST", data=json.dumps(body).encode())
    return json.loads(urllib.request.urlopen(req).read())


@needs()
class SgStaleUi(LiveCase):
    make_media = staticmethod(media)
    fake = None

    @classmethod
    def seed(cls) -> None:
        cls.fake = subprocess.Popen([NODE, "sg_fake_server.cjs"], stdout=subprocess.PIPE, text=True,
                                    cwd=str(__import__("pathlib").Path(__file__).resolve().parent))
        cls.site = json.loads(cls.fake.stdout.readline())["site"]
        ShotGridService(cls.lib.root).configure({"site": cls.site, "script": "sight", "key": "secret",
                                                 "logins": {"Bob Smith": "bob"}, "sudo": True})
        user = {"type": "HumanUser", "id": 7, "name": "Bob Smith"}
        for vid, text in ((77, "From SG on 77"), (78, "From SG on 78")):
            sg_add(cls.site, {"type": "Note", "content": text, "subject": "s", "sg_status_list": "opn", "user": user,
                              "note_links": [{"type": "Version", "id": vid}]})
        now = int(time.time() * 1000)
        cls.lib.add_annotation({"id": "c" * 16, "kind": "note", "scope": "asset", "target_asset_id": cls.ids["a_mine.png"],
                                "data": {"text": "Mine", "author": "Bob Smith", "created": now - 60000, "status": "open",
                                         "ctx": {}, "shots": [], "replies": []}})

    @classmethod
    def tearDownClass(cls) -> None:
        super().tearDownClass()
        if cls.fake:
            cls.fake.terminate()
            cls.fake.wait(5)
            cls.fake.stdout.close()

    def test_stale_and_auto_sync(self) -> None:
        self.assertReport(self.run_page("sg_stale_e2e.cjs", timeout=240, site=self.site), min_checks=12)


if __name__ == "__main__":
    unittest.main()
