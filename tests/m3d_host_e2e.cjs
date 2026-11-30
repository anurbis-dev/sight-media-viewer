// The 3D viewer (app/static/viewers/model3d.js) under a host that is not Sight: a page served at /__m3d/host.html
// on Sight's dev server, with a stub store that counts requests (tests/test_m3d_host.py). Checks:
//   sniff   a .ply's splat sniff that failed (HTTP 500, a network error) is not remembered: the next call sniffs
//           again with the store's fresh URL; an ok answer is remembered (no further request); calls while one is
//           in flight share it.
//   usdz    a store whose model.glbUrl answers null: a .usdz goes straight to three's USDLoader (no conversion
//           request) and loads; a broken one fails with USDLoader's own error, not an HTTP one. A store with a
//           glbUrl still asks it first (404 → read here, as Sight does).
"use strict";
const fs = require("fs");
const path = require("path");
const { run } = require("./r0_lib.cjs");

const HOST_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>m3d host</title>
<script type="importmap">
{"imports":{"three":"/static/vendor/three.module.js","three/addons/":"/static/vendor/jsm/","@sparkjsdev/spark":"/static/vendor/spark.module.js"}}
</script></head><body>
<script type="module">
import { createModel3d } from "/static/viewers/model3d.js";
const q = new URLSearchParams(location.search);
let n = 0;
window.__glb = q.get("glb") === "1";
const store = {
  mediaUrl: (aid) => "/__m3d/file/" + aid + "?n=" + (++n),
  model: {
    resUrl: (aid, u) => u, nameUrl: (aid, name) => "/__m3d/res/" + name,
    glbUrl: (aid) => (window.__glb ? "/__m3d/glb/" + aid : null),
    companions: () => [], turns: () => 0, setTurns: () => {}, cam: () => null, setCam: () => {},
  },
};
const host = { store, toast: () => {}, cacheLimitBytes: () => 1e8, assetById: () => null };
window.M = createModel3d(host);
window.THREE = await import("three");
window.__ready = true;
</script></body></html>`;

const SPLAT_PLY = "ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\n"
  + "property float f_dc_0\nproperty float opacity\nend_header\n";

run(async (cfg, t) => {
  const b = await t.browser();
  const ctx = await b.newContext({ viewport: { width: 900, height: 600 } });
  const seen = [];
  let fileMode = "fail";   // the next /__m3d/file answer: fail (500) | abort | splat
  await ctx.route(cfg.base + "/__m3d/**", (r) => {
    const u = new URL(r.request().url()), pth = u.pathname;
    seen.push(pth + u.search);
    if (pth === "/__m3d/host.html") return r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML });
    if (pth.startsWith("/__m3d/file/ply")){
      if (fileMode === "abort") return r.abort("failed");
      if (fileMode === "fail") return r.fulfill({ status: 500, contentType: "text/plain", body: "ply\nproperty float opacity\nproperty float f_dc_0\n" });
      return r.fulfill({ status: 200, contentType: "application/octet-stream", body: SPLAT_PLY });
    }
    if (pth === "/__m3d/file/good.usdz") return r.fulfill({ status: 200, contentType: "model/vnd.usdz+zip", body: fs.readFileSync(path.join(__dirname, "fixtures", "parts_v001.usdz")) });
    if (pth === "/__m3d/file/bad.usdz") return r.fulfill({ status: 200, contentType: "model/vnd.usdz+zip", body: fs.readFileSync(path.join(__dirname, "fixtures", "parts_v001.usdz")).subarray(0, 300) });
    if (pth.startsWith("/__m3d/glb/")) return r.fulfill({ status: 404, contentType: "application/json", body: '{"detail":"no conversion here"}' });
    return r.fulfill({ status: 404, body: "" });
  });
  const p = await ctx.newPage();
  t.watch(p, "m3d host");
  await p.goto(cfg.base + "/__m3d/host.html");
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  const sniffs = () => seen.filter((s) => s.startsWith("/__m3d/file/ply"));

  // ---- sniff: failures are not cached, an ok answer is ----
  {
    fileMode = "fail";
    let r = await p.evaluate(() => window.M.isSplatAsset("ply1", ".ply"));
    t.eq("a 500 answer: not a splat (this call)", r, false);
    t.eq("…one request", sniffs().length, 1);
    fileMode = "abort";
    r = await p.evaluate(() => window.M.isSplatAsset("ply1", ".PLY"));
    t.eq("after a 500, the next call sniffs again (network error: false)", [r, sniffs().length], [false, 2]);
    fileMode = "splat";
    r = await p.evaluate(() => window.M.isSplatAsset("ply1", ".ply"));
    t.eq("after a network error, the next call sniffs again with a fresh URL → splat", [r, sniffs().length], [true, 3]);
    t.ok("…each sniff used the store's URL of then", new Set(sniffs()).size === 3, sniffs());
    r = await p.evaluate(() => window.M.isSplatAsset("ply1", ".ply"));
    t.eq("an ok answer is remembered (no new request)", [r, sniffs().length], [true, 3]);
    // in flight: two calls share one request
    fileMode = "splat";
    r = await p.evaluate(() => Promise.all([window.M.isSplatAsset("ply2", ".ply"), window.M.isSplatAsset("ply2", ".ply")]));
    t.eq("two calls in flight share one sniff", [r, sniffs().length], [[true, true], 4]);
    fileMode = "fail";
    r = await p.evaluate(() => Promise.all([window.M.isSplatAsset("ply3", ".ply"), window.M.isSplatAsset("ply3", ".ply")]));
    t.eq("…a failed one too, and it is dropped after", [r, sniffs().length], [[false, false], 5]);
    fileMode = "splat";
    r = await p.evaluate(() => window.M.isSplatAsset("ply3", ".ply"));
    t.eq("…so the retry sniffs", [r, sniffs().length], [true, 6]);
  }

  // ---- usdz: glbUrl null → USDLoader straight away ----
  {
    const glbs = () => seen.filter((s) => s.startsWith("/__m3d/glb/"));
    const load = (name) => p.evaluate(async (nm) => {
      try {
        const o = await window.M.loadModel(window.THREE, "/__m3d/file/" + nm, ".usdz", undefined, nm);
        let meshes = 0; o.traverse((c) => { if (c.isMesh) meshes++; });
        return { ok: true, meshes };
      } catch (e){ return { ok: false, msg: String(e && e.message || e), status: e && e.status }; }
    }, name);
    // (every request while glbUrl is null must be the file itself or its resources: not /glb/, not "null")
    const from = seen.length, others = () => seen.slice(from).filter((s) => !/^\/__m3d\/(file|res)\//.test(s));
    let r = await load("good.usdz");
    t.ok("glbUrl null: a good .usdz loads through USDLoader", r.ok && r.meshes > 0, r);
    t.eq("…with no conversion request (nor any other)", [glbs().length, others()], [0, []]);
    r = await load("bad.usdz");
    t.ok("glbUrl null: a broken (truncated) .usdz fails with USDLoader's own error (not an HTTP one)", !r.ok && !r.status && !/HTTP|no conversion/.test(r.msg), r);
    t.eq("…still no conversion request (nor any other)", [glbs().length, others()], [0, []]);
    await p.evaluate(() => { window.__glb = true; });
    r = await load("good.usdz");
    t.ok("a store with glbUrl: asked first (404), then read here", r.ok && r.meshes > 0 && glbs().length === 1, { r, glbs: glbs() });
  }
  // (the deliberate 500 / aborted sniffs are logged by the browser; they are the test, not a failure)
  for (let i = t.errors.length - 1; i >= 0; i--) if (/status of 500 \(Internal Server Error\)|net::ERR_FAILED/.test(t.errors[i])) t.errors.splice(i, 1);
  await ctx.close();
});
