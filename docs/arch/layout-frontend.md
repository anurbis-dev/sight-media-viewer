# Architecture — Layout, frontend conventions, interface scale

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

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
  Submenus of `#ctx` (0.186): `bindCtxSubs(menu, {key: {html(), pick(act)}})` after the menu's innerHTML, parent
  items carry `data-sub="key"`; `openCtxSub` fills the one `#ctxSub` (`.ctx` too), placed by `placeMenu` beside
  the item (flipped left at the window edge), its autoClose anchor = that item (so the menu stays). Hover opens
  (tap on touch); resting on another menu item closes it after 250 ms; `hideCtx` closes both.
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

---

## Interface scale (CSS zoom)
Settings → Interface `uiScale` / `iconScale` → `--ui-k` / `--icon-k` (applyUi). The chrome (`.side`, `.main > .top`,
`.insp`, `.light-bar`, `.cmp-bar`, `.an-top`, `.ctx`, `.color-pop`, `.theme-pop`) has `zoom: var(--ui-k)`;
icon buttons `zoom: var(--icon-k)`. Under CSS zoom rects / clientX are screen px while a zoomed element's style px,
vw / vh and offsetWidth are its own: place zoomed elements with `placeMenu` / `uiPx` (index.html), divide vw / vh calc
by `--ui-k`. Overlays under a zoomed bar use `--bar-h` (`trackBarH`).
