// The phone's ShotGrid sign-in with the user's own account (0.193, adapter.deviceSignin — the protocol Sight's server
// runs, docs/SHOTGRID.md "Sign in"): a new connection offers it first (script fields hidden); Sign in… shows the site's
// approval page as a link, the approval saves and connects; Disconnect drops the session, keeps the site; a connection
// from before 0.193 (a key, no choice stored) still opens as the script.
// Called by tests/test_pwa.py:  node tests/pwa_sg_signin.cjs <appURL> <fakeSite>
const { chromium } = require("playwright");
const assert = require("assert");
const [base, site] = process.argv.slice(2);
const H = new URL(site).host;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base);
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem("sight-review:fs", "0"); });
  await p.reload();
  const settings = async () => { await p.tap('.bar button[title="Settings"]'); await p.waitForSelector('.sheet button:has-text("Connect a tracker…")'); };
  const openForm = async () => { await settings(); await p.tap('.sheet button:has-text("Connect a tracker…")'); await p.tap('.sheet .menu button:has-text("ShotGrid")'); await p.waitForSelector(".sheet form.trkform"); };
  const shown = (s) => p.isVisible(".trkform " + s);
  await openForm();
  assert.strictEqual(await p.inputValue(".trkform select[data-auth]"), "user", "a new connection offers the account first");
  assert.deepStrictEqual([await shown(".trk-account"), await shown("input[name=script]"), await shown("input[name=key]"), await shown("input[name=sudo]")], [true, false, false, false]);
  assert.strictEqual(await p.textContent(".trkform .trk-who"), "Not signed in");
  await p.tap('.trkform [data-act=signin]');
  await p.waitForFunction(() => /Enter the site/.test(document.querySelector(".trkmsg").textContent));
  await p.fill(".trkform input[name=site]", site);
  await p.tap('.trkform [data-act=signin]');
  await p.waitForSelector(".trkmsg a[target=_blank]");
  assert.ok((await p.getAttribute(".trkmsg a", "href")).startsWith(site + "/"), "the site's approval page");
  assert.strictEqual(await p.textContent(".trkform [data-act=signin]"), "Cancel");
  await p.screenshot({ path: require("path").join(require("os").tmpdir(), "pwa_sg_signin.png") });
  await fetch(site + "/__fake/approve", { method: "POST", body: JSON.stringify({ login: "bob" }) });
  await p.waitForSelector(".hometabs");   // approved: saved and connected
  const conn = () => p.evaluate(() => JSON.parse(localStorage.getItem("sight-review:sg.connections"))[0]);
  const c = await conn();
  assert.deepStrictEqual([c.auth, c.login, c.name, !!c.session, c.key], ["user", "bob", "Bob Smith", true, ""]);
  // who writes: on a review linked to this site, the user's ShotGrid name; on a local one, the name typed in
  const authors = await p.evaluate(async (k) => { const m = await import("./js/trackers.js");
    return [m.reviewAuthor({ trk: { [k]: { link: { site: "x", version: { id: 77 } }, state: {} } } }, "Ann"), m.reviewAuthor({}, "Ann")]; }, "shotgrid:" + H);
  assert.deepStrictEqual(authors, ["Bob Smith", "Ann"]);
  await p.tap(".hometabs button[data-p='shotgrid:" + H + "']");
  await p.waitForSelector(".sgb-proj option[value='70']", { state: "attached" });
  await settings();
  await p.tap('.sheet button:has-text("Disconnect ShotGrid")');
  await p.waitForSelector(".hometabs", { state: "detached" });
  const d = await conn();
  assert.deepStrictEqual([d.auth, d.site, d.session], ["user", site, ""]);
  await p.evaluate(() => document.querySelector(".back")?.click()); await p.waitForSelector(".sheet", { state: "detached" });
  await openForm();
  assert.strictEqual(await p.inputValue(".trkform input[name=site]"), site);
  assert.strictEqual(await p.textContent(".trkform .trk-who"), "Not signed in");
  await p.evaluate(() => document.querySelector(".back")?.click()); await p.waitForSelector(".sheet", { state: "detached" });
  // a connection kept from before 0.193: a key and no choice -> the script, connected as it was
  await p.evaluate((s) => localStorage.setItem("sight-review:sg.connections", JSON.stringify([{ site: s, script: "sight", key: "secret", sudo: false, logins: {}, statusMap: {} }])), site);
  await p.reload();
  await p.waitForSelector(".hometabs");
  await settings();
  await p.tap('.sheet button:has-text("ShotGrid settings…")'); await p.waitForSelector(".sheet form.trkform");
  assert.strictEqual(await p.inputValue(".trkform select[data-auth]"), "script");
  assert.ok(await shown("input[name=key]"));
  assert.deepStrictEqual(errs, []);
  console.log(JSON.stringify({ ok: true }));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
