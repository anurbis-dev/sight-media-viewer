// R0e (docs/PLAN-coreline.md): the labels hook. Every user-facing string of annotate.js and app/static/viewers/ goes
// through host.t(key, vars) with Sight's English as the default (app/static/labels.js). Sight passes nothing: the
// R0-0 text snapshot (tests/r0_ui_snapshot.json, test_r0_views.R0Look) proves its strings did not change. Here:
//   - labels.js on its own: a default by key, {vars} filled, the plural form by vars.count (one / other), an unknown
//     key comes back as it is and the host is not asked for it, a host answer wins, a non-string answer (or a
//     throwing hook) falls back to English, th() escapes the text and the host's answer but keeps markup vars;
//   - a host page that is not Sight (tests/r0a_host.html?t=mark: host.t answers «key»): the drawing bar, the
//     properties bar, the notes panel, the export menu, the frame stamp popover and the ? list show no English
//     word left (every text, title, aria-label and placeholder is «key», a number, a glyph or the host's own data);
//     plural keys get vars.count; a toast goes through it too; host.t returning undefined again gives English.
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");

const HOST_HTML = fs.readFileSync(path.join(__dirname, "r0a_host.html"), "utf8");

L.run(async (cfg, t) => {
  const b = await t.browser();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(cfg.base + "/__r0a/host.html*", (r) => r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML }));
  const p = await ctx.newPage();
  t.watch(p, "labels");

  // ---- labels.js on its own ------------------------------------------------------------------------------------
  await p.goto(cfg.base + "/__r0a/host.html");
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  const unit = await p.evaluate(async () => {
    const m = await import("/static/labels.js");
    const asked = [];
    const host = m.makeLabels((k, v) => { asked.push(k); return k === "msg.copied" ? "Kopiert" : k === "bar.undo" ? 7 : k === "props.auto" ? (() => { throw new Error("x"); })() : k === "msg.noUndo" ? "<i>&" : undefined; });
    const plain = m.makeLabels(null);
    return {
      n: Object.keys(m.LABELS).length,
      frozen: Object.isFrozen(m.LABELS),
      def: plain.t("msg.noUndo"),
      fill: plain.t("ver.of", { n: 2, total: 5 }),
      one: plain.t("queue.unsaved", { count: 1 }), other: plain.t("queue.unsaved", { count: 3 }), zero: plain.t("queue.unsaved", { count: 0 }),
      unknown: plain.t("no.such.key"), hasPlural: plain.has("queue.unsaved"), hasNot: plain.has("no.such.key"),
      hostWins: host.t("msg.copied"), nonString: host.t("bar.undo"), throws: host.t("props.auto"),
      unknownHost: host.t("no.such.key"), asked,
      thEsc: host.th("msg.noUndo"), thVars: plain.th("ver.carried", { count: 2, name: "<b>a&amp;b</b>" }),
      thDefaultQuote: plain.th("prev.show"),
      leftover: Object.entries(m.LABELS).filter(([, v]) => typeof v !== "string" || !v.length).map(([k]) => k),
      braces: Object.entries(m.LABELS).filter(([, v]) => /[{}]/.test(v.replace(/\{\w+\}/g, ""))).map(([k]) => k),
      plurals: Object.keys(m.LABELS).filter((k) => /_one$/.test(k) && !(k.replace(/_one$/, "_other") in m.LABELS)),
    };
  });
  t.ok("labels: a table of keys, frozen", unit.n > 400 && unit.frozen, unit.n);
  t.eq("labels: a default by key", unit.def, "Nothing to undo");
  t.eq("labels: vars filled", unit.fill, "Version 2 of 5");
  t.eq("labels: plural one / other / zero", [unit.one, unit.other, unit.zero], ["⚠ 1 unsaved annotation change — retrying", "⚠ 3 unsaved annotation changes — retrying", "⚠ 0 unsaved annotation changes — retrying"]);
  t.eq("labels: an unknown key comes back as is", unit.unknown, "no.such.key");
  t.ok("labels: has() knows a plural's base key", unit.hasPlural && !unit.hasNot);
  t.eq("labels: the host's answer wins", unit.hostWins, "Kopiert");
  t.eq("labels: a non-string answer, a throwing hook: English", [unit.nonString, unit.throws], ["Undo (Ctrl+Z)", "Auto"]);
  t.ok("labels: the host is never asked for an unknown key", unit.unknownHost === "no.such.key" && !unit.asked.includes("no.such.key"), unit.asked);
  t.eq("labels: th escapes the host's text", unit.thEsc, "&lt;i&gt;&amp;");
  t.eq("labels: th keeps markup vars, escapes the template", unit.thVars, "Copied 2 open notes from <b>a&amp;b</b>");
  t.eq("labels: th of a default with a quote", unit.thDefaultQuote, "Show this note&#39;s drawings");
  t.eq("labels: every value a non-empty string", unit.leftover, []);
  t.eq("labels: every {var} closed", unit.braces, []);
  t.eq("labels: every _one has its _other", unit.plurals, []);

  // ---- a host with its own t: no English left ------------------------------------------------------------------
  await p.goto(cfg.base + "/__r0a/host.html?t=mark");
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  await p.evaluate(() => window.A.toggle(true));
  await p.waitForSelector("#light .an-top:not([hidden])");
  await p.waitForSelector("#light .an-panel:not([hidden])");
  // Words a person reads, left after the «key» answers, the numbers, glyphs and colour swatches (#rrggbb): only the
  // host's own data may stay (its file and user names; a note's author, date and text).
  const OWN = ["fake.png", "Fake Host User"];
  const english = (root) => p.evaluate(({ sel, own }) => {
    const out = [];
    const strip = (s) => { let x = String(s || "").replace(/«[^»]*»/g, " ").replace(/#[0-9a-f]{6}\b/gi, " "); for (const o of own) x = x.split(o).join(" "); return x; };
    const word = (s) => /[A-Za-z]{2,}/.test(strip(s));
    for (const r of document.querySelectorAll(sel)){
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      for (let n = w.currentNode; n; n = w.nextNode()){
        if (n.nodeType === 3){
          const el = n.parentElement;
          if (el.closest("style, script, kbd, svg, .an-nwho, .an-nt") || el.closest("[hidden]")) continue;   // (author · date, the note: data)
          if (word(n.nodeValue)) out.push(n.nodeValue.trim());
        } else {
          if (n.closest("[hidden]") && n.tagName !== "OPTION") continue;
          for (const a of ["title", "aria-label", "placeholder"]) if (n.hasAttribute(a) && word(n.getAttribute(a))) out.push(a + "=" + n.getAttribute(a));
        }
      }
    }
    return out;
  }, { sel: root, own: OWN });
  t.eq("host t: the drawing bar has no English", await english("#light .an-bar"), []);
  // every tool's properties
  for (const tool of await p.$$eval("#light [data-tool]", (bs) => bs.map((x) => x.dataset.tool))){
    await p.click(`#light [data-tool="${tool}"]`);
    t.eq(`host t: the ${tool} properties have no English`, await english("#light .an-props"), []);
  }
  await p.click('#light [data-tool="select"]');
  t.eq("host t: the notes panel has no English", await english("#light .an-panel"), []);
  // the export menu (open), the frame stamp popover (a picture: still built)
  await p.click("#light [data-act=export]");
  await p.waitForSelector("#light .an-menu:not(.an-trk):not([hidden])");
  t.eq("host t: the export menu has no English", await english("#light .an-menu:not(.an-trk)"), []);
  await p.click("#light [data-act=export]");
  t.ok("host t: the frame stamp popover is built", (await p.$$eval("#light .an-stampop *", (es) => es.length)) > 10);
  t.eq("host t: the frame stamp popover has no English", await english("#light .an-stampop"), []);
  // a drawing and a note: the card, its buttons, the composer's line
  const box = await p.$eval("#pic", (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top }; });
  await p.click('#light [data-tool="pencil"]');
  await p.mouse.move(box.x + 100, box.y + 100); await p.mouse.down(); await p.mouse.move(box.x + 200, box.y + 160, { steps: 6 }); await p.mouse.up();
  await p.mouse.move(box.x + 120, box.y + 200); await p.mouse.down(); await p.mouse.move(box.x + 220, box.y + 260, { steps: 6 }); await p.mouse.up();
  t.eq("host t: the composer's line (2 drawings) has no English", await english("#light .an-compose"), []);
  const asked = await p.evaluate(() => window.__t.filter(([k]) => k === "compose.drawings").map(([, v]) => v));
  t.ok("host t: a plural key gets vars.count", asked.some((v) => v && v.count === 2), asked);
  await p.fill("#light .an-input:not(.an-cin)", "A note by the host");
  await p.click("#light [data-act=add]");
  await p.waitForSelector("#light .an-note");
  t.eq("host t: a note card has no English", await english("#light .an-list"), []);
  // a toast: through host.t as well
  await p.click('#light [data-tool="select"]');
  await p.evaluate(() => { document.activeElement?.blur?.(); });
  await p.keyboard.press("Control+KeyZ"); await p.keyboard.press("Control+KeyZ"); await p.keyboard.press("Control+KeyZ");
  await p.keyboard.press("Control+KeyZ"); await p.keyboard.press("Control+KeyZ");
  const toast = await p.$eval("#light .an-toast", (e) => e.innerHTML).catch(() => null);
  t.ok("host t: a toast is the host's text", /«msg\.\w+»/.test(toast || ""), toast);
  // the ? list
  await p.keyboard.press("Shift+Slash");
  await p.waitForSelector("#light .kh");
  t.eq("host t: the ? list has no English", await english("#light .kh"), []);
  const kbd = await p.$$eval("#light .kh kbd", (ks) => ks.map((k) => k.textContent));
  t.ok("host t: the ? list still shows the keys", kbd.includes("V") && kbd.includes("Ctrl+Z"), kbd.slice(0, 12));
  t.ok("host t: the ? list's headings are the host's", await p.$$eval("#light .kh h4", (hs) => hs.length > 3 && hs.every((h) => /^«help\.group\.\w+»$/.test(h.textContent))));
  await p.keyboard.press("Escape");
  // the host stops answering: English again on the next paint (host.t is read at call time)
  await p.evaluate(() => { window.__tOff = true; });
  await p.click('#light [data-tool="brush"]');
  const tip = await p.$eval('#light [data-act="undo"]', (e) => e.title);
  const props = await p.$eval("#light .an-props", (e) => e.textContent);
  t.ok("host t answers nothing: the properties bar is English again", /Opacity/.test(props), props.slice(0, 80));
  t.eq("…the bar was built with the host's text (built once)", tip, "«bar.undo»");
  await ctx.close();
});
