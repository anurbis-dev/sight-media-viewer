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

## 0.156.0 — 2026-12-01 — Phone tracker tiles get the review chips; inspector rows; the phone app's brand icon
- **What:** (a) the phone's tracker page (ShotGrid) shows the same chips as Sight's tracker tiles: **N open** (the
  record's open notes on the tracker merged with the linked review's) and the loose-drawing dot (the review's drawings
  in no note). (b) Sight's inspector of a selected tracker record lists *Open notes* / *Drawings not in a note*.
  (c) ShotGrid `noteKey` checks the site: a local note bound to another site's Note counts as not sent here.
  (d) The phone app's icons (home screen / install: `mobile/icons/*.png`) are the Sight mark (ring + blue focus dot,
  `favicon.svg`) instead of the old plain black ring.
- **Where:** `app/static/trackers-core.js` `openCount(a, remote, notes, host)` / `reviewTally(rows, state)` — the one
  merge rule for both apps (tracker-source.js `chips` now calls it; `noteKey` gets the host as a third argument);
  `mobile/js/trackers.js` `paintChips` / `paintChip` (one `openNotes` read per page loaded, the linked review's rows
  through the new `ctx.reviewRows` in `mobile/js/app.js`), `.sgb-tile .chips` CSS in `mobile/index.html`;
  `index.html` `trkInspChips` + `renderTrkInsp`, `trkRvRepaint` re-renders the inspector when its chips changed;
  `tools/make_app_icons.py` `build_phone_icons` (any icons = rounded tile on transparent corners; maskable and
  apple-touch = square, opaque, the mark in the middle 80%). Tests: `tests/sg_unit.cjs` (openCount / reviewTally /
  site), `tests/sg_chips_e2e.cjs` (inspector rows), `tests/pwa_sg_browser.cjs` (phone chips).
- **Notes:** the phone's home screen is rebuilt on every return, so its chips are read afresh then (no reset logic as
  in Sight). `make_app_icons.py` also rewrites `app/sight.ico` / `.icns`; they come out byte-different though the same
  picture — they were put back as they were (re-encoding churn only). Unrelated failures on Windows in
  `test_pwa` (console encoding of non-ASCII test strings: test_bundle / test_model_tools / test_round_trip;
  test_model3d's overlay counts) — none touch the tracker page.
- **Review (fresh agent):** no medium / high bugs. Found: the inspector rebuilt on every stroke (now its chip rows are a
  `dl.trk-chips` patched in place); the phone counting only the first review linked to a record (`linkedReviews`, all
  of them merged); the phone's local half waiting for the tracker (painted first now); an unused `my` argument; an
  uncaught `paintChips` rejection; the inspector never asking for unread chips (`renderTrkInsp` → `trkRvQueue`); a test
  gap (the inspector following a rescan while selected). All fixed; the same reviewer confirmed each fix. Left: a note
  bound to another Version on the same site counts as not sent (as in 0.155.0, the documented rule).

## 0.155.0 — 2026-12-01 — Tracker tiles: review chips synced with the tracker
- **What:** a tracker record's tile (ShotGrid / Coreline Version) shows the library tile's chips: **N open** and the red
  loose-drawing dot. Open = the record's open notes *on the tracker* + the linked local copy's open notes not on the
  tracker yet; a note the tracker has counts as the tracker has it (closed here but not synced: still open). The dot
  is the local copy's drawings not in a note (only local: on a tracker every drawing belongs to a note). Tooltip:
  "… (ShotGrid and this computer)". Force rescan / opening the project reads the tracker's notes again; a sync, or a
  local note change that alters the notes, re-reads that record's.
- **Where:** `app/library.py` `tracker_reviews(key)` + `app/server.py` `GET /api/trackers/{ref}/reviews` (every linked
  file of the key: link, sync state, loose count, notes `{id, open, data}` with text / pictures / replies stripped);
  adapter hooks `openNotes(client, ids, {settings})` / `noteKey(note, linkState)` (`shotgrid-core.js`: one `Note`
  search on `note_links in [...]`, open = status ≠ statusMap.done, null = open; key = `data.sg.id` or the sync state's
  `notes[id].sg`; `coreline-core.js`: `GET /api/review/…` per record, 3 at a time, key = row id, `false` for a
  `state.foreign` copy); `tracker-source.js` `reviewsReset / reviewsLoad / pending / chips / looseLive`;
  `index.html` `paintCardBadges` tracker branch, `trkRvQueue`, `trkReviewChanged(aid, o)`, `trkLooseChanged`;
  `annotate.js` trkSync calls `onReviewChanged(aid, {tracker: key})` (after success and failure). Tests:
  `tests/sg_chips_e2e.cjs` (own project 72, purged), `tests/sg_unit.cjs`, `tests/cl_sight.cjs`.
- **Notes:** both halves are stale-while-revalidate (what is on screen stays until the new read lands: no flicker on
  every stroke). Tracker reads are owned per id (`rv.asked: id -> gen`); a failed read is **not** retried until a reset
  (no request loop while the tracker is down: the tile then shows the local half). A loose stroke never reads the
  tracker. A local note key counts once across several files linked to one record. Not done: the inspector has no
  "open notes" row for a record; ShotGrid `noteKey` does not check `data.sg.site` (the hook has no host); an unmapped
  ShotGrid status counts as open (tracker wins); the phone app's tracker tiles have no chips. Coreline costs one
  request per tile painted (it has no summary of several). Pre-existing failures on Windows, unrelated:
  `test_trackers.KeyTest.test_js_settings_form`, `test_coreline.ConfigTest.test_store`, and `test_annot_tools` (a tap
  timeout; fails on a clean HEAD too).
- **Review (fresh agent):** found (1) every reset blanking the local half (tiles flickered on each stroke); (2) a loose
  stroke re-reading the tracker; (3) Coreline notes double-counted when one record is linked to two files (the import's
  derived-id copies, `state.foreign`); (4) duplicates across files without the tracker half; (5) an `{asset}` reset
  missing its record while a read was in flight; (6) stale answers dropping ids a newer read re-asked; (7) a vacuous
  "no re-read" test assertion. All fixed (stale-while-revalidate, per-id generations, dedupe by key, `noteKey` false,
  the sync flag from annotate.js). Second round: a double tracker read per sync, a failed `/reviews` wiping a good map,
  a single-slot `reask`, a newly linked file not joining its tile — fixed (`resetGen`, keep the map, a Set, `show` →
  `trkReviewChanged`). The same reviewer confirmed every fix.

## 0.154.0 — 2026-12-01 — Tracker view: no bar of its own; one top-bar menu base
- **What:** a tracker project no longer adds a second bar above the grid (owner: interface consistency). The project
  name is gone; All / Shots / Assets / Sequences sit in the main top bar left of the search (`#trkSeg`); the entity
  of the type picked and the status moved into the Filter menu, a section under the conditions (they light the
  Filter button and count in its title); **Fields ▾ is gone** — Display options (▤) shows the tracker's tile fields
  (search + checkboxes) while a project is open, the library's Name / Type / … otherwise. Its **Default** button is
  gone: right-click on ▤ (a long press on touch) resets the open list's fields — the library's Display options too.
  Every top-bar menu (Sort, Filter, Display options) now opens under its own button (it opened at the right end of the
  button group) and scrolls with a middle-button drag (`attachPanScroll`, before: the browser's autoscroll).
- **Where:** `app/static/tracker-source.js` (`opts.seg` instead of `opts.bar` / `registerAutoClose`; `bindSeg`,
  `mountContext(host)` / `contextCount`, `mountFields(host)` / `resetFields()`, entity list cached as `entList`;
  the document pointerdown listener and the `hotkey` import gone, `dispose()` a no-op), `app/static/index.html`
  (`#trkSeg` markup + CSS, `.trkbar` / `.trkb-*` CSS gone, `renderFilterPop` [conditions][`.flt-ctx`][foot],
  `renderFilterBtn` adds `contextCount`, `renderViewOptPop` tracker branch (`.vo-trk`), `placeTopPop`,
  `bindResetPress` (generalised from `bindAnnoReset`), `.top-pop` → `attachPanScroll`, viewOptPop Esc / key
  isolation), `MANUAL.md`, `docs/ARCHITECTURE.md`. Tests: `tests/sg_view_e2e.cjs` (menu under its button, no Default,
  middle-drag scroll, right-click reset, entity in Filter + button lit), `tests/cl_view_e2e.cjs` (status in Filter),
  `tests/trackers_e2e.cjs`, `tests/trackers_multi_e2e.cjs` (`#trkSeg`).
- **Notes:** the rule the owner set: any window with overflowing content uses the base menu (`.top-pop`: placement,
  middle-drag scroll, auto-close), never a new box with the browser's own scrolling; resets are right-click / long
  press on the button or on a numeric control, never a "Default" button. "Save as smart collection" still saves the
  conditions only (a note says the entity / status are not in it). The phone app's own *Fields* sheet is unchanged.
  Opening / leaving a project closes an open Display options (its content changes). Pre-existing Windows failures
  as before: `test_trackers.KeyTest.test_js_settings_form`, `test_coreline.ConfigTest.test_store`.
- **Review (fresh agent):** found (1) a late schema answer of `mountFields` able to land in the library's Display
  options or another tracker's (host is a permanent element) — now a per-source counter + the caller's `alive()`;
  (2) `placeTopPop` pushing menus off the bar on a phone / beside the lightbox — now clamped inside `.main > .top`
  (width measured from the bar's left end, then frozen; `right: auto`, the CSS `right: 0` stretched it);
  (3) the type buttons able to push Filter / ▤ off a phone's bar — `.trk-seg` now shrinks and scrolls sideways
  (middle-drag too); (4) the library reset used `DEFAULT_THEME`, not `RUNTIME_DEFAULT_THEME`; (5) an entity gone from
  the list cleared silently (button count stale) — now `onChange("filter")`; (6) the foot's "not the entity / status"
  note not following picks made while open; (7) the entity label not refreshed; (8) a reset while open wiping the
  field search (`_trkRepaint`); (9) leftover `.trkbar` / "Fields ▾" mentions. All fixed; the same reviewer confirmed
  all nine. Known, not new: in non-fixed mode `#filterPop` (up to 640 px) is not capped to a very narrow bar.

## 0.153.0 — 2026-12-01 — compare.js hostable: relative imports, labels, host.container (Coreline R5)
- **What:** no change in Sight. compare.js (version compare) can now be vendored by Coreline under `/vendor/sight/`
  and hosted in its screening screen: (1) its imports are relative (`./keys.js`, `./video-cache-bar.js`,
  `./viewer-input.js`, `./cursors.js`, `./labels.js`, `./review-core.js`; key-help.js is no longer imported — its
  `HELP_HINT` text is now `compare.hint`); (2) every string goes through `host.t(key, vars)` by a `compare.*` key of
  labels.js (≈125 keys: bar, layouts, blends, chips, "+ Add", timeline, time readout, toasts, the "?" list incl. its
  key-column words); (3) `host.container` (an element): the overlay mounts there as `.cmp.cmp-in` (absolute, inset 0),
  re-placed by a ResizeObserver on it; without one, Sight's fixed overlay on body.
- **Where:** `app/static/compare.js` (imports, `T` / `ea` in `createCompare`, `LAYOUTS` holds label keys,
  `helpGroups()` via `k()` / `h()`, `open()` mount, `showAddMenu` branch, CSS `.cmp-in`), `app/static/labels.js`
  (`compare.*`), `docs/ARCHITECTURE.md` ("Compare host" paragraph before Store members; `compare.*` in the key groups).
  Tests: `tests/test_r5_compare_host.py` + `tests/r5_compare_host_e2e.cjs` + `tests/r5_compare_host.html` (served
  under `/vendor/sight/` with `/static/` blocked; desktop + phone); `tests/test_r0e_labels.py` now checks compare.js's
  keys too (incl. the `k("…")` / `h("…")` help keys and the layout keys built at run time).
- **Notes:** in a container the "+ Add" menu and the compare's toast are absolute inside the overlay (the menu capped to
  the room above its button); without one both stay `fixed` on the window — Sight's split view (`body.light-split
  .cmp { left: … }`) relies on that (the review caught a toast that would have moved). The chip drag ghost stays fixed
  (a container under a CSS transform would offset it). `flash()` stays Sight's (body). index.html keeps its literal
  "Compare — controls" title; `compare.help.title` is for a host's overlay. Not yet (next block): hiding bar buttons
  whose host hook is missing, optional `store.video` / `convertForPlayback`, an A/B flip key.
- **Review (fresh agent):** every string, escape and key checked equal to the old output; one finding fixed — the
  toast / menu had been made absolute for Sight too, which moved them in the split view (now container-only, with a
  test that they stay fixed without a container). Nits fixed: test comment, host.t vars asserted, menu height in a short
  container, an unused `C.mount`. Re-review (same agent) confirmed every fix and found nothing new. Suite: test_r0_views / test_r0e_labels / the new test pass except R0Export's PDF
  check (known, fails on master too).

## 0.152.0 — 2026-12-01 — Host hook focusNote: open the review on a note (Coreline)
- **What:** `annotator.focusNote(id, assetId?)` → `Promise<boolean>` for a host that embeds annotate.js (Coreline's
  "Open in review" on a mirrored note). It opens the notes panel, picks the note as a click on its card does (seek / frame
  / 3D view / board fly-to, but it always picks and never toggles off), puts a status filter that would hide the note
  back on All and scrolls the card into view. A reply's id picks its note, scrolls to the reply and shows its drawings.
  Sight does not call it, so Sight sees no change.
- **Where:** `app/static/annotate.js` (`focusNote` / `focusNow` / `focusPending` next to `goNote`; hooks at the end of
  `load()`, `bind2d` (both paths), `bind3d`, `setAsset`, `unmount`, the export's `finally`), `docs/ARCHITECTURE.md`
  ("Annotator store", after `host.userPanel`), `tests/r0a_host.html` (`?seed=`, `?slow=`, `?hold=`). New test:
  `tests/test_r0h_focus.py` + `tests/r0h_focus_e2e.cjs` (desktop and a narrow touch screen, 62 checks).
- **Notes:** before the rows arrive (no file yet, a load in flight, no viewer bound, an export gathering) the request
  **waits** and runs once all is there. One request waits at a time; a newer call replaces it (the older resolves
  false). `assetId` makes it wait for that file, so the host can call it before `setAsset`. It resolves false when the
  annotator is not mounted, the kind has no review, the panel cannot show, the id is not in the loaded rows (later
  `applyRows` rows are not waited for), another file is set first, or on unmount. A 3D model that never binds leaves
  it waiting until the next setAsset / unmount. Opening the panel stores "panel on" as the reader's choice.
- **Review (fresh agent):** no race in the setAsset / load / bind ordering. Fixed: a status filter could hide the
  focused card while the call still returned true (the filter is now reset to All); the call could not say which file
  the note is on (`assetId` added); a call made while not mounted, or on a kind with no review, waited forever (now false
  at once); a host with no reading panel got true without a panel (now false); a call made during an export would have
  edited the export's temporary reply set (it now waits for the export to end); a host-page comment had moved. Not
  handled, and documented: the lock banner and the eye. The re-review (same agent) confirmed every fix and found nothing new.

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
