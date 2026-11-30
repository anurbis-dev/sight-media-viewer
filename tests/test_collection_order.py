"""Manual order inside a plain collection (collection_assets.pos, Library.move_in_collection).

    python -m unittest tests.test_collection_order
"""
from __future__ import annotations

import shutil
import tempfile
import unittest
from pathlib import Path

from app.library import Library


def add_asset(lib: Library, aid: str) -> None:
    lib.execute(
        "INSERT INTO assets(id, source_id, path, name, ext, kind, size, mtime, added_at) VALUES (?,?,?,?,?,?,?,?,?)",
        (aid, "src", f"/pics/{aid}.png", f"{aid}.png", ".png", "image", 10, 1.0, 1),
    )


class CollectionOrderTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="sight-col-order-"))
        self.lib = Library(self.tmp / "home")
        for a in "abcde":
            add_asset(self.lib, a)
        self.cid = self.lib.add_collection("C")["id"]

    def tearDown(self) -> None:
        self.lib.conn.close()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def ids(self, **kw) -> list[str]:
        return [r["id"] for r in self.lib.list_assets(collection_id=self.cid, **kw)]

    def test_added_order_then_moves(self) -> None:
        self.lib.add_to_collection(self.cid, ["c", "a"])
        self.lib.add_to_collection(self.cid, ["e", "a", "b"])   # a is already in: keeps its place
        self.assertEqual(self.ids(), ["c", "a", "e", "b"])
        self.assertTrue(self.lib.move_in_collection(self.cid, ["b", "e"], "c"))
        self.assertEqual(self.ids(), ["b", "e", "c", "a"])
        self.lib.move_in_collection(self.cid, ["b"], None)           # to the end
        self.assertEqual(self.ids(), ["e", "c", "a", "b"])
        self.lib.move_in_collection(self.cid, ["c"], "c")            # before itself: to the end, never lost
        self.assertEqual(self.ids(), ["e", "a", "b", "c"])
        self.assertFalse(self.lib.move_in_collection(self.cid, ["zz"], "e"))
        self.lib.add_to_collection(self.cid, ["d"])
        self.assertEqual(self.ids(), ["e", "a", "b", "c", "d"])
        # Paging follows the order; a real sort key ignores it.
        self.assertEqual(self.ids(offset=1, limit=2), ["a", "b"])
        self.assertEqual(self.ids(sort="name"), ["a", "b", "c", "d", "e"])
        self.assertEqual(self.ids(sort="name", order="desc"), ["e", "d", "c", "b", "a"])
        # Filters still apply (the filtered list keeps the manual order).
        self.assertEqual(self.ids(q="c.png"), ["c"])

    def test_after_when_before_is_unknown(self) -> None:
        # The page sends `after` for a drop past the last tile it has loaded (it does not know the next id).
        self.lib.add_to_collection(self.cid, list("abcde"))
        self.lib.move_in_collection(self.cid, ["a"], None, "c")
        self.assertEqual(self.ids(), ["b", "c", "a", "d", "e"])
        self.lib.move_in_collection(self.cid, ["e"], "b", "d")         # before wins
        self.assertEqual(self.ids(), ["e", "b", "c", "a", "d"])
        self.lib.move_in_collection(self.cid, ["e", "b"], None, "e")   # after is moving itself: the end
        self.assertEqual(self.ids(), ["c", "a", "d", "e", "b"])

    def test_smart_collection_refuses(self) -> None:
        sid = self.lib.add_collection("S", rule={"all": []})["id"]
        self.assertFalse(self.lib.move_in_collection(sid, ["a"], None))

    def test_legacy_rows_get_backfilled(self) -> None:
        # A database from before 0.149: no pos column; its rows sort as Manual did (asset rowid).
        self.lib.add_to_collection(self.cid, ["d", "b"])
        self.lib.conn.execute("ALTER TABLE collection_assets DROP COLUMN pos")
        self.lib.conn.commit()
        self.lib.conn.close()
        self.lib = Library(self.tmp / "home")
        self.assertEqual(self.ids(), ["b", "d"])
        self.lib.add_to_collection(self.cid, ["a"])
        self.assertEqual(self.ids(), ["b", "d", "a"])


if __name__ == "__main__":
    unittest.main()
