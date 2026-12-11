// Coreline R5 (docs/PLAN-coreline.md, "version compare"): compare.js hosted by a page that is not Sight.
// tests/r5_compare_host.html is served at /vendor/sight/__host.html with app/static/ under /vendor/sight/ (Coreline's
// vendored copy) and /static/ blocked. Desktop (1400 x 900) and a phone (390 x 844, touch):
//   - imports: the page loads compare.js and everything it imports from /vendor/sight/, no request to /static/;
//   - host.container: the compare fills #frame (under the host's own top bar, which stays visible), follows the frame
//     when it is resized, the "+ Add" menu opens inside it above its button; a layout button works by click / tap;
//     without a container (?nocont=1) it is Sight's fixed overlay over the whole window;
//   - labels: with ?t=mark the bar, the buttons' tooltips / aria labels, the chips, "+ Add", the hint, the toasts and
//     every helpGroups() group / row come from host.t; without it the English of labels.js (Sight's);
//   - hooks: ✎ / ? / guides in the bar (and their "?" rows) only with onAnnotButton / showHelp / guides !== false, the
//     no "Hit ?" hint line (0.175); the timeline track keeps a usable width on the phone (its own row); a store
//     with no video / convertForPlayback plays and scrubs a video layer without errors; a full one gets the RAM calls;
//   - Cycle: X or the bar's round-arrows button (tap) turns the layer order round (the first goes to the end), nothing
//     hidden; Shift+X / Shift+click / right-click the other way; hidden layers keep their places; in every layout; listed in "?". Settings go through host.getSetting / putSetting.
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");

const STATIC = path.join(__dirname, "..", "app", "static");
const HOST_HTML = fs.readFileSync(path.join(__dirname, "r5_compare_host.html"), "utf8");
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json" };

L.run(async (cfg, t) => {
  const b = await t.browser();
  for (const touch of [false, true]){
    const tag = touch ? "phone" : "desktop";
    const ctx = await b.newContext(touch ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: { width: 1400, height: 900 } });
    const blocked = [];
    await ctx.route(cfg.base + "/static/**", (r) => { blocked.push(r.request().url()); r.abort(); });
    await ctx.route(cfg.base + "/vendor/sight/**", (r) => {
      const rel = decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/vendor\/sight\//, ""));
      if (rel === "__host.html") return r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML });
      const file = path.join(STATIC, rel);
      if (!file.startsWith(STATIC) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: "" });
      r.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    const p = await ctx.newPage();
    t.watch(p, tag);
    const tap = (sel) => (touch ? p.tap(sel) : p.click(sel));
    // The bar's layout / swipe drop-downs: open, then the row.
    const pickDd = async (name, v) => { await tap(`.cmp-dd[data-dd="${name}"] > .cmp-ddb`); await tap(`.cmp-dd[data-dd="${name}"] .cmp-ddpop [data-v="${v}"]`); await p.waitForTimeout(80); };
    const open = async (qs, ids) => {
      await p.goto(cfg.base + "/vendor/sight/__host.html?" + qs);
      await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
      t.ok(`${tag} ${qs}: opens`, await p.evaluate((ids) => window.__open(ids), ids || null));
      await p.waitForSelector(".cmp.on .cmp-chip", { state: "attached" });
      // (the chips are in the layers panel, closed until its button left of the timeline opens it; a pref after that)
      if (await p.$(".cmp-lpan[hidden]")) await tap(".cmp-lpb");
      await p.waitForSelector(".cmp.on .cmp-chip");
      await p.waitForTimeout(150);
    };
    const rect = (sel) => p.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map(Math.round) : null; }, sel);

    // ---- host.container, Sight's English -----------------------------------------------------------------------
    await open("");
    t.eq(`${tag}: no request to /static/ (relative imports)`, blocked, []);
    t.ok(`${tag}: the compare is inside the host's container`, await p.evaluate(() => !!document.querySelector("#frame > .cmp.cmp-in")));
    t.eq(`${tag}: …and fills it`, await rect(".cmp"), await rect("#frame"));
    t.ok(`${tag}: …the host's top bar stays visible`, await p.evaluate(() => document.elementFromPoint(20, 20)?.id === "top"));
    t.eq(`${tag}: …Sight's English when the host has no t`, await p.evaluate(() => [
      document.querySelector(".cmp-bar > b").textContent, document.querySelector(".cmp-hint").textContent,
      document.querySelector('.cmp-dd[data-dd=layout] [data-v=grid] .nm').textContent, document.querySelector(".cmp-addb")?.textContent,
      window.cmp.helpGroups().map((g) => g.group).join(","),
    ]), ["Compare", "", "Tile", "+ Add", "Layout,Layers,View,General"]);
    // a picture fitted in the stage: the media box stays inside the frame
    const fitIn = async () => p.evaluate(() => {
      const f = document.querySelector("#frame").getBoundingClientRect(), m = document.querySelector(".cmp-m").getBoundingClientRect();
      return m.width > 10 && m.left >= f.left - 1 && m.right <= f.right + 1;
    });
    t.ok(`${tag}: the picture fits the frame`, await fitIn());
    const w0 = await p.evaluate(() => document.querySelector(".cmp-stage").clientWidth);
    await p.evaluate(() => { document.querySelector("#frame").style.right = "120px"; });
    await p.waitForTimeout(250);
    t.eq(`${tag}: a resized frame: the compare follows it`, await rect(".cmp"), await rect("#frame"));
    t.ok(`${tag}: …the stage shrank and the picture re-fits`, (await p.evaluate(() => document.querySelector(".cmp-stage").clientWidth)) < w0 && await fitIn());
    await pickDd("layout", "grid");
    t.ok(`${tag}: a layout from the menu by ${touch ? "tap" : "click"}`, await p.evaluate(() => document.querySelector(".cmp-stage").classList.contains("lay-grid")));
    await tap(".cmp-addb");
    await p.waitForTimeout(100);
    t.ok(`${tag}: the + Add menu opens inside the frame, above its button`, await p.evaluate(() => {
      const m = document.querySelector(".cmp-menu"), bt = document.querySelector(".cmp-addb").getBoundingClientRect(), f = document.querySelector("#frame").getBoundingClientRect();
      if (m.hidden) return false;
      const r = m.getBoundingClientRect();
      return r.bottom <= bt.top + 1 && r.top >= f.top - 1 && Math.abs(r.left - bt.left) < 2;
    }));
    await tap(".cmp-menu button");
    await p.waitForTimeout(100);
    t.eq(`${tag}: …its entry adds the layer`, await p.$$eval(".cmp-chip", (x) => x.map((c) => c.dataset.id)), ["a1", "a2", "a3"]);

    await open("nocont=1");
    t.ok(`${tag}: no container: the fixed overlay on body over the whole window`, await p.evaluate(() => {
      const el = document.querySelector("body > .cmp");
      return !!el && !el.classList.contains("cmp-in") && getComputedStyle(el).position === "fixed" && el.getBoundingClientRect().top === 0;
    }));
    t.eq(`${tag}: …its menu and toast stay fixed on the window (Sight, also beside the library)`, await p.evaluate(() =>
      [".cmp-menu", ".cmp > .cmp-toast"].map((x) => getComputedStyle(document.querySelector(x)).position)), ["fixed", "fixed"]);

    // ---- labels through host.t --------------------------------------------------------------------------------
    await open("t=mark");
    const texts = await p.evaluate(() => {
      const el = document.querySelector(".cmp"), out = [];
      el.querySelectorAll(".cmp-bar [title], .cmp-tl [title], .cmp-layers [title]").forEach((x) => out.push(["title", x.title]));
      el.querySelectorAll("[aria-label]").forEach((x) => out.push(["aria", x.getAttribute("aria-label")]));
      el.querySelectorAll(".cmp-bar > b, .cmp-ddpop .nm, .cmp-addb").forEach((x) => out.push(["text", x.textContent]));
      return out;
    });
    t.eq(`${tag}: t=mark: every title / aria label / bar text from host.t`, texts.filter(([, s]) => !/^«compare\.[\w.]+»$/.test(s)), []);
    t.ok(`${tag}: …(many of them)`, texts.length > 30, texts.length, "> 30");
    t.ok(`${tag}: …a chip's title asked with its file name`, await p.evaluate(() => (window.__t || []).some(([k, v]) => k === "compare.chip.title" && v?.name === "shot_v001.png")));
    const groups = await p.evaluate(() => window.cmp.helpGroups());
    const bad = [];
    for (const g of groups){
      if (!/^«compare\.help\.group\.\w+»$/.test(g.group)) bad.push(g.group);
      for (const [keys, what] of g.rows){
        if (!/^«compare\.[\w.]+»$/.test(what)) bad.push(what);
        for (const k of keys) if (/[a-z]{3}/.test(k) && !/^((Shift|Ctrl|Alt)\+\S+|Space|Home|End|Esc)$/.test(k) && !/^«compare\.[\w.]+»$/.test(k)) bad.push(k); // a word, not a key name
      }
    }
    t.eq(`${tag}: …every "?" group, row and key word`, bad, []);
    await p.keyboard.press("Digit2");
    await p.keyboard.press("KeyD");
    await p.waitForTimeout(80);
    t.eq(`${tag}: …a toast (D in Tile)`, await p.$eval(".cmp > .cmp-toast", (x) => x.textContent), "«compare.msg.blendStack»");
    t.ok(`${tag}: …the toast sits inside the frame`, await p.evaluate(() => {
      const r = document.querySelector(".cmp > .cmp-toast").getBoundingClientRect(), f = document.querySelector("#frame").getBoundingClientRect();
      return r.bottom <= f.bottom && r.top >= f.top;
    }));

    // ---- buttons without their host hook (bare=1), optional store calls ----------------------------------------
    const shown = (sel) => p.evaluate((s) => { const x = document.querySelector(s); return !!x && x.getClientRects().length > 0; }, sel);
    const helpKeys = () => p.evaluate(() => window.cmp.helpGroups().flatMap((g) => g.rows.map((r) => r[0][0])));
    await open("");
    t.eq(`${tag}: full host: ✎, ? and guides in the bar`, [await shown(".cmp-annb"), await shown(".cmp-helpb"), await shown(".cmp-bar .gd-anchor")], [true, true, true]);
    await tap(".cmp-annb"); await tap(".cmp-helpb");
    t.eq(`${tag}: …they call the host`, await p.evaluate(() => window.__log.filter((x) => /onAnnotButton|showHelp/.test(x.m)).map((x) => x.m)), ["onAnnotButton", "showHelp"]);
    const full = await helpKeys();
    t.ok(`${tag}: …the "?" list has A, C, Shift+H and Guides`, ["A", "C", "Shift+H", "Guides"].every((k) => full.includes(k)), full);
    const vid = cfg.base + "/api/file/" + cfg.ids["r5_clip.mp4"];
    await open("bare=1&vid=" + encodeURIComponent(vid), ["v1", "a1"]);
    t.eq(`${tag}: bare host: no ✎, no ?, no guides, no ◧ (no toggleLib)`, [await shown(".cmp-annb"), await shown(".cmp-helpb"), await shown(".cmp-bar .gd-anchor"), await shown(".cmp-libb")], [false, false, false, false]);
    const bareKeys = await helpKeys();
    t.ok(`${tag}: …nor their "?" rows`, !["A", "C", "Shift+H", "Guides", "?"].some((k) => bareKeys.includes(k)), bareKeys);
    t.ok(`${tag}: …a video layer plays from a store with no video / convertForPlayback`, !!await p.waitForFunction(() => {
      const v = document.querySelector("video.cmp-m"); return v && v.readyState >= 2;
    }, null, { timeout: 15000 }).catch(() => null));
    t.ok(`${tag}: the timeline track has a usable width (its own row when narrow)`, await p.evaluate(() => {
      const tr = document.querySelector(".cmp-track").getBoundingClientRect(), tl = document.querySelector(".cmp-tl").getBoundingClientRect();
      return tr.width >= Math.min(240, tl.width * 0.9);
    }), await rect(".cmp-track"));
    const clock = () => p.$eval(".cmp-time", (x) => x.textContent);
    await p.keyboard.press("Space"); await p.waitForTimeout(600); await p.keyboard.press("Space");
    await p.waitForTimeout(200);
    const t1 = await clock();
    const box = await p.$eval(".cmp-stage", (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 4, r.top + r.height / 2, r.width]; }); // (not on the swipe split at ½)
    if (touch){ await p.tap(".cmp-stage", { position: { x: box[2] / 4, y: 40 } }); await p.waitForTimeout(400); await p.tap(".cmp-stage", { position: { x: box[2] / 4, y: 40 } }); }
    else { await p.mouse.move(box[0], box[1]); await p.mouse.down(); await p.mouse.move(box[0] + box[2] / 5, box[1], { steps: 6 }); await p.mouse.up(); }
    await p.waitForTimeout(300);
    t.ok(`${tag}: …played: the clock moved`, /[1-9]/.test(t1.replace(/^0:00:00/, "")), t1);
    const t2 = await clock();
    t.ok(`${tag}: …then ${touch ? "played / paused by tap" : "a drag on the picture scrubbed (no scrub copies)"}: the clock moved again`, t2 !== t1, [t1, t2]);
    await open("vid=" + encodeURIComponent(vid), ["v1", "a1"]);
    await p.waitForTimeout(800);
    t.ok(`${tag}: a full store: its RAM window calls are made`, await p.evaluate(() => window.__log.some((x) => x.m === "focus") && window.__log.some((x) => x.m === "cache")));

    // ---- Cycle (X) ----------------------------------------------------------------------------------------------
    await open("");
    const chips = () => p.$$eval(".cmp-chip", (x) => x.map((c) => c.dataset.id + (c.classList.contains("off") ? "-" : "+") + (c.classList.contains("sel") ? "*" : "")));
    const flipOn = () => p.$eval("[data-a=flip]", (b) => b.getClientRects().length > 0 && !b.disabled);
    const flip = async (back) => {
      if (touch) await p.tap("[data-a=flip]");
      else await p.keyboard.press(back ? "Shift+KeyX" : "KeyX");
      await p.waitForTimeout(80);
    };
    t.eq(`${tag}: the cycle button is an icon, usable with Swipe on`, [await flipOn(), await p.$eval("[data-a=flip]", (b) => !!b.querySelector("svg") && !b.textContent.trim())], [true, true]);
    const sel0 = await chips();
    await flip();
    t.eq(`${tag}: ${touch ? "tapped" : "X"}: the order turns, both stay visible, the selection stays`, await chips(), [sel0[1], sel0[0]]);
    await flip(true);
    t.eq(`${tag}: …${touch ? "tapped again" : "Shift+X"}: back`, await chips(), sel0);
    await pickDd("layout", "grid");
    t.eq(`${tag}: Tile: the cycle button works too`, await flipOn(), true);
    t.ok(`${tag}: X is in the "?" list`, (await helpKeys()).includes("X"));
    // the stored look read through host.getSetting: Stack with Swipe off, three layers cycle
    await open("pref=" + encodeURIComponent(JSON.stringify({ layout: "stack", swipe: false })), ["a1", "a2", "a3"]);
    t.eq(`${tag}: host.getSetting's look: Swipe off`, await p.$eval("[data-a=swipe]", (x) => x.classList.contains("on")), false);
    const ids = async () => (await chips()).map((c) => c.slice(0, 2));
    const vis = async () => (await chips()).every((c) => c.includes("+"));
    await flip();
    t.eq(`${tag}: three layers: B, C, A — all visible`, [await ids(), await vis()], [["a2", "a3", "a1"], true]);
    t.ok(`${tag}: …B is on top of the stack (the last child of .cmp-stack is the first chip)`, await p.evaluate(() => [...document.querySelectorAll(".cmp-stack > .cmp-ly")].pop()?.dataset.id === "a2"));
    if (!touch){
      await p.click("[data-a=flip]"); await p.waitForTimeout(80);
      t.eq(`${tag}: …the button: C, A, B`, await ids(), ["a3", "a1", "a2"]);
      await p.click("[data-a=flip]", { modifiers: ["Shift"] }); await p.waitForTimeout(80);
      t.eq(`${tag}: …Shift+click: back to B, C, A`, await ids(), ["a2", "a3", "a1"]);
      await p.click("[data-a=flip]", { button: "right" }); await p.waitForTimeout(80);
      t.eq(`${tag}: …right-click: back to A, B, C`, await ids(), ["a1", "a2", "a3"]);
      // a hidden layer keeps its place; only the visible ones turn
      await p.click('.cmp-chip[data-id="a2"]'); await p.waitForTimeout(80);
      await flip();
      t.eq(`${tag}: B hidden: X swaps A and C round it`, await chips().then((c) => c.map((x) => x.slice(0, 3))), ["a3+", "a2-", "a1+"]);
    }
    t.eq(`${tag}: the look is kept through host.putSetting (Swipe off), not localStorage`, await p.evaluate(() => localStorage.getItem("sight.compare")), null);
    await ctx.close();
  }
});
