# Architecture (stable facts)

For "what changed lately" see `RECENT.md`. Update this file only when something here stops being true.

## Layout

```
Sight.py                 launcher (venv bootstrap, window, port); --dev / SIGHT_DEV=1 = developer mode
app/splash_win.py        Windows launch splash (out-of-process, stdlib ctypes) + its start/close helpers; app/splash.png = its picture
app/server.py            HTTP API + UI server; routes are closures inside build_app(lib, settings, dev)
app/web.py               FastAPI-shaped router on plain Starlette (@app.get on plain functions; see below)
app/library.py           Library class: SQLite (WAL) at <SIGHT_HOME>/library.db, scanning, thumbs, CRUD
app/fileinfo.py          per-type file details for the lightbox info overlay (GET /api/assets/{id}/info)
app/trackers.py          the tracker-neutral layer: tracker keys, the adapter interface, the registry (Trackers) — see "Tracker adapters"
app/shotgrid.py          the ShotGrid adapter, server side: shotgrid.json (key never read back), token, …/fetch pass-through (docs/SHOTGRID.md)
app/coreline.py          the Coreline adapter, server side: coreline.json (API key never read back), …/fetch pass-through, thumbnails / scrub filmstrip / media download through signed URLs (docs/CORELINE.md)
app/review.py            review sessions: screenshot files, PDF report (PyMuPDF Story), .srev package,
                         HTML page for reviewers without Sight
app/settings.py          settings.json store (UI prefs) + defaults
app/version.py           APP_VERSION (single source; exposed in /api/state as "version")
app/static/index.html    the whole UI: one inline <script type="module"> (no build step)
app/static/canvas.js     the Canvas (board) view — ES module imported by index.html
app/static/annotate.js   lightbox annotations + review notes panel — ES module imported by index.html
app/static/review-core.js  drawing primitives + merge rules shared with the HTML page / mobile app (docs/FORMAT.md)
app/static/filmstrip.js  the filmstrip scrub on a library tile (bindFilmstrip, stripCss), shared by local videos (localStripLoader → /api/vstrip) and tracker records (tracker-source.js)
app/static/tracker-source.js  a tracker project's media entities (ShotGrid Versions) as an item source of the library grid: entity-type buttons in the top bar (`#trkSeg`), the Filter menu's entity / status section (`mountContext`), Display options' tile fields (`mountFields`), filmstrip, open as a library file (through the adapter)
app/static/trackers-core.js  the client tracker registry (SightTrackers: keys, adapter lookup) + the client adapter interface; also the phone's (core/)
app/static/filter-core.js  the filter builder (Filter ▾): model, the library wire form, the UI (SightFilter) — a tracker's fields / conditions come from its adapter; also the phone's (core/)
app/static/shotgrid-core.js  ShotGrid REST client + two-way sync of a review with a Version + the ShotGrid client adapter (SightShotGrid.adapter), shared with the phone app (docs/SHOTGRID.md)
app/static/coreline-core.js  the Coreline client adapter (SightCoreline.adapter): browse Versions, link a file field, sync review rows (pull → import, push → Coreline's merge API) — Sight only (docs/CORELINE.md)
app/static/review-draw.js  the full-screen drawing canvas (SightReviewDraw.open) shared by the HTML page and the phone app
app/static/model3d-core.js 3D helpers shared by the lightbox and the phone app: applyTurns, frameObject3d, meshOrder,
                         buildExplodeRig / applyExplode, buildEnvTexture, per-format load helpers, ENV_PRESETS,
                         shading (applyBaseMaterial / applyXray / setWireOverlay), the selection highlight
                         (highlightMaterials / meshHighlight), the UV picture (createUvPainter, readbackCanvas,
                         textureQuad), the animation player (createAnimator), USD reading (parseUsd / usdAsSight) and
                         splat placement (SPLAT_EXT, SPLAT_FILE_TYPE_BY_EXT, SPLAT_QUATERNION, turnSplat, splatHome) and level of
                         detail (SPLAT_LOD_PHONE, splatLodOptions, splatSource, splatBox) (ES module)
app/static/compare.js    version compare overlay (swipe / tile / strips, over / difference, synced video); its media / video server
                         calls go through the store (host.store, host.mediaSrc), as the video viewer's do
app/static/viewer-input.js shared pointer / gesture layer for the viewers (attachViewerInput, FINE / FINE_SCRUB, zoomFactorDrag /
                         zoomFactorWheel, pinchTracker — the last three also used by canvas.js and bind3dZoom): Compare's
                         stage and the lightbox 2D viewer (`attachViewer`, kept as `stage._vinput`, destroyed by
                         the next attachViewer / `fillStage` / `closeLight`) — see Compare
app/static/video-timeline.js  the video timeline's one look and controls, shared by the lightbox's video bar (video-bar.js,
                         annotate.js marks) and compare.js: `.tline` track with a thin `.tl-lane` per clip (LANE_COLORS,
                         RAM in `.tl-caches`), `.tl-mk[.note]` ticks (colour `--mk`), `.tl-head`, `.tl-time`, `.tl-ib`;
                         loopIcon / paintLoop; the speed button (bindRate / paintRate / snapRate / stepRate, COMMON_FPS,
                         ×0.1 … ×4; pressGesture = the press / drag / right-click control). Injects its CSS once.
                         Relative imports only (Coreline vendors it with compare.js)
app/static/viewers/      the viewer modules (PLAN-coreline decision 8): viewer.js = the interface (kind, surface, media,
                         docBox, geom, unturn, place / goTo, capture, fit / zoom, transport, destroy) + viewerFor(asset);
                         view2d.js = the 2D core (element, doc box, zoom / pan / fit, turn / mirror, placeholder);
                         image.js (mountImage) and video.js (mountVideo: seek pump, scrub copy, transport).                          The video module's other parts: video-bar.js (createVideoBar: sound, loop — in a sequence the same
                         button loops the sequence (`seqLoopSet`) —, speed (in memory, 1 at each lightbox open, applied
                         in `vApplyLoop` to every element incl. an adopted clip), position field, fps,
                         playhead, the track's scrub; keys sight.vsnd / .vpos / .vloop), scrub-audio.js, video-cache.js
                         (RAM window posts and polls, the playback copy); their server calls go through the store's
                         `video` namespace (sight-store.js). index.html's
                         `attachViewer` is only the frame: it picks the module and passes `viewerHost` (its hooks,
                         listed at the top of view2d.js / video.js). Imports inside are relative. A viewer claims the
                         lightbox through host.ctl() (Sight: `light`, read at call time) and hands itself to
                         annotate.js `bind(viewer)`. Doc box: the decoded element's size (Sight); a host that plays a
                         scaled rendition passes `opts.docSize` (native px) and the element is scaled into it.
                         model3d.js (R0c) = the 3D viewer: `createModel3d(host)` → mountModel3d, boot3d / dispose3d,
                         the loaders (loadModel, the parsed-model RAM cache, USD, the .usdz → GLB conversion, splat
                         sniffing, companions), the light / floor / soft- and sky-shadow rig, shading, explode,
                         animation, the fly camera rig with saved views and turns, bind3dZoom, the annotator binding
                         (`annot.bind({kind: "model3d", …})` → bind3d). index.html keeps `model3dHost` (hooks into the
                         lightbox's chrome and getter / setter properties over its 3D globals: v3dCam, v3dInspect,
                         v3dAnim, onV3DRotate, onV3DEnvPresetChange, onV3DEnvFile; the list is at the top of
                         model3d.js), the model inspector, the 3D settings panel, the 3D keys and the thumbnails.
                         Server calls go through the store's `model` namespace; three.js / Spark only through bare
                         specifiers (the page's import map), the DRACO decoder through `import.meta.resolve`.
app/static/cursors.js    one cursor system for view gestures (setCursor / during / zoomCursor, ROTATE_CURSOR, --cur-rot)
                         — see "Cursors" under Frontend conventions
app/static/keys.js       keyboard-shortcut helpers (hotkey / runHotkeys) — see rule below
app/static/key-help.js   the "?" controls overlay (buildKeyHelp / showKeyHelp / helpKey / keyName): annotator, lightbox modes, compare, library
app/static/defaults.json shipped default theme / tile size
docs/                    RECENT.md (changelog, newest first), archive/, this file, FORMAT.md (review data contract)
mobile/                  the phone app "Sight Review" (PWA, no build step) — see "Phone app" below
tests/                   test_merge_parity.py (python -m unittest tests.test_merge_parity; needs node);
                         test_pwa.py (phone app: build, pwa_unit.cjs, pwa_e2e.cjs round trip with Sight,
                         pwa_3d.cjs 3D on fixtures_3d.py's two-box GLB through SwiftShader, pwa_3d_formats.cjs
                         every phone 3D format incl. animated USD and splats (.splat, .ply, SPZ v2 / v3; test_big_splat: a
                         generated 700k-splat file over the phone's LoD budget); fixtures/parts_v001.usdz + parts.usdc,
                         anim.usda / anim_v001.usdz / skel.usda from fixtures/make_anim_usd.py);
                         test_usdz_convert.py (which .usdz the server leaves to the browser; needs usd-core)
tools/                   archive_changes.py; build_pwa.py (phone app → dist/pwa, --serve PORT); bench_startup.py / bench_grid.py (benchlib.py: isolated SIGHT_HOME
                         copy, headless Edge/Chrome/Chromium over a stdlib CDP client — never the live library)
build_exe.bat            Windows PyInstaller build (dist\Sight\Sight.exe); pauses skipped when CI is set
build_app_macos.sh       macOS build (dist/Sight.app); on Linux the same script gives dist/Sight/Sight
.github/workflows/release.yml   CI: Windows + 2 macOS builds (Linux on a ticked manual run) + headless smoke test; tag v<APP_VERSION> publishes a Release
.github/workflows/phone-app.yml CI, manual only: phone app unit tests + build; a run on master deploys to GitHub Pages
```

`SIGHT_HOME` defaults to `~/.sight` (library.db, settings.json, thumbnails, review_shots/, private venv).

## Frontend conventions

- Zero-build: an inline module can't be `import`ed from, so split-out modules (`canvas.js`) are
  self-contained and receive anything they need from index.html as **options** to
  `createCanvasView({...})` (`combineSelection`, `markSmallSrc`, `syncPixelation`, `keysEnabled`,
  `getZoomSettings`). `keys.js` is a standalone module both import.
- **Shortcuts:** `hotkey(e, "Ctrl+Alt+KeyD")` matches only when the held modifiers are *exactly* those;
  `runHotkeys(e, [[combo, handler], …])` runs the first match (handler returning `false` = not
  applicable, keep looking). Keys are `KeyboardEvent.code`, so layout independent. Never test
  `e.key`/`e.code` alone.
- **Loading mark `.ld`** (index.html, copy in mobile/index.html — keep both alike): the Sight logo turning,
  drawn by `::before` (ring = border in currentColor, blue dot = radial-gradient; the ring is round, so turning
  the whole box reads as the dot orbiting). Every "loading / working…" text uses it: put the class on the element
  whose text names the wait (a later `textContent` change keeps the mark) or on a `<span>` inside an element whose
  content is replaced when the wait ends — never on an element that later shows the result. `.ld-col` = bigger
  mark above the text; an empty `.ld` = the mark alone. Toasts that take HTML get `<span class="ld">…</span>`.
- CSS gotcha: a plain `.foo { display:flex }` beats the UA `[hidden]` rule by source order; write
  `.foo:not([hidden]) { display:flex }` (canvas.js injects its own `<style>` this way).
- Reused controls: drag / wheel zoom formula (`zoomFactorDrag`: dx − dy, any direction) and
  `zoomButton/zoomSpeed/zoomInvert` theme settings (`dragButtons(theme)` → `{zoom, pan}` button numbers: "right"
  zooms with button 2 and pans with 1, "middle" swaps them — also the library grid's tile size and the notes list's thumbnails, via the annotator host's
  optional `zoomSettings()` — those two get `tileZoomSettings()` in index.html: zoomSpeed ÷ theme `tileZoomDiv`; a right click without a move still opens the grid's / board's menu)
  (one setting for every zoom: lightbox, canvas, text, 3D via `bind3dZoom` in viewers/model3d.js — OrbitControls'
  own dolly is off there — and version compare via `getZoomSettings`; `review-draw.js` / mobile keep their own),
  (lightbox = canvas), marquee modes via `combineSelection` (plain = replace, Ctrl = toggle,
  Ctrl+Shift = add), `markSmallSrc`/`syncPixelation` (nearest-neighbour for small sources),
  `navDblClick` (double-click detection across nav re-renders), `showIconPicker`.
- **Cursors:** every pan / zoom / rotate / scrub / split cursor goes through `cursors.js`
  `setCursor(el, layer, kind)` — kind is a gesture name (`grab`, `pan` = grabbing, `zoom-in` / `zoom-out`
  (`zoomCursor(f)` picks one from a zoom step), `rotate` (inline SVG data-URI, hotspot 12 12, `alias` fallback; also
  `--cur-rot` on :root for CSS), `scrub` = ew-resize, `resize-x` / `resize-y`), a raw CSS value, or null. Layers,
  highest first: `gesture` (class `cur-g` + `--cur-g`, `!important` on el and every descendant: beats a tool cursor,
  a child's CSS, the Alt hint), `hover` and `tool` (resolved into el's inline `style.cursor`, hover first), `base`
  (class `cur-b` under `:where()`, zero specificity: the `body.k-rot .view` rotate hint (R held) and everything else beat it).
  `attachViewerInput` sets the gesture cursor itself (kind from the gesture; zoom by drag direction; a claim object's
  `cursor` field for claimed drags — the lightbox R-held turn, Compare's split); `cursor: false` opts out. Call sites:
  lightbox picture `base` grab (a left drag pans; video: none), Compare `base` grab with pictures only and `hover`
  resize near a split, `bind3dZoom` (both 3D viewers: OrbitControls `start`/`end` + `controls.state` → rotate / pan,
  its own right-drag → zoom), the light-turn drag, canvas.js `syncDragCursor()` on the viewport (pan / item move =
  grabbing, item rotate, right-drag zoom; `.crot` hover = `var(--cur-rot)`), the library grid (middle pan, right-drag
  tile zoom), `attachPanScroll`, and the annotator's tool cursor (`tool` layer — so a middle / right drag while
  drawing shows grabbing / zoom and the tool cursor comes back after). Never write `el.style.cursor` on an element
  the module manages (it owns the inline value), and keep the `cur-*` classes if you reset `className` (Compare's
  `build()` does). Left alone on purpose: element-specific cursors (buttons, resize corners `RESIZE_CURSORS`, crop
  edges, the annotator's handle cursors as tool values), and `review-draw.js` (inlined into the HTML page / phone
  app, no module imports — it keeps its own one-line rule).
- Popups: every menu/popover closes via `registerAutoClose(el, close, anchor)` (cursor more than
  25 px away, never while a button is held; a popup anchored inside another keeps its parent open).
  Every `<input type="color">` opens the in-page `#colorPop` picker, never the native popup, which
  the page cannot close. It fires `input` while changing and `change` on close.
  Likewise every `<select>` opens the in-page `#selPop` list (always inside the window, flips
  upward near the bottom edge); it sets the select's value and fires `input` + `change`.
- Lightbox 3D selection: `setInspectSel(sel, reveal)` is the one entry point (info panel lists and
  Ctrl+click picking in the viewport); `v3dInspect.sel` is `{kind: "mat"|"tex"|"mesh", i}` or null.
- Lightbox 3D shadows: `BasicShadowMap` + a PCSS `getShadow()` patched into three's shader chunk
  (`patchSoftShadows`); `light.shadow.radius` means penumbra UV per unit shadow depth, not texels.
  Floor shadow from ambient/env is accumulated by `makeSkyOcclusion` (layers 5/6 — three selects
  shadow casters by the rendering camera's layers). Re-check the chunk markers after a three upgrade.
- Shared pane helpers: `bindSplitDrag(handle, {box, stacked, set, end, dblclick})` is the one
  divider drag (library/board split and the lightbox UV split); with `move(e)` instead of `box`/`set`
  it runs in pixel mode — the sidebar / inspector edges (`#sideHandle` / `#inspHandle`, zero-width
  `.panel-handle` flex items over the panels' borders; widths `state.sideW / inspW` in `sight.layout`,
  limits `PANEL_W`, applied as `--side-w / --insp-w` by `applyPanelWidths()`; narrow-screen drawers
  ignore them); `attachViewer(stage, a, src,
  {embedded:true})` shows any picture with the image lightbox's pan/zoom/fit and returns
  `{fit, zoom, destroy}`; hover picks the pane that gets F/digits (`activePane`, `lightPane`).
  `attachPanScroll` handles nested scrollers (inner one wins via `e._panScroll`).
- Toggle buttons: one look for `.btn.ghost.on` (accent glyph + accent border). Add a button-specific `.on` rule only for a
  different kind of highlight (`#filterBtn` fills its glyph, `.trk-kinds` tabs get a background); `.top-tools .btn.active`
  (its menu open) is the border only.
- Top-bar menus: one base, `.top-pop` (Sort, Filter, Display options) — opened by `toggleTopPop(id, render)`, placed
  under their own button by `placeTopPop` (right edges lined up, or from the button's left edge when there is no room;
  a menu its render made `fixed` is left alone), middle-drag scrolled (`attachPanScroll` on every `.top-pop`),
  auto-closed (`registerAutoClose`; not Filter ▾, a form that stays open until a click outside / Esc / its button —
  0.183.0). A press inside `#selPop` / `#colorPop` is not "outside" a top-bar menu. A new menu with overflowing content is a `.top-pop`, not a box of its own with
  the browser's scrolling. Resetting to defaults is never a "Default" button in a menu: right-click on the control /
  a long press on touch (`bindResetPress(btn, go)`; `bindAnnoReset` is it for the annotate buttons).
- Info panel / sidebar: The inspector is shown by `state.details` (wide) or `.open` (narrow drawer) via `toggleDetails()` / `applyDetails()`, driven by `#infoBtn`, the `D` key and the palette; its File block collapse is `state.navCollapse.inspFile`. The Sources header has no file counter (removed in 0.164.0). `#insp` gets `attachPanScroll` once at startup: `renderInsp` replaces its content, never the element. Sidebar row icons: `row(..., iconId, tint)`, `KIND_ICON`; colors from `ICON_TINT` via `iconTint(id, mono)` while `state.colorIcons` (layout setting, default on) — `iconSpan` tints any icon passed `var(--subtle)` / no color, a user-picked color wins. Sources switched off: `srcOff` (in-memory Set; `toggleSrcOff`, `soloSource` keeps the sources nested in the soloed one) → `off=` on GET `/api/assets` and `off` in `/api/missing/purge` (`Library._clause(off_sources)`: `source_id NOT IN`, own rows only); `srcOffIds()` leaves out the source the filter is on.
- Theme (desktop look): every Settings knob is a key of `state.theme` (`DEFAULT_THEME`, overridden by
  `app/static/defaults.json`), turned into CSS variables by `applyUi()`. The default look is
  **Graphite** (Inter 13 px self-hosted in `vendor/fonts`, `--ctl-h` 30 px controls, blue `accent`).
  `accent` (selection, focus, active row, hover lines) is separate from `border` (frame colour) since
  0.54; a theme without `accent` falls back to `border`. Captions: `captions: "below"` puts name + one
  joined info line under the thumbnail, and `capMetrics()` is the single source of that block's height
  (CSS `--cap-n-lh / --cap-j-lh` and `layout()`'s `L.meta`, grid and masonry); `"over"` is the older
  overlay with `pack1/pack2`. `themeRev` + `migrateTheme()` move a saved pre-0.54 theme onto the new
  defaults key by key (`CLASSIC_LOOK` = old defaults; the "Classic" preset restores it).
  `secColor` / `secSize` style the `.sec` band (`--sec-fg` / `--sec-size`); a theme or preset lacking them gets
  fg / textSize-1 via `secFallback()` (loadTheme, preset apply and preset matching). The theme row
  (`renderThemeList`) shows the save button only while no preset matches; the last picked/saved preset is
  `state.themeBase` `{kind:"b"|"u", name}` in sight.layout. `saveTheme()` re-renders the row (signature-guarded).
- `cloneModel` clones each distinct material once — meshes that shared a material keep sharing it.
- Library grid tile rescaling on window resize is driven by `#mainBody` width (not the grid's), so
  hiding/squeezing the grid for the board split never changes the zoom.
- `.grid` has `overflow-anchor: none`. Any scroller whose content is virtualised needs it: Chromium's
  scroll anchoring otherwise shifts `scrollTop` when the code swaps the nodes above the view.
- Grid thumbnails use `decoding="async"` on purpose: a scroll can bring dozens of new thumbnails at
  once, and their decoding must not hold up the frame.

## Backend conventions

- IDs are content hashes: `asset_id(f"<ns>:{time.time_ns()}:…")` (16 hex chars).
- `json_body()` returns `{}` for any non-dict JSON → batch endpoints take `{"items": [...]}` /
  `{"ids": [...]}`, never a bare array.
- New tables carry `created_at`, `updated_at`, `revision`, `deleted_at` (sync groundwork; no sync
  exists yet). Additive migrations live in `Library._migrate()` (`CREATE TABLE IF NOT EXISTS`,
  `PRAGMA table_info` + `ALTER TABLE ADD COLUMN`).
- `/api/state` returns sources, counts, tags, collections, **boards**, scanIgnore, buildMs, **version**.
- **Manual order in a collection** (0.149): `collection_assets.pos` (REAL, per membership). Sort "" (Manual) with
  `collection=` orders by it (`list_assets`; NULL pos — a row an older Sight inserted — last, then asset rowid);
  everywhere else Manual is `ORDER BY rowid`. `add_to_collection` appends (max pos + 1); `replace` keeps the pos;
  `POST /api/collections/{cid}/order {ids, before}` (`move_in_collection`) puts ids before `before` (null / not a
  member / itself moving = end) and renumbers the whole collection 0..n-1. Smart collections refuse. The page
  (`dropReorder`, index.html) reorders its loaded `state.items` the same way so offset paging stays consistent.
- Dropping folders on the window adds them as sources (`POST /api/sources/drop`): paths the page
  could read (`File.path`, `file://` URLs) plus folder names matched to the Explorer / Finder
  selection (Chromium hides the OS path; NFC-folded so Finder NFD matches `File.name`). Lookup runs
  off the event loop (`asyncio.to_thread`). Same as *Add Folder* (the + of Sources); files stay on disk; at most 32
  folders per drop. A `.srev` in the same drop still imports. Overlay `#srcDrop` (index.html) is the
  hint while a folder drag is over the window (window `drop` is capture-phase so a mixed drop on the
  lightbox still adds folders).
- Dropping **files** (`POST /api/files/drop`, same path resolution via `drop_file_paths` / Explorer
  `SelectedItems` files): `mode=library` indexes each file without adding its parent (`Library.add_dropped_file`
  — already under a source → that source; else the **Dropped files** inbox source at `<SIGHT_HOME>/dropped`,
  which is never walked or watched). `mode=view` returns an ephemeral asset (`Library.view_file`, same
  path-hash id, served by `/api/file` through `resolve_asset`) and does not insert a row. Overlay two
  zones while a file drag is over the window: left strip `calc(var(--side-w) * var(--ui-k))` in `--accent`
  = library, the rest (white) = view. A drag is a folder drag only when `webkitGetAsEntry()` says
  directory; a missing entry or a non-media MIME (empty, `application/octet-stream`) stays a file
  drag — those are common in WebView2 until drop, and used to hide the zones. `dragenter` and
  `dragover` are accepted in the capture phase (the first events often have no `items` yet, so a
  drop would otherwise be discarded). Entries and `getAsFile()` are read once, before the first await. **A** on an ephemeral file promotes it (`mode=library`) then
  annotates. At most 32 files; unsupported extensions are `missed.reason=unsupported`. An image drop
  onto the annotator surface while drawing stays a reference picture, matched by `image/*` or by the
  same extensions as annotate.js `REF_RE` (type is often empty until drop).
- `GET /api/app-info` feeds the About dialog (brand mark button `#aboutBtn`, overlay `#aboutOverlay` reusing `.fb-modal`): version, frozen, python, platform, starlette, three (parsed from `vendor/three.core.js` `REVISION`), usd, ffmpegPath/ffmpegVersion (tool facts probed once, cached in `static_info()`), home, dbPath/dbBytes, assets, sources, thumbnails (top-level files in `thumbs/`), port, dev, uptimeSec, logPath. `/api/health` is only `{ok,name}`, so nothing is duplicated.
- Asset `status`: `ready` | `missing` (file gone) | `excluded` (hidden: inside an excluded folder,
  matched by the scan ignore list, or a compiled `.obj`). Excluded rows are kept so metadata survives;
  anything that revives rows must check both folder exclusion and `Library.hidden()`.
- Table `meta(key, value)` holds library-wide settings the backend needs without a page open
  (`scan_ignore`: the Settings → Scan Filtering ignore list, parsed by `IgnoreRules`).
  Effective scan rules = built-in filter + user list, merged in one place: `IgnoreRules(user_text, default_text)`.
  The built-in filter is `app/initial_filtering.ini` (bundled by build_exe.bat / build_app_macos.sh), replaced by
  `<SIGHT_HOME>/initial_filtering.ini` when it exists (`read_default_filter`; fallback: `SKIP_DIRS`). `scan_ignore` holds
  only the user list. `GET/PUT/DELETE /api/scan/defaults`; PUT/DELETE re-apply and rescan like `set_ignore`.
- 3D animation (`model3d-core.js` `createAnimator`, both viewers): one AnimationMixer on the model root,
  `set({clip, t})` / `seek` / `play` / `pause` / `tick(dt)`; the last pose is `duration − 1 ms` (a looping action
  at its duration shows time 0). glTF loaders copy `gltf.animations` onto the scene (cache clones keep them).
  With an explode rig every pose change puts the rig's parts at their rest positions, lets the mixer pose,
  takes those positions as the rig's bases (`it.pos`) and explodes from there — so explode and animation
  stack. Created right after the rig in both viewers (the model starts at clip 0, t 0). A view's pose is
  `ctx.anim` (FORMAT.md); the lightbox host gives the annotator `getAnim / setAnim / withAnim / getAnimState /
  setAnimState` (`bindAnnot3d`); its bar is `#v3dAnim` (`paintAnimBar`, outside `data-tools`: only with clips).
  USD clips (0.53, three's USDLoader: SkelAnimation, time-sampled translate / orient / rotateXYZ / scale /
  transform on Xform / Scope / Mesh prims, by prim name) survive `usdAsSight` only in its animated layout (below).
- 3D USD in the lightbox (0.53): `.usd` / `.usda` / `.usdc` are read in the browser (`loadUsd` → core `parseUsd`, the
  phone's reading — standalone layers find textures by base name through `/api/model-res`; referenced layers
  are not loaded). A `.usdz` goes to `/api/model-glb` (server conversion, `usdz_convert.py`) first and falls back
  to `loadUsd` on any failure; the server answers **409** for a stage the browser plays as animated
  (`_stage_animated`: what the loader makes clips of — a suffixed `xformOp:transform:*` counts only in a binary
  root layer, since the loader's text parser gives it no clip), remembered by `thumbs/usdz/<aid>.anim` (mtime-fresh,
  cleaned like the cached `.glb`; `USDZ_CONVERTER_VERSION` 3). `cloneModel` copies a USD root's `skeleton`.
- Lightbox 3D fly (`makeCameraRig` in viewers/model3d.js, meshes and splats): WASD move on the camera's view axes (`getWorldDirection` and matrix column 0), Q down / E up on world Y, one normalised wish. Velocity eases toward that wish and back to zero (tau 0.18 s); it is cleared on dispose and when the rig jumps (frame, recall, turn), not on keyup. Shift multiplies the wish by `FINE` (body class `k-shift`). The loop skips only when velocity is ~0 and no fly key is held. Fly is ignored while annotating, in a text field, or with Ctrl/Alt/Cmd.
- Lightbox guides (`app/static/guides.js`, picture / video / PSD only): overlay in image pixels via `attachViewer` geom (`light.guideGeom`, including `turn`). Modes grid / 1 / 2 / 3 (the menu shows one Perspective item plus a 1/2/3 count, `rec.np`; the stored mode string is still "1"/"2"/"3", so 0.138 entries load). Points 1 and 2 share one horizon y (`pointsFor` evens out old entries to their mean; only a small diamond tab `.gd-hit[data-k=hz]` between points 1 and 2 drags it — the line itself takes no presses, so strokes / pans across it go through; none in 1-point); point 3 is kept ≥ 5 % of the height off it (`keepOffHorizon`). Stored as `sight.guides` through `putSetting` (one object, per asset id, capped at 400). Hidden for 3D. A press on `.gd-hit` / `.gd-edit` is `passThrough` for the lightbox annotator. Grid rulers are drawn outside the picture's top / left edges (`rulerFrames`: band offset along the outward normal, clamped so it stays in `.view`; span from min(0, guides) to max(size, guides), cut to the window's span in image px); `overRuler` tests the drag-to-delete in view px against the last drawn frames. The lightbox annotator's eye state (`S.hidden`) also hides the guides: `annot.hidden()` / `setHidden()` / `repaintEye()`, host hooks `hasGuides` (the eye and Shift+H work with only guides on) and `onHiddenChange` (→ `guides.refresh()`). 2- and 3-point lines (`linesForPoints` / `linkedLines`) pass through the other handles and two shared station rows, whether the handles are inside the picture or outside it. They are not fanned across the picture's four corners (a station line aimed at one, within about a degree, is skipped; samples the points can share are drawn by all of them, then each point fills its own count). `linesFromVp` still does that, for 1-point only: a star inside, the corner angle outside. Two handles whose joining line misses the picture are still joined in the margin.
- Lightbox 3D explode (`model3d-core.js`, shared with the phone app): `buildExplodeRig` solves an explosion graph per assembly level of the node
  hierarchy (box-based blocking, grounded largest part, one model axis per part, ride-along carry);
  `applyExplode(rig, t)` only sets `position`. Rebuilt per load, independent of the 90° turns.
  Guards: graph only up to `EXPLODE_GRAPH_MAX` parts per assembly and within `EXPLODE_BUDGET_MS`
  (else O(n) axial mode); no explode above `EXPLODE_MAX_MESHES`; no per-part recursion or spreads.
- 3D: `mesh.material` may be an **array** (multi-material mesh); code that walks materials must
  handle both forms.
- Windows console children (ffmpeg, powershell, cmd) get `creationflags=NO_WINDOW` (defined in
  `fileinfo.py`); the app has no console, so each would otherwise flash a console window.
- ffmpeg is found in a background thread at startup: read it through `lib.ffmpeg_exe()` (waits for
  the search, retries when none was found), not `lib.ffmpeg`.
- RAM window (`library.py SlidingVideoCache`, fed by `POST /api/video/focus`): 1 MiB blocks; `_plan` turns
  playheads (`heads`), budget, `ahead` (body `ahead`, percent 50-90, Settings → Cache ahead `videoAhead`, default
  70) and the lightbox sequence's neighbours (body `next` / `prev` asset ids, sent by `pushVideoFocus`; loop on
  wraps) into `_Window.ranges` (lo, hi, head, base). Settings → RAM cache (`videoCache`) is a size in MB, or
  0 = Auto: available RAM minus 2 GB (`RESERVE`), the same rule as ShotGrid / Coreline's media cache. Empty
  field = Auto; a typed size is the cap (32 MB at least, no 2048 MB ceiling). Body `mb` 0 is Auto.
  Past the clip's last block the rest goes to the next file's
  start, before its first to the previous file's end, else to the other side. Blocks load cheapest first: ahead
  cost = distance, behind = distance × ahead / (1 − ahead), neighbours continue the cost from the clip's edge.
  Neighbours only with one playing file (the compare splits the budget, no neighbours). Not a byte-to-time map:
  the playhead's byte is `size · t / duration`. `snapshot` / `snapshots` report `spans`: half-open byte runs of
  blocks **actually in RAM** (holes stay holes; the planned window is not drawn). `start`/`end` is still the one
  run that contains the playhead (`start == end` when that block is not loaded). `GET /api/video/cache?aids=`
  (up to 64 ids) and the compare's focus reply `clips` return one snapshot per asset id. The lightbox timeline,
  each sequence segment and each compare lane draw those runs in green (`#2f9d5b`) through one painter
  (`app/static/video-cache-bar.js` `cacheBarHtml`: `spans` must be an array; `start`/`end` alone draws
  nothing), mapped `byte / size` along
  that clip. A file that fits the budget turns the whole line green: those bytes are in RAM. The bar is
  not the scrub copy, and a full green line does not mean a long-GOP seek is instant.
  The sequence segment's shade and the compare lane's faint colour are the clip's place, not the cache.
  Body `gen` is the client's generation for who owns the windows. Compare bumps it on open and again on close;
  the lightbox sends the current one and does not post while compare is open. A lower `gen` does not move or
  release the windows, so a focus post already in flight cannot take them back. Compare posts the split as
  soon as it opens, paused or playing. Replacing one comparison with another bumps once more and leaves the
  lightbox held; overlapping opens are counted, so the first to finish cannot hand the windows back. If an
  open fails and none is left up, the hold drops: the lightbox video is focused again, or the windows are
  released when nothing is playing.
- Video playback: `/api/file/{id}` (and the focus / cache endpoints) serve `lib.playback_path(a)`, which is
  the source or its converted copy in `thumbs/video/<aid>_<size>_<mtime_ns>.<ext>`. The copy is made
  only when the browser fails on the source: the player calls `POST /api/video/transcode` (see
  `app/static/video-playable.js`), then polls `GET` until `ready`. Any new `<video>` that plays library
  files needs the same fallback (`convertForPlayback`), or it shows nothing for the codecs above.
- Video tile filmstrips (`Library.video_strip`, `GET /api/vstrip/{id}?n=&cap=&v=`, `GET /api/vstrips`, `POST
  /api/vstrips/clear`; page: `filmstrip.js` `localStripLoader`, bound in the card builder for `kind === "video"`):
  made on the first hover / touch of a tile, never during a scan. One ffmpeg per frame (`-ss` before `-i`, accurate
  seek, `STRIP_PARALLEL` at once, one strip at a time `_strip_slot`), frames at `duration·(i+½)/n`, scaled into a
  `STRIP_BOX` (240) box — never above THUMB_SIZE or the source, SAR ignored like the card thumbnail — pasted side by side
  by PIL, JPEG q70. File `thumbs/vstrip/<aid>_<size>_<mtime_ns>_<req>_<frames>.jpg` (`req` = `a` auto or the count);
  one strip per asset (a new one deletes the rest); the asset delete / rename / changed-file paths cover `<aid>_*`
  there. Frame count: auto = `round(duration / 3)` within 5…50, set = 2…50 (`strip_frames`); the response carries it in
  `X-Strip-Frames`. Cache cap from the page (`cap`, Settings → Video, default 500 MB): after each new strip the least
  recently used go (`_prune_strips`, mtime = last use, `os.utime` on a hit). The page fetches the URL once to read the
  header (that fills the browser cache) and shows the same URL as the tile's background. Theme keys `vstrip`,
  `vstripFrames` (0 = auto), `vstripCap` (0 = 500). Video tiles get `.vstrip` (`touch-action: pan-y`), or the browser
  takes a sideways finger as a pan and cancels the pointer.
- 3D model tiles get a turntable strip in the same cache (`MODEL_STRIP_FRAMES` = 8 views, one full turn of the model
  around the vertical axis through its centre; camera, key light and environment still; frame 0 = the card
  thumbnail). No GL on the server: `GET /api/vstrip/{id}` only looks it up (404 = not made); the page renders it
  (`renderModelStrip` in index.html — the thumbnail's scene from `thumbScene`, queued on the thumbnail chain, one
  GL context) and uploads it (`POST /api/vstrip/{id}?frames=&cap=`, `Library.save_model_strip`: sniffed PNG / WebP /
  JPEG, ≤ 8 MB, frames 2…50), then shows it from the GET URL plus `&m=1` (the 404 is not the browser's answer for
  it). Transparent background (WebP, PNG where the browser cannot encode WebP), so the card's thumb-block colour
  shows through like the thumbnail. File `…_m_<frames>.webp|png`; a new model thumbnail (`save_uploaded_thumb`:
  a turn, a refresh, a new thumbnail version) deletes the model's strip. Splats get none.
- Scrub copy (lightbox, `attachViewer` `loadScrubCopy`): a browser seek decodes from the keyframe
  before the target, so a long-GOP clip costs ~0.9 ms per frame of distance (416x960 H.264; ~230 ms
  at the end of an 8.3 s GOP) — RAM cache or not. When the clip's metadata is in, it has a picture
  (`videoWidth`) and it is at least 3 s (`SCRUB_COPY_MIN_S`), the lightbox asks `POST /api/video/scrub`
  at once (`Library.start_scrub_copy`, the playback-copy job with `tag=".scrub"`:
  <= 960 px, no audio, `-g 4 -bf 0`, file `thumbs/video/<aid>_<stamp>.scrub.<ext>`, served by
  `GET /api/video/scrub/{id}`), the same moment compare asks (`ensureScrubs`). Two seeks slower than
  `SLOW_SEEK_MS` (80) during a scrub still ask, if that open-time ask did not run. An unplayable file
  (no picture size) does not ask: a playback transcode would kill the scrub encode. Once loaded, a
  `.view-scrub` `<video>` sits right after the player (same size / transform via `apply()`). It is
  created with no `src` (`armScrubCopy` sets it when a drag starts; `releaseScrubCopy` hides it and
  then clears `src` after the full file has presented) so a hidden copy does not hold a hardware
  decoder during playback. While `light.scrubbing`, if that copy can show a frame (`src`,
  `readyState >= 1`, no error), the drag seeks only the copy (`scWant` / `pumpScrubCopy`, one in
  flight) and does not seek the full file. `endScrub` seeks the full file once (`seekWant` /
  `pumpSeek`, before `settleScrub`): the timeline's pointer-up calls `seekVideo` and then `endScrub`
  while the drag is still on, and a picture drag only calls `endScrub`. Until the copy can show a
  frame the full file is still seeked, so the picture does not sit still for the whole encode.
  The copy is shown only while `light.scrubbing`; `settleScrub` hides it after the player presents
  its own frame (rVFC, <= 250 ms) and then drops the decoder. A new drag hides the copy until it has
  landed on that drag's position (`scGen`); any other seek of the player (frame step, marker jump)
  hides it at once.
  Playback copies take `_play_slot` alone. Scrub copies use up to `SCRUB_PARALLEL` (3) slots
  (`_scrub_slots`, `_encode_copy`), so a compare can encode every clip together; each scrub ffmpeg
  caps decode, scale and encode at 2 threads (`-threads` before `-i`, `-filter_threads 2`, encoder `-threads 2`). A playback copy still goes first: while one waits or runs, scrub jobs
  hold back, and its arrival terminates every running scrub ffmpeg (`_stop_scrub_procs`), whose jobs
  then start over. Compare (`compare.js` `ensureScrubs`) asks for a scrub copy per video layer as
  soon as it opens (clips under 3 s are skipped, as in the lightbox). The proxy element is created
  with no `src` (`armScrubs` sets it when a drag starts; `releaseScrubDecoder` sets `hidden` and then
  clears `src`) so a hidden copy does not hold a hardware decoder during playback, and an empty proxy
  is not left on top of the file. A drag seeks
  that proxy, one seek in flight, latest time queued (`pumpTime` / `wantTime`); the full file stays
  on its last frame until the pointer goes up, then is seeked once and the proxy hides after it
  presents (`settleScrub`, rVFC or 250 ms). Until the proxy can show a frame the full file is still
  seeked (one in flight, as in the lightbox): a green RAM bar does not make a long-GOP seek instant,
  but the picture follows instead of sitting still while the copy encodes. Ctrl held snaps the playhead
  to a drawing / note frame (`snapPlayhead`, the ticks; the selected layer lands through `snapTime`);
  drawings follow `host.videoTime` (`C.T`) on that move, not the element's `"seeked"` / mouseup.
  The release seeks every clip once: one the playhead has left goes to its last
  frame, one it has not reached goes to its first. On a layer that stays visible, the proxy stays up until that frame is presented
  (`atPlayhead` uses the same edge), then `releaseScrubDecoder` runs. Hiding the layer during the drag hides its proxy at once and drops `src`; showing the layer again shows the file, not an empty proxy. Closing Compare during a drag
  removes the window listeners that finish it. `.cmp-m` is `clip-path: inset(0)` so Windows does not promote the compare videos to hardware
  overlays (a clip without one stays on its old picture until playback stops, and the overlay cancels
  a drag whose timeline it covers). Losing pointer capture mid-drag does not end it. The `.out`
  mark changes only a clip-path (never opacity), so it is updated mid-drag too. After each scrub copy, `_prune_scrub_copies` keeps the newest 20 / 1 GB in all
  (`SCRUB_KEEP_FILES` / `SCRUB_KEEP_BYTES`), never the one just made. The playback-copy cleanup removes stale files of its own kind only
  (scrub vs playback); the asset rename / delete globs `<aid>_*` cover both.
- Scrub audio (lightbox, speaker right-click / long press, `vsnd.scrub`): not a blip of the `<video>`.
  `POST /api/video/scrub-audio` (`Library.start_scrub_audio`) writes mono s16le 22050 Hz PCM to
  `thumbs/video/<aid>_<stamp>.scruba.pcm` (no video decode, own slot `_scrub_audio_slot`, not the
  playback-copy slot). `GET /api/video/scrub-audio?aid=` is `ready` / `working` / `silent` (no audio
  track; the job stays so it is not probed again until the source stamp changes) / `failed` / `none`.
  `GET /api/video/scrub-audio/{id}` is the file (range requests; `?rev=` is only a cache-buster).
  The page keeps one ~48 s window and plays a 0.4 s slice with Web Audio (`scrubHear` / `saPlay`);
  the slice runs on while the playhead stays inside it. The video scrub copy stays mute. Newest 20
  pcm files / 1 GB (`SCRUB_AUDIO_KEEP_*`). `_video_cache_kind` keeps playback cleanup from deleting
  `.scruba` files (they do not contain `.scrub.`, so the old scrub-vs-play test treated them as playback
  copies). A banner with no `Input #` is `failed` and retried, not `silent`. Rename / delete of `<aid>_*` still remove the pcm.
- `thumb_version()` is cached in memory, a missing file as 0 too (re-checked after 30 s;
  `prioritize` regenerates a has_thumb asset whose file is gone). Code that writes a thumbnail calls
  `thumb_version(aid, fresh=True)`; code that finds or writes one marks it with `_mark_thumb(aid)`
  (never `_have_thumb.add` directly — it also drops a cached 0); code that deletes or invalidates one
  calls `_forget_thumb(aid)`.
- A thumbnail file is **trusted only if the row knows it** (`has_thumb=1` at startup → `_have_thumb`, or
  written / moved / uploaded this session). `thumb_path()` returns trusted files only; `thumb_file()`
  is the raw disk check (GET `/api/thumb` serves an untrusted file `no-store` while it re-renders, for boards). An untrusted file (an orphan: a removed source added again — ids are path
  hashes — or a file changed while Sight was closed) is never adopted: `_make_thumb` deletes it and
  renders again, which also fills width/height (masonry needs them) and publishes the `thumb` event the
  client waits for. Never adopt a file silently in `prioritize` — the client gets no event and the row
  no size. `remove_source` forgets its assets' thumbs in memory (files stay on disk).
- PSD and PDF thumbnails render in 2 worker processes (`HeavyWorkers` in library.py, used through
  `Library._heavy`; module-level `render_psd_thumb` / `render_pdf_thumb`, `_heavy_child`): psd_tools
  and MuPDF hold the GIL and made the whole server sluggish from the thumbnail threads. Not a
  ProcessPoolExecutor: its jobs cannot be killed and its exit hook waits for them (a hung PSD kept the
  process alive). Workers are spawned (never fork), daemonic, started on demand, stopped after 60 s
  idle; a job that times out (120 s from when a worker takes it) or kills its worker is remembered by
  path + mtime and skipped for the session — never re-rendered in the server process. Only when
  processes cannot start at all does a thumbnail render in the thread. `Sight.py` calls
  `multiprocessing.freeze_support()` first thing (frozen builds start children as the exe itself);
  nothing at module level in Sight.py or app/library.py may have side effects (a spawned child
  imports them).
- No FastAPI / pydantic (they cost ~0.5 s per start): `app/web.py`'s `App` keeps FastAPI's decorator
  shape. Handler parameters are filled by name from the path, then the query string, else their
  default; annotations are read as strings and only `Request`, `int`, `float`, `bool` matter (bad
  value → 422); plain `def` handlers run in the thread pool, `async def` on the loop (keep blocking
  library calls out of `async` handlers or wrap them in `asyncio.to_thread`); a Response goes out as
  is, anything else as JSON; `HTTPException` → `{"detail": ...}`.
- Startup scan: watchers start at once, the catch-up walk of every source waits until the first
  `GET /api/assets` is served (`Library.first_page_served`) or 3 s, so it does not compete with the
  first paint.
- Grid refresh: `pull()` only appends (offset = loaded count); `refreshItems()` (on scan batches and
  review changes) re-reads by id (`POST /api/assets/by-ids`) only the cards on screen, the inspector's
  and the lightbox's asset, and marks every other loaded item stale (`staleIds`); a stale card is
  re-read when it comes on screen (`refreshStaleVisible` from `renderGrid`). `/api/assets` caps
  `limit` at 800, so never re-read "the first N". Masonry positions are extended, not recomputed,
  while `pull()` appends to the same array.
- Launch order in `Sight.py`: bootstrap → `listen_socket()` → browser started in parallel → server
  imports → `server.run(sockets=[sock])`. The browser's first request waits in the socket backlog.
  Keep heavy imports (numpy, psd_tools, pymupdf, usd) out of the startup path: import them inside
  the function that needs them.
- Windows launch splash (`app/splash_win.py`, `Splash` in Sight.py): started as the very first thing
  in `main()` (not with `--no-browser`) as a separate process — a source run: `pythonw -I -S
  app/splash_win.py IMAGE EVENT MAXWAIT`; frozen: `Sight.exe --splash ...`, handled at the top of
  Sight.py before any other import. It is a layered topmost click-through window with `splash.png`
  (GDI+ draws into a premultiplied DIB), centred on the monitor under the cursor. Closing = a named
  manual-reset event (`Local\SightSplash-<pid>`, name in env `SIGHT_SPLASH`): the closer
  CreateEventW + SetEvent and keeps the handle, so a close that beats the splash's start is still
  seen. The env var carries the name across `bootstrap()`'s re-exec: the second `main()` starts no
  second splash and closes the same one. Closed on the page's ready ping (`reveal_when_ready(...,
  on_ready)`), in `_open()`'s finally and in `main()`'s finally; the splash also exits after 45 s and
  on any error. It must stay stdlib-only and import-safe on non-Windows. Regenerate `splash.png`
  (512 px, transparent corners) from `favicon.svg` if the mark changes.

## Canvas (boards)

**Data** — tables `boards`, `board_groups`, `board_items`, `annotations` (groups: schema + CRUD +
routes exist, no UI yet; board annotations: see "Board annotations" below). `board_items` = one placement of one asset: `x y w h rotation z_index
opacity desaturate always_on_top crop_x crop_y crop_w crop_h flip_x flip_y color_label locked
playback_state`. Crop is a normalized rectangle of the *source image* (null = uncropped); flip is
per item. Boards hold the saved camera (`viewport_x/y/zoom`).
`board_items` also carries `asset_name` / `asset_path`, a server-side snapshot of the asset row (filled by
`add_board_item`, backfilled once by the migration, rewritten with `asset_id` by `_migrate_asset` when a file moves;
not in `_BOARD_ITEM_FIELDS`, so PATCH cannot touch it; POST only uses a body copy when the asset row is gone —
duplicate / undo of a placeholder). Removing a source deletes its asset rows but not the board items. A card whose
asset is gone or `status='missing'` is drawn by `fillItemEl` (canvas.js) as a `.citem.missing` placeholder (icon,
"Missing", name, path; sizes in `cqmin` of the card; `data-state` = `missing` / `nothumb` / `ok`). `assetResolved`
never holds a gone asset, so Space / Find / Reveal ignore it (Space flashes "File is missing"). `canvasCtl.refreshMissing(all)`
(debounced 500 ms, called from index.html's SSE handler on `thumb` / `batch` / `scan` / `source`) drops the cached
`getAsset` answers of cards that are not `ok` — all cards on `source` and on scan end — and repaints them, so
re-adding a folder (same path = same asset ids) or a late thumbnail fixes the cards without a reload.

**API** — `GET/POST /api/boards`, `PATCH/DELETE /api/boards/{id}`, `POST /api/boards/reorder`,
`GET /api/boards/{id}/full` (board+items+groups+annotations), `POST /api/boards/{id}/items`,
`PATCH …/items/{item}`, `POST …/items/batch`, `DELETE …/items/{item}`, `POST …/items/batch-delete`,
groups (`POST/PATCH/DELETE …/groups[/{gid}]`, `…/ungroup`), annotations (`GET/POST /api/annotations`,
`PATCH/DELETE /api/annotations/{id}`, `POST /api/annotations/batch`; `GET /api/annotations` takes
`asset_id` or `board_id` → `Library.annotations_for_board`). Field whitelist:
`Library._BOARD_ITEM_FIELDS`.

**View (canvas.js)** — DOM + CSS-transform "world" (`translate(vx,vy) scale(zoom)`), items are absolutely
positioned cards (same theme variables as library cards; frame widths divided by `--cz` so they stay
constant on screen). Screen-space overlays sit beside the world so handles are zoom-independent:
`.cframe` (transform frame: one item's rotated box, or the common box for a multi-selection) and
`.ccrop` (Alt-crop grips). The board opens beside the library grid (`#mainBody`, draggable
`#splitHandle`, ratio/orientation persisted in the `sight.layout` setting, double-click flips
side-by-side/stacked); header button `#splitBtn` toggles the grid pane.
- Persistence: edits update local state, `scheduleSave()` debounces (300 ms) a batch PATCH; camera is
  saved on close/switch (`persistCurrent`).
- Undo/redo: `pushUndo` entries `move` (whole-item before/after snapshots — used by move, resize,
  rotate, crop, mirror, align/arrange, layers, group ops), `add`, `delete`. Delete-undo and add-redo
  re-POST rows (fresh ids written back into the entry). `commitLayout(list, mutate)` = one undo step
  for any layout command; it diffs `TRACKED` fields.
- Interactions: left-drag item = move; Ctrl+drag anywhere = marquee (Ctrl toggle, Ctrl+Shift add, plain
  drag on background = replace); middle-drag / Alt+drag on background = pan; right-drag / Ctrl+wheel =
  zoom (lightbox formula); wheel = pan; Shift while rotating = 15° steps; Ctrl while moving/resizing =
  snap to the dot grid; frame handles: resize on the corner nearest the cursor, opposite corner pinned (single: free, Shift keeps asset ratio;
  cropped: proportional; Shift on a cropped item drops the crop), top knob rotate; multi-selection
  scales uniformly / rotates about the common box.
- Crop: hold **Alt** over an item → grips on edges/corners (drag = crop that edge, picture stays put; drag
  back out to restore); **Alt+drag on the picture** pans it inside the crop. Rendering: cropped `<img>` is
  sized by width only (`width = 100/crop_w %`, `height:auto`, `translate(-crop_x, -crop_y)`), so it can
  never be stretched; an uncropped item shows a cover-fitted image, and `cropBasis()` starts a first
  crop from exactly that window (no jump). Mirror flips the whole thumb area (crop stays in
  un-mirrored source coordinates; `cropAxis` accounts for flips and rotation).
- Resolution: items load `/api/thumb` (360px). `syncResolution()` (debounced via `scheduleResCheck()` from
  `worldTransform`, `layoutItemEl`, img `load`, window resize) swaps a visible item's `<img>` to the original
  (`fullResUrl`: `/api/file` for browser-decodable rasters, `/api/psd/{id}/preview` for PSD; no SVG/TIFF/HEIC)
  once the shown source width in device px exceeds 1.25× the thumbnail's, and back below 0.8×. State lives in
  `img.dataset` (`res` = thumb/loading/full/failed, `thumbW`, `fullW`); at most 3 decodes at once, nearest the
  view centre first. An original more than a screen away from the view goes back to the thumbnail too
  (panning a zoomed-in board kept every original it passed decoded). The original has the same aspect,
  so crop maths is unaffected.
- Shortcuts (canvas.js `KEYMAP`; PureRef-compatible where PureRef has one): F frame selection, A frame
  all, Ctrl+A select all (index.html), Ctrl+arrows align, Ctrl+Alt+arrows normalize
  height/width/size/scale, Ctrl+Alt+Shift+↑/↓ distribute row/column, Ctrl+P arrange optimal,
  Ctrl+Alt+N/A/O/D/R arrange by name/addition/order/path/random (repeat reverses), Ctrl+Alt+S stack,
  ↑/↓ front/back, `[` `]` one layer, X/Delete/Backspace delete, Ctrl+D duplicate (new instance),
  Alt+X / Alt+V mirror, Ctrl+Z / Ctrl+Shift+Z undo/redo. Align = "gravity" (items stop against each
  other, padding 10) and Normalize separates overlaps, so results never overlap; Stack overlaps on
  purpose.
- **Board annotations (0.63.0)** — drawings and review notes on a board, made by a SECOND instance of
  annotate.js (`boardAnnot` in index.html, `createAnnotator({board: true, …})`) that canvas.js receives as
  `annot` and hosts. Rows: `scope='board'`, `board_id` = the board (no `target_asset_id`), `data.pts` etc.
  exactly as in the lightbox (see "Annotations / review"), so a drawing is in **world units** (the board's
  own coordinates, same as items), free of any item. `/api/boards/{id}/full` and `GET
  /api/annotations?board_id=` read them through `Library.annotations_for_board` (scope 'board', not deleted,
  by z_index); `delete_board` soft-deletes them with the board. Not part of `.srev` / HTML / PDF / ZIP
  exports (those are per asset, FORMAT.md).
  - *Hosting (canvas.js):* `annot.mount(canvasView)` builds the bar, panel and toast inside the view (the view
    is `position: relative; isolation: isolate`; the panel overlays the right edge, `--an-pw`); the toggle
    button `#boardAnnoBtn` in the top bar (index.html, passed as `annButton`; `.canvas-annbtn` only when a host passes none) and **Shift+A** (`KEYMAP`) switch the mode. `open(id)` calls
    `annot.setAsset({id, kind: "board", name})` at once (before the `/full` fetch, so the previous board's
    drawings never show over the new one) and, once loaded, `annot.bind2d({wrap: viewportEl, media: null,
    isVid: false, board: true, geom: () => ({x0: vx, y0: vy, s: zoom, w, h})})` (w/h = the visible world
    size); `worldTransform()` and a ResizeObserver call `annot.viewChanged()` (a board's layer follows the
    camera with the mode OFF too). `persistCurrent()` awaits `annot.flush()` before the board changes
    (`setAsset`'s own flush is not awaited and would find the item map already cleared); `close()` switches the
    mode off. `bind2d` is called for every board on the same viewport: `attachInput` wires it once (`wired`
    WeakSet) and `setAsset` removes the old `.an-layer` of a board view.
  - *Input:* annotate's capture-phase pointer listeners on the viewport stop left-button / pen gestures
    before canvas.js's item / frame / marquee handlers; middle / right / wheel / Alt+drag (drawing tools) fall
    through to canvas.js (pan / zoom). The canvas keydown handler gives `annot.onKey(e)` the key first; while
    the mode is on the board's own item commands are filtered to `VIEW_KEYS` (F, A, Esc), so X / Delete / arrows
    cannot act on items; Shift+A in KEYMAP turns the mode on (the annotator's own table turns it off, and its
    plain-`A` row is dropped in board mode so A keeps framing). index.html: `annotModal()` makes the board's
    help popup modal for its global handler; Ctrl+A is left to the annotator while the mode is on. Touch:
    canvas.js tracks touch pointers on the viewport (capture, registered before annotate's): the second finger
    calls `annot.abortGesture()` (drops the stroke / shape / move the first finger began, an eraser pass keeps
    what it erased), finishes any item drag and starts a pan + pinch-zoom (works with the mode off too;
    `.canvas-viewport` is `touch-action: none`).
  - *Board mode of annotate.js (`isBoard()` = `S.kind === "board"`, host flag `board`)*: `rowBody` →
    `scope: "board", board_id`; `load` → `?board_id=`; `modeAllows`: every drawing shows all the time (no
    "clean picture" compose / cleanPic), a picked note narrows to its drawings and `goNote` calls
    `host.frameRect` (canvas `frameRect`, fits into the strip left of the open panel); with the mode off the
    layer stays visible (`renderAll`, `viewChanged`; `toggle(false)` clears `S.hover` / `S.hidden`); "Clear" /
    "Select all" act on the drawings touching the visible part of the board (`shownDrawings`). The panel key is
    `sight.annotate.panel.board` (default closed). Skipped / hidden: screenshots (bar, panel, S / Shift+S),
    review state row, versions and carry-over, picture text field, note previews (`notePreview` / `previewBox`
    only handle image / psd / video), frame stamp, onion, video / 3D keys, PDF / page / .srev / ZIP export and
    import (the Export menu keeps *Copy notes as text*). CSS rules that were keyed on `.light.<state>`
    (`an-panel-on`, `an-alt`, `an-regioning`) are keyed on `.an-host.<state>` now (`mount()` adds `an-host`, and
    `an-bhost` for a board); the lightbox-only ones (padding, v3d panels) stay on `.light`.
  - *Gotchas:* a loose drawing (no note) joins the NEXT note whatever its place on the board (lightbox rule:
    `pendingDrawings`); a board's notes panel is hidden-and-stale until shown (renderPanel skips a hidden panel,
    as in the lightbox).
- Not built yet (planned): groups UI,
  frames/connectors, opacity/desaturate UI, export, real multi-user/sync (groundwork only:
  revision/updated_at/deleted_at columns, single mutation path).

## Annotations / review (lightbox)

(The same editor also runs on Canvas boards, scope `board` — see "Board annotations" under Canvas.)

**Audio files (notes only).** `supported()` includes `audio`; `drawable()` does not, so `toggle(true)` refuses and the
A button stays hidden. The panel's composer shows without the drawing mode (`syncPanel`: no `an-read` for audio with
"write"); `.an-audio` hides the picture text, screenshot, region and version strip (CSS), `paintBoardPanel` hides the
PDF / page / ZIP exports and the tracker links. There is no viewer binding (`S.b2` / `S.b3` stay null): index.html
`mountWave` calls `annot.bindAudio(audioEl, .wave-marks)` after `setAsset` (only for the lightbox's `waveLight`, only
when `light.asset` is that file); `setAsset` drops `S.au`. `ctxNow` → `{t}` from the player (3 dp, no frame snap),
`ctxLabel` → `fmtClock` (m:ss.d), `goNote` seeks the player on a pick, `renderMarks` → `renderAudioMarks` (numbered
heads over the waveform; their `pointerdown` stops before the waveform's seek). `focusReady` accepts audio without
a viewer. Test: `tests/test_audio_notes_ui.py` (`audio_notes_e2e.cjs`).

**Toolbar preferences** — one styles object and one frame-stamp look (`sharedStyles`, `sharedStamp` in
annotate.js), shared by the lightbox, compare and the board. Keys: `sight.annotate.styles`,
`sight.annotate.stamp` (hold, grade-line visibility and onion were already one device preference). The tool in
hand is not saved: `toggle(true)` sets the brush. `saveStyles` / `saveStamp` debounce; `pagehide` in the capture
phase (before index.html pushes `settings.json`) and `setAsset` call `flushPrefs`, so a quit inside the debounce
still lands in localStorage before the server copy is sent. The next start would otherwise drop that write: the
server copy replaces localStorage and deletes keys it does not have. Right-click on the pen (`bindAnnoReset`,
a long-press for a finger or a pen) resets every tool, the hold time and the stamp look, in place (a replaced
object would leave the other two annotators on the old one), and puts the brush in hand. Right-click on one
tool icon (`resetTool`) resets only that slot (`rect` also resets the old `ellipse` slot). `pokeStyles` repaints
every open toolbar.

**Saving (the write queue, `OB` in annotate.js).** No annotator writes rows with fetch() itself: `serverCreate` /
`stage` (the 300 ms debounced updates) / `serverDelete` put a full copy of the row into one module-level queue shared
by every annotator (lightbox, board, compare) — one entry per row id, the newest wins (`put {body, create}` / `del`,
`key` = asset / board id). The queue drains single-flight (creates and deletes one by one as POST upsert / DELETE,
plain updates in `/api/annotations/batch`, after two batch failures one by one as PATCH, which never revives a
deleted row), retries with backoff, aborts a request after 20 s, and shows a fixed badge (`.an-outbox`, click =
retry) while it fails. It is stored in localStorage per window (`sight-annot-outbox:v2:<id>` = {ts, entries},
refreshed every 5 s, ts 0 on pagehide); a start adopts the keys of windows that stopped refreshing. pagehide
settles every annotator (open editors commit) and sends the queue with keepalive (60 KB budget). `load()` lays the
queued and the lately landed (30 s, `OB.recent`) writes over the GET's rows (`obOverlay`). Invariants: leave an
asset only through `settle()` (blur an open panel field, `finishEdit`, `stage`) while `S.asset` is still the old
one; never write rows outside the queue (ordering per row id depends on it); `flush()` = stage + wait for the queue.

**Annotator store (`host.store`, R0a of docs/PLAN-coreline.md).** annotate.js makes no call to a server of its own:
no `/api/…` URL, no `fetch()` of the host's API, no `localStorage` read of a setting. What it needs comes from the
host: `host.store` (required), `host.getSetting(key)` → string | null (falls back to localStorage) /
`host.putSetting(key, string)`, and `host.author()` (the name in notes, replies, state events, the review state).
`host.userPanel?(anchor)` opens the host's "You" panel from the notes panel's person button (Sight: `openUserPanel`,
with `host.paintUserBtns` drawing the initials); a host without it (its author is the signed-in user: Coreline) gets
no person button.
`annotator.focusNote(id, assetId?)` → `Promise<boolean>` (Coreline's "Open in review" on a mirrored note): opens the
notes panel if closed (`togglePanel(true)`, so the reader's stored panel on/off becomes "on"), puts a status filter that
would hide the note back on "All", picks the note as a click on its card does (`goNote`: video seek, 3D view, board
fly-to; always picks, never toggles off) and scrolls the card into the list's view. A reply's id (an entry of a note's
`data.replies`, status events too) picks its note, scrolls to the reply and shows its drawings if its eye was off.
**Before the rows arrive** (no file set yet, `load()` in flight, no viewer bound, or an export gathering) the call
waits — one pending request, a newer call replaces it (the older resolves false) — and runs when the rows have landed
and a viewer is bound (end of `load()`, `bind2d`, `bind3d`, the export's end). Pass `assetId` (the id exactly as given to `setAsset`) when the note's file is
not open yet: the request then waits for that file, so the host may call it before or after `setAsset`. It resolves
false at once when the annotator is not mounted, the open file's kind has no review, or the panel cannot show (a host
without a reading panel, not drawing); later when the id is not among the loaded rows (rows that arrive afterwards
through `applyRows` are not waited for), when a file other than the request's is set first, or on `unmount`. A viewer
that never binds (a 3D model that fails to load) leaves it waiting until the next `setAsset` / `unmount`. Not handled:
a tracker lock banner may cover the panel (the note is picked under it), and the eye (`S.hidden`) still hides every
drawing. Test: `tests/test_r0h_focus.py`.
Sight's store is `app/static/sight-store.js` (`createSightStore({api})`); index.html makes **one** and gives it to
all three annotators, because the write queue is one per page and takes the first store it sees (it also sets
`RC.setImageSource(store.shotSrc)`). Imports are relative (`./keys.js`), so the module works under any URL prefix;
the tracker registry / adapters (`trackers-core.js`, `shotgrid-core.js`) are imported by the host, not here.
**CSS tokens:** the injected stylesheet reads every host token as `var(--an-<name>, var(--<name>…))` — `border`,
`border-strong`, `fg`, `accent`, `subtle`, `surface`, `surface-2`, `surface-3`, `muted`, `ok`, `font`, `canvas-bg`,
`bg`, `ui-k`, `bar-h`. Sight defines none of the `--an-*` names (so its own tokens apply); another host maps its
theme onto them (Coreline: `--an-fg: var(--ct-fg)` …). Do not define an `--an-<token>` in Sight.
**Narrow layout (R0d):** the annotator watches its host element (ResizeObserver). Below `host.narrowAt` px of the
host's own width (default 600; 0 = never; a board host never) the host gets `.an-narrow` and `--an-ph` (px), and
the panel sits under the player across the host's width, `--an-ph` tall (a share of the host's height capped by the
window: `sight.annotate.panelh`, default 45 %, 20–75 %; the top edge drags it). With the panel on, any narrow host
gets `padding-bottom: var(--an-ph)`, so a flex / grid host lays its player out above it; the wide rules
(`padding-right`, the bar and toast offsets, `--an-right`) are guarded by `:where(:not(.an-narrow))`, so wide is
unchanged. The lightbox's 3D controls on its bottom edge are lifted by `translate`. Give an embedding host a definite height
(a host whose height follows its content grows with the padding and settles over a few frames).
**Labels (R0e):** every user-facing string of annotate.js and `app/static/viewers/` (buttons, tooltips, menus, the
`?` list, badges, toasts, aria labels, placeholders, the report's / copied text's words) is looked up by a stable key in
`app/static/labels.js` (`LABELS`: key → Sight's English; exported, so a host can build its en.json from it).
`host.t(key, vars)` (optional, read at call time) answers a string with the vars filled in, or anything else to fall
back to English; it is asked only for keys the table knows, must return plain text (the annotator escapes it), and a
throw falls back too. Rules: `{name}` placeholders; a plural is `<key>_one` / `<key>_other`, asked for by the base key
with `vars.count` (the host picks its own forms; the English default uses `Intl.PluralRules("en")`); strings built
from parts are whole sentences per case (e.g. `notes.hintVideo` / `notes.hint3d`, `eye.show.guides`), never English
glued at run time. In HTML the annotator uses `th(key, vars)`: the text is escaped, a string var is inserted as given
(the annotator escapes it or passes markup such as `<b>name</b>`). Key groups: `tool.*` / `toolName.*`, `prop.*`
(`.title`), `opt.*`, `pattern.*`, `font.*`, `props.*`, `bar.*`, `panel.*`, `ex.*`, `rs.*`, `state.*`, `compose.*`,
`note.*`, `notes.*`, `filter.*`, `reply.*`, `event.*`, `views.*`, `pic.*`, `prev.*`, `ver.*`, `trk.*`, `stamp.*`,
`help.*` (the `?` list; `help.group.*` its headings), `msg.*` / `shot.*` / `ref.*` / `imp.*` / `bundle.*` / `eye.*` /
`onion.*` (toasts), `report.*` / `text.*` (the PDF's meta, copied text), `queue.*` (the write queue's badge: the first
annotator's labels), `plate.*` (caption-plate.js, which keeps its own English copy: it is inlined as a plain script by
the review page and the phone app), `vbar.*` / `vpos.*` / `vcache.*` / `view.*` / `m3d.*` (the viewers: their host's
`t`, Sight's `viewerHost` and `model3dHost` pass none). `compare.*`: compare.js (see Compare host below). A key never changes meaning: a new text is a new key.
`tests/test_r0e_labels.py` checks that every key the code names exists and drives a host whose `t` answers «key».
Not covered: what index.html draws around the viewers (the video bar's own DOM, the lightbox), `dictation.js`, the
tracker adapters' own messages (`e.message`), RC's pattern names elsewhere (review page, phone app).
**Permissions (R0f):** `host.can(cap)` → boolean (optional, asked at call time), for a host with per-role rights
(Coreline ADR-0039 enforces them on its server; its GET returns `caps`). Caps: `"write"` (draw, notes, replies, edit /
delete, reference images, picture texts, screenshots, `.srev` import, carry-over from the previous version, tracker
sync), `"noteState"` (a note's state switches), `"reviewState"` (the file's review state). No hook, or any answer but
`false`, = allowed (Sight passes none); a throwing hook = refused. Without `write`: drawing cannot be turned on
(`toggle(true)` → false and a `msg.notAllowed` toast; the lightbox's `#annoBtn` is hidden), the panel is read-only (no
edit / reply / delete buttons, no composer, double-click edits nothing, the attached picture's plate is not editable,
no carry-over / import / tracker ▾) — reading, picking a note, its frame / view still work. Without `noteState` /
`reviewState` their buttons render `disabled`. Every path refuses on its own too, whatever the UI shows: `commit(ids,
mutate, merge, cap = "write")` refuses before `mutate` (callers restore their live preview before committing) and
repaints; an undo / redo entry keeps its `cap` and is refused (left on its stack) without it; a move / handle / crop
drag, a Ctrl + right-drag resize and the eraser put the drawings back; `setStatus`, `addNote`, `addRefs`, `screenshot`,
`importFile`, `carryOver`, `trkSync` check first. The host calls `annotator.refreshCaps()` when its answers change (a
role edited live): without `write` it ends an open panel editor (refused), aborts a drag, leaves drawing, closes the
attached-picture view, and repaints the panel and buttons. `setAsset` leaves drawing when the new file's answer says
no. `annotator.can(cap)` gives the annotator's view. Rows already in the write queue are still sent (the server
judges them). Gated on `write` alone: a `.srev` import and a tracker sync, which may also change note states. Not gated:
the stored note previews (`store.previews.put` / `prune`, a cache) and settings. `tests/test_r0f_caps.py` (`tests/r0a_host.html?caps=1`).
**Compare host (`createCompare(host)`, R5 of docs/PLAN-coreline.md).** compare.js is hostable like annotate.js:
Coreline vendors it byte-exact under `/vendor/sight/` (its `tools/dev/sync-sight.mjs`) for its screening screen.
Rules: its imports are relative (`./keys.js`, `./video-cache-bar.js`, `./viewer-input.js`, `./cursors.js`,
`./labels.js`, `./review-core.js`; none of them imports a `/static/` path) — keep it so; every user-facing string goes
through `host.t` by a `compare.*` key of labels.js (bar texts / tooltips / aria labels `compare.<button>[.title|.aria]`,
layouts `compare.layout.<k>[.title]`, blends `compare.blend.*`, the timeline `compare.tl.*` / `compare.time*` /
`compare.mark.*` / `compare.lane`, chips `compare.chip.*`, `compare.add[.title]`, toasts `compare.msg.*`, the "?" list
`compare.help.*` — groups `compare.help.group.*`, key-column words `compare.help.key.*`, `compare.help.title` for the
host's overlay title; key combos like `Shift+M` stay as they are), Sight passing none. Host members:
- required: `store` (`mediaUrl`, `fps`, `loadRows` — the calls the video viewer makes), `mediaSrc(asset)` (the frame's
  source), `putSetting(key, string)` (`sight.compare`, the look), and `assetById(id)` (or `api(path)` for
  `/api/assets/<id>`); optional: `versionsOf(id)` (the "+ Add" menu), `t`, `container`, and the hooks listed in
  compare.js's header (`onOpen` / `onView` / `onPlaced` / `onTime` / `onClose`, `onAnnotButton`, `showHelp`,
  `openInLight`, `paintModes`, `toggleLib` / `libOn` (the ◧ button, Sight's library split), `loadTurn` / `saveTurn`, the cache and snap hooks), `getSetting(key)` → string | null (the
  look, `sight.compare`; without it localStorage, Sight's). `assetById` may answer a promise.
- bar buttons follow the hooks: no `toggleLib` → no ◧ (`.cmp-libb`); no `onAnnotButton` → no ✎ (`.cmp-annb`) and no A / C / Shift+H rows in `helpGroups()`;
  no `showHelp` → no `?` button nor its "?" row (`.cmp-hint` is always empty since 0.175: the bar's spacer); no `paintModes` → no ◱ place-holder (`.cmp-maskb`); `guides: false` → no guides button (`.gd-anchor`) nor its "?" row (Sight binds
  guides.js to `#guidesBtn` in `onOpen`). `.cmp-bar [hidden]` is `display: none !important`, so a host's own `.btn`
  rules cannot show them.
- optional store calls: `convertForPlayback` (missing: no playback copy when the browser cannot decode a file, and no
  scrub copies), `video.scrubUrl` (missing: no scrub copies — a drag seeks the files), `video.focus` / `video.cache`
  (missing: no RAM windows, no green on the lanes).
- `container` (an element, read at `open`): the `.cmp` overlay is appended to it as `.cmp.cmp-in`
  (`position: absolute; inset: 0`), so the host keeps its own top bar and gives the compare a positioned box of a
  definite size; a ResizeObserver on the container (and the stage) re-places the media. Without it: the fixed overlay
  on `document.body` (Sight). In a container the "+ Add" menu and the compare's toast are placed inside the overlay
  (`.cmp-in > …` absolute; without one both stay fixed on the window, as Sight's split view needs); the chip drag
  ghost stays `position: fixed` (a container under a CSS transform would offset it). `flash()` (module-level) is
  Sight's, always on body.
- the timeline row (`.cmp-tl`: speed · clock · track · loop) is drawn with `video-timeline.js` (a new relative import:
  Coreline's sync must take it too); it wraps: the track is `flex: 1 1 240px`, so when the buttons and the clock leave it less
  than 240 px (a phone, a narrow host frame — no media query, it follows the frame) it takes a row of its own.
Tests: `tests/test_r5_compare_host.py` (`tests/r5_compare_host.html` served under `/vendor/sight/`, `/static/` blocked).

Store members (`?` = optional: missing hides the control and skips the feature):
- rows: `loadRows(scope "asset"|"board", id)` → rows; `writeRow(req, extra)` → a Response-like `{ok, status}`, with
  `req` = `{op: "create", id, body}` (the full row, an upsert) | `{op: "patch", id, body}` (only `obFields`: `data`,
  `z_index`, `color`, the box, `shape_kind`) | `{op: "delete", id}` | `{op: "batch", items: [{id, …obFields}]}`, and
  `extra` = `{signal}` (a drain; aborted after 20 s) or `{keepalive: true}` (pagehide, called synchronously).
  **Stamps** (ms numbers): a create's body carries `created_at` (the loaded row's, or the time this client first
  wrote it) and `updated_at`; a patch / batch item carries `updated_at`; a delete carries `at`. `updated_at` is the
  queue entry's own time, so a stale entry replayed later carries its old time. Sight's server ignores all of them (it
  stamps rows itself). `loadRows` must return `created_at` / `updated_at` as ms numbers, `updated_at` being the
  server's own write time (`obOverlay` compares it with this machine's send time).
  **The store contract** (what the queue relies on): a create upserts; a patch / batch item of a row that is gone on
  the server is skipped, never revived; 2xx = landed; 4xx other than 408 / 429 = refused for good (dropped, the
  badge's note); anything else or a throw = retried with backoff; a batch that failed twice goes one by one.
- `setReviewState(aid, state, author)` → `{history}`; `versions?(aid)` → the version list; `fps(asset)` → number (0 =
  unknown); `mediaUrl(aid, {copy})` (the original for note-preview seeks); `convertForPlayback?(aid, onProgress,
  alive)` → `{ok}`.
- shots: `putShot(blob, type)` → `{id}`; `shotUrl(id)`; `shotSrc(id)` (a reference image's picture, "" = none);
  `shotBlob(id)`.
- `previews?` (stored note previews): `list(aid)` → `{keys, v}`, `url(aid, tok, v)`, `put(aid, tok, v, blob)`,
  `prune(aid, keep)`. Without it every preview is made in the browser each time.
- `exportReview?(kind "pdf"|"html"|"zip"|"package", payload)`; `importReview?(bytes, {restore, before}|null)` → a
  Response (404 = the media is not in the library). `exportKinds?` (an array of those kinds) narrows the Export menu
  to the listed ones (the per-file entries and a sequence's "all clips" block alike; the export backdrop shows only
  while a picture kind — pdf / html / zip — is listed); missing or not an array = every kind (Sight), `[]` = none.
  Coreline: `["package"]`. The "all clips" entries call `host.seqExport(kind)` with the menu's own names
  `pdf` / `zip` / `html` / `pkg` (not `package`).
- `trackers?`: `api(key, p, opts)`, `rows(aid)` (with tombstones), `importPackage(pkg)` — the link ▾.
- `dictation?(opts)` → dictation.js's `createDictationUI` (the mic; hidden without it).
- `video` (the video viewer's RAM window, scrub copy and scrub sound, R0b-2) and `model` (the 3D viewer, R0c):
  `resUrl(aid, url)` (a URL a loader asks for, resolved against `mediaUrl(aid)` → the sibling resource; Sight:
  `/api/model-res/<aid>?name=`), `nameUrl(aid, name)` (a USD layer's texture by bare name), `glbUrl(aid)` (the
  optional `.usdz` → GLB conversion; a failure falls back to three's USDLoader; `null` = no conversion: USDLoader
  straight away, no request, its own error on a broken file), `companions(aid)` → `[{slot, id}]`
  (pictures at `mediaUrl(id)`), `turns(aid)` / `setTurns(aid, n)` and `cam(aid, slot)` / `setCam(aid, slot, cam)`
  (Sight: the settings `sight.v3dRot` / `sight.v3dCams` through `putSetting`). These are the viewers' store members,
  not the annotator's.
- `mergesOnServer` (Sight: false). True: an undo / redo writes the restored note stamped now, part by part as
  `mergeRows` judges it (`undoStamp`): `edited_at` if the content differs from the note now (or it comes back from a
  delete), `status_at` if the state differs, `edited` on a changed reply, a dropped reply as a tombstone
  (`{id, created, deleted}`; state entries are kept). False (Sight): undo restores the old stamps, so an undone copy
  never wins a later `.srev` merge against someone's newer edit.
- Live updates (the annotator's API, not a store member): `applyRows(rows)` applies whole rows by id to the open file
  (`deleted_at` removes a row, also one with a patch queued here, which is dropped; a `status` row sets or clears the
  review state) and returns the ids changed now. Rows wait (`S.applyQ`, retried every 250 ms) while the file loads,
  during a gesture, while an editor is open (text / pin, a note / reply field, a caption plate) or while this window's
  review-state write is on the way. Left alone: rows of another asset / board or with no target, an older copy
  (`updated_at` below the newest seen, `S.seenAt`, or below a landed write's send time), a row with a write of this
  window queued or debounced. Undo / redo steps touching a changed row are dropped, so an echo of one's own write that
  the server changed (a merge) also drops that step. A changed row calls `host.onReviewChanged` (via afterChange):
  a host must not re-fetch and re-apply on it in a loop. Sight does not call it (`reload()` re-reads, clears undo).
  It assumes one clock: the store's `updated_at` and this machine's send times are compared (as in `obOverlay`). A
  state row older than the one held (loaded, applied, or this window's own `setStatus`) is ignored.
- `queue: {prefix, legacy?}` — the write queue's localStorage keys: prefix + window id per window (Sight:
  `sight-annot-outbox:v2:`, legacy `["sight-annot-outbox:v1"]`; default `annot-outbox:<kind>:`). The prefix ends
  with ":" and its parts hold no ":" (a key is adopted only when what follows the prefix has none). One store object
  per page: the queue starts on the first `createAnnotator` (`obStart`), another store throws. Window ids never hold
  ":" (the adoption rule depends on it).

**Reference images** (kind `image`, FORMAT.md) — a drawing whose picture is a shot (`/api/review/shots`, stored by
`storeRef`: decoded in the browser, ≤ 2048 px, PNG when the source may have alpha else JPEG). Added by `addRefs`
(annotate.js) from a drop on the surface (`onRefDrop`: OS files, or `application/x-sight-ids` from the grid via
`host.pictureSources` → index.html `pictureSource`), a click with the tool (`pickRefs`), or *Add selected*
(`host.selectedPictures`). Not on boards (`host.refImages: false`; a board places pictures as items). Scaling is always
uniform (review-core `transformItem` / `xfDrag` treat it like text). Crop mode (`S.crop`, `cropItem()` gates it to the
one selected editable visible image): `cropFrame(d)` = the whole source picture in doc units (origin + rotated axes +
units per picture), `applyCrop` sets the window and a box that keeps the picture where the frame had it; grips move
an edge, "pan" slides the window; the overlay (`cropSvg`) is in the `.an-ui` layer. Canvas exports await
`RC.imagesReady` (composeView, gatherReport1); `RC.setImageSource` is set by each client (annotate.js with its first store,
the HTML page, the phone's `refShots` which makes object URLs ahead since the core asks synchronously).

**Library beside the lightbox** (index.html, `state.lightSplit` / `lightSplitRatio` in `sight.layout`, Tab and
`#libBtn`) — reuses the board split: `applyViewDom()` shows the grid at its ratio, `#splitHandle`, and behind the
lightbox either the board (still open) or the empty `#lightSlot`; `placeLightSplit()` sets the fixed lightbox's
`left` to the divider's right edge (ResizeObserver on the grid); `body.light-split` hides the inspector. Only while a
viewer is open (`lightSplitOn`: the lightbox, or a comparison opened from the library with no lightbox under it — the
`.cmp` overlay follows `--light-l`; compare's `onOpen` / `onClose` re-run `applyViewDom` then, the close in a microtask
because `cmp.isOpen()` is still true inside `onClose`); closing it restores the layout. In the compare the ◧ is
`.cmp-libb` (host `toggleLib`), and Tab works there too. The divider's double-click (stacked) is ignored
there. Tab also toggles the board split (`toggleCanvasSplit`); `#splitBtn` sits at the left of the top bar.

**Notes panel vs drawing** — two modes: `S.on` (drawing: tools + the panel per `S.panelOn`) and reading
(`S.readOn`, `sight.annotate.read[.board]`): the panel alone, `.an-read` hides the composer; a click on a note /
its picture still picks it and goes to its frame / view / board place. `togglePanel` flips the flag of the mode in
use; the notes button (`#notesBtn` in the lightbox bar, `#boardNotesBtn` in the top bar via `host.notesBtn`) and
`C` open it in either mode. With the mode off a picked note narrows the drawings to its own (`modeAllows`).

**Board notes' place** — a board note's `ctx.bv` (canvas.js `viewRect()`: the rectangle left of the panel); its
card picture (`boardPreview`) shows that rectangle with its drawings; a click → `flyToNote` → `frameRect(…,
{smooth, pad: 0})` → canvas.js `flyTo` (ease-in-out cubic, zoom on a log scale, stopped by any press / wheel).
Older notes without `bv` fall back to their drawings' bounds.

**Drawings while just watching** — `shownOff()` (annotate.js): a board, or a 2D picture / video, keeps its layer
on show with the mode off (not editable, `pointer-events: none`); `modeAllows` shows every drawing of the frame
then (no compose / clean-picture / pin narrowing, except on a board), the tick keeps running while there are
drawings so a video's follow its frame. `S.hidden` is the one hide flag: the toolbar eye, `#drawEyeBtn` in the
lightbox bar / `#boardEyeBtn` for a board (`host.eyeBtn`) — the only eye since 0.74 (none in the toolbar), shown
when there are drawings, while drawing or while watching where they show (`paintEye`) — and Shift+H.

**Onion skin** — `onionFade()`: video, while drawing; the drawings of the last annotated span before the frame fade
out and the next span's fade in, linearly over the gap (1 s at the clip's ends); applied as inline opacity in
`paintVisibility` (no `.ghost` class any more).

**Sequence export** — index.html `seqExportAll(kind)`: finds the clips with notes (`/api/annotations`), visits
each (`seqGo` + `seqWaitClip`: clip on screen, annotator bound and loaded, fps known), takes `annot.report(kind)`
(= `gatherReport`), then POSTs `/api/review/export/pdf-all` | `zip-all` (`review.build_pdf_all` merges per-clip
PDFs and numbers the pages through; `build_zip_all` puts each clip under "NN name/") or one `/export/html` per
clip; `.srev` needs no pictures and no visits: `/export/package-all` with every clip id, the server keeps the clips
with notes or tombstones and writes one bundle (FORMAT.md "Bundle", `review.build_bundle`). Afterwards `seqGo` back to the clip / time it started from.

**Data** — rows of `annotations` with `scope='asset'`, `target_asset_id` = the asset. `kind` /
`shape_kind`: `stroke` brush|pencil|marker (`data.pts` = flat `[x, y, pressure, …]`), `shape`
rect|ellipse|line|arrow, `text`, `pin`, `note` (the review comment: `text, author, created, status
open|progress|done, status_at, edited_at, shots: [shot ids], replies: [{id, text, author, created,
edited?, deleted?, shots?: [shot ids]} | {id, event: "done"|"progress"|"open", author, created}],
from?: {id, asset, name}` when copied from a previous version — `event` entries log state changes
in the thread and are never edited; reply pictures are review_shots like a note's, packed into
`.srev` `shots` by `build_package` and remapped on import), and
`status` — the asset's review state (`data.state` review|changes|approved|null, `data.history`
[{state, author, at}] with state "" = cleared; the newest row wins, `Library.set_review_status`
keeps one row per asset, appends to the history and on clear keeps the row with state null; it is
not an editable item in annotate.js). A drawing points at its note with `data.note`. Ids are 16 hex chars
made by the client; `POST /api/annotations` with an existing id revives the (tombstoned) row — undo
of a delete relies on that. The x/y/w/h columns hold the drawing's bounding box only for queries;
the geometry is in `data`.

**Coordinates** — "doc" units: image/video pixels (the viewer's `geom()` = `{x0, y0, s, w, h}` from
`attachViewer`); 3D: screen space of the 3D host, 1000 units high, origin at the centre (the
perspective camera keeps its vertical fov, so this holds across resizes). Sizes in tool styles are
screen px and are converted on creation (`LEN_KEYS`), so a 4 px brush looks 4 px at any zoom.

**Context** — `data.ctx`: video `{t, hold}` (visible from t for max(hold, one frame); hold −1 =
whole clip), 3D `{vk, cam:{p,t,fov,turns}}` (+ `v3d`, a copy of `state.v3d`, on notes). A 3D
drawing shows only while the live camera matches its view within 0.4 % of the camera distance
(`camMatch`); orbit damping is switched off while annotating so the camera stops exactly. Images:
no context, always visible.

**Format** — the rows, package and merge rules are specified in `docs/FORMAT.md` (the contract with
the HTML page, the mobile app and the owner's tracker). A drawing made on a reply carries
`data.reply` besides `data.note`; annotate.js hides it with a deleted reply / the reply's eye toggle
(`S.hiddenReplies`, session only) and deletes it with the reply.

**Shared core** — `app/static/review-core.js` is a plain script (no imports, sets
`globalThis.SightReviewCore`, `module.exports` under Node) holding the geometry → primitives
(`primsOf`, `primSvg`, `primCanvas`, `drawCanvas`, `svgMarkup`), bounds / hit tests / transforms,
`validItem` and the JS merge (`mergeRows`, `mergeReplies`, `mergeHistory`, `contentAt` — a port of
`Library.import_annotations`). annotate.js imports it for its side effect and destructures the
global; `review.build_html` inlines it verbatim into the HTML page (`core_js()` refuses a source
containing a closing script tag or an HTML comment opener). `tests/test_merge_parity.py` runs the
Python and the JS merge on `tests/fixtures/merge_cases.json` and compares every row. It also holds the
pickers' shared look: `PATTERN_LABELS` / `patternIcon(id)` (the lasso's fill patterns, inner SVG of a 24 × 24
currentColor icon), `TOOL_ICONS` (lasso, stroke arrows) and `hatchMetrics(d)` (a lasso's spacing / hatch width as drawn — Sight's *Lines* control starts from it) — Sight's props bar and toolbar and review-draw.js both
draw from them (review-draw reads them on open: RC is looked up then, not at its load).

**Colour correction areas** (kind `grade`, FORMAT.md; tool `grade`, `G`) — live, each area is a div in
`.an-grades` (the first child of `.an-layer`, under both SVGs, so it turns with the layer) over the area's bounds
padded by 1.5 × feather: `backdrop-filter` = `RC.gradeFilter(d)`, masked by a data-URL SVG of `RC.gradePath(d)` in
doc units (blurred by feather / 2). The mask is remade only when the path / box / feather change (`div.__key`);
pan / zoom only moves the div (`placeGrade`, from `syncViewBox`). `.an-layer`'s `isolation: isolate` is not a
backdrop root (Chromium: filter / opacity / mask / clip-path / backdrop-filter / blend are), so the backdrop is the
media below — keep it that way: a `filter`, `opacity < 1` or `mask` on `.an-layer` or `.an-grades` would empty the
backdrop and the correction would vanish. The SVG overlay holds only a dashed outline (`gradeSvg`: a mask hides
its inner half, so a brush stroke crossing itself shows no inner lines), shown only while annotating
(`.an-edit`) and per the outlines switch (`.an-nogl`, `sight.annotate.gradeLines`). Exports: `RC.drawCanvas`
applies every area first (`gradeCanvas`: reads the pixels under the area, runs `gradePixels`, draws them back
through the feathered mask with `drawImage`, so the canvas's clip holds), then the other drawings. `hitAt` picks a
mark before an area whatever their z; the eraser takes an area only by an edge (`RC.gradeEdgeAny`).
Adding / cutting (0.119): a Shift / Ctrl (or bar +/−, `S.gradeOp`) press inside an area (`gradeTargetAt`) starts
`beginGradePart`: the stroke is pushed into the live item's `data.parts` (in memory only) and every renderer draws it
through `RC.gradeShapes` (the mask: shapes in order, added white / cut black, in a luminance `<mask>`; canvas:
`destination-out`). `finishGradePart` bakes it with `RC.gradeBake` (grid of half a screen pixel, pixel-edge
tracing, Douglas-Peucker one cell, smoothed by `gradePath`'s smoothPath) into `pts` + `rings`, restores the
pre-press snapshot and commits the baked data as one step; `parts` must never reach the server.
Other clients (0.120): the HTML review page and the phone draw an area corrected inside the drawings' SVG overlay —
`RC.svgMarkup(items, numOf, {media: {href, vb}})` prepends `gradeSvgMarkup`: the picture the overlay lies on, once
as an `<image>` in `<defs>`, then per area a `<use>` through `gradeFilterSvg` (the CSS chain as SVG primitives in
sRGB, equal to `gradePixels`) and a `<mask>` of `gradeMaskSvg` (the same markup annotate.js's live div uses as its
CSS mask, over `gradePadBox`). An area overlapping earlier ones uses them as its source (nested `<use>`; past a cost
of 32 renders it falls back to the plain picture). Ids are `rcg<seq>-…`, unique per page. With media the dashed
outline is dropped unless `gradeLines: true` (review-draw.js shows it on the editable areas only). The phone's
playing video has no picture URL: `gradeMirrors` puts one canvas per area in `.sv` (the frame's area box copied in
on every `paintOverlay`, CSS `filter` = `gradeFilter`, CSS mask = the area's SVG in doc units fitted `meet`,
`object-fit: contain`, turned by `turnEl` like the player) — overlapping areas do not compound there.

review-draw.js (0.121) has its own *Colour correction* slot (`grade`, `G`): `pen.grade` (mode, `soft` index into
`FEATHER` screen px, the four values — saved with the pen) is what a new area gets; `gPick` is the area the grade
tool's sliders tune (the one just drawn, or picked by a tap), with the select tool it is the selected areas
(`gTargets`). The sliders are drawn divs driven by pointer events (`gradeSlider`), not range inputs — the canvas
eats touchmove and is `touch-action: none`. A slider drag edits copies (`gEdit`, made on its first move) and makes
one undo step when it ends (`endGEdit`, also run by `stopAdj`). No add / cut (Shift / Ctrl drag) there: that stays
Sight's (`gradeBake`).

**Tool vs. stored type** — a tool id is not always a drawing type: Sight's *Lasso* tool (`lasso`) makes a
`stroke` / `brush` row with `data.close` (FORMAT.md), and annotate.js maps such a drawing back to the lasso's props
with `propType(it)` (props bar, Ctrl + right-drag, `setProp`'s "does this key apply" check); everything that draws or
hit-tests keeps using `typeOf` (= brush). The *Stroke arrows* tool's id `arrows` is the stored type itself.
review-draw.js keeps both as kinds of its brush / arrows slots (`BRUSHES` lasso, `ARROWS` stroke).
`ctxVisible(c, at)` is the one visibility rule for a context on a frame (`{t, fps}` video, `{vk}`
3D, null = picture); annotate.js `visibleNow` goes through it. `drawingRow(it, at)` makes a
FORMAT.md row (bbox columns from `boundsOf`) from an editor item.

**Picture texts and the text plate** — a note's `data.captions` (FORMAT.md) holds each picture's
own text; `review-core.js` `picKey` / `captionOf` / `withCaption` read and write it (frames match by
the caller's own frame rule). `app/static/caption-plate.js` (ES module, imports `./keys.js`, injects
its own CSS) is the half-transparent plate shown over a full-screen picture: `createPlate(parent,
{storeKey})` → `{set(content), destroy()}` (the HTML reviewer page gets it as a plain script:
review.py `plate_js` drops the import / export keywords of it and keys.js and defines
`SightCaptionPlate`); bottom centre 80 % wide, five lines then a scroll; a tap
folds it into an icon, a drag sticks it to the nearest side (sides: 25 % × 80 %), side / fold kept in
localStorage. Text longer than the plate scrolls by a drag on it (finger: native pan-y; mouse / pen:
`g.scroll`, words follow the pointer) and only the head moves the plate; a middle-button drag anywhere
on it scrolls the same way (`pan`, like index.html `attachPanScroll`, no browser autoscroll). It stops pointer / wheel / touch events from reaching the host (the host's
capture-phase listeners must skip `.scp` targets themselves — annotate.js `onDown` / dblclick do).
Used by annotate.js (on the lightbox surface while a note is picked and one of its pictures is on
screen — `paintPlate` runs every tick — and over an attached picture in `showShot`; `onSave` edits in
place) and by the phone's viewer (`onEdit` opens the app's text sheet); `tools/build_pwa.py`
publishes it as `core/caption-plate.js`.

**Transform (select tool)** — `review-core.js` `xfBox / xfHandles / xfAt / xfStart / xfDrag /
xfSvg / XF_CURSOR / snap15`: handles, hit test, the drag math (move, 8 scale handles, rotate, line
ends / bend) and the selection markup, shared by annotate.js (screen-px overlay: `map` = toScreen,
`u` = 1) and review-draw.js (doc-unit overlay: sizes × doc-per-px). While the rotate knob is
dragged, `D.at` = the pointer: the knob is drawn there with an arm from the pivot (the box centre),
the angle is atan2 about the pivot, so a longer arm turns finer.

**Drawing canvas** (`app/static/review-draw.js`, `SightReviewDraw.open`) — shared by the HTML page
(inlined) and the phone app. Tools: select / transform (`V`), brush, highlighter, arrow, rect,
ellipse, **text**, colour correction (`G`), eraser (Ctrl held = eraser for that stroke). Alt held over a drawing tool (`altCam()`, state `altHeld`,
class `.an-alt` on the lightbox) lets the press through to the viewer (`onDown` returns before `grab`) and
makes the bar / notes panel pointer-inert. The bar (`.dtools`) is built from
`SLOTS`: two slots hold kinds — *Arrows and lines* (`ARROWS`: heads / dash, `line` = shape_kind
"line") and *Shapes* (`SHAPES`: rect / rounded / ellipse, outlined or filled); `pen.arrow` /
`pen.shape` (saved with the pen) pick the kind, `pen.tool` stays the drawing tool key (arrow /
rect / ellipse). A tap on a slot shows its row (`.dfly`, above the bar); a pick, a touch on the
picture, another slot folds it. The rows are `.dfly.rd-panel` (the bars' own look). The *Text*
slot's row is switches (`TEXT_OPTS`: bold, italic, underline, `bgOn`, outline = 6 % of the size,
align cycles; the box (a switch: switched on, it shows its colours `TEXT_COLORS`) and the font
(`FONT_IDS`) use a second row `.dsub` above it — `openSub`) on `pen.text` (also `bg`, `outlineColor`). The Shapes row ends with
*Fill colour* (`fillButton` → `subRow("fill")`): `pen.fill` (null = the line's colour at 0.3, else
that colour at 0.6; the second row: the line's own, then six colours), saved with the pen; recolouring a selection moves a fill only when it
followed the line (saved with the pen, used by a new text); a switch also styles
the text being typed (`edit.it.data`, restored from `edit.before` on cancel; `commitText` compares
`styleOf`) or, with select + texts selected, those texts (copies, one undo step). The Arrows / Shapes
slots do the same with select + arrows / lines or rects / ellipses selected (`groupSel`, `restyleSel`,
`applyVariant`, `setFill`): the choice restyles them and the tool stays select; with nothing of that
kind selected a pick takes the tool as before. While typing,
`mousedown` on the slot / row is prevented so the field keeps the focus (the phone keyboard), and a
resize does not fold the row. `closeFly` hides the row at once and removes it a tick later: the
picking click is still on its way to the host's document handlers, and a detached target reads as
"outside the canvas" (the HTML page then closed an empty new-note draft). The colour is the
`.dcol` circle at the row's end with the colours in its flyout (`useColour`). The trash deletes the selection,
else every item drawn here (one undo step). Ctrl+C / Ctrl+X / Ctrl+V (select tool, exact modifiers via
`ctrlOnly`): `copySel` / `pasteClip` keep copies in the module-level `clipboard` (doc units, shared by
every canvas opened on the page, so a copy crosses frames / pictures); pasted copies get no `id`, no
`note` / `reply` / `ctx` (the host assigns them), `z = ++zc`, offset 20 screen px — 0 for the first paste
after a cut (`clipCut` = the cut objects; not when an undo has put them back) — or moved to the picture's
centre when the clipboard lies wholly outside `vb` (no rescale between pictures of other doc sizes). The
same three as buttons for touch: `.dclip` under the top bar, shown with the select tool and a selection
or a clipboard. Undo keeps whole `items` arrays: a transform drags
*copies* of the selected objects (`stroke.prev` restores on a tap / cancel), never objects an undo
state holds. View: `screen = V.o + Rot(V.r)·diag(V.z·V.m, V.z)·(local − box centre)` (`fwd0` /
`inv` / `pin` keep a local point under a screen point for pinch, wheel, right-drag zoom); two
fingers zoom + pan + turn (snaps to quarters within 6°), the top bar mirrors / fits (no turn
button since 0.33; fit straightens to the nearest quarter, the box size swaps on 90 / 270).
`o.view {rot, mirror}` opens it that way, `o.onView` hears the mirror button (it reports the
host's quarter `viewR` unchanged; a two-finger turn goes back through `onNav`). The text field lives inside the
transformed box (box px = doc / (vb.w / BW)), so it turns and zooms with the picture. Text:
the field opens on pointer *up* (iOS shows the keyboard only from a touch-end gesture), a tap on a
text drawn in this session edits it, a tap elsewhere / Done / Esc commits, empty text removes it;
Sight's text defaults (dark box 0.6, size 24 screen px at the current zoom → doc units).
The bars float over the picture (`.dtop` / `.dbar`, colours from the host's `--rd-bg / --rd-ov /
--rd-fg / --rd-line`, dark by default); fit centres the picture between them when it fits there,
else on the whole screen — unless the host passes `o.fitBox()` (a viewport rect: the picture is
fitted into it with no padding, bars ignored) and `o.nav {z, r, o}` (its own zoom / extra turn /
offset from that fit, opened with; `o.onNav` gets the view back on close, relative to the fit
centre and the quarter turn last reported by `onView`). Gestures: hold (450 ms, touch / pen, ≤ 8 /
4 px) with a tool → `adj`: the stroke it began is aborted, then one axis per hold (the first
10 px), maths in `RC.sizeOpDrag` / `RC.opAfter` (review-core.js, shared with annotate.js's
Ctrl + right-drag `startSizeOp`): a sideways drag sets `SIZE[tool]` as a ratio of what it had (×16 per
view width, clamped to `SIZE_RANGE`), a vertical one `OPAC[tool]` (up = more; 0.05…1, 0.8 × height =
full range; none for the eraser, always size; new items take `OPAC`), preview `.dsize` on the left
("px · %"); with select + a selection, copies are adjusted (x = width key `WKEY[kind]`, y = opacity),
one undo step. When a pinch / pan / right-drag zoom ends (`settleView`, the
player's rule): z < 1 → fit with the turn to the nearest quarter, z < 1.04 straight and < 24 px
from `fitC` → exactly fit; eased .2 s (transform / size), started from the angle nearest the
target so 0° / 360° never spins round; any move clears the ease (`unease`). The wheel stops at fit
and recentres there. Sizes are per tool (`SIZE0` defaults), saved with the pen
(`sight-review:pen` `sizes`, `opac`); a hold on a tool button resets that tool's size and opacity. Two / three touches
down and up within 400 ms, none moved 14 px → undo / redo, the view restored to before (`tap`).
`SightReviewDraw.pinch(g, a, b)` is the two-finger zoom / turn rule, shared with the phone player. A tap on the tool in hand puts it down (`pen.tool = null`, never saved;
each open starts with the last real tool): one finger then calls `o.onScrub({phase, dx, dt, fine})`
if given, else pans; such a finger that comes up within 500 ms having moved ≤ 10 px calls
`o.onTap()` (the phone: play / pause). `o.onTool(tool)` hears a tool taken up / put down;
`handle.live(node)` puts a host node (`.dlive`) in the picture's place (`.dbox.live` hides the
img), `live(null)` takes it out. Video sessions: `o.frameKey` + `o.frames {key: items}` make it multi-frame —
`store` keeps each other frame's `{items, undo, redo}`, `handle.setFrame(key, src, pending)` swaps
them (and the picture, dimmed while pending), `o.onFrames(keys)` reports frames holding drawings,
`o.footer` sits above the tools, `o.onKey(e)` lets the host take keys; Done → `onDone(items,
[{key, items}])`. `open()` returns `{setFrame, close, live, frameKey}`.

**Visibility on the desktop** (annotate.js) — `ctxShown(it)` is the base rule (ctx on screen,
reply not hidden / deleted, its note still exists — a drawing of a deleted note never shows);
`visibleNow` adds the view mode (`viewMode()`, cached per microtask, reset in `afterChange` /
`paintVisibility`): **compose** (the note field focused or filled, a stroke / shape being drawn, a
new text, screenshots or unattached drawings waiting) shows only unattached drawings = a clean
picture for the new note; **pin** (a note clicked — its card or a video / 3D preview frame in it) only that note's; a click on a
screenshot in a note opens it full size and does not pin.
Hover changes nothing on the picture (0.44.3 removed the hover mode and `S.focusNote`; the only state is
`S.pinFocus`). `S.cleanPic` (set by `addNote`) is the clean picture after a note is made: no note's drawings
show until its card is clicked (pinned); compose and pin clear it (`viewMode` / `modeAllows`).
Hit tests, the eraser, selection and "clear on screen" follow `visibleNow`; reports and exports
use `ctxShown` (every drawing on that frame). Cards show the note's own drawings (and each reply's)
over the clean picture / a video frame from a hidden second player (`previewFrame`, per asset). In 3D
the pictures are stills from each view (`view3dPic`, kept per asset / view / camera / hidden meshes / explode, not per shading: a light change
does not re-render them; made with the camera moved and put back; skipped during a drag); `view3dBox` draws the drawings in the host's units.
Preview store (0.113): each video frame / 3D still made for a card (≤ `NP_SIDE` 360 px JPEG) is also PUT to
`/api/review/nprev/<aid>/<key>` (`Library.save_note_preview`, file `thumbs/nprev/<aid>_<size>_<mtime_ns>_<key>.jpg`;
key `f<t.toFixed(3)>` for a frame, `m<cyrb53 of the PIC3 id>` for a still, `[A-Za-z0-9.-]{1,64}`). `pfAsset()` loads
the stored keys (`PF.disk`) once per asset; `previewFrame` / `pumpPF` / `view3dPic` serve a stored one by URL
(`?v=` = the file stamp) and create the hidden player only for a frame that is not stored. A changed source file
makes them stale (dropped by the next listing); asset delete / rename / changed-file cleanups glob
`thumbs/nprev/<aid>_*` too (**not** `thumbs/video`: a finished playback copy deletes every non-scrub `<aid>_*`
there). After a note / reply delete `schedulePrune` runs every live note's `notePreview` / `replyPreview` with
`PF.collect` set (keys only — no seek, no render; hidden replies included; skipped until the player / 3D host /
geometry is up) and POSTs `/prune {keep}`. A PUT carries the listed stamp (`?v=`) and is refused if the file changed
since; the server ignores ids that are not `asset_id()` hex (no glob reaches the prune). An `<img data-np>` that
fails to load (pruned elsewhere) drops the key and makes the picture again (`npMissing`). Stored 3D stills keep
what their key does not cover (lights, live hidden meshes when the view has none, textures / sidecar files) until
the main file changes. Exported margins: only the strips around the frame are filled; `bakeFrame` places the
stamp on the frame (`cv.frameRect`).
Export past the frame (0.113): `composeNative` (2D) widens the picture to `exportExtent` (frame ∪ drawing bounds,
+3 % of the frame's longer side on an overflowing side, capped at 3 frames each way) over `exportBackdrop`
(`sight.annotate.exportBg`: `"auto"` = mean of the frame's outer edge ring, or `#rrggbb`; Export menu). Exports
for the HTML page (`forPage`) draw no drawings, so their pictures stay the bare frame the page maps rows onto.
A note may hold drawings on several frames / views (each row keeps its own ctx): `pendingDrawings`
= loose drawings shown now + every loose one created since `S.openedAt` (any frame / view);
**Note edit mode (0.178):** `S.editId` is the card in edit mode (`editNote` toggles it; it ends when the note is no
longer picked, not writable or gone — checked in `renderPanel`). `renderPanel` rebuilds the list by `innerHTML`, so
`paintNoteEdit` puts the text field back afterwards: the live `textarea.an-nedit[data-ned]` only while it has the focus
(caret kept; `NED.rendering` makes its blur during the rebuild a no-op), else a new one from the note's text. It then
adds `.an-xpic` (× → `removeNotePic(id, picKey)`: `t:` / `vk:` / `pic` delete the note's own non-reply drawings there
plus that caption, `shot:` drops the shot) and the `.an-addf` block (`addFrameToNote`: loose drawings shown now are
attached, 3D ones moved onto the view on screen as `addNote` does; none → `composeView` uploaded into `shots`). A list
`mousedown` keeps the field focused for buttons on the editing card (else its blur-save rebuilds the list between press
and click). Drawing does not drop the pick of the card in edit mode (`beginMark`, reference images). `applyBusy` waits
on the field only while focused.
**Drawing sheets on a still picture (0.179, FORMAT `ctx.pg`):** `S.curPg` is the sheet on screen, honoured only while a
note is picked (`curSheet()`; no pick = main sheet, `null`). `frameNow()` is `{pg: curSheet()}` for image / PSD, so
`ctxShown` / `RC.ctxVisible` hide the other sheets. `noteSheets(n)` lists a note's sheets (main first when it has
drawings there, then by first drawing, caption-only ones, and `S.pgNew` — the empty sheet the edit-mode + just opened,
shown while on screen). `goNote` puts the note's first sheet on; a `.an-nprev[data-pg]` click / its caption row calls
`showSheet`. `ctxNow` gives `{pg}` only in edit mode, and `sheetAttach` (newItem, paste, duplicate) puts drawings made
in a picture's edit mode straight into that note — a loose drawing on a sheet would vanish with the pick. Outside edit
mode, `leaveSheet()` (paste, duplicate, reference images, Shift-lines; `beginMark` unpicks anyway) drops the pick first,
so new drawings land on the main sheet. Export: the cover is the main sheet; each other sheet is a note picture
(`more`, ctx `{pg}`; for the HTML page with no copy — `frameOf` draws it over `R.cover`). compare.js shows main sheets.
**No "note's own frame" (0.47+):** a video note stands on the frames its own drawings are on plus
those with a picture text of it — `RC.noteTimes(data, times, same, fallback)` (shared by annotate.js
`noteFrames`, the phone's `noteTimes`, report.js); the frame it was written on (`ctx.t`, still stored
and still the merge / hold anchor) counts only for a note with neither (`fallback`: markers,
selecting it; reports drop it when the note has attached pictures; Sight's card previews never show it, 0.178). Timeline marks
(annotate `marks()`, phone `markerList`), the card's time, a click on the card, and the reports all
follow it. `notePreview` makes one box per frame in time order (`data-pt`: a click goes there; `.an-fno`
the frame number); `gatherReport` gives the note's first picture as `frame` + `frameCtx` and the rest
as `more [{frame, size, caption, title, text, file, ctx}]` (the note's first: `frameCaption`,
`frameTitle`, `frameText`, `frameFile`; attachments `shotCaptions` / `shotFiles` by shot id — `caption`
= "<title> — <text>" for the PDF, `title` / `text` apart for the page and the ZIP, `file` =
`RC.picFileName(title)`, the page's download / ZIP name) (review.py: PDF after the note's frame; the page's
`frameOf(id)` reads `frameCtx`, `frameOf("<id>|<i>")` the rest). Video labels are
`RC.frameLabel(t, fps)` ("f128 / 0:05+3"), also burned small into the frame's corner (`bakeFrame`).
The lightbox view's **turn / mirror / flip** (index.html `attachViewer`: `turn {rot, mir, mirV}` — `mir` left / right,
`mirV` upside down, `#mirBtn` / `#mirVBtn`, `Shift+M` / `Shift+V`; localStorage `sight.viewTurn` as
`[rot, mir]` or `[rot, mir, 1]` with `mirV`, so older entries load unflipped; newest 500 files) is a CSS prefix
`rotate(rot) scale(mir ? -1 : 1, mirV ? -1 : 1)` about the picture's centre `pivot()` = window centre + `vs.pan` on the
media and on annotate's layer root (`geom().turn`); `unturn(x, y)` (rotate back, then flip x / y) maps the pointer back, so
annotate's `local(e)` / `toDoc` work in the unturned frame. `vs.pan` is a screen-space offset of the picture centre (a pan
adds the raw pointer delta; `zoomAt` moves the pivot `C' = m − k·(m − C)`). Doc units never change.

**HTML reviewer page** (`review._HTML_TEMPLATE`, built by `build_html(report, pkg)` or, for a sequence,
`build_html_all([(report, pkg)…], app_version, title)`) — data block `{clips: [{report, package, edits?}], bundle?, copy?}`
(`bundle` = `{id, exported_at, app, title}`, only with 2+ clips; one clip → a plain one-clip page). **Several clips**:
the script works on the shown clip through page-wide variables (`R`, `PKG`, `KEY`, `rows`, `E`, `M`, `VEC`,
`noteById`, `exported`, `MEDIA_NAME`, `VIEW_KEY`, `drafts`, `openReply`, `newOpen`) that `useClip(i)` points at
`CL[i]` (stashing the shown clip's `E` / drafts / open fields back first); `switchClip` = `useClip` + `header()`
(clears and redraws) + `render()`; listeners are bound once. Per-clip storage key: one clip
`sight-review:<asset id>:<exported_at>[:copy]` (unchanged since before 0.76), several
`sight-review:<bundle id>:<asset id>[:copy]`. `changes()` sums all clips (`changesOf(E)` = new notes + reply entries);
*Download reply* = a plain package (one clip) or a bundle with the page's `bundle.id` of the changed clips
(`replyPackage(c)` per clip); `#dlclip` in the clip's details = that clip's plain package (Sight < 0.75).
`←` / `→` switch clips via `SightCaptionPlate.runHotkeys` (keys.js exposed by `plate_js`), skipped in text fields
and while `.zoom` / `.draw` / `.pick` / a `.gate` is up. The report
comes from `gatherReport(true)`: **clean** pictures (no drawings burned in) — `cover` (images /
PSD, ≤2000 px) + `coverSize`, per note `frame` (video frame ≤1600 px, or the 3D view capture) +
`size`, reply `id`s, and `media: {kind: image|video|model3d, w, h, fps}`; picture notes get no
frame of their own (the page shows the cover with the note's drawings). The PDF uses
`gatherReport(false)` and still burns drawings in. The page draws the package's drawing rows with
review-core as an SVG overlay (`.ov`, `viewBox` in doc units: `0 0 w h` for pictures / video —
frames are the whole media scaled; `-500·a -500 1000·a 1000` for 3D, a = frame aspect). Frames
(`frameOf(key)`): `"cover"` = every drawing (the page shows the cover itself clean — gallery
entry `clean: true` — the drawings are on the note pictures); a note id = picture notes: the cover filtered by
`data.note`; video / 3D: everything `ctxVisible` at the note's first picture (`frameCtx`; an older
report: its `ctx`); `"<id>|<i>"` its i-th `more` picture. **Viewer** (`zoom(group, k)`): `GAL` is
rebuilt by `renderList` — the cover's group, then one group per listed note (`curG` while its card
is built; `galAdd(entry)` returns the click handler): its frames, shots, then each reply's drawings
(per frame key, `noteFrameKeys`) and shots. Left / right walks a group, up / down the groups; the
step is the phone viewer's strip slide (WAAPI, `SLIDE_MS` / `SLIDE_WAIT`); floating `.zfab` Back /
pencil (`drawTarget`: cover → new note, any note picture → `startReply(id, frameKey)`, a shot →
`replyFlat`); the plate is caption-plate.js (`SightCaptionPlate`, review.py `plate_js`), the
picture's text from the note row's `captions` (`picOfEntry`). A reply draft may be drawn on any of
the note's frame keys (`drawFrames`). Its drawing canvas
(`drawSheet`) edits items in the same doc units, on the clean picture (`base: []`) for a new note
or reply, and opens turned / mirrored as last left (localStorage `sight-review:view:<asset id>`); drafts keep `{frame, items}`; sending turns them
into rows in `E.rows` (localStorage) with `data.note`, `data.reply` (a reply) and the frame's ctx
(`drawCtx`: video `{t, hold}` of the note, 3D `{vk, cam}`); a new note drawn on a frame takes that
note's whole ctx. *Download reply* merges `E.rows` like any other row (`RC.mergeRows`). *Download page* (`downloadPage`)
writes the page back: `ORIG` (the page's markup, captured before any script ran) with the data block replaced by
`{clips: [{report, package, edits}], bundle?, copy}`; the copy starts from each clip's `edits` and keeps its own localStorage keys (`D.copy`). Drawing on
an attachment is flattened into a new JPEG attachment (`drawFlat`): attachments have no doc space.

**Rendering** — every object becomes primitives (`primsOf`) that both the SVG overlay (`primSvg`) and
the canvas compositor (`primCanvas`, screenshots and PDF frames) draw, so they match. The overlay is
two SVGs in the viewer's surface (`.view` wrap or `#light3d`): `an-doc` (viewBox = the visible doc
rect) and `an-ui` (screen px: selection, handles, marquee, brush cursor, region). Brush/pencil are
filled outlines from per-point radii (pressure, or a taper for mouse strokes); the highlighter is a
stroked path.

**Input** — capture-phase listeners on the surface take left-button / pen gestures before the
viewer's own pan/scrub/play/orbit handlers (`stopImmediatePropagation`); middle/right and, in 3D,
select-tool drags on empty space pass through. `pointerType === "pen"` strokes store pressure;
`buttons & 32` (pen eraser end) erases. Keys: `annot.onKey(e)` runs first in the document keydown
handler while the lightbox is open (A / Shift+A toggle is in index.html: plain A in 3D flies the
camera).
The hotkeys are one table, `keyTable()` in annotate.js: rows `[combo, handler, label, group]`. `runHotkeys`
runs it and the "?" help overlay (`openHelp`, toolbar button + Shift+/) is rendered from the same rows, so
a new shortcut = a new row with a label (rows without one are not listed). While the overlay is open it owns
the keyboard: index.html's keydown handler hands every key to `annot.onKey` first (`annot.helpOpen()`) and
returns; only Esc / ? close it. The overlay is a key-help.js `.kh` backdrop (`buildKeyHelp`) inside `.light` that
swallows pointer, wheel and touch events. The other modes' "?" lists (lightbox picture / PSD / video / sequence /
3D, compare — `cmp.helpGroups()`, library and board) are written by hand in index.html (`lightHelpGroups`,
`browserHelpGroups`, `openModeHelp`) and shown with `showKeyHelp` (one `.kh-fixed` overlay on `<body>`, modal via
`keyHelpOpen()` / `onKeyHelpKey` at the top of the keydown handler): a new or changed lightbox / compare / library
shortcut must be added to those rows too. The top bars carry no hint line (0.175; `#lightHint` / `.cmp-hint` stay empty as spacers). The compare bar's right end
(mode ▾, notes, eye, ✎, mirror, flip, guides, ◱, ?, ✕) mirrors the lightbox's in order, gap and padding, so a mode switch
moves no icon — keep both in step (r0_compare_e2e measures them from each bar's right edge). `.light.an-panel-on` sets `--an-right: 320px`; bars centred on the lightbox width
(`#v3dShade`, `#v3dAnim`) subtract it so they centre on the visible strip (left of the notes panel).

**Host hooks** — `createAnnotator(host)` gets `api, putSetting, registerAutoClose, toast, getV3D,
setV3D, openAsset, onModeChange`. The lightbox calls `mount` / `unmount`, `setAsset(a)` (before
`fillStage`), the 2D viewer (viewers/view2d.js) calls `bind(viewer)` (→ `bind2d({wrap, media, isVid, geom, unturn})`;
the board and compare still call `bind2d` with their own view objects) + `viewChanged()` from
`apply()`, the 3D viewer (viewers/model3d.js `boot3d`) calls `bindAnnot3d` → `bind({kind: "model3d", surface, aid,
host, getCam, setCam, capture, annotating, …})` → `bind3d(…)` after the explode rig, animator and mesh inspector exist (note stills need them);
`bind3d` paints the notes panel the same way `bind2d` does (3D drawing previews need the stills —
`load()` often finished while `S.b3` was still null). `capture()` renders and returns the WebGL
canvas in the same task (no preserveDrawingBuffer needed). The camera rig has `getView()` /
`setView()` for this.

**Review API** — `POST /api/review/shots` (raw PNG/JPEG body → `{id, url}`), `GET
/api/review/shots/{id}`, `POST /api/review/export/pdf` (client sends notes + JPEG data URLs; server
lays out HTML with PyMuPDF `Story`, which brings fallback fonts for Cyrillic/CJK), `POST
/api/review/export/package` (server builds the `.srev` JSON from the rows + shots; legacy `.sightreview` files still import),
`POST /api/review/export/zip` (`gatherReport(false, true)` — every picture note gets its own
picture — → `review.build_zip`: a folder per note with its pictures under their `file` names, extension
from the bytes, and "Note NN.txt"), `POST /api/review/export/html` (the page's report: clean pictures + `coverSize` / `media`, see
"HTML reviewer page"; the page embeds the report and the package, see `review.build_html`),
`POST /api/review/export/html-all` (`{reports, author}` like `pdf-all` → per report the asset's package →
`review.build_html_all`; a report whose asset is missing / repeated is dropped, none left → 404), `POST /api/review/import` (raw file body → `review.import_review_file`, the one import
function the tests call too; asset matched by id, then the asset holding most of its row ids, else name+size, else
name+kind; 404 `{missing}` if no match). A bundle answers 200 `{ok, bundle, id, author, results}`, one result per
package (`import_package`'s, or `{ok: false, error}` / `{duplicate: n}` when two packages match one local file),
each committed on its own. Import **merges**
(`Library.import_annotations`, one transaction, rolled back on a malformed row): rows keep their
ids (an id that already belongs to another asset gets a stable derived one), the later **content
stamp** wins (`_content_at`: a note's `data.edited_at`, else `data.created`; a drawing's
`updated_at`), a local delete beats an incoming row not edited after it, package `deleted`
tombstones delete rows not edited since, a note's replies are always unioned by id
(`merge_replies`; deleted replies stay as tombstones) and its open/done state goes by
`data.status_at`; a status row's `history` is unioned (`merge_history`). So a reply or a resolve never makes a stale copy of a note's text win, and never
revives a deleted note. annotate.js sets `edited_at` on text / screenshot edits and `status_at`
on resolve. The import route matches the asset by package id, then the asset already holding most
of the package's row ids (`asset_holding_annotations`), then name+size / kind. Shots keep their ids
(`put_shot`; a non-hex id becomes a content hash and `data.shots` is remapped).
`GET /api/assets/{id}/versions` (`Library.asset_versions` / `version_key`: same folder, same name
once the last v/ver/version/rev/r + digits token is cut out), `PUT /api/assets/{id}/review-status`.
`GET /api/assets` takes `review=open|review|changes|approved` and returns `review` / `open_notes`
per item (subqueries `_REVIEW_SQL` / `_OPEN_NOTES_SQL`); `/api/state` counts carry `review_*`.
**Filter builder** (Filter ▾ in the top bar; app/static/filter-core.js, `SightFilter`). A tree
`{op: "and"|"or", c: [cond | group]}`, cond `{f, o, v}`; a cond or a non-root group may carry `off: true` (its box in
the builder unticked: kept in the tree and in smart rules, dropped by `clean`, so by `count`, `toLibWire` and every adapter's `toConditions`); one UI (`mountBuilder`) for every source, the fields
differ. Library: `LIB_FIELDS` (name, kind, ext, tags, rating, mtime, added, path, note, review), the raw tree in
`state.filter.where` (kept across sidebar picks like `q`, saved as `sight.filter.lib`), sent as
`GET /api/assets?where=<json>` in the wire form (`toLibWire`: incomplete rows dropped, dates resolved to local
epoch-ms bounds) and ANDed in `Library._clause` by `where_sql` (whitelisted fields / ops, ≤ 4 levels, ≤ 100
conditions; anything else → 400). Also in the scoped "Remove missing" (`/api/missing/purge` body `where`).
ShotGrid project: `trkSrc.where` (`sight.sg.where`, the adapter's `storeKey("where")`), fields from the Version schema (the adapter's `filterFields`, shotgrid-core.js: text, entity,
status / list with `valid_values`, date / date_time, number, checkbox), sent by `browseVersions` as a REST **hash**
filter (the adapter's `toConditions`, content type `api3_hash+json`) ANDed with the bar's own filters; without conditions the
array format is used as before. `filterFields(schema, {seen, tree})`: a list / status field with no schema choices offers
the values seen on loaded Versions plus the ones the tree names (both apps pass `seen: {sg_status_list}`).
Phone (stage 3d): build_pwa ships filter-core.js as `core/filter-core.js`; the ShotGrid page's *Filter* button opens
`mountBuilder` in a bottom sheet (`.flt-sheet`, mobile/js/trackers.js `openWhere`), the tree per project in
localStorage `sight-review:sgwhere` (`{"<host> <project id>": tree}`, newest 100), sent through the same
adapter `toConditions` → `browse(…, cond)`. Since 0.108 filter-core.js holds no tracker code: a tracker's fields and its filter form are its adapter's (`filterFields` / `toConditions`), built on filter-core's generic `clean` / `fieldOf` / `opsOf` / `isGroup` / `dayStart` / `namedIn`. Smart collections are Sight-only (they live in the library DB; the
phone talks to ShotGrid directly). Text comparisons in SQL (the search box `q` and the filter builder) use `ulower` (Python `str.lower`) so non-ASCII, including Cyrillic, folds; SQLite's own `lower()` is ASCII-only and is not used on these paths.
**Smart collections** (stage 3c): rows of `collections` with `rule` (JSON — the client's raw tree, not the wire form;
≤ 64 000 chars, `_rule_json`) and no members (`add_to_collection` ignores them; nothing nests in one; `parent_id`
forced NULL for tracker ones). A tracker project's one also has `tracker` (the tracker key "<kind>:<host>") +
`tracker_project` (TEXT) and is drawn under its project in `renderTrackerSource`, not under Collections; a ShotGrid one
also fills the pre-0.107 `sg_site` (host) / `sg_project` (int) for an older Sight, and rows with only those get their
key on every launch (idempotent UPDATE in `_migrate`). `/api/state` → `rule`, `tracker`, `trackerProject` (string),
plus `sgSite` / `sgProject` (compat); `POST /api/collections` takes `tracker` + `trackerProject` (or the old `sgSite` +
numeric `sgProject` → `shotgrid:<host>`), `PATCH {rule}` changes a smart one's rule only. Client: `state.filter.smart`
(library) / `trkSmartOn` + `trkSrc.setSmart(tree)` (tracker project) — while set, `libTree()` / `trkSrc.where` return
the smart rule, so Filter ▾ and `params()` use it and edits go to `saveSmartRule` (PATCHes serialised; `smartPending`
keeps the local rule over a stale `/api/state` until the server returns the same). The free tree (`state.filter.where` / trkSrc's own) waits
underneath; *Save as smart collection* moves it into the new row (`saveAsSmart`). Counts are not shown on smart rows
(each would cost a filtered COUNT on every `/api/state`).
**Tracker adapters** (docs/PLAN-trackers.md decision 11, stage 5b). Several trackers can be connected at once; the
UI is one for all and talks to a tracker only through its **adapter** — one per *kind* on the client ("shotgrid", "coreline" since 0.135 —
docs/CORELINE.md), one per configured *site* on the server (0.110: several sites of one kind can be connected at once;
each is a tracker of its own). A tracker is kind + site; the **tracker key** `"<kind>:<host>"` (host = `URL.host`: lowercased, default port
dropped — `app/trackers.py host_of / tracker_key / split_key` and `SightTrackers.hostOf / key / split` follow the same
rule — WHATWG canonical hostnames: IPv6 compressed without a dotted tail, IPv4 in any spelling as a dotted quad, punycode,
percent-decoded; http(s) only —, tests/test_trackers.py checks they agree; `valid_site` refuses a hostname the browser
would spell differently (ShotGrid's `configure` first rewrites a saved site to that spelling with `canonical_site`; a non-ASCII
hostname is refused, never converted — Python's IDNA 2003 differs from the browser's for ß / ς), and a host stored *without* a scheme (a link's `site`, an old `sg_site`) goes through
`host_norm` / `tracker_key_of_host`, which keep its port and guess no scheme) files everything kept per tracker: sidebar source rows
(`data-tracker`), smart collections (`collections.tracker` + `tracker_project`), a file's link (`tracker_links`).
- *Server* (`app/trackers.py`): `Trackers(home)` is the registry (made once in `build_app`): per kind, one adapter per
  stored site — `cls(home, slot)`, `cls.slots(home)` (ShotGrid: `shotgrid.json` = slot 1, the file every pre-0.110 Sight
  kept its one site in, read as is; `shotgrid-<n>.json` more), instances kept for the process (tokens). `sites(kind)`,
  `by_key(key)` (any stored slot, connected or not), `get(kind)` = the kind's **primary** site (the first connected and not paused, else a paused one, else
  the first stored, else slot 1), `resolve(ref)` (a key, or a kind → primary), `spare(kind)` (where *Add Tracker*
  saves: the first stored site not connected — its settings kept from a Remove —, else a new slot, written only by
  a save; `spare(kind, slot)` = a slot pinned by the page, 409 once it is connected), `configure(a, data)` → the adapter
  holding the settings (refuses a site another *connected* slot has — `TrackerError` 409 — and drops a stored
  not-connected slot with the same site: never two slots of one site; when the dropped one is slot 1 the saved settings
  move into it, `take_over`, so the first site stays in `shotgrid.json`), `idle_cache(kind)`; `by_key` prefers a
  connected slot. A slot past the first needs a site (400 "The site is needed"). The
  adapter interface (duck-typed, listed in the module docstring; `ShotGridService` implements it): `kind`, `name`,
  `tracker()` (its `/api/trackers` entry while connected), `site()`, `status()` (never a secret; `configured`,
  `ident` = "another connection" when it changes), `configure(data, taken)`, `forward(method, url, body, headers, sudo)`
  (the page's client goes through it; the server adds the credentials), `parse_media_id(str)`, `picture(id, kind,
  stamp)`, `fetch_media(id, root, can_open)`, `media_dir()` (the kind's one folder / library source), `cache_dir()` (this
  site's `<media_dir>/<host>`: its downloads, size, limit, *Clear cache*), `cache_info()`, `clear_cache()`, `slot`,
  `slots(home)`, `stored()`, `remove()`, `take_over(other)`; errors are
  `TrackerError(status, detail)` (`SgError` is ShotGrid's subclass). Routes: `GET /api/trackers` →
  `{trackers: [{id, kind, key, name, site, host, note}], kinds: [{id, name}], cacheSources: [source id]}` (id = kind,
  as before 0.107 — not unique with several sites: use `key`; `note` e.g. "as reviewer"; every kind's media cache source,
  connected or not); `/api/trackers/{ref}/status | config | fetch (GET/POST/PUT/DELETE) | thumb/{id}?pic=image|filmstrip&u= |
  open/{id} | local/{id} | forget/{id} | cache | cache/clear | link/{asset}` (`open` → `{asset, record, fresh}`, or
  `{errors, gone: true}` when the entity was deleted on the tracker — `TrackerError(gone=True)` from the adapter's
  record lookup (ShotGrid: its own 404, confirmed by a read with `options[return_only]=retired` — 200 = in the trash,
  its 404 again = purged; anything else is not "gone", `ShotGridService._raise_if_gone`); `local` → `{asset | null}` from the cache without a tracker call, `cached_media()`; `GET reviews` → `{items: [{asset, link, state, loose, notes: [{id, open, data}]}]}` — every file linked under the site's key with its local review for the tile chips (`Library.tracker_reviews`; `data` without text / pictures / replies); `forget` deletes
  the cached file + upload mark, link and index entry, `forget_media()` + `Library.drop_entries`) — ref = a tracker key (URL-encoded or not; any stored site) or a kind
  (its primary site); `status` / `config` / `cache` with a kind and `?spare=1` = `spare(kind)` (`&slot=<n>`: pinned to
  the slot a first answer named — status carries `slot`); `cache?idle=1` /
  `cache/clear?idle=1` with a kind = its files of no connected site; `status` carries `key` (this site's) and `kind`
  (an unknown kind / key → 404; the same guards as before: `X-Sight: 1` +
  a local Host for anything that acts, a local Host for thumbnails). **Compatibility:** every pre-0.107
  `/api/sg/…` route and `/api/trackers/<kind>/…` stay aliases of the kind's primary site — for a single-site user the
  one site, exactly as before; `/api/sg/…` = kind "shotgrid" (same handlers; `/api/sg/thumb` keeps `kind=`), for the
  tests, scripts and the proxy-worker protocol; `/api/sg/open` answers `{asset, version, record}`.
- *Sign-in and expiry* (0.177): `POST|GET|DELETE /api/trackers/<ref>/signin` = an adapter's browser sign-in with the
  user's own account (ShotGrid only, docs/SHOTGRID.md "Sign in"). An adapter error with `expired=True` (the user's
  sign-in ended on the site) answers 401 + `X-Sight-Session: expired`; the page's `window.fetch` wrapper (index.html,
  installed before any tracker call) holds such a call for the re-login window and repeats it after a renewal — so no
  caller handles expiry itself. Form fields may carry `when: {field, is}` (shown only for that value; trackers-core.js
  `mountForm`) and `save: false` (display only); `settings.signOut` is merged into the Remove body.
- *Links* (`Library.get_tracker_link / set_tracker_link / drop_tracker_link`, table `tracker_links(asset_id,
  tracker, link, state, updated_at)`, PK asset + tracker key): the route files a link under the key of the addressed
  site as configured **now**, so a link made on another site is not shown (nor synced against the wrong site) and comes back
  when that site is configured again. Migration: the pre-0.107 `sg_links` rows are copied once under
  `"shotgrid:" + host_of(link.site)` (meta `tracker_links_from_sg`; once only, so a link dropped later is not revived;
  a row whose link JSON is unreadable is left behind); `sg_links` itself is left as it was and never written again.
- *Client* (`app/static/trackers-core.js`, plain script, global `SightTrackers`, Node-loadable, shipped to the phone
  as `core/trackers-core.js`): `hostOf`, `key`, `split`, `adapter(kind)`, `adapterOf(entry)`, `kinds()`. Adapters
  register by pushing onto `globalThis.SightTrackerAdapters` (load order free). The client adapter interface is listed
  at the top of trackers-core.js (id / name / short / media names, the browser bar's entity types and status field,
  `serverClient(site, ref)` (ref = the tracker key), `projects`, `entities`, `mediaFields`, `filterFields`, `toConditions`, `browse`,
  record accessors, filmstrip, `fmtField`, `siteHost(site)` (the host links and rows carry — every link is built and
  compared with it, never with the server's entry host), `findMedia`, `loadLink`, `linkOf`, link accessors, `linkedIdOf`,
  `recordSub`, `sync(o)` (`o.settings` = the connection's settings, the adapter picks its own options from them),
  `storeKey(name, app)`, `settings` (the declarative settings form, below), and for a device holding the credentials
  itself (the phone) `deviceClient(cfg)`, `deviceHint`, `deviceNote`, `pictureUrl(rec, "image"|"filmstrip")`,
  `mediaSource(rec, {still})`, `download(client, url)`). ShotGrid's is `SightShotGrid.adapter` (shotgrid-core.js); its
  `storeKey` keeps the pre-0.107 names — Sight's page `sight.sg.fields / filter / where / project`, the phone's
  (`app "phone"`) `sight-review:sg` (connection), `sgfilter`, `sgfields`, `sgwhere`, `sg.project`, the Cache Storage
  `sight-review-sgthumbs` and its key prefix `https://sg-thumb.invalid/` (nothing to migrate). Several sites (0.110):
  `SightTrackers.siteLabel(t, list)` names a site only while another connected tracker of its kind is listed (first host
  label + port, the whole host when those clash or for an IP: "SG · studio-b ▾", phone tab "SG · studio-b");
  `storeName(a, name, app, host)` = `storeKey(name, app) + "@" + host` is where a per-site UI setting is written (Sight:
  `fields`, `filter`, `where`, `project`; the phone: `filter`, `fields`, `project` — `where` is per "<host> <project>"
  already, the thumbnail cache keys carry the host) and `readStored(get, a, name, app, host)` reads it, falling back to
  the per-kind name — for the owner host only (`storeKey("legacyHost", app)`), recorded eagerly by `claimLegacy(get,
  set, a, app, hosts)` while unset and exactly one host is given (Sight: `refreshTrackers` with the kind's connected
  sites; the phone: at start, the host of its pre-0.110 connection, `legacyConnectionHost`), never by reading order;
  no owner = no fallback (a pre-0.110 value is kept, nothing migrated; writes never go to
  the old name).
- *Settings form* (0.108, `adapter.settings`, rendered by `SightTrackers.mountForm(host, adapter, app, {parts})` in both
  apps): `fields` in order — `{name, label, type, placeholder?, title?, apps?, input?, part?, clean?}`, any text may be
  `{sight, phone}`; types `text`, `secret` (never shown back; `has` = the status flag, `keptWith` = the fields it goes
  with, `lostText`), `checkbox`, `pairs` ("Name = value" lines ↔ object), `number` (> 0 else 0), `custom`
  (`build(document, app) → {el, get, set}`, `empty`: a section too specific for the types — ShotGrid's note status codes);
  `required` (connected = all set, the phone's test), `needs` (the same in words), `intro.phone`, `disconnectTitle`,
  `testTitle`, `saveError`, `cache.clearTitle`. Helpers: `formFields(a, app)`, `secretOf`, `formReady`, `secretLost`,
  `formStored(a, app, status)` (Disconnect's body: the stored values, the secret ""). The form's `read()` returns a
  secret only when typed (Sight's server keeps its own; the phone keeps the stored one while every `keptWith` field is
  unchanged) and does not `clean` (the phone applies `clean`, e.g. ShotGrid's `siteUrl`; Sight's server cleans itself).
  Sight renders a field with `part: "cache"` (ShotGrid's media cache limit) in the block's cache box with the cache line
  and *Clear cache*, shown while connected. The two apps' field order is the form's (one order for both).
- *Stored as before, mapped at the boundary:* the review rows' ShotGrid ids (`data.sg`, reply `sg`, FORMAT.md) are the
  ShotGrid adapter's own; the phone keeps its ShotGrid connections (0.110: a list `sight-review:sg.connections`, one
  entry per site; the pre-0.110 single `sight-review:sg` is read as the list while none is stored and never written
  again) and browser filters
  (`sight-review:sgfilter` / `sgwhere`) under the same names (the adapter's `storeKey(name, "phone")`); the media /
  thumbnail caches stay under `<SIGHT_HOME>/sg_cache/`.
- *Phone review links* (0.108): `reviews.meta.trk = {"<tracker key>": {link, state}}` (mobile/js/trackers.js
  `reviewLinks` / `reviewLink` / `setReviewLink` / `linkReview`). A review saved before 0.108 has ShotGrid's in
  `meta.sg = {link, state}`: read as the entry under `"shotgrid:" + link.site` (the host as stored, port kept, no
  scheme guessed — like the server's `sg_links` copy), never written back there; the next `setReviewLink` (link, unlink,
  sync) folds it into `meta.trk` and deletes `meta.sg` (a `meta.sg` without a readable site is left alone). A key in
  `meta.trk` wins over `meta.sg`. Only the phone ever had `meta.sg` (the `.srev` carries neither).
- *Page* (index.html): `trackers` (connected entries) / `trackerOn(kind — any site of it — or key)` / `trackerByKey` /
  `trkStat` (ref → status: every kind's primary + every connected key) / `trkCacheIds`; everything else is keyed by the
  tracker key, never the kind; the sidebar draws a source row per connected tracker (`renderTrackerSource(wrap, t)`, placed among the folder rows
  by `srcEntries`: folders in the server's order, each tracker after the folder it was last dragged below — `state.srcMix`
  in the layout, keys = folder id / `t:<tracker key>` = each row's `data-ord`; `bindSrcDrag` reorders both kinds; a tracker
  row's icon hides / solos it like a folder's — `srcOff` key `t:<key>`, sends its `cacheSource` in `off`; state per key in `trkTree`), a project opens through `openTrkProject(t, p, smartId)`
  with that tracker's item source (`trackerSource(t)`: one `createTrackerSource` per key, the top bar's type buttons `#trkSeg` shared; no bar of its own — entity / status sit in `#filterPop`'s `.flt-ctx` section under the conditions and count on the Filter button, the tile fields are `#viewOptPop` while a project is open);
  grid items are `{id: "trk:<id>", trk: record, kind: "trkmedia"}`. Their review chips (`paintCardBadges`, 0.155): open = the record's open notes from `adapter.openNotes` (asked for the tiles painted, batched by `trkRvQueue`) + the linked local copy's open notes whose `adapter.noteKey` is null or not listed by the tracker; the dot = the local copy's loose drawings (`/reviews`, `looseLive` ahead of the save). `tracker-source.js reviewsReset(true | {asset} | {record})`: Force rescan / project opened, a local review changed (`onReviewChanged` → `trkReviewChanged`); a failed read is not retried until a reset. A view (tracker + project + type + entity +
  status + search + filter) is kept in memory and in IndexedDB `sight-tracker-views` (`tracker-view.js`): opening it
  paints the stored rows, then `sync()` reads only records newer than the newest stored stamp and merges them by id
  (a newer stamp replaces that row; a new row is inserted by time when it belongs in the pages already loaded; a
  retired id that the active read did not also return is removed). Further pages load only past what is stored.
  The source row shimmers while the first project list is in flight and is red when the site does not answer; it is
  not removed until the user disconnects. Tracker thumbnails take at most 3 of the browser's 6 connections to
  localhost (the event stream holds one). The event stream refreshes `last_heartbeat` every second so the packaged
  watchdog does not quit while those sockets are busy. annotate.js shows a link ▾ per connected tracker
  (`host.trackers()`; `data-tracker` = its key; label = `adapter.short` (+ " · " + `siteLabel`) + " ▾", ShotGrid "SG ▾")
  with one popover `.an-trk` (`trkState.key`; routes `/api/trackers/<key>/…`, `trkAdapter(key)`). On each `load()` of a
  linked file `trkCheck` reads the tracker's notes on its entity (`adapter.openNotes`, keys by `adapter.noteKey`, local
  tombstones ignored) into `TRKCHK.remote`: no live notes here and some there → `trkSync` at once (once per
  `aid|key` a session, `TRKCHK.auto`); else `trkStale(key)` (local, run by `paintTrkStale` on every `renderPanel`) paints
  the link button `.stale` (amber) while the two differ. While `trkState.busy`, `paintSyncing` shows `.an-syncov` and
  `paintLock` makes the panel below the header inert (close stays live). Tracker settings
  (0.163 — no longer in Settings): `trkBlocks`, each `makeTrackerBlock(kind, key, slot, host)` → a block
  `.trk-set[data-tracker=<kind>][data-key=<key>]` made from its kind's form (fields by `name`, `[data-act=pause | remove
  | cancel | test | save | clearcache]`, `.trk-dot`, `.trk-state`, `.trk-msg`, `.trk-cache`). Two homes: Add Source
  (`#fbOverlay`, the + of Sources; tabs `#fbTabs` folder / tracker, `fbShowTab`, `fbTab` remembered) → *Add Tracker*
  (`#fbTrkPane`): `#trkKinds` = a button per kind with a form (connected ones too: another site), `#trkForms` = the
  one block being connected (`trkOpen`, `key` "" = the kind's spare site via `?spare=1&slot=<pinned>`; another kind
  picked drops it); a block whose key turns connected (or paused) leaves (`dropTrkBlock`) and closes the dialog. And a
  connected / paused tracker's *Settings…* window (`#trkSetOverlay`, `trkSetBlock`, `openTrackerSettings(key)` /
  `closeTrkSettings` — from its row's menu or the You panel); it closes when the tracker leaves both lists (Remove).
  `paintTrackerSettings` paints the blocks + the kind buttons + `#trkCacheRow` = every kind's
  `cache?idle=1`. No tracker-specific markup or code in index.html.
  Phone (mobile/js/trackers.js, no tracker named): `trackers()` entries carry `kind` / `key` / `note` like Sight's, one
  per connected connection (`trackerConnections(kind)`, connected = `formReady`; the same key twice: the first counts);
  `trackerConfig(ref)` (a key, or a kind = its first connected); `trackerSettings(kind, ui, key)` edits that connection
  (no key: the spare one — the first stored not connected, else a new one; the same site as another *connected* one is
  refused, a not-connected one with it is replaced; the entry is found again at save by its stored value);
  `trackerDisconnect(key)`; `trackerLabel(t, list, short)` for tabs (short: "SG · site") / ⋯ items / sheets; `TRACKER_KINDS` = the registry's kinds with `deviceClient` + a
  phone form; `trackerSettings(kind, ui)` renders the form (`form.trkform`, `p.trkmsg`; Forget / Test / Save);
  a home page per connected tracker (`trackerBrowser(ctx, box, t)`, tab `data-p` = its tracker key, `main.sgb[data-tracker]`),
  a ⋯ item per connected tracker (`trackerSheet(ctx, t)`: link / Sync / Unlink); the `.sgb-*` / `.sgproj` / `.sglist`
  class names are styling only and were kept.
**Trackers: UI only while connected** (docs/PLAN-trackers.md decisions 10, 11; stage 5a). `GET /api/trackers` lists
the *connected* trackers — an adapter's `tracker()`; ShotGrid: connected = `_connected()` (site + script name + key
saved), the same test as `status().configured` and `forward()`'s refusal. Page: `refreshTrackers(changed)` in
index.html (reads `/api/trackers`, then the status of every kind's primary site and of every connected key; runs at start, after Save /
Test / Disconnect / Remove in a tracker block, on every opening of the You panel and on `visibilitychange` / `focus`; an
unchanged answer repaints nothing; a tracker's projects are re-read only when its `key` / `ident` / connected changed —
`trkSig`); it repaints the sidebar sources, the You panel's rows (`paintUserTrackers`), the tracker blocks
(`paintTrackerSettings`), closes a tracker project on screen whose connection went / changed (`closeTrkList(true)` —
Filter ▾'s tracker fields only exist inside one), and fires `sight-trackers` on window when the list changed;
annotate.js listens and repaints its link buttons (`paintTrkBtns`; a host without `trackers` shows none).
Remove (was *Disconnect* before 0.163) = the key removed (the stored settings re-read from its status, PUT back with
`key: ""`): site, script, logins and statuses stay for the next connect. **Disconnect = a pause** (0.163): `POST
/api/trackers/<ref>/pause {paused}` (X-Sight) → `Trackers.set_paused`, kept in `<home>/trackers-paused.json` (tracker
keys). A paused site keeps its key; it is left out of `connected()` (so out of `GET /api/trackers` `trackers` — every
client sees it as not connected) and listed under `paused`; its `…/fetch` answers 409; `status.paused`; it still
counts as connected for `spare` / `configure` (its slot is never handed out, its site never taken twice) and is the
kind's primary (`get`) only when no other site is on. A save that moves its site keeps it paused under the new key;
one that drops its key un-pauses it. Page: `trkPaused` (rows via `srcTrackers()` — grey `.trk-paused`, no projects,
click / menu → Connect / Settings…; hide / solo and drag work as for a connected row).
**State dot** (`.trk-dot`, `trkDotState` / `paintTrkDot` / `trkDotHtml`, every dot `[data-trkdot=<key>]` repainted by
`paintTrkDots`): paused → grey; `trkPhase` "connecting" (ensureTrkLink) or a read in flight (`trkBusy(key, promise)`
around `src.reload/sync/more`) → blinking green; "warn" (an error answer: `!trkDown(e)`) → blinking orange; "down" (no
answer) → red; else green. The blink is a CSS animation with a shared clock (`animation-delay` = −now mod period), so
a sidebar repaint never restarts it and no data read drives it (the text shimmer of before is gone). While media of sites that are not connected sit in the cache
(`cache?idle=1`), `#trkCacheRow` (*Tracker media cache … Clear*) keeps them clearable.
Add Tracker lists the kinds (page adapter + server adapter + a settings form), connected ones too (another site);
`trkOpen` keeps the connecting block open (also after a save that left it unconnected). Data of a disconnected tracker (its smart
collections, links, the media cache source) stays and is just not shown.
Moving / renaming a file (`_migrate_asset`) re-targets its annotations.

**Sequence** (index.html, `openSequence` … `bindSeqBar`) — selected videos played back to back in the
lightbox. `light.seq = {list, i, durs, loop, buf, pendT, pendPlay}`; every clip is shown through the
ordinary `showInLight`, so annotate.js's `setAsset` brings that clip's own notes / fps (nothing is merged,
FORMAT.md `t:` keys stay local). `showInLight` follows the clip by id and ends the sequence for any file
not in it. The next clip is preloaded in a hidden muted `<video class="seq-buf">` inside `.light`
(`seqPreload`); on `ended` `seqAdvance` passes it to `showInLight(a, {adopt})` → `attachViewer`, which
puts it in the place of the element it would have made **in the same task** (so it never leaves the
document and keeps its decoded first frame) and does not reset its `src` (`startVideoCache(…, keep)`).
Gotcha: `<video … />` in the stage markup is not self-closing — the HUD is parsed as its child, so the
adopted element takes the made one's children. Non-adopted moves (`seqGo`: jumps, frame steps across a
cut, scrubbing the bar into another clip) land via `pendT` (< 0 = from the end) / `pendPlay` in
`seqOnReady`, called from the viewer's `onReady`; `autoplay` is turned off for a jump that lands paused.
annotate.js's `stepFrame` calls `host.seqEdge(n, fd)` past either end of a clip. `light.vctl` exposes
the viewer's `seekVideo / beginScrub / endScrub` for the sequence bar. Drags through the sequence (the bar, and the
picture scrub — handed over by attachViewer's `scrub.begin` once it starts, `seqScrubBegin`, on window listeners
because the stage and the element holding the pointer are replaced at each cut; the viewer-input gesture stays
claimed with no-op `to` / `end` until release, so destroying that viewer at a cut does not end it) go through `seqDragTo(drag, T)`. Every non-adopted
`seqGo` holds the frame on screen as a canvas over `.light-stage` (`seqHold`) until the new clip presents its
frame (`seqReleaseHold` from `seqOnReady`, 1.5 s cap). Marks: `s.marks[k]` = `[{t, note}]` — the clip on
screen reports annotate.js's own `marks()` through `host.marksChanged` (called by `renderMarks`); other clips
are read from `/api/annotations` (`seqLoadMarks`, an approximation: drawings' `ctx.t`, notes' caption frames),
re-read when the player leaves them. `jumpMarker` with no marker left asks `host.seqMarker(dir)`. Playability:
`seqProbe` loads each other clip's metadata once (hidden `<video preload=metadata>`) and POSTs a playback copy
only for those without a picture — never for all (`start_playback_copy` transcodes anything without a copy).
Touch selection mode (`state.touchSelect`, long-press) — see RECENT 0.66.0.

**Dictation engines** (`dictation.js`): `webspeech` (browser, default) and `service` (the user's own
OpenAI-compatible speech-to-text endpoint) — chosen by the UI setting `sight.dictation.engine` (Settings → Dictation;
annotate.js passes `getEngine`). `service` records one phrase per MediaRecorder (an AnalyserNode RMS gate: 0.7 s of
quiet after ≥ 0.25 s of voice, or 20 s) and POSTs it to `/api/stt/transcribe?lang=xx` (no `lang` = detect).
Server: `app/stt.py` `SttService` — `{url, model, key}` only in `<SIGHT_HOME>/stt.json` (0600; the key never goes
back to the page; a new URL drops the key), set by `PUT /api/stt/config` (JSON only), stdlib multipart POST
(`file`, `model`, `language`?, Bearer key if any, no redirects); errors → `{error: not-set|bad-key|rate|offline|failed}`
→ the mic's toasts. Each mic has a language chip (tap = the other of the two recent languages, Alt+Shift+M).

**Annotating in compare** (index.html `cmpAnnot`) — a second `createAnnotator` instance mounted on the compare
overlay (`host.onOpen` → `mount(C.el)`); compare reports the selected layer's viewer when its surface node or its
file changes (`host.onView({asset, wrap, media, isVid, geom, unturn, layerHost})`: wrap is the pointer surface
(Stack → `.cmp-box`, tiles → `.cmp-cell`); `layerHost` is that layer's `.cmp-ly` so the annotator's `.an-layer`
sits inside the swipe clip-path; `geom` is object-fit: contain inside the media element's box). Other visible
layers paint their drawings with review-core into `.cmp-draws` on their own `.cmp-ly` (`paintDraws`, the same
clip-path). Hiding a layer, or Over / Difference,
keeps that element, so `onView` is not called again. `setAsset` runs only when the file changes and removes any
`.an-layer`; `bind2d` keeps the layer when that same wrap still holds it (`layerHost` is the parent). `onPlaced` → `viewChanged`; `onTime` / `host.videoTime` (`cmp.selTime` = `C.T` minus the layer's offset) → `followPlayhead` so drawings follow the playhead during a Ctrl-snap, not mouseup. The compare runs every clip on one clock, so the annotator
must not drive the element: annotate.js goes through `vidPause` / `vidSeek`, which use `host.pauseVideo` /
`host.seekVideo` when present (→ `cmp.pause()` / `cmp.seekLayer(sel, t)`). New notes get `host.noteExtra()`
= `{compare: cmp.session()}` (FORMAT.md `compare`); a note card with it shows a button when the host has
`openCompareSession` (the lightbox's annotator — not the compare's own). `compareFromContext` asks
`latestCompareSession(focus)` before the file's versions. Keys while compare is open: the annotator's (when on)
→ `A` → compare's. On close, a lightbox underneath is reloaded if anything was annotated (its notes are stale).
The viewer's mode menu (index.html `paintModes(box, files, mode, ctx)` / `vmodeRows`, since 0.168): ONE drop-down
(`.vm-anchor` > `.vm-btn` + `.top-pop.vm-pop`) painted into the lightbox's `#lightModes` (`paintLightModes`, from
`paintCmpBtn`, which every set change still calls) and the compare's `.cmp-modes` (`host.paintModes`). It is always
shown; rows that can't be used are disabled with a reason (`vmodeRows`). A pick runs `switchViewMode` (or
`compareFromContext` for *Compare versions*). A compare host WITH `paintModes` hides its own ⧉ `.cmp-lbtn`; one
without (the Coreline host) keeps it. The compare bar's click listener returns when `C` is null: a menu pick inside
the bar can close the comparison before the click bubbles there. Esc / an outside press close the menu (window /
document capture listeners). The bars are `container-type: inline-size`; under 620 px the button drops its label.
Library files dropped on the viewer (0.171): `bindViewerDrop(el)` on the `.light` wrap and the compare overlay
(`host.onOpen`) takes any `application/x-sight-ids` drop over the whole viewer → `viewerDropIds(ids)`: compare open →
`cmp.add(ids)` (new layers), a sequence → `seqAppend` (videos appended to `light.seq.list` / `durs` / `marks`, pictures
to `light.cmpStack`), else `addToCompareStack` (the set). The annotators' `onRefDrop` runs first on the surface: while
annotating it makes reference images; otherwise it calls `host.dropForCompare` → `viewerDropIds` and stops propagation.
Compare's size limit: `compare.js` `CMP_LIMIT` / `cmpFit(list, have)` (8 video "decoders", >2.5 MP counts 2; 400 MP of
stills; 16 layers; one file always fits an empty compare), applied in `open()` (focus first, rest cut + toast), `add()`
and the "+ Add" menu; `vmodeRows` warns in the Compare row. Sequence has no cap: one clip is decoded (+ one preload);
its clip mark reads go through `seqQueueMarks` (4 at a time) and `seqProbe` resumes on appended clips (`s.probed`).
`cmp.open(ids, focus, session, { layout })` opens in a layout without saving it as the preference (`C.pBase`), as a
note session does — the library's one `#viewSelBtn` / `#tsView` (`selViewMode`, `viewSelection`: 2+ videos → Sequence,
else 2+ stills → Compare as Tiles) uses it.
`host.passThrough(e)` (→ `cmp.wantsPress`: Stack with Swipe on, Alt+left or a touch / pen press within 24 px of a split) makes
the annotator's capture `onDown` leave the press to compare (whose Alt+left pans only when not annotating). While
annotating an Alt+left press is a plain press there (a split within 10 px moves, elsewhere a scrub / click) — there is no
"nearest split at any distance" any more (0.176).
`host.captureView(dpr)` (→ `cmp.captureView`) paints the screenshot: the Stack box or whole stage from the media
elements' boxes, the layers' `clip-path: inset()` regions, `mix-blend-mode: difference` as canvas
`difference`, an opaque Stack layer as a black fill under it, a See-through `.out` layer skipped, split lines and labels; `{cv, ox, oy}` places the annotated surface in it
(`composeView` draws the drawings there; an area capture offsets its rect).

**Compare** (`compare.js`, `createCompare(host)`) — a fixed overlay above the lightbox (z 60).
Every layer's media is placed in the frame layer's frame (`frameLayer()` = the first visible chip; there is
no separate reference layer since 0.114 — a fresh open moves the focus file to the front) (`object-fit: contain`, shared
zoom / pan as doc-normalised centre + zoom over fit). Layouts: `stack` / `grid` / `row` / `col` (`P.layout`);
Stack has two options, `P.swipe` and `P.blend` (`swiping()` / `diffOn()`; the bar hides Swipe, the split
direction and Over / Difference outside Stack, and cells never blend). Stack (0.116, as Open RV): one stack, DOM bottom → top = chips last → first (first chip on top), the bottom
layer `.base`; Difference puts `mix-blend-mode: difference` on every layer but the bottom one (each against
everything below it = the difference of the whole visible stack). Swipe only cuts: layer i (`data-i`, all but
the bottom) gets `clip-path: inset` keeping the view up to `C.splits[i]` (an RV wipe), so region i shows layer
i over every layer below it (in Difference: the difference of layers i..n-1); without Swipe nothing is cut
(`C.splits` is kept for when Swipe comes back); names: the top layer's (Over) or all, top first (Difference); a press selects the top layer
(Over) or keeps the selection (Difference). A stored layout `"swipe"` (prefs before 0.112, notes) reads as
Stack + Swipe (`readLayout`); `session()` writes `"swipe"` / `"stack"` for Stack with Swipe on / off. There is
no Fit button (double-click / `F`); the selected layer uses the lightbox's per-file turn / mirror (`loadTurn` /
`saveTurn`, `#mirBtn` / `#mirVBtn`, `Shift+M` / `Shift+V`; `geom().turn` / `unturn` as in the viewer) and the
same guides overlay (`guides.js` rebound onto the compare bar while it is open). `build()` runs only when the layout, Swipe, the chip order or the set of layers changes (`structureKey`);
it moves each layer's media node (`ensurePrimary`) instead of dropping its `src` (the Stack DOM is the same order — chips reversed — with Swipe on or off; `applyLook` marks the bottom, the cut `data-i` layers and the blend), and ends any fast start. Hide / show and Over / Difference go
through `applyLook` (class `off` is `display: none`, blend is `mix-blend-mode` on the layer). Hidden videos stay loaded
and paused; showing one sets `_catch` so the next tick seeks it onto the clock. Stack layers sit in `.cmp-stack`
(`isolation: isolate`) so the blend group does not paint a sibling overlay twice; each layer's drawings live
inside `.cmp-ly` (`.an-layer` on the selected one, `.cmp-draws` on the others) and take that layer's swipe
`clip-path` / Difference blend.
Each `.cmp-ly` is `isolation: isolate`: the scrub proxy is `z-index: 2` so it paints over its own file, and that context keeps it inside the layer. The bottom layer stays unclipped; without the context its proxy joined the box and covered the other regions, so a swipe drag showed only the bottom layer. The same context keeps a lower layer's proxy under the layers above it in a Stack without Swipe. Video: `C.T` is a wall-clock timeline;
layer local time = T − start/fps; `syncVideos()` holds the clock
(`C.wait`) while any in-span clip is seeking / not ready / > 0.3 s off, then resumes all together (small drift: playbackRate);
never seek towards a running clock. **Fast start** (0.116, `bridge()` / `aimFull()` / `endBridge()`, `l.br`): a jump while playing (clip in span, full element seeking / queued / > 0.3 s off) plays the clip's scrub copy at once while the full element seeks to `local + lead` (lead from the measured `l.seekCost`, ×1.5 per miss) and waits there paused; when the clock reaches the target it plays and, once on the clock past the target, the copy is hidden and its decoder dropped. Not for clips without a copy (< 3 s, still encoding) or within 0.5 s of their end. `settleScrub` skips a layer in a bridge; a drag start, `build()`, leaving the span or stopping ends it. `scrubEnd` keeps the copies armed by the press while playing (bridge() drops an unused one). Measured on 1080p GOP-250 ×3 in headless Edge: the clock moves 70–190 ms after a click (was 490–760 ms). Clips outside their span pause, parked on their edge frame (frame 0 / the last; `syncVideos` seeks an
element that is not there, e.g. after `build()` or a jump), drawn at full strength. Stack layers are opaque
(`.cmp-box:not(.thru) .cmp-ly { background: #000 }`), so a smaller picture, alpha or an ended clip never shows
the layer below; **See-through** (`P.thru`, a pref, not in notes; `T`) puts `.thru` on the box: alpha / empty
space show through and an `.out` clip is cut away (`clip-path: inset(50%)`, never opacity: `.out` is toggled mid-drag too). Compare `<video>` elements
use `clip-path: inset(0)` so Windows does not promote them to hardware overlays. A timeline drag shows
each visible clip's scrub proxy when that copy can; a hidden clip is not armed, and while it stays hidden its proxy is marked `hidden` and drops `src` (a decoding proxy under `display: none` holds a hardware decoder, and an empty proxy left visible would cover the file when the layer is shown). Until a proxy can show, that clip's full file is still seeked (one in flight); the release seeks every visible clip once (a clip the playhead has left goes to its last frame, one it has not reached goes to its first). A hidden clip is not seeked and does not hold the clock. On a visible layer the proxy stays until that frame is presented. `SlidingVideoCache` holds one RAM window per file, budget split evenly (`focus_many`). Keys go through `cmp.onKey` first while it is
open and do not reach the library / lightbox. The stage's layout class is `lay-<layout>` (a bare `row` is the
sidebar's menu-row class and collapses the stage). Stage input goes through `viewer-input.js` `attachViewerInput(stage, …)`
(`C.input`, destroyed in `close`): the module owns the press / click / drag decision (4 px; the click: `instantClick`
— play / pause on the release, a second click within 250 ms calls it again to undo, then the dblclick fits; the video
viewer uses it too — `dropClick()` ends that window), Shift-fine, pointer capture (retaken ≤ 3× on `lostpointercapture`), window up / cancel
fallbacks, the touch map and the pinch (its only capture-phase listeners: a second finger stops propagation, ends the
first finger's gesture and calls `abortOthers` — the annotator's `abortGesture`, a timeline scrub). Callbacks are
incremental: `pan(dx, dy)` CSS px, `zoom(factor, clientX, clientY)` about a point; `scrub.to(frac)` is cumulative from
the drag start. A mode's own drag is a `claim` (compare: a split within 10 px, finger / pen 24 px, `splitNear`;
Alt+left → `"pan"`). The picture scrub shares `scrubBegin` / `scrubTo` / `scrubEnd` with the timeline's own
`startScrub` (`C.scrub`, proxies, `queueRelease`); right = zoom (`zoomAt`, the viewer's zoom settings), middle / Alt = pan, two touches = pinch. Shift rebases a drag
and slows it (scrub / track ×0.1, zoom / pan ×0.2, offset 6 px → 30 px per frame; once Shift has been used, the timeline drag stays relative). The compare annotator has
`readPanel` on, with `notesBtn` / `eyeBtn` pointing at the compare bar's own buttons; drawings stay on show
while watching (the eye, `Shift+H`) as in the lightbox, on every layer that has them at the playhead. It binds the selected layer
on `onView` (a hide or a blend restyle does not call it), drawing or not. A leftover `C.scrub` from a lost
pointer is dropped on the next press; a focused field that is not a visible input in the overlay is blurred so
keys reach compare. A middle / right press does not select a
layer (`claim` only on button 0): selecting did rebind the annotator and left a second copy of the drawings, and the
brush circle stuck because the stage holds the pointer. `trackHover` follows it from window `pointermove`. Shift+click
in annotate.js draws a straight line from that tool's last point when the gap is at least 3 screen px (a zoomed-in click is a small document distance). A line or arrow click that is too short to keep still stores that point. A note added while comparing uploads `captureView`
(the whole comparison) as its picture; the card then does not also show the selected file's frame. The note's frame and file are the ones when that picture is taken; if the selected layer changes before the upload finishes, the note is not filed.
**Shift-fine rule (every viewer):** Shift held slows a drag — scrub ×0.1 (`FINE_SCRUB`), pan / zoom ×0.2 (`FINE`,
`zoomFactorDrag(…, fine)`, `zoomFactorWheel(…, fine)`) — in the lightbox, compare, the board, 3D dolly and the text
viewer; a change of Shift mid-drag rebases (incremental code needs nothing; anchored code counts that move at the old
speed, then re-anchors; Shift held at the press is recorded as `fine` there). Exceptions: a Shift+right press anywhere
on the full-screen mesh-model canvas turns the lights (splats / the inspector viewer have no such handler); the board's
plain wheel pans (Shift turns it sideways, the browser's way); board item moves / resize / crop / rotate and the marquee
keep their own Shift meanings; the 3D orbit / OrbitControls pan and the text viewer's native scroll are not slowed.
Exports land in `~/Downloads` (else `<SIGHT_HOME>/exports`) and are revealed in the file manager.

## Phone app (mobile/, PWA)

"Sight Review" — local review on the phone (docs/PLAN-mobile.md stages 3–4). Plain HTML + ES modules,
no build step; `tools/build_pwa.py` assembles `dist/pwa/` (what GitHub Pages serves): `mobile/` plus
`app/static/review-core.js`, `review-draw.js`, `keys.js`, `caption-plate.js`, `model3d-core.js` and
`favicon.svg` copied to `core/` / `icons/`, the part of the vendored three.js a glTF needs
(`THREE_FILES`: core, OrbitControls, the loaders of every phone format and the modules they import) to `three/` (index.html's
import map: `three` → `./three/three.module.js`, `three/addons/` → `./three/jsm/`), and fills `%%VERSION%%` (APP_VERSION + a hash of every file) into `index.html` /
`sw.js` and the file list into `sw.js`. Relative URLs everywhere (it runs under `/<repo>/`).

- **Modules** (`mobile/js/`): `app.js` UI (home list, review screen, transport, cards, composer,
  viewer, exports, SW banner); `model.js` every change to the rows + `.srev` build / parse / merge
  (pure, Node-tested); `store.js` IndexedDB; `media.js` file kind / identity / probing / frame
  grabbing; `mp4.js` fps from the MP4 container; `report.js` report content + static HTML + PDF
  layout; `pdf.js` the PDF writer; `model3d.js` the 3D viewer (below). review-core / review-draw are classic scripts loaded first
  (globals `SightReviewCore`, `SightReviewDraw`); keys go through `core/keys.js` `runHotkeys`.
  `trackers.js` (was shotgrid.js before 0.108) every tracker through its adapter: the connections kept on the device
  (per kind, `storeKey("connection", "phone")`; ShotGrid `sight-review:sg`), link / sync, a home page per tracker and
  the tracker list: `trackers()` (entries like Sight's `/api/trackers`: id, kind, key, name, site, host, note) /
  `trackerOn(kind or key)` (connected = the form's `required` fields saved; ShotGrid: site + script + key), `TRACKER_KINDS` (core/trackers-core.js
  registry ∩ a device client + phone form), `trackerSettings(kind, ui)`, `connectTracker`,
  `trackerDisconnect` (drops the key only); `checkTrackers` fires `sight-trackers` when the list changed (after a
  save, on a `storage` event from another tab, on `visibilitychange`) and app.js re-renders the home screen. The ShotGrid tab / page / swipe, the person sheet's
  row and the review's *ShotGrid…* exist only while that tracker is connected (decision 10). The ShotGrid page's quick
  filters live in `sight-review:sgfilter`, its *Filter* sheet's conditions (core/filter-core.js) per project in
  `sight-review:sgwhere`.
- **Identity**: a review per media file, `key = assetKey(name, size)` = first 16 hex of SHA-1 of
  `lower(name) + "\n" + size` (mtime deliberately out: iOS reports the pick time for Photos).
  Re-picking the same file finds its review; Sight matches the app's `.srev` by name + size (its
  `asset.id` is the key, `path` = the name). A review imported from Sight keeps Sight's `asset`
  (id, path) so exporting back matches by id; its local key is still name + size.
- **Storage** (IndexedDB `sight-review`): `reviews` (list entry: asset, fps, counts, thumb data
  URL, kept / keepAsked), `rows` (`{key, rows}` — FORMAT.md rows plus `deleted_at`, tombstones
  kept like Sight's table), `shots` (`{id, blob}`), `frames` (clean pictures by `key|img` = the
  picture ≤ 1600 px and `key|t=<sec 3 dp>` = video frames, so cards / reports work without the
  file), `files` (the media: kept automatically when a file is picked — `autoKeep`, after the
  review is on screen; not when `meta.noKeep` (⋯ *Forget the file*) or the copy would take the
  storage past 90 % of the quota — then a hint says the review will ask for it again).
  `openReview` binds the kept copy when no file is passed; none → the stage's *Pick the file*. Saves are debounced 250 ms
  (`dirty()` → `flush()`), flushed on `visibilitychange: hidden`, `pagehide`, before opening /
  importing / exporting; a failed write stays pending and is retried (3 s / next flush). store.js
  reopens a lost connection (iOS drops it in the background) and retries a call once.
  Async work holds its own review (`rv`) and checks `R === rv` before touching the screen;
  `openReview` has a sequence number (the latest tap wins); late writes go through `putIfAlive`
  (not into a review deleted meanwhile). Back while the canvas / viewer / a sheet is open does not
  leave the review (`route`). `navigator.storage.persist()` is asked on the first file.
- **Rows** are written in Sight's shapes (`model.js`): `newNote`, `addReply`, `setNoteState`
  (status + `status_at` + an event in the thread), `editNote` (`edited_at`), `deleteReply` (reply
  tombstone `{id, created, deleted}` + its drawings' `deleted_at`), `deleteNote` (note + its
  drawings), `drawingRows` (review-core `drawingRow`, `data.note` / `data.reply` / ctx),
  `setReviewState` (= `Library.set_review_status`: one live status row, history unioned).
  Import = `mergeRows` with the package's `deleted` and a shot-id map (non-hex ids → SHA-1 of the
  bytes, as `review.put_shot`); the target review is the one holding most of the package's row
  ids, else name + size, else a new review from the package's asset (it then asks for the file).
- **Layout**: `#app.review` is fixed full-screen; `.slide` = `.player` (height `--ph` = viewport −
  `--pbh` 30 px; with `.compose` — a new note open — also − `--nbh`, the new-note bar's measured
  height) + `.pbar` (Notes Panel) + `.plist` (the scrolling list). `R.panel` (`setPanel`) adds
  `.open`: the slide moves up by `--ph`, the bar grows to hold the filters. The new-note bar is
  slid away (transform + visibility, so it keeps its measured height) unless `.open` or
  `.compose`. Back to the player: pull the list down from its top (`bindPanelPull`: a touch that
  started at scrollTop 0, > 60 px down; wheel up at the top after 300 ms without scrolling). The
  header (`.hdr`) and transport (`.tp`) float over the player, inset 8 px, on the canvas' bar style
  (`.rd-panel` from review-draw.js, put in the page by `DRAW.css()`; one style for both screens,
  half see-through via `--rd-ov`); they take the touches over their whole area.
- **Stage gestures** (`bindStage`, once per stage element): one finger — sideways ≥ 6 px scrubs
  (video), up 40 px opens the panel, down 60 px leaves the review, a tap = click (video: play /
  pause; picture: full screen). Two fingers: `R.pv {z, r, o}` (view only, not saved) as a CSS
  transform on `.sv` (wraps img / video / scrubimg / svg; `turnEl` still turns the children by
  `R.meta.view`); the finger left after a pinch pans; z < 1 snaps back to fit. The header's Fit
  button shows when not fitted. The pencil is a `.fab.pencil` in `.player` (bottom right; on a
  video `applyStageView` lifts it above the transport), matching the viewer's. `drawCanvas` passes `playerPlace()` (fitBox = the stage rect,
  nav = `R.pv`, onNav sets it) when the player is on screen (panel closed, no viewer).
  The root never scrolls (a scroll listener resets it); the list scrolls inside `.plist`.
  Themes: `html[data-theme=light|dark]` (Settings, `sight-review:theme`), none = system; the
  stage, overlays (`--ov*`) and the canvas (`--rd-*`) follow it.
- **Home open buttons**: two pickers, both into `openAny`. *Photo or video* (`label.pick-media`,
  `accept="image/*,video/*"`, one file) — on Android only such an `accept` opens the photo picker
  (gallery); *Open a file…* (`label.pick-file`, no `accept`, `multiple`: 3D models with their textures,
  `.srev`, any media) — with no `accept` Android offers only Camera / Camcorder / Files. iOS shows its
  photo library either way. Big `.opens` buttons while there is no review at all, otherwise two `.ib`
  icons in the bar (`.mini`); one set is removed once the list is in. Multi-file tests go to `pick-file`.
- **Home list**: `reviewRow` — swipe left / right uncovers the bin / eye (`.sw`), hold + drag
  reorders (`sight-review:order` in localStorage, new reviews first), hide for now =
  `sight-review:hidden` in sessionStorage. While dragging, the DOM is not reordered (that drops the
  held card's pointer capture): other rows slide by transform (by the held row's height), the row
  moves on release. The gestures live in `rowGestures(row, it, o)` (`o.open`, `o.menu`,
  `o.group`), shared by review rows and group headers (`groupHead`, no swipe).
- **Home taps / selection**: a tap acts on `pointerup` (`tapAct`; the click after is eaten — a
  click got lost when the page changed under the finger, e.g. right after a swipe back from a
  review), a click with no pointer (keyboard) acts on the click. A tap on a card toggles
  `homeSel` (`.sel`), on its picture (`.th`) opens the review; `.selbar` (Move to… / Hide /
  Delete) acts on all picked.
- **Bundles on the phone** (multi-clip stage 3): `importReviewFile` → `M.parseReviewFile`; a bundle goes
  to `importBundle` (per package `reviewKeyFor` + `mergeInto(key, pkg, bundleId)` — no toast / question /
  open; a duplicate key = "same file as clip N"), then `bundleGroup` (a UI group with `bundle: <id>`, made
  of the clips in no group yet). Review meta fields: `groups: [bundleId]` (every bundle the review came
  in), `changed` (time of the last user edit, `false` after a send; missing = never sent → counts as
  changed), `nomedia` (made by an import, cleared when the file is bound). `dirty(user = true)` sets
  `changed`; merges call `dirty(false)`. Group menu → `exportBundle(g)`: the group's keys plus every review
  whose `groups` has `g.bundle`, changed ones only (else asks), id = `g.bundle || g.id`; `offerFile`'s
  `onSent` (Download / successful Share) → `markSent` clears `changed` only if it still equals the value
  packed (`packageOf`). The single-review `.srev` export clears it too.
- **Sequences** (0.78): the group header's `.th` → `openSequence(g)` (opens `g.cur` or the first key; every
  `openReview` of a grouped review stores `cur`, `seqRemember`). In a review whose key is in a group the header
  has `.seqb` ‹ › (`seqGo(±1)`, also Page Up / Down, no wrap); the switch is `openReview(k, …, {replace: true})`
  — `history.replaceState` and the previous review's `pushed` carried over, so Back leaves the sequence.
  Swiping the header's `.ttl` sideways (> 50 px) = `seqGo` too (`bindTitleSwipe`).
- **Sequence bar** (0.88, `seqLoad` … `seqStop`): `.sqb` in the player's transport, under the timeline, when the
  review's group has 2+ videos (`seqInfo.items` = the group's visible video reviews: name, stored duration,
  other clips' marks read from their rows; rebuilt by `seqLoad` at each `buildStage`). `seqGeom()` = durations
  (the open clip's `durOf()`; unknown = mean of the known), offsets, total. Every clip is still its own review:
  moving into another clip = `seqSwitch` → `openReview(k, …, {replace, seq})` with `seqPend = {key, t, play,
  drag}` applied by `seqApply` on that clip's `loadedmetadata`. Drags (the bar; the picture scrub handed over
  past a clip's edge, `one.mode = "seq"`) run on **window** listeners (`seqDrag`), since the bar / stage holding
  the pointer is rebuilt at each cut. `ended` → `seqEnded` (next clip playing; after the last the first if
  `loopOn`; the element's own `loop` is off in a sequence). The last frame is held as a canvas `.seqhold`
  (`seqHold`, re-appended into the new stage by `buildStage`) until the new clip presents a frame (≤ 1.5 s);
  when the clip being opened has a cached frame for the time (`seqHoldPic`: its cache in `scrubPool`, or the open
  one's on a turn back) the hold is that frame as an `<img class="seqhold">`, updated on every move while it
  opens. On `loadedmetadata` the cache is taken over *before* `seqApply`, so the landing seek shows its frame;
  the window is planned (`cacheFocus`) after it, around where the clip lands.
  A play on across the cut (`seqSwitch(…, play)`) starts `seqRun`: the held `<img>` runs the next clip's cached
  frames at the clip's pace from `p.t` (`p.run` = the clock's start) while it opens, and `seqApply` hands that
  clock to the bridge (`bridgeStart(p.t, p.run)`, below) instead of a plain play from `p.t`.
  Any open that is not a sequence move (`opts.seq`), Back, `route` home → `seqStop`. Rate and hidden controls
  carry over on a sequence move. No preloading of the next clip (unlike Sight): a cut costs one open.
- **Review groups**: `sight-review:groups` = `[{id, name, keys, open, thumb?, bundle?, cur?}]` (localStorage;
  `thumb` = `{url}` a ≤ 200 px data URL or `{color}`); the order list holds a group as
  `"g:<id>"`. Any review (on its own or a member) held over the middle of another visible row's
  `.item` (`st.targets`: not its own group / siblings / the picked ones) and let go →
  `moveInto(keys, on)` (a review on its own → new group in its slot; a header or a member → into
  that group); a picked review takes every picked one. `groupKeys` / `takeOut` serve *Move to…*. `tidyGroups` (each render) drops keys of deleted reviews
  and dissolves groups under two members, putting the rest back in the group's slot. Members are
  ordinary rows in `.gm` (reorder among themselves → `g.keys`); a lifted group header is `.folded`.
- **Full screen** (`enterFS` / `fsUp`): Auto (`sight-review:fs` ≠ "0") requests full screen on the
  `pointerup` (capture) of a plain one-finger tap (≤ 12 px, ≤ 600 ms, no other pointer down; not
  on labels / inputs / text fields / links / sheets / `[data-nofs]` — the file picker), where
  `fsCan()` (the API exists, not standalone, not iOS). A full-screen exit the app did not ask for
  (Android back, Esc) disarms it until the next screen (`fsArm` in `renderHome` / `openReview`).
  Settings: Auto / Off.
- **Notes order**: by `data.created` for every kind (`notesSorted`, same in annotate.js) — numbers
  match Sight; the frame does not count.
- **Frame math** (`model.js frameIndex / frameTime`, same rule in annotate.js): a stored time is
  `(n + 0.01)·fd` to 3 dp and may round below `n·fd`; `frameIndex` recognises it (within 0.6 ms)
  and keeps frame n, other times are floored. Seeks go a quarter into the frame (`pumpSeek`;
  annotate.js `landAt`), so the player shows frame n whatever the rounding.
- **Video**: every playhead move goes through `seekTo(t)` (frame steps, marker jumps, the timeline,
  scrubs): snapped to its frame (`snapT`, never past the clip's last frame), shown at once
  (`R.scrubT` drives timecode, playhead, overlay; the ScrubCache frame), one seek in flight and the
  latest wanted time next (`R.want`, `pumpSeek`); `settle` when it lands and nothing is dragged
  (`R.dragging`). While dragging over a cached frame (`cachedAt`) `pumpSeek` sends nothing (`R.want` stays
  pending, the cached picture is the screen): the player seeks once, from `dragEnd`, to the last time, or
  when the finger rests 250 ms on a frame (`restT`). `settle` also wakes `whenSettled` (`settleWait`): a drag let
  go on the frame the player stands on settles with no seek. On adoption the cache takes the player's duration.
  **Play start from the cache** (`bridgeStart` / `bridgePlan` / `bridgeEnd` / `bridgeTailEnd` / `bridgeHalt`,
  `R.bridge`): the player is slow to start on a phone — a seek decodes from the keyframe before the frame
  (~5-10 ms a frame, 0.5-1.2 s far into a long GOP: phone clips, exports with one keyframe) and even a settled
  clip with sound takes ~0.25 s on Android from `play()` to its first moving frame (the device's audio output latency:
  the picture waits until its sound is heard; muted or with no sound ~0.03-0.06 s, whatever the codec). So
  `togglePlay` plays the scrub cache at once (its frames in `.scrubimg` at the clock `B.t0 + elapsed·B.sp`,
  `R.scrubT` follows it) whenever the player is not on the frame (seeking, `readyState < 2`, another frame) or is but
  slow (`lagNow(silentNow())` > max(0.07 s, 1.5 frames)); the player catches the picture up unseen. Silent
  (`silentNow()`: level 0 or `R.hasAudio === false`) it runs at `catchRate`; with sound it plays at its own rate with
  its sound from its start and the picture's clock slows to `BRIDGE_SLOW` (0.5) of the rate once it is past the frame
  the player stands on, and stays slow from the player's first moving frame (`B.ran`) to the handover (a speed picked
  from an estimate of the player's position stalled just short of the handover); `setVol` switches the mode mid-bridge — never a mute (un-muting a playing video
  stalls it ~0.2 s on Android) and never a rate change with sound playing (Android plays the ~0.2 s already in its
  audio output at the old rate: the player overshot the picture by that much). `bridgePlan` picks the plan with the
  soonest handover `h`: *stay* (not seeking, standing at or ≤ 2 s before the shown frame — a settled frame, a clip
  just opened at 0: played from there; or a seek already on its way there let finish — its cost less the time
  since its "seeking", `R.seekFrom` / `R.seekX`, all of it when that event has not come yet) or *seek* to the shown frame or one ahead (`costAt(x) = a + b·frames from
  its keyframe`, keyframes from `R.scrub.wc.gops`, no track: flat `s`; `+ o` for a clip's first seek or one sent over
  a seek in flight). Ready time `(cost·1.1) + lag`; if the picture would then be past x, `h = ready + lead / close`
  (silent: `lead` at the rate, `close = catchRate − rate`, `catchRate` = 2× capped at 4× — faster starves the decoder
  and stalls; with sound: `lead` at `BRIDGE_SLOW`·rate, `close = rate − BRIDGE_SLOW·rate`), else `h = (x − tn) / rate`
  (it waits for the picture). The handover must fall within the cached frames and 2 frames before the end;
  stay wins unless a seek is ≥ 0.15 s sooner (a seek's cost is a guess). No plan but the cache holds the clip to its
  end and ≤ 3 s are left: *tail* — the cache plays alone (no seek, no player play, no sound) and `bridgeTailEnd`
  ends the clip as if played (`seqEnded` into the next clip, else the last frame / loop). The player is played once
  `T + lag·rate ≥ x` (at once when behind; silent at `catchRate`); an rVFC watch hands over when its `mediaTime ≥ T −
  fd/2` at the frame's display time, a silent one switching to `catchRate` if it falls a frame behind; the cache picture shows
  the clock's frame all along (never held, so never a freeze). A tap on an ended clip plays from 0. `bridgeEnd` puts `playbackRate` (`B.rate`)
  back (the bridge touches neither `muted` nor `volume`); `rateNow()` reads `B.rate`; `setRate` re-bases the clock
  (`t0`, `at`, `sp`, `rate`, `cr`) and goes on. On Android (`androidAudio`) a pause after a play with sound (not
  muted, `hasAudio` not false) notes the frame (`R.padT`; any seek clears it): the device plays out the ~0.2 s already
  in its audio output after the pause, and the next `play()` goes on that far past the frame shown (`padJ`, learnt from
  the first frame off it, default 0.2). The next `togglePlay` with nothing pending bridges (`bridgeStart(…, jump)`):
  the cached frames play from the frame shown and the stay plan expects the player at `x = paused + padJ` — no seek
  (a seek back cost up to ~1 s on a phone clip, frozen whenever no cache could cover it). With no cached frames a
  plain play skips the `padJ`.
  Learnt: `seekCost` (`a`, `b`, `s`, `o`) from every seek ("seeking" → "seeked", `R.seekN`), `lagBy` (by codec —
  `wc.codec` first 4 chars, else the extension — and sound: `:m` silent — muted or a clip with none; `*` / `*:m` the last
  learnt, for a codec not seen yet) from the first moving rVFC frame after any `play()` from a decoded
  frame (the bridge's and plain ones, so a fast codec that stopped bridging still notices a slower start).
  Timeouts: not played within `h + 1.5 s` → stuck (its own play, `R.keepPic`); played but not caught up within
  max(2 s, h + 1 s) → late (its own picture once it shows one: `hideWhenShown`); paused from outside for 0.5 s →
  `bridgeHalt`. While `R.bridge`: the "seeked" handler does nothing (no settle),
  "play" keeps the cached picture, `playPend` holds the caches off; a tap = `bridgeHalt` (paused on the shown frame:
  `seekTo`), any `seekTo` ends it, the panel / a drawing session halt it, no bridge inside a drawing session; WebKit
  only once a `play()` of the element ran inside a tap (`v.sightTap`, set by `playTapped` with
  `navigator.userActivation`): a muted play outside a tap is allowed there, but un-muting it pauses it. No sound before the player
  takes over. `posNow()` = the pending / shown time, so quick steps add up. The timeline
  (`makeTransport`, `.tl`) puts markers, cache bar and playhead in the same track percent; a tap
  within 10 px of a marker lands on it. Its row: ‹ ◀ `fps` timecode `snd` ▶ ›. `vdrag(button,
  {begin, move(dy), tap, hold})` is the small vertical-drag control (pointer captured, stage /
  canvas never see it). Speed = `video.playbackRate` (0.1…4, `R.rate`; shown as `fps × rate`;
  tap → `snapRate` to the nearest `COMMON_FPS` by ratio, hold → 1). Volume = `volLevel`
  (`sight-review:vol`, per device; `applyVol` on each video, 0 = muted; `volWorks` false on iOS
  → only mute / unmute); `.volbar` at the left edge while set. Sound present: `R.hasAudio`
  (true / false / null) from mp4.js (`audio`: a `soun` track), Safari `audioTracks`, Firefox
  `mozHasAudio` — final, stored as `meta.audio` (`audioSure`); Chrome: a guess after 0.25 s of
  unmuted play with no `webkitAudioDecodedByteCount`, taken back if sound decodes later, not stored. `markerList()` = notes (by state: red / yellow / green ticks),
  drawings on other frames (grey dots), and the frames of the open drawing session / new-note draft
  (accent dots) — while a session (`R.drawS`) or a new note (`R.newOpen`) is open, *only* its own
  frames (a clean timeline; marker jumps and the timeline snap follow it); while a reply is
  written over the player (`R.replyTo`) the note's thread frames (`threadFrames`: its tick, dots
  for the other frames it / its replies drew on) and the reply draft's. `paintNewBar` repaints
  the markers.
- **Reply over the player** (video note, video loaded): `startReply(n, at)` → `R.replyTo` (the bar
  is `replyBar`: label, frame chips, ×, composer `{key: note id, multi, here}` — the pencil opens
  `drawVideo` on the frame on screen), panel closed, seek to the thread's first frame. The stage
  shows the note's drawings + the draft (`stageDrawings`). `sendReply` writes one drawing set per
  frame drawn on, each with that frame's ctx. `composing()` = `R.newOpen || R.replyTo` (the
  `.compose` layout, `els.where`); starting a reply closes the new-note bar (its draft stays).
  Selection: `R.curNote` is the selected note, the only card `.cur` (`paintCurrent`, pictures too);
  cards on the frame shown get `.here` (lighter), so play / scrub never move the selection. Set by
  a tap on a card (`selectNote`: seek to `noteFrameList(n)[0]`), a picture tapped (`openThread`
  selects only — no seek while the viewer is up, see RECENT 0.35.4), a marker step landing on a note's frame (`jumpNote`), a
  reply, `goTo`, `showNote`. Controls hidden: `setClean` → `.review.clean` (CSS hides `.hdr`,
  `.tp`, the pencil, `.playbig`, `.pbar` with `--pbh: 0` while the panel is closed; `.fab.showui`
  brings them back). Picture notes / no video: the inline composer in the card (`R.openReply`). A sideways drag on the stage scrubs
  from the current position (`scrubStep`: ¼ frame per px, up to ×12 with finger speed, Shift ¼;
  starts after 6 px of mostly-horizontal movement; the click right after a mouse scrub is
  swallowed); a swipe up on the stage opens the panel. No play button in the transport (tap the
  picture / Space; the big one shows until first play). `togglePlay` first sends the pending /
  in-flight target (`R.want` / `R.scrubT`) to the player, so play starts on the frame on screen —
  but not when the player already stands on / is seeking to that frame (`currentTime` reads the
  target while seeking): setting it again restarts the decoder's seek from the keyframe;
  `.scrubimg` has `pointer-events: none` (it hides as its seek lands, often mid-tap). The player's time is
  the truth; the frame on screen is `floor(t/fd)`; stepping lands on `(frame + n + 0.01)·fd`
  and a new note / drawing ctx is `{t: frameStart(t), hold: 0}` = `(frame + 0.01)·fd` to 3 dp, so it
  shows on exactly that frame (same rule in Sight's annotate.js `frameStart` / `stepFrame`;
  both keep the raw time while the frame rate is still a guess); the overlay shows
  `ctxVisible(ctx, {t, fps})`. fps comes from the MP4 / MOV container (`stts` of the video track,
  averaged); otherwise it is measured while playing (`requestVideoFrameCallback`, gaps near the
  median averaged, snapped to a common rate within 1.5 %), 25 until then (shown as "≈25 fps").
  Frames for cards, reply drawings and reports come from a second hidden `<video>` (`Grabber`,
  one seek at a time) and are cached in `frames`.
- **Debug log** (`debug.js dbg`, Settings → Debug log, `sight-review:debug`): `dbg.log(ev, data)` is a no-op
  while off; on, events go to an in-memory ring (40,000) whose tail (6,000) is saved to localStorage when the
  page is hidden and shown as "previous session" after a reload. Sources: ScrubCache (`turn`, `c.open`,
  `c.plan`, `c.part` — part, rate, seek ms, frames got vs presented, gaps, why it ended —, `c.busy`, `poke`,
  `c.dead`, `c.release`, `c.broken`), the visible player (`dbgPlayer`: play / playing with the delay since
  the tap, waiting, seeking / seeked ms), stage `ptr.down` / `click` / `tap.play`, long tasks, errors, and a
  `sample` each second (playhead, player state, every cache's runs). *Send debug log…* → `offerFile` with
  `dbg.text()`: a header (device, app) then one JSON array per line `[ms, event, data]`.
- **Scrub cache** (`media.js ScrubCache`): ≤ 640 px JPEGs of the frames around the playhead, keyed by
  each frame's own presentation time (`mts` sorted, `urls` by ms) — never on a grid of a guessed rate (a
  WebM's rate is unknown until played; a 25 fps grid lost every sixth frame of a 29.97 clip). Two ways to
  fill it: **WebCodecs** for an MP4 / MOV (non-fragmented) whose codec `VideoDecoder.isConfigSupported` takes
  (avc1/avc3, hvc1/hev1, av01, vp09): `mp4.js videoTrack` reads the first video track's sample table (offsets,
  sizes, pts = (dts + ctts − first non-empty edit's media_time) / timescale — the player's currentTime; on WebKit
  leading empty edits are added as a delay (AVFoundation plays them, Chrome does not); `sorted` = the shown pts; sync
  samples → `gops` with their presentation span; `rot` from the tkhd matrix), a part decodes every GOP that
  shows a frame of it from its keyframe (`fetchWc`: one `blob.slice` per GOP, ≤ 4 chunks queued, ≤ 6 JPEGs
  encoding), each output frame drawn turned by `rot` and closed at once — every frame, no seeks, no hidden
  `<video>`. With WebCodecs a gap between cached frames is a hole only if `sorted` has a frame inside it
  (variable frame rate, before the first / after the last frame: no re-decoding). A decoder with chunks queued
  and no frame for 2 s, or a flush over 3 s, is a `watchdog` error; a frame the canvas cannot draw too. Container
  colours (`colr nclx`) go into `cfg.colorSpace` when the stream says none. A mirrored tkhd matrix → hidden
  player. An H.264 stream with no colour description (no `colr nclx`, no SPS VUI colour: `avcTagged`) under
  720 px is decoded as BT.601 (`cfg.colorSpace`): the player takes such SD for 601, a VideoFrame for 709
  (checked in Chromium: tagged SD and untagged HD agree as they are). A decoder error counts in `wcFails`; three
  and that cache uses the hidden player for good. Otherwise (WebM, no WebCodecs) the **hidden player**: frames
  from `requestVideoFrameCallback` while it plays a part muted; holes of ≤ 3 frames between cached ones cost
  `LATE` (each is a seek from the keyframe, 0.5–0.8 s on a phone — they starved the rest of the window). The host calls `want([{lo, hi, from, end, base}])`: frames outside every range are dropped,
  missing parts are fetched cheapest first — cost = distance from the range's `from` (behind it × `wb()` =
  AHEAD / (1 − AHEAD)) + `base` (the range's own distance from the playhead in the sequence) — forward parts
  played through by a hidden muted player (rate 1.5–4, ≤ 60 presented frames/s, `CHUNK` 2 s ahead of `from`,
  1 s behind it), parts ≤ 6 frames sought frame by frame; a part that yields nothing is not asked again until
  the ranges change (`dead`). A range edge must move > 0.5 s or 5 % of the window for a re-plan (evict, the
  running part dropped); a move of `from` / `base` alone is taken at once without a re-plan (the running part
  ends only if `from` left it: `jolt`). Several caches take turns on the decoder (`turnTake` / `turnGive`):
  the cheapest next part wins (`costOf`), the owner yields only to a part cheaper by `TURN_HYST` (3 s), `prio`
  breaks ties; only the owner keeps a hidden player (`turnPick` releases the others' — phones have few
  hardware decoders; a `VideoDecoder` counts as one); an idle cache gives its player back after 3 s; a failed open is retried twice
  (1.5 s / 3 s, a deadline not woken by re-plans), then `broken`. `ScrubCache.busy()` (host: a play starting
  until `playing` + 300 ms, the visible player seeking, or stalled while playing) keeps every cache off the
  decoder, and `poke()` (on the player's `play` / `seeking`) stops the running part at once. `span(t)` = the
  unbroken run around t; `runs(gap)` = every run, gaps of ≤ `gap` frames ignored (the
  green strip: `runs(3)`, all of them). App side (`cacheFocus`, called from `paintTime`): window = `MAX` (1500) frames, `AHEAD`
  (Settings → Cache ahead, `sight-review:cacheAhead`, 50-90 %, default 70) ahead, the rest behind; past the clip's end / start the rest goes to the next / previous clip of the
  sequence (`seqGeom`, loop on wraps) as a cache of its own in `scrubPool` (file from the `files` store), else
  to the other side. A move along the sequence parks the current cache in the pool (`closeReview(park)`)
  and the clip opened adopts its pooled cache (prio 0); any other close empties the pool. Shown in
  `.scrubimg` over the player while a seek is on its way: a drag shows `near(t)` (the closest), a step /
  jump only `exact(t, fd, n)` (that very frame, by `round(mt / fd)`) — a neighbour would look like a jump
  back. It is hidden only once the player has *presented* a frame of the new position (`hideWhenShown`:
  rVFC after `seeked`, ≤ 250 ms) — `seeked` comes before the paint (Safari), and hiding then flashed the old
  frame. No rVFC (old WebKit): no cache.
- **Drawing on a video** (`drawVideo`): the canvas opens multi-frame over the paused player with a
  second transport (`makeTransport`) as its footer; `R.drawS {times, moved, settled}` ties it to
  `seekTo` — `moved(t)` shows that frame's drawings over the cached frame (not dimmed; dimmed only when no cached picture exists and the old one stays), `settled()`
  grabs the player's exact frame (`frameNow`, cached in `frames` under `frameTag`) and swaps it in.
  Done → `[{frame, items}]`; a draft keeps `{frame, items, more}` (`framesDraw`: earliest first =
  the note's ctx); sending writes each frame's drawings with that frame's ctx. *Edit the drawing*
  on a video note opens all its frames (`M.noteFrameTimes`); a changed drawing is replaced
  (tombstone + new row). Cards show the extra frames small; reports add them before the note's
  pictures. Replies stay one frame. With no tool, a tap (`onTap`) = `togglePlay`: while playing
  (`liveStart`) the player is painted into a ≤ 1280 px canvas (`h.live`) every presented frame and
  `h.setFrame(frameTag(snapT(mediaTime)), null)` follows it (each frame's drawings show); a plain
  pause (`rv.scrubT` / `rv.want` unset — a seek's own pause is seekTo's business) → `moved` +
  `settled` on the frame reached; `onTool` (a tool taken up) pauses; Done / Cancel pause and drop
  the canvas. `frameNow` never grabs while playing or seeking (it would cache a frame under the
  wrong tag).
- **Viewer**: no bar — floating `.fab` Back / pencil; no swipe closes it (Back, Esc, system back
  do). At fit, up / down calls `o.nav(±1)` (note frames: the next note in the list's order with a
  picture), left / right `o.side(±1)` (a video note's frames, `noteFrameList` = its picture-text frames +
  `M.noteFrameTimes` through `noteTimes`; the caption's `.fr` says `time · f N · i / n`). `from0` (where it was
  opened) travels through nav / side; closing on another note or frame brings it forward
  (`showNote(n, t)`: seeks there, scrolls the card). The step is a strip slide — the only one,
  `show(no, {axis, dir})`: the next `.vb` is built and its image decoded (≤ `SLIDE_WAIT`) before
  `o` / `box` switch; then (WAAPI, `SLIDE_MS`) the old box goes on from where the finger let it go
  to a screen away while fading out (fill forwards, then removed), the new one comes in from a
  screen behind it while fading in; `busyNav` covers load + slide. No seek of the player while the
  viewer opens (RECENT 0.35.4).
- **Thread viewer**: `threadItems(n)` = `{kind: "frame", t?, rid?}` / `{kind: "shot", id, rid?}`
  — the note's frames (`noteFrameList`; a picture: one, if it has its own drawings), its shots,
  then per live reply its drawn frames (`replyFrameTimes`) and shots. `openThread(n, item)` from
  any thumbnail (`sameItem` by frame key / shot id / reply); `loadItem` → {url, vb, rows, at}
  (a missing shot is skipped by the swipe); `threadView` → viewer opts (`view` null for shots: not
  turned; `text` = the reply's words; `onDraw` only on frames). Up / down: the next note's first
  loadable item.
- **Reply editing**: `M.editReply(note, rid, patch)` sets `edited` (the reply merge key);
  `replyMenu` (⋯ on a reply): text, drawing (`editNoteDrawing(n, rid)` — the reply's rows only,
  any frame on a video, the note's ctx on its own frame), add / remove shots, delete.
- **View**: `R.meta.view {rot, mirror}` (saved with the list entry) turns / mirrors the stage
  (`turnEl`: a 90 / 270 element gets the stage's swapped size, centred), the full-screen viewer and
  the canvas (`drawCanvas` passes `view` / `onView`). While a new note is open the stage shows only
  its own drawing (`stageDrawings`); canvases for a new note / reply / a note's drawing open clean.
- **Overlays**: the stage `<svg>` uses `viewBox 0 0 w h` + `xMidYMid meet`, which matches the
  media's `object-fit: contain`; card pictures use `preserveAspectRatio="none"` over the scaled
  picture (same aspect). Doc units are pixels of the picture as shown (`asset.width/height`; when
  the file is bound its probed size wins — rotation applied — over a stored one).
- **3D** (`model3d.js`, kind `model3d`: `media.js` `MODEL_EXT` = glTF / GLB, FBX, OBJ, STL, PLY, USDZ /
  USD / USDA / USDC). `parseModel(blob, name, extras)` follows the lightbox's `loadModel` per format,
  with its shared parts from `model3d-core.js` (`dropDeadTextures` + `FBX_TEXTURE_WAIT_MS` for FBX,
  `stlMesh` / `plyMesh`). USD has no server here: three's
  `USDLoader` (vendored from three@0.185.0 with its `usd/` parsers; **patched** `USDCParser._readInlinedValue`
  for inlined Vec*d / Vec*h, which r185 returned as undefined; its textures load as plain images, so the
  loader's own onLoad is awaited) + `usdAsSight`, which lays it out as Sight's `usdz_convert.py` GLB: the Z-up
  turn kept, metersPerUnit scale dropped (the conversion does not scale), every mesh baked to world space and
  split per material group into meshes that share the part's vertices (index subsets, as glTF primitives — so
  their bounds, hence the explode rig, are the part's), all under one node. Views of a USD from Sight therefore
  match: camera, hidden list (mesh order) and explode — `test_model_formats` compares the meshes with Sight's
  conversion when usd-core is installed. The vendored `USDComposer.js` is **patched** for this (marked "Sight"):
  every material carries `userData.usdMaterial` (its USD path), a mesh with subsets gets its own material last
  (`usdMeshMaterial`) and its faces in no subset are drawn with it (r185 dropped them); `usdAsSight` merges a
  mesh's faces per material and orders them by first registration (own material, then subsets, in traverse
  order), as `_Materials.add` numbers them. **Animated stages** (the loader made clips): nothing is baked — the
  stage's nodes and skeletons stay (clips find nodes by prim name, bones through the root's `skeleton`), each mesh
  is replaced in place by a Group with its name / transform / visibility holding its per-material parts (skinned
  parts re-bound to the same skeleton), its child prims moved after them, so the mesh order and rest-pose bounds
  are the static layout's; the explode rig sees the hierarchy (differs from the conversion's flat node). Sight's
  lightbox reads such a `.usdz` in the browser too, so Sight and the phone agree. Not matched: the conversion drops invisible and proxy / guide
  meshes; colours differ (Sight writes USD colours into glTF as linear factors, three reads them as sRGB, so
  Sight shows them lighter); materials with no path (display colours) share one key here, where Sight keys
  them by colour, and invisible / proxy meshes register their materials here — both can reorder (not
  recount) the parts of a later multi-material mesh, so its hidden indices may differ from Sight's. **Extras**: files picked
  together with the model (`openAny`: the model is the main file) are resolved by lowercase base name through
  the LoadingManager's URL modifier (any folder the model names, Windows paths too), kept with it in `files`
  (`{key, blob, extras: [{name, blob}]}`; older records have none) and passed again on reopen / rebind.
  three.js is imported only when a model opens (`createViewer(host, blob, {name, extras, turns, onMove})`): a
  gradient-sky env map (`buildEnvTexture` studio) + a key light riding on the camera, OrbitControls
  (one finger orbit, two zoom / pan, damping on; `setView` puts the camera exactly, damping off for that
  step), Sight's `frameObject3d` (no aspect: the square framing) pushed back until the model's bounding sphere fits
  across a narrow (portrait) screen (its own rule, 1.05 margin — the lightbox uses `portraitPush`, see the 3D notes);
  renders on demand (`controls` change / `need`), `onMove` after each rendered frame. `still(cam,
  {hidden, explode, aspect, max})` renders a view into a 2D canvas in the same task and puts the live
  camera / meshes / explode back; `attach(el)` moves the canvas when the review screen is rebuilt.
  **Grid / background (0.53)**: core `modelGrid` (cells of `niceStep` 1-2-5 sizes, a tenth of the diagonal moved
  `gridCell` −4…4 steps, ≈ 2× the diagonal, ≤ 600 cells) and `gridColors` / `tintGrid` (line colours from the
  background, a minimum contrast for mid greys — the lightbox's `syncRig` tints its floor grid the same way);
  `setGridCell` / `cellSize`, `setBg` / `bg` (also on a splat); the device look stores `bg` and `gridCell`; stills
  keep the default background. UV view: `uvPicture(i, max, set)`; app.js `showUv` opens `viewer` in its `title`
  mode (no caption plate, a `.vtitle` pill "UV1 · 1 / 2 · mesh"), sideways = the next set (one picture per set).
  **Tools (0.51)**: `setShading({base, wire, xray})` / `setGrid("off" | "grid" | "axes")` / `setLight(LIGHTS)`
  (env presets from core `ENV_PRESETS`, "head" = key light + ambient, "flat" = ambient only; env maps built once
  per preset) — this device's look (`sight-review:v3d`, `applyLook3d` on load), never a view's; stills hide the
  grid / axes / selection so cached view pictures do not depend on them. `onTap(x, y)` = a one-finger tap
  under 8 px / 450 ms → `pick` (raycast on visible meshes, hidden-list order) → `select(i)` (core
  `meshHighlight` overlays in the scene); `uvPicture(i)` = core `createUvPainter` (Sight's UV pane), shown in the
  full-screen `viewer`. `anim` = core `createAnimator` (null without clips), ticked in the render loop; `onAnim`
  repaints the anim row. UI (app.js `paint3dTools`): the picked mesh's row `.hdr .sel3d` (`paintSel3d`), the
  bottom bar in `els.tp` (`.b3d`: icon row, `R.opt3d` choice row, anim row; `paintAnim` per frame).
  **Gaussian splats (0.53)**: `isSplat` (core `SPLAT_EXT`, or a `.ply` whose header says so) → `createSplatViewer`:
  Spark (`spark.module.js` + `jsm/postprocessing/Pass.js` in the build, `@sparkjsdev/spark` in the import map), a
  SplatMesh from the file's bytes, placed / framed as the lightbox does (core `SPLAT_QUATERNION`, `splatHome`), the
  same API with the mesh parts inert (`isSplat`, `meshCount` 0, `canExplode` false, `anim` null — no shading / grid /
  light icons). **Turns (0.133)**: a splat turns as a mesh does — core `turnSplat(THREE, mesh, n)` = `applyTurns` with
  base `SPLAT_QUATERNION` (the quarter turns about X go on top of the half turn), then `splatBox` / `splatHome` again
  (the turned bounds; a quarter turn keeps the size, moves the centre). Phone: `o.turns` / `R.meta.turns`, the same
  turn button, `setView` sets `v.turns`, `turn()` re-frames; `still(cam)` turns the splat to `cam.turns` for the
  still and back (unseen: the live canvas does not render while `stilling`); `bounds()` is taken at the current turn.
  Lightbox: `getModelTurns` / `setModelTurns` (`sight.v3dRot`), the camera rig gets `{get, set: turnTo}` as a mesh's
  (a note's `cam.turns` turns it first), `onV3DRotate` (↻ / Shift+7); the shade bar shows only ↻ for a splat
  (class `.splat` on `#v3dShade`); the card thumbnail (`renderSplatThumb`) is turned too. Spark sorts in a worker after a render, so the canvas renders a 90-frame
  tail after every change, the viewer warms up (render + `spark.update` until `activeSplats`) before it is handed out,
  and **`still()` returns a Promise** (one at a time): Spark's own sorting off (`autoUpdate = false` — its async
  depth readback leaves a pixel buffer bound, which empties a synchronous read, and a sort under way makes
  `update()` skip a camera), wait out a sort under way, `await spark.update` for the still's own camera, then a
  render into an sRGB render target, read back (rows flipped), `autoUpdate` back on — the live canvas does not
  render meanwhile; a closed viewer throws (never a blank picture that would be cached). Callers `await V.still(...)`
  (a mesh viewer's still stays synchronous).
  **Big splats (0.132)**: Spark's LoD, asked for only when core `splatCountHint(ext, first 64 KB, size)` says the file
  is likely over the budget (`splatLodFor`; exact for .splat / .ply / .spz, 4 bytes per splat as an upper bound
  otherwise) — asking at all switches Spark to another decoder. `splatLodOptions(budget)` = SplatMesh `{lod: true, lodAbove: budget + 1}`: a file
  with more splats than the budget gets a tiny-LoD tree built in Spark's load worker and keeps **only** the tree
  (`packedSplats.numSplats` 0, `packedSplats.lodSplats` = originals + merged nodes; `nonLod` off so a phone does not
  hold both); a file at or under the budget loads exactly as before (no tree, same look). So use core
  `splatSource(mesh)` for the splats and `splatBox(THREE, mesh)` for the world bounds — `SplatMesh.getBoundingBox`
  reads only the plain splats (empty for a tree) and unpacks every field (seconds on a phone for millions); `splatBox`
  reads the float16 centres through a table. Before the first LoD pick lands nothing is drawn (no fallback to the
  originals). Phone: budget `SPLAT_LOD_PHONE` (600k) as SparkRenderer `lodSplatCount`, `maxStdDev` sqrt(5) only with a
  tree, pixel ratio ≤ 1.5 and 1 while the camera moved in the last 250 ms (`moved`, set on the controls' change);
  the render tail also runs while a sort or LoD pick is under way (`sparkBusy`: `spark.sorting`, `lodWorker.queue`)
  and 30 frames after `spark.currentLod` changes (a pick lands asynchronously). A still sets `spark.renderSize` to its
  own size (the LoD pixel limit), clears a deferred live update (`updateTimeoutId`), then loops (≤ 6): wait until idle, `update` for its camera, wait until idle, again
  if `currentLod` changed — Spark's `driveLod` runs inside `update` for that update's camera but only starts a pick
  when the LoD worker is free (`tryExclusive`) and the pick is only used by the *next* generate. Do not set
  `minSortIntervalMs` (it defers `driveSort` to a timer, and `update` would return unsorted). `V.lod` = {on, budget,
  drawn: `activeSplats`, ratio, hint}; `splatCount` with a tree = the hint's exact count, else the tree's. Lightbox (`boot3d`): budget = Spark's
  per-device default (`spark.defaultSplatTarget()`, 2.5M on a desktop); the hint's head comes from `fetchHead` (a Range request); the
  info row shows the hint's exact count (else the tree's + "(LoD tree)"); `stop()` disposes the mesh and the SparkRenderer (its workers);
  the grid thumbnail (`renderSplatThumb`) loads without LoD (only `splatBox`). **Note look (0.53)**: `views3d` keeps a view's newest note's `ctx.v3d`;
  `goView(vk, look)` applies `look || view.v3d` (`applyNoteLook`: `M.lookOfV3d` → shading / light, shown but not
  saved — as Sight's `setV3D`; the device's own look comes back with the next model); every way of opening a note
  (card, Go to, reply, editing its drawing) passes the note's own `v3d` on its own view, view chips the view's; a new note gets
  `ctx.v3d = M.v3dOfLook(...)` (not on a splat). Stills keep the default look (cached pictures).
  The review side (app.js "3D" block): **views** stand where video frames do. `R.views` =
  `M.views3d(rows)` (oldest first = Sight's View 1, 2…; hidden from the first row that has it, explode
  from the newest), plus drafts' views (`viewsNow`); `findVk(look)` = `RC.camMatch` (moved from annotate.js
  to review-core) + same hidden list + explode within 0.001 + `RC.animMatch` on the view's `anim` (a view
  without hidden / explode / anim — older Sight — matches any); `R.curVk` follows every camera move (`updateCurVk`); the stage overlay is the host's
  space (`vbOf(aspect)` = `-500·a -500 1000·a 1000`) and shows drawings with `ctxVisible(c, {vk})`.
  New rows carry `{vk, cam: {p, t, fov, turns}, hidden, explode}` (`ctx3d(make)`; a new vk only when
  the note / drawing is sent on a camera that is no view; `M.drawCtx` keeps hidden / explode). A note's
  views = `M.noteViews` (its own drawings' + picture texts' views, fallback the written-on view — the
  0.47 video rule); replies' = `M.replyViews`. Pictures (`viewPic`) are stills cached in `frames` under
  `key|vk=<vk>|a<aspect>|x<explode>|h<hidden>`; their aspect is what the view's drawings need (1–2.4,
  `viewAspect`), so the notes stay readable without the model. Drawing (`drawModel`): a still of the
  live view at the stage's own aspect, the canvas over it; the draft's other views are kept (orbit,
  draw again = one more view). Replies are written over the model (`replyOverPlayer`, view chips);
  *Edit the drawing* asks which view when there are several. Turn (`R.meta.turns`, Sight's quarter turn
  about X), *Frame*, the explode slider (`canExplode`), *Show all* when a view hid meshes
  (`meshOrder` = the lightbox inspector's order). No stage swipes in 3D (the fingers move the camera).
- **Exports** (`report.js`): `gatherReport` = Sight's `gatherReport(false)` content (cover with
  every drawing for pictures; a picture note's own frame only when there are several notes and it
  has drawings; video: each frame of `RC.noteTimes` (the first as the note's frame) with everything
  visible there except replies' drawings; each reply that drew: its frames — the note's own too — / the picture with only its
  drawings; 3D: each of the note's views via `src.viewAt` as "View N", burned in the host's units —
  `burn(…, ox, oy)`; replies, pictures). HTML: one file, data-URL images, no script. PDF: A4 laid out in points, each page
  drawn on a canvas at 2 px/pt with the device's fonts (any script) and stored as one JPEG per page
  (`pdf.js`, objects: catalog, pages, info, then page / content / image per page). Files are
  offered in a sheet with *Share…* (Web Share with a file — needs a fresh tap, hence the sheet)
  and *Download*.
- **Address**: the Pages site of `anurbis-dev` has a custom domain, so
  `https://anurbis-dev.github.io/sight-media-viewer/` answers 301 → `http://pixis.ink/sight-media-viewer/`
  (Cloudflare in front; HTTPS works but is not enforced). Use **https://pixis.ink/sight-media-viewer/**.
  A copy installed from github.io never updates (a service-worker script update cannot follow a
  redirect to another origin); over plain HTTP there is no service worker at all (the home screen
  says so, with a link to HTTPS — no automatic redirect: each origin has its own IndexedDB).
  Cloudflare sends JS with `max-age=14400`: the install precaches with `cache: "reload"` and the
  worker is registered with `updateViaCache: "none"`.
- **Service worker** (`sw.js`): precaches every file of the build (cache `sight-review-<version>`),
  serves cache-first, navigations get `./`; old caches are dropped on activate, `clients.claim()`.
  A new version waits; the page shows *Reload* and only then sends `{type: "skip"}` and reloads on
  `controllerchange` (the first install's claim must not reload). `reg.update()` on becoming
  visible.

## Interface scale (CSS zoom)
Settings → Interface `uiScale` / `iconScale` → `--ui-k` / `--icon-k` (applyUi). The chrome (`.side`, `.main > .top`,
`.insp`, `.light-bar`, `.cmp-bar`, `.an-top`, `.ctx`, `.color-pop`, `.theme-pop`) has `zoom: var(--ui-k)`;
icon buttons `zoom: var(--icon-k)`. Under CSS zoom rects / clientX are screen px while a zoomed element's style px,
vw / vh and offsetWidth are its own: place zoomed elements with `placeMenu` / `uiPx` (index.html), divide vw / vh calc
by `--ui-k`. Overlays under a zoomed bar use `--bar-h` (`trackBarH`).
