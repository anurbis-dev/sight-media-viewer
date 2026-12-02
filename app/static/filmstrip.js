// Filmstrip scrub on a library tile: one picture of a video's frames side by side; the frame under the
// pointer (mouse / pen hover) or under a finger dragged sideways is shown over the tile's thumbnail.
// Shared by local videos (/api/vstrip, index.html) and tracker records (tracker-source.js).
// ES module.
//
//   bindFilmstrip(card, host, getItem, load)
//     card     the tile (.card): gets .trk-scrub while a frame is shown (CSS hides the thumbnail)
//     host     the picture box (.thumb): the strip <div class="trk-strip"> goes in it; while a strip is being made
//              (asked and not there after BUSY_MS) the loading mark <span class="ld trk-strip-ld"> sits in its
//              top-right corner
//     getItem  () -> the tile's current item
//     load     (item) -> null (no strip for it) | {key, get: () => Promise<{url, frames} | null>, lazy?}
//              key: the strip's identity (a changed key loads again); get runs once per key. lazy: a finger / pen
//              asks only once it moves sideways, not on a press (a 3D strip costs the page a model download and a
//              render — a finger scrolling a phone grid must not start one on every tile it lands on).
//   stripCss(frames, fx) -> {size, pos, frame}   CSS background for the frame at fraction fx (0…1)
//   localStripLoader(opts) -> load for library videos and 3D models: opts.enabled(), .frames() (0 = auto), .capMb(),
//              .renderModel(item, frames) -> Promise<Blob | false | null> (a 3D model's turntable, made by the page;
//              false = never for this item, null = failed this time)

export function stripCss(frames, fx){
  const i = Math.min(frames - 1, Math.max(0, Math.floor(fx * frames)));
  return { size: (frames * 100) + "% 100%", pos: (frames > 1 ? (i / (frames - 1)) * 100 : 0) + "% 0%", frame: i };
}

// A hover asks for the strip only after the pointer has rested on the tile HOVER_MS (a sweep across the grid
// on the way to a button asks for nothing); a press (touch, pen, mouse) asks at once.
const HOVER_MS = 150;
// The loading mark shows only after BUSY_MS: a strip already made (server or browser cache) comes without a flash.
const BUSY_MS = 200;

export function bindFilmstrip(card, host, getItem, load){
  let strip = null, key = "", frames = 0, down = null, timer = 0, failed = false, mark = null, markTimer = 0, marking = false;
  const busy = (on) => {
    clearTimeout(markTimer); markTimer = 0;
    if (!on){ marking = false; mark?.remove(); return; }
    markTimer = setTimeout(() => {
      markTimer = 0; marking = true;
      if (!mark){ mark = document.createElement("span"); mark.className = "ld trk-strip-ld"; mark.title = "Making the filmstrip…"; }
      host.appendChild(mark);
    }, BUSY_MS);
  };
  const want = () => {
    clearTimeout(timer); timer = 0;
    const src = load(getItem());
    if (!src){ key = ""; frames = 0; busy(false); return; }
    if (!strip){ strip = document.createElement("div"); strip.className = "trk-strip"; }
    if (strip.parentNode !== host) host.appendChild(strip);  // (the thumbnail may have been rebuilt)
    if (marking && mark.parentNode !== host) host.appendChild(mark);
    if (key === src.key) return;
    key = src.key; frames = 0;
    strip.style.backgroundImage = "";
    const mine = key;
    busy(true);
    const fail = () => { if (key === mine){ key = ""; failed = true; busy(false); } };  // the next hover / touch asks again, not each move
    src.get().then((r) => {
      if (key !== mine) return;
      if (!r) return fail();
      if (!(r.frames > 1)){ busy(false); return; }
      const img = new Image();
      img.onload = () => {
        if (key !== mine) return;
        busy(false);
        frames = r.frames;
        strip.style.backgroundImage = `url("${r.url}")`;
        strip.style.aspectRatio = `${img.naturalWidth / frames} / ${img.naturalHeight}`;
      };
      img.onerror = fail;
      img.src = r.url;
    }, fail);
  };
  const soon = () => { if (failed) return; if (!timer && !frames) timer = setTimeout(want, HOVER_MS); else if (frames) want(); };
  const scrub = (x) => {
    if (frames < 2 || !strip) return;
    const r = host.getBoundingClientRect(), c = stripCss(frames, (x - r.left) / Math.max(1, r.width));
    strip.style.backgroundSize = c.size; strip.style.backgroundPosition = c.pos;
    card.classList.add("trk-scrub");
  };
  const stop = () => card.classList.remove("trk-scrub");
  host.addEventListener("pointerenter", (e) => { failed = false; if (e.pointerType !== "touch") soon(); });
  host.addEventListener("pointermove", (e) => {
    if (down){  // finger / pen pressed
      if (Math.abs(e.clientX - down.x) > 8){ if (!down.moved && down.lazy) want(); down.moved = true; scrub(e.clientX); }
      return;
    }
    if (e.pointerType === "mouse" || e.pointerType === "pen"){
      if (e.buttons){ stop(); return; }  // a mouse marquee, a tile drag, the tile-size drag: not a hover
      soon(); scrub(e.clientX);
    }
  });
  host.addEventListener("pointerleave", () => { clearTimeout(timer); timer = 0; stop(); });
  host.addEventListener("pointerdown", (e) => {
    failed = false;
    const finger = e.pointerType === "touch" || e.pointerType === "pen", lazy = finger && !frames && !!load(getItem())?.lazy;
    if (!lazy) want();
    if (finger) down = { x: e.clientX, moved: false, lazy };
  });
  const end = () => { down = null; stop(); };
  host.addEventListener("pointerup", end); host.addEventListener("pointercancel", end);
}

// Library videos: GET /api/vstrip/<id>?n=&cap=&v= (made on the server the first time). The fetch reads the
// frame count (X-Strip-Frames) and fills the browser cache; the tile then shows the same URL from it, so no
// picture is held here — only {url, frames} per key.
const MAX_KEPT = 2000;
const kept = new Map();  // key -> Promise<{url, frames} | null>

// 3D models: a turntable of MODEL_STRIP_FRAMES views. The server has no GL, so its GET answers 404 until the page
// has rendered the strip (opts.renderModel) and uploaded it (POST, same path); the tile then shows it from a URL
// with "&m=1" (the 404 must not be the browser's answer for it).
export const MODEL_STRIP_FRAMES = 8;
// No turntable: Gaussian splats (by extension; a splat .ply is found by the render, which then says null — that key
// is remembered in noStrip, so the tile stops asking: no loading mark and no model download on every hover).
const SPLAT_EXTS = new Set([".splat", ".spz", ".ksplat", ".sog"]);
const noStrip = new Set();
export function hasModelStrip(a){ return !!a && a.kind === "model3d" && !SPLAT_EXTS.has(String(a.ext || "").toLowerCase()); }

export function localStripLoader(opts){
  return (a) => {
    if (!a || a.trk || a.status === "missing" || !opts.enabled()) return null;
    if (a.kind === "model3d") return opts.renderModel && hasModelStrip(a) ? modelStrip(a, opts) : null;
    if (a.kind !== "video") return null;
    const n = opts.frames();
    // (e: bumped by Clear — a new URL, so the browser cache cannot answer with the strip just deleted)
    const url = `/api/vstrip/${encodeURIComponent(a.id)}?n=${n}&v=${a.thumb_v || 0}&e=${epoch}&cap=${opts.capMb()}`;
    const key = `${a.id}|${n}|${a.thumb_v || 0}|${epoch}`;
    return {
      key,
      get(){
        let p = kept.get(key);
        if (p) return p;
        p = fetch(url)
          .then((r) => r.ok ? { url, frames: Number(r.headers.get("X-Strip-Frames")) || 0 } : null)
          .catch(() => null);
        p.then((r) => { if (!r && kept.get(key) === p) kept.delete(key); });  // a failure is asked again next hover
        kept.set(key, p);
        if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value);
        return p;
      },
    };
  };
}

function modelStrip(a, opts){
  const id = encodeURIComponent(a.id), cap = opts.capMb();
  const url = `/api/vstrip/${id}?v=${a.thumb_v || 0}&e=${epoch}&cap=${cap}`;
  const key = `${a.id}|m|${a.thumb_v || 0}|${epoch}`;
  if (noStrip.has(key)) return null;
  return {
    key,
    lazy: true,
    get(){
      let p = kept.get(key);
      if (p) return p;
      const make = () => opts.renderModel(a, MODEL_STRIP_FRAMES).then((blob) => {
        if (blob === false) noStrip.add(key);  // a splat .ply, a model that does not load: not asked again
        if (!blob) return null;  // (null: an error / a lost GL context — the next hover tries again)
        // (v: the server refuses the strip if a new thumbnail — a turn — landed while this one was rendered)
        return fetch(`/api/vstrip/${id}?frames=${MODEL_STRIP_FRAMES}&cap=${cap}&v=${a.thumb_v || 0}`, { method: "POST", body: blob })
          .then((r) => r.ok ? { url: url + "&m=1", frames: MODEL_STRIP_FRAMES } : null);
      });
      p = fetch(url)
        .then((r) => r.ok ? { url, frames: Number(r.headers.get("X-Strip-Frames")) || 0 } : r.status === 404 ? make() : null)
        .catch(() => null);
      p.then((r) => { if (!r && kept.get(key) === p) kept.delete(key); });
      kept.set(key, p);
      if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value);
      return p;
    },
  };
}

// Forgets every strip (Settings → Clear): the next hover asks the server again (a new URL: past the browser cache).
let epoch = 0;
export function forgetStrips(){ kept.clear(); noStrip.clear(); epoch++; }
