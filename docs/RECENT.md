# Recent changes

Newest first. Keep the **newest 15** entries here; `python tools/archive_changes.py` moves the rest to
`docs/archive/CHANGES-YYYY-MM.md`. Stable facts belong in `ARCHITECTURE.md`, not here.

Entry format (heading must be exactly `## <version> — <YYYY-MM-DD> — <title>` so the script can parse it):

```
## 0.2.1 — 2026-09-24 — Short title
- **What:** user-visible change in one or two lines.
- **Where:** files / functions touched.
- **Notes:** invariants, gotchas, decisions, things deliberately NOT done — what the next agent must know.
```

Add new entries directly below this line.

## 0.173.1 — 2026-12-04 — Smaller release builds: no PyMuPDF layout models, one zstandard backend, stripped binaries
- **What:** the packaged app is about a quarter smaller (Linux build 590 → 426 MB; macOS/Windows shrink by the same
  parts, Windows less because it is not stripped). No feature changes.
- **Where:** `build_app_macos.sh`, `build_exe.bat`, new `tools/pyinstaller_hooks/hook-pymupdf.py`, `release.yml` (a
  branch push that changes `tools/pyinstaller_hooks/` now runs the build too).
- **Notes:** what the bundle weighs (Linux, before): ffmpeg 165 MB, USD (pxr + usd_core.libs) 180 MB, PyMuPDF 105 MB
  (49 MB of it `pymupdf/layout` ONNX models), numpy 37 MB, zstandard 23 MB (C and cffi backends), Sight itself ~9 MB.
  Trims: (1) the hook overrides pyinstaller-hooks-contrib's `hook-pymupdf.py` (`--additional-hooks-dir` wins) and
  collects PyMuPDF's data minus `layout/` and `mupdf-devel/` (headers + static lib); `--exclude-module pymupdf.layout` too, so `find_spec` in the frozen app says
  layout is absent (Sight never uses it: only page rendering and `Story`). (2) `--exclude-module zstandard.backend_cffi`
  / `zstandard._cffi`: the default import policy loads `backend_c`. (3) `--strip` on macOS/Linux only (the USD
  libraries ship unstripped); Windows has no strip. Checked on a Linux build: PDF thumbnail, PDF report export, zstd
  `.blend` thumbnail, USDZ → GLB all work. Not done (bigger, riskier): USD as an on-demand download, a slimmer ffmpeg.
  Keep the new flags equal in both build scripts. Review (fresh agent): no bugs; checked hook priority (additional
  hooks dir 1000 > contrib -1000), pymupdf 2.2 without layout (`_optional_import`), zstandard default policy, macOS
  `strip -S` + re-sign. Its suggestions (CI path filter, drop `mupdf-devel`) are applied; it confirmed both fixes.

## 0.173.0 — 2026-12-04 — The enlarged attached picture zooms and pans; page drags no longer light the file-drop zones
- **What:** a note's enlarged attached picture / screenshot (a click on its thumbnail) zooms and pans like the viewer:
  wheel about the cursor, right / middle drag, left drag, two fingers on touch. Double-click or F fits it, and a click
  or tap closes it (as before). Dragging that picture, or a note's thumbnail, no longer lights the window's
  "drop files here" zones.
- **Where:** `app/static/annotate.js` (`showShot`: `attachViewerInput` on the `.an-shotview` overlay, a CSS transform
  on its `<img>`, `S.shotFit`, `shotOpen()` export, the KeyF line next to the Escape one in `onKey`, `draggable="false"`
  on the overlay picture and the panel thumbnails, CSS `touch-action: none`), `app/static/index.html` (`annotBase.viewZoomSettings`
  = the viewer's theme; the keydown dispatch sends Esc / F to the annotator whose shot view is open, before Tab, the library
  pane and the compare; `pageDragOn` in front of `osFileDrag`), `tests/r0_shots_e2e.cjs` (wheel, pan, F, double-click,
  click closes, not draggable, a page drag leaves the zones dark; touch pinch + tap), MANUAL.
- **Notes:** Chromium lists `"Files"` in `dataTransfer.types` for any dragged `<img>`, so `osFileDrag` took every in-page
  image drag for an OS file. The fix is `pageDragOn`: set on an uncancelled window `dragstart` (external drags fire none),
  cleared on dragend, after a drop, on the next press, and on a move with no button held. The overlay stops pointerdown /
  wheel / dblclick / contextmenu / click from reaching the lightbox / compare / board, so they no longer react under it.
  Pointermove / up are not stopped (viewer-input listens to them on window). The text plate (`.scp`) keeps its own presses.
  Review (fresh agent) found: F / Esc never reached the overlay in Compare with annotating off, or with the library pane
  under the cursor (they went to the compare / library); `pageDragOn` could stay set after a cancelled dragstart or an
  outside drop and swallow the next real OS drop; the `contenteditable=false` selector; draggable thumbnails could still
  be dropped on the frame as references. All fixed, and the same reviewer confirmed every fix.

## 0.172.1 — 2026-12-04 — A rebuild closes the old Sight window instead of leaving it on a dead page
- **What:** `build_exe.bat` used to `Stop-Process -Force` the running `dist\Sight\Sight.exe` only. Its Edge / Chrome
  `--app` window is a separate process, so it stayed open on a dead page: every rebuild by an agent under an open
  Sight left a stale "Sight <old version>" window behind. Now the build closes that window first (WM_CLOSE, a normal
  close), then stops Sight.exe as before.
- **Where:** new `tools/stop_dist_sight.ps1` (`-Dist <folder>`), called from `build_exe.bat` in place of the inline
  PowerShell line.
- **Notes:** the window is found by port: the browser's main process (no `--type=`) has
  `--app=http://127.0.0.1:<port>/`, and `<port>` is what the build folder's Sight.exe listens on
  (`Get-NetTCPConnection`). All visible windows of that browser process get WM_CLOSE, up to 5 s wait, a browser
  that will not close is left alone (no force-kill: that brings Edge's "restore pages" prompt next time). Known
  limit: Sight's browser profile `~/.sight/browser` is shared with a source run, so a source-run window that
  Chromium handed over to the same browser process closes too, and the reverse — a build's window handed over to a
  browser a source run started first — is not found (that command line carries the source run's port) and stays
  open as before. Review (fresh agent): no correctness bugs (parse-checked and exercised under Windows PowerShell
  5.1); it pointed out the reverse case, now documented in the script header and here; the same reviewer confirmed
  that wording.
  Background — the owner saw a dozen "Sight 0.141 … 0.170" tiles in Task View with no process behind any of them;
  restarting Explorer cleared them (Explorer ghosts, Windows 11 Insider 26300). Could NOT be reproduced: a normal
  close, killing Sight.exe then closing the orphan window, killing Edge outright, and a simulated rebuild (build
  folder gone and back under an open window) all left no ghost. `set_window_app_id()` never clears the window's
  AppUserModelID (MS docs ask for VT_EMPTY before the window closes) — suspected, not proven, deliberately left
  as is. If ghosts come back, note what happened to the window first (sleep, monitor change, closed minimized,
  another virtual desktop).
  Tested on a copy of the build with its own `SIGHT_HOME`: the window closed, Edge exited, Sight.exe stopped in
  ~3 s; a Sight running from another folder untouched.

## 0.172.0 — 2026-12-03 — Compare bar: icon drop-downs, ◧ / Tab beside the library, greyed instead of hidden
- **What:** the compare bar has the library button ◧ (left end, as in the lightbox), and `Tab` works in a comparison —
  also one opened straight from the library (no lightbox under it): the library goes on the left, the comparison on
  the right; closing that comparison takes the split away, the next one brings it back. The layouts Stack / Tile /
  Row / Column are ONE icon button (the current layout's icon + ▾) with a menu (names + 1–4). Swipe and the split
  direction are ONE icon drop-down: *Off* / *Side by side* / *Top / bottom* (like the guides button); `S` / `V`
  unchanged. See-through, Over and Difference are icons (checkerboard, overlapping squares, half-filled circle), the
  names in tooltips / aria labels. The Stack-only controls (swipe, See-through, Over / Difference, A / B) are greyed
  out in the other layouts instead of hidden; guides and ✎ are greyed while the selected layer is hidden (a host with
  `onView`, as Sight). The bar menus: ↑ / ↓, Space / Enter, Esc / Tab close; they take the keys before the compare's
  annotator and the library pane. Opening a file (`toggleLight`) while a library-opened compare is up closes the
  compare first (no lightbox hidden under it); beside a compare, Space over the library does nothing (a click selects). The mode
  button (Single / Sequence / Compare) shows only its icon, count and ▾ — its name is in the menu and the tooltip
  (lightbox and compare alike; the narrow-bar container query is gone).
- **Where:** `app/static/compare.js` (`ICON`, `SWIPES`, the `.cmp-dd` drop-downs: `paintDd` / `openDd` / `closeDd` /
  `pickDd`, Esc / ↑↓ in `onKey`, `closeDd` in `close()`; `paintBar` disables instead of hiding; `paintViewBtns` from
  `reportView`; `.cmp-libb` + host `toggleLib` / `libOn`; the `[data-a=dir]` button is gone; help row `lib`; CSS),
  `app/static/index.html` (`lightSplitOn` counts an open compare, `placeLightSplit` without a lightbox, `toggleLightSplit`,
  `scrollGridToLight` on the selected layer, compare host `toggleLib` / `libOn`, `onOpen` / `onClose` re-run
  `applyViewDom`, the Tab handler no longer skips an open compare, `paintModes` drops `.vm-l`), `labels.js`
  (`compare.lib.*`, `compare.layout.btn`, `compare.swipe.off`, `compare.help.lib`, `compare.dir.x/y` without arrows),
  tests `r0_compare_e2e.cjs` (Tab / ◧ beside a library-opened compare, desktop + touch; the layout and swipe menus;
  greyed Stack options; icons; Esc closes a bar menu; the mode button has no name), `r5_compare_host_e2e.cjs` (the
  menus, A / B disabled not hidden, no ◧ without `toggleLib`), `r0_ui_snapshot.json` (regenerated: only the compare
  bar's texts and the compare "?" list changed), MANUAL, ARCHITECTURE.
- **Notes:** guides in compare were checked against the lightbox and could not be made to miscount: images of three
  sizes / aspects, an H.264 clip, a 2:1-SAR clip, 1080p, Stack / Tile / Row, zoomed, beside the library — the ruler
  numbers are the selected layer's own pixels (as the lightbox's, decoded size) and sit on the picture's edges. The
  guides are per file (`guides.js` keeps the mode per asset id), so selecting another layer shows that file's guides
  — off if never set for it; that may be what looked wrong. Ask the owner for the case if it comes up again. Not done:
  the lightbox still hides (not greys) mirror / guides for 3D / PDF / audio, and the library's own *Sequence /
  Compare* button keeps its name. Tab is refused while the compare's annotator has its help or stamp pop-up open.
  Review (fresh agent) found: library Space / context-menu Open building a lightbox unseen under a library-opened
  compare (taking its RAM windows); bar-menu Esc / arrows swallowed by the compare annotator or the library pane;
  ↑ from an unfocused menu landing on the wrong row; Space on a row playing instead of picking; Tab leaving the menu
  open; an unused label. All fixed (`ddKey`, exported and called by index.html before Tab / the annotator / the
  library keys; `toggleLight` closes the compare); then its edge case (focus moved to the search with `/` while a menu
  is open) — the menu now closes there. The same reviewer confirmed every fix.

## 0.171.0 — 2026-12-03 — Drops join any viewer mode; one Sequence / Compare button; a size limit for Compare
- **What:** library files dragged from the library beside the viewer (Tab) onto the viewer — anywhere, bars included —
  join what is open at once in every mode: *Single* → the viewer's set, *Sequence* → new clips at its end (pictures go
  to the set), *Compare* → new layers. While annotating, pictures dropped on the frame are still references; the
  other files of that drop join the viewer. Touch: with the library beside the viewer, the mode menu shows *Add the N
  selected* (a finger cannot drag tiles). The dragged pile of tiles now draws over the lightbox / compare. The mode
  *One file* is now *Single*. The library's *▶▶ Sequence* and *Compare* buttons (top bar and touch bar) are ONE
  button: with 2+ videos selected it is Sequence, otherwise Compare, opened as *Tiles*. Overload guard: a comparison
  holds at most 8 HD videos (a clip over ~2.5 MP counts 2), 400 MP of stills and 16 layers; over that it opens the
  first that fit (the focus file first, two always) and says how many were left out; the mode menu warns. Sequence
  has no limit (one clip is decoded, plus the next preloaded): hundreds of shots back to back are fine.
- **Where:** `app/static/compare.js` (`CMP_LIMIT`, `cmpFit`, `open(ids, focus, session, opts)` with `opts.layout`
  through `C.pBase` so it is not saved as the preference, `resolve`, `add`, the "+ Add" menu checks the limit, toast
  duration), `app/static/index.html` (`viewerDropIds`, `bindViewerDrop` on the `.light` wrap and the compare overlay,
  `seqAppend`, `seqQueueMarks`, resumable `seqProbe`, `selViewMode` / `paintViewSelBtn` / `viewSelection`,
  `#viewSelBtn` / `#tsView`, `vmodeRows` limit note + the *Add* action row, `switchViewMode` keeps the whole set
  after a cut compare, `VM_NAME.one = "Single"`, `.drag-ghost` z-index), `annotate.js` (`onRefDrop` while
  annotating), `labels.js`, tests `r0_compare_e2e.cjs` (cmpFit numbers, Tiles from the button, drops on compare /
  sequence, touch *Add*), `r0_ui_e2e.cjs`, `r0_ui_snapshot.json` (regenerated), MANUAL, ARCHITECTURE.
- **Notes:** K, Space and the right-click menu keep both actions; K opens compare in the last layout (only the button
  forces Tiles). The limit lives in compare.js, so the Coreline host gets it too. The limit's numbers are a judgement,
  not measured on weak machines; tune `CMP_LIMIT` if needed. Not done: layers added in a compare are not given back to
  the lightbox's set on a plain close (Esc / ✕; the mode menu carries them) — as with "+ Add" before; the drop cursor
  shows "copy" even over a 3D / PDF lightbox (the drop then only toasts). The tests needed ffmpeg on PATH (the
  runtime's `imageio_ffmpeg` binary copied as `ffmpeg.exe`), else the R0 suites skip.
  Review (fresh agent) found: a compare cut by the limit shrank the set for good on the way back; pictures dropped on
  a sequence fell out of the set at the next cut; non-picture files dropped while annotating fell through with the
  selection rolled back; no touch way to add files to an open sequence / compare; two huge stills opening as a
  one-layer compare; the menu's count ignoring the focus-first order; a misleading toast after a close mid-drop. All
  fixed; the first fix (restore a superset `vset`) brought back removed layers / stale sets, so it became
  `light.vcut` (only the files the cap left out, set by the open `switchViewMode` made, guarded by `vcutGen`), and the
  touch *Add* row is skipped on a PDF / 3D file. The same reviewer confirmed every fix.

## 0.170.0 — 2026-12-03 — Notes panel vs the tracker: sync on opening, amber when out of sync; timeline marks on their frames
- **What:** a file linked to a tracker reads the tracker's notes when it opens. If it has no notes here and the tracker
  has some, it syncs at once. Otherwise, while the two differ (a note on one side only, or open on one and done on the
  other), its link button (SG ▾ / CL ▾) turns amber (its title says why) and Sync in the popover is marked. While a sync
  runs, the panel below the header is shut (inert, dimmed) under a spinner and "Syncing…"; close stays live. Video
  timeline marks now sit where the paused playhead stands on their frame (a quarter into it), not at the frame's start:
  on a 10-frame clip the dot looked a frame off. Pending screenshots in the composer are 46 px squares (cover).
- **Where:** `app/static/annotate.js` (module-level `TRK_SYNCING` / `TRK_AUTO`; `TRKCHK`, `trkCheck`, `trkStale`,
  `paintTrkStale`, `paintSyncing`, `syncingHere`, `trkState.busyAid`, `S.loadFailed`; hooks in `load`, `setLock`,
  `syncPanel`, `paintLock`, `renderPanel`, `paintBoardPanel`, `trkPaint`, `trkSync`, the `sight-trackers` event;
  `renderMarks` uses `landAt`; `.an-syncov` / `.an-spin` / `.stale` / `.an-pshot` CSS), `labels.js` (`trk.stale`), new
  `tests/test_sg_stale_ui.py` + `sg_stale_e2e.cjs` (fake ShotGrid, desktop + touch), `cl_view_e2e.cjs` (the empty
  Coreline copy now syncs on opening), `r0_lightbox_e2e.cjs` (playhead on its mark), MANUAL, ARCHITECTURE.
- **Notes:** the remote read is `adapter.openNotes` + `noteKey`, the same as the tiles' openCount. Local tombstones are
  not "missing" (the sync keeps them deleted). Coreline's foreign copies (noteKey false) carry no source key, so they
  only cover as many missing tracker notes as there are copies, deleted copies included. There is no auto-sync while the
  file is locked (`openTrkItem`'s check / replace of a tracker copy, a record gone from the tracker): `setLock` checks
  again when the lock goes. There is also none after a failed load, during an export, or when another annotator (compare)
  is already syncing that file. It happens once per file and tracker in a session (no loop through `load()`). The read
  waits 300 ms, so flipping through files reads only the one you stop on. The cover follows the file being synced, not
  the annotator. Note-card previews were already square with cover-crop (checked at 1800×200 / 200×1800); only the
  composer's pending screenshots were not. Not done: the phone app / HTML page (no indicator there), the sequence and
  compare bars' marks (still at the frame start). `test_r0_annotate.test_geometry_golden` (0.01 px drift) and
  `test_coreline.ConfigTest.test_store` (POSIX 0o600 on Windows) fail on HEAD too; they are unrelated.
  Review (fresh agent) found: foreign Coreline copies amber forever; auto-sync ignoring the lock; the cover shutting
  another file's panel; two annotators syncing one file; a sync clearing another file's amber; a blocked auto-sync
  never retried; a busy export using up the one attempt; auto-sync after a failed load; reads on every flip; a panel
  rebuilt mid-sync with no cover. Then, in round two: a local `host` shadowing the host object (the export guard was
  dead), and deleted foreign copies. All are fixed, and the same reviewer confirmed each fix.

## 0.168.0 — 2026-12-03 — One mode drop-down in the viewer and compare
- **What:** the viewer's mode is now ONE drop-down button (icon + mode name + file count + ▾) with *One file /
  Sequence / Compare*, always in the same place in the lightbox bar and in the compare bar. It replaces the
  "One · Sequence · Compare" segment (shown only with 2+ files), the lightbox's ⧉ compare button (hidden / grey /
  counting by state) and the compare's ⧉ "close the comparison" button. A mode that can't be used stays in the menu,
  greyed, with what it needs; with one file Compare becomes *Compare versions*. Owner: controls that came and went
  with the state were frustrating.
- **Where:** `app/static/index.html` (`VM_ICON`, `vmodeRows`, `paintModes`, `closeVmPops`, Esc / outside-press
  capture listeners, `paintLightModes`; `paintCmpBtn` now only repaints the menu; `#cmpBtn` removed;
  `compareFromContext(opt)` with `fromLight`; `.vm-*` CSS, container query on `.light-bar` / `.cmp-bar`; help rows),
  `app/static/compare.js` (`.cmp-modes` is `.vm-anchor`; `.cmp-lbtn` hidden when the host has `paintModes`; bar
  click listener returns when `C` is null; help row `mode`), `labels.js`, tests `r0_compare_e2e.cjs` (the menu:
  greyed rows, Esc, count, compare ↔ one ↔ sequence, touch), `r0_ui_e2e.cjs` + `r0_ui_snapshot.json`, MANUAL,
  ARCHITECTURE.
- **Notes:** K and the library's *▶▶ Sequence* / *Compare* buttons are unchanged (those act on the library
  selection, not the viewer's mode). The Coreline compare host has no `paintModes` and keeps its ⧉ button. Under
  620 px of bar width the button drops its label (icon + count + ▾) so the bar does not wrap — the 1.75× scale
  test needs that. The snapshot was regenerated; it also picks up the review panel's existing "Syncing…" text
  (the snapshot had been stale). 3D / audio / documents still show the button: Sequence / Compare greyed with the
  reason (kept for a stable bar).
  Review (fresh agent): no serious bugs. Fixed what it found: a menu left open behind the compare / palette / ?
  list ate the next Esc (now closed when those open, and Esc only handles the top bar's menu), *Compare versions*
  offered for a PDF / missing file with versions, a repaint dropping keyboard focus from the open menu, the menu
  running off the left edge on a wrapped narrow bar, *Compare versions* on a touch tap with the library beside
  the viewer comparing the library's file. The same reviewer confirmed all five; its last note (annotator's own
  ? list) was fixed as well.

## 0.169.0 — 2026-12-02 — F / double-click take the turn off
- **What:** in the lightbox, on a turned picture or video (Shift+R or an R-drag), `F` and a double-click
  set the turn back to 0° (mirror / flip stay) and fit; the ? help says so. Unturned, they behave as before (F fits, double-click
  toggles fit ⇄ 100 %).
- **Where:** `app/static/viewers/view2d.js` (`unturnFit`, used by `lt.fit` and the `dblclick` handler),
  `tests/r0_lightbox_e2e.cjs` (F and double-click on a turned picture), the help rows in `index.html`, MANUAL.
- **Notes:** the returned `viewer.fit` (used by other callers) still only fits — only the user's F / double-click
  unturn. Compare shows the stored turn but only edits mirrors; its F / double-click do not unturn. Version 0.168.0 was taken by a parallel session.
  Touch: a phone cannot turn the view (Shift+R / R-drag need a keyboard), so there is nothing to reset there; a
  double-tap is not promised (`touch-action: none` on `.view` may swallow the browser's dblclick).
  Review (fresh agent): no correctness bugs. Fixed its notes: the ? help still said plain "Fit", MANUAL promised a
  double-tap. Left as is: R held + double-click now unturns (was fit ⇄ 100 %); F during an R-drag is overwritten
  by the drag. The same reviewer confirmed the fixes.

## 0.167.0 — 2026-12-02 — Notes on audio files
- **What:** an audio file in the lightbox gets the notes panel (speech-bubble button / `C`) with its composer: a
  note is pinned to the player's time, shows as a numbered mark above the waveform (state colours), and a click /
  tap on a mark or on the card's time plays from there. Replies, states, filters, review state, `.srev` export /
  import and the text copy work as for pictures; no drawing tools.
- **Where:** `app/static/annotate.js` (`supported` / new `drawable`, `audioEl`, `bindAudio`, `renderAudioMarks`,
  `fmtClock`; audio branches in `ctxNow`, `ctxLabel`, `goNote`, `syncPanel`, `paintBoardPanel`, `loadVersions`,
  `focusReady`; `.an-audio` CSS), `app/static/index.html` (`mountWave`: `.wave-track` / `.wave-marks`, calls
  `annot.bindAudio`; `.wave-marks` CSS), `labels.js` (`notes.hintAudio`), new `tests/test_audio_notes_ui.py` +
  `audio_notes_e2e.cjs`, FORMAT (audio ctx `{t}`), MANUAL, ARCHITECTURE.
- **Notes:** no backend change — rows, counts and the `.srev` were never kind-specific. Audio has no viewer binding:
  the player binds itself after `setAsset` (`S.au`). Deliberately not done: PDF / HTML page / ZIP exports, picture
  texts, screenshots and tracker sync for audio (all need a picture), the HTML reviewer page and the phone app
  (they do not open audio yet), notes in the inspector's small waveform. The A key on audio only toasts "not
  supported". Unrelated failures seen while testing: `test_r0_views.R0Look` text snapshot is stale since 43bb492
  (`aria-label: Entity type`), `test_annot_tools` cannot open the lightbox on a phone (the inspector takes the tap),
  `test_r0_annotate.test_geometry_golden` failed once and passed on a rerun.
  Undo is not offered for audio notes (Ctrl+Z / the undo button live in the drawing mode, which audio has not) —
  as for a note deleted in read mode on a picture; intended.
  Review (fresh agent): no crashes or data loss, the other kinds unchanged. Fixed what it found: a second click on a
  card's time did not seek (the pick toggled off first), the mark kept its "picked" ring after Esc / an empty-list
  click / closing the panel, a picture text typed on another file could be saved hidden into an audio note, any
  mouse button on a mark seeked, the mark's hit area covered the top of the waveform. The same reviewer confirmed
  the fixes; the e2e test covers the first, second and fourth.

## 0.166.0 — 2026-12-02 — Turntable filmstrips on 3D model tiles
- **What:** a 3D model's tile scrubs like a video tile (mouse / pen hover, a finger dragged sideways): 8 views of the
  model turning once round the vertical axis; frame 0 is the card thumbnail. Same switch, cache and Clear as the video
  strips (Settings → Video). Gaussian splats get none.
- **Where:** `app/static/index.html` (`thumbScene` factored out of `renderModelThumb`; `renderModelStrip` /
  `makeModelStrip`, `MODEL_STRIP_BOX`; card binding and `.vstrip` via `hasModelStrip`), `app/static/filmstrip.js`
  (`modelStrip`, `MODEL_STRIP_FRAMES`, `hasModelStrip`, `noStrip`, `lazy` loaders in `bindFilmstrip`), `app/library.py`
  (`save_model_strip`, `_drop_strips`, `STRIP_EXTS`, `MODEL_STRIP_REQ`; `video_strip` looks a model's strip up;
  `save_uploaded_thumb` drops a model's strip), `app/server.py` (`POST /api/vstrip/{id}?frames=&cap=&v=`, GET's media
  type by suffix), tests `test_video_strip.ModelStripTest`, new `test_mstrip_ui.py` + `mstrip_e2e.cjs`, MANUAL,
  ARCHITECTURE.
- **Notes:** no GL on the server, so GET answers 404 until the page renders the strip (the thumbnail's scene, queued on
  `modelThumbChain` — one GL context) and POSTs it; the tile then shows GET URL + `&m=1` (the 404 must not be the
  browser's answer). The model turns, not the camera: light and environment stay put. 240 px frames on a transparent
  background (WebP; PNG where the browser can't encode WebP), so the card's thumb-block colour shows through; the strip
  files may now be `.jpg` / `.png` / `.webp` (`_STRIP_NAME`, prune / stats by `STRIP_EXTS`). The fixed 8 frames ignore
  *Filmstrip frames* (the owner: 8 is enough). On touch a model strip starts only on a sideways drag, not a tap
  (`lazy`): a finger scrolling a phone grid would otherwise download and render every model it lands on. The POST
  carries the `thumb_v` the page had; the server refuses it if a new thumbnail (a turn) landed meanwhile.
  `renderModelStrip` → false = never (splat .ply, load failure; remembered per key in `noStrip`), null = retry.
  The video e2e (`test_vstrip_ui`) needs ffmpeg and was skipped on this machine; `bindFilmstrip`'s video path is
  unchanged (non-lazy loaders).
  Review (fresh agent): no high-severity bugs. Fixed what it found: splat tiles showing the loading mark on every
  hover, a tap on a phone starting a model download, an old-turn strip outliving a new thumbnail, a blank strip
  after a lost GL context, an obj leak when `applyCompanions` throws, ModelStripTest after the main guard, and a
  transient failure blocking the tile for the session. Left: desktop renders queued by hover are not cancelled (one
  per tile per key, kept on the server), a brand-new model's first hover before its thumbnail exists renders once and
  is refused, two tabs saving at once, the model GET sharing `strip_pool`. The same reviewer confirmed the fixes.

## 0.165.1 — 2026-12-02 — Loading mark on a tile while its filmstrip is being made
- **What:** while a video tile's (or a tracker record's) filmstrip is being made, the turning Sight mark (`.ld`) sits
  in the top-right corner of its thumbnail; it goes when the strip arrives or the request fails.
- **Where:** `app/static/filmstrip.js` (`bindFilmstrip`: `busy()`, `BUSY_MS`), `index.html` CSS `.trk-strip-ld`,
  `tests/vstrip_e2e.cjs` (the answer is held back 800 ms with `page.route` so the check doesn't hang on ffmpeg speed).
- **Notes:** the mark appears only after 200 ms, so a strip already on disk or in the browser cache comes without a
  flash. It stays while the request runs even after the pointer leaves the tile (it tells you the strip is coming).
  It is a `<span>` inside `.thumb`, not a class on `.card`: the card builder rewrites `className`.
  Review (fresh agent): no correctness bugs. Fixed its minor point: a thumbnail rebuilt while the strip is still
  being made dropped the mark early; `want()` now puts it back (`marking`), like the strip. Left as is: on a very
  narrow tile long top-left badges can cover the mark; a request that never settles keeps the mark up (no timeout,
  as before). The reviewer confirmed the fix.

## 0.165.0 — 2026-12-02 — Filmstrips on video tiles (hover / finger scrub), Settings → Video
- **What:** a library video's tile plays through its frames under the pointer (mouse / pen hover; a finger or pressed
  pen dragged sideways), like the tracker tiles. The strip (one JPEG, frames side by side) is made on the first hover
  (after 150 ms of rest) or touch, never during a scan, and kept in `thumbs/vstrip/` under a cap. Settings → Video:
  *Filmstrips on tiles* (on by default), *Filmstrip frames* (empty = Auto: one per 3 s, 5…50; or 2…50), *Filmstrip
  cache (MB)* (empty = 500; LRU), a usage line and *Clear*.
- **Where:** `app/library.py` (section "video filmstrips": `strip_frames`, `video_strip`, `_make_strip`,
  `_prune_strips`, `strip_stats`, `clear_strips`; `STRIP_DIR` in the delete / rename / changed-file cleanups),
  `app/server.py` (`GET /api/vstrip/{id}`, `GET /api/vstrips?cap=`, `POST /api/vstrips/clear`, `strip_pool`),
  new `app/static/filmstrip.js` (`bindFilmstrip`, `stripCss`, `localStripLoader`, `forgetStrips`),
  `app/static/tracker-source.js` (its `bindFilmstrip` delegates to it), `index.html` (theme keys `vstrip` /
  `vstripFrames` / `vstripCap`, card binding, `.card.vstrip .thumb { touch-action: pan-y }`, `bindStripFields`,
  `refreshStripStats`), tests `test_video_strip.py`, `test_vstrip_ui.py` + `vstrip_e2e.cjs`, MANUAL, ARCHITECTURE.
- **Notes:** size economy is the point: frames fit a 240 px box (`STRIP_BOX`, ≤ THUMB_SIZE, never upscaled), JPEG q70 —
  about 5–10 KB a frame, so 25–50 KB for a short shot and ≤ ~0.5 MB at 50 frames. Accurate seek per frame (one ffmpeg
  each, 3 at once, one strip at a time) — a keyframe-only seek was rejected: long-GOP files would repeat one frame. The
  strip endpoint has its own 2-thread executor: on `asyncio.to_thread` a sweep of queued builds starved every other
  endpoint. A failed build is not retried for 10 min per (file stamp, count) (`_strip_failed`; Clear forgets it). The
  page reads `X-Strip-Frames` with one fetch and then shows the same URL (browser cache) — Clear bumps `e=` in the URL.
  Without `touch-action: pan-y` on the tile the browser takes a sideways finger as a pan and sends pointercancel.
  The mouse scrub ignores moves with a button held (marquee, tile drag). The SAR is ignored like the card thumbnail.
  Review (fresh agent): found pool starvation, Clear not getting past the browser cache, no retry after a failed
  fetch on the same tile, failures rebuilt on every hover, a pressed pen no longer scrubbing (tracker tiles too), a
  lowered cap applied only after the next build — all fixed (hover dwell, own executor, `e=`, key reset, failure cache,
  pen like touch, `?cap=` prune). Its second pass found a request loop on a failed tile while the pointer moved (now a
  `failed` flag, cleared by pointerenter / pointerdown) and "no ffmpeg" / a save error cached as a file failure (now
  `_make_strip` returns False only for no length / no frame; None is not cached). The same reviewer confirmed every fix.

## 0.164.0 — 2026-12-02 — No file counter in Sources; Details panel middle-drag scroll; one toggle-button highlight
- **What:** (a) The Sources header no longer shows the file counter ("N files" / "scanning · N") — the scanning hint
  went with it. (b) The Details panel (`#insp`) scrolls with a middle-button drag like every other panel. (c) Every
  switched-on toggle button (`.btn.ghost.on`) looks the same: accent glyph + accent border — the Details toggle
  (`#infoBtn`) now lights fully like the lightbox's library button. (d) Fix: the lightbox's *i* button gets its own
  `.on`; before, `renderLightInfo` lit the top bar's Details toggle (two elements share `id="infoBtn"`).
- **Where:** `index.html` (removed `#srcCount`, `.sec-count`, `.shimmer` / `@keyframes sh`, `statusHtml()`,
  `renderStatus()` and its calls; `attachPanScroll(insp)`; `attachPanScroll` skips presses in a text field; `.btn.ghost.on` replaces `.light-bar .btn.on`, `#frameBtn.on`, `#boardAnnoBtn.on` / `#boardNotesBtn.on`
  and the `.on` half of `.top-tools .btn.on/.active`; `renderLightInfo` → `light.el.querySelector("#infoBtn")`),
  e2e tests hover the Sources `.navsec` instead of `#srcCount`, MANUAL, ARCHITECTURE.
- **Notes:** a button gets its own `.on` rule only for a different kind of highlight (`#filterBtn` fills its glyph,
  `.trk-kinds` tabs have a background — its selector includes `.btn.ghost.on` to win). `.top-tools .btn.active` (menu
  open) is border-only. The duplicate `id="infoBtn"` is still there: inside the lightbox always query via `light.el`.
  Review (fresh agent): no bug in the block; it found the duplicate-id `infoBtn` bug (fixed, d) and that the panel's
  middle-drag swallowed the note textarea's middle button (fixed:
  `attachPanScroll` skips text fields — not checkboxes / colour swatches / ranges). The same reviewer confirmed both fixes.

## 0.163.0 — 2026-12-01 — Add Source dialog (+ of Sources), tracker Settings… window, Disconnect = pause, state dots
- **What:** (a) *+ Folder* is gone from the sidebar header: Sources has a blue square **+** (shown while the pointer is
  over the section; always with no hover / a coarse pointer) → **Add Source** dialog, tabs *Add Folder* (the folder
  browser) / *Add Tracker* (connect fields, moved out of Settings — Settings → Trackers no longer exists). The + of
  Collections / Canvas use the same style. (b) A connected tracker's settings open from its row's menu → **Settings…**
  (also the You panel): a window with the block (fields, cache, Test / Save, **Disconnect / Connect**, **Remove**).
  (c) **Disconnect is now a pause** (key and settings kept, row stays grey, Connect brings it back); the old Disconnect
  (key deleted) is **Remove**. (d) A state dot left of the tracker name (row, You panel, its window): green connected,
  blinking green connecting / reading records, blinking orange error answer (log in again…), red no answer, grey paused.
  The text shimmer is gone.
- **Where:** `app/trackers.py` (`_paused_keys` / `_save_paused` / `is_paused` / `set_paused` / `paused`, `connected()`
  without paused, `get()` prefers a non-paused site, `configure` moves / drops the flag; file `<home>/trackers-paused.json`),
  `app/server.py` (`GET /api/trackers` `paused`, status `paused`, `POST /api/trackers/{ref}/pause`, 409 from fetch / open /
  local of a paused site), `index.html` (`trkPaused`, `pausedByKey`, `srcTrackers`, `trkHandOver`, `dropTrkBlock`,
  `openTrackerSettings` / `closeTrkSettings`, `setTrkPaused`, `makeTrackerBlock(kind, key, slot, host)`, `trkDotState` /
  `paintTrkDot` / `trkDotHtml` / `paintTrkDots`, `trkBusy`, `renderPausedTracker`, `showSourceCtx(…, trk)`, `fbShowTab` /
  `fbTab`, `.navsec`, `.sec-add`, `#fbTrkPane`, `#trkSetOverlay`), tests (`test_trackers.RoutesTest.test_pause`,
  `trackers_e2e.cjs`, `trackers_multi_e2e.cjs`, `cl_view_e2e.cjs`; `#add` ready-marker → `#userBtn` in three e2e files).
  MANUAL, ARCHITECTURE, SHOTGRID.
- **Notes:** A paused site is *not connected* for every client (not in `trackers`: no review link, no filter fields, the
  phone ignores it) but still counts as connected for `spare` / `configure` (slot never reused, site never taken twice).
  Stale paused keys are pruned only in `set_paused` (a deliberate write), never in a GET. The blink uses a shared clock
  (`animation-delay` = −now mod 1100 ms, set only when the dot's state changes — re-timing a running animation jumps).
  Add Tracker's block leaves (dialog closes) when its key turns connected — except while its Test runs (`testing`) or
  after a failed Test (`held`, cleared by Save / a Test that works). "Orange" = any error answer that is not a network
  failure (`!trkDown(e)`); there is no separate "log in again" signal from the adapters yet. Starlette's test client
  needs httpx, absent in the local runtime: `test_pause` is skipped here (the routes were checked via the e2e tests).
- **Review (fresh agent):** 3 confirmed bugs, all fixed: (1) repainting a dot re-timed its running blink (jumped on every
  records read); (2) a block closed / cancelled during a Save came back into `trkOpen` as a detached ghost; (3) Test in
  Add Tracker handed the block over before the projects answered (result never seen, bad key closed the dialog). Also
  done from its concerns: no kinds / cache requests on each dot change, the + shown on hybrid touch laptops, open / local
  refused for a paused site, stale paused keys pruned. A 4th finding (page_e2e `#add`) was a false positive (the review
  page has its own `#add`). Second round found that a failed Test was still handed over by the next focus re-check
  (fixed with `held`) and that pruning inside a GET could un-pause on a transient read (moved into `set_paused`); the
  reviewer confirmed every fix.

## 0.162.0 — 2026-12-01 — Tracker rows hide / solo like folders; Sources rows reorder, trackers among folders
- **What:** A tracker's row in Sources (*ShotGrid · site*) has the folder rows' switch: a click on its icon hides its
  opened media (its media cache source's files) from the library lists and closes its project if one is open;
  Ctrl(⌘)+click / a hold on the icon (touch) solos it; the right-click menu has Hide / Solo / Show every source. Every
  source row — folder or tracker — drags up / down to reorder (before, dragging a tracker row dragged the whole section).
- **Where:** `index.html`: `srcOff` keys are folder ids or `t:<tracker key>`; `srcOffKeys` / `srcOffIds` (a tracker off
  sends its `trkStat[key].cacheSource`, unless a site still on shares it) / `srcOnScreen` / `srcOffChanged(keys)` /
  `toggleSrcOff` / `soloSource`; shared row helpers `srcToggleIcon`, `srcClickTaken`, `bindSrcHold`, `srcHoldQuiet`,
  `bindSrcDrag`; `srcEntries` + `state.srcMix` (layout) order the rows; `renderTrackerSource` gets them;
  `bindRowDrag` redraws on a drag released off a row (`rowDragDropped`); `showSourceCtx(x, y, sid, key)`;
  `refreshTrackers` re-reads the list when a tracker off gets its cache id. MANUAL, ARCHITECTURE.
- **Notes:** Folders keep their order on the server (`/api/sources/reorder`, folder ids only — before, the drop sent
  nulls for tracker rows); where each tracker sits is client layout (`srcMix`: the tracker goes after the folder it was
  last dragged below; never placed → at the end). Tracker rows keep `bindRowLongPress` (iOS fires no touch contextmenu)
  with `skip` for the icon (its hold solos), and a `dragstart` closes the menu a touch hold-then-drag popped. An entry
  off but on screen (its filter / project opened anyway) looks on; its switch then hides it for real. Solo also
  switches off row-less sources (`srcNoRow`: caches of trackers not connected now) — never a connected tracker's known
  cache (its `t:` key governs it); turning any row on brings those back. **Unverified on iOS:** if Safari starts a drag
  of the draggable row on a still hold, `dragstart` closes the 500 ms menu at once and Force rescan has no touch path
  there (folder rows share that constraint).
- **Review (fresh agent):** 6 findings, all fixed: (1) the no-repeat window after a soloing hold counted from the solo,
  so a long Windows touch hold also opened the menu at the lift (shared with 0.161.0's folder rows) — now `srcHoldQuiet`
  counts from the lift; (2) hiding any source closed an open project of an already-hidden tracker / dropped a filter on
  an already-hidden folder — `srcOffChanged` acts only on the keys just switched; (3) solo left unlisted cache sources
  shown; (4) a tracker hidden before its cache source existed hid nothing until the next refresh; (5) the tracker row's
  long-press timer popped the menu during a touch drag; (6) a drag released off a row left the sidebar in an unsaved
  order. The same reviewer then found that fix (3) hid connected trackers' caches as bare ids (turning the tracker on
  did not bring its files back) and that dropping the long press (first try at 5) left iOS with no menu; both reworked,
  and the reviewer confirmed every fix.
