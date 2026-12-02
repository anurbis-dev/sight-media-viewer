// 3D model tiles' turntable strips (filmstrip.js modelStrip, index.html renderModelStrip, POST /api/vstrip).
// Library: ms_model.glb (a red box at -x, a blue one at +x).
//   desktop: hovering the model tile renders a turntable in the page and uploads it once (8 frames; the server keeps
//   one PNG / WebP); frame 0 has red at the left, frame 4 (half a turn) red at the right; the background is
//   transparent; a reloaded page finds it on the server (no second upload);
//   touch (phone): a tap asks for nothing; a finger dragged sideways asks for the strip and then shows a frame.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const mid = cfg.ids["ms_model.glb"];
  const state = (p) => p.evaluate((id) => {
    const c = document.querySelector(`.card[data-id="${id}"]`), s = c?.querySelector(".trk-strip");
    return { scrub: !!c?.classList.contains("trk-scrub"), bg: s?.style.backgroundImage || "", pos: s?.style.backgroundPosition || "", size: s?.style.backgroundSize || "" };
  }, mid);
  const box = (p) => p.locator(`.card[data-id="${mid}"] .thumb`).boundingBox();
  const ready = (p) => p.waitForFunction((id) => document.querySelector(`.card[data-id="${id}"] .thumb img`)?.complete, mid, { timeout: 60000 }).catch(() => {});
  const stripThere = (p) => p.waitForFunction((id) => document.querySelector(`.card[data-id="${id}"] .trk-strip`)?.style.backgroundImage, mid, { timeout: 60000 }).catch(() => {});
  const sweep = async (p) => {
    const b = await box(p);
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await stripThere(p);
    await p.mouse.move(b.x + 2, b.y + b.height / 2);
    const left = await state(p);
    await p.mouse.move(b.x + b.width - 2, b.y + b.height / 2);
    const right = await state(p);
    return { left, right };
  };

  // ---- desktop
  const posts = [];
  const m = await L.newPage(t, cfg, { label: "desktop" });
  m.on("request", (r) => { if (r.method() === "POST" && /\/api\/vstrip\//.test(r.url())) posts.push(r.url()); });
  await ready(m);
  const s1 = await sweep(m);
  t.ok("hover shows a turntable strip", s1.left.scrub && /\/api\/vstrip\//.test(s1.left.bg), s1.left);
  t.eq("8 frames", s1.left.size, "800% 100%");
  t.eq("left edge: first frame, right edge: last", [s1.left.pos, s1.right.pos], ["0% 0%", "100% 0%"]);
  t.eq("uploaded once", posts.length, 1);
  const red = await m.evaluate(async (bg) => {  // x of the red mass in frames 0 and 4, as a fraction of the frame
    const img = new Image(); img.src = bg.replace(/^url\("?|"?\)$/g, ""); await img.decode();
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const fw = c.width / 8, at = (f) => {
      const d = g.getImageData(f * fw, 0, fw, c.height).data; let sx = 0, n = 0;
      for (let i = 0; i < d.length; i += 4){ if (d[i + 3] > 128 && d[i] > d[i + 1] + 25 && d[i] > d[i + 2] + 25){ sx += (i / 4) % fw; n++; } }
      return n ? sx / n / fw : null;
    };
    return { f0: at(0), f4: at(4), corner: g.getImageData(0, 0, 1, 1).data[3], w: c.width, h: c.height };
  }, s1.right.bg);
  t.ok("frame 0: red at the left; frame 4 (half a turn): red at the right", red.f0 != null && red.f4 != null && red.f0 < 0.5 && red.f4 > 0.5, red);
  t.ok("frames fit 240 px, transparent background", red.h === 240 && red.w === 1920 && red.corner === 0, red);
  t.eq("kept on the server", (await L.api(cfg, "/api/vstrips")).files, 1);
  await m.mouse.move(5, 5);
  await m.reload();
  await ready(m);
  const s2 = await sweep(m);
  t.ok("a reloaded page finds it (no second upload)", s2.left.scrub && posts.length === 1, { posts: posts.length, s: s2.left });
  await m.context().close();

  // ---- touch (phone)
  const q = await L.newPage(t, cfg, { touch: true, label: "touch" });
  await ready(q);
  const tb = await box(q);
  const ty = tb.y + tb.height / 2;
  const cdp = await q.context().newCDPSession(q);
  const tt = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y: ty, id: 1 }] });
  const asked = [];
  q.on("request", (r) => { if (/\/api\/vstrip\//.test(r.url())) asked.push(r.url()); });
  await tt("touchStart", tb.x + tb.width / 2);  // a tap does not ask (a 3D strip is lazy: a finger scrolling the grid)
  await tt("touchEnd");
  await q.waitForTimeout(400);
  t.eq("touch: a tap asks for nothing", asked.length, 0);
  await q.keyboard.press("Escape");  // (the tap may have selected / opened)
  await q.evaluate(() => document.querySelector("#light .light-close, #lightClose")?.click());
  await q.waitForTimeout(300);
  const tb1 = await box(q), ty1 = tb1.y + tb1.height / 2;
  const t1 = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y: ty1, id: 1 }] });
  await t1("touchStart", tb1.x + tb1.width - 4);  // the first sideways drag asks
  for (let i = 1; i <= 4; i++){ await t1("touchMove", tb1.x + tb1.width - 4 - 10 * i); await q.waitForTimeout(16); }
  await t1("touchEnd");
  await stripThere(q);
  t.ok("touch: a sideways drag asks for the strip", asked.length >= 1, asked);
  const tb2 = await box(q);
  const ty2 = tb2.y + tb2.height / 2;
  const t2 = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y: ty2, id: 1 }] });
  await t2("touchStart", tb2.x + tb2.width - 4);
  for (let i = 1; i <= 8; i++){ await t2("touchMove", tb2.x + tb2.width - 4 - (tb2.width - 8) * i / 8); await q.waitForTimeout(16); }
  const during = await state(q);
  t.ok("touch: a sideways drag shows a frame", during.scrub && during.size === "800% 100%", during);
  t.eq("touch: frame follows the finger (left edge)", during.pos, "0% 0%");
  await t2("touchEnd");
  t.ok("touch: none after the finger lifts", !(await state(q)).scrub);
  await cdp.detach();
});
