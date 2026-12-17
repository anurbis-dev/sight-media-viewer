// Pictures in a sequence (0.193) and the library's Export notes (tests/test_seq_stills.py runs it). Media: p_a.png
// (a note), p_b.png (no notes), v_a.mp4 (2 s, a note at 1 s), m_box.obj (a 3D model with a note: no sequence shows it).
//   - the tile menu's Play in sequence takes pictures and a video, in selection order: a segment each, a picture
//     2 s long (Settings → Video → Still in sequence); the first picture plays on its clock and cuts to the video
//   - Space and a click on a still pause / play its clock; → onto a still lands paused at its start
//   - a still with notes has a note mark at its segment's start
//   - the mode menu offers Sequence for pictures alone
//   - tile menu → Export notes ▸ → PDF report…: one PDF of the files with notes (pictures and the video), the 3D model
//     named as left out, the lightbox closed again; → Review file (.srev)…: one bundle of the files with notes
//   - the touch selection bar's ⋯ opens the same tile menu
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const id = cfg.ids, PA = id["p_a.png"], PB = id["p_b.png"], VA = id["v_a.mp4"], MB = id["m_box.obj"];
  const p = await L.newPage(t, cfg);
  async function until(fn, ms = 8000){
    const end = Date.now() + ms;
    let v;
    while (Date.now() < end){ v = await fn(); if (v) return v; await p.waitForTimeout(80); }
    return v;
  }
  const select = async (ids) => {
    await p.click(`.card[data-id="${ids[0]}"]`);
    for (const x of ids.slice(1)) await p.click(`.card[data-id="${x}"]`, { modifiers: ["Control"] });
    await p.waitForTimeout(150);
  };
  const seq = () => p.evaluate(() => {
    const b = document.querySelector(".light .seqbar");
    return { title: document.querySelector(".light .light-bar .t")?.textContent || "", hidden: !b || b.hidden,
      segs: b ? [...b.querySelectorAll(".seq-seg")].map((s) => [s.textContent.trim(), parseFloat(s.style.width)]) : [],
      head: b ? parseFloat(b.querySelector(".seq-head").style.left) : 0, gt: b?.querySelector("[data-gt]")?.textContent || "",
      marks: b ? [...b.querySelectorAll(".seq-mk")].map((m) => [parseFloat(m.style.left), m.classList.contains("note")]) : [],
      video: !!document.querySelector(".light .light-frame video.view-media") };
  });
  // Esc until the viewer is gone (a first Esc may close a menu or the notes field first); true: gone.
  const closeViewer = async () => {
    await until(() => p.isVisible(".light.on"), 3000);   // (a viewer just opened fades in: "on" comes a moment later)
    for (let i = 0; i < 5 && await p.isVisible(".light.on"); i++){
      const r = await p.$eval(".light .light-frame", (e) => e.getBoundingClientRect().toJSON()).catch(() => null);
      if (r) await p.mouse.move(r.x + r.width / 2, r.y + r.height / 3);   // (over the viewer: Esc is the viewer's, not the library's beside it)
      await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    }
    return !(await p.isVisible(".light.on"));
  };
  const ctxMenu = async (cardId) => {
    const r = await p.$eval(`.card[data-id="${cardId}"]`, (c) => c.getBoundingClientRect().toJSON());
    await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2, { button: "right" });
    await p.waitForSelector("#ctx:not([hidden])");
    return p.$$eval("#ctx button", (bs) => bs.map((b) => b.textContent.trim()));
  };

  // ---- the sequence of pictures and a video -------------------------------------------------------------------
  await select([PA, VA, PB]);
  const items = await ctxMenu(PA);
  t.ok("tile menu: Play in sequence counts pictures and the video", items.includes("▶▶ Play in sequence (3)"), items);
  t.ok("tile menu: Export notes (3) ▸", items.includes("Export notes (3) ▸"), items);
  await p.click('#ctx button[data-act="seq"]');
  t.ok("the sequence opens on the first picture", await until(async () => { const s = await seq(); return !s.hidden && /^Clip 1\/3 · p_a\.png$/.test(s.title); }), (await seq()).title);
  let s = await seq();
  t.eq("a segment per file, in selection order", s.segs.map((x) => x[0]), ["p_a.png", "v_a.mp4", "p_b.png"]);
  t.ok("…a picture holds 2 s: as long as the 2 s video", Math.abs(s.segs[0][1] - s.segs[1][1]) < 4 && Math.abs(s.segs[0][1] - 33.3) < 4, s.segs);
  t.ok("…the picture's note: a note mark at its segment's start", await until(async () => (await seq()).marks.some((m) => m[1] && m[0] < 1), 1500), (await seq()).marks);
  t.ok("the picture plays on its clock (the playhead moves)", await until(async () => (await seq()).head > 3, 3000), (await seq()).head);
  t.ok("…then cuts to the video", await until(async () => { const x = await seq(); return /^Clip 2\/3 · v_a\.mp4$/.test(x.title) && x.video; }, 6000), (await seq()).title);

  // → onto the last picture: it lands paused at its start (the video was paused first)
  await p.keyboard.press("Space");   // (pause the video)
  await p.waitForTimeout(150);
  await p.keyboard.press("ArrowRight");
  t.ok("→: the next picture", await until(async () => /^Clip 3\/3 · p_b\.png$/.test((await seq()).title)), (await seq()).title);
  await p.waitForTimeout(500);
  const h0 = (await seq()).head;
  await p.waitForTimeout(500);
  t.ok("…paused: the playhead stays at its start", Math.abs((await seq()).head - h0) < 0.01 && Math.abs(h0 - 66.7) < 2, [h0, (await seq()).head]);
  await p.keyboard.press("Space");
  t.ok("Space on a still plays its clock (the viewer stays open)", await until(async () => (await seq()).head > h0 + 2, 3000) && await p.isVisible(".light.on"));
  await p.keyboard.press("Space");
  const h1 = (await seq()).head;
  await p.waitForTimeout(400);
  t.ok("…Space again pauses it", Math.abs((await seq()).head - h1) < 0.5 && (await seq()).head < 99, [h1, (await seq()).head]);
  const fr = await p.$eval(".light .light-frame", (e) => e.getBoundingClientRect().toJSON());
  await p.mouse.click(fr.x + fr.width / 2, fr.y + fr.height / 2);
  t.ok("a click on the still plays it", await until(async () => (await seq()).head > h1 + 2, 3000));
  t.ok("…the last one, not looping: it stops at its end (the sequence stays)", await until(async () => (await seq()).head > 99.5, 4000) && /^Clip 3\/3/.test((await seq()).title), (await seq()));
  t.ok("…Esc closes the viewer", await closeViewer());

  // ---- pictures alone: the mode menu's Sequence ------------------------------------------------------------------
  await select([PA, PB]);
  await p.keyboard.press("Escape");   // (clears nothing in the grid when the pointer is not over a card — select again)
  await select([PA, PB]);
  await p.hover(`.card[data-id="${PA}"]`);
  await p.keyboard.press("Space");
  await p.waitForSelector(".light.on");
  await p.click(".light #lightModes .vm-btn");
  const seqRow = await until(() => p.evaluate(() => { const b = document.querySelector('.light #lightModes .vm-pop [data-m="seq"]'); return b && { ok: !b.disabled }; }));
  t.ok("pictures alone: the mode menu offers Sequence", seqRow?.ok, seqRow);
  await p.click('.light #lightModes .vm-pop [data-m="seq"]');
  t.ok("…it plays them as stills", await until(async () => { const x = await seq(); return !x.hidden && x.segs.length === 2; }), await seq());
  t.ok("…Esc closes the viewer (pictures alone)", await closeViewer());

  // ---- Export notes from the library ----------------------------------------------------------------------------
  const outDir = cfg.out;
  const files = (ext) => fs.readdirSync(outDir).filter((f) => f.endsWith(ext));
  await select([PA, PB, VA, MB]);
  await ctxMenu(PA);
  await p.click('#ctx button[data-act="exportmenu"]');
  const kinds = await p.$$eval("#ctx button", (bs) => bs.map((b) => b.textContent.trim()));
  t.eq("Export notes ▸: the kinds in place of the menu", kinds, ["PDF report…", "Notes as ZIP…", "Web page…", "Review file (.srev)…"]);
  await p.click('#ctx button[data-kind="pdf"]');
  t.ok("PDF: one file written", await until(async () => files(".pdf").length === 1, 60000), fs.readdirSync(outDir));
  t.ok("…the lightbox the export opened closes again", await until(() => p.evaluate(() => !document.querySelector(".light")), 10000));
  const toast = await until(() => p.evaluate(() => { const e = document.querySelector(".cmp-toast.on"); return e && /Saved/.test(e.textContent) ? e.textContent : ""; }), 5000);
  t.ok("…the toast: 2 files, the 3D model left out by name", /2 files/.test(toast) && /left out/.test(toast) && /m_box\.obj/.test(toast), toast);
  t.data = { ...(t.data || {}), pdf: path.join(outDir, files(".pdf")[0]) };

  await ctxMenu(PA);
  await p.click('#ctx button[data-act="exportmenu"]');
  await p.click('#ctx button[data-kind="pkg"]');
  t.ok(".srev: one bundle written", await until(async () => files(".srev").length === 1, 20000), fs.readdirSync(outDir));
  const pkg = JSON.parse(fs.readFileSync(path.join(outDir, files(".srev")[0]), "utf-8"));
  const names = (pkg.clips || pkg.packages || pkg.entries || []).map((c) => c.asset?.name || c.media?.name || c.name).sort();
  t.eq("…the files with notes, the 3D model too (no pictures needed)", names, ["m_box.obj", "p_a.png", "v_a.mp4"]);

  // ---- touch: the selection bar's ⋯ --------------------------------------------------------------------------------
  const tp = await L.newPage(t, cfg, { touch: true, mobile: false, label: "touch" });
  const card = await tp.$eval(`.card[data-id="${PA}"]`, (c) => c.getBoundingClientRect().toJSON());
  const cdp = await tp.context().newCDPSession(tp);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await touch("touchStart", card.x + card.width / 2, card.y + card.height / 2);
  await tp.waitForTimeout(800);
  await touch("touchEnd");
  t.ok("touch: a long press opens the selection bar with ⋯", await until(() => tp.isVisible("#tsMenu")));
  await tp.tap("#tsMenu");
  t.ok("…⋯ opens the tile menu with Export notes", await until(() => tp.evaluate(() => !document.querySelector("#ctx").hidden && [...document.querySelectorAll("#ctx button")].some((b) => /^Export notes/.test(b.textContent)))));
});
