// Coreline host hook focusNote(id) (docs/ARCHITECTURE.md "Annotator store" → host hooks): "Open in review" on a
// Coreline note opens the review on that note. On tests/r0a_host.html (a fake host, 30 seeded notes, the last with a
// reply that carries a drawing), desktop (wide) and a touch screen in a 390 px frame (narrow layout):
//   - the panel closed: focusNote(note) opens it, picks the note (.an-note.on) and scrolls its card into the list's view;
//     the last note too; asked twice it stays picked (goNote alone would toggle it off);
//   - a reply's id picks its note, scrolls the reply into view and shows the reply's drawings again (eye was off);
//   - an unknown id resolves false and changes nothing;
//   - rows still loading (?slow=1): the promise waits, then resolves true and the note is picked; an unknown id waits
//     and resolves false; a second call replaces the first (the first resolves false);
//   - before setAsset (?hold=1): waits for the file, then focuses; with the file's id too (focusNote(id, assetId));
//   - a status filter that hides the note is put back on All; another file set / unmount while waiting: false;
//     with the open file's id it runs at once, with another file's id it waits; not mounted: false at once.
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");

const HOST_HTML = fs.readFileSync(path.join(__dirname, "r0a_host.html"), "utf8");

L.run(async (cfg, t) => {
  const b = await t.browser();
  for (const touch of [false, true]){
    const tag = touch ? "touch" : "desktop";
    const ctx = await b.newContext(touch ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1400, height: 900 } });
    await ctx.route(cfg.base + "/__r0a/host.html*", (r) => r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML }));
    const p = await ctx.newPage();
    t.watch(p, tag);
    const tap = (sel) => (touch ? p.tap(sel) : p.click(sel));
    const base = "seed=30" + (touch ? "&frame=390" : "");
    const open = async (qs) => {
      await p.goto(cfg.base + "/__r0a/host.html?" + base + (qs ? "&" + qs : ""));
      await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
    };
    const loaded = () => p.waitForFunction(() => document.querySelectorAll("#light .an-list .an-note").length === 30, null, { timeout: 10000 });
    // what shows: the panel, the picked note, whether the card (or the reply) sits inside the list's visible box
    const state = (rid) => p.evaluate(async (rid) => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const panel = document.querySelector("#light .an-panel"), list = panel.querySelector(".an-list");
      const on = [...list.querySelectorAll(".an-note.on")].map((x) => x.dataset.id);
      const el = rid ? list.querySelector(`[data-rid="${rid}"]`) : list.querySelector(".an-note.on");
      const lr = list.getBoundingClientRect(), r = el?.getBoundingClientRect();
      return { panel: !panel.hidden && panel.getClientRects().length > 0, on, inView: !!r && r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1 };
    }, rid || null);
    const focus = (id) => p.evaluate((id) => window.A.focusNote(id), id);

    await open("");
    await loaded();
    t.eq(`${tag}: narrow layout ${touch ? "on" : "off"}`, await p.evaluate(() => document.getElementById("light").classList.contains("an-narrow")), touch);
    await tap("#light .an-panel [data-act=close]");
    t.ok(`${tag}: the panel closed`, !(await state()).panel);
    t.eq(`${tag}: focusNote(note-3) resolves true`, await focus("note-3"), true);
    t.eq(`${tag}: …the panel opens, note-3 picked and in view`, await state(), { panel: true, on: ["note-3"], inView: true });
    t.eq(`${tag}: focusNote(note-30)`, await focus("note-30"), true);
    t.eq(`${tag}: …the last note picked and scrolled into view`, await state(), { panel: true, on: ["note-30"], inView: true });
    t.eq(`${tag}: asked again it stays picked`, [await focus("note-30"), (await state()).on], [true, ["note-30"]]);

    // the reply: hide its drawings first (its eye), then focus it from another note
    await focus("note-1");
    await p.evaluate(() => document.querySelector('#light .an-list [data-rid="reply-1"]').scrollIntoView());
    await tap('#light .an-list [data-rdraw="reply-1"]');
    t.ok(`${tag}: the reply's drawings hidden`, await p.evaluate(() => document.querySelector('#light .an-list [data-rdraw="reply-1"]').classList.contains("off")));
    await focus("note-1");
    t.eq(`${tag}: focusNote(reply-1) resolves true`, await focus("reply-1"), true);
    t.eq(`${tag}: …its note picked, the reply in view`, await state("reply-1"), { panel: true, on: ["note-30"], inView: true });
    t.ok(`${tag}: …the reply's drawings shown again`, await p.evaluate(() => !document.querySelector('#light .an-list [data-rdraw="reply-1"]').classList.contains("off")));
    t.eq(`${tag}: an unknown id resolves false, the pick stays`, [await focus("nope"), (await state()).on], [false, ["note-30"]]);

    // the status filter on "Open" would hide the done note-5: focusNote puts it back on "All"
    await tap('#light .an-panel [data-filt="open"]');
    t.eq(`${tag}: filter Open: note-5 (done) not listed`, await p.evaluate(() => !!document.querySelector('#light .an-list [data-id="note-5"]')), false);
    t.eq(`${tag}: focusNote(note-5) resolves true`, await focus("note-5"), true);
    t.eq(`${tag}: …the filter back on All, note-5 picked and in view`,
      [await p.evaluate(() => document.querySelector("#light .an-filt .on")?.dataset.filt), await state()], ["all", { panel: true, on: ["note-5"], inView: true }]);
    t.eq(`${tag}: focusNote with the open file's id runs at once`, await p.evaluate(() => window.A.focusNote("note-7", "fake-asset-1")), true);
    await p.evaluate(() => { window.__fr = "pending"; window.A.focusNote("note-8", "file-b").then((v) => { window.__fr = v; }); });
    await p.waitForTimeout(150);
    t.eq(`${tag}: …with another file's id it waits`, await p.evaluate(() => window.__fr), "pending");
    await p.evaluate(() => window.A.setAsset({ id: "file-c", kind: "image", ext: ".png", name: "c.png", width: 800, height: 500 }));
    t.eq(`${tag}: …and a third file set resolves it false`, await p.evaluate(() => window.__fr), false);
    await p.evaluate(() => window.A.unmount());
    t.eq(`${tag}: not mounted: resolves false at once`, await focus("note-1"), false);

    // rows still loading
    await open("slow=1");
    await p.evaluate(() => { window.__fr = "pending"; window.A.focusNote("note-12").then((v) => { window.__fr = v; }); });
    await p.waitForTimeout(250);
    t.eq(`${tag}: rows loading: the promise waits`, await p.evaluate(() => window.__fr), "pending");
    await p.evaluate(() => window.__release());
    await loaded();
    await p.waitForFunction(() => window.__fr !== "pending", null, { timeout: 5000 }).catch(() => {});
    t.eq(`${tag}: …resolves true once they land`, await p.evaluate(() => window.__fr), true);
    t.eq(`${tag}: …note-12 picked and in view`, await state(), { panel: true, on: ["note-12"], inView: true });

    await open("slow=1");
    await p.evaluate(() => { window.__fr = "pending"; window.A.focusNote("nope").then((v) => { window.__fr = v; }); });
    await p.evaluate(() => window.__release());
    await loaded();
    await p.waitForFunction(() => window.__fr !== "pending", null, { timeout: 5000 }).catch(() => {});
    t.eq(`${tag}: rows loading, unknown id: resolves false after the load`, await p.evaluate(() => window.__fr), false);

    await open("slow=1");
    await p.evaluate(() => {
      window.__fa = window.__fb = "pending";
      window.A.focusNote("note-1").then((v) => { window.__fa = v; });
      window.A.focusNote("note-2").then((v) => { window.__fb = v; });
    });
    await p.evaluate(() => window.__release());
    await loaded();
    await p.waitForFunction(() => window.__fb !== "pending", null, { timeout: 5000 }).catch(() => {});
    t.eq(`${tag}: a second call replaces the first`, await p.evaluate(() => [window.__fa, window.__fb]), [false, true]);
    t.eq(`${tag}: …note-2 picked`, (await state()).on, ["note-2"]);

    for (const [what, run] of [["another file set", () => window.A.setAsset({ id: "file-b", kind: "image", ext: ".png", name: "b.png", width: 800, height: 500 })],
      ["unmount", () => window.A.unmount()]]){
      await open("slow=1");
      await p.evaluate(() => { window.__fr = "pending"; window.A.focusNote("note-1").then((v) => { window.__fr = v; }); });
      await p.evaluate(run);
      t.eq(`${tag}: rows loading, then ${what}: resolves false`, await p.evaluate(() => window.__fr), false);
    }

    // before setAsset, with the file's id
    await open("hold=1&slow=1");
    await p.evaluate(() => { window.__fr = "pending"; window.A.focusNote("note-9", "fake-asset-1").then((v) => { window.__fr = v; }); });
    await p.evaluate(() => window.__start());
    await p.waitForTimeout(150);
    t.eq(`${tag}: before setAsset with its id: waits through the load`, await p.evaluate(() => window.__fr), "pending");
    await p.evaluate(() => window.__release());
    await loaded();
    await p.waitForFunction(() => window.__fr !== "pending", null, { timeout: 5000 }).catch(() => {});
    t.eq(`${tag}: …then focuses note-9`, [await p.evaluate(() => window.__fr), (await state()).on], [true, ["note-9"]]);

    // before setAsset
    await open("hold=1");
    await p.evaluate(() => { window.__fr = "pending"; window.A.focusNote("reply-1").then((v) => { window.__fr = v; }); });
    await p.waitForTimeout(150);
    t.eq(`${tag}: before setAsset: waits`, await p.evaluate(() => window.__fr), "pending");
    await p.evaluate(() => window.__start());
    await loaded();
    await p.waitForFunction(() => window.__fr !== "pending", null, { timeout: 5000 }).catch(() => {});
    t.eq(`${tag}: …then focuses the reply's note`, [await p.evaluate(() => window.__fr), await state("reply-1")], [true, { panel: true, on: ["note-30"], inView: true }]);
    await ctx.close();
  }
});
