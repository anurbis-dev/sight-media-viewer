// ShotGrid Versions in the library grid (docs/PLAN-trackers.md stage 3a), in Chromium: ShotGrid under Sources → a
// project → its Versions as library tiles; Display options adds a field to the captions; the filmstrip follows the pointer
// (letterboxed to the frame's aspect); the inspector shows a Version's fields; the top search box filters by name;
// a double-click downloads the Version's media as a library file, links its review and opens it; the lightbox's
// arrows step through the Versions (each downloaded in turn); a library row returns to the library. Filter ▾ (stage
// 3b): conditions on Version fields (sent to ShotGrid as hash filters) and on library fields (the server's). Smart
// collections (stage 3c): conditions saved under the project / under Collections, opened, edited, renamed, deleted.
// Run by tests/test_shotgrid.py:  node tests/sg_view_e2e.cjs <sightBase> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  const ids = () => p.$$eval(".card", (x) => x.map((e) => e.dataset.id));
  await p.goto(base + "/");
  await p.waitForSelector(".trk-src", { timeout: 20000 });
  await p.click(".trk-src"); await p.waitForSelector(".trk-proj[data-proj='70']"); await p.click(".trk-proj[data-proj='70']");
  await p.waitForSelector(".card[data-id='trk:78']", { timeout: 10000 });
  assert.deepStrictEqual(await ids(), ["trk:77", "trk:79", "trk:78"]);
  assert.ok(await p.isVisible("#trkSeg"), "the entity-type buttons in the top bar");
  assert.strictEqual(await p.locator(".trkbar, .trkb-fields, .trkb-title").count(), 0, "no bar of its own, no Fields button, no project name");
  // Display options = the tracker's tile fields: Description on the captions
  await p.click("#viewOptBtn");
  await p.waitForSelector("#viewOptPop .trk-flist [data-f='description']");
  const near = await p.evaluate(() => { const b = document.querySelector("#viewOptBtn").getBoundingClientRect(), m = document.querySelector("#viewOptPop").getBoundingClientRect(); return Math.abs(m.right - b.right) < 2 && m.top - b.bottom >= 0 && m.top - b.bottom < 12; });
  assert.ok(near, "the fields menu opens under its button");
  assert.strictEqual(await p.locator("#viewOptPop [data-act=def]").count(), 0, "no Default button in the menu");
  await p.check("#viewOptPop .trk-flist [data-f='description']");
  await p.waitForFunction(() => /Blocking pass/.test(document.querySelector(".card[data-id='trk:78'] .meta")?.textContent || ""), null, { timeout: 8000 });
  // the menu scrolls with a middle-button drag (the base menu's attachPanScroll), not the browser's autoscroll
  await p.evaluate(() => { document.querySelector("#viewOptPop").style.maxHeight = "80px"; });
  const vb = await p.locator("#viewOptPop").boundingBox();
  await p.mouse.move(vb.x + vb.width / 2, vb.y + 60); await p.mouse.down({ button: "middle" });
  await p.mouse.move(vb.x + vb.width / 2, vb.y + 20, { steps: 4 }); await p.mouse.up({ button: "middle" });
  assert.ok(await p.$eval("#viewOptPop", (e) => e.scrollTop > 0), "middle-drag scrolls the menu");
  await p.evaluate(() => { document.querySelector("#viewOptPop").style.maxHeight = ""; });
  await p.click("#viewOptBtn");
  // right-click on the button: the tracker's default fields again (Description off)
  await p.click("#viewOptBtn", { button: "right" });
  await p.waitForFunction(() => !/Blocking pass/.test(document.querySelector(".card[data-id='trk:78'] .meta")?.textContent || ""), null, { timeout: 8000 });
  await p.click("#viewOptBtn");
  await p.waitForSelector("#viewOptPop .trk-flist [data-f='description']");
  assert.ok(!(await p.isChecked("#viewOptPop .trk-flist [data-f='description']")), "reset unticks it");
  await p.check("#viewOptPop .trk-flist [data-f='description']");
  await p.waitForFunction(() => /Blocking pass/.test(document.querySelector(".card[data-id='trk:78'] .meta")?.textContent || ""), null, { timeout: 8000 });
  await p.click("#viewOptBtn");
  // inspector
  await p.click(".card[data-id='trk:78']");
  await p.waitForFunction(() => /ShotGrid Version/.test(document.querySelector("#insp")?.textContent || "") && /Status/.test(document.querySelector("#insp")?.textContent || ""), null, { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector("#insp .insp-thumb img")?.naturalWidth > 0, null, { timeout: 5000 });
  assert.strictEqual(await p.$eval("#insp .insp-thumb .ph", (e) => getComputedStyle(e).display), "none", "a Version with a picture: no placeholder");
  // filmstrip under the pointer
  const t = await p.locator(".card[data-id='trk:78'] .thumb").boundingBox();
  await p.mouse.move(t.x + 5, t.y + t.height / 2); await p.waitForTimeout(500);
  await p.mouse.move(t.x + t.width * 0.95, t.y + t.height / 2, { steps: 3 });
  const scr = await p.evaluate(() => { const c = document.querySelector(".card[data-id='trk:78']"), s = c.querySelector(".trk-strip"); return [c.classList.contains("trk-scrub"), s.style.backgroundPosition, s.style.aspectRatio]; });
  assert.deepStrictEqual(scr, [true, "100% 0%", "240 / 135"]);
  // the top search box filters by name
  await p.fill("#q", "robot"); await p.waitForFunction(() => document.querySelectorAll(".card").length === 1, null, { timeout: 5000 });
  assert.deepStrictEqual(await ids(), ["trk:79"]);
  await p.fill("#q", ""); await p.waitForFunction(() => document.querySelectorAll(".card").length === 3, null, { timeout: 5000 });
  // Shots → sh020
  await p.click("#trkSeg button[data-t='Shot']"); await p.waitForFunction(() => document.querySelectorAll(".card").length === 2);
  // the entity of the type picked: in the Filter menu, under the conditions
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop .trk-ctx-ent:not([hidden]) select option[value='502']", { state: "attached" });
  await p.selectOption("#filterPop .trk-ctx-ent select", "502"); await p.waitForFunction(() => document.querySelectorAll(".card").length === 1);
  assert.deepStrictEqual(await ids(), ["trk:78"]);
  assert.ok(await p.$eval("#filterBtn", (b) => b.classList.contains("on")), "an entity picked lights the Filter button");
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop", { state: "hidden" });
  await p.click("#trkSeg button[data-t='']"); await p.waitForFunction(() => document.querySelectorAll(".card").length === 3);
  assert.ok(!(await p.$eval("#filterBtn", (b) => b.classList.contains("on"))), "All: no entity, the Filter button off");
  // Filter ▾ (stage 3b): Status is Approved → 79; Any + Link contains sh020 → 78, 79; Clear → all three
  const cards = (n) => p.waitForFunction((k) => document.querySelectorAll(".card").length === k, n, { timeout: 8000 });
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop [data-act=add]");
  await p.click("#filterPop [data-act=add]");
  await p.selectOption("#filterPop .flt-row .flt-f", "sg_status_list");
  assert.strictEqual(await p.$eval("#filterPop .flt-row .flt-o", (e) => e.value), "is");
  assert.ok((await p.$$eval("#filterPop .flt-row .flt-v option", (x) => x.map((o) => o.textContent))).includes("Approved"), "the schema's status labels");
  await p.selectOption("#filterPop .flt-row .flt-v", "apr");
  await cards(1);
  assert.deepStrictEqual(await ids(), ["trk:79"]);
  assert.ok(await p.$eval("#filterBtn", (e) => e.classList.contains("on")));
  await p.selectOption("#filterPop .flt-join", "or");
  await p.click("#filterPop .flt-group.root > .flt-gacts [data-act=add]");
  const row2 = p.locator("#filterPop .flt-row").nth(1);
  await row2.locator(".flt-f").selectOption("entity");
  await row2.locator(".flt-v").fill("sh020");
  await cards(2);
  assert.deepStrictEqual((await ids()).sort(), ["trk:78", "trk:79"]);
  await p.$eval(".card[data-id='trk:78']", (e) => { e.dataset.keep = "1"; });
  await p.click("#filterPop .flt-group.root > .flt-gacts [data-act=addg]");   // a group of two empty rows: nothing changes
  assert.strictEqual(await p.$$eval("#filterPop .flt-group:not(.root) .flt-row.incomplete", (x) => x.length), 2);
  await p.waitForTimeout(400);
  assert.strictEqual((await ids()).length, 2);
  assert.ok(await p.$(".card[data-id='trk:78'][data-keep='1']"), "no reload for rows that filter nothing yet");
  await p.click("#filterPop .flt-group.root > .flt-gacts [data-act=clear]");
  await cards(3);
  await p.keyboard.press("Escape");
  assert.ok(await p.isHidden("#filterPop"));
  // a ShotGrid smart collection: Status is Approved saved under the project
  const filterOn = async () => p.$eval("#filterBtn", (e) => e.classList.contains("on"));
  const smartOf = async (name) => (await (await fetch(base + "/api/collections")).json()).find((c) => c.name === name);
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop [data-act=add]");
  assert.ok(await p.isDisabled("#filterPop [data-act=smart]"), "nothing to save yet");
  await p.click("#filterPop [data-act=add]");
  await p.selectOption("#filterPop .flt-row .flt-f", "sg_status_list");
  await p.selectOption("#filterPop .flt-row .flt-v", "apr");
  await cards(1);
  await p.click("#filterPop [data-act=smart]");
  await p.fill("#filterPop .flt-name", "Approved");
  await p.press("#filterPop .flt-name", "Enter");
  await p.waitForSelector(".trk-smart.on", { timeout: 5000 });
  assert.ok(await p.isHidden("#filterPop"));
  assert.strictEqual((await p.textContent(".trk-smart.on")).replace("×", "").trim(), "Approved");
  assert.ok(!(await p.$(".trk-proj[data-proj='70'].on")), "the smart row is the current one, not the project");
  const sgs = await smartOf("Approved");
  assert.deepStrictEqual([sgs.sgProject, sgs.rule.c[0].v], [70, "apr"]);
  // filed under the tracker key (stage 5b): "shotgrid:<host>" + the project id as text
  assert.deepStrictEqual([sgs.tracker, sgs.trackerProject], ["shotgrid:" + new URL(site).host, "70"]);
  assert.ok(await p.$(`.trk-smart[data-tracker='shotgrid:${new URL(site).host}']`), "the row carries its tracker key");
  assert.ok(!(await p.$(`.col-row[data-cid='${sgs.id}']`)), "not under Collections");
  assert.ok(await filterOn());
  // the project itself: its own conditions (cleared by the save) → all three; the smart row again → one
  await p.click(".trk-proj[data-proj='70']"); await cards(3);
  assert.ok(!(await filterOn()));
  await p.click(".trk-smart"); await cards(1);
  assert.deepStrictEqual(await ids(), ["trk:79"]);
  // Filter ▾ edits the smart collection while it is open
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop .flt-smart");
  assert.ok(/Approved/.test(await p.textContent("#filterPop .flt-smart")));
  await p.selectOption("#filterPop .flt-row .flt-o", "is_not");
  await cards(2);
  for (let k = 0; k < 20 && (await smartOf("Approved")).rule.c[0].o !== "is_not"; k++) await p.waitForTimeout(150);
  assert.strictEqual((await smartOf("Approved")).rule.c[0].o, "is_not", "saved with the collection");
  await p.keyboard.press("Escape");
  // rename by double-click, then delete: the project's own conditions again
  await p.dblclick(".trk-smart");
  await p.waitForSelector(".trk-smart input");
  await p.fill(".trk-smart input", "Not approved"); await p.press(".trk-smart input", "Enter");
  await p.waitForFunction(() => /Not approved/.test(document.querySelector(".trk-smart")?.textContent || ""), null, { timeout: 5000 });
  await p.click(".trk-smart [data-act=del]");
  await p.waitForFunction(() => !document.querySelector(".trk-smart"), null, { timeout: 5000 });
  await cards(3);
  assert.ok(!(await filterOn()));
  // open the middle one, then → steps to the next Version
  const names = async () => (await (await fetch(base + "/api/assets?limit=50")).json()).items.map((x) => x.name);
  await p.dblclick(".card[data-id='trk:79']");
  await p.waitForFunction(async () => !!document.querySelector("#light"), null, { timeout: 15000 });
  await p.waitForTimeout(800);
  assert.ok((await names()).some((n) => n.startsWith("robot_model_v002")), "79 downloaded");
  await p.keyboard.press("ArrowRight");
  for (let k = 0; k < 30 && !(await names()).some((n) => n.startsWith("sh020_anim_v001")); k++) await p.waitForTimeout(300);
  const a = (await (await fetch(base + "/api/assets?limit=50")).json()).items.find((x) => x.name.startsWith("sh020_anim_v001"));
  assert.ok(a, "→ in the lightbox opened the next Version (78)");
  assert.strictEqual((await (await fetch(base + "/api/sg/link/" + a.id)).json()).link.version.code, "sh020_anim_v001");
  // the review panel's link ▾ (stage 5b: generic over the tracker adapter, one per connected tracker): linked to the
  // Version just opened; Sync now; Unlink → pick it again from the project's search
  if (!(await p.locator(".an-panel:not([hidden])").count())) await p.keyboard.press("c");
  await p.waitForSelector(".an-panel:not([hidden]) [data-act=trk][data-kind=shotgrid]", { timeout: 8000 });
  assert.strictEqual((await p.textContent(".an-panel [data-act=trk]")).trim(), "SG ▾");
  const trkText = () => p.textContent(".an-panel .an-trk");
  await p.click(".an-panel [data-act=trk]");
  await p.waitForFunction(() => /Linked to sh020_anim_v001/.test(document.querySelector(".an-panel .an-trk")?.textContent || ""), null, { timeout: 8000 });
  await p.click(".an-panel .an-trk [data-trk=sync]");
  await p.waitForFunction(() => /Up to date|from ShotGrid|sent/.test(document.querySelector(".an-panel .an-trkmsg")?.textContent || ""), null, { timeout: 15000 });
  assert.ok(!/an-trkerr/.test(await p.innerHTML(".an-panel .an-trk")), "synced without errors: " + await trkText());
  await p.click(".an-panel .an-trk [data-trk=unlink]");
  await p.waitForSelector(".an-panel .an-trkproj option[value='70']", { state: "attached", timeout: 8000 });
  await p.selectOption(".an-panel .an-trkproj", "70");
  await p.waitForSelector(".an-panel .an-trklist [data-rec='78']", { timeout: 8000 });
  await p.click(".an-panel .an-trklist [data-rec='78']");
  await p.waitForFunction(() => /Linked to sh020_anim_v001/.test(document.querySelector(".an-panel .an-trk")?.textContent || ""), null, { timeout: 8000 });
  assert.strictEqual((await (await fetch(base + "/api/trackers/shotgrid/link/" + a.id)).json()).link.version.id, 78);
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  // a library row: back to the library
  const rows = await p.$$eval(".src-row", (x) => x.map((e) => e.textContent));
  assert.ok(!rows.some((r) => /^\s*media\b/.test(r)), "the media cache source is not listed: " + rows.join(" | "));
  await p.click(".src-row:not(.trk-src)");
  await p.waitForFunction(() => !document.querySelector(".card[data-id^='trk:']"), null, { timeout: 5000 });
  assert.ok(await p.isHidden("#trkSeg"));
  // the library's own conditions (evaluated by Sight's server): Name contains sh0 → sh010.png; doesn't contain → none
  await p.waitForFunction(() => document.querySelectorAll(".card").length === 1, null, { timeout: 8000 });
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop [data-act=add]");
  assert.strictEqual(await p.$$eval("#filterPop .flt-row", (x) => x.length), 0, "the ShotGrid conditions stay with ShotGrid");
  await p.click("#filterPop [data-act=add]");
  await p.selectOption("#filterPop .flt-row .flt-f", "name");
  await p.fill("#filterPop .flt-row .flt-v", "sh0");
  await p.waitForTimeout(700);
  assert.strictEqual(await p.$$eval(".card", (x) => x.length), 1);
  await p.selectOption("#filterPop .flt-row .flt-o", "not_contains");
  await cards(0);
  assert.strictEqual(await p.$eval("#filterPop .flt-row .flt-v", (e) => e.value), "sh0", "the value stays when the operator takes the same kind");
  await p.click("#filterPop [data-act=add]");
  await p.selectOption("#filterPop .flt-join", "or");
  const r2 = p.locator("#filterPop .flt-row").nth(1);
  await r2.locator(".flt-f").selectOption("kind");
  await r2.locator(".flt-v").selectOption("image");
  await cards(1);
  await p.click("#filterPop [data-act=clear]");
  await cards(1);
  assert.ok(!(await p.$eval("#filterBtn", (e) => e.classList.contains("on"))));
  // a library smart collection: Name contains "no such name" saved under Collections (the downloaded Versions are
  // library files too: "All" shows more than one)
  const some = () => p.waitForFunction(() => document.querySelectorAll(".card").length > 0, null, { timeout: 8000 });
  await p.click("#filterPop [data-act=add]");
  await p.selectOption("#filterPop .flt-row .flt-f", "name");
  await p.fill("#filterPop .flt-row .flt-v", "no such name");
  await cards(0);
  await p.click("#filterPop [data-act=smart]");
  await p.click("#filterPop [data-act=save]");   // (no name typed: a default one)
  await p.waitForSelector(".col-row.smart-row.on", { timeout: 5000 });
  assert.strictEqual((await p.textContent(".col-row.smart-row.on")).replace("×", "").trim(), "Smart collection");
  assert.strictEqual(await p.$$eval(".col-row.smart-row [data-act=add], .col-row.smart-row .badge", (x) => x.length), 0, "no members, nothing nests");
  await cards(0);
  await p.click("#nav .row:has-text('All')"); await some();
  assert.ok(!(await p.$eval("#filterBtn", (e) => e.classList.contains("on"))), "leaving it: the free conditions (none)");
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop [data-act=add]");
  assert.strictEqual(await p.$$eval("#filterPop .flt-row", (x) => x.length), 0, "the free conditions went into the smart collection");
  await p.keyboard.press("Escape");
  await p.click(".col-row.smart-row"); await cards(0);
  assert.ok(await p.$eval("#filterBtn", (e) => e.classList.contains("on")));
  await p.click(".col-row.smart-row [data-act=del]");
  await p.waitForFunction(() => !document.querySelector(".col-row.smart-row"), null, { timeout: 5000 });
  await some();   // (back to All)
  assert.ok(await p.$("#nav .row.on:has-text('All')"));
  assert.ok(!(await p.$eval("#filterBtn", (e) => e.classList.contains("on"))));
  assert.deepStrictEqual(errs, []);
  console.log("sg_view: ok");
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
