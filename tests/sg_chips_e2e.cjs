// Review chips on tracker tiles: a ShotGrid Version's tile shows "N open" and the loose-drawing dot like a library
// file's, with its notes as ShotGrid has them merged with its local copy's review — a note on ShotGrid counts as
// ShotGrid has it (closed there / open there whatever the local copy says), a local note not sent yet counts too,
// drawings not in a note come from the local copy. Force rescan reads ShotGrid's notes again.
// Uses its own project (72), purged at the end, so the other browser tests see the fake site as they left it.
// Run by tests/test_shotgrid.py:  node tests/sg_chips_e2e.cjs <sightBase> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const fake = async (what, body) => (await fetch(site + "/__fake/" + what, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
const sight = async (path, opt = {}) => (await fetch(base + path, { method: "POST", ...opt, headers: { "X-Sight": "1", "content-type": "application/json", ...(opt.headers || {}) } })).json();
const rescan = async (p, sel) => { await p.click(sel, { button: "right" }); await p.click("#ctx [data-act=rescan]"); };
const T0 = Date.parse("2026-11-30T10:00:00Z");
const row = (id, kind, data) => ({ id, kind, shape_kind: kind === "note" ? null : "brush", x: 0, y: 0, w: 10, h: 10, rotation: 0, z_index: 0, color: null, locked: 0,
  data: Object.assign({ author: "Ann", created: T0, ctx: { t: 0, hold: 0 } }, data), created_at: T0, updated_at: T0, deleted_at: null });
const note = (id, status, extra) => row(id, "note", Object.assign({ text: id, status, shots: [], replies: [] }, extra || {}));
const notes = [];
let b = null, local = null;
(async () => {
  await fake("add", { type: "Project", id: 72, name: "Chips", archived: false });
  const att = await fake("add", { type: "Attachment", filename: "x", file: { name: "chips95_v001.png", base64: png, type: "image/png" } });
  await fake("add", { type: "Version", id: 95, code: "chips95_v001", project: { type: "Project", id: 72, name: "Chips" }, created_at: "2026-11-30T10:00:00Z",
    sg_uploaded_movie: Object.assign(att.this_file, { name: "chips95_v001.png" }) });
  await fake("add", { type: "Version", id: 96, code: "chips96_v001", project: { type: "Project", id: 72, name: "Chips" }, created_at: "2026-11-30T09:00:00Z" });
  const V = (id) => [{ type: "Version", id }];
  const n1 = await fake("add", { type: "Note", subject: "a", content: "open on SG", sg_status_list: "opn", note_links: V(95) });
  const n2 = await fake("add", { type: "Note", subject: "b", content: "closed on SG", sg_status_list: "clsd", note_links: V(95) });
  const n3 = await fake("add", { type: "Note", subject: "c", content: "in progress", sg_status_list: "ip", note_links: V(96) });
  notes.push(n1.id, n2.id, n3.id);
  // 95's local copy (as the page's first open makes it), linked, with its own review:
  local = (await sight("/api/trackers/shotgrid/open/95")).asset;
  assert.ok(local, "downloaded");
  const host = new URL(site).host;
  await sight(`/api/trackers/shotgrid/link/${local.id}`, { method: "PUT", body: JSON.stringify({ link: { site: host, version: { id: 95, code: "chips95_v001" } } }) });
  const rows = [
    note("c000000000000001", "open"),                                                               // not on ShotGrid yet: counts
    note("c000000000000002", "open", { sg: { site: host, id: n2.id, v: 95 } }),                    // closed on ShotGrid: does not
    note("c000000000000003", "done", { sg: { site: host, id: n1.id, v: 95 } }),                    // open on ShotGrid: counts once
    row("c000000000000004", "stroke", { color: "#f00", size: 4, pts: [1, 1, .5, 9, 9, .5] }),      // a drawing in no note
  ];
  const asset = { id: local.id, name: local.name, path: local.path, ext: local.ext, kind: local.kind, size: local.size, mtime: local.mtime, width: local.width, height: local.height };
  const imp = await fetch(base + "/api/review/import", { method: "POST", headers: { "X-Sight": "1", "content-type": "application/json" },
    body: JSON.stringify({ format: "sight-review", version: 1, exported_at: T0, author: "Ann", asset, annotations: rows, shots: {} }) }).then((r) => r.json());
  assert.ok(imp.ok, JSON.stringify(imp));
  const lr = await (await fetch(base + "/api/trackers/shotgrid/reviews")).json();
  const mine = lr.items.find((x) => x.asset === local.id);
  assert.ok(mine && mine.loose === 1 && mine.notes.length === 3, JSON.stringify(mine));
  assert.ok(!("text" in mine.notes[0].data), "the notes' heavy keys stay on the server");

  b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/status of 204|Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
  await p.goto(base + "/");
  await p.waitForSelector(".trk-src", { timeout: 20000 });
  await p.click(".trk-src"); await p.waitForSelector(".trk-proj[data-proj='72']"); await p.click(".trk-proj[data-proj='72']");
  await p.waitForSelector(".card[data-id='trk:96']", { timeout: 10000 }).catch(async (e) => { console.error(errs, await p.evaluate(() => document.querySelector("#grid")?.innerText)); throw e; });
  const chip = (id) => p.evaluate((id) => {
    const c = document.querySelector(`.card[data-id='${id}']`);
    const rv = c.querySelector(".rv"), lo = c.querySelector(".loose");
    return { rv: rv.hidden ? "" : rv.textContent, title: rv.title, loose: !lo.hidden, badges: !c.querySelector(".badges").hidden };
  }, id);
  await p.waitForFunction(() => document.querySelector(".card[data-id='trk:95'] .rv")?.textContent === "2 open", null, { timeout: 8000 });
  const c95 = await chip("trk:95");
  assert.deepStrictEqual([c95.rv, c95.loose, c95.badges], ["2 open", true, true], JSON.stringify(c95));
  assert.match(c95.title, /2 open review notes \(ShotGrid and this computer\)/);
  await p.waitForFunction(() => document.querySelector(".card[data-id='trk:96'] .rv")?.textContent === "1 open", null, { timeout: 8000 });
  assert.strictEqual((await chip("trk:96")).loose, false, "no local copy: no loose drawings");
  // the inspector lists them too
  await p.click(".card[data-id='trk:95']");
  await p.waitForFunction(() => /Open notes\s*2/.test(document.querySelector("#insp dl")?.innerText || "") && /Drawings not in a note\s*1/.test(document.querySelector("#insp dl")?.innerText || ""), null, { timeout: 5000 });
  // a note written on ShotGrid meanwhile: Force rescan reads the notes again
  const n4 = await fake("add", { type: "Note", subject: "d", content: "new", sg_status_list: "opn", note_links: V(96) });
  notes.push(n4.id);
  await p.click(".card[data-id='trk:96']");
  await p.waitForFunction(() => /Open notes\s*1/.test(document.querySelector("#insp dl.trk-chips")?.innerText || ""), null, { timeout: 5000 });
  await rescan(p, ".trk-proj[data-proj='72']");
  await p.waitForFunction(() => document.querySelector(".card[data-id='trk:96'] .rv")?.textContent === "2 open", null, { timeout: 8000 });
  // the selected record's inspector follows (its chip rows patched in place)
  await p.waitForFunction(() => /Open notes\s*2/.test(document.querySelector("#insp dl.trk-chips")?.innerText || ""), null, { timeout: 5000 });
  // the tracker's notes are asked once per paint batch, not on every re-render
  let asks = 0;
  await p.route("**/api/trackers/*/fetch*", (r) => { if (/notes/.test(decodeURIComponent(r.request().url()))) asks++; r.continue(); });
  await p.setViewportSize({ width: 1100, height: 900 });   // (the grid re-renders its tiles: paintCardBadges on each)
  await p.waitForTimeout(800);
  assert.strictEqual(asks, 0, "no re-read on a plain re-render");
  assert.strictEqual(await p.$eval(".card[data-id='trk:96'] .rv", (e) => e.textContent), "2 open");
  assert.deepStrictEqual(errs, []);
  console.log("sg_chips: ok");
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => {
  if (b) await b.close().catch(() => {});
  await fetch(base + "/api/trackers/shotgrid/forget/95", { method: "POST", headers: { "X-Sight": "1" } }).catch(() => {});
  for (const id of notes) await fake("del", { type: "Note", id, purge: true }).catch(() => {});
  for (const id of [95, 96]) await fake("del", { type: "Version", id, purge: true }).catch(() => {});
  await fake("del", { type: "Project", id: 72, purge: true }).catch(() => {});
});
