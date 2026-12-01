// A tracker project's media entities (ShotGrid Versions, …) as an item source for the library grid
// (docs/PLAN-trackers.md stages 3a, 5b). Tracker-neutral: it talks to the tracker only through its adapter
// (trackers-core.js lists the interface) and Sight's generic routes /api/trackers/<tracker key>/…. The grid, its tiles,
// selection, keys and lightbox stay the library's (index.html); this module gives it:
//   - while a project is open: the entity-type buttons in the main top bar (left of the search), the entity / status
//     selects in the Filter menu (a section under the conditions), the tile fields in Display options (no bar of its
//     own; reading the project again is Force rescan on the tracker's / project's sidebar row, as for a folder source),
//   - pages of records mapped to grid items {id: "trk:<id>", trk: record, name, kind: "trkmedia", has_thumb},
//   - each tile's caption lines (the fields the user ticked in Display options, read from the tracker's schema),
//   - the filmstrip scrub on a tile (pointer over it / a finger dragged sideways),
//   - opening one: Sight's server downloads its viewable media into the tracker's media cache (a library file), the
//     review is linked to it (per tracker key), and the real file opens in the lightbox.
// The name filter is the top search box. ES module, imported by index.html; one source per tracker (key).

import { applyDelta, appendPage, retiredIds, watermark } from "/static/tracker-view.js";

const SF = () => globalThis.SightFilter;
export const TRK_PAGE = 100;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// a per-site setting (0.110: several sites of one kind): "<the kind's name>@<host>", read falling back to the kind's
// own name (what Sight kept before 0.110)
const readSite = (A, name, host, d) => {
  try { const v = JSON.parse(globalThis.SightTrackers.readStored((k) => localStorage.getItem(k), A, name, undefined, host) || "null"); return v == null ? d : v; } catch { return d; }
};

// opts: { adapter, tracker: {kind, key, site, host}, seg: the top bar's element for the type buttons, putSetting(k, v),
//         onChange(what) — the filter or the fields changed (the grid reloads / repaints) }
export function createTrackerSource(opts){
  const A = opts.adapter, T = opts.tracker;
  const base = `/api/trackers/${encodeURIComponent(T.key)}`;
  const client = () => A.serverClient(T.site, T.key);
  const TS = globalThis.SightTrackers;
  const FIELDS_KEY = TS.storeName(A, "fields", undefined, T.host), FILTER_KEY = TS.storeName(A, "filter", undefined, T.host), WHERE_KEY = TS.storeName(A, "where", undefined, T.host);
  let project = null, fieldsAll = null, entSeq = 0;
  let fields = readSite(A, "fields", T.host, null);
  if (!Array.isArray(fields)) fields = A.defaultTileFields.slice();
  const filter = Object.assign({ type: "", entity: "", status: "", q: "" }, readSite(A, "filter", T.host, {}));
  filter.entity = "";
  const statuses = new Set();
  // the filter builder's conditions on the media entity's fields (Filter ▾ in the top bar), sent with every page
  let where = SF().sanitize(readSite(A, "where", T.host, null));
  let smart = null;   // a tracker smart collection's rule in effect instead of `where` (stage 3c; null: the free conditions)
  let fieldsPromise = null;
  const loadFields = () => fieldsAll ? Promise.resolve(fieldsAll)
    : (fieldsPromise = fieldsPromise || A.mediaFields(client()).then((f) => { fieldsAll = f; return f; }).finally(() => { fieldsPromise = null; }));

  // The quick type filter: segment buttons in the main top bar, left of the search (opts.seg, shared by every
  // tracker's source: the one opening a project binds it to itself).
  const seg = opts.seg;
  let ent = null, stat = null;   // the Filter menu's context selects while it is open (mountContext)
  let entList = null;            // {k: "<project>|<type>", list | null, err} — the entities of the type picked
  const saveFilter = () => opts.putSetting(FILTER_KEY, JSON.stringify({ type: filter.type, status: filter.status }));
  const paintSeg = () => seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.t === filter.type));
  function bindSeg(){
    seg.innerHTML = A.entityTypes.map(([t, l]) => `<button type="button" data-t="${esc(t)}">${esc(l)}</button>`).join("");
    seg.querySelectorAll("button").forEach((b) => { b.onclick = () => {
      if (filter.type === b.dataset.t) return;
      filter.type = b.dataset.t; filter.entity = ""; saveFilter(); paintSeg(); loadEntities(); opts.onChange("filter");
    }; });
  }

  const fillSel = (sel, items, cur, any) => {
    sel.innerHTML = `<option value="">${esc(any)}</option>` + items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
    sel.value = items.some(([v]) => String(v) === String(cur)) ? String(cur) : "";
  };
  const live = (el) => el && el.isConnected;
  const paintStatuses = () => {
    if (filter.status) statuses.add(filter.status);   // the status filtered on shows even when no record has it
    if (live(stat)) fillSel(stat, [...statuses].sort().map((s) => [s, s]), filter.status, "Any status");
  };
  const typeLabel = () => (A.entityTypes.find(([t]) => t === filter.type) || [, filter.type])[1];
  const paintEnt = () => {
    if (!live(ent)) return;
    ent.parentElement.hidden = !filter.type;
    if (!filter.type) return;
    ent.parentElement.querySelector("span").textContent = typeLabel();
    const k = `${project && project.id}|${filter.type}`;
    if (!entList || entList.k !== k || (!entList.list && !entList.err)){ fillSel(ent, [], "", "Loading…"); return; }
    if (entList.err){ fillSel(ent, [], "", entList.err); return; }
    fillSel(ent, entList.list.map((x) => [x.id, x.name]), filter.entity, "Every " + filter.type.toLowerCase());
  };
  async function loadEntities(){
    const my = ++entSeq;   // (a slower answer for another type / project lands nowhere)
    if (!filter.type || !project){ entList = null; paintEnt(); return; }
    const k = `${project.id}|${filter.type}`;
    entList = { k, list: null, err: "" };
    paintEnt();
    try {
      const list = await A.entities(client(), project.id, filter.type);
      if (my !== entSeq) return;
      entList = { k, list, err: "" };
      if (filter.entity && !list.some((x) => String(x.id) === String(filter.entity))){
        filter.entity = ""; paintEnt(); opts.onChange("filter");   // (the entity picked is gone: the list and the Filter count follow)
        return;
      }
    } catch (e){ if (my === entSeq) entList = { k, list: null, err: e.message }; }
    paintEnt();
  }

  // ---- the Filter menu's context section (under the conditions): the entity of the type picked, the status
  function mountContext(host){
    host.innerHTML = `<label class="trk-ctx-ent" hidden><span></span><select aria-label="Entity"></select></label>
      <label class="trk-ctx-stat"><span>Status</span><select aria-label="Status"></select></label>`;
    ent = host.querySelector(".trk-ctx-ent select"); stat = host.querySelector(".trk-ctx-stat select");
    ent.onchange = () => { filter.entity = ent.value; opts.onChange("filter"); };
    stat.onchange = () => { filter.status = stat.value; saveFilter(); opts.onChange("filter"); };
    paintEnt(); paintStatuses();
  }

  // ---- Display options while a project is open: which fields the tiles show (rendered into the menu's host).
  // alive(): the caller's "this menu still shows this source's fields" — a late schema answer must not land in the
  // library's Display options or another tracker's (the host is a permanent element). host._trkRepaint repaints the
  // ticks keeping the search typed (a reset while it is open).
  let fieldsMount = 0;
  async function mountFields(host, alive){
    const my = ++fieldsMount, still = () => my === fieldsMount && (!alive || alive());
    host._trkRepaint = null;
    host.innerHTML = `<div class="trk-fhint"><span class="ld">Loading fields…</span></div>`;
    try { await loadFields(); }
    catch (err){ if (still()) host.innerHTML = `<div class="trk-fhint">${esc(err.message)}</div>`; return; }
    if (!still()) return;
    host.innerHTML = `<div class="trk-ffind"><input type="search" placeholder="Find a field…" spellcheck="false" aria-label="Find a field"></div><div class="trk-flist"></div>`;
    const find = host.querySelector("input"), list = host.querySelector(".trk-flist");
    const paint = () => {
      const t = find.value.toLowerCase();
      list.innerHTML = fieldsAll.filter((f) => !t || f.label.toLowerCase().includes(t) || f.name.toLowerCase().includes(t))
        .map((f) => `<label><input type="checkbox" data-f="${esc(f.name)}" ${fields.includes(f.name) ? "checked" : ""}> ${esc(f.label)} <small>${esc(f.name)}</small></label>`).join("");
    };
    find.addEventListener("input", paint);
    list.addEventListener("change", (e) => {
      const c = e.target.closest("[data-f]");
      if (!c) return;
      const n = c.dataset.f;
      fields = c.checked ? fields.concat(fields.includes(n) ? [] : [n]) : fields.filter((x) => x !== n);
      setFields();
    });
    host._trkRepaint = paint;
    paint();
  }
  // The schema's fields as the builder's; a status field with no listed choices offers the statuses seen so far and
  // the ones the conditions name (a status filtered out never shows on a record, yet its condition must hold).
  function filterFields(){
    return fieldsAll ? A.filterFields(fieldsAll, { seen: { [A.statusField]: statuses }, tree: smart || where }) : null;
  }
  function setFields(){
    opts.putSetting(FIELDS_KEY, JSON.stringify(fields));
    opts.onChange("fields");
  }
  const thumb = (rec, pic) => `${base}/thumb/${encodeURIComponent(A.recordId(rec))}?${pic ? "pic=" + pic + "&" : ""}u=${encodeURIComponent(A.recordStamp(rec))}`;

  // One view per project + filter (not per ticked fields: a new field is read onto the rows we have).
  // Kept in memory and in the browser (IndexedDB), so coming back paints before the site answers.
  const mem = new Map();
  const VIEW_DB = "sight-tracker-views", VIEW_STORE = "views";
  let viewDb = null;
  function openViews(){
    if (viewDb) return viewDb;
    if (typeof indexedDB === "undefined") return Promise.resolve(null);
    viewDb = new Promise((ok, no) => {
      const req = indexedDB.open(VIEW_DB, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(VIEW_STORE)) req.result.createObjectStore(VIEW_STORE); };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => no(req.error);
    }).catch(() => null);
    return viewDb;
  }
  async function viewGet(k){
    try {
      const db = await openViews();
      if (!db) return null;
      return await new Promise((ok) => {
        const q = db.transaction(VIEW_STORE, "readonly").objectStore(VIEW_STORE).get(k);
        q.onsuccess = () => ok(q.result || null);
        q.onerror = () => ok(null);
      });
    } catch { return null; }
  }
  function viewPut(k, v){
    const packed = { records: v.records, more: !!v.more, page: v.page || 0 };
    mem.set(k, packed);
    openViews().then((db) => {
      if (!db) return;
      try {
        const q = db.transaction(VIEW_STORE, "readwrite").objectStore(VIEW_STORE).put(packed, k);
        q.onerror = () => {};
      } catch { /* the memory copy still serves this session */ }
    }, () => {});
    return packed;
  }
  function viewKey(){
    if (!project) return "";
    return JSON.stringify([T.key, String(project.id), filter.type || "", filter.entity || "", filter.status || "", filter.q || "", smart || where]);
  }
  // The view a read belongs to, taken before the first await. A later click (another project, another
  // type) must not retarget this read: the rows would land in the wrong cache, or the new view's.
  function viewSnap(){
    if (!project) return null;
    const w = smart || where;
    return {
      k: viewKey(), projectId: project.id, where: w, fields: fields.slice(),
      filter: { type: filter.type || "", entity: filter.entity || "", status: filter.status || "", q: filter.q || "" },
    };
  }
  // One chain per view, so a delta and the next page of the same view cannot overwrite each other.
  // Another view has its own chain and does not wait on this one.
  const viewChains = new Map();
  function enqueueKey(k, fn){
    const prev = viewChains.get(k) || Promise.resolve();
    const run = prev.then(fn, fn);
    viewChains.set(k, run.then(() => {}, () => {}));
    return run;
  }
  function asItems(v){ return { items: v.records.map(toItem), more: !!v.more, page: v.page || 0 }; }
  function noteStatuses(vs){
    vs.forEach((rec) => { const s = rec[A.statusField]; if (s && typeof s === "string" && !statuses.has(s)){ statuses.add(s); paintStatuses(); } });
  }
  function condOf(w){
    return w.c.length && fieldsAll ? A.toConditions(w, A.filterFields(fieldsAll, { seen: { [A.statusField]: statuses }, tree: w })) : null;
  }
  async function onePage(snap, n, extra){
    const w = snap.where;
    if ((w.c.length || (extra && extra.ids)) && !fieldsAll){ await loadFields(); if (viewKey() === snap.k) opts.onChange("labels"); }
    const cond = extra && extra.ids ? null : condOf(w);
    const vs = await A.browse(client(), Object.assign({ project: snap.projectId }, snap.filter, extra || {}), snap.fields, n, TRK_PAGE, cond);
    if (viewKey() === snap.k) noteStatuses(vs);
    return vs;
  }
  // Every page of a "changed since" read. A quiet project is one short answer.
  async function collect(snap, extra){
    const out = [];
    for (let n = 1; n < 50; n++){
      const vs = await onePage(snap, n, extra);
      out.push(...vs);
      if (vs.length < TRK_PAGE) break;
    }
    return out;
  }
  async function collectRetired(snap, since){
    if (typeof A.browseRetired !== "function") return [];
    const w = snap.where;
    if (w.c.length && !fieldsAll) await loadFields();
    const cond = condOf(w);
    const out = [];
    for (let n = 1; n < 50; n++){
      const vs = await A.browseRetired(client(), Object.assign({ project: snap.projectId, since }, snap.filter), snap.fields, n, TRK_PAGE, cond);
      out.push(...vs);
      if (vs.length < TRK_PAGE) break;
    }
    return out;
  }
  async function loadView(snap){
    if (mem.has(snap.k)) return mem.get(snap.k);
    const stored = await viewGet(snap.k);
    if (mem.has(snap.k)) return mem.get(snap.k);
    if (!stored || !Array.isArray(stored.records)) return null;
    const v = { records: stored.records, more: !!stored.more, page: stored.page || 0 };
    mem.set(snap.k, v);
    return v;
  }
  async function syncSnap(snap){
    const k = snap.k;
    const had = await loadView(snap);
    const v = had || { records: [], more: true, page: 0 };
    const idOf = (r) => A.recordId(r), stampOf = (r) => String(A.recordStamp(r) || ""), timeOf = (r) => A.recordTime(r) || 0;
    const since = v.records.length ? watermark(v.records, stampOf) : "";
    if (v.records.length && since){
      let ups = [];
      try { ups = await collect(snap, { since }); }
      catch (e){
        if (e && e.status === 400) return asItems(mem.get(k) || v);   // this site has no "changed since" filter: keep what we have
        throw e;
      }
      let gone = [];
      try { gone = retiredIds(ups, await collectRetired(snap, since), idOf); }
      catch { /* no retired query: a deleted row stays until it can be told apart */ }
      const cur = mem.get(k) || v;
      const next = applyDelta(cur, { upserts: ups, removed: gone }, idOf, stampOf, timeOf);
      return asItems(next.changed ? viewPut(k, next) : cur);
    }
    if (v.records.length) return asItems(mem.get(k) || v);
    const next = appendPage({ records: [], more: true, page: 0 }, await onePage(snap, 1), TRK_PAGE, idOf);
    return asItems(viewPut(k, next));
  }
  // Force rescan: the first page read again, the stored view replaced (later pages come back as the grid scrolls)
  async function reloadSnap(snap){
    const idOf = (r) => A.recordId(r);
    const next = appendPage({ records: [], more: true, page: 0 }, await onePage(snap, 1), TRK_PAGE, idOf);
    return asItems(viewPut(snap.k, next));
  }
  async function moreSnap(snap){
    const v = await loadView(snap);
    if (!v || !v.more) return v ? asItems(v) : null;
    const idOf = (r) => A.recordId(r);
    const next = appendPage(v, await onePage(snap, v.page + 1), TRK_PAGE, idOf);
    return asItems(viewPut(snap.k, next));
  }
  async function fieldsSnap(snap){
    const v = mem.get(snap.k);
    if (!v) return null;
    const idOf = (r) => A.recordId(r), stampOf = (r) => String(A.recordStamp(r) || ""), timeOf = (r) => A.recordTime(r) || 0;
    const need = v.records.filter((r) => snap.fields.some((f) => !(f in r)));
    if (!need.length) return asItems(v);
    const got = [];
    for (let i = 0; i < need.length; i += TRK_PAGE){
      const ids = need.slice(i, i + TRK_PAGE).map(idOf);
      got.push(...await onePage(snap, 1, { ids }));
    }
    const cur = mem.get(snap.k) || v;
    const next = applyDelta(cur, { upserts: got, removed: [] }, idOf, stampOf, timeOf);
    return asItems(next.changed ? viewPut(snap.k, next) : cur);
  }

  // the tiles' review chips (see "the tiles' review chips" below): the local half (Map record id -> {notes (each with
  // its link's sync state as state), assets, looseBy}, kept on screen while a newer read is under way: localStale), the
  // tracker half per record (remote: id -> [{key, open}], kept while it is read again), asked: id -> the read that owns it
  const rv = { lseq: 0, local: null, localStale: true, localP: null, gen: 0, remote: new Map(), asked: new Map(), settings: null, loose: new Map(), sig: new Map(), reask: new Set(), resetGen: 0 };
  return {
    adapter: A, tracker: T,
    // a source replaced by another for its tracker key (nothing of its own to let go of now; kept for the callers)
    dispose(){},
    get project(){ return project; },
    get query(){ return filter.q; },
    setQuery(v){ filter.q = String(v || "").trim(); },
    // A project opens: its own entities / statuses (the shared type buttons are bound to this source).
    async open(p){
      if (!project || project.id !== p.id){ filter.entity = ""; statuses.clear(); entList = null; }
      project = p;
      bindSeg();
      paintSeg(); paintStatuses();
      if (!fieldsAll) loadFields().then(() => opts.onChange("labels"), () => {});   // the inspector's field names
      await loadEntities();
    },
    // The Filter menu's section under the conditions (entity of the type picked, status), and how many of them are set.
    mountContext,
    get contextCount(){ return (filter.entity ? 1 : 0) + (filter.status ? 1 : 0); },
    // Display options: the tile fields (a search and a checkbox per schema field) into `host`; back to the defaults.
    mountFields,
    resetFields(){ fields = A.defaultTileFields.slice(); setFields(); },
    // The filter builder: the fields it offers (null until read), the conditions, and setting them.
    filterFields,
    loadFilterFields(){ return loadFields().then(filterFields); },
    // (while a smart collection is on, its rule: the builder edits that one; the caller stores it with the collection)
    get where(){ return smart || where; },
    setWhere(t){
      if (smart){ smart = SF().sanitize(t); return; }
      where = SF().sanitize(t); opts.putSetting(WHERE_KEY, JSON.stringify(where));
    },
    get smartOn(){ return !!smart; },
    setSmart(t){ smart = t ? SF().sanitize(t) : null; },
    // What this project + filter already has, from this session (null until warm() has read the browser store).
    peek(){ const v = mem.get(viewKey()); return v ? asItems(v) : null; },
    // The browser store, so switching back to a project paints before the site answers.
    // Queued ahead of sync() when both are started together, so the stored rows are in memory first.
    warm(){
      const snap = viewSnap();
      if (!snap) return Promise.resolve(null);
      return enqueueKey(snap.k, async () => {
        if (!mem.has(snap.k)){
          const stored = await viewGet(snap.k);
          if (!mem.has(snap.k) && stored && Array.isArray(stored.records)) mem.set(snap.k, { records: stored.records, more: !!stored.more, page: stored.page || 0 });
        }
        const v = mem.get(snap.k);
        return v ? asItems(v) : null;
      });
    },
    // First visit of a view: one page. A view we already have: only rows changed since its newest stamp,
    // merged by id (Coreline's delta). The rows on screen stay until this returns.
    sync(){
      const snap = viewSnap();
      if (!snap) return Promise.resolve({ items: [], more: false, page: 0 });
      return enqueueKey(snap.k, () => syncSnap(snap));
    },
    // Force rescan: the view read afresh from its first page (sync() asks only for the rows changed since).
    reload(){
      const snap = viewSnap();
      if (!snap) return Promise.resolve({ items: [], more: false, page: 0 });
      return enqueueKey(snap.k, () => reloadSnap(snap));
    },
    // A record the tracker said is deleted, out of this view now (a "changed since" read sees a deletion only where
    // the site reports retired rows).
    drop(a){
      const snap = viewSnap();
      if (!snap) return Promise.resolve(null);
      return enqueueKey(snap.k, async () => {
        const v = await loadView(snap);
        if (!v) return null;
        const idOf = (r) => A.recordId(r), stampOf = (r) => String(A.recordStamp(r) || ""), timeOf = (r) => A.recordTime(r) || 0;
        const next = applyDelta(v, { upserts: [], removed: [idOf(a.trk)] }, idOf, stampOf, timeOf);
        return asItems(next.changed ? viewPut(snap.k, next) : v);
      });
    },
    // The following page, stored with the ones already shown. Nothing already stored is asked for again.
    more(){
      const snap = viewSnap();
      if (!snap) return Promise.resolve({ items: [], more: false, page: 0 });
      return enqueueKey(snap.k, () => moreSnap(snap));
    },
    // Fields ticked after the rows were stored: read those fields for the rows we have, and merge them in.
    fillFields(){
      const snap = viewSnap();
      if (!snap) return Promise.resolve(null);
      return enqueueKey(snap.k, () => fieldsSnap(snap));
    },
    // One page of records (1-based) as grid items; `more` = there may be further pages.
    async page(n){
      const w = smart || where;
      if (w.c.length && !fieldsAll){ await loadFields(); opts.onChange("labels"); }   // a condition needs its field's type (an error shows)
      const cond = w.c.length ? A.toConditions(w, filterFields()) : null;
      const vs = await A.browse(client(), Object.assign({ project: project.id }, filter), fields, n, TRK_PAGE, cond);
      vs.forEach((v) => { const s = v[A.statusField]; if (s && typeof s === "string" && !statuses.has(s)){ statuses.add(s); paintStatuses(); } });
      return { items: vs.map(toItem), more: vs.length === TRK_PAGE };
    },
    // a field the loaded records lack: the grid loads again
    needsReload(items){ const v = items.find((x) => x.trk)?.trk; return !!v && fields.some((f) => !(f in v)); },
    caption(a){
      const lines = fields.map((f) => A.fmtField(a.trk, f)).filter(Boolean);
      return lines.length ? lines : [A.recordName(a.trk)];
    },
    // The inspector's rows for one record: the ticked fields first, then whatever else was read.
    details(a){
      const v = a.trk, label = (k) => (fieldsAll || []).find((f) => f.name === k)?.label || k;
      const keys = fields.concat(Object.keys(v).filter((k) => !fields.includes(k) && !A.hiddenDetailFields.includes(k)));
      return keys.map((k) => [label(k), A.fmtField(v, k)]).filter(([, x]) => x);
    },
    thumbUrl(a){ return thumb(a.trk, ""); },
    // Filmstrip on a tile's picture host: fetched on the first hover / touch, then the frame under the pointer.
    bindFilmstrip(card, host, getItem){
      let strip = null, fs = null, frames = 0, down = null, forId = "";
      const want = () => {
        const a = getItem();
        if (!a || !a.trk || !A.hasFilmstrip(a.trk)) return;
        if (fs && forId === a.id) return;
        forId = a.id; frames = 0;
        if (!strip){ strip = document.createElement("div"); strip.className = "trk-strip"; }
        if (strip.parentNode !== host) host.appendChild(strip);
        strip.style.backgroundImage = "";
        fs = new Image();
        const img = fs;
        img.onload = () => { if (fs !== img) return; frames = A.filmstripFrames(img.naturalWidth); if (frames > 1){ strip.style.backgroundImage = `url("${img.src}")`; strip.style.aspectRatio = `${img.naturalWidth / frames} / ${img.naturalHeight}`; } };
        img.src = thumb(a.trk, "filmstrip");
      };
      const scrub = (x) => {
        if (frames < 2 || !strip) return;
        const r = host.getBoundingClientRect(), c = A.filmstripCss(frames, (x - r.left) / Math.max(1, r.width));
        strip.style.backgroundSize = c.size; strip.style.backgroundPosition = c.pos;
        card.classList.add("trk-scrub");
      };
      const stop = () => card.classList.remove("trk-scrub");
      host.addEventListener("pointerenter", want);
      host.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse" || e.pointerType === "pen"){ want(); scrub(e.clientX); }
        else if (down && Math.abs(e.clientX - down.x) > 8){ down.moved = true; scrub(e.clientX); }
      });
      host.addEventListener("pointerleave", stop);
      host.addEventListener("pointerdown", (e) => { want(); if (e.pointerType === "touch") down = { x: e.clientX, moved: false }; });
      const end = () => { down = null; stop(); };
      host.addEventListener("pointerup", end); host.addEventListener("pointercancel", end);
    },
    // Opens a record: {asset, record} once its media is a library file and its review is linked (to this tracker).
    // check: confirm the cached copy only — {stale: true} when a download is needed (nothing downloaded yet).
    async open1(a, check){
      const id = A.recordId(a.trk);
      const r = await fetch(`${base}/open/${encodeURIComponent(id)}${check ? "?check=1" : ""}`, { method: "POST", headers: { "X-Sight": "1" } });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw Object.assign(new Error(j?.errors?.[0]?.title || `HTTP ${r.status}`), { gone: !!j?.gone });
      if (j.stale) return { stale: true };
      const rec = j.record || j.version;
      const link = A.linkOf(A.siteHost(T.site), rec);   // (the same host as the review panel's links: no re-link, no lost sync state)
      const cur = await (await fetch(`${base}/link/${encodeURIComponent(j.asset.id)}`)).json().catch(() => null);
      // a new link starts a fresh sync state; the same record keeps it
      if (!cur?.link || String(A.linkId(cur.link)) !== String(id) || cur.link.site !== link.site){
        await fetch(`${base}/link/${encodeURIComponent(j.asset.id)}`, { method: "PUT", headers: { "content-type": "application/json", "X-Sight": "1" }, body: JSON.stringify({ link }) });
      }
      return { asset: j.asset, record: rec, fresh: !!j.fresh };
    },
    // The file an earlier open left in the media cache (no tracker call), or null.
    async local1(a){
      const r = await fetch(`${base}/local/${encodeURIComponent(A.recordId(a.trk))}`, { method: "POST", headers: { "X-Sight": "1" } });
      return r.ok ? (await r.json().catch(() => null))?.asset || null : null;
    },
    // ---- the tiles' review chips (open notes, drawings not in a note), as the library's tiles have them, but for the
    // record as the tracker sees it merged with the local copy's review:
    //   open  = the record's open notes on the tracker (adapter.openNotes) + the local copies' open notes that are not
    //           on the tracker yet (adapter.noteKey null, or a key the tracker does not list; one key counted once across
    //           the files linked to the record; noteKey false = a copy of a tracker note another file holds: never). A
    //           note the tracker has counts as the tracker has it (closed here, not synced yet: still open there).
    //   loose = the local copies' drawings not in a note (only local: on a tracker every drawing belongs to a note).
    // The local half is one read for every linked file of this tracker (/reviews); the tracker half is asked for the
    // tiles painted (reviewsLoad). Both stay on screen while they are read again (no flicker), pending() asks the read.
    // reviewsReset(scope): the local half is read again; scope true = the tracker half of every record too (Force
    // rescan, a project opened); {asset, record?, tracker?}: a local file's review changed — the tracker half of its
    // record(s) is read again when its notes changed (seen once the local half is back) or `tracker` (a sync ran).
    // looseLive(asset, n): a file's loose-drawing count ahead of its save (annotate.js onLooseDrawings), kept until a
    // local read agrees — as the library's tiles do (index.html looseLive).
    // chips(a) -> {open, loose} | null (nothing read yet). An adapter without openNotes gives the local half only.
    reviewsReset(scope){
      rv.lseq++; rv.localStale = true; rv.localP = null;
      if (scope === true){ rv.gen++; rv.remote.clear(); rv.asked.clear(); rv.settings = null; rv.sig.clear(); return; }
      if (scope && scope.tracker){
        const ids = new Set();
        if (scope.record != null) ids.add(String(scope.record));
        if (scope.asset && rv.local) rv.local.forEach((L, id) => { if (L.assets.has(scope.asset)) ids.add(id); });
        ids.forEach((id) => rv.asked.delete(id));   // (asked again; the answer kept meanwhile)
        if (scope.asset) rv.reask.add(scope.asset); // (linked only now: found once the local half is back)
        rv.resetGen = rv.gen;                       // (a read asked after this is fresh enough)
      }
    },
    looseLive(asset, n){ rv.loose.set(asset, n); },
    pending(a){ return !rv.local || rv.localStale || (!!A.openNotes && !rv.asked.has(String(A.recordId(a.trk)))); },
    async reviewsLoad(items){
      const need = A.openNotes ? [...new Set(items.filter((a) => a && a.trk).map((a) => String(A.recordId(a.trk))))].filter((id) => !rv.asked.has(id)) : [];
      const gen = ++rv.gen;
      need.forEach((id) => rv.asked.set(id, gen));
      let local = null;
      if (!rv.local || rv.localStale){
        const my = rv.lseq, before = gen;   // (a tracker read asked by this call or later is not older than these notes)
        local = rv.localP = rv.localP || fetch(`${base}/reviews`).then((r) => r.ok ? r.json() : null).catch(() => null)
          .then((j) => {
            if (my !== rv.lseq) return;
            rv.localStale = false; rv.localP = null;
            // failed: the map kept (else an empty one) until the next reset — no retry on every paint
            if (!j){ rv.local = rv.local || new Map(); return; }
            rv.local = indexLocal(j.items || []);
            // a record whose local notes changed (added, resolved, sent: their keys), or whose file a sync just ran on:
            // its tracker half is read again — unless a read was asked since (it is fresh already)
            const old = (id, limit) => { const g = rv.asked.get(id); return g !== undefined && g < limit; };
            rv.local.forEach((L, id) => {
              const s = L.notes.map((n) => n.id + ":" + (n.open ? 1 : 0) + ":" + A.noteKey?.(n, n.state, A.siteHost(T.site))).sort().join(",");
              if (rv.sig.has(id) && rv.sig.get(id) !== s && old(id, before)) rv.asked.delete(id);
              else if ([...L.assets].some((x) => rv.reask.has(x)) && old(id, rv.resetGen + 1)) rv.asked.delete(id);
              rv.sig.set(id, s);
            });
            rv.reask.clear();
          });
      }
      let remote = null;
      if (need.length){
        remote = (async () => {
          let got = null;
          try {
            rv.settings = rv.settings || fetch(`${base}/status`).then((r) => r.ok ? r.json() : {}).catch(() => ({}));
            got = await A.openNotes(client(), need, { settings: await rv.settings });
          } catch {}
          // only for the ids this read still owns (a reset since, or a newer read of them: theirs). Failed, or a record
          // the tracker answered nothing for: stays asked — the answer kept from before, else the local half only,
          // until a reset (no retry on every paint while the tracker is down)
          if (got) got.forEach((list, id) => { if (rv.asked.get(String(id)) === gen) rv.remote.set(String(id), list); });
        })();
      }
      await Promise.all([local, remote]);
    },
    chips(a){
      const id = String(A.recordId(a.trk)), R = rv.remote.get(id), L = rv.local && rv.local.get(id);
      if (!rv.local && !R) return null;
      const open = TS.openCount(A, R || null, L ? L.notes : [], A.siteHost(T.site));
      let loose = 0;
      if (L) L.assets.forEach((aid) => { loose += rv.loose.has(aid) ? rv.loose.get(aid) : L.looseBy.get(aid) || 0; });
      return { open, loose };
    },
    // A file's link to this tracker dropped (a record deleted there whose local copy is kept).
    async unlink1(assetId){
      const r = await fetch(`${base}/link/${encodeURIComponent(assetId)}`, { method: "DELETE", headers: { "X-Sight": "1" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
    },
    // A record deleted on the tracker: its cached file, library entry and link go.
    async forget1(a){
      const r = await fetch(`${base}/forget/${encodeURIComponent(A.recordId(a.trk))}`, { method: "POST", headers: { "X-Sight": "1" } });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.errors?.[0]?.title || `HTTP ${r.status}`);
    },
  };

  function indexLocal(items){
    const m = new Map();
    items.forEach((x) => {
      const id = x && x.link ? A.linkId(x.link) : null;
      if (id == null) return;
      const k = String(id), cur = m.get(k);
      // (two local files linked to one record: both reviews count)
      const notes = (x.notes || []).map((n) => ({ ...n, state: x.state })), n = x.loose || 0;
      if (rv.loose.get(x.asset) === n) rv.loose.delete(x.asset);   // (the save landed: the live count is not needed)
      if (cur){ cur.notes = cur.notes.concat(notes); cur.assets.add(x.asset); cur.looseBy.set(x.asset, n); }
      else m.set(k, { notes, assets: new Set([x.asset]), looseBy: new Map([[x.asset, n]]) });
    });
    return m;
  }

  function toItem(v){
    return { id: "trk:" + A.recordId(v), trk: v, name: A.recordName(v), kind: "trkmedia", trkVideo: A.isVideo(v), has_thumb: 1, status: "ready",
      mtime: A.recordTime(v) / 1000 || null, width: null, height: null, size: null, ext: "" };
  }
}
