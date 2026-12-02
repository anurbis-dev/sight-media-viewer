# Archived changes — 2026-12

Older entries moved out of RECENT.md; newest first. Append-only history.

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
<<<<<<< HEAD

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
