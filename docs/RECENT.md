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

## 0.177.0 — 2026-12-07 — ShotGrid: sign in with your own account (browser), re-login window on expiry
- **What:** Add Tracker → ShotGrid now offers **Sign in with: My ShotGrid account** first (API script stays as the
  other choice; its fields show only when picked). *Sign in…* opens ShotGrid's own sign-in page in the default
  browser; once the user approves Sight there, the site connects (notes posted as that user). When the site ends the
  session, the next tracker call opens **"ShotGrid session expired"** with **Renew** (same browser sign-in; the
  interrupted call is then repeated by itself) and **Later** (Escape; not asked again for that site for 10 min;
  Settings… → *Sign in again…*). Owner's decision: no plain login / password (legacy sites are not supported).
- **Where:** `app/shotgrid.py` (`auth: "user"`, `session` / `login` in shotgrid.json, `_token` with
  `grant_type=session_token`, `_expire` / `_is_expired`, `signin_start / signin_poll / signin_cancel / signin_settings`,
  `/internal_api/` refused in `forward`), `app/trackers.py` (`TrackerError.expired`, `configure(**kw)`), `app/server.py`
  (`POST|GET|DELETE /api/trackers/<ref>/signin`, `_trk_err` → 401 + `X-Sight-Session: expired`; `SIGHT_SIGNIN_OPEN=0`
  = no `webbrowser.open`, for tests), `app/static/index.html` (`trkSignIn`, the `window.fetch` wrapper,
  `trkSessionGate` / `trkReloginWindow`, the block's account line, the dot's "session expired"),
  `app/static/shotgrid-core.js` (fields `auth`, `account`, `when`, `signin`, `signOut`), `app/static/trackers-core.js`
  (`when: {field, is}`, `save: false`, `settings.signOut`), `mobile/js/trackers.js` (`needs` per app), tests
  (`test_shotgrid.py` SignInTest + `sg_signin_e2e.cjs`, the fake's `/internal_api/app_session_request`,
  `__fake/approve|deny|expire`), docs/SHOTGRID.md "Sign in", MANUAL, ARCHITECTURE, PLAN (phone sign-in idea).
- **Notes:** the protocol is tk-core's `app_session_launcher.py` (read 2026-12-07); built against the fake only — the
  owner checks it on the studio's site (docs/SHOTGRID.md "To check": `appName` may need to be a known one, the refusal
  code at the token request must be 400 / 401). Expiry is detected only by the site's refusal (no timer; tk-core has
  none either) and kept in memory (a restart detects it again at the next call). The page opens the approval page via
  the **server** (default browser, where the user is signed in to Autodesk), not `window.open` (the app window may be
  another profile). A new site with nothing set up reports `auth: "user"`; a stored script keeps `"script"`. The
  phone app keeps the API script (no server for the session; CORS) — PLAN idea. In user mode sudo / reviewer logins
  are ignored. `label.field` / `.opt` override `[hidden]`, so `when` also sets `style.display`.
  Pre-existing failures seen while testing, not from this change: `test_coreline.ConfigTest.test_store` (0600 mode on
  Windows), `test_pwa.RoundTrip.test_model3d`; `test_trackers` needs `PYTHONUTF8=1` on a cp1251 console.
  Review (fresh agent) found: a sign-in still waiting survived Remove / a site change and its approval reconnected
  the site; one shared pending request per site, so the re-login window and Settings… (or two tabs) stole each other's
  request; Cancel during the POST left the request live. Fixed: each sign-in has its own handle (`req`, polled /
  cancelled by it), `configure` drops waiting sign-ins and bumps `_gen` on sign-out / site change / switch to the
  script, the approval is saved under the Trackers lock only if `gen` is unchanged; Save / Remove stop the block's
  sign-in; a sign-in in Settings… closes the window as renewed; Later also under the kind; 5 s grace after a renewal;
  the window traps keys. My first fix compared sites and broke a sign-in over a slot keeping another site — the same
  reviewer caught it, now `gen` alone decides. The same reviewer confirmed every fix. Left (cosmetic): an Escape
  listener registered earlier on window still sees Escape behind the window; Later on site A also holds `/api/sg/…`
  calls whose primary site is B.

## 0.176.0 — 2026-12-07 — One video bar in Single / Sequence / Compare: thin timeline, speed button, loop last, instant click
- **What:** the video bar looks and works the same in every mode. Single and Sequence use the compare's thin timeline
  (a lane per clip with the RAM in green, ticks for drawings, taller ticks for notes, in the lane's colour — the
  lightbox's note-status dots are gone from the video bar). Clock / frame numbers are 13 px and brighter. Compare lost
  its ▶ / ⏮ / ‹ › buttons, the sequence bar its ⏮ ⏭ ⟲: keys do it (touch: drag, tap a mark or a clip's segment). One
  loop icon, always the last on the right; in a sequence it loops the whole sequence (one setting, `sight.vloop`),
  `L` toggles it in the lightbox too. A speed button from the phone app at the left (fps × rate: drag up / down,
  click = nearest common fps, wheel = next / previous common fps, right-click / long press = the clip's own) in the
  lightbox and the compare. A click on the picture plays / pauses at once (was 250 ms late: the click / double-click
  hold). Compare Stack + Swipe while annotating: Alt+left is a plain press (split within 10 px, else scrub) instead of
  grabbing the nearest split from anywhere.
- **Where:** new `app/static/video-timeline.js` (CSS + laneHtml / markHtml, loopIcon / paintLoop, pressGesture,
  bindRate / paintRate / snapRate / stepRate, LANE_COLORS); `viewers/video-bar.js` (vgesture → pressGesture, `vrate`
  applied in `vApplyLoop`, `vRatePaint`, loop button drives `host.seqLoopSet`, exports `vToggleLoop` / `vLoopOn`);
  `index.html` (bar markup, CSS, `seqLoopSet` replaces `seqToggleLoop`, seq bar buttons gone, `L` key, help rows);
  `compare.js` (timeline row rate · time · track · loop, `C.rate` in `tick` and every `playbackRate`, `splitNear` lost
  `anyDistance`, `instantClick`); `viewer-input.js` (`instantClick`); `view2d.js`; `annotate.js` (marks as `.tl-mk`,
  the old dot CSS scoped to `:not(.tl-mk)` — the audio waveform marks keep it); `labels.js`; tests `r0_vbar_e2e.cjs`
  (new, `R0VideoBar`), `r0_lightbox_e2e.cjs`, `r0_compare_e2e.cjs`, `r5_compare_host_e2e.cjs`, `r0_ui_e2e.cjs`,
  `r0_ui_snapshot.json` (rewritten); MANUAL, ARCHITECTURE.
- **Notes:** compare.js imports `./video-timeline.js` — Coreline's vendoring (`tools/dev/sync-sight.mjs`) must take the
  new file. Old selectors stay as extra classes (`.vtrack .vplay .vcaches .an-mk .cmp-track .cmp-mk .cmp-lane
  .cmp-head`). The speed is not stored: 1 at each lightbox / compare open; it holds across files and clips while the
  lightbox stays open. Compare with clips of different fps (asked by the owner): no retime — one wall clock in
  seconds, each clip plays at its own rate; frame numbers, `,` / `.`, offsets and the speed button count in the first
  video layer's fps (`loadFps`, read once at open). instantClick: a double-click toggles twice (a brief play / pause
  blip) before it fits — accepted. Not done: the phone app keeps its own speed control (it copies only review-core /
  review-draw from app/static; moving it onto video-timeline.js is a separate step); frame / clip stepping on a touch screen without keys is by dragging only.
  instantClick passes `click(true)` for the undoing click: the viewer / compare put back the frame a play started
  from, so a double-click on a paused video fits without moving. Compare's drift thresholds scale with the speed
  (`slack()` = 0.3 s × max(1, rate)). `tests.test_r0_annotate` geometry golden (7.05 ≠ 7.03 rounding) fails on HEAD
  too — not this change.
  Review (fresh agent) found: the scoped `.an-mk:not(.tl-mk)` dot CSS outranked index.html's `.wave-marks` rules (the
  audio waveform's note marks turned into dots) → `:not(:where(.tl-mk))`; a speed change while playing forced a
  re-sync that seeked every clip and held the clock (each drag step) → no `syncNow` in `setRate`; ×1 thresholds at ×4
  (tick jumps read as bridge restarts, play() lag as drift) → `slack()`; a double-click on a paused video moved the
  frame → the undo restores it; fps reads in tests could see "≈25" → wait for it. All fixed. The speed-while-playing
  smoke check does not catch the old re-sync on the tiny test clips (their seeks are instant).
  The same reviewer confirmed every fix and found nothing new (noted, left: at ×4 clips may drift up to 1.2 s before a
  re-seek; in the lightbox click → Space → click within 250 ms counts the last click as the undo).

## 0.175.1 — 2026-12-04 — CI: fewer Actions minutes (no automatic phone / Linux / branch builds)
- **What:** GitHub warned the account's Actions quota is spent. The phone app workflow is now manual only (no push
  trigger; a manual run on master still deploys Pages). Release builds no longer run on branch pushes (the `changes`
  job that ran on every push is gone): only a `v*` tag or a manual run. Linux x64 is built only when a manual run ticks
  *Also build Linux x64* (tag runs skip it). Build artifacts are kept 3 days instead of 14.
- **Where:** `.github/workflows/phone-app.yml`, `.github/workflows/release.yml` (matrix via `fromJSON(inputs.linux && …)`),
  README, ARCHITECTURE.
- **Notes:** this repo is public, so its standard-runner minutes are free; the quota is most likely spent by private
  repos — `notify-coreline.yml` makes Coreline (private) run its sync + CI on every master push that touches
  `app/static/**/*.js`. That workflow was left as is (Coreline track); throttle it there if needed. After a push of
  mobile files, deploy the phone app by hand. Check a release.yml change with a manual run.
  Review (fresh agent): no logic bugs; flagged a stale ARCHITECTURE line, the Release body's Linux line and the README
  archive count — all fixed; the same reviewer confirmed
  the fixes.

## 0.175.0 — 2026-12-04 — Compare: X cycles the layer order; one Over / Difference button; bars without the hint line, icons in fixed places; library click / Space shows the file in Single
- **What:** Compare's X (and its new two-pictures-round-arrows button) turns the layer order round instead of soloing
  the next layer: the first visible chip goes to the end, nothing is hidden; Shift+X / Shift+click / right-click /
  long-press the other way; works in every layout. Over / Difference is one button showing the blend in use (click or
  D toggles). The "Hit ? …" hint line is gone from the compare and lightbox bars. The compare bar's right end now
  mirrors the lightbox's (mode ▾, notes, eye, ✎, mirror, flip, guides, ◱, ?, ✕; same gap / padding), so a mode switch
  moves no icon. With the library beside the viewer (Tab), a click or Space on a file shows it in the viewer in
  *Single*: an open compare closes, a sequence ends, the file already shown stays (Space no longer closes it).
- **Where:** `app/static/compare.js` (`ICON.cycle`, `flip(back)` / `flipOn`, `[data-a=blend]` painted in `paintBar`,
  `.cmp-maskb` place-holder, `.cmp-helpb` moved, `.cmp-seg` CSS removed, `.cmp-bar` gap 12 / padding 16, X rows in
  `helpGroups`), `app/static/labels.js`, `app/static/index.html` (`showFromLibrary`, grid click, the Space branch;
  `syncLightHint` removed), `app/static/key-help.js` (`HELP_HINT` removed), tests `r0_compare_e2e.cjs`,
  `r5_compare_host_e2e.cjs`, `r0_ui_snapshot.json` (rewritten), MANUAL, ARCHITECTURE.
- **Notes:** `flip` turns only the visible layers (hidden ones keep their slots; all of them when fewer than two are
  visible) and leaves the selection; it changes `structureKey`, so each press is a skeleton rebuild like a chip drag
  (media nodes are moved in the same task, videos do not pause). ◱ in the compare is a disabled place-holder (hidden for
  a host without `paintModes`, e.g. Coreline). The bars still differ when the compare bar wraps (narrow, library beside
  it) — its left tools do not fit; not solved. iOS Safari fires no `contextmenu`, so there touch cycles forward only
  (enough to reach every order). Space in the split over one of 2+ selected videos now shows Single (it used to start
  their Sequence) — on purpose. The e2e needs ffmpeg on PATH (copy the runtime's `imageio_ffmpeg` binary as `ffmpeg.exe`).
  Review (fresh agent) found: a click on the viewer's own file removed in the compare landed on another layer (onClose's
  microtask), and a click on another kept layer brought the removed file back into the set. Both fixed in
  `showFromLibrary` (the picked file leaves `gone` / `cmpGone`; the set is filtered after `showInLight`), with an e2e
  check that fails without the fix. The same reviewer confirmed both fixes (a re-picked removed file, the lightbox's own or
  another, and a kept layer) and found nothing new.

## 0.174.1 — 2026-12-04 — Sequence bar: clips' real lengths from the start
- **What:** the sequence bar's segments are as long as the clips as soon as the sequence opens; they no longer
  change size when the playhead reaches a new clip.
- **Where:** `app/static/index.html` (`seqQueueDurs` / `seqProbeDur`, called from `openSequence` and `seqAppend`),
  `tests/r0_compare_e2e.cjs` (a 2 s / 3 s / 4 s sequence, paused on clip 1: segments 22 / 33 / 44 %),
  `tests/test_r0_views.py` (new fixture `v_3.mp4`, 4 s).
- **Notes:** root cause: `assets.duration` is never filled for videos (always NULL), so every clip but the one on
  screen and the preloaded next one borrowed the average (`seqDurs`), and the real length arrived only when the clip
  loaded — re-splitting the bar at each cut. Now each clip's metadata is read up front by a hidden `<video
  preload=metadata>`, 4 at a time (like `seqQueueMarks`), separate from `seqProbe` (that one is one-at-a-time and
  about playability / conversions). A file the browser cannot read still borrows the average until its converted copy
  plays or preloads. Deliberately not done: writing the duration into the DB (the scanner does not probe videos).
  Review (fresh agent): no bugs in the fix; it found the first test (two clips) passing on the old code too, since the
  second clip is preloaded. Now three clips, paused on the first (played on, later clips' players give their lengths):
  the old code fails it (26.7 / 40 / 33.3 %), checked by disabling the call.
  The same reviewer confirmed the test change (no autoplay race after the pause, the `v_3.mp4` fixture disturbs no other
  R0 step).

## 0.174.0 — 2026-12-04 — A drop on a single file switches the mode; a layer removed in Compare stays removed
- **What:** library files dropped on the viewer in *Single* (or the touch *Add the N selected* row there) switch the
  mode at once: videos dropped on a video → *Sequence* (the next mode after Single), anything else (pictures, a mix,
  files on a picture) → *Compare*. A layer removed in the compare (middle-click on its chip, × on touch) is forgotten:
  Esc / ✕ / a mode switch do not bring it back into the viewer's set, nor does the library-selection fallback (library
  beside the viewer). When removals leave one layer, that file goes on alone in *Single* (it used to close the compare
  only at the very last layer).
- **Where:** `app/static/index.html` (`viewerDropIds` Single branch → `switchViewMode`; `addToCompareStack(ids, quiet)`
  returns the added files; compare host `onRemove` / `openInLight` / `onClose`; `cmpGone`; `light.gone` read in
  `lightCompareIds`, cleared in `showInLight` for a file outside the set, cleared per id by a re-drop; `lightShowSet`
  resets the set for a one-file list), `app/static/compare.js` (`remove()`: `host.onRemove`, ≤2 layers → close +
  `host.openInLight(rest.a, [rest.a])`; host contract comment), `tests/r0_compare_e2e.cjs`, MANUAL.
- **Notes:** a host without `onRemove` / `openInLight` (Coreline) just closes at ≤2 layers. Removing the lightbox's own
  file: the `onClose` microtask moves the lightbox to the first remaining layer on a plain close (a mode switch moves it
  itself first). Removing a clip of a sequence under the compare ends that sequence; its clips go to `cmpStack` first
  (a sequence opened from the selection keeps them in `seq.list` only). Deliberately: the last-layer path drops the
  files the compare limit cut (`vcut`) — "the last one alone"; `light.gone` is not cleared on a new compare; two quick
  drops in Single may open two compares in a row (the second wins, one flash). Pre-existing limit kept: layers added
  in an open compare (`cmp.add`) are not given to the lightbox's set on a plain close.
  Review (fresh agent) found: the lightbox's own removed file came back on Esc; a removed sequence clip stayed in
  `seq.list`; `gone` never cleared; a file dropped back into the compare stayed in `gone`; the test step did not
  exercise `onRemove`; the Single *Add* note was stale. All fixed; second round found the sequence fix losing clips of
  a selection-opened sequence and `gone` being cleared on a step inside the set — fixed. The same reviewer confirmed every fix (the `onClose` save / restore of `gone` is needed when the set was the removed file alone).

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
