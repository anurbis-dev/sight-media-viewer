// A group of stills in the phone app (0.194.0): a finger swipe sideways on the picture steps to the
// next / previous picture of the group, the two moving as one strip (0.194.2); a swipe past the last
// one stays put; zoomed in, a swipe does not step. Called by tests/test_pwa.py; prints a JSON summary.
//
//   node tests/pwa_stills.cjs <baseURL> <png> <png> <png>
"use strict";
const { chromium } = require("playwright");
const path = require("path");
const [base, ...pics] = process.argv.slice(2);
const out = {}, log = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => log.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") log.push("console: " + m.text()); });
  await p.goto(base);
  await p.evaluate(() => localStorage.setItem("sight-review:name", "Stills Tester"));
  await p.reload();
  await p.waitForSelector("label.pick-media");
  const names = pics.map((f) => path.basename(f));
  for (const f of pics){
    await p.setInputFiles("label.pick-media input", f);
    await p.waitForFunction((n) => { const R = window.__sightReview.R; return R && R.meta.asset.name === n; }, path.basename(f));
    await p.evaluate(() => window.__sightReview.R && document.querySelector('button[title="All reviews"]').click());
    await p.waitForSelector(".list .row");
  }
  const keys = await p.evaluate(async (ns) => { const ms = await window.__sightReview.DB.all("reviews"); return ns.map((n) => ms.find((m) => m.asset.name === n).key); }, names);
  await p.evaluate((ks) => localStorage.setItem("sight-review:groups", JSON.stringify([{ id: "gst", name: "Stills", keys: ks, open: true }])), keys);
  await p.reload();
  await p.waitForSelector(".list .row.group");
  await p.locator(".list .row.group > .item .th").click();
  const name = () => p.evaluate(() => { const R = window.__sightReview.R; return R ? R.meta.asset.name : null; });
  const at = (n) => p.waitForFunction((n) => { const R = window.__sightReview.R; return R && R.meta.asset.name === n && document.querySelector(".stage img"); }, n, { timeout: 5000 }).then(() => true, () => false);
  await at(names[0]);
  await sleep(400);
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  async function swipe(dx){
    const sb = await p.locator(".stage").boundingBox(), cx = sb.x + sb.width / 2, cy = sb.y + sb.height / 2;
    await touch("touchStart", [[cx - dx / 2, cy]]);
    for (let i = 1; i <= 10; i++){ await touch("touchMove", [[cx - dx / 2 + dx * i / 10, cy]]); await sleep(16); }
    await touch("touchEnd", []);
    await sleep(700);
  }
  // Each step slides as one strip: the old picture and the next one (the peek fetched as the swipe set off) move
  // in the same frames, and the screen never goes empty between them (the pictures' opacities add up to about 1).
  await p.evaluate(() => {
    window.__slid = 0; window.__minVis = 1;
    const op = (n) => n ? parseFloat(getComputedStyle(n).opacity) : 0;
    const xOf = (n) => n.getBoundingClientRect().left;
    let last = null, rec = false;
    const tick = () => {
      const gone = [...document.querySelectorAll(".pslide .svgone")];
      const old = gone.find((n) => n.querySelector("svg")), peek = gone.find((n) => !n.querySelector("svg"));
      const sv = document.querySelector(".stage .sv");
      if (old || peek){
        rec = true;
        const vis = op(old) + op(peek) + (sv ? op(sv) : 0);
        window.__minVis = Math.min(window.__minVis, vis);
        if (old && peek && last && last.old === old && last.peek === peek && xOf(old) !== last.xo && xOf(peek) !== last.xp && op(old) < 0.95 && op(peek) > 0.05){ if (!last.counted) window.__slid++; last.counted = true; }
        last = { old, peek, xo: old && xOf(old), xp: peek && xOf(peek), counted: last && last.old === old ? last.counted : false };
      } else if (rec){ rec = false; last = null; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  out.seq = [await name()];
  await swipe(-200); await at(names[1]); out.seq.push(await name());
  await swipe(-200); await at(names[2]); out.seq.push(await name());
  await swipe(-200); out.seq.push(await name());  // past the last: stays
  await swipe(200); await at(names[1]); out.seq.push(await name());
  out.slid = await p.evaluate(() => window.__slid);
  out.minVis = await p.evaluate(() => window.__minVis);
  out.ghostLeft = await p.evaluate(() => !!document.querySelector(".pslide, .svgone"));
  out.fullscreenPic = await p.evaluate(() => !!document.querySelector("body > .view, .view"));
  // Zoomed in: a one-finger swipe does not step.
  await p.evaluate(() => { const S = window.__sightReview; S.R.pv = { z: 2, r: 0, o: [0, 0] }; });
  await swipe(-200); out.zoomed = await name();
  out.log = log;
  console.log(JSON.stringify(out));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
