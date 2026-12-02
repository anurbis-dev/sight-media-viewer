// Video tile filmstrips (filmstrip.js, /api/vstrip, Settings → Video). Library: vs_clip.mp4 (9 s), vs_pic.png.
//   desktop: the mouse over the video tile shows its strip (.card.trk-scrub, the strip URL, frame by x: first at
//   the left edge, last at the right); leaving hides it; a press-and-move (marquee) does not scrub; the picture tile
//   has none; Settings shows the fields and the cache size; frames = 3 makes a 3-frame strip (middle at 50 %);
//   while a strip is being made (the answer held back here) the loading mark sits in the tile's top-right corner
//   and goes once the strip is there; Clear empties the cache; the switch off stops the scrub;
//   touch (phone): a finger dragged sideways on the video tile shows a frame while it moves, none after it lifts.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const vid = cfg.ids["vs_clip.mp4"], pic = cfg.ids["vs_pic.png"];
  const state = (p, id) => p.evaluate((id) => {
    const c = document.querySelector(`.card[data-id="${id}"]`), s = c?.querySelector(".trk-strip");
    return { scrub: !!c?.classList.contains("trk-scrub"), bg: s?.style.backgroundImage || "", pos: s?.style.backgroundPosition || "", size: s?.style.backgroundSize || "" };
  }, id);
  const box = (p, id) => p.locator(`.card[data-id="${id}"] .thumb`).boundingBox();
  const sweep = async (p, id) => {  // in, wait for the strip, then left edge / right edge
    const b = await box(p, id);
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await p.waitForFunction((id) => document.querySelector(`.card[data-id="${id}"] .trk-strip`)?.style.backgroundImage, id, { timeout: 30000 }).catch(() => {});
    await p.mouse.move(b.x + 2, b.y + b.height / 2);
    const left = await state(p, id);
    await p.mouse.move(b.x + b.width - 2, b.y + b.height / 2);
    const right = await state(p, id);
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    const mid = await state(p, id);
    return { b, left, right, mid };
  };

  // ---- desktop
  const p = await L.newPage(t, cfg, { label: "desktop" });
  await p.waitForFunction((id) => document.querySelector(`.card[data-id="${id}"] .thumb img`)?.complete, vid, { timeout: 30000 });
  const s1 = await sweep(p, vid);
  t.ok("hover shows the strip", s1.left.scrub && /\/api\/vstrip\//.test(s1.left.bg), s1.left);
  t.eq("auto: 5 frames (9 s, at least 5)", s1.left.size, "500% 100%");
  t.eq("left edge: first frame", s1.left.pos, "0% 0%");
  t.eq("right edge: last frame", s1.right.pos, "100% 0%");
  t.eq("middle: frame 3 of 5", s1.mid.pos, "50% 0%");
  await p.mouse.move(5, 5);
  t.ok("leaving hides it", !(await state(p, vid)).scrub);
  await p.mouse.move(s1.b.x + 10, s1.b.y + 10);
  await p.mouse.down();
  await p.mouse.move(s1.b.x + s1.b.width - 10, s1.b.y + 20, { steps: 4 });
  t.ok("a press-and-move does not scrub", !(await state(p, vid)).scrub);
  await p.mouse.up();
  await p.keyboard.press("Escape");
  await p.mouse.move(5, 5);
  const pb = await box(p, pic);
  await p.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await p.waitForTimeout(300);
  const ps = await state(p, pic);
  t.ok("a picture tile has no strip", !ps.scrub && !ps.bg, ps);
  await p.mouse.move(5, 5);

  // Settings → Video
  await p.evaluate(() => { const b = document.getElementById("settingsBody"); if (b && b.hidden) document.getElementById("settingsHead").click(); });
  await p.waitForFunction(() => /1 strip\b/.test(document.getElementById("vstripMsg")?.textContent || ""), null, { timeout: 5000 }).catch(() => {});
  t.ok("fields there", await p.evaluate(() => !!(document.getElementById("vstripFrames") && document.getElementById("vstripCap") && document.querySelector('[data-opt="vstrip"]'))));
  t.ok("cache size shown", /MB · 1 strip$/.test(await p.textContent("#vstripMsg")), await p.textContent("#vstripMsg"));
  await p.fill("#vstripFrames", "3");
  await p.press("#vstripFrames", "Enter");
  t.eq("frames saved", await p.evaluate(() => JSON.parse(localStorage.getItem("sight.theme")).vstripFrames), 3);
  await p.fill("#vstripFrames", "99");
  await p.press("#vstripFrames", "Enter");
  t.eq("frames clamped to 50", await p.inputValue("#vstripFrames"), "50");
  await p.fill("#vstripFrames", "3");
  await p.press("#vstripFrames", "Enter");
  await p.route("**/api/vstrip/**", async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.continue(); });
  const bm = await box(p, vid);
  await p.mouse.move(bm.x + bm.width / 2, bm.y + bm.height / 2);
  const markSel = `.card[data-id="${vid}"] .thumb .trk-strip-ld`;
  const shown = await p.waitForSelector(markSel, { timeout: 3000 }).then(() => true, () => false);
  const where = await p.evaluate((sel) => { const m = document.querySelector(sel), t = m?.closest(".thumb"); if (!m) return null; const a = m.getBoundingClientRect(), b = t.getBoundingClientRect(); return { right: b.right - a.right, top: a.top - b.top, w: b.width }; }, markSel);
  t.ok("making: loading mark shown", shown, where);
  t.ok("making: mark in the top-right corner", !!where && where.right < 16 && where.top < 16, where);
  await p.waitForFunction((id) => document.querySelector(`.card[data-id="${id}"] .trk-strip`)?.style.backgroundImage, vid, { timeout: 30000 }).catch(() => {});
  t.ok("made: mark gone", !(await p.$(markSel)));
  await p.unroute("**/api/vstrip/**");
  const s2 = await sweep(p, vid);
  t.ok("3-frame strip asked", /[?&]n=3\b/.test(s2.mid.bg), s2.mid.bg);
  t.eq("3 frames", s2.mid.size, "300% 100%");
  t.eq("middle of 3", s2.mid.pos, "50% 0%");
  await p.mouse.move(5, 5);
  const st = await L.api(cfg, "/api/vstrips");
  t.eq("one strip per file (the new count replaced the old)", st.files, 1);
  await p.click("#vstripClear");
  await p.waitForFunction(() => /0 strips/.test(document.getElementById("vstripMsg").textContent), null, { timeout: 5000 }).catch(() => {});
  t.ok("Clear empties the cache", /0\.0 MB · 0 strips/.test(await p.textContent("#vstripMsg")), await p.textContent("#vstripMsg"));
  t.eq("server agrees", (await L.api(cfg, "/api/vstrips")).files, 0);
  await p.click('[data-opt="vstrip"]');
  t.eq("switch saved", await p.evaluate(() => JSON.parse(localStorage.getItem("sight.theme")).vstrip), false);
  const b3 = await box(p, vid);
  await p.mouse.move(b3.x + b3.width / 2, b3.y + b3.height / 2);
  await p.mouse.move(b3.x + 4, b3.y + b3.height / 2);
  await p.waitForTimeout(500);
  t.ok("switched off: no scrub", !(await state(p, vid)).scrub);
  t.eq("switched off: nothing made", (await L.api(cfg, "/api/vstrips")).files, 0);
  await p.click('[data-opt="vstrip"]');  // back on, Auto, for the touch page
  await p.fill("#vstripFrames", "");
  await p.press("#vstripFrames", "Enter");
  await p.context().close();

  // ---- touch (phone)
  const q = await L.newPage(t, cfg, { touch: true, label: "touch" });
  const tb = await box(q, vid);
  const y = tb.y + tb.height / 2;
  const cdp = await q.context().newCDPSession(q);
  const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y, id: 1 }] });
  await touch("touchStart", tb.x + tb.width / 2);  // the first touch asks for the strip
  await touch("touchEnd");
  await q.waitForFunction((id) => document.querySelector(`.card[data-id="${id}"] .trk-strip`)?.style.backgroundImage, vid, { timeout: 30000 }).catch(() => {});
  await q.keyboard.press("Escape");  // (the tap may have selected / opened)
  await q.evaluate(() => document.querySelector("#light .light-close, #lightClose")?.click());
  await q.waitForTimeout(300);
  const tb2 = await box(q, vid);
  const ty = tb2.y + tb2.height / 2;
  const tt = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y: ty, id: 1 }] });
  await tt("touchStart", tb2.x + tb2.width - 4);
  for (let i = 1; i <= 8; i++){ await tt("touchMove", tb2.x + tb2.width - 4 - (tb2.width - 8) * i / 8); await q.waitForTimeout(16); }
  const during = await state(q, vid);
  t.ok("touch: a sideways drag shows a frame", during.scrub, during);
  t.eq("touch: frame follows the finger (left edge)", during.pos, "0% 0%");
  await tt("touchEnd");
  t.ok("touch: none after the finger lifts", !(await state(q, vid)).scrub);
  await cdp.detach();
});
