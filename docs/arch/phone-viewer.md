# Architecture — Phone app: drawing, viewer, 3D, exports, service worker

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Phone app (mobile/, PWA) — drawing, viewer, 3D, exports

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
