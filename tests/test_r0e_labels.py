"""R0e (docs/PLAN-coreline.md): the labels hook — every user-facing string of annotate.js and app/static/viewers/
through host.t(key, vars), with Sight's English as the defaults (app/static/labels.js). Sight passes nothing; the
R0-0 text snapshot (tests.test_r0_views.R0Look) proves its strings are unchanged.

  - test_keys: a static check — every label key the code names exists in labels.js (or is the base of a plural),
    caption-plate.js's own copy of its texts matches labels.js;
  - test_host_labels: tests/r0e_labels_e2e.cjs (its header lists the checks) on a fake host page.

    python -m unittest tests.test_r0e_labels
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import unittest
from pathlib import Path

from tests.r0_harness import LiveCase, needs, png

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "app" / "static"
PREFIXES = ("tool|toolName|opt|pattern|font|prop|queue|bar|msg|props|type|ver|state|ctx|trk|filter|notes|note|prev|reply|"
            "event|compose|views|pic|pin|ref|mark|stamp|shot|ex|report|count|text|imp|bundle|eye|onion|panel|rs|help|"
            "vbar|vpos|vcache|view|plate|compare")


def labels() -> dict:
    out = subprocess.check_output(["node", "-e", f'import({json.dumps((STATIC / "labels.js").as_uri())}).then((m) => console.log(JSON.stringify(m.LABELS)))'])
    return json.loads(out)


def media(folder):
    (folder / "r0e_pic.png").write_bytes(png(64, 64, (60, 70, 90)))


class R0eKeys(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_keys(self) -> None:
        lab = labels()
        known = lambda k: k in lab or k + "_other" in lab  # noqa: E731
        pat = re.compile(r'"((?:' + PREFIXES + r')\.[A-Za-z0-9_.]*[A-Za-z0-9_])"')
        files = [STATIC / "annotate.js", STATIC / "compare.js", *sorted((STATIC / "viewers").glob("*.js"))]
        missing = sorted({(f.name, m.group(1)) for f in files for m in pat.finditer(f.read_text(encoding="utf-8")) if not known(m.group(1))})
        self.assertEqual(missing, [], "label keys the code names that labels.js lacks")
        # Keys built at run time ("type." + tg.type, `eye.${..}.${..}`, …): every member of each family (hand-kept: a new
        # type, font, pattern or tool needs its line here too).
        dynamic = [f"type.{x}" for x in "brush pencil marker lasso arrows line arrow rect ellipse text pin image grade".split()]
        dynamic += [f"stamp.pos.{x}" for x in "tl t tr l r bl b br".split()]
        dynamic += [f"eye.{a}.{b}" for a in ("both", "drawings", "guides") for b in ("hidden", "shown")]
        dynamic += [f"eye.{a}.{b}" for a in ("show", "hide") for b in ("both", "guides", "drawings")]
        dynamic += [f"font.{x}" for x in "sans serif mono hand impact".split()]
        dynamic += [f"pattern.{x}" for x in "none solid diag diag2 horiz vert grid cross dots dashes random".split()]
        dynamic += [f"toolName.{x}" for x in "select brush pencil marker lasso eraser grade arrow arrows rect text pin image".split()]
        dynamic += [f"bundle.{a}{b}" for a in ("review", "restored") for b in ("", "By")]
        # compare.js: LAYOUTS names a key and its ".title"; helpGroups() builds "compare.help." / "compare.help.key." + name
        dynamic += [f"compare.layout.{x}{y}" for x in "stack grid row col".split() for y in ("", ".title")]
        cmp = (STATIC / "compare.js").read_text(encoding="utf-8")
        dynamic += ["compare.help.key." + m for m in re.findall(r'\bk\("(\w+)"\)', cmp)]
        dynamic += ["compare.help." + m for m in re.findall(r'\bh\("([\w.]+)"\)', cmp)]
        self.assertEqual([k for k in dynamic if not known(k)], [], "run-time label keys that labels.js lacks")
        plate = (STATIC / "caption-plate.js").read_text(encoding="utf-8")
        m = re.search(r"const PLATE_TEXT = (\{[^\n]*\});", plate)
        self.assertTrue(m, "caption-plate.js PLATE_TEXT")
        own = json.loads(m.group(1))
        self.assertEqual(own, {k: lab[k] for k in own}, "caption-plate.js's texts = labels.js plate.*")


@needs()
class R0eLabels(LiveCase):
    make_media = staticmethod(media)

    def test_host_labels(self) -> None:
        self.assertReport(self.run_page("r0e_labels_e2e.cjs", timeout=300), min_checks=30)


if __name__ == "__main__":
    unittest.main()
