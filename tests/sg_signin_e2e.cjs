// The browser sign-in with the user's own ShotGrid account and the re-login window (0.177, docs/SHOTGRID.md
// "Sign in"), in Chromium against Sight with nothing connected and the fake site (tests/sg_fake_server.cjs):
// Add Source → Add Tracker → ShotGrid offers "My ShotGrid account" first (the script's fields hidden); Sign in… waits
// for the approval (the fake's /__fake/approve stands for the user's click on the site's page) and connects the site.
// The site ends the session → the next tracker call shows the re-login window; Renew + approval closes it and the
// held call is made again (200). Escape = Later: the call fails as it was and the window stays away for that site.
// Run by tests/test_shotgrid.py (SightPathTest's server runs with SIGHT_SIGNIN_OPEN=0: no real browser opens):
//   node tests/sg_signin_e2e.cjs <sightBase> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
const SG = "#trkForms .trk-set[data-tracker=shotgrid]";
const fake = (path, body) => fetch(site + path, { method: "POST", body: JSON.stringify(body || {}) }).then((r) => assert.strictEqual(r.status, 200, path));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
  try {
    await p.goto(base + "/");
    await p.waitForSelector("#trkKinds", { state: "attached", timeout: 20000 });
    await p.waitForTimeout(500);
    // Add Tracker → ShotGrid: the account first, the script's fields hidden
    await p.hover(".navsec:has(.sec-add[aria-label='Add a source'])");
    await p.click(".navsec .sec-add[aria-label='Add a source']");
    await p.waitForSelector("#fbOverlay:not([hidden])");
    await p.click("#fbTabs [data-tab=tracker]");
    await p.click("#trkKinds [data-kind=shotgrid]");
    await p.waitForSelector(SG, { state: "visible" });
    assert.strictEqual(await p.inputValue(SG + " [data-auth]"), "user");
    assert.ok(await p.locator(SG + " [name=script]").isHidden() && await p.locator(SG + " [name=key]").isHidden() && await p.locator(SG + " [name=sudo]").isHidden());
    assert.strictEqual((await p.textContent(SG + " .trk-who")).trim(), "Not signed in");
    // switching to the script shows its fields, and back
    await p.selectOption(SG + " [data-auth]", "script");
    assert.ok(await p.locator(SG + " [name=script]").isVisible() && await p.locator(SG + " .trk-account").isHidden());
    await p.selectOption(SG + " [data-auth]", "user");
    await p.fill(SG + " [name=site]", site);
    await p.click(SG + " [data-act=signin]");
    await p.waitForFunction((s) => /Approve Sight/.test(document.querySelector(s + " .trk-msg").textContent), SG, { timeout: 5000 });
    assert.strictEqual((await p.textContent(SG + " [data-act=signin]")).trim(), "Cancel");
    assert.ok(await p.locator(SG + " .trk-msg a[target=_blank]").count(), "a link to open the page again");
    await fake("/__fake/approve", { login: "bob" });
    await p.waitForSelector(".trk-src", { timeout: 8000 });
    await p.waitForSelector("#fbOverlay", { state: "hidden", timeout: 5000 });
    const tl = await (await fetch(base + "/api/trackers")).json();
    assert.deepStrictEqual(tl.trackers.map((t) => [t.auth, t.login, t.expired]), [["user", "bob", false]]);
    const key = tl.trackers[0].key;
    const call = `/api/trackers/${encodeURIComponent(key)}/fetch?url=${encodeURIComponent(site + "/api/v1.1/entity/projects/70")}`;
    const pageCall = () => p.evaluate((u) => fetch(u, { headers: { "X-Sight": "1" } }).then((r) => r.status), call);
    assert.strictEqual(await pageCall(), 200);
    // the site ends the session: the call waits for the re-login window; Renew + approval → the call is made again
    await fake("/__fake/expire");
    const held = pageCall();
    await p.waitForSelector(".trk-relogin", { timeout: 5000 });
    const txt = await p.textContent(".trk-relogin");
    assert.ok(/ShotGrid session expired/.test(txt) && /bob/.test(txt), txt);
    await p.click(".trk-relogin [data-act=renew]");
    await p.waitForFunction(() => /Approve Sight/.test(document.querySelector(".trk-relogin .relogin-msg").textContent), null, { timeout: 5000 });
    await fake("/__fake/approve", { login: "bob" });
    await p.waitForSelector(".trk-relogin", { state: "detached", timeout: 8000 });
    assert.strictEqual(await held, 200, "the held call went through after the renewal");
    // two calls meeting an expired session share one window; Escape = Later: both fail as they were
    await fake("/__fake/expire");
    const h1 = pageCall(), h2 = pageCall();
    await p.waitForSelector(".trk-relogin", { timeout: 5000 });
    await p.waitForTimeout(300);
    assert.strictEqual(await p.locator(".trk-relogin").count(), 1, "one window");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".trk-relogin", { state: "detached", timeout: 3000 });
    assert.deepStrictEqual([await h1, await h2], [401, 401]);
    // Later: the window stays away for that site for a while
    assert.strictEqual(await pageCall(), 401);
    assert.strictEqual(await p.locator(".trk-relogin").count(), 0, "no window right after Later");
    assert.deepStrictEqual(errs, []);
    console.log("ok");
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
