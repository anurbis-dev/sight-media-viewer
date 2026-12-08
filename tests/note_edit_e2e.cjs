// A note card in edit mode (0.178): the pencil keeps it open while the clip is moved and drawn on; × on each of its
// pictures removes that frame's drawings / an attached picture; the + block adds the drawings made on the frame on
// screen (or, with none, the frame itself as an attached picture); the last frame's picture goes with its drawings
// (no clean fallback frame on the card). A picture (0.179): + opens an empty drawing sheet (ctx.pg) — several drawings
// in one note, a click on one shows it. Desktop and touch. Uses e_clip.mp4 / e_pic.png and cleans up its rows.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const clip = cfg.ids["e_clip.mp4"], pic = cfg.ids["e_pic.png"];
  const p = await L.newPage(t, cfg);
  async function until(aid, fn, ms = 6000){
    const end = Date.now() + ms;
    let r = [];
    while (Date.now() < end){ r = await L.rows(cfg, aid); if (fn(r)) return r; await p.waitForTimeout(100); }
    return r;
  }
  const notes = (r) => r.filter((x) => x.kind === "note");
  const drawsOf = (r, id) => r.filter((x) => x.kind !== "note" && x.kind !== "status" && x.data?.note === id);
  const toPage = (pg, x, y) => pg.evaluate(([x, y]) => {
    const s = document.querySelector(".light .an-layer .an-doc"), pt = s.createSVGPoint();
    pt.x = x; pt.y = y;
    const q = pt.matrixTransform(s.getScreenCTM());
    return [q.x, q.y];
  }, [x, y]);
  async function drag(pg, a, b){
    const A = await toPage(pg, ...a), B = await toPage(pg, ...b);
    await pg.mouse.move(A[0], A[1]); await pg.mouse.down();
    await pg.mouse.move(B[0], B[1], { steps: 6 });
    await pg.mouse.up();
    await pg.waitForTimeout(80);
  }
  const seek = async (pg, s) => { await pg.evaluate((s) => { const v = document.querySelector(".light video.view-media"); v.pause(); v.currentTime = s; }, s); await L.vsettled(pg); };
  const panelOn = (pg) => pg.$eval(".light .an-panel", (e) => !e.hidden).catch(() => false);
  const cardSel = (id) => `.an-panel .an-note[data-id="${id}"]`;
  const frames = (pg, id) => pg.$$eval(cardSel(id) + " > .an-pics > .an-nprev[data-pt]", (e) => e.map((x) => Number(x.dataset.pt)));

  // ---- a video note on two frames ------------------------------------------------------------------------------------
  await L.openLight(p, clip);
  await L.waitMedia(p, "video");
  await seek(p, 1.0);
  await p.keyboard.press("KeyA");
  await p.waitForSelector(".an-top:not([hidden])");
  if (!(await panelOn(p))) await p.keyboard.press("KeyC");
  await p.keyboard.press("KeyR");
  await drag(p, [40, 40], [160, 120]);
  await seek(p, 2.0);
  await drag(p, [60, 100], [200, 180]);
  await p.click(".an-panel .an-input"); await p.keyboard.type("two frames"); await p.keyboard.press("Enter");
  let r = await until(clip, (r) => notes(r).length === 1 && drawsOf(r, notes(r)[0].id).length === 2);
  const nid = notes(r)[0]?.id;
  t.ok("a note with drawings on two frames", !!nid && drawsOf(r, nid).length === 2, r.map((x) => [x.kind, x.data?.ctx?.t]));
  await p.waitForFunction((s) => document.querySelectorAll(s).length === 2, cardSel(nid) + " > .an-pics > .an-nprev[data-pt]", { timeout: 5000 }).catch(() => {});
  t.eq("…its card shows two frames", await frames(p, nid), [1, 2]);
  t.eq("no × and no + outside edit mode", await p.locator(cardSel(nid) + " .an-xpic, " + cardSel(nid) + " .an-addf").count(), 0);

  // ---- edit mode ---------------------------------------------------------------------------------------------------
  await p.locator(cardSel(nid)).hover();
  await p.click(cardSel(nid) + " [data-edit]");
  await p.waitForSelector(cardSel(nid) + ".editing textarea.an-nedit");
  t.ok("the pencil opens edit mode: a focused text field", await p.evaluate(() => document.activeElement?.matches?.("textarea.an-nedit")));
  t.eq("…a × on each frame", await p.locator(cardSel(nid) + " .an-nprev .an-xpic").count(), 2);
  t.eq("…and a + block", await p.locator(cardSel(nid) + " .an-addf").count(), 1);
  await p.keyboard.type(" edited");
  // × on frame 2 (the text typed meanwhile stays in the field)
  await p.click(cardSel(nid) + ' .an-nprev[data-pt="2"] .an-xpic');
  r = await until(clip, (r) => drawsOf(r, nid).length === 1);
  t.eq("× on a frame deletes that frame's drawing", drawsOf(r, nid).map((x) => x.data.ctx.t), [1]);
  t.eq("…its picture goes", await frames(p, nid), [1]);
  t.ok("…edit mode and the typed text stay", await p.evaluate((s) => { const ta = document.querySelector(s + " textarea.an-nedit"); return !!ta && ta.value === "two frames edited" && document.activeElement === ta; }, cardSel(nid)));
  // × on the last frame: its picture goes too (no clean frame left behind)
  await p.click(cardSel(nid) + ' .an-nprev[data-pt="1"] .an-xpic');
  r = await until(clip, (r) => drawsOf(r, nid).length === 0);
  t.eq("× on the last frame deletes its drawing", drawsOf(r, nid).length, 0);
  await p.waitForTimeout(150);
  t.eq("…and its picture goes as well (no fallback frame)", await p.locator(cardSel(nid) + " .an-nprev").count(), 0);
  t.eq("…the + block is still there", await p.locator(cardSel(nid) + " .an-addf").count(), 1);
  t.ok("…the note keeps its place on the timeline", (await L.bar(p)).marks.some((m) => m.note && L.near(m.t, 2, 0.05)), (await L.bar(p)).marks);

  // ---- + : drawings made on the frame on screen ---------------------------------------------------------------------
  await p.evaluate(() => document.activeElement?.blur());   // (leaving the field saves the text, edit mode stays)
  r = await until(clip, (r) => notes(r)[0]?.data.text === "two frames edited");
  t.eq("leaving the field saves the text", notes(r)[0]?.data.text, "two frames edited");
  t.ok("…edit mode stays", await p.locator(cardSel(nid) + ".editing").count() === 1);
  await seek(p, 3.0);
  await drag(p, [80, 60], [220, 200]);
  t.ok("drawing in edit mode keeps the note picked and in edit mode", await p.locator(cardSel(nid) + ".editing.on").count() === 1);
  await p.locator(cardSel(nid)).hover();
  await p.click(cardSel(nid) + " .an-addf");
  r = await until(clip, (r) => drawsOf(r, nid).length === 1);
  t.eq("+ adds the drawing on the frame on screen to the note", drawsOf(r, nid).map((x) => x.data.ctx.t), [3]);
  await p.waitForTimeout(150);
  t.eq("…the card shows that frame", await frames(p, nid), [3]);

  // ---- + with nothing drawn: the frame as an attached picture; × takes it off ---------------------------------------
  await seek(p, 0.4);
  await p.locator(cardSel(nid)).hover();
  await p.click(cardSel(nid) + " .an-addf");
  r = await until(clip, (r) => (notes(r)[0]?.data.shots || []).length === 1);
  const sid = notes(r)[0]?.data.shots?.[0];
  t.ok("+ with nothing drawn attaches the frame as a picture", !!sid, notes(r)[0]?.data);
  await p.waitForSelector(cardSel(nid) + ` .an-shotw[data-shot="${sid}"] .an-xpic`, { timeout: 5000 }).catch(() => {});
  await p.click(cardSel(nid) + ` .an-shotw[data-shot="${sid}"] .an-xpic`);
  r = await until(clip, (r) => !(notes(r)[0]?.data.shots || []).length);
  t.eq("× on an attached picture takes it off the note", notes(r)[0]?.data.shots || [], []);
  t.ok("…the click did not open the picture", await p.locator(".an-shotview, .an-sv").count() === 0);

  // + on a frame the note already has, with nothing new drawn: refused (no flat copy of its own drawings)
  await seek(p, 3.0);
  await p.locator(cardSel(nid)).hover();
  await p.click(cardSel(nid) + " .an-addf");
  await p.waitForTimeout(600);
  r = await L.rows(cfg, clip);
  t.eq("+ on a frame the note already has adds nothing", [(notes(r)[0]?.data.shots || []).length, drawsOf(r, nid).length], [0, 1]);
  // Go to on the card in edit mode: to its frame, still editing
  await seek(p, 0.2);
  await p.click(cardSel(nid) + " [data-go]");
  const vs = await L.vsettled(p);
  t.ok("Go to in edit mode goes to the note's frame, edit mode stays", L.near(vs.t, 3, 0.05) && await p.locator(cardSel(nid) + ".editing").count() === 1, vs);
  // the composer still makes its own note while a card is in edit mode
  await p.click(".an-panel .an-compose .an-input"); await p.keyboard.type("composer note"); await p.keyboard.press("Enter");
  r = await until(clip, (r) => notes(r).length === 2);
  t.eq("the composer adds its own text while a card is in edit mode", notes(r).map((x) => x.data.text).sort(), ["composer note", "two frames edited"]);
  await p.locator(cardSel(nid) + " .an-nt, " + cardSel(nid) + " textarea").first().click().catch(() => {});

  // ---- leaving edit mode ---------------------------------------------------------------------------------------------
  if (!(await p.locator(cardSel(nid) + ".editing").count())){ await p.locator(cardSel(nid)).hover(); await p.click(cardSel(nid) + " [data-edit]"); }
  await p.locator(cardSel(nid)).hover();
  await p.click(cardSel(nid) + " [data-edit]");
  await p.waitForTimeout(150);
  t.ok("the pencil again leaves edit mode", await p.locator(cardSel(nid) + ".editing").count() === 0 && await p.locator(cardSel(nid) + " .an-nt").count() === 1);
  t.eq("…no × / + left", await p.locator(".an-panel .an-xpic, .an-panel .an-addf").count(), 0);
  await p.dblclick(cardSel(nid) + " .an-nt");
  await p.waitForSelector(cardSel(nid) + ".editing textarea.an-nedit");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(150);
  t.ok("double-click opens it, Esc in the field leaves it", await p.locator(cardSel(nid) + ".editing").count() === 0);
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
  await L.lightGone(p);

  // ---- a picture: several drawings in one note (0.179 drawing sheets, ctx.pg) ---------------------------------------
  const dp = await L.newPage(t, cfg, { label: "sheets" });
  await L.openLight(dp, pic);
  await L.waitMedia(dp, "image");
  await dp.keyboard.press("KeyA");
  await dp.waitForSelector(".an-top:not([hidden])");
  if (!(await panelOn(dp))) await dp.keyboard.press("KeyC");
  await dp.keyboard.press("KeyR");
  await drag(dp, [100, 100], [400, 300]);
  await dp.click(".an-panel .an-input"); await dp.keyboard.type("sheets note"); await dp.keyboard.press("Enter");
  let rs = await until(pic, (r) => notes(r).length === 1 && drawsOf(r, notes(r)[0].id).length === 1);
  const sn = notes(rs)[0]?.id, d1 = drawsOf(rs, sn)[0]?.id;
  const shown = (pg) => pg.$$eval(".light .an-layer g[data-id]", (e) => e.filter((g) => g.style.display !== "none" && g.closest(".an-doc")).map((g) => g.dataset.id));
  const sheets = (pg, id) => pg.$$eval(cardSel(id) + " > .an-pics > .an-nprev[data-pg]", (e) => e.map((x) => x.dataset.pg));
  await dp.waitForSelector(cardSel(sn) + " .an-nprev", { timeout: 5000 }).catch(() => {});
  await dp.locator(cardSel(sn)).hover();
  await dp.click(cardSel(sn) + " [data-edit]");
  await dp.waitForSelector(cardSel(sn) + ".editing");
  t.ok("picture note in edit mode shows its drawing", (await shown(dp)).includes(d1));
  await dp.locator(cardSel(sn)).hover();
  await dp.click(cardSel(sn) + " .an-addf");
  await dp.waitForTimeout(150);
  t.ok("+ on a picture clears the screen for a new drawing", !(await shown(dp)).includes(d1), await shown(dp));
  const sh1 = await sheets(dp, sn);
  t.ok("…the card shows the main picture and the new empty one", sh1.length === 2 && sh1[0] === "" && !!sh1[1], sh1);
  await drag(dp, [150, 150], [350, 250]);
  rs = await until(pic, (r) => drawsOf(r, sn).length === 2);
  const d2r = drawsOf(rs, sn).find((x) => x.id !== d1);
  t.ok("a drawing made there goes straight into the note, on its own sheet", !!d2r && d2r.data.ctx?.pg === sh1[1] && !drawsOf(rs, sn).find((x) => x.id === d1).data.ctx?.pg, drawsOf(rs, sn).map((x) => x.data.ctx));
  t.eq("…only it is on screen", (await shown(dp)).filter((x) => x === d1 || x === d2r?.id), [d2r?.id]);
  await dp.click(cardSel(sn) + ' .an-nprev[data-pg=""]');
  await dp.waitForTimeout(120);
  t.eq("a click on the main picture shows that drawing", (await shown(dp)).filter((x) => x === d1 || x === d2r?.id), [d1]);
  await dp.click(cardSel(sn) + ` .an-nprev[data-pg="${sh1[1]}"]`);
  await dp.waitForTimeout(120);
  t.eq("a click on the second picture shows the second drawing", (await shown(dp)).filter((x) => x === d1 || x === d2r?.id), [d2r?.id]);
  t.ok("…edit mode stays", await dp.locator(cardSel(sn) + ".editing.on").count() === 1);
  // leaving edit mode and the pick: the picture shows its main sheet only
  await dp.locator(cardSel(sn)).hover();
  await dp.click(cardSel(sn) + " [data-edit]");
  await dp.keyboard.press("Escape");
  await dp.waitForTimeout(150);
  t.eq("no note picked: only the main drawing shows", (await shown(dp)).filter((x) => x === d1 || x === d2r?.id), [d1]);
  await dp.click(cardSel(sn) + ` .an-nprev[data-pg="${sh1[1]}"]`);
  await dp.waitForTimeout(120);
  t.ok("outside edit mode a click on the second picture picks the note on it", (await shown(dp)).includes(d2r?.id) && await dp.locator(cardSel(sn) + ".on").count() === 1);
  // × on the second sheet: its drawing goes, the main one shows
  await dp.locator(cardSel(sn)).hover();
  await dp.click(cardSel(sn) + " [data-edit]");
  await dp.waitForSelector(cardSel(sn) + ".editing");
  await dp.click(cardSel(sn) + ` .an-nprev[data-pg="${sh1[1]}"] .an-xpic`);
  rs = await until(pic, (r) => drawsOf(r, sn).length === 1);
  t.eq("× on the second picture deletes its drawing only", drawsOf(rs, sn).map((x) => x.id), [d1]);
  await dp.waitForTimeout(120);
  t.ok("…the main drawing is on screen again", (await shown(dp)).includes(d1));
  await dp.keyboard.press("Escape"); await dp.keyboard.press("Escape"); await dp.keyboard.press("Escape");
  for (const x of await L.rows(cfg, pic)) await L.api(cfg, "/api/annotations/" + x.id, { method: "DELETE" }).catch(() => {});
  await dp.close().catch(() => {});

  // ---- a picture, on touch: × always shown, + without hover ---------------------------------------------------------
  const tp = await L.newPage(t, cfg, { touch: true, mobile: false, label: "touch" });
  await L.openLight(tp, pic, { touch: true });
  await L.waitMedia(tp, "image");
  await tp.keyboard.press("KeyA");
  await tp.waitForSelector(".an-top:not([hidden])");
  if (!(await panelOn(tp))) await tp.keyboard.press("KeyC");
  await tp.keyboard.press("KeyR");
  await drag(tp, [100, 100], [400, 300]);
  await tp.click(".an-panel .an-input"); await tp.keyboard.type("picture note"); await tp.keyboard.press("Enter");
  let rp = [];
  for (let i = 0; i < 60 && !(rp = await L.rows(cfg, pic)).some((x) => x.kind === "note"); i++) await tp.waitForTimeout(100);
  const pid = notes(rp)[0]?.id;
  await tp.waitForSelector(cardSel(pid) + " .an-nprev", { timeout: 5000 }).catch(() => {});
  await tp.tap(cardSel(pid) + " .an-nt");   // (touch: a card's buttons show once it is picked)
  await tp.waitForSelector(cardSel(pid) + ".on [data-edit]", { state: "visible" });
  await tp.tap(cardSel(pid) + " [data-edit]");
  await tp.waitForSelector(cardSel(pid) + ".editing");
  const addVis = await tp.$eval(cardSel(pid) + " .an-addf", (b) => getComputedStyle(b).visibility).catch(() => "none");
  t.eq("touch: the + block shows without hover", addVis, "visible");
  await tp.tap(cardSel(pid) + " .an-nprev .an-xpic");
  for (let i = 0; i < 60 && drawsOf(rp = await L.rows(cfg, pic), pid).length; i++) await tp.waitForTimeout(100);
  t.eq("touch: × on the picture deletes the note's drawing", drawsOf(rp, pid).length, 0);
  await tp.waitForTimeout(150);
  t.eq("…and its picture", await tp.locator(cardSel(pid) + " .an-nprev").count(), 0);

  // ---- clean up: the rows this test made ---------------------------------------------------------------------------
  for (const aid of [clip, pic]){
    const rows = await L.rows(cfg, aid);
    for (const x of rows) await L.api(cfg, "/api/annotations/" + x.id, { method: "DELETE" }).catch(() => {});
  }
  t.ok("clean up", true);
});
