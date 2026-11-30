// The 3D viewer (app/static/viewers/model3d.js) under a host that is not Sight: a page served at /__m3d/host.html
// on Sight's dev server, with a stub store that counts requests (tests/test_m3d_host.py). Checks:
//   sniff   a .ply's splat sniff that failed (HTTP 500, a network error) is not remembered: the next call sniffs
//           again with the store's fresh URL; an ok answer is remembered (no further request); calls while one is
//           in flight share it.
//   usdz    a store whose model.glbUrl answers null: a .usdz goes straight to three's USDLoader (no conversion
//           request) and loads; a broken one fails with USDLoader's own error, not an HTTP one. A store with a
//           glbUrl still asks it first (404 → read here, as Sight does).
//   frame   model3d-core.js: frameObject3d / splatHome with an aspect ≥ 1 or none place the camera exactly as before;
//           a portrait aspect moves it back along the same line by 1 / aspect (clamped at 0.2). Sight's lightbox in a
//           phone-sized window (390 × 844): a GLB of two boxes side by side fits across the canvas (it was cut off).
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");
const { run } = L;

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
window.CORE = await import("/static/model3d-core.js");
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
  // ---- frame: the core's framing with an aspect ----
  {
    const r = await p.evaluate(() => {
      const THREE = window.THREE, C = window.CORE;
      const shot = (aspect) => {
        const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.01, 2000), target = new THREE.Vector3();
        const obj = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 0.5));
        obj.position.set(0.3, -0.2, 0.1);
        const size = aspect === "none" ? C.frameObject3d(THREE, obj, scene, cam, target) : C.frameObject3d(THREE, obj, scene, cam, target, aspect);
        return { p: cam.position.toArray(), t: target.toArray(), near: cam.near, far: cam.far, size };
      };
      const box = new THREE.Box3(new THREE.Vector3(-1, -0.5, -0.25), new THREE.Vector3(1, 0.5, 0.25));
      const sh = (a) => { const h = a === "none" ? C.splatHome(THREE, box) : C.splatHome(THREE, box, a); return { p: h.p.toArray(), t: h.t.toArray(), near: h.near, far: h.far }; };
      return { none: shot("none"), wide: shot(1.6), square: shot(1), bad: shot(NaN), tall: shot(0.5), thin: shot(0.05),
        sNone: sh("none"), sWide: sh(2), sTall: sh(0.5) };
    });
    t.eq("frameObject3d: aspect ≥ 1 / unknown frames exactly as before", [r.wide, r.square, r.bad], [r.none, r.none, r.none]);
    const dist = (v) => Math.hypot(v.p[0] - v.t[0], v.p[1] - v.t[1], v.p[2] - v.t[2]);
    const dir = (v) => { const d = dist(v); return [0, 1, 2].map((i) => +((v.p[i] - v.t[i]) / d).toFixed(6)); };
    t.near("…portrait (0.5): twice as far", dist(r.tall) / dist(r.none), 2, 1e-6);
    t.eq("…along the same line, same target, same near", [dir(r.tall), r.tall.t, r.tall.near], [dir(r.none), r.none.t, r.none.near]);
    t.ok("…the far plane moves back with it", r.tall.far >= r.none.far * 2 - 1e-9, [r.tall.far, r.none.far]);
    t.near("…a very thin frame is clamped (×5)", dist(r.thin) / dist(r.none), 5, 1e-6);
    t.eq("splatHome: wide / none the same", r.sWide, r.sNone);
    t.near("splatHome: portrait (0.5) twice as far", dist(r.sTall) / dist(r.sNone), 2, 1e-6);
  }
  // ---- frame: Sight's lightbox on a phone, upright ----
  {
    // (the library's inspector covers the grid at a phone's width: open the picture wide, turn the window into a
    //  phone's, then step to the model, so the 3D view opens in the portrait frame)
    //  (mouse: the framing does not depend on touch, and a double tap on the tile proved flaky here)
    const pg = await L.newPage(t, cfg, { viewport: { width: 1280, height: 800 }, label: "phone" });
    await L.openLight(pg, cfg.ids["m3d_pic.png"]);
    await pg.setViewportSize({ width: 390, height: 844 });
    await pg.waitForTimeout(250);
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowLeft"]){
      if (/m3d_boxes/.test(await L.lightTitle(pg).catch(() => ""))) break;
      await pg.keyboard.press(key);
      await pg.waitForTimeout(400);
    }
    t.ok("phone: the model is open", /m3d_boxes/.test(await L.lightTitle(pg).catch(() => "")), await L.lightTitle(pg).catch(() => ""));
    await pg.waitForFunction(() => { const l = document.querySelector(".light"); return l && !l.classList.contains("v3d-loading") && document.querySelector("#light3d canvas"); }, null, { timeout: 60000 });
    let f = null;
    for (let i = 0; i < 20; i++){
      await pg.waitForTimeout(300);
      const box = await pg.$eval("#light3d canvas", (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
      const buf = await pg.screenshot({ clip: box });
      const g = await pg.evaluate(async (b64) => {
        const im = new Image(); im.src = "data:image/png;base64," + b64; await im.decode();
        const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
        const x = c.getContext("2d"); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, out = { w: W, h: H, x0: 1e9, x1: -1, red: 0, blue: 0 };
        for (let py = 0; py < H; py += 2) for (let px = 0; px < W; px++){
          const i = (py * W + px) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
          const red = r > gg + 25 && r > b + 25, blue = b > r + 25 && b > gg + 10;
          if (red) out.red++;
          if (blue) out.blue++;
          if (red || blue){ out.x0 = Math.min(out.x0, px); out.x1 = Math.max(out.x1, px); }
        }
        return out;
      }, buf.toString("base64"));
      if (f && JSON.stringify(f) === JSON.stringify(g)) break;
      f = g;
    }
    t.ok("phone, upright: the canvas is portrait", f && f.h > f.w, f);
    t.ok("…both boxes are in the picture", f && f.red > 50 && f.blue > 50, f);
    t.ok("…and fit across with a margin (not cut at the sides)", f && f.x0 > 8 && f.x1 < f.w - 8, f);
    await pg.context().close();
  }

  // (the deliberate 500 / aborted sniffs are logged by the browser; they are the test, not a failure)
  for (let i = t.errors.length - 1; i >= 0; i--) if (/status of 500 \(Internal Server Error\)|net::ERR_FAILED/.test(t.errors[i])) t.errors.splice(i, 1);
  await ctx.close();
});
