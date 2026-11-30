// A ShotGrid Version already in Sight's media cache opens at once (no wait for the site); the notes panel stays locked
// until ShotGrid confirms the Version, then unlocks. A Version deleted on ShotGrid: the panel asks — Delete local copy
// (file, library entry and link go) or Keep, unlinked (the link goes, the file stays).
// Run by tests/test_shotgrid.py:  node tests/sg_local_e2e.cjs <sightBase> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const fake = async (path, body) => (await fetch(site + path, { method: "POST", body: JSON.stringify(body) })).json();
const sight = async (path, method = "POST") => (await fetch(base + path, { method, headers: { "X-Sight": "1" } })).json();
(async () => {
  for (const id of [91, 92]){
    const att = await fake("/__fake/add", { type: "Attachment", filename: "x", file: { name: `sh${id}_v001.png`, base64: png, type: "image/png" } });
    await fake("/__fake/add", { type: "Version", id, code: `sh${id}_v001`, project: { type: "Project", id: 70, name: "Demo" },
      sg_uploaded_movie: Object.assign(att.this_file, { name: `sh${id}_v001.png` }) });
  }
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errs.push("console: " + m.text()); });
  try {
    const cached = {};
    for (const id of [91, 92]) cached[id] = (await sight(`/api/trackers/shotgrid/open/${id}`)).asset;
    // the site's answer held back: what shows meanwhile is the cached copy, with the notes locked
    let release; const gate = new Promise((r) => { release = r; });
    await p.route("**/api/trackers/*/open/**", async (r) => { await gate; r.continue(); });
    await p.goto(base + "/");
    await p.waitForSelector(".trk-src", { timeout: 20000 });
    await p.click(".trk-src"); await p.waitForSelector(".trk-proj[data-proj='70']"); await p.click(".trk-proj[data-proj='70']");
    await p.waitForSelector(".card[data-id='trk:91']", { timeout: 10000 });
    await p.dblclick(".card[data-id='trk:91']");
    await p.waitForSelector(".light .view-media", { timeout: 8000 });
    await p.waitForSelector(".an-panel.an-locked", { state: "attached", timeout: 5000 });
    assert.match(await p.textContent(".an-panel .an-lock"), /Syncing with ShotGrid/);
    assert.ok(/Syncing sh91_v001/.test(await p.evaluate(() => document.body.innerText)), "the message says syncing, not downloading");
    await p.keyboard.press("c");   // the panel opens for reading; its contents stay covered
    await p.waitForSelector(".an-panel:not([hidden]).an-locked");
    assert.strictEqual(await p.$eval(".an-panel .an-list", (e) => getComputedStyle(e).pointerEvents), "none");
    release();
    await p.waitForSelector(".an-panel:not(.an-locked)", { state: "attached", timeout: 8000 });
    assert.ok(await p.$eval(".an-panel .an-lock", (e) => e.hidden), "unlocked once ShotGrid confirmed it");
    await p.unroute("**/api/trackers/*/open/**");
    await p.keyboard.press("Escape"); await p.waitForTimeout(600);
    // deleted on ShotGrid → Delete local copy
    await fake("/__fake/del", { type: "Version", id: 91 });
    await p.dblclick(".card[data-id='trk:91']");
    await p.waitForSelector(".an-panel:not([hidden]) .an-lock [data-lockact]", { timeout: 8000 });
    assert.match(await p.textContent(".an-panel .an-lock"), /deleted on ShotGrid/);
    assert.strictEqual(await p.$$eval(".an-panel .an-lock [data-lockact]", (x) => x.length), 2);
    await p.click(".an-panel .an-lock [data-lockact='0']");
    for (let k = 0; k < 30 && (await (await fetch(base + "/api/assets?limit=200")).json()).items.some((x) => x.id === cached[91].id); k++) await p.waitForTimeout(200);
    assert.ok(!(await (await fetch(base + "/api/assets?limit=200")).json()).items.some((x) => x.id === cached[91].id), "the library entry is gone");
    assert.strictEqual((await sight("/api/trackers/shotgrid/local/91")).asset, null, "the cached file is gone");
    await p.waitForFunction(() => !document.querySelector(".card[data-id='trk:91']"), null, { timeout: 8000 });
    // deleted on ShotGrid → Keep, unlinked
    if (await p.$(".light")){ await p.keyboard.press("Escape"); await p.waitForTimeout(600); }
    await fake("/__fake/del", { type: "Version", id: 92 });
    await fetch(base + `/api/trackers/shotgrid/link/${cached[92].id}`, { method: "PUT", headers: { "content-type": "application/json", "X-Sight": "1" },
      body: JSON.stringify({ link: { site, version: { id: 92, code: "sh92_v001" } } }) });   // (as the page's first open links it)
    await p.evaluate(() => { document.querySelector(".card[data-id='trk:92']")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); });
    await p.waitForSelector(".an-panel:not([hidden]) .an-lock [data-lockact]", { timeout: 8000 });
    // the question can be put aside (the panel closes) and comes back with the panel; drawing stays off meanwhile
    await p.click(".an-panel [data-act=close]");
    await p.waitForSelector(".an-panel[hidden]", { state: "attached", timeout: 3000 });
    await p.keyboard.press("c");
    await p.waitForSelector(".an-panel:not([hidden]) .an-lock [data-lockact]", { timeout: 3000 });
    assert.ok(await p.$(".card[data-id='trk:92']"), "the record stays in the grid until the question is answered");
    await p.click(".an-panel .an-lock [data-lockact='1']");
    await p.waitForSelector(".an-panel:not(.an-locked)", { state: "attached", timeout: 8000 });
    await p.waitForFunction(() => !document.querySelector(".card[data-id='trk:92']"), null, { timeout: 8000 });
    assert.strictEqual((await (await fetch(base + `/api/trackers/shotgrid/link/${cached[92].id}`)).json()).link, null, "the link is dropped");
    assert.ok((await sight("/api/trackers/shotgrid/local/92")).asset, "the file stays");
    assert.deepStrictEqual(errs, []);
    console.log("sg_local: ok");
  } catch (e){ console.error("page errors:", errs, await p.evaluate(() => document.body.innerText.slice(0, 600)).catch(() => "")); throw e; } finally {
    for (const id of [91, 92]) await fake("/__fake/del", { type: "Version", id }).catch(() => {});
    await sight("/api/trackers/shotgrid/forget/92").catch(() => {});
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
