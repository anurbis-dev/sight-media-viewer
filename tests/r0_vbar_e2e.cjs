// The video bar unified across the modes (0.176): the shared timeline look (video-timeline.js) in the compare and the
// lightbox, the speed button, the one loop button in the same place, no play / frame / clip buttons, the instant click,
// Alt while annotating in Stack + Swipe. tests/test_r0_views.py R0VideoBar runs it (v_1 / v_2: 2 s / 3 s at 25 fps).
//   - compare of two videos: the timeline row is speed · clock · track · loop (no ▶ ⏮ ‹ ›); L / the button turn the
//     loop icon; the speed button's wheel / drag set every clip's playbackRate and the clock runs at that speed;
//     a click on the picture plays at once (no 250 ms hold)
//   - annotating in Stack + Swipe: an Alt+drag away from the split scrubs (the clock moves), the split stays
//   - a sequence: the bar has no clip / loop buttons, the speed carries to the next clip
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const id = cfg.ids, V1 = id["v_1.mp4"], V2 = id["v_2.mp4"];
  const p = await L.newPage(t, cfg);
  async function until(fn, ms = 6000){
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
  const frameNo = () => p.$eval(".cmp .cmp-time", (e) => Number((/f\s*(\d+)/.exec(e.textContent) || [])[1]));

  // ---- compare -------------------------------------------------------------------------------------------
  await select([V1, V2]);
  await p.keyboard.press("KeyK");
  await p.waitForSelector(".cmp .cmp-stage");
  await until(() => p.evaluate(() => [...document.querySelectorAll(".cmp video")].filter((v) => v.readyState >= 2).length >= 2), 15000);
  const row = await p.evaluate(() => [...document.querySelector(".cmp .cmp-tl").children].map((c) => c.dataset.a || (c.classList.contains("cmp-trk") ? "track" : c.classList.contains("cmp-time") ? "time" : c.className)));
  t.eq("compare timeline: layers panel · speed · clock · track · sound · loop, no play / start / frame buttons", row, ["lpan", "rate", "time", "track", "vol", "loop"]);
  t.eq("…the shared look: thin lanes, the playhead", await p.evaluate(() => [!!document.querySelector(".cmp .cmp-track.tline"), document.querySelectorAll(".cmp .cmp-track .tl-lane").length, !!document.querySelector(".cmp .tl-head")]), [true, 2, true]);
  const loopIco = () => p.$eval(".cmp [data-a=loop]", (b) => [b.dataset.ico, b.classList.contains("on"), !!b.querySelector("svg")]);
  const l0 = await loopIco();
  t.ok("…the loop button is the lightbox's icon", l0[2] && (l0[0] === "loop") === l0[1], l0);
  await p.keyboard.press("KeyL");
  t.ok("L turns it over (icon too)", await until(async () => { const l = await loopIco(); return l[1] === !l0[1] && (l[0] === "loop") === l[1]; }));
  await p.click(".cmp [data-a=loop]");
  t.ok("…the button back", await until(async () => (await loopIco())[1] === l0[1]));

  // speed
  const rb = await p.$eval(".cmp [data-a=rate]", (e) => e.getBoundingClientRect().toJSON());
  await until(() => p.$eval(".cmp [data-a=rate]", (e) => e.textContent === "25fps"));
  t.eq("speed button: the clips' frame rate", await p.$eval(".cmp [data-a=rate]", (e) => e.textContent), "25fps");
  await p.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await p.mouse.down(); await p.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2 - 110, { steps: 5 }); await p.mouse.up();
  t.eq("…a drag up: ×2 (50 fps), accent", await p.$eval(".cmp [data-a=rate]", (e) => [e.textContent, e.classList.contains("on")]), ["50fps", true]);
  // the instant click: the clock runs right after a click on the picture
  const st = await p.$eval(".cmp .cmp-stage", (x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 4, y: r.top + r.height / 2, w: r.width }; });
  const f0 = await frameNo();
  await p.mouse.click(st.x, st.y);
  await p.waitForTimeout(130);
  t.ok("a click on the picture plays at once (videos play before the old 250 ms hold)", await p.evaluate(() => [...document.querySelectorAll(".cmp video")].some((v) => !v.paused)));
  await p.waitForTimeout(700);
  const rates = await p.evaluate(() => [...document.querySelectorAll(".cmp video")].filter((v) => !v.paused && !v.hidden).map((v) => v.playbackRate));
  t.ok("…every playing clip at ×2 (± the drift trim)", rates.length > 0 && rates.every((r) => r > 1.6 && r < 2.4), rates);
  await p.keyboard.press("Space");
  await p.waitForTimeout(150);
  const f1 = await frameNo();
  t.ok("…the clock ran at ×2 (≥ 1.3 s of frames in ~0.85 s)", f1 - f0 >= 32, [f0, f1]);
  // a speed change while playing does not hold the clock (no forced re-sync of every clip); from the start, so the
  // loop does not wrap (a jump) inside the window
  await p.keyboard.press("Home"); await p.waitForTimeout(300);
  await p.keyboard.press("Space");
  await p.waitForTimeout(300);
  await p.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await p.evaluate(() => {
    const t = document.querySelector(".cmp .cmp-time"); window.__waits = 0;
    window.__obs = new MutationObserver(() => { if (/loading/.test(t.textContent)) window.__waits++; });
    window.__obs.observe(t, { childList: true, characterData: true, subtree: true });
  });
  await p.mouse.wheel(0, 100); await p.waitForTimeout(60); await p.mouse.wheel(0, -100); await p.waitForTimeout(250);
  const held = await p.evaluate(() => { window.__obs.disconnect(); return { playing: [...document.querySelectorAll(".cmp video")].filter((x) => !x.hidden && !x.paused).length, waits: window.__waits }; });
  t.ok("…a speed change while playing keeps the clips playing (the clock never waits)", held.playing > 0 && held.waits === 0, held);
  await p.keyboard.press("Space");
  await p.waitForTimeout(150);
  // a double-click on the paused picture: still paused on the same frame (the first click's play is undone)
  const fd0 = await frameNo();
  await p.mouse.dblclick(st.x, st.y);
  await p.waitForTimeout(400);
  t.ok("a double-click on the paused picture keeps the frame and the pause", (await frameNo()) === fd0 && await p.evaluate(() => [...document.querySelectorAll(".cmp video")].every((v) => v.paused)), [fd0, await frameNo()]);
  await p.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2, { button: "right" });
  t.eq("speed: right-click: the clips' own", await p.$eval(".cmp [data-a=rate]", (e) => [e.textContent, e.classList.contains("on")]), ["25fps", false]);

  // Alt while annotating in Stack + Swipe: a plain press (scrub), not the nearest split
  await p.keyboard.press("Digit1");
  if (!(await p.$(".cmp .cmp-split"))){ await p.keyboard.press("KeyS"); await p.waitForTimeout(150); }
  await p.keyboard.press("KeyA");
  await until(() => p.evaluate(() => !!document.querySelector(".cmp .an-top:not([hidden])")));
  const split = () => p.$eval(".cmp .cmp-split", (s) => Math.round(s.getBoundingClientRect().left));
  const sp0 = await split(), fA = await frameNo();
  await p.keyboard.down("Alt");
  await p.mouse.move(st.x, st.y); await p.mouse.down(); await p.mouse.move(st.x + st.w / 6, st.y, { steps: 6 }); await p.mouse.up();
  await p.keyboard.up("Alt");
  await p.waitForTimeout(200);
  const sp1 = await split(), fB = await frameNo();
  t.ok("annotating, Swipe: Alt+drag away from the split scrubs (the clock moves), the split stays", fB !== fA && Math.abs(sp1 - sp0) <= 1, { split: [sp0, sp1], frame: [fA, fB] });
  await p.keyboard.press("KeyA");
  await p.keyboard.press("Escape");
  await until(async () => !(await p.$(".cmp .cmp-stage")));

  // ---- sequence -------------------------------------------------------------------------------------------
  await p.keyboard.press("Escape"); await p.waitForTimeout(100);
  if (await p.$(".light")){ await p.keyboard.press("Escape"); await L.lightGone(p); }
  await select([V1, V2]);
  await p.click("#viewSelBtn");
  await p.waitForSelector(".light.on .seqbar:not([hidden])", { timeout: 10000 });
  await L.waitMedia(p, "video");
  t.eq("sequence bar: no clip / loop buttons", await p.evaluate(() => document.querySelectorAll(".light .seqbar button").length), 0);
  const vb = await p.$eval(".light .vbar [data-rate]", (e) => e.getBoundingClientRect().toJSON());
  await p.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2);
  await p.mouse.wheel(0, 100);
  await p.waitForTimeout(80);
  const r1 = await p.evaluate(() => document.querySelector(".light video.view-media").playbackRate);
  t.ok("sequence: the wheel down takes the previous common rate (24 fps)", Math.abs(r1 - 24 / 25) < 1e-3, r1);
  await p.keyboard.press("ArrowRight");
  await until(async () => /^Clip 2\/2/.test(await L.lightTitle(p)));
  await L.waitMedia(p, "video");
  t.ok("…the next clip plays at the same speed", await until(() => p.evaluate(() => Math.abs(document.querySelector(".light video.view-media").playbackRate - 24 / 25) < 1e-3)),
    await p.evaluate(() => document.querySelector(".light video.view-media").playbackRate));
  await p.keyboard.press("Escape");
});
