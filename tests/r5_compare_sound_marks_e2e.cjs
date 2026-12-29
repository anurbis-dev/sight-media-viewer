// compare.js host additions (0.196): scrub sound in compare and host marks on its shared timeline. The fake host page
// tests/r5_compare_host.html is served at /vendor/sight/__host.html (as in r5_compare_host_e2e.cjs: Coreline's vendored
// copy, /static/ blocked) with two video layers: v1 = a clip with sound, v2 = a silent clip. Desktop (1400 x 900, mouse)
// and an iPhone 13 profile (touch: real touch events through CDP, so pressGesture's long press and the track's drag
// run as on a phone):
//   - sound button: in the timeline row (left of the loop), its tooltip names the sound clip; right-click / long press
//     turns "sound while scrubbing" on (localStorage "sight.vsnd" scrub, the lightbox's setting, `.scrub` look);
//   - a drag on the timeline asks store.video.scrubAudio for the sound clip only (v1, not v2) and plays slices through
//     Web Audio (AudioBufferSourceNode.start spied); when the drag ends every slice is stopped or over;
//   - the sound clip changed (v2's 🔈): the next drag asks for v2, plays nothing (no audio track: "silent");
//   - click / tap mutes (sight.vsnd muted, every <video> muted), again unmutes; desktop: drag up sets the volume;
//   - a host without store.video.scrubAudio: the button is there, a drag makes no scrub audio calls and no error;
//   - host marks (cmp.setHostMarks): a band above the track (not over Sight's ticks), targets >= 44 x 44 px, marks
//     closer than a finger merged with a count, a lane mark follows its layer (hidden with it), a range mark is as wide
//     as its span; tap / click seeks (paused) and calls host.onHostMark with the group's marks, earliest first;
//     setHostMarks([]) clears the band; marks set before open are drawn at open.
"use strict";
const fs = require("fs");
const path = require("path");
const { devices } = require("playwright");
const L = require("./r0_lib.cjs");

const STATIC = path.join(__dirname, "..", "app", "static");
const HOST_HTML = fs.readFileSync(path.join(__dirname, "r5_compare_host.html"), "utf8");
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json" };

// Spies on Web Audio slices: window.__voices = [{stopped, ended}] per AudioBufferSourceNode.start().
const SPY = () => {
  window.__voices = [];
  const P = window.AudioBufferSourceNode && AudioBufferSourceNode.prototype;
  if (!P) return;
  const start = P.start, stop = P.stop;
  P.start = function (...a){ const v = { stopped: false, ended: false }; this.__v = v; window.__voices.push(v); this.addEventListener("ended", () => { v.ended = true; }); return start.apply(this, a); };
  P.stop = function (...a){ if (this.__v) this.__v.stopped = true; return stop.apply(this, a); };
};

L.run(async (cfg, t) => {
  const b = await t.browser();
  const clipSnd = cfg.base + "/api/file/" + cfg.ids["r5_snd.mp4"], clip = cfg.base + "/api/file/" + cfg.ids["r5_clip.mp4"];
  for (const phone of [false, true]){
    const tag = phone ? "iPhone 13" : "desktop";
    const ctx = await b.newContext(phone ? { ...devices["iPhone 13"] } : { viewport: { width: 1400, height: 900 } });
    await ctx.addInitScript(SPY);
    await ctx.route(cfg.base + "/static/**", (r) => r.abort());
    await ctx.route(cfg.base + "/vendor/sight/**", (r) => {
      const rel = decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/vendor\/sight\//, ""));
      if (rel === "__host.html") return r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML });
      const file = path.join(STATIC, rel);
      if (!file.startsWith(STATIC) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: "" });
      r.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    const p = await ctx.newPage();
    t.watch(p, tag);
    const cdp = phone ? await ctx.newCDPSession(p) : null;
    const center = async (sel) => p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; });
    const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
    const tap = async (sel) => { if (phone) await p.tap(sel); else await p.click(sel); };
    // long press (touch) / right-click (mouse)
    const press2 = async (sel) => {
      const [x, y] = await center(sel);
      if (phone){ await touch("touchStart", [[x, y]]); await p.waitForTimeout(650); await touch("touchEnd", []); }
      else await p.click(sel, { button: "right" });
      await p.waitForTimeout(100);
    };
    // a slow drag along the timeline track from fraction f0 to f1 (ms long)
    const dragTrack = async (f0, f1, ms = 900) => {
      const r = await p.$eval(".cmp-track", (e) => e.getBoundingClientRect().toJSON());
      const y = r.top + r.height / 2, at = (f) => r.left + r.width * f, n = Math.max(6, Math.round(ms / 50));
      if (phone){
        await touch("touchStart", [[at(f0), y]]);
        for (let i = 1; i <= n; i++){ await touch("touchMove", [[at(f0 + (f1 - f0) * i / n), y]]); await p.waitForTimeout(ms / n); }
        await touch("touchEnd", []);
      } else {
        await p.mouse.move(at(f0), y); await p.mouse.down();
        for (let i = 1; i <= n; i++){ await p.mouse.move(at(f0 + (f1 - f0) * i / n), y); await p.waitForTimeout(ms / n); }
        await p.mouse.up();
      }
      await p.waitForTimeout(120);
    };
    const open = async (qs, ids) => {
      await p.goto(cfg.base + "/vendor/sight/__host.html?" + qs);
      await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
      t.ok(`${tag} ${qs.slice(0, 40)}: opens`, await p.evaluate((ids) => window.__open(ids), ids));
      await p.waitForSelector(".cmp.on .cmp-chip", { state: "attached" });
      await p.waitForFunction(() => [...document.querySelectorAll("video.cmp-m")].filter((v) => v.readyState >= 1).length >= 2, null, { timeout: 15000 }).catch(() => null);
      await p.waitForTimeout(250);
    };
    const log = (m) => p.evaluate((m) => window.__log.filter((x) => x.m === m).map((x) => x.a), m);
    const vsnd = () => p.evaluate(() => JSON.parse(localStorage.getItem("sight.vsnd") || "{}"));
    const vids = { vid: clipSnd, vid2: clip, vaid: cfg.ids["r5_snd.mp4"], v2aid: cfg.ids["r5_clip.mp4"] };
    const qs = (o) => new URLSearchParams(o).toString();

    // ---- scrub sound --------------------------------------------------------------------------------------------
    await p.goto(cfg.base + "/vendor/sight/__host.html");
    await p.evaluate(() => localStorage.removeItem("sight.vsnd"));
    await open(qs({ ...vids, sa: "1" }), ["v1", "v2"]);
    const row = await p.evaluate(() => [...document.querySelector(".cmp-tl").children].map((c) => c.dataset.a || (c.classList.contains("cmp-trk") ? "track" : c.classList.contains("cmp-time") ? "time" : c.className)));
    t.eq(`${tag}: the timeline row: … track · sound · loop`, row.slice(-3), ["track", "vol", "loop"]);
    t.ok(`${tag}: the sound button names the sound clip (the one compare opened from)`, (await p.$eval(".cmp-sndb", (x) => x.title)).includes("clip_v001.mp4"));
    t.eq(`${tag}: scrub sound off by default`, [await p.$eval(".cmp-sndb", (x) => x.classList.contains("scrub")), (await vsnd()).scrub ?? false], [false, false]);
    await dragTrack(0.1, 0.5, 400);
    t.eq(`${tag}: off: a drag makes no scrub audio calls`, (await log("sa.status")).length + (await log("sa.range")).length, 0);
    await press2(".cmp-sndb");
    t.eq(`${tag}: ${phone ? "long press" : "right-click"}: sound while scrubbing on (the lightbox's setting, the look)`,
      [(await vsnd()).scrub, await p.$eval(".cmp-sndb", (x) => x.classList.contains("scrub")), /^(Sound while scrubbing: on|Caching sound for scrubbing…)$/.test(await p.$eval(".cmp-toast", (x) => x.textContent))], [true, true, true]);
    // the first drag fetches the PCM (the server makes it); wait for it, then drag again and hear slices
    await dragTrack(0.1, 0.6, 900);
    const ready = await p.waitForFunction(() => window.__log.some((x) => x.m === "sa.range"), null, { timeout: 20000 }).then(() => true).catch(() => false);
    t.ok(`${tag}: …a drag asked store.video.scrubAudio and fetched PCM`, ready, await p.evaluate(() => window.__log.filter((x) => x.m.startsWith("sa."))));
    const n0 = await p.evaluate(() => window.__voices.length);
    await dragTrack(0.15, 0.7, 1200);
    const sa = await p.evaluate(() => window.__log.filter((x) => x.m.startsWith("sa.")).map((x) => x.a));
    t.ok(`${tag}: …only for the sound clip (v1), never v2`, sa.length > 0 && sa.every((a) => a === "v1"), sa);
    const n1 = await p.evaluate(() => window.__voices.length);
    t.ok(`${tag}: …the drag played slices (Web Audio)`, n1 > n0, [n0, n1]);
    await p.waitForTimeout(150);
    t.ok(`${tag}: …drag over: every slice stopped or over`, await p.evaluate(() => window.__voices.every((v) => v.stopped || v.ended)));
    // the sound clip → v2 (its chip's 🔈), a silent file
    if (await p.$(".cmp-lpan[hidden]")) await tap(".cmp-lpb");
    await tap('.cmp-chip[data-id="v2"] [data-a=snd]');
    await p.waitForTimeout(100);
    t.ok(`${tag}: v2's 🔈: the sound button names v2`, (await p.$eval(".cmp-sndb", (x) => x.title)).includes("clip_v002.mp4"));
    await p.evaluate(() => { window.__log.length = 0; });
    const n2 = await p.evaluate(() => window.__voices.length);
    await dragTrack(0.1, 0.6, 900);
    await p.waitForTimeout(1500);
    await dragTrack(0.1, 0.6, 600);
    const sa2 = await p.evaluate(() => window.__log.filter((x) => x.m.startsWith("sa.")).map((x) => x.a));
    t.ok(`${tag}: …a drag asks for v2 only`, sa2.length > 0 && sa2.every((a) => a === "v2"), sa2);
    t.eq(`${tag}: …no audio track: nothing played`, await p.evaluate(() => window.__voices.length), n2);
    // mute / volume
    await tap(".cmp-sndb");
    await p.waitForTimeout(80);
    t.eq(`${tag}: ${phone ? "tap" : "click"}: muted (the shared setting, every video muted)`, [(await vsnd()).muted, await p.evaluate(() => [...document.querySelectorAll("video")].every((v) => v.muted))], [true, true]);
    await tap(".cmp-sndb");
    await p.waitForTimeout(80);
    t.eq(`${tag}: …again: unmuted, the sound clip's video plays sound`, [(await vsnd()).muted, await p.evaluate(() => [...document.querySelectorAll("video.cmp-m")].some((v) => !v.muted))], [false, true]);
    if (!phone){
      const [x, y] = await center(".cmp-sndb");
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 40, { steps: 5 });
      const pop = await p.$eval(".cmp-vpop", (e) => !e.hidden);
      await p.mouse.up();
      const v = (await vsnd()).vol;
      t.ok(`${tag}: drag down on the button: lower volume, the level pops up`, pop && v < 0.8 && v > 0.4, [pop, v]);
      t.ok(`${tag}: …onto the videos`, await p.evaluate((v) => [...document.querySelectorAll("video.cmp-m")].every((m) => Math.abs(m.volume - v) < 0.011), v));
    }
    // a host without store.video.scrubAudio
    await p.evaluate(() => localStorage.setItem("sight.vsnd", JSON.stringify({ vol: 1, muted: false, scrub: true })));
    await open(qs({ vid: clipSnd, vid2: clip }), ["v1", "v2"]);
    t.ok(`${tag}: no store.video.scrubAudio: the sound button is still there (volume / mute)`, await p.$eval(".cmp-sndb", (x) => x.getClientRects().length > 0 && x.classList.contains("scrub")));
    await dragTrack(0.1, 0.6, 500);
    t.eq(`${tag}: …a drag makes no scrub audio calls, plays nothing`, [await p.evaluate(() => window.__log.filter((x) => x.m.startsWith("sa.")).length), await p.evaluate(() => window.__voices.length)], [0, 0]);

    // ---- host marks ---------------------------------------------------------------------------------------------
    await open(qs({ vid: clipSnd, vid2: clip }), ["v1", "v2"]);
    await p.waitForFunction(() => document.querySelector(".cmp-time")?.textContent && !document.querySelector(".cmp-tl.novid"), null, { timeout: 15000 });
    t.eq(`${tag}: no host marks: no band`, await p.$eval(".cmp-hmks", (e) => e.hidden), true);
    await p.evaluate(() => window.cmp.setHostMarks([
      { id: "n1", t: 1.0, label: "Note one", lane: "v1" },
      { id: "n2", t: 1.04, label: "Note two", lane: "v1" },
      { id: "n3", t: 3.0, label: "Timeline note" },
      { id: "r1", t: 2.0, tEnd: 2.6, label: "Range", lane: "v2" },
    ]));
    await p.waitForTimeout(80);
    const geo = await p.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const track = r(document.querySelector(".cmp-track"));
      const bs = [...document.querySelectorAll(".cmp-hmk")].map((b) => ({ r: r(b), n: b.querySelector("b")?.textContent || "1", title: b.title, rng: !!b.querySelector(".rng") }));
      return { track: track.toJSON(), bs: bs.map((x) => ({ ...x, r: x.r.toJSON() })) };
    });
    t.eq(`${tag}: four marks: three targets (the two 0.04 s apart merged, with a count)`, geo.bs.map((x) => x.n).sort(), ["1", "1", "2"]);
    t.ok(`${tag}: …every target >= 44 x 44 px`, geo.bs.every((x) => x.r.width >= 44 - 0.5 && x.r.height >= 44 - 0.5), geo.bs.map((x) => [x.r.width, x.r.height]));
    t.ok(`${tag}: …above the track, not over Sight's ticks`, geo.bs.every((x) => x.r.bottom <= geo.track.top + 0.5), [geo.track.top, geo.bs.map((x) => x.r.bottom)]);
    t.ok(`${tag}: …no two targets overlap`, geo.bs.every((a, i) => geo.bs.every((c, j) => i === j || a.r.right <= c.r.left + 0.5 || c.r.right <= a.r.left + 0.5)));
    t.ok(`${tag}: …the merged one lists both`, geo.bs.some((x) => x.n === "2" && x.title.includes("Note one") && x.title.includes("Note two")), geo.bs.map((x) => x.title));
    t.ok(`${tag}: …the range mark draws its span`, geo.bs.some((x) => x.rng && x.title.includes("Range")));
    const clock = () => p.$eval(".cmp-time", (x) => x.textContent);
    await tap(".cmp-hmk:not(:has(b)):not(:has(.rng))");
    await p.waitForTimeout(120);
    t.ok(`${tag}: ${phone ? "tap" : "click"} a timeline mark: seeks to it (0:03:00)`, (await clock()).includes("0:03:00"), await clock());
    t.eq(`${tag}: …host.onHostMark gets it`, (await log("onHostMark")).pop(), ["n3"]);
    await tap(".cmp-hmk:has(b)");
    await p.waitForTimeout(120);
    t.ok(`${tag}: the merged target: seeks to the earliest (0:01:00)`, (await clock()).includes("0:01:00"), await clock());
    t.eq(`${tag}: …host.onHostMark gets both, earliest first`, (await log("onHostMark")).pop(), ["n1", "n2"]);
    t.eq(`${tag}: …and nothing scrubbed / played (paused)`, await p.evaluate(() => [...document.querySelectorAll("video.cmp-m")].every((v) => v.paused)), true);
    // hide v2: its lane mark goes with it
    if (await p.$(".cmp-lpan[hidden]")) await tap(".cmp-lpb");
    await tap('.cmp-chip[data-id="v2"] .cmp-nm');
    await p.waitForTimeout(120);
    t.eq(`${tag}: v2 hidden: its range mark is gone, the others stay`, await p.$$eval(".cmp-hmk", (x) => [x.length, x.some((b) => b.querySelector(".rng"))]), [2, false]);
    // a range does not swallow the marks inside it; a colour that is not a plain CSS colour is ignored
    await p.evaluate(() => window.cmp.setHostMarks([
      { id: "big", t: 0.2, tEnd: 3.8, label: "Long range" },
      { id: "in", t: 2.0, label: "Inside", color: "red;position:fixed;inset:0" },
    ]));
    await p.waitForTimeout(60);
    t.eq(`${tag}: a point inside a range is a target of its own`, await p.$$eval(".cmp-hmk", (x) => x.map((b) => b.querySelector("b") ? "n" : "1")), ["1", "1"]);
    t.eq(`${tag}: …a colour with extra CSS is dropped`, await p.$$eval(".cmp-hmk .pin", (x) => x.map((i) => getComputedStyle(i).position)), ["absolute", "absolute"]);
    await tap('.cmp-hmk[aria-label*="Inside"]');
    await p.waitForTimeout(100);
    t.eq(`${tag}: …tapping it gives that mark, not the range`, (await log("onHostMark")).pop(), ["in"]);
    await p.evaluate(() => window.cmp.setHostMarks([]));
    t.eq(`${tag}: setHostMarks([]): the band goes`, await p.$eval(".cmp-hmks", (e) => e.hidden), true);
    // set before open: drawn at open
    await p.goto(cfg.base + "/vendor/sight/__host.html?" + qs({ vid: clipSnd, vid2: clip }));
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
    await p.evaluate(() => { window.cmp.setHostMarks([{ id: "early", t: 0.5, label: "Before open" }]); return window.__open(["v1", "v2"]); });
    await p.waitForFunction(() => document.querySelectorAll(".cmp-hmk").length === 1, null, { timeout: 15000 }).catch(() => null);
    t.ok(`${tag}: marks set before open are drawn when the timeline is up`, await p.evaluate(() => document.querySelector(".cmp-hmk")?.title.includes("Before open")));
    await ctx.close();
  }
});
