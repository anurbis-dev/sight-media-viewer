// tests/test_note3d_chips.py (video half): picture texts typed per frame before the note exists (0.182.0) — the field
// follows the frame, each frame with a text gets a timeline mark (with a dot, the text in its title; a click goes there
// as on a 3D view chip), one Add puts every text on its frame, undo puts them back; typing while the clip plays stays
// on the frame the field was focused on.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const clip = cfg.ids["v_clip.mp4"];
  const p = await L.newPage(t, cfg);
  const rows = () => L.rows(cfg, clip);
  const waitRows = async (pred) => { for (let i = 0; i < 60; i++){ const r = await rows(); if (pred(r)) return r; await p.waitForTimeout(100); } return rows(); };
  const seek = async (s) => { await p.evaluate((s) => { const v = document.querySelector(".light video.view-media"); v.pause(); v.currentTime = s; }, s); await L.vsettled(p); await p.waitForTimeout(150); };
  const now = () => p.evaluate(() => document.querySelector(".light video.view-media").currentTime);
  const cin = () => p.$eval(".an-panel .an-cin", (e) => e.value);
  const marks = () => p.$$eval(".light .vbar .an-mk", (ms) => ms.map((m) => ({ t: Number(m.dataset.t), txt: m.classList.contains("txt"), note: m.classList.contains("note"), title: m.title })));
  const toPage = (x, y) => p.evaluate(([x, y]) => { const s = document.querySelector(".light .an-layer .an-doc"), pt = s.createSVGPoint(); pt.x = x; pt.y = y; const q = pt.matrixTransform(s.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
  const rect = async (a, b) => { await p.keyboard.press("KeyR"); const A = await toPage(...a), B = await toPage(...b); await p.mouse.move(A[0], A[1]); await p.mouse.down(); await p.mouse.move(B[0], B[1], { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(150); };
  const typeCin = async (s) => { await p.click(".an-panel .an-cin"); await p.keyboard.type(s); await p.$eval(".an-panel .an-cin", (e) => e.blur()); await p.waitForTimeout(150); };

  await L.openLight(p, clip);
  await L.waitMedia(p, "video");
  await seek(1.0);
  await p.keyboard.press("KeyA");
  await p.waitForSelector(".an-top:not([hidden])");
  if (!(await p.$eval(".light .an-panel", (e) => !e.hidden).catch(() => false))) await p.keyboard.press("KeyC");

  // Frame 1: a drawing and a text; frame 2: only a text; frame 3: a drawing, no text.
  await rect([40, 40], [160, 120]);
  await typeCin("first frame text");
  await seek(2.0);
  t.eq("another frame: the field is empty", await cin(), "");
  await typeCin("second frame text");
  await seek(3.0);
  await rect([60, 60], [200, 160]);
  t.eq("a third frame: empty too", await cin(), "");
  const m1 = await marks();
  const near = (a, b) => Math.abs(a - b) < 0.05;
  t.ok("timeline: frames 1 and 2 marked with a text, frame 3 plain", m1.length === 3 && m1.find((m) => near(m.t, 1))?.txt && m1.find((m) => near(m.t, 2))?.txt && !m1.find((m) => near(m.t, 3))?.txt, m1);
  t.ok("…its dot is drawn (the shared timeline style)", await p.$$eval(".light .vbar .an-mk.txt", (ms) => ms.length > 0 && ms.every((m) => getComputedStyle(m, "::before").content !== "none")), null);
  t.ok("…the text in the mark's title", /second frame text/.test(m1.find((m) => near(m.t, 2))?.title || ""), m1);
  t.ok("…the ctx line counts the texts on other frames", /2 texts on other frames/.test(await p.$eval(".an-panel .an-ctx", (e) => e.textContent)), await p.$eval(".an-panel .an-ctx", (e) => e.textContent));
  // A click on frame 2's mark goes there, the field shows its text.
  const mk2 = await p.$$eval(".light .vbar .an-mk", (ms) => { const m = ms.find((x) => Math.abs(Number(x.dataset.t) - 2) < 0.05); const r = m.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.click(".an-panel .an-cin");   // (the field focused on frame 3: a tap on a mark still shows that frame's text)
  await p.mouse.click(mk2[0], mk2[1]);
  await L.vsettled(p); await p.waitForTimeout(250);
  t.ok("a click on a text mark goes to its frame", near(await now(), 2), await now());
  t.eq("…the field shows that frame's text", await cin(), "second frame text");
  // With the field still focused (after typing), a move to another paused frame shows that frame's text at once.
  await p.click(".an-panel .an-cin");
  await seek(1.0); await p.waitForTimeout(450);
  t.ok("a frame change with the field focused: it lets go and shows that frame's text", await cin() === "first frame text" && !(await p.$eval(".an-panel .an-cin", (e) => e === document.activeElement)), await cin());
  await seek(2.0); await p.waitForTimeout(200);
  // Clearing a text drops its mark (frame 2 has no drawing).
  await p.click(".an-panel .an-cin");
  await p.keyboard.press("Control+KeyA"); await p.keyboard.press("Backspace");
  await p.waitForTimeout(200);
  t.ok("clearing the text drops a text-only frame's mark", !(await marks()).some((m) => near(m.t, 2)), await marks());
  await p.keyboard.type("second frame text");
  await p.$eval(".an-panel .an-cin", (e) => e.blur());
  // Typing while the clip plays stays on the frame the field was focused on.
  await seek(0.4);
  await p.click(".an-panel .an-cin");
  await p.evaluate(() => document.querySelector(".light video.view-media").play());
  await p.keyboard.type("typed while playing", { delay: 40 });
  await p.evaluate(() => document.querySelector(".light video.view-media").pause());
  await p.$eval(".an-panel .an-cin", (e) => e.blur());
  await p.waitForTimeout(200);
  // One Add: every text on its frame.
  await p.click(".an-panel .an-input:not(.an-cin)");
  await p.keyboard.type("video note");
  await p.keyboard.press("Enter");
  const r = await waitRows((r) => r.some((x) => x.kind === "note"));
  const n = r.find((x) => x.kind === "note"), caps = n?.data.captions || {};
  const at = (s) => Object.entries(caps).filter(([k]) => near(Number(k.slice(2)), s)).map(([, v]) => v);
  t.eq("the note's frame 1 text", at(1), ["first frame text"]);
  t.eq("…frame 2 text", at(2), ["second frame text"]);
  const playKeys = Object.entries(caps).filter(([, v]) => /typed while playing/.test(v));
  t.ok("…the text typed while playing is whole, on one frame near 0.4 s", playKeys.length === 1 && playKeys[0][1] === "typed while playing" && near(Number(playKeys[0][0].slice(2)), 0.4), caps);
  t.eq("…three captions", Object.keys(caps).length, 3);
  t.ok("…no text marks left (the frames are the note's now)", !(await marks()).some((m) => m.txt), await marks());
  // Undo: the texts come back, each on its frame.
  await p.mouse.move(10, 10);
  await p.keyboard.press("Control+KeyZ");
  await p.waitForTimeout(400);
  const m2 = await marks();
  t.ok("undo: the text marks are back (frames 1, 2, ~0.4)", m2.filter((m) => m.txt).length === 3, m2);
  await seek(1.0);
  t.eq("…frame 1's text in the field", await cin(), "first frame text");
  // The sequence bar's text dot is drawn inside its track (the track clips: a mark built there with the page's CSS).
  const seqDot = await p.evaluate(() => {
    const tr = document.createElement("div"); tr.className = "seq-track"; tr.style.cssText = "position:fixed;left:10px;top:10px;width:300px";
    tr.innerHTML = '<div class="seq-marks"><i class="seq-mk txt" style="left:50%"></i></div>';
    document.body.appendChild(tr);
    const cs = getComputedStyle(tr.querySelector(".seq-mk"), "::after"), top = parseFloat(cs.top), h = parseFloat(cs.height), trh = tr.getBoundingClientRect().height;
    tr.remove();
    return { content: cs.content, top, h, trh };
  });
  t.ok("sequence bar: a text mark's dot sits inside the track", seqDot.content !== "none" && seqDot.top >= 0 && seqDot.top + seqDot.h <= seqDot.trh, seqDot);
  t.data = { m1, m2, caps };
});
