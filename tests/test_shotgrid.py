"""ShotGrid link (docs/SHOTGRID.md): app/shotgrid.py's config store, the sync core against a fake site
(tests/sg_unit.cjs) and the whole path through Sight's server (tests/sg_sight.cjs: /api/sg/fetch adds the token,
/api/review/import merges). Needs node; the fake ShotGrid is tests/sg_fake_server.cjs. No network.

    python -m unittest tests.test_shotgrid
"""
from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.library import Library  # noqa: E402
from app.shotgrid import ShotGridService, site_url, valid_site  # noqa: E402

NODE = shutil.which("node")


class ConfigTest(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = Path(tempfile.mkdtemp())
        self.sg = ShotGridService(self.dir)

    def tearDown(self) -> None:
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_store(self):
        self.assertFalse(self.sg.status()["configured"])
        self.assertFalse(self.sg.configure({"site": "http://studio.example"}))   # plain http only on this machine
        self.assertFalse(self.sg.configure({"site": "https://u:p@studio.example"}))
        self.assertFalse(self.sg.configure({"site": "https://studio.example/some/path"}))
        self.assertFalse(self.sg.configure({"site": "studio.example", "script": "s", "key": "has space"}))
        self.assertFalse(self.sg.configure({"site": "studio.example", "statusMap": {"weird": "x"}}))
        self.assertTrue(self.sg.configure({"site": "studio.example/", "script": "sight", "key": " k1 ",
                                           "statusMap": {"done": "fin", "open": " "}, "logins": {"Ann": "ann"}, "sudo": True}))
        st = self.sg.status()
        self.assertEqual((st["configured"], st["site"], st["script"], st["hasKey"], st["statusMap"], st["logins"], st["sudo"]),
                         (True, "https://studio.example", "sight", True, {"done": "fin"}, {"Ann": "ann"}, True))
        self.assertNotIn("k1", json.dumps(st))
        self.assertEqual(json.loads((self.dir / "shotgrid.json").read_text())["key"], "k1")
        # no "key": kept while site + script stay; another site drops it (the key never follows the address)
        self.assertTrue(self.sg.configure({"site": "https://studio.example", "script": "sight"}))
        self.assertTrue(self.sg.status()["hasKey"])
        self.assertTrue(self.sg.configure({"site": "https://evil.example", "script": "sight"}))
        self.assertFalse(self.sg.status()["hasKey"])
        self.assertTrue(self.sg.configure({}))
        self.assertFalse((self.dir / "shotgrid.json").exists())

    def test_tracker_entry_only_while_connected(self):
        # docs/PLAN-trackers.md decision 10: /api/trackers lists ShotGrid only while it is usable (site + script + key)
        self.assertIsNone(self.sg.tracker())
        self.assertTrue(self.sg.configure({"site": "studio.example:8443", "script": "sight"}))   # no key yet
        self.assertIsNone(self.sg.tracker())
        self.assertFalse(self.sg.status()["configured"])
        self.assertTrue(self.sg.configure({"site": "studio.example:8443", "script": "sight", "key": "k"}))
        self.assertEqual(self.sg.tracker(), {"id": "shotgrid", "kind": "shotgrid", "key": "shotgrid:studio.example:8443", "name": "ShotGrid",
                                             "site": "https://studio.example:8443", "host": "studio.example:8443", "note": "",
                                             "auth": "script", "login": "", "expired": False})
        self.assertTrue(self.sg.configure({"site": "studio.example:8443", "script": "sight", "key": ""}))   # Disconnect
        self.assertIsNone(self.sg.tracker())
        self.assertEqual(self.sg.status()["site"], "https://studio.example:8443", "a disconnect keeps the site for the next connect")

    def test_sudo_only_when_on_and_no_token_path(self):
        from unittest import mock
        self.sg.configure({"site": "https://studio.example", "script": "s", "key": "k", "sudo": False})
        seen = []
        with mock.patch.object(ShotGridService, "_token", lambda self_, c, sudo, fresh=False: seen.append(sudo) or "T"), \
                mock.patch("app.shotgrid._opener_for") as op:
            op.return_value.open.return_value.__enter__.return_value = mock.Mock(status=200, headers={"Content-Type": "application/json"}, read=lambda n=0: b"{}")
            self.sg.forward("GET", "https://studio.example/api/v1.1/entity/projects", None, {}, sudo="boss")
            self.assertEqual(seen, [""], "sudo ignored while 'post as the reviewer' is off")
            from app.shotgrid import SgError
            for path in ("/API/V1.1/AUTH/ACCESS_TOKEN", "/api/v1.1/auth/access_toke%6E"):
                with self.assertRaises(SgError):
                    self.sg.forward("POST", "https://studio.example" + path, b"", {})

    def test_session_is_never_set_from_the_page(self):
        # the user's sign-in (0.177): a session token comes only from an approved browser sign-in, never from a save
        self.assertFalse(self.sg.configure({"site": "studio.example", "auth": "user", "session": "forged"}))
        self.assertFalse(self.sg.configure({"site": "studio.example", "auth": "nobody"}))
        self.assertTrue(self.sg.configure({"site": "studio.example", "auth": "user"}))
        self.assertFalse(self.sg.status()["configured"], "signed in with the account but no session yet")
        self.assertEqual(self.sg.status()["auth"], "user")
        self.assertTrue(self.sg.configure(self.sg.signin_settings("https://studio.example"), session=("S1", "ann")))
        st = self.sg.status()
        self.assertEqual((st["configured"], st["auth"], st["login"], st["hasSession"], st["expired"]), (True, "user", "ann", True, False))
        self.assertNotIn("S1", json.dumps(st))
        self.assertEqual(self.sg.tracker()["note"], "ann")
        # a save of other settings keeps the session; another site drops it; "session": "" signs out
        self.assertTrue(self.sg.configure({"site": "studio.example", "auth": "user", "logins": {"A": "a"}}))
        self.assertTrue(self.sg.status()["hasSession"])
        self.assertTrue(self.sg.configure({"site": "studio.example", "auth": "user", "session": ""}))
        self.assertFalse(self.sg.status()["hasSession"])
        self.assertTrue(self.sg.configure(self.sg.signin_settings("https://studio.example"), session=("S2", "ann")))
        self.assertTrue(self.sg.configure({"site": "other.example", "auth": "user"}))
        self.assertFalse(self.sg.status()["hasSession"], "a session never follows the address")
        # a new site with nothing set up offers the account; one with a script keeps showing the script
        self.assertTrue(self.sg.configure({"site": "studio.example", "script": "s", "key": "k", "auth": "script"}))
        self.assertEqual(self.sg.status()["auth"], "script")
        # 0.177.1: the script choice is stored — a save without the key yet (or Remove) keeps showing the script
        self.assertTrue(self.sg.configure({"site": "studio.example", "script": "s", "key": "", "auth": "script"}))
        self.assertEqual(self.sg.status()["auth"], "script")
        self.assertTrue(self.sg.configure({"site": "studio.example", "script": "s", "logins": {"A": "a"}}))   # auth missing = kept
        self.assertEqual(self.sg.status()["auth"], "script")
        # a setup from before 0.177.1 (no choice stored): a script name without its key offers the account, the name stays
        (self.dir / "shotgrid.json").write_text(json.dumps({"site": "https://studio.example", "script": "s"}), encoding="utf-8")
        st = self.sg.status()
        self.assertEqual((st["auth"], st["script"], st["hasKey"]), ("user", "s", False))
        self.assertTrue(self.sg.configure({"site": "studio.example", "script": "s"}))   # an API save without auth keeps "none made"
        self.assertEqual(self.sg.status()["auth"], "user")

    def test_user_session_never_sudo_and_no_internal_api(self):
        from unittest import mock
        from app.shotgrid import SgError
        self.sg.configure({"site": "https://studio.example", "script": "s", "key": "k", "sudo": True, "auth": "user"})
        self.sg.configure(self.sg.signin_settings("https://studio.example"), session=("S", "ann"))
        seen = []
        with mock.patch.object(ShotGridService, "_token", lambda self_, c, sudo, fresh=False: seen.append(sudo) or "T"), \
                mock.patch("app.shotgrid._opener_for") as op:
            op.return_value.open.return_value.__enter__.return_value = mock.Mock(status=200, headers={"Content-Type": "application/json"}, read=lambda n=0: b"{}")
            self.sg.forward("GET", "https://studio.example/api/v1.1/entity/projects", None, {}, sudo="boss")
            self.assertEqual(seen, [""], "signed in as the user: never acts as anyone else")
            with self.assertRaises(SgError):
                self.sg.forward("PUT", "https://studio.example/internal_api/app_session_request/x", b"", {})

    def test_cache_limit_and_eviction(self):
        self.sg.configure({"site": "https://studio.example", "script": "s", "key": "k", "cacheLimitGB": 1})
        self.assertEqual(self.sg.status()["cacheLimitGB"], 1)
        self.assertTrue(self.sg.configure({"site": "https://studio.example", "script": "s"}))   # missing: kept
        self.assertEqual(self.sg.status()["cacheLimitGB"], 1)
        self.assertFalse(self.sg.configure({"site": "https://studio.example", "script": "s", "cacheLimitGB": -1}))
        d = self.sg.media_dir() / "studio.example"
        d.mkdir(parents=True)
        old, new = d / "old.mp4", d / "new.mp4"
        old.write_bytes(b"x" * 1000); new.write_bytes(b"y" * 1000)
        os.utime(old, (1, 1))
        gb = 1024 ** 3
        from unittest import mock
        roomy = mock.patch("app.shotgrid.shutil.disk_usage", return_value=mock.Mock(free=100 * gb))
        roomy.start(); self.addCleanup(roomy.stop)
        self.sg.make_room(gb - 1500)   # 2000 used + need > 1 GB: the oldest goes, the newer stays
        self.assertFalse(old.exists()); self.assertTrue(new.exists())
        from app.shotgrid import SgError
        with self.assertRaises(SgError):
            self.sg.make_room(2 * gb)  # more than the limit itself: refused, nothing deleted
        self.assertTrue(new.exists())
        # a download under way (.part) and a file opened a minute ago are never evicted; they still count
        part, recent = d / "x.mp4.part", d / "recent.mp4"
        part.write_bytes(b"p" * 1000); recent.write_bytes(b"r" * 1000)
        os.utime(part, (1, 1)); os.utime(recent, (time.time() - 60, 1))
        with self.assertRaises(SgError):
            self.sg.make_room(gb - 2500)   # only `new` (recent too) could go: refused before deleting
        self.assertTrue(part.exists() and recent.exists() and new.exists())
        self.assertTrue(self.sg.configure({"site": "https://studio.example", "script": "s", "cacheLimitGB": 0}))   # Auto
        self.sg.make_room(1000)        # room on the disk: nothing goes
        self.assertTrue(new.exists())

    def test_site_rules(self):
        self.assertEqual(site_url("x.shotgunstudio.com/api/v1.1"), "https://x.shotgunstudio.com")
        self.assertTrue(valid_site("http://127.0.0.1:9000"))
        self.assertFalse(valid_site("ftp://x"))


@unittest.skipUnless(NODE, "node is not installed")
class CoreTest(unittest.TestCase):
    def test_sync_core(self):
        r = subprocess.run([NODE, str(ROOT / "tests" / "sg_unit.cjs")], capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_tracker_view(self):
        r = subprocess.run([NODE, str(ROOT / "tests" / "trk_view.mjs")], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@unittest.skipUnless(NODE, "node is not installed")
class SightPathTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        import uvicorn
        from app.server import build_app

        cls.tmp = Path(tempfile.mkdtemp(prefix="sight-sg-"))
        cls.fake = subprocess.Popen([NODE, str(ROOT / "tests" / "sg_fake_server.cjs")], stdout=subprocess.PIPE, text=True)
        cls.site = json.loads(cls.fake.stdout.readline())["site"]
        cls.lib = Library(cls.tmp / "home")
        # a real file in a real source: the page's library scan (the browser test) must find it there
        clips = cls.tmp / "clips"
        clips.mkdir()
        (clips / "sh010.png").write_bytes(__import__("base64").b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="))
        sid = cls.lib.add_source(str(clips))["id"]
        deadline = time.time() + 20
        while time.time() < deadline and not cls.lib.query("SELECT id FROM assets WHERE source_id=? AND status='ready'", (sid,)):
            time.sleep(0.1)
        cls.aid = cls.lib.query("SELECT id FROM assets WHERE source_id=?", (sid,))[0]["id"]
        now = int(time.time() * 1000)
        cls.lib.add_annotation({"id": "a" * 16, "kind": "note", "scope": "asset", "target_asset_id": cls.aid,
                                "data": {"text": "Mine", "author": "Bob Smith", "created": now - 60000, "status": "open",
                                         "ctx": {"t": 1, "hold": 0}, "shots": [], "replies": []}})
        ShotGridService(cls.lib.root).configure({"site": cls.site, "script": "sight", "key": "secret",
                                                 "logins": {"Bob Smith": "bob"}, "sudo": True})
        # a note written on ShotGrid, with a picture
        req = urllib.request.Request(cls.site + "/__fake/add", method="POST", data=json.dumps(
            {"type": "Note", "content": "From ShotGrid", "subject": "s", "sg_status_list": "opn",
             "user": {"type": "HumanUser", "id": 7, "name": "Bob Smith"}, "note_links": [{"type": "Version", "id": 77}]}).encode())
        sgn = json.loads(urllib.request.urlopen(req).read())
        png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        req = urllib.request.Request(cls.site + "/__fake/add", method="POST", data=json.dumps(
            {"type": "Attachment", "note": sgn["id"], "filename": "ref.png", "file": {"name": "ref.png", "base64": png, "type": "image/png"}}).encode())
        urllib.request.urlopen(req).read()
        cls.port = free_port()
        cls.server = uvicorn.Server(uvicorn.Config(build_app(cls.lib), host="127.0.0.1", port=cls.port, log_level="warning"))
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()
        for _ in range(100):
            if cls.server.started:
                break
            time.sleep(0.05)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.should_exit = True
        cls.thread.join(5)
        cls.fake.terminate()
        cls.fake.wait(5)
        cls.fake.stdout.close()
        for w in list(cls.lib._watchers.values()):  # the folder watchers would outlive the database
            w.stop()
            w.join(5)
        cls.lib.close()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_guard(self):
        base = f"http://127.0.0.1:{self.port}/api/sg/fetch?url=" + urllib.parse.quote(self.site + "/api/v1.1/entity/projects")
        for headers, want in (({}, 403), ({"X-Sight": "1", "Host": "evil.example:80"}, 403), ({"X-Sight": "1"}, 404)):  # (passed the guard: the fake has no plain GET of a list)
            req = urllib.request.Request(base, headers=headers)
            try:
                code = urllib.request.urlopen(req).status
            except urllib.error.HTTPError as e:
                code = e.code
            self.assertEqual(code, want, headers)

    def test_sg_local_first_in_the_browser(self):
        if subprocess.run([NODE, "-e", "require('playwright')"], capture_output=True, cwd=ROOT / "tests").returncode:
            self.skipTest("Playwright is not available")
        r = subprocess.run([NODE, str(ROOT / "tests" / "sg_local_e2e.cjs"), f"http://127.0.0.1:{self.port}", self.site],
                           capture_output=True, text=True, timeout=180, cwd=ROOT / "tests")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_sg_view_in_the_browser(self):
        if subprocess.run([NODE, "-e", "require('playwright')"], capture_output=True, cwd=ROOT / "tests").returncode:
            self.skipTest("Playwright is not available")
        r = subprocess.run([NODE, str(ROOT / "tests" / "sg_view_e2e.cjs"), f"http://127.0.0.1:{self.port}", self.site],
                           capture_output=True, text=True, timeout=180, cwd=ROOT / "tests")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_sg_reload_in_the_browser(self):
        if subprocess.run([NODE, "-e", "require('playwright')"], capture_output=True, cwd=ROOT / "tests").returncode:
            self.skipTest("Playwright is not available")
        r = subprocess.run([NODE, str(ROOT / "tests" / "sg_reload_e2e.cjs"), f"http://127.0.0.1:{self.port}", self.site],
                           capture_output=True, text=True, timeout=180, cwd=ROOT / "tests")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_sg_chips_in_the_browser(self):
        if subprocess.run([NODE, "-e", "require('playwright')"], capture_output=True, cwd=ROOT / "tests").returncode:
            self.skipTest("Playwright is not available")
        r = subprocess.run([NODE, str(ROOT / "tests" / "sg_chips_e2e.cjs"), f"http://127.0.0.1:{self.port}", self.site],
                           capture_output=True, text=True, timeout=180, cwd=ROOT / "tests")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_thumb_cache_and_open(self):
        base = f"http://127.0.0.1:{self.port}"
        r = urllib.request.urlopen(base + "/api/sg/thumb/78?u=a")
        self.assertEqual((r.status, r.headers.get("Content-Type")), (200, "image/png"))
        self.assertEqual(urllib.request.urlopen(base + "/api/sg/thumb/79?kind=filmstrip&u=a").status, 204, "no filmstrip: no content")
        meta = next((self.lib.root / "sg_cache" / "thumbs").rglob("78_image.json"))
        self.assertEqual(json.loads(meta.read_text())["u"], "a")
        post = lambda: json.loads(urllib.request.urlopen(urllib.request.Request(base + "/api/sg/open/78", method="POST", headers={"X-Sight": "1"})).read())
        a1 = post()
        f1 = Path(a1["asset"]["path"])
        m1 = f1.stat().st_mtime
        time.sleep(0.05)
        a2 = post()
        self.assertEqual(a1["asset"]["id"], a2["asset"]["id"], "opened twice: one file, one asset")
        self.assertEqual(f1.stat().st_mtime, m1, "a reopen touches only atime (no re-thumbnail)")
        req = urllib.request.Request(base + "/api/sg/thumb/78?u=a", headers={"Sec-Fetch-Site": "cross-site"})
        with self.assertRaises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(req)
        self.assertEqual(e.exception.code, 403, "another site cannot embed the thumbnails")
        st = json.loads(urllib.request.urlopen(base + "/api/sg/status").read())
        self.assertTrue(st["cacheSource"], "the media cache source is named (the sidebar hides it by id)")
        self.assertEqual(a1["version"]["code"], "sh020_anim_v001")
        a3 = json.loads(urllib.request.urlopen(urllib.request.Request(base + "/api/sg/open/79", method="POST", headers={"X-Sight": "1"})).read())
        self.assertTrue(a3["asset"]["name"].endswith(".jpg"), "no uploaded movie: the Version's picture")

    def test_local_copy_then_deleted_on_the_site(self):
        base = f"http://127.0.0.1:{self.port}/api/trackers/shotgrid"
        png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

        def fake(path, body):
            req = urllib.request.Request(self.site + path, method="POST", data=json.dumps(body).encode())
            return json.loads(urllib.request.urlopen(req).read())

        def post(path):
            req = urllib.request.Request(base + path, method="POST", headers={"X-Sight": "1"})
            try:
                r = urllib.request.urlopen(req)
                return r.status, json.loads(r.read())
            except urllib.error.HTTPError as e:
                return e.code, json.loads(e.read() or b"{}")

        fake("/__fake/add", {"type": "Version", "id": 90, "code": "sh090_v001", "project": {"type": "Project", "id": 70, "name": "Demo"},
                             "sg_uploaded_movie": {**fake("/__fake/add", {"type": "Attachment", "filename": "x", "file": {"name": "sh090_v001.png", "base64": png, "type": "image/png"}})["this_file"], "name": "sh090_v001.png"}})
        self.assertEqual(post("/local/90"), (200, {"asset": None}), "never opened: nothing cached, no tracker call")
        st, o1 = post("/open/90")
        self.assertEqual(st, 200)
        self.assertTrue(o1["fresh"], "first open downloads")
        st, o2 = post("/open/90")
        self.assertFalse(o2["fresh"], "a reopen reuses the file")
        st, loc = post("/local/90")
        self.assertEqual(loc["asset"]["id"], o1["asset"]["id"], "the cached copy, found without the site")
        f90 = Path(o1["asset"]["path"])
        decoy = f90.with_name("comp__v90.v2__v77.png")   # another Version's file whose stem holds "__v90."
        decoy.write_bytes(b"x")
        decoy.with_name(decoy.name + ".sgsrc").write_text("m", encoding="utf-8")
        os.utime(decoy, (time.time() + 60, time.time() + 60))
        self.assertEqual(post("/local/90")[1]["asset"]["id"], o1["asset"]["id"], "a stem holding the tag is not this Version's")
        st, chk = post("/open/90?check=1")
        self.assertEqual(chk["asset"]["id"], o1["asset"]["id"], "check: the cached copy is current")
        side = f90.with_name(f90.name + ".sgsrc")
        mark = side.read_text(encoding="utf-8")
        side.write_text("an older upload", encoding="utf-8")
        mt = f90.stat().st_mtime
        st, chk = post("/open/90?check=1")
        self.assertEqual((st, chk.get("stale")), (200, True), "check: a newer upload is reported, not downloaded")
        self.assertEqual(f90.stat().st_mtime, mt, "nothing replaced by a check")
        side.write_text(mark, encoding="utf-8")
        fake("/__fake/del", {"type": "Version", "id": 90})   # ShotGrid's Delete: retired (in the trash)
        st, gone = post("/open/90")
        self.assertEqual((st, gone.get("gone")), (404, True), "a Version deleted on the site says so")
        self.assertIn("trash", gone["errors"][0]["title"], "found among the retired Versions (options[return_only]=retired)")
        fake("/__fake/add", {"type": "Version", "id": 89, "code": "sh089_v001", "project": {"type": "Project", "id": 70, "name": "Demo"}})
        fake("/__fake/del", {"type": "Version", "id": 89, "purge": True})
        st, purged = post("/open/89?check=1")
        self.assertEqual((st, purged.get("gone")), (404, True), "emptied from the trash: gone as well")
        self.assertIn("no longer exists", purged["errors"][0]["title"])
        from app.shotgrid import SgError, ShotGridService as Svc
        svc = Svc(self.lib.root)
        calls = []

        def proxy_404(method, path, body=None):   # a 404 that is not ShotGrid's own JSON (a proxy's / gateway's page)
            calls.append(path)
            e = SgError(404, "ShotGrid answered 404")
            e.site = False
            raise e
        svc.api = proxy_404
        with self.assertRaises(SgError) as cm:
            svc.fetch_media(90, check_only=True)
        self.assertFalse(cm.exception.gone, "a 404 that is not ShotGrid's answer proves nothing")
        self.assertEqual(len(calls), 1, "and asks nothing more")

        def retired_refused(method, path, body=None):   # ShotGrid's 404, then a site refusing the option (400)
            calls.append(path)
            e = SgError(404 if "return_only" not in path else 400, "x")
            e.site = True
            raise e
        svc.api = retired_refused
        with self.assertRaises(SgError) as cm:
            svc.fetch_media(90, check_only=True)
        self.assertEqual((cm.exception.status, cm.exception.gone), (404, False), "unconfirmed: the first error stands")
        st, nomedia = post("/open/79")
        self.assertFalse(nomedia.get("gone"), "an existing Version is never gone")
        st, f = post("/forget/90")
        self.assertEqual(f["removed"], [o1["asset"]["id"]])
        self.assertFalse(Path(o1["asset"]["path"]).exists(), "the cached file is deleted")
        self.assertFalse(Path(o1["asset"]["path"] + ".sgsrc").exists(), "and its upload mark")
        self.assertIsNone(self.lib.get_asset(o1["asset"]["id"]), "and its library entry")
        self.assertTrue(decoy.exists(), "another Version's file stays")
        decoy.with_name(decoy.name + ".sgsrc").unlink()
        decoy.unlink()
        self.assertEqual(post("/local/90"), (200, {"asset": None}))

    def test_tracker_ui_only_while_connected(self):
        # docs/PLAN-trackers.md stage 5a: the page starts with ShotGrid disconnected (no key), connects / disconnects live
        if subprocess.run([NODE, "-e", "require('playwright')"], capture_output=True, cwd=ROOT / "tests").returncode:
            self.skipTest("Playwright is not available")
        svc = ShotGridService(self.lib.root)
        svc.configure({"site": self.site, "script": "sight", "key": "", "logins": {"Bob Smith": "bob"}, "sudo": True})
        try:
            r = subprocess.run([NODE, str(ROOT / "tests" / "trackers_e2e.cjs"), f"http://127.0.0.1:{self.port}", self.site],
                               capture_output=True, text=True, timeout=180, cwd=ROOT / "tests")
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        finally:   # the other tests of this class need it connected
            svc.configure({"site": self.site, "script": "sight", "key": "secret", "logins": {"Bob Smith": "bob"}, "sudo": True})

    def test_two_sites_in_the_browser(self):
        # docs/PLAN-trackers.md 5b-2 (4): a second ShotGrid site connected beside the first, then the first disconnected
        if subprocess.run([NODE, "-e", "require('playwright')"], capture_output=True, cwd=ROOT / "tests").returncode:
            self.skipTest("Playwright is not available")
        fake2 = subprocess.Popen([NODE, str(ROOT / "tests" / "sg_fake_server.cjs")], stdout=subprocess.PIPE, text=True)
        try:
            site2 = json.loads(fake2.stdout.readline())["site"]
            r = subprocess.run([NODE, str(ROOT / "tests" / "trackers_multi_e2e.cjs"), f"http://127.0.0.1:{self.port}", self.site, site2, self.aid],
                               capture_output=True, text=True, timeout=180, cwd=ROOT / "tests")
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual(ShotGridService.slots(self.lib.root), [1, 2], "the second site in shotgrid-2.json")
        finally:   # back to one site, connected (the other tests of this class)
            fake2.terminate()
            fake2.wait(5)
            fake2.stdout.close()
            (self.lib.root / "shotgrid-2.json").unlink(missing_ok=True)
            ShotGridService(self.lib.root).configure({"site": self.site, "script": "sight", "key": "secret",
                                                     "logins": {"Bob Smith": "bob"}, "sudo": True})
            self.lib.drop_tracker_link(self.aid, "shotgrid:" + urllib.parse.urlsplit(self.site).netloc)

    def test_trackers_endpoint(self):
        got = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{self.port}/api/trackers").read())
        self.assertEqual([(t["id"], t["site"]) for t in got["trackers"]], [("shotgrid", self.site)])
        self.assertNotIn("secret", json.dumps(got))

    def test_sync_through_sight(self):
        r = subprocess.run([NODE, str(ROOT / "tests" / "sg_sight.cjs"), f"http://127.0.0.1:{self.port}", self.aid, self.site],
                           capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


@unittest.skipUnless(NODE, "node is needed for the fake ShotGrid")
class SignInTest(unittest.TestCase):
    """The browser sign-in with the user's own account (0.177, docs/SHOTGRID.md "Sign in"): start → approve on the
    site → the session saved by the server only; the site ends the session → every call answers 401 with
    X-Sight-Session: expired; signing in again brings it back; refused sign-ins; sign out."""

    @classmethod
    def setUpClass(cls) -> None:
        import uvicorn
        from app.server import build_app

        os.environ["SIGHT_SIGNIN_OPEN"] = "0"   # (no real browser opens for a sign-in)
        cls.tmp = Path(tempfile.mkdtemp(prefix="sight-sgsi-"))
        cls.fake = subprocess.Popen([NODE, str(ROOT / "tests" / "sg_fake_server.cjs")], stdout=subprocess.PIPE, text=True)
        cls.site = json.loads(cls.fake.stdout.readline())["site"]
        cls.lib = Library(cls.tmp / "home")
        cls.port = free_port()
        cls.server = uvicorn.Server(uvicorn.Config(build_app(cls.lib), host="127.0.0.1", port=cls.port, log_level="warning"))
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()
        for _ in range(100):
            if cls.server.started:
                break
            time.sleep(0.05)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.should_exit = True
        cls.thread.join(5)
        cls.fake.terminate()
        cls.fake.wait(5)
        cls.fake.stdout.close()
        for w in list(cls.lib._watchers.values()):  # (the media cache source's watcher would outlive the database)
            w.stop()
            w.join(5)
        cls.lib.close()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def call(self, method: str, path: str, body=None, headers=None):
        h = {"X-Sight": "1", **(headers or {})}
        data = None
        if body is not None:
            data, h["Content-Type"] = json.dumps(body).encode(), "application/json"
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, r.headers, json.loads(r.read() or b"null")
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                j = json.loads(raw or b"null")
            except ValueError:
                j = raw.decode("utf-8", "replace")
            return e.code, e.headers, j

    def fake_post(self, path: str, body=None):
        urllib.request.urlopen(urllib.request.Request(self.site + path, method="POST", data=json.dumps(body or {}).encode())).read()

    def sign_in(self, ref: str, login: str = "bob", spare: str = "") -> dict:
        code, _h, got = self.call("POST", f"/api/trackers/{ref}/signin{spare}", {"site": self.site, "open": False})
        self.assertEqual(code, 200, got)
        self.assertTrue(got["url"].startswith(self.site + "/app_session_request/"))
        poll = f"/api/trackers/{ref}/signin?req={got['req']}" + spare.replace("?", "&")
        code, _h, p = self.call("GET", poll)
        self.assertEqual(p["state"], "pending")
        self.fake_post("/__fake/approve", {"login": login})
        code, _h, p = self.call("GET", poll)
        self.assertEqual(p["state"], "approved", p)
        return p

    def start(self, ref: str, spare: str = "") -> str:
        code, _h, got = self.call("POST", f"/api/trackers/{ref}/signin{spare}", {"site": self.site, "open": False})
        self.assertEqual(code, 200, got)
        return f"/api/trackers/{ref}/signin?req={got['req']}" + spare.replace("?", "&")

    def test_sign_in_expire_renew_sign_out(self):
        # a new site: through the kind's spare slot (as Add Tracker does)
        p = self.sign_in("shotgrid", "bob", "?spare=1")
        self.assertEqual(p["login"], "bob")
        st = p["status"]
        self.assertEqual((st["configured"], st["auth"], st["login"], st["expired"]), (True, "user", "bob", False))
        self.assertNotIn("sess", json.dumps(p), "the session token never reaches the page")
        self.assertNotIn("gen", p)
        key = st["key"]
        ref = urllib.parse.quote(key, safe="")
        code, _h, tl = self.call("GET", "/api/trackers")
        self.assertEqual([(t["key"], t["login"], t["expired"]) for t in tl["trackers"]], [(key, "bob", False)])
        projects = f"/api/trackers/{ref}/fetch?url=" + urllib.parse.quote(self.site + "/api/v1.1/entity/projects/70")
        code, _h, j = self.call("GET", projects)
        self.assertEqual(code, 200, j)
        # the page may not reach the sign-in endpoints itself
        code, _h, _j = self.call("PUT", f"/api/trackers/{ref}/fetch?url=" + urllib.parse.quote(self.site + "/internal_api/app_session_request/x"), {})
        self.assertEqual(code, 400)
        # the site ends the session: the next call answers 401 + the header the page's re-login window waits for
        self.fake_post("/__fake/expire")
        code, h, j = self.call("GET", projects)
        self.assertEqual((code, h.get("X-Sight-Session"), j.get("session")), (401, "expired", "expired"), j)
        code, _h, st = self.call("GET", f"/api/trackers/{ref}/status")
        self.assertEqual((st["configured"], st["expired"]), (True, True), "still connected (the controls stay), expired")
        code, _h, tl = self.call("GET", "/api/trackers")
        self.assertTrue(tl["trackers"][0]["expired"])
        code, h, _j = self.call("POST", f"/api/trackers/{ref}/open/77")
        self.assertEqual((code, h.get("X-Sight-Session")), (401, "expired"), "the server's own calls say so too")
        # two sign-ins at once (the re-login window and Settings…) keep their own requests
        a_poll, b_poll = self.start(ref), self.start(ref)
        self.fake_post("/__fake/approve", {"login": "bob"})   # (the newest: b)
        self.assertEqual(self.call("GET", a_poll)[2]["state"], "pending")
        p = self.call("GET", b_poll)[2]
        self.assertEqual(p["state"], "approved", p)
        self.assertFalse(p["status"]["expired"])
        self.call("DELETE", a_poll)
        self.assertEqual(self.call("GET", a_poll)[2]["state"], "none")
        code, _h, j = self.call("GET", projects)
        self.assertEqual(code, 200, j)
        # a refused sign-in (or one that expired on the site): "denied", nothing changes
        poll = self.start(ref)
        self.fake_post("/__fake/deny")
        self.assertEqual(self.call("GET", poll)[2]["state"], "denied")
        self.assertEqual(self.call("GET", poll)[2]["state"], "none")
        self.assertEqual(self.call("GET", projects)[0], 200)
        # a site that is not ShotGrid / has no sign-in: a clear refusal
        code, _h, j = self.call("POST", "/api/trackers/shotgrid/signin?spare=1", {"site": "http://127.0.0.1:1", "open": False})
        self.assertEqual(code, 502, j)
        # Remove while a sign-in waits: its approval afterwards brings nothing back
        poll = self.start(ref)
        code, _h, st = self.call("PUT", f"/api/trackers/{ref}/config", {"site": self.site, "auth": "user", "session": ""})
        self.assertEqual((code, st["configured"], st["hasSession"]), (200, False, False))
        self.fake_post("/__fake/approve", {"login": "bob"})
        self.assertEqual(self.call("GET", poll)[2]["state"], "none")
        code, _h, tl = self.call("GET", "/api/trackers")
        self.assertEqual(tl["trackers"], [], "removed stays removed")
        # a sign-in on another site than the one a slot keeps (Add Tracker over a removed site's settings): saved
        port = urllib.parse.urlsplit(self.site).port
        code, _h, st = self.call("PUT", "/api/trackers/shotgrid/config?spare=1", {"site": f"http://localhost:{port}", "script": "old", "auth": "script"})
        self.assertEqual((code, st["configured"]), (200, False))
        p = self.sign_in("shotgrid", "bob", "?spare=1")
        self.assertEqual((p["status"]["site"], p["status"]["configured"]), (self.site, True), p)
        # switching to the script cancels a waiting sign-in and drops the session
        poll = self.start(ref)
        code, _h, st = self.call("PUT", f"/api/trackers/{ref}/config", {"site": self.site, "auth": "script"})
        self.assertEqual((st["configured"], st["hasSession"]), (False, False))
        self.fake_post("/__fake/approve", {"login": "bob"})
        self.assertEqual(self.call("GET", poll)[2]["state"], "none")
        self.sign_in(ref)
        code, _h, st = self.call("PUT", f"/api/trackers/{ref}/config", {"site": self.site, "auth": "script"})
        self.assertEqual((st["configured"], st["hasSession"]), (False, False))


if __name__ == "__main__":
    unittest.main()
