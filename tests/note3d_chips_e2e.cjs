// tests/test_note3d_chips.py:
//   - the composer's 3D view chips list only views holding drawings / picture texts not in a note (0.181.1): a click on
//     an added note's picture, while another view has a loose drawing, used to add that note's view as a chip;
//   - picture texts typed in the composer before the note exists are kept per view and all land on the note (0.182.0);
//     undo puts them back, each on its view.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const boxes = cfg.ids["m_boxes.glb"];
  const p = await L.newPage(t, cfg);
  const loaded = () => p.waitForFunction(() => { const l = document.querySelector(".light"); return l && !l.classList.contains("v3d-loading") && document.querySelector("#light3d canvas"); }, null, { timeout: 60000 });
  const center = async () => p.$eval("#light3d canvas", (c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  const views = () => p.$eval(".an-panel .an-views", (e) => ({ shown: !e.hidden, nums: [...e.querySelectorAll("[data-vk]")].map((b) => b.textContent + (b.classList.contains("on") ? "*" : "") + (b.classList.contains("txt") ? "t" : "")), fresh: e.querySelectorAll(".new").length }));
  const cin = () => p.$eval(".an-panel .an-cin", (e) => e.value);
  const rows = () => L.rows(cfg, boxes);
  const waitRows = async (pred) => { for (let i = 0; i < 60; i++){ const r = await rows(); if (pred(r)) return r; await p.waitForTimeout(100); } return rows(); };
  const [qx, qy] = await (async () => { await L.openLight(p, boxes); await loaded(); await p.waitForTimeout(800); return center(); })();
  const orbit = async (dx, dy) => { await p.keyboard.press("KeyV"); await p.mouse.move(qx, qy); await p.mouse.down(); await p.mouse.move(qx + dx, qy + dy, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(600); };
  const rect = async (x0, y0, x1, y1) => { await p.keyboard.press("KeyR"); await p.mouse.move(qx + x0, qy + y0); await p.mouse.down(); await p.mouse.move(qx + x1, qy + y1, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300); };

  await p.click("#annoBtn");
  await p.waitForSelector(".an-top:not([hidden])");
  if (!(await p.$eval(".light .an-panel", (e) => !e.hidden).catch(() => false))) await p.keyboard.press("KeyC");

  // ---- chips: only views with drawings not in a note -----------------------------------------------------------
  await rect(-80, -60, 80, 60);
  await p.click(".an-panel .an-input");
  await p.keyboard.type("note one");
  await p.keyboard.press("Enter");
  const r1 = await waitRows((r) => r.some((x) => x.kind === "note"));
  const note1 = r1.find((x) => x.kind === "note");
  t.ok("a note on view 1", !!note1?.data.ctx?.vk, note1?.data.ctx);
  const v0 = await views();
  t.ok("after the note is added: no chip", !v0.shown && v0.nums.length === 0, v0);
  // A loose drawing on another view (a new note in the making), then a click on the first note's picture.
  await orbit(220, 40);
  await rect(-50, -30, 50, 30);
  const va = await views();
  t.ok("a drawing on another view: that view's chip only (no dimmed next number)", va.shown && va.nums.length === 1 && va.fresh === 0, va);
  await p.click(".an-panel .an-note .an-nprev");
  await p.waitForTimeout(600);
  const vb = await views();
  t.ok("a click on the added note's picture: its view gets no chip, the loose view's stays", vb.shown && vb.nums.length === 1 && vb.nums[0] === va.nums[0].replace("*", ""), [va, vb]);

  // ---- picture texts per view, before the note exists --------------------------------------------------------------
  // The loose view: a text typed there; back on note 1's view (picked) the field is empty, not that view's text.
  await p.click(".an-panel .an-views [data-vk]");
  await p.waitForTimeout(600);
  await p.click(".an-panel .an-cin");
  await p.keyboard.type("text for the loose view");
  const vc = await views();
  t.ok("…a text on the loose view: its chip is marked", vc.nums.length === 1 && /t$/.test(vc.nums[0]), vc);
  // A third view with a drawing and its own text.
  await p.$eval(".an-panel .an-cin", (e) => e.blur());
  await orbit(-300, -80);
  t.eq("another view: the field is empty", await cin(), "");
  await rect(-40, -40, 40, 40);
  await p.click(".an-panel .an-cin");
  await p.keyboard.type("text for the third view");
  const vd = await views();
  t.ok("…two loose views, both marked", vd.nums.length === 2 && vd.nums.every((n) => /t$/.test(n)), vd);
  t.ok("…the ctx line counts the text on the other view", /1 text on another view/.test(await p.$eval(".an-panel .an-ctx", (e) => e.textContent)), await p.$eval(".an-panel .an-ctx", (e) => e.textContent));
  // Back to the first loose view by its chip, the field still focused from typing: its text is in the field at once.
  await p.click(`.an-panel .an-views [data-vk]:not(.on)`);
  await p.waitForTimeout(600);
  t.eq("the chip back to the first loose view (field was focused): its text in the field", await cin(), "text for the loose view");
  // One action makes the note with both texts.
  await p.click(".an-panel .an-input");
  await p.keyboard.type("note two");
  await p.keyboard.press("Enter");
  const r2 = await waitRows((r) => r.filter((x) => x.kind === "note").length === 2);
  const note2 = r2.find((x) => x.kind === "note" && x.id !== note1?.id);
  const caps = note2?.data.captions || {};
  const capVals = Object.values(caps).sort();
  t.eq("note two carries both picture texts", capVals, ["text for the loose view", "text for the third view"]);
  t.ok("…each on its own view (vk keys, the views of its drawings)", Object.keys(caps).length === 2 && Object.keys(caps).every((k) => k.startsWith("vk:")) &&
    r2.filter((x) => x.kind === "shape" && x.data.note === note2?.id).every((x) => caps["vk:" + x.data.ctx?.vk]), [caps, r2.filter((x) => x.kind === "shape").map((x) => [x.data.note, x.data.ctx?.vk])]);
  t.eq("…the field is empty after it", await cin(), "");
  const ve = await views();
  t.ok("…and no chips", !ve.shown && ve.nums.length === 0, ve);
  // Undo: the texts come back to their views.
  await p.mouse.move(qx, qy);
  await p.keyboard.press("Control+KeyZ");
  await p.waitForTimeout(600);
  const vf = await views();
  t.ok("undo: both views listed again with their texts", vf.nums.length === 2 && vf.nums.every((n) => /t$/.test(n)), vf);
  t.eq("…the view on screen shows its text", await cin(), "text for the loose view");
  // A text typed at a camera that is no view yet makes that view (it cannot drift to another camera): its chip shows.
  await p.$eval(".an-panel .an-cin", (e) => e.blur());
  await orbit(150, 120);
  t.eq("a camera with no view: the field is empty", await cin(), "");
  await p.click(".an-panel .an-cin");
  await p.keyboard.type("text with no drawing");
  await p.waitForTimeout(300);
  const vg = await views();
  t.ok("…a text there makes it a view: a third marked chip, outlined", vg.nums.length === 3 && vg.nums.filter((n) => n.endsWith("*t")).length === 1, vg);
  await p.$eval(".an-panel .an-cin", (e) => e.blur());
  await orbit(-150, -120);
  await p.waitForTimeout(300);
  const vh = await views();
  t.ok("…orbiting away keeps it (no chip outlined)", vh.nums.length === 3 && !vh.nums.some((n) => n.includes("*")), vh);
  // Added: the text-only view's text goes to the note's own picture (no row would carry that view's camera after a
  // reload); every caption names a view some row has.
  await p.click(".an-panel .an-input");
  await p.keyboard.press("Enter");
  const r3 = await waitRows((r) => r.filter((x) => x.kind === "note").length === 2 && Object.values(r.find((x) => x.kind === "note" && x.id !== note1?.id)?.data.captions || {}).join("|").includes("no drawing"));
  const n3 = r3.find((x) => x.kind === "note" && x.id !== note1?.id), c3 = n3?.data.captions || {};
  const rowVks = new Set(r3.map((x) => x.data.ctx?.vk).filter(Boolean));
  t.ok("re-added: the text-only view's text is on the note's own view", (c3["vk:" + n3?.data.ctx?.vk] || "").includes("text with no drawing"), c3);
  t.ok("…every caption names a view a row carries", Object.keys(c3).every((k) => rowVks.has(k.slice(3))), [c3, [...rowVks]]);
  // Leave no draft behind (the composer is emptied, the drawings deleted with the file's rows at teardown).
  t.data = { v0, va, vb, vc, vd, ve, vf, vg, vh, caps };
});
