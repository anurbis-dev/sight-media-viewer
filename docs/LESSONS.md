# Lessons (owner preferences, root causes, test environment)

Things the diff does not show and the next agent must not relearn. Short, grep-able, one bullet per fact.
Feature details belong in `docs/arch/` (map: `ARCHITECTURE.md`); history in `RECENT.md` / `docs/archive/`. Add here only what is
not obvious from either: an owner preference, a rejected approach, a root cause that looked like something else.
(Moved from the MemPalace palace on 2026-12-10; the palace is no longer part of the workflow.)

## Owner preferences (apply without asking)

- **Interface consistency** (0.152–0.168): never add a parallel control when an equivalent command exists —
  extend the existing one (e.g. tracker reload = the sidebar right-click *Force rescan*, no ↻ button).
- Overflowing menus / windows use the base top-bar menu `.top-pop` (placeTopPop, attachPanScroll, registerAutoClose),
  never a new box with browser scrolling. Every scrollable panel gets `attachPanScroll` (middle-drag) — the owner
  notices when one is missing.
- No "Default" buttons in menus: reset is right-click on the control, long press on touch (`bindResetPress`).
- No extra bars: tracker projects use the main top bar (type buttons, Filter menu, Display options).
- One look for every switched-on toggle: `.btn.ghost.on`. Per-button `.on` styles only for a genuinely different
  highlight (filled funnel `#filterBtn`, tab background `.trk-kinds`).
- Controls must not appear / disappear / change shape with state ("frustrates the user"): mode-like controls are
  one always-visible drop-down; unusable entries stay greyed **with the reason**.
- Dropdowns always open inside the main window: every `<select>` is shown as the in-page `#selPop` list.
- Details / inspector panel = card thumbnail + general info only; rich views live in the lightbox. When de-loading
  a panel, **move** features, never delete them (the PSD layer list incident).
- Collapsible lists, split panes, pan / zoom reuse existing mechanics (`.sec` headers, `bindSplitDrag`,
  `attachViewer`, `activePane`) — no new variants.
- Canvas shortcuts follow PureRef where PureRef has one.
- Built-in theme preset names are Russian on purpose (Тёмная / Мягкая тёмная / Светлая / Тёплая) — the only
  exception to "UI strings in English".
- Viewer drops: files dropped on a single file switch mode by themselves (video on video → Sequence, else Compare);
  a layer removed from Compare is forgotten everywhere, including the library-selection fallback (`light.gone`).
- Sequence has no item cap (per-shot review of hundreds of clips must work).
- Batch notes export of library files goes through the Sequence (pictures as stills), not a second exporter
  (owner, 0.195): pictures need the viewer on screen; extend `seqExportAll` rather than rendering elsewhere.
- Every loading indicator is the Sight mark `.ld` (the logo ring with its blue dot turning; `.ld-col` for a big one
  above the text) — never a generic CSS spinner (0.192.2: the tracker-sync cover had one).
- Check what is installed before installing anything.
- ShotGrid sign-in is the browser sign-in with the user's own account (Autodesk), no password fields — Sight (0.177)
  and the phone (0.193) alike, even if the owner says "login-password" (that is what they mean by it).
- The typed-in reviewer name is for local reviews only: signed in to a tracker with the user's own account, the author
  on a file / review linked to it is the user's name there (0.193.2).

## Process lessons

- Parallel sessions share the main checkout: `git add <file>` can sweep another agent's hunks into your commit
  (happened in R0c). Stage hunks, or build the commit in a separate worktree from the base commit.
- A fix that "comes back" may never have been merged: check `git merge-base --is-ancestor <fix> HEAD` before
  re-debugging (0.19.1: two fixes lived only on a side branch).
- A bug the owner reports but you cannot reproduce: ask for a concrete case rather than guessing (0.172.0
  compare guides — guides are per file, which was the likely confusion).
- Subagents can hit the account's 5-hour limit mid-task; their worktree survives — resume with SendMessage.

## Test environment (owner's Windows machine)

- Playwright's bundled Chromium has no H.264 (every MP4 black): tests launch Edge (`channel: "msedge"`,
  override `SIGHT_PW_CHANNEL`). Playwright npm lives in `D:/AI_dev/node_modules` (outside the repo, `NODE_PATH`).
- ffmpeg: the imageio_ffmpeg binary from `~/.sight/runtime`, copied as `D:/AI_dev/.testbin/ffmpeg.exe` and put on
  PATH (`/d/...` form in git-bash).
- `tests/` has no `__init__`, so `unittest discover` fails: run `python -m unittest tests.test_a tests.test_b`.
- Decode node output as UTF-8 in Python helpers (cp1251 console crashes on arrows etc.).
- Playwright `selectOption` bypasses `#selPop`: click the select, then the `#selPop` button.
- Video repro trick: temp `SIGHT_HOME` + a copy of the cached mp4 + its annotation rows copied from
  `~/.sight/library.db`.
- Benchmarks (`tools/bench_lightbox.py`) jump ~5 ms while a reviewer agent loads the machine: compare in
  alternating runs.

## Root causes that looked like something else

- **Compare stuck on "loading" with every RAM bar green** (0.189.2): not decoding — the media requests sat in
  Chromium's queue for a socket (6 per host, paused players held theirs). Fixed by capping range responses
  (backend.md "Video range cap"). Repro needs large files the browser cannot buffer whole.
- **ShotGrid Filter ▾ "broken for dates"** (0.189.1): every condition failed, not just dates — leaves were sent as
  `{path, relation, values}` (RPC API) instead of REST's `[path, relation, value]`, and the test fake accepted that
  shape. Check fake-server formats against the live site.
- **Video frame times** (0.149.1): never store the bare boundary `n/fps`; rounded to 3 dp it falls below the
  boundary and reads as frame n-1. Store `round((f+0.01)/fps, 3)`; `frameIndex` (annotate.js + mobile model.js)
  snaps a time < 0.5 ms below a boundary up.
- **"Files already in sources fail" on drop** (0.147.2): WebView2 gives no `File.path`; drops resolve by name
  against the Explorer selection, and `Shell.Application.Windows()` never includes the Desktop. Fixed with
  `FindWindowSW(…, 8, …)` → desktop view's `SelectedItems()`.
- **In-page image drags taken for OS file drops** (0.173.0): Chromium puts "Files" in `dataTransfer.types` for any
  dragged `<img>`. `pageDragOn` flag (set on an uncancelled window dragstart); non-draggable images get
  `draggable="false"`.
- **Popups closing on every select pick** (0.183.0): a `#selPop` pick is a pointerdown outside the popup and blurs
  the select — outside-click / close-on-leave handlers must exempt `#selPop` / `#colorPop`.
- **Note text taken from the wrong field** (0.178.0): the composer is `.an-compose .an-input`; no other textarea in
  the notes panel may carry `an-input`.
- **3D note drawings hidden after orbiting** (0.179.3): `goNote()` toggles the pick; re-clicking the picked note's
  picture from another view must only `goView`. Repro needs drawing ON + a composer draft.
- **Deleted folder's files not marked missing** (0.14.1): Windows watchdog sends ONE `deleted` event for a folder
  moved to the Recycle Bin, with `is_directory=False` → `Library._mark_gone` matches the path prefix.
- **Library "first click swallowed"** (0.2.2): a `skipClick` flag left set after a right-drag zoom / box-select
  released outside the grid; grid pointerdown now resets it. Not window activation.
- **Frozen exe dies after sleep** (0.2.1): the heartbeat watchdog ran before the page could ping; `_watch_tab`
  treats a tick > `RESUME_GAP` as a suspend and re-grants the startup grace.
- **Ghost "Sight 0.1xx" tiles in Win11 Task View** (0.172): no process behind them, Explorer restart clears them;
  could not reproduce. If they return, ask what happened to the window first (sleep, monitor change, minimized,
  other desktop). `ensure_start_menu_shortcut()` rewrites the Start Menu .lnk when another copy runs.
- **Compare scrub stutter / scrub audio** (0.59.2, 0.91.1, 0.92.0): long-GOP files decode from the previous keyframe
  on every seek — fixed with short-GOP scrub copies; the RAM cache was not the cause.
- **3D**: three r185 picks shadow casters by the *rendering* camera's layers (`makeSkyOcclusion` workaround);
  helper meshes go on the scene, not under the model (material swaps traverse the model); mesh `material` can be
  an array; one material clone per distinct material, not per mesh.
- **ShotGrid form showing "API script"** (0.177.1): an old `shotgrid.json` held only `"script"`; the stored auth
  choice wins. Rejected: deriving the mode from the key alone (flipped the form mid-edit).
