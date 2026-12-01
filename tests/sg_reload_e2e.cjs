// A ShotGrid Version with no picture (a scene file: ShotGrid makes none, Sight's thumb route answers 204) shows the
// "No preview" placeholder on its tile and in the inspector, not the browser's broken image. Force rescan (the sidebar
// row's right-click menu, as on a folder source) reads the project again from ShotGrid (a Version added there shows
// up), says it is working and then what came back; on the tracker's row it lists the projects again.
// Uses its own project (71), purged at the end, so the other browser tests see the fake site as they left it.
// Run by tests/test_shotgrid.py:  node tests/sg_reload_e2e.cjs <sightBase> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
const ctl = (what, rec) => fetch(site + "/__fake/" + what, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(rec) }).then((r) => r.json());
const add = (rec) => fetch(site + "/__fake/add", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(rec) }).then((r) => r.json());
const rescan = async (p, sel) => { await p.click(sel, { button: "right" }); await p.click("#ctx [data-act=rescan]"); };
let b = null;
(async () => {
  await add({ type: "Project", id: 71, name: "Reload", archived: false });
  await add({ type: "Version", id: 90, code: "rig_scene_v001.ma", project: { type: "Project", id: 71, name: "Reload" }, sg_status_list: "rev" });
  b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/status of 204|Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
  await p.goto(base + "/");
  await p.waitForSelector(".trk-src", { timeout: 20000 });
  await p.click(".trk-src"); await p.waitForSelector(".trk-proj[data-proj='71']"); await p.click(".trk-proj[data-proj='71']");
  await p.waitForSelector(".card[data-id='trk:90']", { timeout: 10000 });
  // no picture: the placeholder, the <img> hidden
  await p.waitForFunction(() => {
    const h = document.querySelector(".card[data-id='trk:90'] .thumb");
    return h && h.querySelector(".ph")?.textContent === "No preview" && getComputedStyle(h.querySelector("img")).display === "none";
  }, null, { timeout: 8000 });
  await p.click(".card[data-id='trk:90']");
  await p.waitForFunction(() => { const t = document.querySelector("#insp .insp-thumb .ph"); return t && getComputedStyle(t).display !== "none"; }, null, { timeout: 5000 });
  // Force rescan on the project's row: a Version added on the site shows up; a message while the site answers, then
  // what came back
  await add({ type: "Version", id: 91, code: "rig_scene_v002.ma", project: { type: "Project", id: 71, name: "Reload" }, sg_status_list: "rev" });
  let thumbAsks = 0;
  await p.route("**/api/trackers/*/thumb/90*", (r) => { thumbAsks++; r.continue(); });
  await p.route("**/api/trackers/*/fetch*", async (r) => { await new Promise((ok) => setTimeout(ok, 400)); r.continue(); });
  assert.strictEqual(await p.$$eval(".trkb-refresh", (x) => x.length), 0, "no reload button in the bar");
  await rescan(p, ".trk-proj[data-proj='71']");
  await p.waitForFunction(() => /Rescanning Reload on/.test(document.querySelector(".cmp-toast.on")?.textContent || ""), null, { timeout: 3000 });
  await p.waitForSelector(".card[data-id='trk:91']", { timeout: 10000 });
  await p.waitForFunction(() => /Reload|ShotGrid/.test(document.querySelector(".cmp-toast.on")?.textContent || "") && /1 new/.test(document.querySelector(".cmp-toast.on")?.textContent || ""), null, { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector(".card[data-id='trk:91'] .thumb .ph")?.textContent === "No preview", null, { timeout: 8000 });
  // the tile itself asked its failed picture again (its failure is now of the rescan's generation, 1)
  await p.waitForFunction(() => document.querySelector(".card[data-id='trk:90'] .thumb img")?.dataset.tfail === "1", null, { timeout: 8000 });
  assert.ok(thumbAsks >= 1);
  // a plain re-render, or the inspector shown again, does not ask a failed picture again
  await p.waitForTimeout(500);
  const asked = thumbAsks;
  await p.evaluate(() => window.dispatchEvent(new Event("resize")));
  await p.click(".card[data-id='trk:91']"); await p.click(".card[data-id='trk:90']"); await p.waitForTimeout(600);
  assert.strictEqual(thumbAsks, asked, "no retry loop");
  assert.ok(await p.$eval("#insp .insp-thumb .ph", (e) => getComputedStyle(e).display !== "none"), "the inspector shows the placeholder");
  // touch: a long press on the project's row opens the same menu
  await p.evaluate(() => {
    const r = document.querySelector(".trk-proj[data-proj='71']"), b = r.getBoundingClientRect();
    r.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", clientX: b.x + 10, clientY: b.y + 5, bubbles: true }));
  });
  await p.waitForSelector("#ctx:not([hidden]) [data-act=rescan]", { timeout: 2000 });
  await p.evaluate(() => document.querySelector(".trk-proj[data-proj='71']").dispatchEvent(new PointerEvent("pointerup", { pointerType: "touch", bubbles: true })));
  await p.keyboard.press("Escape");
  // the tracker's row: the projects listed again and the open project read again (nothing new)
  await rescan(p, ".trk-src");
  await p.waitForFunction(() => /nothing new/.test(document.querySelector(".cmp-toast.on")?.textContent || ""), null, { timeout: 8000 });
  assert.deepStrictEqual(errs, []);
  console.log("sg_reload: ok");
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => {
  if (b) await b.close().catch(() => {});
  for (const id of [90, 91]) await ctl("del", { type: "Version", id, purge: true }).catch(() => {});
  await ctl("del", { type: "Project", id: 71, purge: true }).catch(() => {});
});
