// The review panel against the tracker's notes (annotate.js trkCheck / trkStale / paintSyncing), fake ShotGrid.
// Library: a_mine.png (a note "Mine" here, linked to Version 77 which has a note of its own), b_empty.png (no notes,
// linked to Version 78 which has one). The fake site's answers are slowed (400 ms) so the sync cover can be seen.
//   b_empty: opening it syncs at once — the "Syncing…" cover shows, the panel is inert meanwhile, then the tracker's
//   note is in the panel and the SG button is not amber;
//   a_mine: no sync on opening (its own note stays the only one), the SG button turns amber (its title says so) and
//   Sync in its popover is marked; Sync → cover → both notes here, the button plain again; resolving a note here turns
//   it amber at once (no tracker read); a phone-size touch screen: the amber button is there and a tap opens the popover.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const A = cfg.ids["a_mine.png"], B = cfg.ids["b_empty.png"];
  const notes = async (aid) => (await L.rows(cfg, aid)).filter((r) => r.kind === "note");
  const list = await L.api(cfg, "/api/trackers");
  const key = (list.trackers || []).find((x) => x.kind === "shotgrid")?.key;
  t.ok("ShotGrid connected", !!key, list);
  const p = await L.newPage(t, cfg, { label: "desktop" });
  await p.route("**/api/sg/**", async (r) => { await new Promise((s) => setTimeout(s, 400)); await r.continue(); });
  await p.route("**/api/trackers/*/fetch**", async (r) => { await new Promise((s) => setTimeout(s, 400)); await r.continue(); });
  await p.goto(cfg.base + "/");
  await p.waitForSelector(".card[data-id]", { timeout: 20000 });
  // link both files through the adapter (as the popover's pick does)
  const linked = await p.evaluate(async ({ key, links }) => {
    const T = globalThis.SightTrackers, Ad = T.adapter("shotgrid");
    const st = await (await fetch(`/api/trackers/${encodeURIComponent(key)}/status`, { headers: { "X-Sight": "1" } })).json();
    const client = Ad.serverClient(st.site, key);
    for (const [aid, vid] of links){
      const link = await Ad.loadLink(client, vid);
      const r = await fetch(`/api/trackers/${encodeURIComponent(key)}/link/${encodeURIComponent(aid)}`, { method: "PUT", headers: { "content-type": "application/json", "X-Sight": "1" }, body: JSON.stringify({ link }) });
      if (!r.ok) return r.status;
    }
    return true;
  }, { key, links: [[A, 77], [B, 78]] });
  t.eq("both files linked", linked, true);
  const panel = async () => { if (!(await p.evaluate(() => !document.querySelector(".an-panel")?.hidden))) await p.keyboard.press("KeyC"); await p.waitForSelector(".an-panel:not([hidden])", { timeout: 5000 }); };
  const btn = () => p.evaluate(() => { const b = document.querySelector(".an-panel .an-trks [data-act=trk]"); return b ? { stale: b.classList.contains("stale"), title: b.title } : null; });

  // ---- b_empty: synced at once
  await L.openLight(p, B);
  await panel();
  const cov = await p.waitForSelector(".an-panel .an-syncov:not([hidden])", { timeout: 10000 }).then(() => true, () => false);
  t.ok("an empty linked file syncs on opening: the cover shows", cov);
  if (cov){
    const st = await p.evaluate(() => { const el = document.querySelector(".an-panel"), c = el.querySelector(".an-syncov"), r = c.getBoundingClientRect();
      return { text: c.textContent.trim(), inert: el.querySelector(".an-list").inert && el.querySelector(".an-compose")?.inert !== false, spin: !!c.querySelector(".an-spin"), h: r.height > 100, close: !el.querySelector("[data-act=close]").inert }; });
    t.eq("cover: spinner and text, the panel inert, close live", st, { text: "Syncing…", inert: true, spin: true, h: true, close: true });
  }
  await p.waitForSelector(".an-panel .an-syncov", { state: "hidden", timeout: 20000 });
  await p.waitForFunction(() => /From SG on 78/.test(document.querySelector(".an-panel .an-list")?.textContent || ""), null, { timeout: 8000 }).catch(() => {});
  t.ok("the tracker's note is in the panel", /From SG on 78/.test(await p.textContent(".an-panel .an-list")));
  t.ok("the list is live again", !(await p.evaluate(() => document.querySelector(".an-panel .an-list").inert)));
  await p.waitForTimeout(1500);   // (the check after the sync's load)
  t.eq("b: the SG button is not amber after the sync", (await btn())?.stale, false);
  await p.keyboard.press("Escape");
  await p.waitForSelector(".light.on", { state: "detached", timeout: 5000 }).catch(() => {});

  // ---- a_mine: amber, no auto sync
  await L.openLight(p, A);
  await panel();
  const amber = await p.waitForFunction(() => document.querySelector(".an-panel .an-trks [data-act=trk]")?.classList.contains("stale"), null, { timeout: 10000 }).then(() => true, () => false);
  t.ok("a file with notes of its own: the SG button turns amber", amber);
  t.ok("…its title says why", /Out of sync/.test((await btn())?.title || ""), await btn());
  t.eq("…and nothing was synced on opening", (await notes(A)).map((n) => n.data.text), ["Mine"]);
  t.ok("no cover on opening", await p.evaluate(() => document.querySelector(".an-panel .an-syncov").hidden));
  await L.shot(cfg, p, "sg_stale_amber.png");
  await p.click(".an-panel .an-trks [data-act=trk]");
  await p.waitForSelector(".an-panel .an-trk [data-trk=sync]", { timeout: 8000 });
  t.ok("Sync in the popover is marked", await p.evaluate(() => document.querySelector(".an-panel .an-trk [data-trk=sync]").classList.contains("stale")));
  await p.click(".an-panel .an-trk [data-trk=sync]");
  t.ok("manual sync: the cover shows", await p.waitForSelector(".an-panel .an-syncov:not([hidden])", { timeout: 5000 }).then(() => true, () => false));
  await L.shot(cfg, p, "sg_stale_syncing.png");
  await p.waitForSelector(".an-panel .an-syncov", { state: "hidden", timeout: 20000 });
  await p.waitForTimeout(1500);
  t.eq("after the sync: both notes here", (await notes(A)).map((n) => n.data.text).sort(), ["From SG on 77", "Mine"]);
  t.eq("…and the button is plain", (await btn())?.stale, false);
  // resolve a note here: amber at once
  await p.click(".an-panel .an-trks [data-act=trk]");   // (a second press closes the popover; Esc would close the lightbox)
  const id = (await notes(A)).find((n) => n.data.text === "Mine").id;
  await p.locator(`.an-panel .an-note[data-id="${id}"]`).click();
  await p.click(`.an-panel [data-done="${id}"]`);
  const amber2 = await p.waitForFunction(() => document.querySelector(".an-panel .an-trks [data-act=trk]")?.classList.contains("stale"), null, { timeout: 3000 }).then(() => true, () => false);
  t.ok("a note resolved here turns the button amber", amber2);
  for (let i = 0; i < 50 && (await notes(A)).find((n) => n.id === id)?.data.status !== "done"; i++) await p.waitForTimeout(150);   // (stored before the page goes)
  await p.context().close();

  // ---- touch: the button is there, amber, and a tap opens its popover
  const q = await L.newPage(t, cfg, { touch: true, mobile: false, label: "touch" });
  await L.openLight(q, A, { touch: true });
  if (!(await q.evaluate(() => !document.querySelector(".an-panel")?.hidden))) await q.tap("#notesBtn");
  await q.waitForSelector(".an-panel:not([hidden])", { timeout: 5000 });
  const am = await q.waitForFunction(() => document.querySelector(".an-panel .an-trks [data-act=trk]")?.classList.contains("stale"), null, { timeout: 10000 }).then(() => true, () => false);
  t.ok("touch: the amber button", am);
  await q.tap(".an-panel .an-trks [data-act=trk]");
  t.ok("touch: a tap opens the popover", await q.waitForSelector(".an-panel .an-trk:not([hidden]) [data-trk=sync]", { timeout: 8000 }).then(() => true, () => false));
  await q.context().close();
});
