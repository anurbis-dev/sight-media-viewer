# Architecture — Backend conventions

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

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
- **Video range cap** (`server.py serve_video`, 0.189.2): every range response carries at most `VIDEO_RANGE_CAP`
  (2 MiB) — a short 206; the player asks for the next part. A paused `<video>` stops reading its open `bytes=N-`
  response without closing it, and Chromium has 6 sockets per host (the event stream holds one): 8 compare clips +
  scrub copies kept the seeking ones queued for 10 s+. No-Range requests (200) are still the whole file.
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
