// Tracker UI only for a connected tracker (docs/PLAN-trackers.md stage 5a, decision 10), in Chromium against Sight
// with ShotGrid NOT connected (site + script saved, no key): no ShotGrid source, no tracker row in the You panel, no
// SG ▾ in the review panel. Connecting (the API, then the You panel's re-check) brings SG ▾ in the open lightbox at
// once; the + of Sources → Add Tracker → ShotGrid → Save brings the sidebar source live (0.163); the row's menu →
// Settings… is its window; Disconnect pauses it (grey row, the project closes), Connect brings it back, Remove takes the
// key and the row; a phone-size window shows none either. Leaves ShotGrid disconnected (tests/test_shotgrid.py restores it).
// Run by tests/test_shotgrid.py:  node tests/trackers_e2e.cjs <sightBase> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
const SG = ".trk-set[data-tracker=shotgrid]";   // ShotGrid's block, made from its adapter's settings form
const put = (body) => fetch(base + "/api/sg/config", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  .then((r) => { assert.strictEqual(r.status, 200); });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  await p.goto(base + "/");
  await p.waitForSelector(".card[data-id]", { timeout: 20000 });
  await p.waitForSelector("#trkKinds", { state: "attached" });
  await p.waitForTimeout(500);   // (refreshTrackers' first answer)
  assert.strictEqual(await p.locator(".trk-src").count(), 0, "no ShotGrid source while not connected");
  // You panel: the name, no Trackers part
  await p.click("#userBtn"); await p.waitForSelector("#userPop:not([hidden])");
  assert.strictEqual(await p.locator("#userPop .trk").count(), 0);
  assert.ok(!/ShotGrid|Trackers/.test(await p.textContent("#userPop")), "the You panel names no tracker");
  await p.click("#userBtn"); await p.waitForSelector("#userPop", { state: "hidden" });
  // the lightbox's review panel: no SG ▾
  await p.dblclick(".card[data-id]");
  await p.waitForSelector(".light", { state: "attached", timeout: 10000 });
  await p.waitForTimeout(400);
  if (!(await p.locator(".an-panel:not([hidden])").count())){ await p.keyboard.press("c"); }
  await p.waitForSelector(".an-panel:not([hidden])");
  assert.ok(await p.locator(".an-panel [data-act=trk]").isHidden(), "no SG ▾ while not connected");
  // connected elsewhere (the API) → the You panel's re-check → SG ▾ comes live, the You panel lists ShotGrid
  await put({ site, script: "sight", key: "secret", logins: { "Bob Smith": "bob" }, sudo: true });
  await p.click(".an-panel .an-user");
  await p.waitForSelector(".an-panel [data-act=trk]", { state: "visible", timeout: 5000 });
  await p.waitForSelector("#userPop .trk[data-tracker='shotgrid']");
  assert.ok(/as reviewer/.test(await p.textContent("#userPop .trk")));
  await p.click(".an-panel .an-user"); await p.waitForSelector("#userPop", { state: "hidden" });
  // the SG ▾ popover open, then disconnected → both go
  await p.click(".an-panel [data-act=trk]"); await p.waitForSelector(".an-panel .an-trk:not([hidden])");
  await put({ site, script: "sight", key: "", logins: { "Bob Smith": "bob" }, sudo: true });
  await p.click(".an-panel .an-user");
  await p.waitForSelector(".an-panel [data-act=trk]", { state: "hidden", timeout: 5000 });
  assert.ok(await p.locator(".an-panel .an-trk").isHidden());
  await p.click(".an-panel .an-user"); await p.waitForSelector("#userPop", { state: "hidden" });
  await p.keyboard.press("Escape"); await p.waitForSelector(".light", { state: "detached", timeout: 5000 }).catch(() => {});
  // Add Source (the + of Sources) → Add Tracker → ShotGrid → its fields → Save → the source comes live, the dialog closes
  await p.hover(".navsec:has(.sec-add[aria-label='Add a source'])");
  await p.click(".navsec .sec-add[aria-label='Add a source']");
  await p.waitForSelector("#fbOverlay:not([hidden])");
  await p.click("#fbTabs [data-tab=tracker]");
  await p.waitForSelector("#fbTrkPane:not([hidden]) #trkKinds [data-kind=shotgrid]");
  assert.strictEqual(await p.locator(SG).count(), 0, "no ShotGrid block until it is picked");
  await p.click("#trkKinds [data-kind=shotgrid]");
  await p.waitForSelector(SG, { state: "visible" });
  // the declarative form renders ShotGrid's fields as the hand-written block did (order, kinds, placeholders, titles)
  // (0.177: "Sign in with" + the account line first; 0.177.1: a script name left without its key offers the account,
  // the script name stays filled for switching back)
  await p.waitForFunction(([s, v]) => document.querySelector(s + " [name=site]")?.value === v, [SG, site], { timeout: 5000 });   // (the status filled in)
  assert.strictEqual(await p.inputValue(SG + " [data-auth]"), "user", "a script name without its key offers the account first");
  await p.selectOption(SG + " [data-auth]", "script");
  assert.strictEqual(await p.inputValue(SG + " [name=script]"), "sight", "the script name stays filled");
  const form = await p.$$eval(SG + " label:not([hidden])", (ls) => ls.map((l) => { const i = l.querySelector("input, textarea, select"); const all = [...l.querySelectorAll("input")];
    return [l.className, l.firstChild.textContent.trim(), i.tagName === "TEXTAREA" ? "textarea" : i.type, i.name || "", all.map((x) => x.placeholder).join("|"), !!l.title, !!l.closest(".trk-cache")]; }));
  assert.ok(await p.locator(SG + " .trk-account").isHidden(), "no account line with the script");
  assert.deepStrictEqual(form, [
    ["field", "Site", "url", "site", "mystudio.shotgrid.autodesk.com", true, false],
    ["field", "Sign in with", "select-one", "", "", true, false],
    ["field", "Script name", "text", "script", "sight", true, false],
    ["field", "Script key", "password", "key", "none", true, false],
    ["opt", "Post as the reviewer", "checkbox", "sudo", "", true, false],
    ["field", "Reviewer logins", "textarea", "logins", "", true, false],
    ["field", "Note status codes (only if not opn / ip / clsd)", "text", "", "opn|ip|clsd", true, false],
    ["field", "Media cache limit (GB)", "number", "cacheLimitGB", "Auto", true, true],
  ], "ShotGrid's fields");
  assert.strictEqual(await p.getAttribute(SG + " [name=logins]", "placeholder"), "Ann Lee = ann.lee@studio.com");
  assert.ok(/Test/.test(await p.textContent(SG + " [data-act=test]")) && /not connected — site and a sign-in \(or an API script name and key\)/.test(await p.textContent(SG + " .trk-state")));
  assert.ok(await p.locator(SG + " [data-act=cancel]").isVisible() && await p.locator(SG + " [data-act=pause]").isHidden()
    && await p.locator(SG + " [data-act=remove]").isHidden() && await p.locator(SG + " .trk-cache").isHidden());
  assert.deepStrictEqual(await p.$$eval("#trkKinds [data-kind]", (x) => x.map((e) => e.dataset.kind + (e.classList.contains("on") ? "*" : ""))), ["shotgrid*", "coreline"]);
  assert.strictEqual(await p.inputValue(SG + " [name=site]"), site, "a removed key kept the site");
  await p.fill(SG + " [name=key]", "secret");
  await p.click(SG + " [data-act=save]");
  await p.waitForSelector(".trk-src", { timeout: 5000 });
  await p.waitForSelector("#fbOverlay", { state: "hidden", timeout: 5000 });
  assert.strictEqual(await p.locator(SG).count(), 0, "the connected block left the dialog");
  await p.waitForSelector(".trk-src .trk-dot.live", { timeout: 5000 });
  // the row's menu → Settings…: its window; saving only the logins keeps the sidebar's open tree
  await p.click(".trk-src"); await p.waitForSelector(".trk-proj[data-proj='70']");
  const settings = async () => {
    await p.click(".trk-src", { button: "right" });
    await p.click("#ctx [data-act=trkset]");
    await p.waitForSelector("#trkSetOverlay:not([hidden]) " + SG + " [data-act=save]", { state: "visible" });
  };
  await settings();
  assert.ok(/connected/.test(await p.textContent(SG + " .trk-state")) && await p.locator(SG + " .trk-cache").isVisible());
  assert.ok(await p.locator(SG + " [data-act=cancel]").isHidden() && await p.locator(SG + " [data-act=remove]").isVisible());
  assert.strictEqual(await p.textContent(SG + " [data-act=pause]"), "Disconnect");
  await p.fill(SG + " [name=logins]", "Bob Smith = bob\nAnn Lee = ann");
  await p.click(SG + " [data-act=save]");
  await p.waitForFunction(() => /Saved/.test(document.querySelector(".trk-set[data-tracker=shotgrid] .trk-msg").textContent), null, { timeout: 5000 });
  assert.strictEqual(await p.locator(".trk-proj[data-proj='70']").count(), 1, "a logins-only save keeps the projects listed");
  await p.keyboard.press("Escape"); await p.waitForSelector("#trkSetOverlay", { state: "hidden" });
  assert.strictEqual(await p.locator(SG).count(), 0, "the window's block goes with it");
  // a Version downloaded (the tracker media cache), a project open → Disconnect (a pause) → back to the library, the
  // row stays grey; an unsaved form edit is not saved by it
  const opened = await fetch(base + "/api/sg/open/78", { method: "POST", headers: { "X-Sight": "1" } });
  assert.strictEqual(opened.status, 200);
  await p.click(".trk-proj[data-proj='70']");
  await p.waitForSelector(".card[data-id^='trk:']", { timeout: 10000 });
  await settings();
  await p.fill(SG + " [name=script]", "not-saved");
  await p.click(SG + " [data-act=pause]");
  await p.waitForSelector(".trk-src.trk-paused .trk-dot.paused", { timeout: 5000 });
  await p.waitForFunction(() => !document.querySelector(".card[data-id^='trk:']") && document.querySelectorAll(".card[data-id]").length > 0, null, { timeout: 8000 });
  assert.ok(await p.locator("#trkSeg").isHidden());
  assert.strictEqual(await p.locator(".trk-proj").count(), 0, "a disconnected tracker lists no projects");
  await p.waitForFunction(() => document.querySelector(".trk-set[data-tracker=shotgrid] [data-act=pause]")?.textContent === "Connect", null, { timeout: 5000 });
  assert.ok(await p.locator(SG + " [data-act=test]").isHidden(), "no Test while disconnected");
  let st = await (await fetch(base + "/api/sg/status")).json();
  assert.deepStrictEqual([st.configured, st.paused, st.script], [true, true, "sight"], "Disconnect kept the key and the stored settings, not the form's edit");
  assert.ok(await p.locator(".an-panel [data-act=trk]").count() === 0 || await p.locator(".an-panel [data-act=trk]").isHidden());
  await p.keyboard.press("Escape");
  // Connect from the row's menu: green again
  await p.click(".trk-src", { button: "right" });
  assert.strictEqual(await p.textContent("#ctx [data-act=trkpause]"), "Connect");
  assert.strictEqual(await p.locator("#ctx [data-act=rescan]").count(), 0, "no rescan of a disconnected tracker");
  await p.click("#ctx [data-act=trkpause]");
  await p.waitForSelector(".trk-src:not(.trk-paused) .trk-dot.live", { timeout: 5000 });
  // Remove (the window): the key goes, the row goes, the window closes; the other settings stay
  await settings();
  p.once("dialog", (d) => d.accept());
  await p.click(SG + " [data-act=remove]");
  await p.waitForSelector(".trk-src", { state: "detached", timeout: 5000 });
  await p.waitForSelector("#trkSetOverlay", { state: "hidden", timeout: 5000 });
  st = await (await fetch(base + "/api/sg/status")).json();
  assert.deepStrictEqual([st.configured, st.paused, st.script, st.logins["Ann Lee"]], [false, false, "sight", "ann"], "Remove kept the stored settings");
  // not connected: the downloaded media can still be cleared (Add Tracker)
  await p.hover(".navsec:has(.sec-add[aria-label='Add a source'])"); await p.click(".navsec .sec-add[aria-label='Add a source']");
  await p.waitForSelector("#fbTrkPane:not([hidden])");   // (the dialog opens on the tab it was left on)
  await p.waitForSelector("#trkCacheRow", { state: "visible", timeout: 5000 });
  assert.ok(/trackers not connected/.test(await p.textContent("#trkCacheInfo")));
  await p.click("#trkCacheClear");
  await p.waitForSelector("#trkCacheRow", { state: "hidden", timeout: 5000 });
  assert.strictEqual((await (await fetch(base + "/api/sg/cache")).json()).files, 0);
  await p.click("#fbClose");
  await p.click("#filterBtn"); await p.waitForSelector("#filterPop [data-act=add]");
  await p.click("#filterPop [data-act=add]");
  const fields = await p.$$eval("#filterPop .flt-row .flt-f option", (x) => x.map((o) => o.value));
  assert.ok(fields.includes("name") && !fields.includes("sg_status_list"), "library fields only: " + fields.join(","));
  await p.click("#filterPop .flt-group.root > .flt-gacts [data-act=clear]");
  await p.keyboard.press("Escape");
  // a connect / disconnect made elsewhere shows when the window comes back (visibilitychange / focus)
  await put({ site, script: "sight", key: "secret", logins: { "Bob Smith": "bob" }, sudo: true });
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForSelector(".trk-src", { timeout: 5000 });
  await put({ site, script: "sight", key: "", logins: { "Bob Smith": "bob" }, sudo: true });
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await p.waitForSelector(".trk-src", { state: "detached", timeout: 5000 });
  // a phone-size window: none of it either; the + of Sources shows with no hover
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const m = await ctx.newPage(); m.on("pageerror", (e) => errs.push("phone: " + e.message));
  await m.goto(base + "/");
  await m.waitForSelector("#trkKinds", { state: "attached", timeout: 20000 });
  await m.waitForTimeout(500);
  assert.strictEqual(await m.locator(".trk-src").count(), 0);
  assert.ok(await m.locator(SG).isHidden());
  assert.strictEqual(await m.$eval(".navsec .sec-add[aria-label='Add a source']", (e) => getComputedStyle(e).opacity), "1");
  assert.deepStrictEqual(errs, []);
  console.log(JSON.stringify({ ok: true }));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
