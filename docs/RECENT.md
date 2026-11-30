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
