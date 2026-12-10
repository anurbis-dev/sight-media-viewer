"""A board saved to a .scnv file and loaded back as a new board (Library.board_file / import_board_file,
review.parse_board_file / embed_shots / store_shots).

    python -m unittest tests.test_board_file
"""
from __future__ import annotations

import json
import shutil
import tempfile
import unittest
from pathlib import Path

from app import review
from app.library import Library


def add_asset(lib: Library, aid: str, path: str, size: int = 10, status: str = "ready") -> None:
    lib.execute(
        "INSERT INTO assets(id, source_id, path, name, ext, kind, size, mtime, added_at, status) VALUES (?,?,?,?,?,?,?,?,?,?)",
        (aid, "src", path, Path(path).name, ".png", "image", size, 1.0, 1, status),
    )


class BoardFileTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="sight-board-file-"))
        self.lib = Library(self.tmp / "home")
        self.bid = self.lib.add_board("Mood")["id"]
        self.lib.update_board(self.bid, {"viewport_x": 12, "viewport_zoom": 2, "color": "#f00"})
        add_asset(self.lib, "a1", "/pics/cat.png")
        self.item = self.lib.add_board_item(self.bid, {"asset_id": "a1", "x": 5, "crop_w": 0.5, "flip_x": True,
                                                       "playback_state": {"t": 1.5}})
        self.gone = self.lib.add_board_item(self.bid, {"asset_id": "zz", "asset_name": "dog.png", "asset_path": "/x/dog.png"})
        self.group = self.lib.add_board_group(self.bid, [self.item["id"]], [], "G")
        self.shot = review.save_shot(self.lib.root, b"\x89PNG fake")
        self.note = self.lib.add_annotation({"scope": "board", "board_id": self.bid, "kind": "note",
                                             "data": {"text": "hi", "shots": [self.shot], "ctx": {"bv": [0, 0, 10, 10]}}})
        self.draw = self.lib.add_annotation({"scope": "board", "board_id": self.bid, "kind": "stroke",
                                             "x": 1, "y": 2, "w": 3, "h": 4,
                                             "data": {"note": self.note["id"], "pts": [0, 0, 0.5]}})

    def tearDown(self) -> None:
        self.lib.conn.close()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def roundtrip(self) -> dict:
        pkg = self.lib.board_file(self.bid)
        pkg["shots"] = review.embed_shots(pkg["annotations"], self.lib.root)
        raw = json.dumps(pkg).encode("utf-8")
        back = review.parse_board_file(raw, self.lib.BOARD_FILE_VERSION)
        return self.lib.import_board_file(back, review.store_shots(self.lib.root, back.get("shots")))

    def test_roundtrip_makes_a_new_board_with_items_groups_notes(self) -> None:
        res = self.roundtrip()
        self.assertNotEqual(res["board"], self.bid)
        self.assertEqual((res["name"], res["items"], res["found"], res["notes"]), ("Mood", 2, 1, 1))
        full = self.lib.board_full(res["board"])
        self.assertEqual((full["board"]["viewport_x"], full["board"]["viewport_zoom"], full["board"]["color"]), (12, 2, "#f00"))
        items = {i["asset_id"]: i for i in full["items"]}
        it = items["a1"]
        self.assertNotEqual(it["id"], self.item["id"])
        self.assertEqual((it["x"], it["crop_w"], it["flip_x"]), (5, 0.5, 1))
        self.assertEqual(json.loads(it["playback_state"]), {"t": 1.5})
        self.assertEqual(it["group_id"], full["groups"][0]["id"])
        self.assertNotEqual(full["groups"][0]["id"], self.group["id"])
        self.assertEqual((items["zz"]["asset_name"], items["zz"]["asset_path"]), ("dog.png", "/x/dog.png"))
        rows = {a["kind"]: a for a in full["annotations"]}
        self.assertNotEqual(rows["note"]["id"], self.note["id"])
        self.assertEqual(rows["stroke"]["data"]["note"], rows["note"]["id"])  # the link follows the new id
        self.assertEqual(rows["note"]["data"]["shots"], [self.shot])
        self.assertEqual((rows["stroke"]["x"], rows["stroke"]["h"]), (1, 4))
        # the original is untouched
        self.assertEqual(len(self.lib.board_full(self.bid)["annotations"]), 2)

    def test_loading_twice_gives_two_boards(self) -> None:
        a, b = self.roundtrip(), self.roundtrip()
        self.assertNotEqual(a["board"], b["board"])
        self.assertEqual(len(self.lib.board_full(b["board"])["annotations"]), 2)

    def test_asset_matched_by_name_and_size_or_disk_path(self) -> None:
        pkg = self.lib.board_file(self.bid)
        self.lib.execute("DELETE FROM assets WHERE id='a1'")
        add_asset(self.lib, "other", "/elsewhere/cat.png", size=10)
        res = self.lib.import_board_file(json.loads(json.dumps(pkg)))
        ids = {i["asset_id"] for i in self.lib.board_full(res["board"])["items"]}
        self.assertIn("other", ids)
        self.assertEqual(res["found"], 1)

    def test_unc_paths_are_never_probed(self) -> None:
        from unittest import mock
        with mock.patch("app.library.Path.is_file", side_effect=AssertionError("probed")):
            for p in ("\\\\srv\\share\\a.png", "//srv/share/a.png", "\\/srv/share/a.png", "/\\srv\\share\\a.png",
                      "\\??\\UNC\\srv\\s\\a.png", "/??/UNC/srv/s/a.png", "\\??\\GLOBALROOT\\Device\\Mup\\srv\\a.png",
                      "C:\\x\\..\\??\\UNC\\srv\\a.png", "rel\\a.png"):
                self.assertEqual(self.lib._board_file_asset({"id": "nope", "path": p, "name": "a.png"}), ("nope", False))

    def test_huge_numbers_raise_overflow_not_a_crash_path(self) -> None:
        # the route maps OverflowError to a 400 (server.import_board_file)
        with self.assertRaises(OverflowError):
            review.parse_board_file(b'{"format": "sight-board", "version": 1e400, "board": {}, "items": []}', 1)
        pkg = json.loads(json.dumps(self.lib.board_file(self.bid)))
        pkg["items"][0]["x"] = 10 ** 30
        with self.assertRaises(OverflowError):
            self.lib.import_board_file(pkg)
        self.assertEqual(len(self.lib.query("SELECT id FROM boards")), 1)  # rolled back

    def test_bad_files_are_refused(self) -> None:
        for raw in (b"nope", b"{}", json.dumps({"format": "sight-board", "version": 99, "board": {}, "items": []}).encode(),
                    json.dumps({"format": "sight-board", "version": 1, "board": {}}).encode()):
            with self.assertRaises(ValueError):
                review.parse_board_file(raw, 1)


    # ---- 0.186: a board bound to its file (Save / Save as / Load, a dropped file's update / copy) ----

    def pkg(self) -> dict:
        return json.loads(json.dumps(self.lib.board_file(self.bid)))

    def test_load_into_replaces_the_content_and_binds(self) -> None:
        other = self.lib.add_board("Other")["id"]
        self.lib.add_board_item(other, {"asset_id": "a1"})
        self.lib.add_annotation({"scope": "board", "board_id": other, "kind": "stroke", "data": {}})
        res = self.lib.import_board_file(self.pkg(), into=other, path="/f/mood.scnv")
        self.assertEqual(res["board"], other)
        full = self.lib.board_full(other)
        self.assertEqual((full["board"]["name"], len(full["items"]), len(full["annotations"]), len(full["groups"])),
                         ("Mood", 2, 2, 1))
        self.assertEqual((full["board"]["file_path"], full["board"]["file_dirty"]), ("/f/mood.scnv", 0))
        self.assertEqual(len(self.lib.board_full(self.bid)["items"]), 2)  # the source board is untouched
        with self.assertRaises(LookupError):
            self.lib.import_board_file(self.pkg(), into="nope")

    def test_update_without_a_path_keeps_the_binding(self) -> None:
        self.lib.set_board_file(self.bid, "/f/mood.scnv")
        self.lib.import_board_file(self.pkg(), into=self.bid, dirty=True)
        b = self.lib.board_by_id(self.bid)
        self.assertEqual((b["file_path"], b["file_dirty"]), ("/f/mood.scnv", 1))
        self.lib.import_board_file(self.pkg(), into=self.bid, dirty=False)
        self.assertEqual(self.lib.board_by_id(self.bid)["file_dirty"], 0)

    def test_copy_is_placed_after_its_board(self) -> None:
        last = self.lib.add_board("Last")["id"]
        res = self.lib.import_board_file(self.pkg(), after=self.bid, name="Mood (copy)")
        order = [b["id"] for b in self.lib.boards()]
        self.assertEqual(order, [self.bid, res["board"], last])
        self.assertEqual(self.lib.board_by_id(res["board"])["name"], "Mood (copy)")
        self.assertIsNone(self.lib.board_by_id(res["board"])["file_path"])

    def test_edits_mark_only_a_bound_board_unsaved(self) -> None:
        self.assertFalse(self.lib.mark_board_edited(self.bid))  # not bound: no dot
        self.lib.set_board_file(self.bid, "/f/mood.scnv")
        self.assertTrue(self.lib.mark_board_edited(self.bid))
        self.assertFalse(self.lib.mark_board_edited(self.bid))  # already unsaved: no second event
        self.lib.set_board_file(self.bid, "/f/mood.scnv")
        self.assertFalse(self.lib.update_board(self.bid, {"viewport_x": 99})["edited"])  # the camera is no edit
        self.assertTrue(self.lib.update_board(self.bid, {"name": "Mood 2"})["edited"])  # (the route marks it)
        self.assertEqual(self.lib.annotation_board(self.note["id"]), self.bid)

    def test_a_dropped_file_finds_its_board(self) -> None:
        self.assertEqual(self.lib.boards_for_file(self.bid, None, "x.scnv")["id"], self.bid)
        self.assertIsNone(self.lib.boards_for_file("gone", None, "mood.scnv"))
        self.lib.set_board_file(self.bid, str(self.tmp / "Mood.scnv"))
        self.assertEqual(self.lib.boards_for_file("gone", None, "mood.scnv")["id"], self.bid)
        self.assertEqual(self.lib.boards_for_file("gone", str(self.tmp / "Mood.scnv"), "other.scnv")["id"], self.bid)
        self.lib.delete_board(self.bid)
        self.assertIsNone(self.lib.boards_for_file(self.bid, None, "mood.scnv"))

    def test_board_file_path(self) -> None:
        self.assertEqual(review.board_file_path(str(self.tmp / "a")), self.tmp / "a.scnv")
        self.assertEqual(review.board_file_path(str(self.tmp / "b.SCNV")), self.tmp / "b.SCNV")
        for bad in ("", "rel.scnv", str(self.tmp / "no" / "x.scnv"), str(self.tmp / ".scnv"), str(self.tmp / "a?.scnv")):
            with self.assertRaises(ValueError, msg=bad):
                review.board_file_path(bad)
        out = self.tmp / "w.scnv"
        review.write_board_file({"format": "sight-board"}, out)
        self.assertEqual(json.loads(out.read_text(encoding="utf-8")), {"format": "sight-board"})
        self.assertEqual([p.name for p in self.tmp.iterdir() if p.name.endswith(".tmp")], [])


if __name__ == "__main__":
    unittest.main()
