// Notes on an audio file (annotate.js audio kind, index.html mountWave → annot.bindAudio).
// Library: an_tone.wav (6 s).
//   desktop: the notes button shows (no A / drawing button); C opens the panel with its composer (no picture text,
//   screenshot or region; no PDF / page / ZIP export); a note typed at 2 s is stored with ctx.t = the player's time;
//   its numbered mark sits on the waveform at t / duration; the card shows the time (m:ss.d); a second note at 4.5 s;
//   a click on the first mark plays from its time and picks the note; the card's time button seeks too; a reload
//   reads them back (marks on the waveform again);
//   touch (a touch laptop): the notes button opens the panel, a note added with the Add button, a tap on its mark seeks.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const aid = cfg.ids["an_tone.wav"];
  const notes = async () => (await L.rows(cfg, aid)).filter((r) => r.kind === "note");
  async function until(fn, ms = 6000){
    const end = Date.now() + ms; let r = [];
    while (Date.now() < end){ r = await notes(); if (fn(r)) return r; await new Promise((s) => setTimeout(s, 120)); }
    return r;
  }
  const ready = (p) => p.waitForFunction(() => { const a = document.querySelector(".light .wave-audio"); return a && a.duration > 0 && a.readyState >= 1; }, null, { timeout: 20000 });
  const seek = (p, s) => p.evaluate((s) => { const a = document.querySelector(".light .wave-audio"); a.pause(); a.currentTime = s; return new Promise((r) => a.addEventListener("seeked", () => r(), { once: true })); }, s);
  const now = (p) => p.evaluate(() => document.querySelector(".light .wave-audio").currentTime);
  const marks = (p) => p.evaluate(() => [...document.querySelectorAll(".light .wave-marks .an-mk")].map((m) => ({ left: parseFloat(m.style.left), n: m.textContent, id: m.dataset.note, pick: m.classList.contains("pick") })));

  // ---- desktop
  const p = await L.newPage(t, cfg, { label: "desktop" });
  await L.openLight(p, aid);
  await ready(p);
  await p.evaluate(() => document.querySelector(".light .wave-audio").pause());
  const btns = await p.evaluate(() => ({ notes: !document.querySelector("#notesBtn").hidden, anno: !document.querySelector("#annoBtn").hidden }));
  t.eq("notes button shown, drawing button not", btns, { notes: true, anno: false });
  await p.keyboard.press("KeyC");
  await p.waitForSelector(".an-panel:not([hidden])", { timeout: 5000 });
  const ui = await p.evaluate(() => {
    const el = document.querySelector(".an-panel"), vis = (s) => { const x = el.querySelector(s); return !!x && x.getClientRects().length > 0; };
    return { compose: vis(".an-compose"), input: vis(".an-input:not(.an-cin)"), cin: vis(".an-cin"), shot: vis("[data-act=shot]"), region: vis("[data-act=region]"),
      pdf: !el.querySelector("[data-ex=pdf]").hidden, pkg: !el.querySelector("[data-ex=pkg]").hidden, hint: el.querySelector(".an-hint")?.textContent || "" };
  });
  t.eq("panel: composer open, no picture-only parts", { ...ui, hint: /waveform/.test(ui.hint) },
    { compose: true, input: true, cin: false, shot: false, region: false, pdf: false, pkg: true, hint: true });

  await seek(p, 2);
  await p.waitForTimeout(100);
  t.ok("the composer shows the time", /0:02\.0/.test(await p.$eval(".an-panel .an-ctx", (e) => e.textContent)), await p.$eval(".an-panel .an-ctx", (e) => e.textContent));
  await p.click(".an-panel .an-input:not(.an-cin)");
  await p.keyboard.type("hiss at two");
  await p.click(".an-panel [data-act=add]");
  let r = await until((r) => r.length === 1);
  t.eq("note stored at the player's time", r.map((n) => [n.data.text, n.data.ctx?.t]), [["hiss at two", 2]]);
  await seek(p, 4.5);
  await p.click(".an-panel .an-input:not(.an-cin)");
  await p.keyboard.type("click at 4.5");
  await p.keyboard.press("Control+Enter");
  r = await until((r) => r.length === 2);
  if (r.length < 2){ await p.click(".an-panel [data-act=add]"); r = await until((r) => r.length === 2); }
  t.eq("second note", r.map((n) => n.data.ctx?.t).sort(), [2, 4.5]);
  const dur = await p.evaluate(() => document.querySelector(".light .wave-audio").duration);
  let m = await marks(p);
  t.ok("two numbered marks on the waveform at t / duration", m.length === 2 && Math.abs(m[0].left - 200 / dur) < 0.05 && Math.abs(m[1].left - 450 / dur) < 0.05 && m[0].n === "1" && m[1].n === "2", { m, dur });
  await L.shot(cfg, p, "audio_notes_desktop.png");
  t.ok("the card shows the time", /0:02\.0/.test(await p.$eval(".an-panel .an-note .an-nctx", (e) => e.textContent)));
  await seek(p, 0.5);
  await p.click(`.light .wave-marks .an-mk[data-note="${m[0].id}"] b`);
  await p.waitForTimeout(150);
  t.ok("a click on a mark goes to its time and picks the note", Math.abs(await now(p) - 2) < 0.05 && (await marks(p))[0].pick, { t: await now(p), m: await marks(p) });
  await seek(p, 0.5);
  await p.locator(".an-panel .an-note .an-nctx").nth(1).click();
  await p.waitForTimeout(150);
  t.ok("the card's time button seeks", Math.abs(await now(p) - 4.5) < 0.05, await now(p));
  await seek(p, 0.5);
  await p.locator(".an-panel .an-note .an-nctx").nth(1).click();
  await p.waitForTimeout(150);
  t.ok("…and seeks again on a second click", Math.abs(await now(p) - 4.5) < 0.05, await now(p));
  await p.locator(".an-panel .an-note .an-nctx").nth(0).click();
  await p.waitForTimeout(100);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(100);
  t.ok("Esc lets go of the pick: no mark keeps its ring", (await marks(p)).every((x) => !x.pick), await marks(p));
  await seek(p, 0.5);
  await p.click(`.light .wave-marks .an-mk[data-note="${m[0].id}"] b`, { button: "right" });
  await p.waitForTimeout(100);
  t.ok("a right-click on a mark does not seek", Math.abs(await now(p) - 0.5) < 0.05, await now(p));
  await p.keyboard.press("KeyA");
  t.ok("A does not start a drawing mode", !(await p.evaluate(() => document.querySelector(".light").classList.contains("an-on"))));
  await p.reload();
  await p.waitForSelector(".card[data-id]");
  await L.openLight(p, aid);
  await ready(p);
  await p.waitForFunction(() => document.querySelectorAll(".light .wave-marks .an-mk").length === 2, null, { timeout: 8000 }).catch(() => {});
  t.eq("after a reload the marks are back", (await marks(p)).length, 2);
  await p.context().close();

  // ---- touch (phone)
  const q = await L.newPage(t, cfg, { touch: true, mobile: false, label: "touch" });
  await L.openLight(q, aid, { touch: true });
  await ready(q);
  await q.evaluate(() => document.querySelector(".light .wave-audio").pause());
  const nb = await q.evaluate(() => !document.querySelector("#notesBtn").hidden);
  t.ok("touch: notes button shown", nb);
  if (!(await q.evaluate(() => !document.querySelector(".an-panel").hidden))) await q.tap("#notesBtn");
  await q.waitForSelector(".an-panel:not([hidden])", { timeout: 5000 });
  await seek(q, 3);
  await q.tap(".an-panel .an-input:not(.an-cin)");
  await q.keyboard.type("phone note");
  await q.tap(".an-panel [data-act=add]");
  r = await until((r) => r.length === 3);
  t.ok("touch: note added at 3 s", r.some((n) => n.data.text === "phone note" && n.data.ctx?.t === 3), r.map((n) => [n.data.text, n.data.ctx?.t]));
  m = await marks(q);
  const target = m.find((x) => x.n === "1");
  await seek(q, 0.2);
  // The panel may cover the waveform on a phone: close it first if the mark is not reachable.
  const vis = await q.evaluate((id) => { const b = document.querySelector(`.light .wave-marks .an-mk[data-note="${id}"] b`); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && b.contains(e); }, target.id);
  if (!vis) await q.tap(".an-panel [data-act=close]");
  await q.tap(`.light .wave-marks .an-mk[data-note="${target.id}"] b`);
  await q.waitForTimeout(200);
  await L.shot(cfg, q, "audio_notes_touch.png");
  t.ok("touch: a tap on a mark seeks", Math.abs(await now(q) - 2) < 0.05, await now(q));
  await q.context().close();
});
