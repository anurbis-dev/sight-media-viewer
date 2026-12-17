// R0-0 block 5: compare (and its annotator), files dropped on the lightbox to compare, and the sequence, as they
// behave before R0 (tests/test_r0_views.py). Media: c_a.png (quadrants), c_b.png (red), c_c.png (green), 640 x 480;
// v_1.mp4 (2 s), v_2.mp4 (3 s).
//   - compare from the library: two cards selected (Ctrl+click), the top bar's Compare button and K open it with a
//     chip per file (name order); K / Esc close it;
//   - its controls by key and by button: the layouts 1-4 (the stage's lay-* class, the segment's button), Swipe (S),
//     Difference (D), a layer hidden (H, a chip click), ↑ / ↓ select a layer, F fits; the bar has mirror / flip and
//     guides; the mirror button toggles the selected layer;
//   - annotating in compare: A on (its bar), a stroke on the selected layer is a row of that layer's file, a note
//     written there keeps the comparison (data.compare: the files, the selected one, the layout), A off (the drawing
//     and the eye stay on show, inside that layer so Swipe clips them); a stroke on the other file keeps both
//     overlays; reopening
//     the comparison from the file (K in the lightbox) brings that session back (its layout);
//   - dropped to compare: in the lightbox with the library beside it (Tab), a card dragged onto the picture opens the
//     comparison of both (a video on a video: the sequence); a middle-click on a chip removes that layer and the set
//     forgets it; the last layer left goes on alone in Single;
//   - the sequence: two videos selected, the top bar's Sequence button opens the lightbox with the sequence bar (a
//     segment per clip, the title "Clip 1/2 · …"), → / ← and the bar's buttons move between clips, Shift+L and the
//     loop button toggle the loop, a click on the bar's track lands in the clip under it;
//   - touch (a touch laptop): a long press starts selecting, a tap adds, the touch bar's Compare and Play in sequence
//     open them; the compare's buttons by tap (a layout, close); the sequence's next button by tap.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const id = cfg.ids, A = id["c_a.png"], B = id["c_b.png"], C3 = id["c_c.png"], V1 = id["v_1.mp4"], V2 = id["v_2.mp4"], V3 = id["v_3.mp4"];
  let p = await L.newPage(t, cfg);
  async function until(fn, ms = 6000, pg = p){
    const end = Date.now() + ms;
    let v;
    while (Date.now() < end){ v = await fn(); if (v) return v; await pg.waitForTimeout(100); }
    return v;
  }
  const rowsOf = async (aid) => (await L.rows(cfg, aid)).filter((r) => r.kind !== "status");
  const cmpOpen = (pg = p) => pg.evaluate(() => !!document.querySelector(".cmp .cmp-stage"));
  const chips = (pg = p) => pg.$$eval(".cmp .cmp-chip", (x) => x.map((c) => ({ id: c.dataset.id, sel: c.classList.contains("sel"), off: c.classList.contains("off") })));
  // The chips live in the layers panel (closed by default, its button left of the timeline; open / closed is a pref).
  const lpan = async () => { if (await p.$(".cmp .cmp-lpan[hidden]")) await p.click(".cmp .cmp-lpb"); };
  const layout = (pg = p) => pg.$eval(".cmp .cmp-stage", (s) => (/\blay-(\w+)/.exec(s.className) || [])[1] || null);
  const blendOf = (pg = p) => pg.$eval(".cmp .cmp-bar [data-a=blend]", (b) => b.dataset.v);
  const btnOn = (a, pg = p) => pg.$eval(`.cmp .cmp-bar [data-a="${a}"]`, (b) => b.classList.contains("on"));
  // The bar's drop-downs (layout, swipe): an icon button + a menu; ddOn = the checked row, pickDd opens it and picks.
  const ddOn = (name, pg = p) => pg.$eval(`.cmp .cmp-dd[data-dd="${name}"] .cmp-ddpop`, (x) => x.querySelector("button.on")?.dataset.v || null);
  const pickDd = async (name, v, pg = p, touch = false) => {
    const go = (sel) => (touch ? pg.tap(sel) : pg.click(sel));
    await go(`.cmp .cmp-dd[data-dd="${name}"] > .cmp-ddb`);
    await go(`.cmp .cmp-dd[data-dd="${name}"] .cmp-ddpop [data-v="${v}"]`);
    await pg.waitForTimeout(120);
  };
  const select = async (ids) => {
    await p.click(`.card[data-id="${ids[0]}"]`);
    for (const x of ids.slice(1)) await p.click(`.card[data-id="${x}"]`, { modifiers: ["Control"] });
    await p.waitForTimeout(150);
  };
  // A library drag dropped on `sel` (the lightbox / compare bar: anywhere in the viewer, not only the picture).
  const dropOn = (sel, ids) => p.evaluate(([sel, ids]) => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect(), dt = new DataTransfer();
    dt.setData("application/x-sight-ids", JSON.stringify(ids));
    for (const type of ["dragover", "drop"]) el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 5, clientY: r.top + 5 }));
  }, [sel, ids]);
  const clearSel = async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(100); };

  // ---- compare from the library -----------------------------------------------------------------------------
  // the compare limit (compare.js cmpFit): 8 video "decoders" (a 4K clip counts 2), 400 MP of stills, 16 layers
  const fits = await p.evaluate(async () => {
    const { cmpFit } = await import("/static/compare.js");
    const v = (w, h) => ({ kind: "video", width: w, height: h }), im = (w, h) => ({ kind: "image", width: w, height: h });
    return [cmpFit(Array(20).fill(v(1920, 1080))), cmpFit(Array(20).fill(v(3840, 2160))), cmpFit(Array(30).fill(im(640, 480))),
      cmpFit(Array(10).fill(im(10000, 10000))), cmpFit([im(30000, 30000)]), cmpFit([v(1920, 1080)], Array(8).fill(v(1920, 1080)))];
  });
  t.eq("the compare limit: 8 HD clips, 4 UHD, 16 small stills, 4 × 100 MP, one huge still always, none past full", fits, [8, 4, 16, 4, 1, 0]);
  t.ok("no view button with nothing selected", await p.$eval("#viewSelBtn", (b) => b.hidden));
  await select([B, A]);
  t.ok("two pictures selected: the top bar's button says Compare", await p.isVisible("#viewSelBtn") && /Compare/.test(await p.textContent("#viewSelBtn")));
  await p.click("#viewSelBtn");
  t.ok("the button opens the comparison", await until(() => cmpOpen()));
  t.eq("…a chip per file, in name order, the first selected", (await chips()).map((c) => [c.id, c.sel]), [[A, true], [B, false]]);
  t.eq("…as Tiles", await layout(), "grid");
  await dropOn(".cmp .cmp-bar", [C3]);
  t.ok("a library file dropped on the comparison is a new layer at once", await until(async () => (await chips()).length === 3));
  await p.keyboard.press("Digit1"); // (back to Stack: the rest of this block was written for it)
  t.ok("mirror / flip buttons in the bar", await p.evaluate(() => {
    const m = document.querySelector(".cmp #mirBtn"), v = document.querySelector(".cmp #mirVBtn");
    return !!m && !m.hidden && !!v && !v.hidden;
  }));
  t.ok("guides button in the bar", await p.evaluate(() => !!document.querySelector(".cmp #guidesBtn")));
  await p.click(".cmp #mirBtn");
  t.ok("the mirror button turns the selected layer", await p.evaluate(() => document.querySelector(".cmp #mirBtn").classList.contains("on")));
  await p.click(".cmp #mirBtn");
  await p.keyboard.press("KeyK");
  t.ok("K closes it", await until(async () => !(await cmpOpen())));
  await p.mouse.move(700, 400);
  await p.keyboard.press("KeyK");
  t.ok("K opens it from the selection", await until(() => cmpOpen()));
  // The library beside the comparison (opened from the library: no lightbox under it): the ◧ button and Tab.
  const split = () => p.evaluate(() => ({ on: document.body.classList.contains("light-split"), btn: document.querySelector(".cmp .cmp-libb")?.classList.contains("on"),
    left: document.querySelector(".cmp") ? Math.round(document.querySelector(".cmp").getBoundingClientRect().left) : null, grid: !document.getElementById("grid").hidden }));
  await p.mouse.move(700, 400);
  await p.keyboard.press("Tab");
  let sp = await until(async () => { const v = await split(); return v.on && v; });
  t.ok("Tab in the compare: the library beside it (◧ lit, the compare right of the grid)", sp?.on && sp.btn && sp.left > 100 && sp.grid, sp);
  t.ok("…the compare stays open", await cmpOpen());
  await p.click(".cmp .cmp-libb");
  sp = await until(async () => { const v = await split(); return !v.on && v; });
  t.ok("…the ◧ button takes the library away", sp && !sp.on && !sp.btn && sp.left === 0, sp);
  await p.click(".cmp .cmp-libb");
  t.ok("…and brings it back", await until(async () => (await split()).on));
  await p.keyboard.press("KeyK");
  await until(async () => !(await cmpOpen()));
  sp = await split();
  t.ok("…closing the compare (no lightbox) takes the split with it", !sp.on, sp);
  await p.keyboard.press("KeyK");
  await until(() => cmpOpen());
  sp = await until(async () => { const v = await split(); return v.on && v; });
  t.ok("…and the next compare from the library brings it back (Tab was left on)", sp?.on && sp.btn, sp);
  await p.keyboard.press("Tab");
  await until(async () => !(await split()).on);
  await p.mouse.move(700, 400);
  // layouts
  const lays = [];
  for (const k of ["Digit2", "Digit3", "Digit4", "Digit1"]){ await p.keyboard.press(k); await p.waitForTimeout(150); lays.push([await layout(), await ddOn("layout")]); }
  t.eq("1-4: Tile, Row, Column, Stack (the stage and the layout menu)", lays, [["grid", "grid"], ["row", "row"], ["col", "col"], ["stack", "stack"]]);
  t.eq("the layout button is an icon (+ ▾), its names are in the menu", await p.$eval('.cmp .cmp-dd[data-dd="layout"]', (d) => [d.firstElementChild.textContent.trim(), !!d.firstElementChild.querySelector("svg"),
    [...d.querySelectorAll(".cmp-ddpop .nm")].map((x) => x.textContent)]), ["▾", true, ["Stack", "Tile", "Row", "Column"]]);
  await pickDd("layout", "row");
  t.eq("the menu's Row", await layout(), "row");
  await p.keyboard.press("KeyS");
  await p.waitForTimeout(150);
  t.eq("S on Row: still Row (Swipe is a Stack option)", await layout(), "row");
  t.eq("…Row: Swipe, See-through, Over / Difference disabled, not hidden; Cycle works", await p.evaluate(() => ["[data-a=swipe]", "[data-a=thru]", "[data-a=blend]", "[data-a=flip]"]
    .map((q) => { const b = document.querySelector(".cmp .cmp-bar " + q); return !!b && b.disabled && b.getClientRects().length > 0; })), [true, true, true, false]);
  await p.keyboard.press("Digit1");
  t.eq("…Stack: Swipe, See-through, Over / Difference enabled", await p.evaluate(() => ["[data-a=swipe]", "[data-a=thru]", "[data-a=blend]"]
    .map((q) => document.querySelector(".cmp .cmp-bar " + q).disabled)), [false, false, false]);
  t.eq("See-through / Over-Difference / Cycle are icons; Over / Difference is one button", await p.evaluate(() => [...["[data-a=thru]", "[data-a=blend]", "[data-a=flip]"]
    .map((q) => { const b = document.querySelector(".cmp .cmp-bar " + q); return !!b.querySelector("svg") && !b.textContent.trim(); }), document.querySelectorAll(".cmp .cmp-bar [data-v=over], .cmp .cmp-bar [data-v=difference]").length]), [true, true, true, 1]);
  t.eq("no hint line in the bar", await p.$eval(".cmp .cmp-hint", (x) => x.textContent), "");
  const sw0 = await btnOn("swipe");
  await p.keyboard.press("KeyS");
  t.ok("S toggles Swipe", await until(async () => (await btnOn("swipe")) !== sw0), [sw0]);
  await pickDd("swipe", sw0 ? "x" : "off");
  t.ok("…the swipe menu sets it back", await until(async () => (await btnOn("swipe")) === sw0));
  await pickDd("swipe", "y");
  t.eq("the swipe menu's Top / bottom: Swipe on, split lines horizontal", [await btnOn("swipe"), await ddOn("swipe"), await p.$$eval(".cmp .cmp-split", (x) => x.map((h) => h.classList.contains("y")))], [true, "y", [true]]);
  await pickDd("swipe", "off");
  t.eq("…its Off: Swipe off, no split lines", [await btnOn("swipe"), await ddOn("swipe"), await p.$$eval(".cmp .cmp-split", (x) => x.length)], [false, "off", 0]);
  await pickDd("swipe", "x");
  t.eq("…Side by side: on again, vertical split", [await btnOn("swipe"), await ddOn("swipe"), await p.$$eval(".cmp .cmp-split", (x) => x.map((h) => h.classList.contains("x")))], [true, "x", [true]]);
  if (!sw0) await pickDd("swipe", "off");
  await p.click('.cmp .cmp-dd[data-dd="layout"] > .cmp-ddb');
  await p.keyboard.press("Escape");
  await p.waitForTimeout(120);
  t.ok("Esc closes an open bar menu, not the comparison", (await cmpOpen()) && await p.$eval('.cmp .cmp-dd[data-dd="layout"] .cmp-ddpop', (x) => x.hidden));
  await p.click('.cmp .cmp-dd[data-dd="layout"] > .cmp-ddb');
  await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowUp");
  await p.keyboard.press("Space");
  await p.waitForTimeout(150);
  t.eq("…↑ walks its rows, Space picks one (Row), the menu closes, nothing plays", [await layout(), await p.$eval('.cmp .cmp-dd[data-dd="layout"] .cmp-ddpop', (x) => x.hidden)], ["row", true]);
  await p.click('.cmp .cmp-dd[data-dd="layout"] > .cmp-ddb');
  await p.mouse.move(5, 5);
  await p.keyboard.press("Tab");
  await p.waitForTimeout(150);
  t.eq("…Tab closes it (no library split)", [await p.$eval('.cmp .cmp-dd[data-dd="layout"] .cmp-ddpop', (x) => x.hidden), await p.evaluate(() => document.body.classList.contains("light-split"))], [true, false]);
  await p.keyboard.press("Digit1");
  await p.mouse.move(700, 400);
  await p.keyboard.press("KeyD");
  t.eq("D: Difference (the button shows it)", await until(async () => { const v = await blendOf(); return v === "difference" && v; }), "difference");
  await p.click(".cmp .cmp-bar [data-a=blend]");
  t.eq("…a click on it: Over", await blendOf(), "over");
  await p.click(".cmp .cmp-bar [data-a=blend]");
  t.eq("…again: Difference", await blendOf(), "difference");
  await p.keyboard.press("KeyD");
  await until(async () => (await blendOf()) === "over");
  // Cycle (X): the order turns round, nothing hidden; Shift+X / Shift+click the other way
  const ord = async () => (await chips()).map((c) => c.id);
  const o0 = await ord();
  await p.keyboard.press("KeyX");
  t.eq("X: the layer order turns (the first goes to the end), every layer still shown", [await until(async () => { const o = await ord(); return o[0] !== o0[0] && o; }), (await chips()).some((c) => c.off)], [[...o0.slice(1), o0[0]], false]);
  await p.keyboard.press("Shift+KeyX");
  t.eq("…Shift+X: back", await until(async () => { const o = await ord(); return o[0] === o0[0] && o; }), o0);
  await p.click(".cmp .cmp-bar [data-a=flip]");
  await p.click(".cmp .cmp-bar [data-a=flip]", { modifiers: ["Shift"] });
  t.eq("…the button, then Shift+click: back again", await ord(), o0);
  // layers
  await p.keyboard.press("ArrowDown");
  t.eq("↓ selects the next layer", (await chips()).map((c) => c.sel), [false, true]);
  await p.keyboard.press("ArrowUp");
  t.eq("↑ the previous one", (await chips()).map((c) => c.sel), [true, false]);
  await p.keyboard.press("KeyH");
  t.eq("H hides the selected layer", (await chips()).map((c) => c.off), [true, false]);
  t.ok("the layers panel starts closed, its button unlit", await p.evaluate(() => document.querySelector(".cmp .cmp-lpan").hidden && !document.querySelector(".cmp .cmp-lpb").classList.contains("on")));
  await p.click(".cmp .cmp-lpb");
  const lp = await p.evaluate(() => {
    const r = (x) => x.getBoundingClientRect(), c = [...document.querySelectorAll(".cmp .cmp-lpan .cmp-chip")].map(r), pan = document.querySelector(".cmp .cmp-lpan"), foot = r(document.querySelector(".cmp .cmp-foot"));
    return { open: !pan.hidden, lit: document.querySelector(".cmp .cmp-lpb").classList.contains("on"), n: c.length, vert: c.length === 2 && c[1].top >= c[0].bottom && Math.abs(c[1].left - c[0].left) < 1, above: r(pan).bottom <= foot.top };
  });
  t.ok("its button opens it over the picture: the chips one under another", lp.open && lp.lit && lp.vert && lp.above, lp);
  await p.click(`.cmp .cmp-chip[data-id="${A}"]`);
  t.eq("…a click on its chip shows it again", (await chips()).map((c) => c.off), [false, false]);
  // annotating in compare
  await p.keyboard.press("KeyA");
  t.ok("A: annotating in compare (its bar)", await until(() => p.evaluate(() => !!document.querySelector(".cmp .an-top:not([hidden])"))));
  // c_a.png's picture px -> page px, from its own <img> (object-fit: contain), not from the annotation layer
  const toPage = (x, y) => p.evaluate(([x, y, aid]) => {
    const m = [...document.querySelectorAll(".cmp img")].find((i) => (i.currentSrc || i.src).includes(aid) && i.getBoundingClientRect().width > 0);
    const r = m.getBoundingClientRect(), s = Math.min(r.width / m.naturalWidth, r.height / m.naturalHeight);
    return [r.left + (r.width - m.naturalWidth * s) / 2 + x * s, r.top + (r.height - m.naturalHeight * s) / 2 + y * s];
  }, [x, y, A]);
  const [x0, y0] = await toPage(100, 100), [x1, y1] = await toPage(300, 200);
  await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 8 }); await p.mouse.up();
  let ra = await until(async () => { const r = await rowsOf(A); return r.length === 1 && r; });
  t.ok("a stroke in compare is a row of the selected layer's file", !!ra, (await rowsOf(A)).length);
  if (ra) t.ok("…in its picture px", L.near(ra[0].data.pts[0], 100, 3) && L.near(ra[0].data.pts[1], 100, 3), ra[0].data.pts.slice(0, 2));
  t.eq("…none on the other file", (await rowsOf(B)).length, 0);
  if (!(await p.isVisible(".cmp .an-panel"))) await p.keyboard.press("KeyC");
  await p.waitForSelector(".cmp .an-panel .an-input", { state: "visible", timeout: 5000 });
  await p.fill(".cmp .an-panel .an-input", "Compare note R0");
  await p.press(".cmp .an-panel .an-input", "Enter");
  ra = await until(async () => { const r = await rowsOf(A); return r.find((x) => x.kind === "note") && r; });
  const note = ra && ra.find((x) => x.kind === "note");
  t.ok("a note written in compare is the selected file's note", !!note, await rowsOf(A));
  if (note){
    const c = note.data.compare || {};
    // (Stack with Swipe on — the default — is written "swipe", FORMAT.md `compare`)
    t.eq("…it keeps the comparison (files, selected, layout)", [c.ids, c.sel, c.layout, c.blend], [[A, B], A, "swipe", "over"]);
  }
  await p.keyboard.press("Escape");
  await p.waitForTimeout(100);
  if (await p.evaluate(() => !!document.querySelector(".cmp .an-top:not([hidden])"))) await p.keyboard.press("KeyA");
  t.ok("A / Esc: annotating off, the comparison stays", await until(async () => !(await p.evaluate(() => !!document.querySelector(".cmp .an-top:not([hidden])")))) && await cmpOpen());
  t.ok("the drawing stays on show while watching", await until(() => p.evaluate(() => {
    const layer = document.querySelector(".cmp .an-layer");
    return !!layer && layer.querySelectorAll("[data-id]").length > 0;
  })));
  t.ok("…inside the selected layer (Swipe clips it with the video)", await until(() => p.evaluate((aid) => {
    const ly = document.querySelector(`.cmp-ly[data-id="${aid}"]`);
    return !!ly?.querySelector(".an-layer [data-id], .cmp-draws svg *");
  }, A)));
  t.ok("the eye is in the bar", await until(() => p.evaluate(() => { const e = document.querySelector(".cmp .cmp-eyeb"); return !!e && !e.hidden; })));
  // Drawings of every file in the stack: leave A, stroke B, both layers keep their overlay.
  await p.keyboard.press("ArrowDown");
  await p.waitForTimeout(150);
  await p.keyboard.press("KeyA");
  t.ok("A on the other layer", await until(() => p.evaluate(() => !!document.querySelector(".cmp .an-top:not([hidden])"))));
  const toPageB = (x, y) => p.evaluate(([x, y, aid]) => {
    const m = [...document.querySelectorAll(".cmp img")].find((i) => (i.currentSrc || i.src).includes(aid) && i.getBoundingClientRect().width > 0);
    const r = m.getBoundingClientRect(), s = Math.min(r.width / m.naturalWidth, r.height / m.naturalHeight);
    return [r.left + (r.width - m.naturalWidth * s) / 2 + x * s, r.top + (r.height - m.naturalHeight * s) / 2 + y * s];
  }, [x, y, B]);
  const [bx0, by0] = await toPageB(80, 80), [bx1, by1] = await toPageB(220, 160);
  await p.mouse.move(bx0, by0); await p.mouse.down(); await p.mouse.move(bx1, by1, { steps: 8 }); await p.mouse.up();
  t.ok("a stroke on the other file is that file's row", await until(async () => (await rowsOf(B)).some((r) => r.kind !== "note" && r.kind !== "status")));
  await p.keyboard.press("KeyA");
  await until(async () => !(await p.evaluate(() => !!document.querySelector(".cmp .an-top:not([hidden])"))));
  t.ok("each layer keeps its drawings in its swipe cell", await until(() => p.evaluate(([a, b]) => {
    const da = document.querySelector(`.cmp-ly[data-id="${a}"] .an-layer [data-id], .cmp-ly[data-id="${a}"] .cmp-draws svg *`);
    const db = document.querySelector(`.cmp-ly[data-id="${b}"] .an-layer [data-id], .cmp-ly[data-id="${b}"] .cmp-draws svg *`);
    return !!da && !!db;
  }, [A, B])));
  await p.click('.cmp .cmp-bar [data-a="close"][aria-label="Close"]');
  t.ok("the ✕ button closes it", await until(async () => !(await cmpOpen())));
  // the session comes back from the file
  await clearSel();
  await L.openLight(p, A);
  await L.waitMedia(p, "image");
  await p.keyboard.press("KeyK");
  t.ok("K in the lightbox reopens the comparison its note was written in", await until(() => cmpOpen()));
  t.eq("…with its files", (await chips()).map((c) => c.id), [A, B]);
  await p.keyboard.press("Escape");
  await until(async () => !(await cmpOpen()));

  // ---- files dropped on the lightbox to compare -------------------------------------------------------------
  await L.openLight(p, C3).catch(() => {});
  if ((await L.lightTitle(p)) !== "c_c.png"){ await p.keyboard.press("Escape"); await L.lightGone(p); await L.openLight(p, C3); }
  await L.waitMedia(p, "image");
  t.eq("the lightbox shows c_c.png", await L.lightTitle(p), "c_c.png");
  // The mode menu (one drop-down: Single / Sequence / Compare) is always in the bar; what can't be used is greyed.
  const vm = (scope = ".light #lightModes") => p.evaluate((sc) => {
    const box = document.querySelector(sc);
    if (!box) return null;
    const b = box.querySelector(".vm-btn"), pop = box.querySelector(".vm-pop");
    // (the button shows no name — icon, count, ▾ —: the mode is read from its tooltip)
    return { shown: !box.hidden && !!b && b.getClientRects().length > 0, label: (/^View mode: (\w+)/.exec(b?.title || "") || [])[1], named: !!b?.querySelector(".vm-l"), n: b?.querySelector(".vm-n")?.textContent || null,
      open: !!pop && !pop.hidden, items: [...(pop?.querySelectorAll("button[data-m]") || [])].map((x) => ({ m: x.dataset.m, on: x.classList.contains("on"), ok: !x.disabled, note: x.querySelector("small")?.textContent })) };
  }, scope);
  const pickMode = async (m, scope = ".light #lightModes") => { await p.click(`${scope} .vm-btn`); await p.click(`${scope} .vm-pop [data-m="${m}"]`); };
  let v = await vm();
  t.ok("the mode menu is in the bar: Single, nothing to compare yet", v?.shown && v.label === "Single" && !v.n, v);
  t.ok("…its button carries no mode name (only the menu does)", !v.named && !/Single/.test(await p.$eval(".light #lightModes .vm-btn", (b) => b.textContent)), v);
  await p.click(".light #lightModes .vm-btn");
  v = await vm();
  t.ok("…it opens: Single on, Sequence / Compare greyed with a reason", v.open && v.items.map((x) => x.m).join() === "one,seq,cmp" && v.items[0].on && !v.items[1].ok && !v.items[2].ok && /library/.test(v.items[2].note), v);
  await p.keyboard.press("Escape");
  t.ok("…Esc closes the menu, not the viewer", !(await vm()).open && await p.isVisible(".light.on"));
  await p.keyboard.press("Tab");
  const libShown = (aid) => p.evaluate((sel) => { const c = document.querySelector(sel); if (!c) return false; c.scrollIntoView({ block: "nearest" }); const r = c.getBoundingClientRect(); return r.width > 0 && !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(sel); }, `.card[data-id="${aid}"]`);
  t.ok("Tab: the library beside the lightbox", await until(() => libShown(B)));
  await p.waitForTimeout(500);
  const cb = await p.locator(`.card[data-id="${B}"]`).boundingBox();
  const mb = async () => L.mediaBox(p);
  await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.mouse.down();
  let m = await mb();
  await p.mouse.move(m.left + m.width / 2, m.top + m.height / 2, { steps: 8 });
  await p.waitForTimeout(150);
  m = await mb();
  await p.mouse.move(m.left + m.width / 2 + 2, m.top + m.height / 2, { steps: 2 });
  await p.mouse.up();
  t.ok("a card dropped on the picture (Single) opens Compare at once", await until(() => cmpOpen()));
  t.eq("…no drawing is made of it", (await rowsOf(C3)).length, 0);
  t.eq("…of the open file and the dropped one", (await chips()).map((c) => c.id).sort(), [B, C3].sort());
  v = await vm(".cmp .cmp-modes");
  t.ok("…the compare bar has the same menu, on Compare (no separate ⧉ button)", v?.shown && v.label === "Compare" && v.n === "2"
    && await p.$eval(".cmp .cmp-lbtn", (b) => b.hidden), v);
  const rightEnd = () => p.evaluate(() => {
    // (from the bar's right edge: the notes panel may narrow one of the bars)
    const x = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? Math.round(e.closest(".light-bar, .cmp-bar").getBoundingClientRect().right - e.getBoundingClientRect().left) : null; };
    return {
      light: [".light #lightModes .vm-btn", ".light #annoBtn", ".light #mirBtn", ".light #mirVBtn", ".light #guidesBtn", ".light #frameBtn", ".light #lightHelpBtn", ".light #lightClose"].map(x),
      cmp: [".cmp .cmp-modes .vm-btn", ".cmp .cmp-annb", ".cmp #mirBtn", ".cmp #mirVBtn", ".cmp #guidesBtn", ".cmp .cmp-maskb", ".cmp .cmp-helpb", ".cmp .cmp-bar > button[data-a=close]:not(.cmp-lbtn)"].map(x),
    };
  });
  const libSplit = () => p.evaluate(() => document.body.classList.contains("light-split"));
  const wasSplit = await libSplit();
  if (wasSplit){ await p.click(".cmp .cmp-libb"); await until(async () => !(await libSplit())); } // (full width: a narrow compare wraps its bar)
  const re = (await until(async () => { const v = await rightEnd(); return v.cmp.join() === v.light.join() && v; })) || await rightEnd(); // (the split's slide-out settles)
  t.eq("…the bar's right end (mode, ✎, mirror, flip, guides, ◱, ?, ✕) sits where the viewer's does", re.cmp, re.light);
  t.ok("…(all of them on screen)", re.light.every((v) => v != null), re);
  if (wasSplit){ await p.click(".cmp .cmp-libb"); await until(libSplit); }
  await pickMode("one", ".cmp .cmp-modes");
  t.ok("…Single there goes back to the viewer, the set kept", await until(async () => !(await cmpOpen()) && (await vm()).label === "Single" && (await vm()).n === "2"));
  await p.click(".light #lightModes .vm-btn");
  v = await vm();
  t.ok("…Compare is usable there; Sequence too (pictures play as stills, 0.195)", v.items[2].ok && v.items[1].ok, v);
  await p.click('.light #lightModes .vm-pop [data-m="cmp"]');
  t.ok("the menu's Compare opens the comparison again", await until(() => cmpOpen()));
  await pickMode("one", ".cmp .cmp-modes");
  await until(async () => !(await cmpOpen()));
  await dropOn(".light .light-bar", [A]);
  t.ok("a drop in Single with a set opens Compare with the whole set", await until(async () => (await cmpOpen()) && (await chips()).length === 3));
  await lpan();
  await p.click(`.cmp .cmp-chip[data-id="${A}"]`, { button: "middle" });
  t.eq("a middle-click on a chip removes that layer", (await until(async () => { const c = await chips(); return c.length === 2 && c; })).map((c) => c.id).sort(), [B, C3].sort());
  await p.keyboard.press("Escape");
  await until(async () => !(await cmpOpen()));
  t.eq("…and the viewer's set forgets it (Esc: 2 files, not 3)", (await vm()).n, "2");
  await pickMode("cmp");
  await until(() => cmpOpen());
  await lpan();
  await p.click(`.cmp .cmp-chip[data-id="${B}"]`, { button: "middle" });
  t.ok("removing all but one: the last file goes on alone, in Single", await until(async () => { const x = await vm(); return !(await cmpOpen()) && x.label === "Single" && !x.n && (await L.lightTitle(p)) === "c_c.png"; }), await vm());
  await dropOn(".light .light-bar", [B, A]);
  await until(async () => (await cmpOpen()) && (await chips()).length === 3);
  await lpan();
  await p.click(`.cmp .cmp-chip[data-id="${C3}"]`, { button: "middle" });
  await until(async () => (await chips()).length === 2);
  await p.keyboard.press("Escape");
  await until(async () => !(await cmpOpen()));
  t.ok("the viewer's own file removed in the compare: Esc lands on a file still in the set, 2 files", await until(async () => (await L.lightTitle(p)) !== "c_c.png" && (await vm()).n === "2"), [await L.lightTitle(p), await vm()]);
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
  await L.lightGone(p);
  // a video dropped on a video (Single): Sequence, the next mode after Single
  await L.openLight(p, V1);
  await L.waitMedia(p, "video");
  await dropOn(".light .light-bar", [V2]);
  t.ok("a video dropped on a video (Single) plays both as a Sequence", await until(async () => !(await p.$eval(".light .seqbar", (b) => b.hidden)) && (await vm()).label === "Sequence"));
  t.ok("…not a comparison", !(await cmpOpen()));
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
  await L.lightGone(p);

  // ---- the sequence -----------------------------------------------------------------------------------------
  await clearSel();
  await select([V1]);
  t.ok("no Sequence with one video", !/Sequence/.test(await p.textContent("#viewSelBtn")) || await p.$eval("#viewSelBtn", (b) => b.hidden));
  await select([V1, V2, A]);
  t.ok("videos among the selected: the button says Sequence", await p.isVisible("#viewSelBtn") && /Sequence/.test(await p.textContent("#viewSelBtn")));
  await p.click("#viewSelBtn");
  await p.waitForSelector(".light.on .seqbar:not([hidden])", { timeout: 10000 });
  await L.waitMedia(p, "video");
  const seq = () => p.evaluate(() => {
    const b = document.querySelector(".light .seqbar");
    return { title: document.querySelector(".light .light-bar .t").textContent, segs: [...b.querySelectorAll(".seq-seg")].map((s) => s.textContent.trim()),
      cur: [...b.querySelectorAll(".seq-seg")].findIndex((s) => s.classList.contains("cur")), loop: document.querySelector(".light .vbar [data-loop]").classList.contains("on"),
      loopBtn: !document.querySelector(".light .vbar [data-loop]").hidden, seqLoop: !!document.querySelector(".light .seqbar [data-seq]") };
  });
  let s = await seq();
  t.eq("the sequence bar: a segment per clip, the picture selected with them a still at its end (0.195)", s.segs, ["v_1.mp4", "v_2.mp4", "c_a.png"]);
  t.eq("…the title names the clip", s.title, "Clip 1/3 · v_1.mp4");
  v = await vm();
  t.ok("…the mode menu says Sequence, 3 files (the picture selected with them in the set); all three modes usable", v.label === "Sequence" && v.n === "3" && v.items.every((x) => x.ok), v);
  await dropOn(".light .light-bar", [C3]);
  t.ok("a picture dropped on the sequence joins the set at once", await until(async () => (await vm()).n === "4"));
  t.eq("…and the sequence, at its end (0.195)", (await seq()).segs.length, 4);
  await pickMode("one");
  t.ok("…Single ends the sequence (the bar goes), the set stays", await until(async () => await p.$eval(".light .seqbar", (b) => b.hidden) && (await vm()).label === "Single" && (await vm()).n === "4"));
  await pickMode("seq");
  t.ok("…Sequence plays them again", await until(async () => !(await p.$eval(".light .seqbar", (b) => b.hidden)) && (await vm()).label === "Sequence"));
  await p.keyboard.press("Home");
  await until(async () => /^Clip 1\/4/.test((await seq()).title));
  await p.mouse.move(700, 300);
  await p.keyboard.press("ArrowRight");
  t.ok("→: the next clip", await until(async () => /^Clip 2\/4 · v_2\.mp4$/.test((await seq()).title)), (await seq()).title);
  t.eq("…its segment is current", (await seq()).cur, 1);
  await p.keyboard.press("ArrowLeft");
  t.ok("←: back to the first", await until(async () => /^Clip 1\/4/.test((await seq()).title)), (await seq()).title);
  s = await seq();
  t.ok("no clip / loop buttons on the sequence bar; the video bar's loop button stays in a sequence", !s.seqLoop && s.loopBtn, s);
  const loop0 = s.loop;
  await p.keyboard.press("Shift+KeyL");
  t.ok("Shift+L: the sequence's loop turns over (the video bar's button)", await until(async () => (await seq()).loop === !loop0));
  t.eq("…the sequence follows it", await p.evaluate(() => { const b = document.querySelector(".light .vbar [data-loop]"); return b.title.includes("sequence"); }), true);
  await p.click(".light .vbar [data-loop]");
  t.ok("…the loop button turns it back", await until(async () => (await seq()).loop === loop0));
  await p.keyboard.press("KeyL");
  t.ok("…L too", await until(async () => (await seq()).loop === !loop0));
  await p.keyboard.press("KeyL");
  const tr = await p.locator(".light .seqbar .seq-track").boundingBox();
  await p.mouse.click(tr.x + tr.width * 0.4, tr.y + tr.height / 2);   // (2 s + 3 s + 2 s + 2 s stills: 40 % is 3.6 s, in clip 2)
  t.ok("a click on the track lands in the clip under it", await until(async () => /^Clip 2\/4/.test((await seq()).title)), (await seq()).title);
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
  await L.lightGone(p);
  // Every clip's real length splits the bar from the start (the library row has none): with 2 s / 3 s / 4 s clips the
  // third one — neither on screen nor preloaded — is 4/9 of the bar while the first plays.
  await clearSel();
  await select([V1, V2, V3]);
  await p.click("#viewSelBtn");
  await p.waitForSelector(".light.on .seqbar:not([hidden])", { timeout: 10000 });
  // (paused on the first clip: played on, the later clips' players would give their lengths anyway)
  await L.waitMedia(p, "video");
  await p.evaluate(() => document.querySelector(".light video.view-media")?.pause());
  const segW = () => p.evaluate(() => [...document.querySelectorAll(".light .seqbar .seq-seg")].map((e) => parseFloat(e.style.width)));
  t.ok("…the segments are as long as the clips (2 : 3 : 4) on the first clip", await until(async () => {
    const w = await segW();
    return w.length === 3 && Math.abs(w[0] - 22.2) < 1.5 && Math.abs(w[1] - 33.3) < 1.5 && Math.abs(w[2] - 44.4) < 1.5;
  }), await segW());
  t.ok("…still on the first clip", /^Clip 1\/3/.test((await seq()).title), (await seq()).title);
  // The library beside the viewer: a click / Space on a file shows it in Single (a sequence ends, a compare closes).
  const libOn = () => p.evaluate(() => document.body.classList.contains("light-split"));
  const libWas = await libOn();
  if (!libWas){ await p.click(".light #libBtn"); await until(libOn); }
  const seqShown = () => p.$eval(".light .seqbar", (b) => !b.hidden);
  await p.click(`.card[data-id="${A}"]`);
  t.ok("library beside a sequence: a click on a picture ends the sequence and shows it (Single)", await until(async () => !(await seqShown()) && (await L.lightTitle(p)) === "c_a.png" && (await vm()).label === "Single"), [await L.lightTitle(p), await vm()]);
  await p.hover(`.card[data-id="${B}"]`);
  await p.keyboard.press("Space");
  t.ok("…Space over another file shows that one", await until(async () => (await L.lightTitle(p)) === "c_b.png"), await L.lightTitle(p));
  await p.keyboard.press("Space");
  await p.waitForTimeout(200);
  t.ok("…Space again over the file on screen keeps the viewer (no toggle)", !!(await p.$(".light.on")) && (await L.lightTitle(p)) === "c_b.png");
  // the viewer's own file removed in the compare, then clicked in the library: that file, not a layer left
  await dropOn(".light .light-bar", [C3, A]);
  await until(async () => (await cmpOpen()) && (await chips()).length === 3);
  await lpan();
  await p.click(`.cmp .cmp-chip[data-id="${B}"]`, { button: "middle" });
  await until(async () => (await chips()).length === 2);
  await p.click(`.card[data-id="${B}"]`);
  await p.waitForTimeout(200);
  t.ok("…a click on the file removed in the compare shows that file (wanted again)", await until(async () => !(await cmpOpen()) && (await L.lightTitle(p)) === "c_b.png"), [await cmpOpen(), await L.lightTitle(p)]);
  await dropOn(".light .light-bar", [C3]);
  await until(() => cmpOpen());
  await p.click(`.card[data-id="${A}"]`);
  t.ok("…a click beside an open compare closes it and shows the file in Single", await until(async () => !(await cmpOpen()) && (await L.lightTitle(p)) === "c_a.png" && (await vm()).label === "Single"), [await cmpOpen(), await L.lightTitle(p)]);
  if (!libWas){ await p.click(".light #libBtn"); await until(async () => !(await libOn())); } // (as it was: the touch part counts on it)
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
  await L.lightGone(p);
  await p.context().close();

  // ---- touch ------------------------------------------------------------------------------------------------
  p = await L.newPage(t, cfg, { touch: true, mobile: false, label: "touch" });
  const longPress = async (aid) => {
    const r = await p.locator(`.card[data-id="${aid}"]`).boundingBox();
    await L.touchDrag(p, r.x + r.width / 2, r.y + r.height / 2, r.x + r.width / 2, r.y + r.height / 2, 1, 700);
    await p.waitForTimeout(200);
  };
  await longPress(A);
  t.ok("touch: a long press starts selecting (the touch bar)", await until(() => p.isVisible("#touchSelBar")));
  await p.tap(`.card[data-id="${B}"]`);
  t.ok("…a tap adds: Compare in the touch bar", await until(async () => (await p.isVisible("#tsView")) && /Compare/.test(await p.textContent("#tsView"))));
  await p.tap("#tsView");
  t.ok("touch: Compare opens the comparison", await until(() => cmpOpen()));
  await pickDd("layout", "grid", p, true);
  t.eq("touch: a layout by tap (the layout menu)", await layout(), "grid");
  // (the split may be on already: Tab was left on by the desktop part, and it is remembered)
  const splitOn = () => p.evaluate(() => document.body.classList.contains("light-split") && !!document.querySelector(".cmp .cmp-libb.on"));
  const sp0 = await splitOn();
  await p.tap(".cmp .cmp-libb");
  t.ok("touch: the ◧ button toggles the library beside the compare", await until(async () => (await splitOn()) !== sp0), sp0);
  await p.tap(".cmp .cmp-libb");
  t.ok("…a second tap toggles it back", await until(async () => (await splitOn()) === sp0));
  await p.tap('.cmp .cmp-bar [data-a="close"][aria-label="Close"]');
  t.ok("touch: ✕ closes it", await until(async () => !(await cmpOpen())));
  if (await p.isVisible("#touchSelBar")) await p.tap("#touchSelBar button:last-of-type").catch(() => {});
  await p.waitForTimeout(200);
  await longPress(V1);
  await p.tap(`.card[data-id="${V2}"]`);
  t.ok("touch: two videos: Sequence in the touch bar", await until(async () => (await p.isVisible("#tsView")) && /Sequence/.test(await p.textContent("#tsView"))));
  await p.tap("#tsView");
  t.ok("touch: the sequence opens", !!(await p.waitForSelector(".light.on .seqbar:not([hidden])", { timeout: 10000 }).catch(() => null)));
  { const tr = await p.locator(".light .seqbar .seq-track").boundingBox(); await p.tap(".light .seqbar .seq-track", { position: { x: tr.width * 0.8, y: tr.height / 2 } }); }
  t.ok("touch: a tap on the second clip's segment goes there", await until(async () => /^Clip 2\/2/.test(await L.lightTitle(p))), await L.lightTitle(p));
  // the touch way to add files to an open sequence (a finger cannot drag tiles): the library beside it, a selection,
  // "Add the N selected" in the mode menu
  if (!(await p.evaluate(() => document.body.classList.contains("light-split")))) await p.tap(".light #libBtn"); // (the layout may keep it on)
  t.ok("touch: ◧ puts the library beside the sequence", await until(() => p.evaluate(() => document.body.classList.contains("light-split"))));
  await longPress(C3);
  await p.tap(".light #lightModes .vm-btn");
  t.ok("touch: the mode menu offers to add the library's selection", await until(() => p.isVisible('.light #lightModes .vm-pop [data-m="add"]')));
  await p.tap('.light #lightModes .vm-pop [data-m="add"]');
  t.ok("…a tap adds it to the set and the sequence's end at once (the sequence goes on); the item goes", await until(async () => (await vm()).n === "3" && /^Clip 2\/3/.test(await L.lightTitle(p))
    && !(await p.$$eval(".light #lightModes .vm-pop [data-m]", (x) => x.map((b) => b.dataset.m))).includes("add")), await vm());
  await p.tap(".light #lightModes .vm-btn");
  t.ok("touch: a tap opens the mode menu", await until(() => p.isVisible(".light #lightModes .vm-pop")));
  await p.tap('.light #lightModes .vm-pop [data-m="cmp"]');
  t.ok("touch: its Compare opens the two clips side by side", await until(() => cmpOpen()));
  await p.tap(".cmp .cmp-modes .vm-btn");
  await p.tap('.cmp .cmp-modes .vm-pop [data-m="seq"]');
  t.ok("touch: Sequence from the compare's menu plays them back to back", !!(await p.waitForSelector(".light.on .seqbar:not([hidden])", { timeout: 10000 }).catch(() => null)) && !(await cmpOpen()));
  await p.context().close();
});
