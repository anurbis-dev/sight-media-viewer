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

## 0.152.0 — 2026-12-01 — Tracker tiles: "No preview" instead of a broken image; Force rescan on tracker rows
- **What:** (a) a tracker record with no picture (a ShotGrid Version of a `.ma` scene: ShotGrid makes no thumbnail, its
  `image` is empty, Sight's thumb route answers 204) or whose picture failed showed the browser's broken-image icon on
  its tile and in the inspector; now the grid's `.ph` placeholder, "No preview". (b) The ↻ button in the tracker bar
  is gone (owner: interface consistency). Reading a project again is **Force rescan** in the sidebar row's right-click
  menu — the same menu and command as a folder source — on a tracker's row (projects listed again + the open project
  of it read again) and on a project's row (that project opened if needed, then read again). It is a *hard* reload:
  the first page read afresh and the stored view replaced (the old ↻ only ran the "changed since" delta, which misses
  records that left the filter and deletions on sites without a retired query), failed thumbnails asked once more, a
  toast "Rescanning <project> on <tracker>…" then "N Versions loaded · K new / nothing new".
- **Where:** `app/static/index.html` (`fillThumb` tracker branch: load / error listeners, `img.tfail` + `.ph`;
  `trkThumbGen` + `wantTrkThumb` retry rule; `renderTrkInsp` placeholder; `trkReload(hard)` / `syncTrk(L, my,
  before)`; `rescanTracker` / `rescanTrkProject` / `trkProjectName`; `showSourceCtx(x, y, sid | fn)`; contextmenu on
  `.trk-src` / `.trk-proj` rows), `app/static/tracker-source.js` (`reload()` / `reloadSnap`; ↻ removed),
  `MANUAL.md`. New test `tests/sg_reload_e2e.cjs` (run by `tests/test_shotgrid.py`; own project 71, purged at the end:
  two other browser tests count project 70's Versions and site 1's projects).
- **Notes:** a failed tracker thumbnail is *not* retried on every render (fillThumb runs on each paint — that would
  loop 204s); only when `trkThumbGen` moves (a hard rescan). The server keeps "no picture" on disk per `updated_at`
  (`ShotGridService.picture`), so a picture added on the site later arrives with the record's new stamp anyway.
  The inspector remembers a failed URL too (`trkThumbFailed`, per generation) and shows the placeholder without asking.
  Touch: tracker / project rows get a long press of their own (`bindRowLongPress`, `LONG_PRESS_MS`; iOS fires no
  contextmenu). Folder source rows do not (they are HTML5-draggable, whose touch drag also starts on a long press):
  they keep the browser's long-press → contextmenu, as before. The "Rescanning…" toast (60 s) is taken down
  (`rescanToastOff`, only if still on screen) when its rescan ends stale; a rescan that had to open the project gives
  no "K new" count (nothing to compare with). Pre-existing, unrelated failures on Windows:
  `test_trackers.KeyTest.test_js_settings_form` (console encoding), `test_coreline.ConfigTest.test_store` (0o600).
- **Review (fresh agent):** found the inspector's hidden `.ph` still showing (`.ph { display: grid }` beat `[hidden]`:
  fixed with `.ph[hidden]`; `sg_view_e2e` now checks a pictured Version shows none); a test assertion satisfied by the
  inspector's own request (now checks the tile's `tfail` generation); the 60 s toast left behind on a stale rescan;
  a false "N new" when the rescan opened the project; a possible crash on `node.projects` in `rescanTracker`; no iOS
  touch path; the inspector re-asking failed pictures. All fixed; the same reviewer confirmed all seven, then noted a
  toast left up when a project opens during a tracker rescan and a possible missed menu if Android sends
  pointercancel after its own long-press contextmenu — both fixed. Left as is (cosmetic): two quick rescans of one
  project share the toast text, so the first, stale one takes it down early (the result toast still comes).

## 0.151.0 — 2026-12-01 — Host hooks: store.exportKinds, no person button without host.userPanel (Coreline R3)
- **What:** two hooks for a host that embeds annotate.js. (a) `store.exportKinds` (e.g. `["package"]`) narrows the
  notes panel's Export menu to the listed kinds — the per-file entries and a sequence's "all clips" block alike; the
  export backdrop shows only while a picture kind (pdf / html / zip) is listed. (b) A host that passes no
  `host.userPanel` gets no person button in the panel header (Export / close stay at the right edge). Coreline used
  to hide both with its own CSS rule. Sight passes no `exportKinds` and its user panel, so Sight sees no change.
- **Where:** `app/static/annotate.js` (`exportKind(k)` / `picExports()` next to `reviewer`; `buildPanel` removes the
  unlisted entries once, the export button's open handler and `paintBoardPanel` use `picExports()` for the
  backdrop, `.an-mseq` hides when no `[data-exall]` is left; `.an-user` `hidden` without `userPanel`, CSS
  `.an-user[hidden] + .an-trks…` keeps the right-hand buttons right), `docs/ARCHITECTURE.md` (store members,
  `host.userPanel`), `tests/r0a_host.html` (`?exk=`, `?user=1`, `?seq=`). New test: `tests/test_r0g_host_ui.py` +
  `tests/r0g_host_ui_e2e.cjs` (desktop and touch; fails on the old code).
- **Notes:** `exportKinds` missing (or not an array) = every kind when `exportReview` exists; `[]` = none. The kinds
  are read once when the panel is built (like `exportReview` / `importReview`): a host sets them before
  `createAnnotator`. "Copy notes as text" and the import are not export kinds (import still follows
  `importReview` and `can("write")`). The HTML review page and the phone app do not embed annotate.js.
- **Review (fresh agent):** no correctness bug (Sight unchanged without `exportKinds`; text / import
  untouched; board mode, the lock and the backdrop paths checked). Fixed: the "right edge" test check measured only
  the gap between Export and close (it passed without the new CSS rule; now the distance from the header's right
  edge, shown to fail without it); docs now say `host.seqExport` gets the menu's names (`pkg`, not `package`) and that
  a non-array `exportKinds` = every kind (fails open, kept). Re-review (same agent) confirmed all three fixes.

## 0.150.0 — 2026-11-30 — 3D lightbox: a portrait frame fits the model across (Coreline R2b)
- **What:** in a tall, narrow frame (a phone held upright; Coreline's R2b review page) the 3D lightbox framed by the
  vertical field of view only, so a wide model was cut at the sides. The opening framing, a quarter turn's re-frame,
  a splat's home and F on a selection now also respect the horizontal field of view. Landscape / square frames are
  framed exactly as before.
- **Where:** `app/static/model3d-core.js` (`portraitPush(aspect)`; `frameObject3d(…, aspect)` and
  `splatHome(THREE, box, aspect)` take an optional aspect), `app/static/viewers/model3d.js` (passes the frame's
  aspect, `frameAspect()`, at open / turn / splat `place`; `frameBox` fits by `min(vFov, hFov)`), `MANUAL.md`, `docs/ARCHITECTURE.md` (phone
  viewer note). Tests: `tests/m3d_host_e2e.cjs` (core unit checks + Sight's lightbox in a 390 × 844 window).
- **Notes:** the rule keeps the lightbox's own margin: the corner framing is made for the vertical FOV, and in a frame
  `aspect` < 1 wide the horizontal FOV is the narrower (tan(h/2) = aspect · tan(v/2)), so the distance is multiplied by
  1 / aspect along the same line (aspect clamped at 0.2, far plane moved with it, near unchanged). Aspect ≥ 1, missing
  or not a number → factor 1, the exact old numbers, so the R0-0 3D tests (landscape) are unchanged. The phone app
  passes no aspect and keeps its own push-back (sphere fit, 1.05); thumbnails pass none either. The home is taken
  when the view opens / turns: turning the phone later does not re-frame (F goes back to the home it opened with).
  The aspect is read through `frameAspect()` (size synced first; undefined while a side is under 16 px, so a
  collapsed host frame at boot does not bake a 5× push into the home). Not done: the floor / grid square
  (3 × size) is not widened, so in a very narrow frame the camera starts outside it and its near edge can show.
- **Review (fresh agent):** no correctness bug (aspect ≥ 1 / missing / NaN → factor exactly 1; phone app and
  thumbnails pass no aspect; `camera.aspect` live at every framing; saved views / setView unaffected; the phone
  check fails on the old code). Low findings fixed: `frameBox` was 1 ulp off in landscape for some FOVs (the old
  expression is now kept verbatim for aspect ≥ 1); a host frame collapsed at boot (0 width) would have pushed the
  home 5× back for good (`frameAspect`). The floor-edge note above is the third, left as is. Re-review (same agent) confirmed both fixes; its
  docs nit (this entry's Where line) fixed.

## 0.149.2 — 2026-11-30 — 3D viewer: a failed .ply sniff is not cached; glbUrl may be null (Coreline R2b)
- **What:** two fixes asked for by the Coreline R2b session that hosts the 3D viewer. (a) A `.ply` whose header sniff
  failed (a non-ok answer, a network error) was remembered as "not a splat" for the session, so a retry with a fresh
  URL never sniffed again; now only a header that was read is remembered. (b) A store's `model.glbUrl(aid)` may answer
  `null` (no `.usdz` conversion): the viewer goes straight to three's USDLoader with no request, and a broken file
  shows USDLoader's own error. Sight's store always answers a URL, so Sight sees no change.
- **Where:** `app/static/viewers/model3d.js` (`sniffPlyIsSplat` → true / false / null, `isSplatAsset`, `loadModel`
  `.usdz` branch, header comment), `docs/ARCHITECTURE.md` (store `model.glbUrl`). New test: `tests/test_m3d_host.py`
  + `tests/m3d_host_e2e.cjs` (a stub host page served by route on the dev server).
- **Notes:** a failed sniff still answers false for that call (the file opens as a mesh PLY, as before); calls while a
  sniff is in flight share it, and a failed one is dropped only if it is still the cached promise. A 500 body used to
  be parsed as a header (the old test case shows one that read as a splat). `glbUrl` missing altogether is treated as
  null too (`?.`). A `.ply` whose sniff never succeeds (missing / offline file, a 0-byte one → 416) is now sniffed
  again on each call (thumbnail, viewer mount): one small Range request each, same answer — accepted.
- **Review (fresh agent):** no correctness bug in the code; confirmed the test fails on the old code. Low findings
  fixed: the "no conversion request" checks only counted `/glb/` requests (the old code asked for the relative URL
  `null`), now any request other than the file / its resources fails them; the test docstring promised a framing check
  of the next block; the re-sniff cost noted above. Re-review (same agent) confirmed all three fixes and that the checks now fail on the old code.

## 0.149.1 — 2026-11-30 — ShotGrid notes' frames one frame early: drawings missed by Ctrl+arrows / Ctrl-scrub
- **What:** on a ShotGrid video, Ctrl+→ / Ctrl+← and the Ctrl-snapped scrub landed one frame before a pulled note's
  frame (so its drawings did not show), and Ctrl+→ could stick on that frame for good. Clicking the note in the panel
  (which seeks by the raw time) or other side paths hid the problem.
- **Where:** `shotgrid-core.js` (pulled note `ctx.t`), `annotate.js` `frameIndex`, `mobile/js/model.js` `frameIndex`
  (same rule), `tests/pwa_unit.cjs` (new case).
- **Root cause:** a note pulled from ShotGrid got `ctx.t = frame / fps` — the bare frame boundary (107/60 = 1.78333),
  not the stored form (frame start + 0.01 frame, 3 dp). Anything that rounds it to 3 dp (the caption key `t:1.783`,
  `RC.picKey`) is a hair *below* the boundary, and `frameIndex` read 1.783 as frame 106. So the note's timeline mark
  sat on 106, `landAt` sought there, `marks()` deduped the real frame-106 drawings into it, and `jumpMarker` found
  the same mark again on every press (cur + half a frame < 1.783's mark → lands on 106 again).
- **Fix:** new pulls store the canonical time (`round((f + 0.01) / fps, 3)`); `frameIndex` also reads a 3-dp time just
  *below* a boundary (within 0.5 ms, the most 3-dp rounding can move a value) as that boundary's frame, so rows
  already pulled (ctx 1.78333 + caption key 1.783) need no migration. Only a 3-dp time is affected: a live player
  time is floored as before, but a player time saved at 3 dp while the fps was unknown (`frameStart` with
  `!fpsKnown`, the phone's `r3`) and within 0.5 ms below a boundary now counts as the next frame — rare, accepted.
- **Notes:** a plain (un-snapped) scrub at 60 fps can still pass over a one-frame drawing between two pointer moves —
  that is how scrubbing works, not this bug. Reproduced on a copy of the clip in a temp SIGHT_HOME (Ctrl+→ stuck at
  1.7708 before, steps 1.7708 → 1.7875 → 2.2875 → … with the drawings shown after).
- **Review (fresh agent):** no correctness bug (brute force over 14 rates × 400k frames: stored times, the new pull
  formula, frameTime idempotency, bare starts, raw player times all right; re-sync never touches an existing row's
  ctx; `sg_unit` frame 1025 → 1.000 still holds). One low finding: the window was 0.6 ms and also caught 3-dp player
  times saved with fps unknown; narrowed to 0.5 ms (+1e-9) in both copies. Re-review confirmed it.

## 0.149.0 — 2026-11-30 — Manual order inside a collection
- **What:** Sort: Manual used to be only "the order files were added", and dragging tiles in the grid did nothing to
  it (the owner's report: "drag-drop does not change the order"). Inside a plain collection Manual is now the
  collection's own order: drag tiles within the grid (an accent bar on the target tile's left / right half, top /
  bottom in the one-column list); touch: long-press to select, **Move** in the selection bar, then tap a tile (they
  go before it) or **To end**. The Sort popover now says what Manual means where you are.
- **Where:** `library.py` (`collection_assets.pos` migration + backfill from asset rowid, `list_assets` order,
  `add_to_collection` appends, `move_in_collection`, `replace` keeps pos), `server.py` `POST /api/collections/{cid}/order`,
  `index.html` (`canReorder`, `markReorder`, `reorderBefore`, `dropReorder`, grid dragover/drop, `#tsMove` /
  `#tsMoveEnd` in `syncTouchSel`, `.card[data-ins]` CSS, Sort popover note). Tests: `tests/test_collection_order.py`,
  `tests/collection_order_e2e.cjs` (run the server with `SIGHT_HOME` on a temp dir holding five throwaway images).
- **Notes:** library / source / folder views keep rowid order — deliberately no global manual order (one order
  over tens of thousands of files is not useful, and it would fight rescans). The drop computes `before` from the
  loaded list (first non-moving tile from the drop point); the server renumbers the whole collection, so a
  filtered view (search inside a collection) moves within the full order consistently. After the POST the page
  reorders `state.items` in place (pull() is otherwise its only writer); if a page is arriving it reloads instead.
  Moving to the very end of a list not fully loaded drops the moved items from the loaded list (paging brings them
  back). The drop bar is `data-ins` on the card (className is rewritten by `ensureCard`, dataset is not); cleared
  on drop / dragend / leaving the grid / the tile drag's `finish`.
- **Review (fresh agent):** five findings, all fixed: (1) the drop read the side after `markReorder(null)` deleted it,
  so a right / bottom-half drop acted as left / top; (2) a drop after the last *loaded* tile went to the end of the
  whole collection, so the page now also sends `after` (last non-moving tile before the drop point) and
  `move_in_collection` places by before → after → end; only touch *To end* cuts the loaded list; (3) a pending
  touch Move survived a sort / filter change and could rewrite the order, so `dropReorder` checks `canReorder()`
  before the POST and `applyFilter` / the sort handler call `syncTouchSel`; (4) the bar could stay when the source
  tile was virtualised away; (5) the server truncated ids silently (now 400 above 50000). Re-review confirmed all
  fixes and found one more edge (every loaded tile moving, list partly loaded: the server sent them past the
  unloaded rest), now a no-op; confirmed too.

## 0.148.3 — 2026-11-30 — Merge with R0c / R0f; the tracker lock also stops the keyboard
- **What:** this machine's 0.146.0–0.147.2 were renumbered 0.147.0–0.148.2 on merging origin/master (R0f 0.146.0,
  R0c 0.146.1 took those numbers). A locked notes panel (record still syncing / deleted on the tracker) now also
  ignores Tab + Space: the covered parts are `inert`, not only `pointer-events: none`.
- **Where:** `annotate.js` `paintLock` (inert), the merge of `toggle` / `setAsset` / the API object (tracker `locked()`
  first, then R0f's `allowed("write")` / `can("write")`; both `lock` and `refreshCaps, can` exported; both CSS rules
  kept).
- **Notes:** the lock and caps are independent: lifting the lock re-enables nothing caps forbid (caps use
  `disabled` / hidden, the lock a class + inert); `refreshCaps` only ever turns drawing off and ends in `syncPanel`,
  which repaints the lock.
- **Review (fresh agent, whole diff vs origin/master):** no bug in the merge. Six low findings: fixed the keyboard
  hole in the lock. Left as known: compare's own annotator (`cmpAnnot`) has no
  tracker lock; "Try again" briefly lifts the lock and, if the local copy then fails too, leaves it lifted; "Keep,
  unlinked" leaves the file in the tracker's media cache (evictable by `make_room` / Clear cache); `trk_open`'s
  `fresh` is returned but read by nobody;
  `forget_media` stops at a file Windows holds open (500; the page retries 4x, but paths already removed in the
  failed call are not reported, so their library entries stay until a rescan). A first fix that skipped OSError was
  reverted on re-review: it returned ok, the page never retried, and the held file was left orphaned (mark deleted).
  The right fix: delete what can be, drop entries for it, still fail so the page retries; keep the mark of a held file.
- **Re-review:** the same reviewer confirmed the inert fix (same parts as the CSS, never replaced, cleared on lift /
  file switch) and the revert of the forget_media change.
- **Suite** (Windows, SIGHT_REQUIRE_E2E=1): every R0 test (`test_r0_*`, `test_r0a_store`, `_r0d_narrow`, `_r0e_labels`,
  `_r0f_caps`), `test_shotgrid`, `test_trackers`, `test_merge_parity` pass except the known Windows-only
  `test_trackers test_js_settings_form` (console encoding); annotate / review / caps / shotgrid re-run after the fix.

## 0.148.2 — 2026-11-30 — Files dropped from the Windows desktop open again
- **What:** a file dragged off the desktop onto the window showed "Could not open the file". WebView2 gives the page
  no `File.path`, so `/api/files/drop` (and `/api/sources/drop`) resolve the dropped name against what is selected in
  the file manager — and `Shell.Application.Windows()` lists Explorer windows only, never the desktop. It looked like
  "files already in sources fail" because Desktop is one of the owner's sources.
- **Where:** `app/server.py` `os_manager_selected_paths` — the PowerShell also asks
  `Windows().FindWindowSW(0, $null, SWC_DESKTOP=8, [ref]$hw, SWFO_NEEDDISPATCH=1)` and reads that view's
  `Document.SelectedItems()` (in its own try: a failure leaves the Explorer windows' result as before).
- **Notes:** checked by hand on Windows 11 (desktop + Explorer selection both returned, ~0.4 s, under the 3 s
  timeout). Drops from apps that are neither Explorer nor the desktop (browsers, messengers) still need a uri list
  or fail as before. Known edge (accepted): the desktop keeps its selection while the user works elsewhere, so a
  stale desktop selection with the same file name as the one dragged from Explorer makes the drop "ambiguous" (a
  miss, never the wrong file) — as two Explorer windows already could. Review (fresh agent): no correctness bugs;
  it ran the script with zero Explorer windows, with FindWindowSW failing, and checked dedupe / virtual `::{CLSID}`
  items (rejected by path_is_file).

## 0.148.1 — 2026-11-30 — Benches run on a real Windows library and clean up after themselves
- **What:** the three benches (`tools/bench_startup.py`, `bench_grid.py`, `bench_lightbox.py`) now run on the owner's
  Windows library copy without workarounds. Results are in docs/PLAN.md ("Numbers"); they show no bottleneck. Fixed:
  - Output redirected to a file or pipe crashed on "→" (cp1251 console code page): benchlib forces UTF-8 on
    stdout / stderr.
  - `Browser.close()` only terminate()d the browser; on Windows its child processes lived on and kept the profile
    (201 msedge.exe and 4.6 GB of `%TEMP%\sight-bench-browser-*` had piled up; killed and removed by hand). It now
    sends DevTools `Browser.close` on the browser target (path from DevToolsActivePort's 2nd line, socket timeout
    5 s), falls back to `taskkill /T /F /PID` + kill, and retries the profile's rmtree for 5 s.
  - bench_lightbox failed on a library with "the library beside the lightbox" on (Tab, `lightSplit`): keys follow
    the pane under the cursor, so Esc cleared the grid's selection and never closed the lightbox. It turns
    `lightSplit` off in the copied home's settings.json (`ui["sight.layout"]`) and says so.
  - bench_lightbox's `card_center` threw on a tile the virtualised grid had dropped (picked from the first screen,
    gone after earlier scrolls): it scrolls the grid to the top and retries, else a clear error. `CDP.eval` now
    raises the JS error's message instead of a bare "Uncaught".
- **Where:** `tools/benchlib.py` (stream reconfigure, `CDP.eval`, `Browser.__init__` / `close`),
  `tools/bench_lightbox.py` (`card_center`, new `full_screen_lightbox`), docs/PLAN.md.
- **Notes:** no app code changed. Known residual (not fixed): if the browser process exits but a child does not, the
  tree is no longer reachable by pid and that profile stays; a Windows Job Object (KILL_ON_JOB_CLOSE) is the fix if
  it shows up. Never kill bench browsers by command-line pattern (benchlib's docstring). Review by a fresh agent:
  no correctness bugs; 3 robustness findings fixed (wait after kill could raise in `finally` and skip stopping Sight;
  `Browser.close` could block 60 s on CDP's socket timeout; malformed settings.json crashed `full_screen_lightbox`),
  1 left as the residual above; the same reviewer confirmed all fixes.

## 0.148.0 — 2026-11-30 — ShotGrid: "deleted" confirmed in the trash; phone: kept copy reused, newer upload offered
- **What:**
  - **Desktop.** A Version is "deleted on ShotGrid" only when ShotGrid says so. ShotGrid's Delete *retires* a record:
    it goes to the trash and can be revived there. A plain read sees active records only, so it answers 404
    "Record does not exist" for a retired Version and for an id that never was alike. After ShotGrid's own 404,
    Sight asks again with `options[return_only]=retired`:
    - 200: deleted, in the trash ("deleted on ShotGrid (it is in the site's trash)");
    - ShotGrid's 404 again: purged ("no longer exists on ShotGrid").

    Both lead to the delete / keep question. A 404 that is not ShotGrid's JSON (a proxy's or gateway's page), or a
    site refusing the option, is an ordinary error, not "deleted".
  - **Phone.** Tapping a Version whose copy is kept on the device opens it from there, with no download. This was
    already true; 0.147.0 said otherwise by mistake (checked with a request counter: the reopen makes no request).
    New:
    - The tap asks IndexedDB for the file instead of trusting the list's `kept` flag.
    - `autoKeep` marks the review kept *before* the long write, so a meta put during it (thumbnail, fps, sound, a
      note) can no longer write `kept: false` over it. Otherwise the next tap would have downloaded again.
    - The phone remembers which upload its copy is (`media` in the review's link entry: the uploaded movie's
      attachment id). When the grid shows a newer upload, it asks *Download it* (replaces the kept copy, the review
      and notes stay, no "A different file?" question) or *Open the copy here*. Closing the question without an
      answer opens nothing.
- **Where:**
  - `app/shotgrid.py`: `api()` sets `SgError.site`; `fetch_media` → new `_raise_if_gone`.
  - `app/static/shotgrid-core.js` `mediaSource` → `mark`; doc line in `trackers-core.js`.
  - `mobile/js/trackers.js`: `open1`, `linkReview` keeps `media`.
  - `mobile/js/app.js`: `openLinked(key, file, sure)`, `markTrkMedia`, the tracker ctx (`ask`, `hasFile`, `markMedia`),
    `rebind(file, extras, sure)`, `autoKeep`; `sheet(build, mid, onClose)`, `ask({…, dismissed})`.
  - Tests:
    - `tests/sg_fake.cjs`: single reads honour `retired`;
    - `tests/sg_fake_server.cjs`: `/__fake/set`; `/__fake/del` retires, `purge` deletes;
    - `test_shotgrid.py`: trash / purge / proxy-404 / refused option;
    - `pwa_sg_browser.cjs`: no request on reopen, stale flag, unmarked copy, newer upload both ways;
    - `test_trackers.py`: the mark.
  - Docs: MANUAL, ARCHITECTURE, SHOTGRID ("To check").
- **Notes:**
  - Source: the ShotGrid REST reference ("Read one record" takes `options[return_only]=retired`; Delete / Revive) and
    python-api `find(retired_only=)` → `return_only: "retired" | "active"`. Not yet seen on a real site: if it refuses
    the option, a deleted Version shows as a plain error, never as wrongly "deleted".
  - Coreline's `fetch_media` still treats any 404 as deleted (its API is the owner's; not changed).
  - Phone mark rules:
    - Only an uploaded movie's attachment id is a mark. The Version's picture has none: `updated_at` moves with any
      edit, and the picture's link is signed anew on each read. So a picture is never "newer" on the phone. The
      desktop still falls back to `updated_at`, which there only means a silent re-download.
    - A kept copy from before 0.147 has no mark. It takes the current one at its next open, but only when its file
      name is the upload's name. A desktop original linked by hand gets no mark, so it is never "newer" and never
      "sure".
    - `sure` (no "A different file?") applies to a newer upload the user chose, or to the very upload the review was
      last given (its kept copy forgotten since).
    - `ask({dismissed})`: only callers that pass `dismissed` get an answer when the sheet is closed by its backdrop,
      Escape, Back or a swipe. The others still never answer, as before. Buttons now answer before they close.
  - `_raise_if_gone`: two ShotGrid 404s count as purged. An id that never existed on the site looks the same; that
    only happens for a record Sight linked and cached, and *Delete local copy* still asks first.
  - The newer-upload check costs nothing: it uses the grid's record, with no extra request. A Version deleted on the
    site is not in the phone's grid (it lists active records only), so the phone has no delete / keep question.
  - `test_pwa.test_model3d` fails on Windows with and without this change (not related).
- **Review (fresh agent):** it found 2 confirmed and 2 plausible issues:
  1. Closing *A newer upload* without an answer left `opening` set: every tile went dead until a reload. Fixed with
     `ask({dismissed: null})`, and a test step covers it.
  2. An unmarked kept copy was stamped even when it was a desktop original linked by hand. Later, with the copy
     forgotten, `sure` would have rebound the tracker's proxy over it without the question. Fixed with the name check.
  3. An `updated_at` mark for pictures asked "newer" after any Version edit. Fixed: pictures have no mark.
  4. "Purged and never existed look alike." Kept by design (see Notes).

  Fix check: the same reviewer confirmed all four and found nothing new. It noted two known limits of the name check:
  - A hand-linked original with exactly the upload's name but different bytes is still marked. This is rare, and the
    size is not known before the download.
  - An upload name with no extension is never marked, because the download adds one. This errs on the safe side.

## 0.147.0 — 2026-11-30 — Tracker records open from the cache at once; notes locked until the tracker confirms
- **What:** opening a ShotGrid / Coreline Version that was opened before no longer waits on the site behind a misleading
  "Downloading …". The cached copy opens at once and the page says "Syncing <name> with ShotGrid…". While the site is
  asked whether the Version still exists and is the same upload, that file's notes panel is locked: it is covered,
  only its close button works, and drawing cannot be turned on. Then:
  - unchanged: the panel unlocks;
  - a newer upload: the copy on screen is closed, the new one downloads and reopens;
  - deleted on the tracker: the panel asks *Delete local copy* (file, upload mark, library entry and link go) or
    *Keep, unlinked* (the link goes, the file stays);
  - the site cannot be reached: the panel stays locked with *Try again*.

  A record never opened says "Syncing with ShotGrid and downloading …" (it really downloads).
- **Where:**
  - `app/server.py` `trk_open` (`?check=1` → `{stale}`, `fresh`, `gone`), new `trk_local` / `trk_forget` and the
    routes `POST /api/trackers/{ref}/local/{id}` and `/forget/{id}`.
  - `app/trackers.py`: `TrackerError(gone=)`, `newest_marked`, `replace_retry`.
  - `app/shotgrid.py` / `app/coreline.py`: `fetch_media(check_only)`, a 404 on the record lookup → `gone`,
    `cached_media`, `forget_media`.
  - `app/library.py` `drop_entries` (factored out of `purge_missing`).
  - `tracker-source.js` `open1(a, check)`, `local1`, `forget1`, `unlink1`, `drop`.
  - `index.html` `openTrkItem` (rewritten), `trkGone`.
  - `annotate.js` `lock(assetId, text, actions)`: `LOCKS`, `setLock`, `paintLock`, `.an-lock` CSS; `toggle` and
    `setAsset` refuse drawing on a locked file.
  - Tests: `tests/sg_local_e2e.cjs` (new), `test_shotgrid.py`, and `/__fake/del` in the fake site.
  - Docs: MANUAL, ARCHITECTURE, SHOTGRID.
- **Notes:**
  - The lock is per file id (a Map) and lives in the lightbox annotator only. It lifts when the check completes,
    even if the user has left the project meanwhile. It is kept on an error or a question.
  - The question can be closed; C / the notes button bring it back. The record leaves the grid only once the
    question is answered.
  - The check (`?check=1`) exists because Windows cannot replace a file the server is still streaming. The page
    closes the copy before the real download, and `replace_retry` covers the last range response.
  - **Not done (owner to decide):**
    - (Superseded by 0.148.0: a 404 is now confirmed with `options[return_only]=retired`.)
    - A copy kept with *Keep, unlinked* stays in the hidden, evictable media cache. *Clear cache* or eviction can
      remove it.
    - `/api/file` has `max-age=60`, so a same-path re-download may show cached old bytes for up to a minute.
    - (Wrong, corrected in 0.148.0: the phone already opened a kept copy without downloading.)
  - **Review (fresh agent):**
    - It found six confirmed bugs, all fixed:
      1. replacing a shown file on Windows;
      2. a delete/keep question that could be lost;
      3. drawing could stay on when returning to a locked file;
      4. there was only one lock slot;
      5. leaving the project mid-sync lifted the lock;
      6. the question panel could not be closed.
    - Of its "plausible" items, these were also fixed: a stem holding `__v<id>.` matched the wrong file; a file
      vanishing between glob and stat; orphaned link rows on forget.
    - The same reviewer confirmed every fix.
  - Windows-only test failures that were already there: `test_coreline ConfigTest.test_store` (chmod 0o600) and
    `test_trackers test_js_settings_form` (console encoding).

## 0.146.2 — 2026-11-30 — Coreline gets Sight's review code when master changes
- **What:** a push to master that touches files Coreline copies (`app/static/**/*.js`, `app/static/vendor/**`, `tests/fixtures/merge_cases.json`) now sends Coreline a `sight-updated` repository_dispatch.
  - Coreline's `sync-sight.yml` then copies the files, runs Coreline's CI and merges the new pin when it is green.
  - Coreline no longer syncs on a schedule; the owner wants a sync only when master changes.
- **Where:** `.github/workflows/notify-coreline.yml` (new); `docs/PLAN-coreline.md` R6.
- **Notes:**
  - Needs the repository secret `CORELINE_DISPATCH_TOKEN`: a fine-grained token for `anurbis-dev/Coreline` with "Contents: Read and write". It expires, so note its expiry date.
  - Without the secret the job only warns, and Coreline syncs only when someone starts its workflow by hand.
  - A failed notification is not retried; start Coreline's "Sync Sight" workflow by hand.
- **Review:** a fresh reviewer found no workflow bugs (path filters, JSON, token scope, a missing secret, push triggers). It flagged a stale "every 3 hours" line in PLAN-coreline and the missing RECENT / version bump; both are fixed here.

## 0.146.1 — 2026-11-30 — R0c: the 3D viewer is a module (viewers/model3d.js)
- **What:** pure refactor, no behaviour change. The lightbox's 3D viewer (~1450 lines of index.html) moved into
  `app/static/viewers/model3d.js`, `createModel3d(host)`. It covers:
  - dispose3d and the loaders (glTF with DRACO / meshopt, OBJ, FBX, STL, PLY, USD*, the .usdz → GLB conversion),
    the parsed-model RAM cache, the splat sniff and companions;
  - the light / floor / PCSS / sky-occlusion rig, shading, explode and animation;
  - the fly camera rig with saved views and turns, bind3dZoom, renderStill;
  - the annotator binding and boot3d.

  Its server ties go through the store's new `model` namespace (sight-store.js): `resUrl` / `nameUrl` (/api/model-res),
  `glbUrl` (/api/model-glb), `companions`, and `turns` / `setTurns` / `cam` / `setCam` (same keys `sight.v3dRot` /
  `sight.v3dCams`, through `putSetting`, now passed to `createSightStore`). annotate.js `bind(viewer)` takes
  `kind: "model3d"` (→ the unchanged `bind3d`). The 3D strings go through labels.js `m3d.*` (same English).
- **Where:** `app/static/viewers/model3d.js` (new); `index.html` (`model3dHost`, `fillStage` → `mountModel3d`, the
  imports, `flashV3DToast` stays); `sight-store.js`; `annotate.js` `bind`; `viewers/viewer.js` (kind `model3d`,
  `viewerFor`); `labels.js`. `docs/ARCHITECTURE.md`, `docs/PLAN-coreline.md`.
- **Notes:**
  - `model3dHost` is defined after `annot` / `camKeys` / the 3D globals and before anything can open a model. The old
    functions were hoisted; the destructured `const`s are not.
  - The 3D globals index.html reads (v3dCam, v3dInspect, v3dAnim, onV3DRotate, onV3DEnvPresetChange, onV3DEnvFile)
    stay in index.html. The module writes them through getter / setter properties on the host.
  - three.js / Spark come in only through bare specifiers (the page's import map). The DRACO folder comes through
    `import.meta.resolve("three/addons/libs/draco/gltf/")` and is the same URL as before.
  - The model cache, the splat sniff cache and `threeCtls` are per factory instance. The decoders and the soft-shadow
    shader patch are module-level.
  - Left in index.html on purpose: the model inspector, the 3D settings panel, the 3D keys and the thumbnails.
    The thumbnails use `loadModel` / `applyCompanions` / `isSplatAsset` / `getModelTurns` from the module.
  - One tiny difference: the "open in an external viewer" placeholder now escapes the extension.
- **Review:** a fresh agent diffed the moved code region by region against the old index.html and ran a free-variable
  scan. It found no bug: the URLs are byte-identical, the keys are unchanged, there is no TDZ, the getters and setters
  hit the same globals, and the module instances are shared. It found cosmetic leftovers: two comments split from
  their functions, the threeCtls note cut short, and two unused exports. All were fixed, and the same reviewer
  confirmed the fixes (no code line lost).
- **Bench** (`tools/bench_lightbox.py`, this machine, 3 runs each, run alternately before (812522a) / after, medians):
  open image 14 / 14 / 14 ms both; open video 48 both; frame step 31 both; close 245 / 245 / 245 before,
  244 / 245 / 245 after. No change. An earlier after-run gave open image 19–20 ms while the reviewer was loading the
  machine; the alternating runs show that was noise.
- **Suite** (Windows, SIGHT_REQUIRE_E2E=1, ffmpeg from D:\AI_dev\.testbin, merged with R0f 0.146.0): every R0 test
  passes (`test_r0_3d`, `_annotate`, `_lightbox`, `_review`, `_views`, `test_r0a_store`, `test_r0d_narrow`,
  `test_r0e_labels`, `test_r0f_caps`, `test_merge_parity`; 20 tests). One earlier run of the set, before the merge,
  failed `test_r0_annotate`'s `g_pic` geometry (a brush stroke ~5 % off its golden). That test does not touch 3D, and
  run alone it passed 3 / 3 on this branch and on the base: flaky under load.

## 0.146.0 — 2026-11-30 — R0f: the permissions hook (`host.can`, `refreshCaps`)
- **What:** for Coreline's per-role review rights (ADR-0039; its GET returns `caps`), annotate.js asks an optional
  `host.can(cap)`: `"write"` (draw, notes, replies, edit / delete, reference images, picture texts, screenshots, import,
  carry-over, tracker sync), `"noteState"`, `"reviewState"`. No hook / any answer but `false` = allowed, so Sight (no
  hook) is unchanged; a throw = refused. `annotator.refreshCaps()` re-reads them live; `annotator.can(cap)`.
- **Where:** `annotate.js` (`can` / `allowed`, `commit(…, cap)` and the undo entry's `cap`, `revertDrag`, guards in
  undo / redo, the drag / size-op / eraser ends, `toggle`, `renderPanel` / `repliesHtml` / `paintStatus`,
  `onListClick` / `onListDblClick`, the editors, `showShot`'s plate, `renderVersions` / `carryOver`, `setStatus`,
  `importFile`, `paintTrkBtns` / `trkSync`, `onRefDrop`, `addNote` / `addRefs` / `screenshot` / `paste` /
  `duplicateSelection`, `setAsset`, `refreshCaps`; `.an-panel button:disabled`); `labels.js` (`msg.notAllowed`);
  `tests/r0a_host.html?caps=1`, `tests/r0f_caps_e2e.cjs`, `tests/test_r0f_caps.py`. ARCHITECTURE "Annotator store" →
  "Permissions (R0f)"; PLAN-coreline (R0f; the R2 note-state question answered).
- **Notes:**
  - Without `write` the panel is read-only (no edit / reply / delete buttons, composer hidden as drawing cannot start);
    reading, picking a note, its frame still work. `noteState` / `reviewState` off = their buttons `disabled`.
  - Every path refuses on its own too (a host that forgets `refreshCaps`): `commit` refuses before `mutate` and
    returns false — callers restore their live preview before committing (finishEdit's emptied text now too), and
    callers with follow-up state (addNote, addRefs, paste, duplicate) check the return.
  - `refreshCaps` without `write` first blurs an open panel editor (repainting under it threw "node no longer a
    child" — found by the new test), aborts a drag, leaves drawing, closes the attached-picture view.
  - Import and tracker sync are gated on `write` alone (they may change note states). Previews cache and settings are
    not gated. Queued rows are still sent (the server judges).
- **Review:** a fresh agent found no change for Sight and no permission hole. It found: addNote ignoring a commit
  refused mid-upload (stamped the previous undo step, lost the words); refreshCaps not repainting carry-over / import;
  finishEdit emptying a live text before a refusable delete; paste / duplicate / addRefs leaving phantom selection /
  clip; no `:disabled` style outside Sight; a misplaced comment; a vacuous composer check and a drag check that never
  dragged. All fixed (tests strengthened: a refused typed note keeps its words, setAsset leaves drawing). The same
  reviewer confirmed every fix and found nothing new (finishEdit's undo in Sight now restores the visible text —
  better than the empty item before).
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1, psd-tools + usd-core, 16 tests): every R0 test passes, including the R0-0
  tests (unchanged) and `test_r0f_caps` (59 checks, desktop + touch), except R0Export's PDF check (known).

## 0.145.3 — 2026-11-30 — R0e: the labels hook (every annotator / viewer string by key)
- **What:** pure refactor, Sight looks and reads the same. Every user-facing string of `annotate.js` and
  `app/static/viewers/` (buttons, tooltips, menus, the `?` list, badges, toasts, aria labels, placeholders, the PDF's
  meta / exported picture names, copied text) is looked up by key in the new `app/static/labels.js` (`LABELS`: Sight's
  English, ~590 keys). A host passes `host.t(key, vars)` (Coreline's i18n); Sight passes nothing.
- **Where:** `labels.js` (`LABELS`, `makeLabels` → `t` / `th` / `has`, `defaultLabel`, `defaultT`); `annotate.js`
  (`T` / `TH` / `hasLabel` / `optName` in `createAnnotator`; the TOOLS / P / HOLDS / BODIES / DASHES / PATTERN_OPTS /
  FONTS tables now hold keys, resolved at render; `OBT()` for the module-level queue badge); `key-help.js`
  (`closeTitle` / `closeLabel`); `caption-plate.js` (`opts.t`, own `PLATE_TEXT`); `viewers/viewer.js` (`viewerT`,
  `escHtml`), `view2d.js`, `video-bar.js`, `video-cache.js`, `scrub-audio.js`. Tests: `tests/test_r0e_labels.py` +
  `tests/r0e_labels_e2e.cjs`; `tests/r0a_host.html?t=mark`. ARCHITECTURE "Annotator store" → "Labels (R0e)" (rules, key groups).
- **Notes:**
  - Plurals: `<key>_one` / `<key>_other`, asked by the base key with `vars.count`. Strings that were glued from parts
    are whole sentences per case now (`notes.hintVideo`, `eye.show.guides`, `views.restoreAllHidden`, …).
  - `th`: the text is escaped, string vars go in raw (callers escape or pass `<b>…</b>`); number vars as text. A host's
    answer must be plain text. The host is asked only for keys the table knows; non-string / throw = English.
  - `keyTable` groups are the translated `help.group.*` texts (the `?` list merges by label + group; the video-only
    key filter compares with `T("help.group.video")`). A host giving two groups the same text would merge them.
  - `caption-plate.js` keeps its own English copy (`PLATE_TEXT`, a test checks it equals labels.js): review.py
    `plate_js()` and the PWA inline it as a plain script, so it must not import labels.js.
  - Not covered: index.html around the viewers (lightbox, the video bar's DOM), `dictation.js`, tracker adapters'
    own messages, review-core's names on the review page / phone. The `prop.*.title` keys of numeric props are never
    shown (numbers always show `props.numTitle`, as before).
- **Review:** a fresh agent compared every hunk with its default and found no change in Sight. It found: a ZIP toast
  inserting two host-translated vars unescaped (fixed: `esc`); English left in exported picture titles / ZIP file
  names (now `report.notePic` / `report.noteShot`); the key test missing run-time keys (now listed) and the stamp
  popover check able to pass on an empty popover (now counts its nodes). The same reviewer then checked the fixes:
  it confirmed all four and found nothing new (it noted the run-time key list is hand-kept: a new type / font /
  pattern needs a line there).
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1): every R0 test passes (`test_r0_lightbox` / `test_r0_3d` with psd-tools /
  usd-core) except R0Export's PDF check (known); `test_r0a_store`, `test_r0d_narrow`, `test_r0e_labels` and the R0-0
  text snapshot pass. Older annotation / review / tracker / cache tests: only the known failures
  (`test_annot_tools.test_tools`, `test_review_page.test_cut_copy_paste`, `test_review_all.test_pdf_all`). The suite
  also caught a `const esc` shadowing in video-bar's position menu (TDZ); fixed, the reviewer confirmed it.
- **For the owner (Windows):** nothing to see; worth a glance at tooltips, the `?` list, the export menu and the
  video bar's position menu (right-click the frame counter).
