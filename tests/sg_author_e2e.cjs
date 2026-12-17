// Who writes a note (0.193.2): signed in to ShotGrid with the user's own account, a note written on a file linked to
// that site carries the user's ShotGrid name ("Bob Smith", annotate.js trkAuthor); on a file not linked, the name typed
// in (the You panel, sight.reviewer = "Ann"). Library: a_linked.png (linked here to Version 77), b_local.png.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const A = cfg.ids["a_linked.png"], B = cfg.ids["b_local.png"];
  const p = await L.newPage(t, cfg);
  await p.evaluate(() => localStorage.setItem("sight.reviewer", "Ann"));   // (after the page read its settings)
  const list = await L.api(cfg, "/api/trackers");
  const key = (list.trackers || []).find((x) => x.kind === "shotgrid")?.key;
  t.ok("ShotGrid signed in as bob", !!key && list.trackers[0].login === "bob", list);
  const linked = await p.evaluate(async (key) => {
    const Ad = globalThis.SightTrackers.adapter("shotgrid");
    const st = await (await fetch(`/api/trackers/${encodeURIComponent(key)}/status`, { headers: { "X-Sight": "1" } })).json();
    return Ad.loadLink(Ad.serverClient(st.site, key), 77);
  }, key);
  const put = await fetch(cfg.base + `/api/trackers/${encodeURIComponent(key)}/link/${encodeURIComponent(A)}`,
    { method: "PUT", headers: { "content-type": "application/json", "X-Sight": "1" }, body: JSON.stringify({ link: linked }) });
  t.ok("a_linked linked to Version 77", put.ok, put.status);
  const until = async (aid, fn, ms = 8000) => {
    const end = Date.now() + ms; let r = [];
    while (Date.now() < end){ r = await L.rows(cfg, aid); if (fn(r)) return r; await p.waitForTimeout(150); }
    return r;
  };
  const write = async (aid, text) => {
    await L.openLight(p, aid);
    if (!(await p.$eval(".light .an-panel", (e) => !e.hidden).catch(() => false))) await p.keyboard.press("KeyC");
    await p.waitForSelector(".light .an-panel:not([hidden])", { timeout: 5000 });
    if (await p.$(".light .an-panel.an-read")) await p.click("#annoBtn");   // (notes mode: the composer)
    await p.waitForSelector(".light .an-panel:not(.an-read)", { timeout: 5000 });
    await p.waitForTimeout(2500);   // (the tracker check: the link and the user's name)
    await p.click(".light .an-panel .an-input"); await p.keyboard.type(text); await p.keyboard.press("Enter");
    const r = await until(aid, (r) => r.some((x) => x.kind === "note" && x.data?.text === text));
    return r.find((x) => x.kind === "note" && x.data?.text === text)?.data?.author ?? null;
  };
  t.eq("a note on the linked file: the user's ShotGrid name", await write(A, "on the linked file"), "Bob Smith");
  await p.evaluate(() => document.querySelector("#lightClose")?.click()); await L.lightGone(p);
  t.eq("a note on a local file: the name typed in", await write(B, "on the local file"), "Ann");
});
