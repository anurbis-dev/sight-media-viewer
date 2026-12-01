// Coreline R5 (docs/PLAN-coreline.md, "version compare"): compare.js hosted by a page that is not Sight.
// tests/r5_compare_host.html is served at /vendor/sight/__host.html with app/static/ under /vendor/sight/ (Coreline's
// vendored copy) and /static/ blocked. Desktop (1400 x 900) and a phone (390 x 844, touch):
//   - imports: the page loads compare.js and everything it imports from /vendor/sight/, no request to /static/;
//   - host.container: the compare fills #frame (under the host's own top bar, which stays visible), follows the frame
//     when it is resized, the "+ Add" menu opens inside it above its button; a layout button works by click / tap;
//     without a container (?nocont=1) it is Sight's fixed overlay over the whole window;
//   - labels: with ?t=mark the bar, the buttons' tooltips / aria labels, the chips, "+ Add", the hint, the toasts and
//     every helpGroups() group / row come from host.t; without it the English of labels.js (Sight's).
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
    const open = async (qs) => {
      await p.goto(cfg.base + "/vendor/sight/__host.html?" + qs);
      await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
      t.ok(`${tag} ${qs}: opens`, await p.evaluate(() => window.__open()));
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
      document.querySelector('.cmp-seg[data-g=layout] [data-v=grid]').title, document.querySelector(".cmp-addb")?.textContent,
      window.cmp.helpGroups().map((g) => g.group).join(","),
    ]), ["Compare", "Hit ? for detailed controls description and full hotkeys mapping list", "Tile (2)", "+ Add", "Layout,Layers,View,General"]);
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
    await tap('.cmp-seg[data-g=layout] [data-v=grid]');
    t.ok(`${tag}: a layout button by ${touch ? "tap" : "click"}`, await p.evaluate(() => document.querySelector(".cmp-stage").classList.contains("lay-grid")));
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
      el.querySelectorAll(".cmp-bar > b, .cmp-seg button, .cmp-bar [data-a=swipe], .cmp-bar [data-a=thru], .cmp-bar [data-a=dir], .cmp-hint, .cmp-addb").forEach((x) => out.push(["text", x.textContent]));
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
    await ctx.close();
  }
});
