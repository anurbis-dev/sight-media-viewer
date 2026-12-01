// Coreline R3 host hooks (docs/PLAN-coreline.md): store.exportKinds narrows the Export menu, and a host with no
// host.userPanel gets no person button. On tests/r0a_host.html (a fake host), desktop and a touch screen:
//   - no exportReview: no PDF / page / package / ZIP entry, no sequence block, no backdrop; "Copy notes as text" stays;
//   - exportReview, no exportKinds (Sight's rule): every entry, the sequence block (seqClips > 1) and the backdrop;
//   - exportKinds ["package"]: only the package (and Copy text / import as before), the sequence block keeps only its
//     package entry, no backdrop; a click on it calls store.exportReview("package");
//   - exportKinds ["pdf"]: only PDF, the backdrop stays (a rendered picture); [] = none, as without exportReview;
//   - no userPanel: the person button is hidden and Export / close still sit at the right edge; with userPanel it
//     shows and a click / tap calls it.
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");

const HOST_HTML = fs.readFileSync(path.join(__dirname, "r0a_host.html"), "utf8");

L.run(async (cfg, t) => {
  const b = await t.browser();
  for (const touch of [false, true]){
    const tag = touch ? "touch" : "desktop";
    const ctx = await b.newContext(touch ? { viewport: { width: 1280, height: 800 }, hasTouch: true } : { viewport: { width: 1400, height: 900 } });
    await ctx.route(cfg.base + "/__r0a/host.html*", (r) => r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML }));
    const p = await ctx.newPage();
    t.watch(p, tag);
    const tap = (sel) => (touch ? p.tap(sel) : p.click(sel));
    const open = async (qs) => {
      await p.goto(cfg.base + "/__r0a/host.html?" + qs);
      await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
      await p.waitForSelector("#light .an-panel:not([hidden])");
    };
    // the Export menu opened: what it offers (visible entries), the sequence block and the backdrop
    const menu = async () => {
      await tap("#light .an-panel [data-act=export]");
      const r = await p.evaluate(() => {
        const m = document.querySelector("#light .an-panel .an-menu:not(.an-trk)");
        const vis = (x) => !!x && x.getClientRects().length > 0;
        return {
          ex: [...m.querySelectorAll("[data-ex]")].filter(vis).map((x) => x.dataset.ex),
          all: vis(m.querySelector(".an-mseq")) ? [...m.querySelectorAll(".an-mseq [data-exall]")].filter(vis).map((x) => x.dataset.exall) : null,
          bg: vis(m.querySelector(".an-mbg")),
        };
      });
      return r;
    };
    const closeMenu = () => p.evaluate(() => { document.querySelector("#light .an-panel .an-menu:not(.an-trk)").hidden = true; });

    await open("seq=3");
    t.eq(`${tag}: no exportReview: only Copy text and import`, await menu(), { ex: ["text"], all: null, bg: false });
    await closeMenu();

    await open("seq=3&exk=all");
    t.eq(`${tag}: exportReview, no exportKinds: every entry, the sequence block, the backdrop`, await menu(),
      { ex: ["pdf", "html", "pkg", "zip", "text"], all: ["pdf", "zip", "html", "pkg"], bg: true });
    await closeMenu();

    await open("seq=3&exk=package");
    t.eq(`${tag}: exportKinds [package]: only the package, no backdrop`, await menu(), { ex: ["pkg", "text"], all: ["pkg"], bg: false });
    await tap('#light .an-panel .an-menu [data-ex="pkg"]');
    await p.waitForTimeout(200);
    t.eq(`${tag}: …the package entry calls exportReview("package")`, await p.evaluate(() => window.__log.filter((x) => x.m === "exportReview").map((x) => x.a[0])), ["package"]);

    await open("exk=pdf");
    t.eq(`${tag}: exportKinds [pdf]: only PDF, the backdrop stays; no sequence block (one clip)`, await menu(), { ex: ["pdf", "text"], all: null, bg: true });
    await closeMenu();

    await open("seq=3&exk=");
    t.eq(`${tag}: exportKinds []: no export`, await menu(), { ex: ["text"], all: null, bg: false });
    await closeMenu();

    // ---- the person button -------------------------------------------------------------------------------------------
    const head = () => p.evaluate(() => {
      const ph = document.querySelector("#light .an-panel .an-ph"), u = ph.querySelector(".an-user"), ex = ph.querySelector("[data-act=export]");
      const close = ph.querySelector("[data-act=close]");
      const pr = ph.getBoundingClientRect().right;
      return { user: u.getClientRects().length > 0, right: [Math.round(pr - ex.getBoundingClientRect().right), Math.round(pr - close.getBoundingClientRect().right)] };
    });
    await open("exk=package");
    const h0 = await head();
    t.eq(`${tag}: no userPanel: no person button`, h0.user, false);
    await open("exk=package&user=1");
    const h1 = await head();
    t.eq(`${tag}: userPanel: the person button`, h1.user, true);
    t.eq(`${tag}: …Export and close sit at the right edge either way`, h0.right, h1.right);
    await tap("#light .an-panel .an-user");
    t.eq(`${tag}: …a ${touch ? "tap" : "click"} opens the host's user panel`, await p.evaluate(() => window.__userPanel), 1);
    await ctx.close();
  }
});
