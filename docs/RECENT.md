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

## 0.145.2 — 2026-11-30 — R0b-3: compare and sequences use the video viewer's calls
- **What:** pure refactor, no behaviour change. Compare and the sequence make no media / video server calls of their
  own any more. They go through the store (`sight-store.js`), the same calls `viewers/video.js` / `video-cache.js` make:
  - `mediaUrl` (incl. `{copy: true}`), `convertForPlayback` (playback and `"scrub"`), `video.scrubUrl`;
  - `video.focus` / `video.cache` (compare's RAM windows), `fps`, `loadRows`.

  Compare's picture source is the lightbox's `previewSrc` (host `mediaSrc`). The `video-playable.js` import is gone
  from compare.js and index.html.
- **Where:** `compare.js` (`loadFps`, `mkMedia`, `ensureScrubs`, `armScrubs`, `bridge`, `pushFocus`, `pollCaches`,
  `loadMarks`, the header comment); `index.html` (`createCompare` host gets `store: annotStore`, `mediaSrc`;
  `seqLoadMarks`, `seqProbe`, `seqConvertAhead`, `seqPreload`, `seqExportAll`'s notes scan). `docs/PLAN-coreline.md`.
- **Notes:**
  - A sequence clip has been the video viewer since R0b-1 (showInLight → attachViewer, adopt for the preloaded clip).
  - Compare keeps its own multi-clip clock, one element per layer and shared pan / zoom on purpose. Mounting a
    viewer per clip would change behaviour: per-viewer zoom, the frame claim (`host.ctl()`), its own scrub copy and
    decoders.
  - 0.144.0's compare work (drawings, eye, mirror, guides, Ctrl-snap, scrub until the copy is ready) is untouched.
  - Still direct, on purpose: compare's `/api/assets/{id}` lookup (not a store call); `latestCompareSession` in
    index.html (a compare-note lookup outside the player code; the request is the same as `loadRows`).
- **Review:** a fresh agent checked every replaced call: the same URL, method, body and Response handling (`video.focus` / `.cache`
  return the raw Response; `fps` / `loadRows` go through `api()` as before). It also checked the definition order
  (`annotStore`, the hoisted `previewSrc`) and that `previewSrc` matches the old `mediaSrc` for every `comparable()` asset.
  It found no bug. Its leftover was `seqExportAll`'s direct rows read, now `loadRows`, and the same reviewer confirmed that change.
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1, psd-tools + usd-core, 13 tests): every R0 test incl. `test_r0_3d`, `test_r0a_store`
  and `test_r0d_narrow` passes except R0Export's PDF check (known). This also covers 0.145.1, which changed no code.

## 0.145.1 — 2026-11-30 — R0b-2's review, finished after it shipped
- **What:** no code change. R0b-2 (0.143.1, f3edbb6) was merged with "Review: pending" after its session was lost.
  This entry supersedes that line.
- **Where:** `docs/PLAN-coreline.md` (the R0b-2 line gave 0.142.3; it shipped as 0.143.1). `app/version.py`.
- **Review:** a fresh agent compared `f7c8528..f3edbb6` (video-bar.js, scrub-audio.js, video-cache.js, video.js,
  sight-store.js, index.html) line by line against the removed index.html code. It found no correctness bug:
  - `lt()` is read on every use;
  - the store calls build the same URLs, bodies and headers;
  - no removed identifier is still referenced;
  - load order, listener order and touch code are unchanged.

  It also checked 0.144.0 (`followPlayhead` in video.js) and 0.145.0 (`mb: 0` = Auto through `cacheMb`) against the moved
  code and found nothing broken. Nothing to fix, so there was no second round.
- **Suite:** see the 0.145.2 entry (run on this code before R0b-3).

## 0.145.0 — 2026-11-27 — Lightbox RAM cache default Auto, no 2048 MB cap
- **What:** Settings → RAM cache is empty = Auto (as much as the machine holds, keeping 2 GB free — the same
  rule as a tracker's media cache). Type a size in MB only to cap it. The old 32–2048 MB slider ceiling is gone;
  a saved 128 MB (the old default) becomes Auto.
- **Where:** `library.py` `SlidingVideoCache` (`limit_mb` 0 = Auto, `available_bytes`, `RESERVE` 2 GB);
  `index.html` (`clampCache`, `cacheLimitBytes`, the RAM cache field); `compare.js` sends `mb` 0; `defaults.json`;
  `MANUAL.md`, `docs/ARCHITECTURE.md`; `tests/test_video_cache.py`.
- **Notes:** Auto for the video window is server RAM (GlobalMemoryStatusEx / MemAvailable). Parsed 3D models in
  the browser share the typed cap, and on Auto use `navigator.deviceMemory` minus 2 GB (8 GB when the browser
  will not say). 32 MB is still the floor for a typed size. Compare used to skip `mb: 0` (`if (mb)`).
- **Review:** pending.

## 0.144.0 — 2026-11-27 — Compare: drawings, eye, mirror, guides; Ctrl-snap and scrub like the viewer
- **What:** version compare shows drawings while watching (the eye, `Shift+H`), with the lightbox's mirror /
  flip on the selected layer and the same guides button. Each file's drawings sit on that layer, cut by the
  swipe the same way as its video. Ctrl while scrubbing snaps the playhead to a drawing / note frame and the
  drawings follow at once (no mouseup). Until a clip's scrub copy can show, its full file is still seeked, so
  a green RAM bar no longer leaves the other clips frozen.
- **Where:** `compare.js` (`snapPlayhead`, `paintDraws` / `.cmp-draws` inside `.cmp-ly`, `toggleMir`,
  `geom().turn`, `layerHost`, scrub until the copy is ready, stuck-scrub / stray-input recovery); `index.html`
  (compare annotator `videoTime` / `layerHost` / `showWhileWatching`, guides rebound); `annotate.js`
  `vidNow` / `followPlayhead` / `layerHost`; `viewers/video.js` `followPlayhead` on scrubT. `MANUAL.md`,
  `docs/ARCHITECTURE.md`.
- **Notes:** the selected layer's drawings are the annotator's `.an-layer` on that `.cmp-ly`; the others are
  review-core SVG in `.cmp-draws`. Both sit inside the layer so Swipe's `clip-path` cuts them. Drawings follow
  `host.videoTime` (compare `C.T`, lightbox `scrubT`) while the element is still seeking. A leftover `C.scrub`
  from a lost pointer, or a focused field under the overlay, no longer swallows the bar and the keys.
  Per-file `sight.viewTurn` is the lightbox's. Until the short-GOP copy is ready, each clip's full file is
  seeked one-in-flight — the same rule as a single video; a green cache bar is still not a fast long-GOP seek.
- **Review:** pending.

## 0.143.1 — 2026-11-27 — R0b-2: the video bar, scrub audio and RAM cache in the video module
- **What:** pure refactor, no behaviour change meant. index.html's video bar (sound, loop, position field, fps),
  scrub audio and RAM cache calls moved into `app/static/viewers/video-bar.js` (createVideoBar), `scrub-audio.js`
  (createScrubAudio), `video-cache.js` (createVideoCache, paintCacheBars); `light` became `lt()` = host.ctl().
  Server calls go through the store's new `video` namespace (sight-store.js: focus / release / cache / scrubUrl /
  scrubAudio); `convertForPlayback` passes `kind`. index.html destructures the functions under their old names.
- **Where:** `app/static/viewers/video-bar.js`, `scrub-audio.js`, `video-cache.js`, `video.js`; `sight-store.js`;
  `index.html`. `docs/ARCHITECTURE.md`, `docs/PLAN-coreline.md`.
- **Notes:** `test_r0_lightbox` + `test_r0_views` pass (Windows, SIGHT_REQUIRE_E2E=1, ffmpeg from D:\AI_dev\.testbin).
  Review was started and did not finish. Left in index.html on purpose: the settings page's `/api/video/focus` posts
  (mb / ahead), the sequence's own `convertForPlayback`; compare.js untouched (R0b-3).
- **Review:** pending.

## 0.143.0 — 2026-11-26 — R0d: the narrow layout (notes under the player)
- **What:** below 600 px of the annotator host's own width (a phone, a narrow lightbox / compare, a narrow
  embedding container) the notes panel sits under the player across the width, 45 % of the height; its top edge is a
  grabber (mouse or finger) that sets the height, double-click / double-tap resets it. The drawing bar spans the
  width there. Wide is unchanged.
- **Where:** `annotate.js` `applyNarrow` / `NARROW` / `PH` / `panelH`, `bindPanelEdge` (axis by mode), `mount` (a
  ResizeObserver on the host), the CSS (narrow rules at the end; the wide rules guarded by `:where(:not(.an-narrow))`).
  `tests/r0d_narrow_e2e.cjs` + `tests/test_r0d_narrow.py`; `tests/r0a_host.html` takes `?frame=` / `?narrowAt=`.
  ARCHITECTURE "Annotator store" → "Narrow layout (R0d)". MANUAL (the review panel paragraph).
- **Notes:**
  - It is the host's width, not the window's (ResizeObserver, border box: the panel's padding must not feed back).
    `host.narrowAt` sets the breakpoint (0 = never). A board host is never narrow (canvas.js `stripWidth` assumes a
    right-hand panel).
  - New setting `sight.annotate.panelh` (a share of the host's height, capped by the window; 0 = default 45 %,
    20–75 %). `sight.annotate.panelw` is untouched.
  - Any narrow host with the panel on gets `padding-bottom: var(--an-ph)` (an embedding host lays its player out
    above it); the lightbox's 3D controls on its bottom edge are lifted by `translate`.
  - Sight's lightbox in the split view (library alongside) can go under 600 px on a desktop: then it is narrow too.
  - At a phone's size the library's inspector covers the grid, so the test opens the tile wide and then shrinks the
    window (phone emulation cannot open a tile by taps, see r0_lightbox_e2e.cjs).
- **Review:** a fresh agent found the wide cascade unchanged. Its findings, all fixed:
  - unmount took `.an-narrow` off while the lightbox / compare view faded out, so the panel jumped to the right;
  - the ResizeObserver watched the content box, which the panel's own padding changes ("ResizeObserver loop" errors);
  - minor: an observer on a board host, an old observer not disconnected on a second mount, vertical wobble
    blocking the wide double-tap reset, and the touch grabber reaching into the video bar.
  The same reviewer confirmed the fixes. It found one new problem: the touch grabber reached over the header's buttons. Fixed: it ends where they begin (a test checks it). It then confirmed that fix too.
  It also noted that a host whose height follows its content settles over a few frames, so ARCHITECTURE asks
  embedding hosts for a definite height.
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1): every R0 test passes (incl. `test_r0_lightbox` and `test_r0_3d` with
  psd-tools / usd-core) except R0Export's PDF check (known); `test_r0a_store` and `test_r0d_narrow` pass. Older
  annotation / review tests: only the known failures (`test_annot_tools.test_tools`,
  `test_review_page.test_cut_copy_paste`, `test_review_all.test_pdf_all`).
- **For the owner (Windows):** try the lightbox with the library alongside, dragged narrow, and a phone browser on
  the HTML review / Coreline later.

## 0.142.2 — 2026-11-27 — R0b-1: the viewer interface and the image / video viewer modules
- **What:** pure refactor, no behaviour change. The lightbox's 2D player (`attachViewer`, ~460 lines of index.html)
  moved into `app/static/viewers/`: `viewer.js` (the interface, PLAN-coreline decision 8), `view2d.js` (the shared core),
  `image.js`, `video.js` (seek pump, scrub copy, transport). index.html's `attachViewer` is now the frame: it picks the
  module and passes `viewerHost` (hooks into its globals). annotate.js got `bind(viewer)` → `bind2d`.
- **Notes:** `light` is read at call time through `host.ctl()`. Listener order is kept on purpose (claims → early
  seek listeners → load / ready → ResizeObserver → `wire()` → input → `annot.bind`). `opts.docSize` (a fixed native doc
  box) is new and never passed by Sight. The video bar / scrub audio / RAM cache (R0b-2) and sequences / compare
  driving viewers (R0b-3) are still in index.html (PLAN-coreline R0b).
- **Review:** a fresh agent compared old and new line by line and found no bugs.
- **Suite** (Windows, SIGHT_REQUIRE_E2E=1, 182 tests, 5 skipped): every R0 test passes; 11 known older failures
  (the list in 0.141.4, one `test_pwa` case passed this time).
- **Bench** (`tools/bench_lightbox.py`, this machine, 3 runs each, 23f6124 before / this block after, medians):
  open image 19 / 19 / 19 ms before, 19 / 18 / 19 after; open video 51 / 51 / 50 both; frame step 32 / 32 / 33 before,
  32 / 32 / 32 after. No change. (A first single before-run gave open image 13 ms; the base re-run shows that was noise.)
- **Merge:** R0a blocks 1–5 (host.store, `--an-*` tokens) merged in first; annotate.js merged cleanly, `bind(viewer)` unchanged. The R0
  suite and `test_r0a_store` pass on the merged code (one run had a transient `page: Worker terminate`; the re-run passed).

## 0.142.1 — 2026-11-26 — R0a block 5: the annotator's CSS reads host tokens through `--an-*`
- **What:** a refactor; Sight looks the same. Every theme / layout token the annotator's stylesheet takes from the
  host goes through an `--an-<name>` property that falls back to Sight's name, so another host maps its own theme.
  This is the last R0a block: R0a is done.
- **Where:** `annotate.js` (the styles section, written by a script: 121 uses wrapped, nested fallbacks too; the
  `--an-pwk` inline style). `tests/r0a_store_e2e.cjs` "tokens". `docs/ARCHITECTURE.md` "Annotator store".
- **Notes:**
  - Tokens: border, border-strong, fg, accent, subtle, surface, surface-2, surface-3, muted, ok, font, canvas-bg, bg,
    ui-k, bar-h. Sight must never define an `--an-<token>` of these names. JS reads of `--bg` / `--bar-h` also try
    `--an-bg` / `--an-bar-h` first.
  - Left for later stages: UI strings through labels (R0e); dynamic `import()` was not needed for the optional
    modules (the host hands them in through the store, block 1).
- **Review:** a fresh agent undid the wrapping by script and got HEAD back byte for byte (no broken parenthesis,
  `calc()`, prefix mix-up or lost fallback); no `--an-<token>` is defined anywhere in Sight. It found two tokens
  read in JS with the raw name (`--bg` for a canvas snapshot's fill, `--bar-h` for the offer toast). Fixed: they
  read `--an-*` first. The same reviewer confirmed the fix and found nothing new.
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1, every test module incl. `test_r0_3d`, 187 tests): every R0 test passes except
  R0Export's PDF check (as on origin/master here, see 0.141.5); `test_r0a_store` passes (57 checks). Otherwise the
  known failures only: `test_pwa` ×4, `test_review_all.test_pdf_all`, `test_annot_tools.test_tools`,
  `test_review_page.test_cut_copy_paste`, `test_sources.test_file_uri_to_path`. 2 skips by design.
- **For the owner (Windows):** R0a touched every server call of the annotator. Worth a quick try in daily use: notes,
  replies, the review state, screenshots, exports / import, the SG ▾ link, dictation, and a save while offline.

## 0.142.0 — 2026-11-26 — R0a block 4: apply rows by id (live updates without a reload)
- **What:** the annotator's API has `applyRows(rows)`: rows changed elsewhere are applied by id to the open file, and
  undo / redo survive (a step that touches a changed row is dropped, never written back). For Coreline's live updates
  (R2). Sight does not call it, so Sight behaves the same.
- **Where:** `annotate.js` `applyRows` / `applyNow` / `applyLater` / `applyBusy`, `S.seenAt` (newest `updated_at`
  seen per row, from load and applied rows), `S.statusBusy` (counted around `setStatus`'s write; nothing else
  changed there). `tests/r0a_store_e2e.cjs` "apply". `docs/ARCHITECTURE.md` "Annotator store" (the rules).
- **Notes:**
  - Rows that cannot be applied safely now wait and apply later (a gesture, an open editor, loading, a state write).
    Applying them at once broke an open editor: a picture text / pin editor wrote its start copy back over the change
    (or revived a deleted row), the eraser's undo step held the old copy, and the panel's re-render dropped a note /
    reply being typed.
  - A tombstone still removes a row that has a patch queued here, and drops the patch (the server skips patches of
    deleted rows, so nothing would bring the delete back). A queued delete or create / revive is left to the store.
  - Not done: the store's own echo of a write it changed in a merge drops that undo step (conservative; the copy on
    screen is the server's).
- **Review:** a fresh agent found no Sight change. It found ten problems in the first cut: the open editors and the
  eraser above; a late older row overwriting a newer one (now `S.seenAt` / the landed write's send time); a
  tombstone ignored while a patch was queued; rows dropped while loading (now they wait); rows with no target taken
  by every file (now ignored); a deleted status row ignored and a status without history keeping the old history;
  a status row racing this window's own state write (now it waits); a gesture cancelled by an unchanged echo (no
  abort any more: rows wait); an unsupported new version leaving the stale copy (now removed). All fixed, with tests
  of the tombstone + queued patch, an older copy, no target, a note editor open while rows arrive, the cleared state.

  The same reviewer confirmed every fix. It then found one more: a state row read before this window's own state write
  could arrive after it and turn the state back. Fixed (`S.statusAt`: the held state's stamp, from load, an applied
  row and `setStatus`; an older row is ignored; a failed write restores the old stamp), with a test; the same reviewer
  confirmed it. Left as noted: local edits are not kept in `S.seenAt` past the 30 s of `OB.recent`; `S.applyQ` is not
  bounded while busy.
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1): `test_r0_lightbox`, `_annotate`, `_review`, `_views` pass except R0Export's
  PDF check (as on origin/master here, see 0.141.5); `test_r0a_store` passes (55 checks).

## 0.141.7 — 2026-11-26 — R0a block 3: stamps in every row write; undo stamped now for a merging store
- **What:** every row write the annotator queues carries its stamps; Sight's server ignores them, so Sight behaves
  the same. For a store that merges on the server (`store.mergesOnServer`, Coreline) an undo / redo of a note is
  written stamped now, so the merge keeps it. Sight keeps today's undo (old stamps restored).
- **Where:** `annotate.js`:
  - `S.createdAt` (id → created_at: from the loaded rows, else the first write here; kept through `obOverlay` for a
    create still queued); `rowBody` sends it;
  - `obPut` sets the copy's `updated_at` = the entry's `at`; `obFields` sends it; a delete request carries `at`;
  - `undoStamp` (from `applyStates`, only with `mergesOnServer`).

  Tests: `tests/r0a_store_e2e.cjs` "stamps", "undo" and the queued-create case (fake host, both store kinds).
  `docs/ARCHITECTURE.md` "Annotator store": stamps, `mergesOnServer`.
- **Notes:**
  - Sight's `Library.add_annotation` / `update_annotation` / `batch_update_annotations` read only
    `_ANNOTATION_FIELDS`, which has no stamps. The golden geometry test already leaves stamps out. Each outbox entry
    and keepalive request grows by about 50 bytes.
  - Old outbox entries (no stamps) are still sent as they are. A merging store would take `now` for them; Coreline
    has no old entries (its own queue prefix).
  - `undoStamp` stamps each part by the rule `mergeRows` judges it by. Stamping only `edited_at` (the first cut) made
    an undone Resolve or reply come back after the merge and let an old text overwrite a newer one. State entries
    of the thread (`statusEvent`) are never tombstoned: one an undo drops is kept (so the history still shows it).
  - `loadRows` must give ms numbers: a store that returns ISO dates would lose `created_at` (contract in
    ARCHITECTURE).
- **Review:** a fresh agent found no Sight regression. It found:
  - (real, merging stores only) undo stamped only `edited_at`, so undoing a state change or a reply did nothing after
    the merge and could overwrite a concurrent text edit. Fixed (`undoStamp`, with tests of Resolve, a reply, redo);
  - (low) `created_at` given as a non-number is dropped. Documented (ms numbers);
  - (low) `obOverlay` assumes the server's `updated_at`. Documented;
  - test gaps: the overlay's `created_at`, redo. Added.

  The same reviewer confirmed every fix and found nothing new that is wrong. Its leftovers, all for merging stores
  only: the content compare used `JSON.stringify` (key order counted) — now `RC.same`; not done: after an undone
  Resolve the thread still shows "Resolved" while the note is open (Sight's undo drops the entry; a "Reopened" entry
  could be added), and a reply brought back by undo / redo shows "· edited".
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1): `test_r0_lightbox`, `_annotate`, `_review`, `_views` pass except R0Export's
  PDF check (as on origin/master here, see 0.141.5); `test_r0a_store` passes (39 checks).

## 0.141.6 — 2026-11-26 — R0a block 2: the write queue is keyed by the store
- **What:** the annotator's durable write queue keeps its localStorage keys under the store's own prefix, so a
  page of another host (Coreline: one prefix per host and user) never replays Sight's queue or another user's.
  Sight keeps its keys: `sight-annot-outbox:v2:<window>`, plus the old v1 key. Behaviour of Sight is unchanged.
- **Where:**
  - `annotate.js`: `obStart(store)` from the first `createAnnotator` (the window key, adopting closed windows'
    queues, the 1.5 s drain, `RC.setImageSource`); `OB.prefix` / `OB.legacy` / `OB.key` from `store.queue`.
  - `sight-store.js`: `queue: {prefix: "sight-annot-outbox:v2:", legacy: ["sight-annot-outbox:v1"]}`.
  - New `tests/r0a_host.html` (a host page that is not Sight, with a fake store that records every call),
    `tests/r0a_store_e2e.cjs`, `tests/test_r0a_store.py`. Later R0a blocks add their checks there.
  - `docs/ARCHITECTURE.md` "Annotator store": `queue`.
- **Notes:**
  - The page listeners (pagehide beacon, visibilitychange, pageshow, the 5 s / 60 s timers) stay registered at
    import, guarded until a store started the queue. Do not move them into `obStart`: index.html's own pagehide
    (settings, keepalive) would then run first and could take the page's keepalive budget before the beacon.
  - A prefix must end with ":"; a key is adopted only when what follows the prefix holds no ":" (a window id), so
    a longer prefix of another user (`…:u1:x:`) is never taken. Hosts encode the parts they put in a prefix.
  - One store object per page: a second `createAnnotator` with another store throws (index.html passes one
    `annotStore`). No `store.queue` = `annot-outbox:<store.kind>:`.
  - Adopting other windows' keys now happens at the first `createAnnotator` (after index.html's settings fetch),
    not at import; nothing is sent earlier than before.
- **Review:** a fresh agent found no regression for Sight. It found:
  - (medium) a prefix that begins another user's prefix would adopt that user's queue. Fixed (the ":" rule above,
    with a test);
  - (low) a second store with the same prefix was silently accepted. Fixed (identity check, with a test).

  The same reviewer confirmed both fixes and found nothing new. It noted that window ids must never hold ":"
  (random hex + `Date.now` hex today): the ":" rule depends on it.
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1): `test_r0_lightbox`, `_annotate`, `_review`, `_views`, `test_r0a_store` pass, except
  R0Export's PDF check (fails the same way on origin/master here, see 0.141.5). `test_r0_review` re-run after the fixes.

## 0.141.5 — 2026-11-26 — R0a block 1: the annotator talks to the server only through `host.store`
- **What:** a refactor; Sight behaves the same. annotate.js has no `/api/…` URL, no `fetch()` of Sight's API, no
  `localStorage` read of a setting and no `/static/` import left. It is the first block of R0a (docs/PLAN-coreline.md).
- **Where:**
  - new `app/static/sight-store.js` (`createSightStore({api})`): every call the annotator made, with the same URLs,
    methods, headers and bodies: rows, review state, versions, fps (parsed from `/info` there), media URL,
    playback conversion, shots, stored note previews, exports, import, the tracker link ▾, dictation.
  - `annotate.js`:
    - `host.store` is required;
    - the queue sends through `OB.store.writeRow(req, extra)` (`obReq` now builds `{op, id, body}`);
    - settings are read with `host.getSetting` (falls back to localStorage), the author comes from `host.author()`;
    - imports are relative (`./keys.js`); also in `key-help.js` and `dictation.js`;
    - trackers-core / shotgrid-core / dictation / video-playable are no longer imported here;
    - optional store members, when missing, hide their control (exports, import, the mic, link ▾, versions).
  - `index.html`: one `annotStore` and one `annotBase` (store, getSetting, putSetting, author) for all three
    annotators; their `api` is gone.
  - `docs/ARCHITECTURE.md`: "Annotator store" (the members and the queue's store contract).
- **Notes:**
  - One store per page: the write queue takes the first one and sets `RC.setImageSource(store.shotSrc)` (it was set at
    module load). Adopted outbox writes still go out 1.5 s after the start (`obKick(1500)` on the first store).
  - `getSetting` must stay a function declaration: S's initializer reads settings before the line it sits on.
  - The pagehide beacon still calls `fetch(…, {keepalive: true})` synchronously inside the handler.
  - The queue's error message is now `<op> <id>: <status>`; obDrain only tests its shape (an HTTP answer vs none).
  - Not done here: the queue keyed per store, stamps in puts, "apply rows by id", CSS tokens (next R0a blocks).
- **Review:** a fresh agent compared every replaced call with the old code. It found:
  - (high) `getSetting` was a `const` declared after S's initializer, so every startup setting read hit the TDZ, was
    swallowed by `readJSON`'s catch and returned the default (styles, stamp, panel state…), and the next style change
    would have written the defaults back. The R0 settings test caught it too. Fixed (function declaration);
  - (low) adopted writes went out at 0 ms instead of 1.5 s. Fixed.

  The same reviewer confirmed both fixes and found nothing new.
- **Suite** (Linux, SIGHT_REQUIRE_E2E=1, every test module): every R0 test passes except R0Export's PDF check, which
  fails the same way on a clean origin/master here (the PDF build; `test_review_all.test_pdf_all` is the known twin).
  Otherwise the known failures only: `test_pwa` ×4, `test_annot_tools.test_tools`, `test_review_page.test_cut_copy_paste`,
  `test_sources.test_file_uri_to_path`. 2 skips by design (macOS / Windows launchers).

## 0.141.4 — 2026-11-26 — R0-0 block 5: regression tests of the board, compare, sequence, exports, trackers and the look
- **What:** the last block of the R0-0 safety net (docs/PLAN-coreline.md). No app code changed (only the version).
  It is also the first R0 run on Windows: blocks 1–4 pass there too, after the two environmental fixes below.
- **Where:** `tests/test_r0_views.py` runs four page scripts. Each script's header lists its checks:
  - `r0_board_e2e.cjs`: the board's annotator (Shift+A, the button, Esc). A stroke and a note are board rows in world
    units, drawn on a moved and zoomed camera, and the camera moves them. The item keys are held back while drawing;
    with it off, plain A frames. Undo / redo, the notes button, the library split (Tab, ◧). Touch: a tap, a two-finger
    pan + pinch, a finger stroke.
  - `r0_compare_e2e.cjs`: compare from the selection (the button, K). Layouts 1–4, Swipe, Difference, ↑ / ↓, H, the
    chips. A stroke and a note made in compare go to the selected file; the note keeps `data.compare`, and K in the
    lightbox brings that session back. A card dropped from the split onto the lightbox joins the set (⧉ counts 2).
    The sequence: bar, title, ← / →, ⏮ / ⏭, Shift+L, a click on the track. Touch: long press, the touch bar's Compare
    and Play in sequence, the buttons.
  - `r0_export_e2e.cjs`: from Export ▾, PDF, web page (opened in a browser), `.srev` (format, asset id and name,
    author, rows, points in picture px) and Copy as text. An edited `.srev` imported back (a reply, a new note), then
    again (nothing doubled). The ShotGrid link ▾ against `sg_fake_server.cjs`: the pick view, project, search, link,
    Sync now ("1 sent", `data.sg`), Unlink. Touch.
  - `r0_ui_e2e.cjs`: Interface Scale 0.75 / 1 / 1.75 (`--ui-k`), the bars' sizes and their placement on screen. The
    Light theme, kept across a reload, then Graphite. A text snapshot, `tests/r0_ui_snapshot.json`, of the top bars,
    the lightbox / video / sequence / compare bars, the annotator's bar, the review panel and every mode's `?` list.
    Touch at 1.75×.
- **Notes:**
  - **Windows (environmental, tests only):**
    - Playwright's own Chromium on Windows has no H.264, so every MP4 stayed black and blocks 1–4 failed at
      `waitMedia`. `r0_lib.cjs` now launches Edge on win32 (`channel: "msedge"`, the browser Sight.py opens there);
      `SIGHT_PW_CHANNEL` overrides it (`""` = Playwright's Chromium).
    - `run_page` decoded node's output with the ANSI code page and crashed on some bytes; it now reads UTF-8.
    - With both fixes, blocks 1–4 pass on Windows unchanged: no font or file-order differences showed.
  - Tools on this machine: ffmpeg is `imageio_ffmpeg`'s binary (already in `~/.sight/runtime`), put on PATH as
    `D:\AI_dev\.testbin\ffmpeg.exe`. The `playwright` npm package (1.56.1, matching the cached browsers) lives in
    `D:\AI_dev\node_modules`, outside the repo; node finds it by walking up from `tests/`.
  - R0Export patches `app.review.export_dir` to a temp folder and `app.server.reveal_paths` to a no-op, so nothing
    lands in the real Downloads and no Explorer window opens. Class cleanups undo the patches and stop the fake ShotGrid
    even if set-up fails.
  - Pinned as they are, not bugs:
    - a board opens with the library beside it (`canvasSplit` on);
    - Stack with Swipe on (the default) is written `"swipe"` in a note's `compare`;
    - the review panel is not zoomed by the Interface Scale (320 px at every scale);
    - at 1.75× the annotator toolbar and the compare bar wrap onto more lines (only "at least scaled" is checked).
  - The snapshot leaves out file names, times, the RAM figure and the dictation chip (it shows the browser's
    language). Rewrite it with `SIGHT_R0_UPDATE_SNAPSHOT=1` only on purpose. R0e must leave it unchanged.
  - The tracker link ▾ on Coreline is still covered by `cl_view_e2e`, and the SG ▾ show / hide by `trackers_e2e`. The
    ZIP export is covered by `test_review_all`.
  - Board touch: a tap on the annotate button right after a finger stroke brings no click. This is PLAN.md "Found by
    the R0-0 regression tests" item 6, already known; the script waits 0.6 s.
- **Review:** a fresh agent reviewed the block and ran four app-code mutations:
  - compare's `noteExtra` returning null: caught;
  - board rows in viewport px: caught only by the camera check;
  - the `.srev` author dropped: not caught;
  - plain A toggling the board annotator: not caught.

  It found five problems, all fixed:
  - the px checks were circular: page px came from the annotation layer's own transform. Now they come from the card
    box, the compare `<img>` and the lightbox media box, and the board strokes are drawn on a moved and zoomed camera;
  - the `.srev` author and asset id were not checked;
  - "plain A frames" was not checked;
  - the second import waited a fixed 1.5 s; it now waits for the `/api/review/import` response;
  - R0Export could leak its patches and the fake ShotGrid if set-up failed.

  The same reviewer re-ran the mutations and confirmed every fix. Each mutation is now caught by a named check: the viewport-px
  board rows by the four world-units checks too.
- **Suite** (Windows, SIGHT_REQUIRE_E2E=1, 182 tests, 5 skipped by design): every R0 test passes (blocks 1–5).
  12 older tests fail. None is from this block, which changes no app code:
  - the R0Export flake found by this run is fixed: the picture re-fits a moment after the panel shows, so the script
    now waits 0.6 s of stillness before aiming;
  - known before: `test_pwa` ×4, `test_annot_tools.test_tools`, `test_review_page.test_cut_copy_paste`;
  - Windows-only, in older tests, environmental:
    - `test_coreline.ConfigTest.test_store` expects POSIX mode 0o600 (NTFS gives 0o666);
    - `test_review_page.test_two_clips`, `test_pwa.test_bundle` and `test_trackers.test_js_settings_form` read node's
      output with the ANSI code page, so "—" / "·" arrive garbled (the same fix as `run_page`'s would do);
    - `test_pwa.test_touch` and `test_export_extent.test_page` were not looked into.

    These tests launch Playwright's own Chromium (no H.264 on Windows). `test_review_all.test_pdf_all` and
    `test_sources` pass here.
