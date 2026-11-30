// Sight's store for annotate.js: every call the annotator makes to Sight's own server, in one object
// (docs/ARCHITECTURE.md "Annotator store"). annotate.js never builds a Sight URL or calls fetch() for Sight's
// API itself; another host (Coreline, docs/PLAN-coreline.md R2) hands it its own store with the same members.
//
// index.html makes ONE store and gives it to all three annotators (lightbox, board, compare): the write queue
// is one per page and belongs to the first store it sees.
//
// `api(path, opts)` is index.html's api(): JSON in / out, throws on an HTTP error.
import { convertForPlayback } from "./video-playable.js";
import { createDictationUI } from "./dictation.js";

const enc = encodeURIComponent;
const JSON_HDR = { "content-type": "application/json" };
const SHOT_ID = /^[0-9a-f]{16}$/;

// A model's own URL (mediaUrl): a relative file a loader asks for resolves against it (/api/file/<name>).
const FILE_URL_RE = /^(?:https?:\/\/[^/]+)?\/api\/file\/([^?#]+)$/;

// `putSetting(key, value)` is index.html's putSetting() (localStorage + the server's settings).
export function createSightStore({ api, putSetting }){
  // A JSON object kept under one setting key (the 3D turns / saved cameras), read from localStorage.
  const readObj = (key) => JSON.parse(localStorage.getItem(key) || "{}");
  // A row write of the queue (annotate.js obDrain / obBeacon) as a fetch request: [path, options].
  const rowReq = (req) => {
    switch (req.op){
      case "create": return ["/api/annotations", { method: "POST", headers: JSON_HDR, body: JSON.stringify(req.body) }];
      case "patch": return [`/api/annotations/${enc(req.id)}`, { method: "PATCH", headers: JSON_HDR, body: JSON.stringify(req.body) }];
      case "delete": return [`/api/annotations/${enc(req.id)}`, { method: "DELETE" }];
      case "batch": return ["/api/annotations/batch", { method: "POST", headers: JSON_HDR, body: JSON.stringify({ items: req.items }) }];
      default: throw new Error("unknown row write " + req.op);
    }
  };
  // The tracker link ▾ (annotate.js "Trackers"): Sight's server holds the credentials (app/trackers.py).
  const trkHeaders = { "X-Sight": "1" };
  async function trkApi(path, opts = {}){
    const r = await fetch(path, { ...opts, headers: { ...trkHeaders, ...(opts.headers || {}) } });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(j?.detail || j?.errors?.[0]?.title || `HTTP ${r.status}`);
    return j;
  }
  const shotUrl = (id) => `/api/review/shots/${id}`;
  return {
    kind: "sight",
    // Sight's server stores what it is sent (Library: created_at / updated_at are its own); undo restores old stamps.
    mergesOnServer: false,
    // The write queue's localStorage keys: one per window (prefix + window id), plus the single key of 0.87.x.
    // Outside "sight.*" on purpose: hydrateSettings() drops sight.* keys the server lacks.
    queue: { prefix: "sight-annot-outbox:v2:", legacy: ["sight-annot-outbox:v1"] },

    // ---- rows ----
    // The rows of an asset ("asset") or a board ("board"), as the server has them.
    loadRows: (scope, id) => api(`/api/annotations?${scope === "board" ? "board_id" : "asset_id"}=${enc(id)}`),
    // One write of the queue: {op: "create", body} | {op: "patch", id, body} | {op: "delete", id} |
    // {op: "batch", items}. `extra` goes into fetch (signal, keepalive). Resolves to the Response ({ok, status});
    // the queue reads the status (annotate.js obFetch: 4xx other than 408 / 429 = refused for good).
    writeRow: (req, extra) => { const [p, o] = rowReq(req); return fetch(p, { ...o, ...extra }); },

    // ---- the file's review state, versions, the frame rate ----
    setReviewState: (aid, state, author) => api(`/api/assets/${aid}/review-status`, { method: "PUT", headers: JSON_HDR, body: JSON.stringify({ state, author }) }),
    versions: async (aid) => (await api(`/api/assets/${aid}/versions`)).items,
    // The asset's frame rate from its info rows (0: unknown).
    fps: async (asset) => {
      const info = await api(`/api/assets/${asset.id}/info`);
      let fps = 0;
      for (const sec of info.sections || []) for (const row of sec.rows || []){
        if (/frame rate/i.test(row[0] || "")){ const f = parseFloat(row[1]); if (f > 0) fps = f; }
      }
      return fps;
    },
    // The original media (note previews seek it in a hidden <video>); `copy`: the server's playable copy.
    mediaUrl: (aid, opts) => opts?.copy ? `/api/file/${aid}?copy=${Date.now()}` : `/api/file/${aid}`,
    // A clip no browser decoder can show: the server makes a playable copy (video-playable.js). kind "scrub":
    // the short-GOP scrub copy of the video viewer (served at video.scrubUrl).
    convertForPlayback: (aid, onProgress, alive, kind) => convertForPlayback(aid, onProgress, alive, kind),

    // ---- the video viewer (viewers/video.js, video-cache.js, scrub-audio.js; R0b-2) ----
    // Each resolves to the fetch Response (the caller reads it), as the calls did before they moved here.
    video: {
      // The RAM window (SlidingVideoCache): where the playhead is + the budget; signal aborts a stale post.
      focus: (body, signal) => fetch("/api/video/focus", { method: "POST", headers: JSON_HDR, body: JSON.stringify(body), signal }),
      // Drop the windows (gen: the owner's generation, so a late post of an older owner is ignored).
      release: (gen) => fetch("/api/video/focus", { method: "POST", headers: JSON_HDR, body: JSON.stringify({ release: true, gen }) }),
      // The blocks in RAM: one asset id (a snapshot) or a list (a sequence: { files }).
      cache: (aids) => fetch(Array.isArray(aids) ? `/api/video/cache?aids=${aids.map(enc).join(",")}` : `/api/video/cache?aid=${enc(aids)}`),
      // The scrub copy (convertForPlayback kind "scrub" makes it).
      scrubUrl: (aid) => `/api/video/scrub/${aid}`,
      // The sound for scrubbing (Library.start_scrub_audio): its state, a request to make it, a byte range of it.
      scrubAudio: {
        status: (aid) => fetch(`/api/video/scrub-audio?aid=${enc(aid)}`),
        start: (aid) => fetch("/api/video/scrub-audio", { method: "POST", headers: JSON_HDR, body: JSON.stringify({ id: aid }) }),
        range: (aid, rev, b0, b1) => fetch(`/api/video/scrub-audio/${enc(aid)}?rev=${enc(rev)}`, { headers: { Range: `bytes=${b0}-${b1}` } }),
      },
    },

    // ---- the 3D viewer (viewers/model3d.js; R0c) ----
    model: {
      // A URL a model loader asks for (resolved against the model's mediaUrl): a relative file (an FBX's texture,
      // a .gltf's .bin) goes to the sibling resources, which the server looks for beside the model, in the usual
      // texture folders and among the indexed images. Anything else (an asset's own URL, blob:, data:) is kept.
      resUrl: (aid, u) => {
        const m = FILE_URL_RE.exec(u);
        if (!m) return u;
        let rest = m[1];
        try { rest = decodeURIComponent(rest); } catch {}
        return /^[0-9a-f]{16}$/.test(rest) ? u : `/api/model-res/${aid}?name=${enc(rest)}`;
      },
      // A sibling resource by bare name (a USD layer's texture).
      nameUrl: (aid, name) => `/api/model-res/${aid}?name=${enc(name)}`,
      // The optional GLB conversion of a .usdz (app/usdz_convert.py; 404 with a reason, 409 when animated).
      glbUrl: (aid) => `/api/model-glb/${aid}`,
      // Companion textures by file name (the asset's [{slot, id}]); their pictures are mediaUrl(id).
      companions: (aid) => api(`/api/assets/${aid}/companions`),
      // Quarter turns per model (0–3) and saved camera views per model and digit ({p, t, turns}).
      turns: (aid) => { try { return (Number(readObj("sight.v3dRot")[aid]) || 0) & 3; } catch { return 0; } },
      setTurns: (aid, n) => {
        try {
          const m = readObj("sight.v3dRot");
          if (n) m[aid] = n; else delete m[aid];
          putSetting("sight.v3dRot", JSON.stringify(m));
        } catch {}
      },
      cam: (aid, slot) => { let all; try { all = readObj("sight.v3dCams") || {}; } catch { all = {}; } return (all[aid] || {})[slot] || null; },
      setCam: (aid, slot, cam) => {
        try {
          let all;
          try { all = readObj("sight.v3dCams") || {}; } catch { all = {}; }
          (all[aid] ||= {})[slot] = cam;
          putSetting("sight.v3dCams", JSON.stringify(all));
        } catch {}
      },
    },

    // ---- shots (screenshots, attached pictures, reference images) ----
    putShot: (blob, type) => api("/api/review/shots", { method: "POST", headers: { "content-type": type }, body: blob }),
    shotUrl,
    // The picture of a reference image (review-core.js setImageSource): Sight's shot ids only.
    shotSrc: (id) => (SHOT_ID.test(String(id)) ? shotUrl(id) : ""),
    shotBlob: async (id) => (await fetch(shotUrl(id))).blob(),

    // ---- stored note previews (Library.note_previews) ----
    previews: {
      list: (aid) => api(`/api/review/nprev/${enc(aid)}`),
      url: (aid, tok, v) => `/api/review/nprev/${enc(aid)}/${tok}.jpg?v=${enc(v)}`,
      put: (aid, tok, v, blob) => api(`/api/review/nprev/${enc(aid)}/${tok}?v=${enc(v)}`, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: blob }),
      prune: (aid, keep) => api(`/api/review/nprev/${enc(aid)}/prune`, { method: "POST", headers: JSON_HDR, body: JSON.stringify({ keep }) }),
    },

    // ---- exports / import (app/review.py) ----
    // kind: "pdf" | "html" | "zip" (payload = the report) | "package" (payload {asset_id, author, reveal}).
    exportReview: (kind, payload) => api(`/api/review/export/${kind}`, { method: "POST", headers: JSON_HDR, body: JSON.stringify(payload) }),
    // A .srev file's bytes; resolves to the Response (annotate.js reads 404 = the media is not in the library).
    importReview: (body, opts) => fetch("/api/review/import" + (opts?.restore ? `?restore=1&before=${Number.isFinite(opts.before) ? opts.before : ""}` : ""), { method: "POST", body }),

    // ---- the tracker link ▾ (docs/ARCHITECTURE.md "Tracker adapters") ----
    trackers: {
      // `p` is relative to the tracker key: "status", "link/<asset id>".
      api: (key, p, opts) => trkApi(`/api/trackers/${enc(key)}/${p}`, opts),
      rows: (aid) => trkApi(`/api/annotations?asset_id=${aid}&deleted=1`),  // with tombstones
      importPackage: (pkg) => trkApi("/api/review/import", { method: "POST", body: JSON.stringify(pkg) }),
    },

    // ---- dictation (dictation.js; the speech-to-text service is Sight's /api/stt) ----
    dictation: (opts) => createDictationUI(opts),
  };
}
