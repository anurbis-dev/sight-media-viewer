# Archived changes — 2026-12

Older entries moved out of RECENT.md; newest first. Append-only history.

## 0.192.2 — 2026-12-14 — Tracker sync cover uses the Sight loading mark
- **What:** the cover over the notes panel during a tracker sync showed a generic ring spinner; it is now the app mark `.ld ld-col`.
- **Where:** `annotate.js` (`.an-syncov` markup; `.an-spin` CSS removed), `tests/sg_stale_e2e.cjs` checks `.ld`.
- **Notes:** `.ld` is defined by the host page (index.html, mobile/index.html), not annotate.js; the exported review page has no
  tracker sync, so it needs none. LESSONS: no generic spinners anywhere.

## 0.192.1 — 2026-12-14 — Outside links open in the default browser
- **What:** tracker page links (SG ▾ Linked to, authors) and other outside links open in the system default browser, as a
  tab of the running one — not as a bare Edge popup of Sight's --app profile.
- **Where:** server.py `POST /api/open-url` (`_sg_guard`, http(s) only, `webbrowser.open`); index.html `openOutside`
  (capture click / auxclick on any other-origin http(s) `<a>`).
- **Notes:** only in the app window (local host + `?app`); a Sight tab in the user's own browser and phone / LAN pages keep
  plain links. Failed call → `window.open`. `SIGHT_SIGNIN_OPEN=0` (tests) opens nothing. Verified on Windows only: on
  macOS LaunchServices may hand the URL to Sight's own Chrome instance. Right-click → Open in new tab is not covered.

## 0.192.0 — 2026-12-14 — Reviews → Open notes takes tracker notes of linked files
- **What:** a downloaded tracker version (or any linked file) whose record has open notes on a connected tracker is in
  Reviews → Open notes (count, filter, card badge) before it is opened — notes reach the DB only on the lightbox's sync.
- **Where:** library.py `tracker_links.open_remote`, `_open_sql`, `set_tracker_open`, `_with_remote_open`, `live_trackers`
  (server: `trk.connected()`); server.py `PUT /api/trackers/<key>/open`; index.html `trkOpenRefresh` / `trkOpenSoon` / `trkOpenStale`.
- **Notes:** owner chose library files only — versions never downloaded stay out. Rule: local open notes OR `open_remote > 0`
  under a connected, not paused key; a relink zeroes it. A failed tracker read sends nothing. Phone app has no such row.

## 0.191.0 — 2026-12-14 — Tracker pages as links; lightbox title uses the bar's width
- **What:** SG ▾ *Linked to* line: Version, its Shot / Asset and project open their ShotGrid pages; note / reply authors
  link to their HumanUser page. Lightbox file name is cut only at the bar's buttons (the empty `#lightHint` spacer took 2/3).
- **Where:** shotgrid-core.js `linkPages` / `userPages` (optional adapter methods, trackers-core.js), `linkOf` keeps
  `entity.name`; annotate.js `extLink` / `authorHtml` / `trkResolveUsers`; mobile trackers.js `pageLink` / `authorPage`,
  app.js `whoLine`; index.html `.light-hint`.
- **Notes:** authors resolve only on notes with `data.sg.site` of a connected site (by name, then login; cached per
  session, misses too; no connected site = not cached). A name not resolved yet is a span swapped
  for the link in place — never a panel repaint (it dropped a reply being typed). Links made before 0.191 show `Shot #id` until relinked. Coreline has no pages: plain text.

## 0.190.0 — 2026-12-14 — ShotGrid sync carries picture texts
- **What:** a note's picture texts (`captions`) were dropped by the ShotGrid sync. Now they go under the Note's text as
  blocks `— Frame 1012 —` / `— View 2 —` / `— Sheet 1 —` / `— Attached picture 1 —`, and a pull splits them back.
- **Where:** shotgrid-core.js `contentOf` / `splitContent` / `viewNumbers` / `capPictures`, used in `sync` pull + push;
  tests/sg_unit.cjs; SHOTGRID.md note row, FORMAT.md, MANUAL.
- **Notes:** a note with no captions sends its text byte for byte (old baselines `s.txt` / `seen.txt` stay valid);
  notes with captions synced before get one content update. Pull reads back only Frame / Picture blocks (same picture on
  every client); View / Sheet / Attached picture numbers differ per client, so those texts stay Sight's. Baseline
  `seen.loc` stops two clients rewriting the Note in turn (SHOTGRID.md note row). Phone shares the core.

## 0.189.3 — 2026-12-14 — Tracker record download: an arc runs round its card
- **What:** while a tracker record (ShotGrid version etc.) is fetched / synced into the cache, a bright arc runs round
  its library card's frame; the card's content dims as before.
- **Where:** index.html CSS `.card.trk-busy` (`@property --trk-a`, `trk-run`); class set by `openTrkItem` / card render.
- **Notes:** the arc is the frame's `::after` (conic gradient masked to the border ring), so the dim goes on the
  children, not the card. Checked in Edge via Playwright; no review (CSS only).

## 0.189.2 — 2026-12-11 — Compare no longer sticks on "loading" after a jump (range responses capped)
- **What:** with 8–9 large clips a jump (playhead to the start, loop wrap) held the clock on "loading" for 10 s+
  although every RAM bar was green; playback also stalled every few seconds. Now it resumes at once.
- **Where:** `server.py serve_video` (`VIDEO_RANGE_CAP` = 2 MiB per range response); `tests/test_video_range.py`.
- **Notes:** cause = Chromium's 6 sockets per host held by paused players' open `bytes=N-` responses (backend.md
  "Video range cap"). compare.js untouched. Repro: 1080p 30 Mbit/s 40 s clips; small clips buffer whole and pass.

## 0.189.1 — 2026-12-11 — ShotGrid Filter ▾ conditions refused (400)
- **What:** every Filter ▾ condition on a ShotGrid view (seen on Created date) failed: "Missing logical operator".
- **Where:** shotgrid-core.js `toConditions` (leaves now `[path, relation, value]`, two values as a list),
  `browseVersions` (base filters passed as arrays); tests filter_unit, pwa_sg_browser, sg_fake (now refuses object leaves).
- **Notes:** the REST hash format reads any object in `conditions` as a group; `{path, relation, values}` is the RPC
  API's. Checked live on the site for every field type and an OR group. Coreline's adapter is unaffected.

## 0.189.0 — 2026-12-11 — Compare: layer chips in a layers panel; timeline lanes scroll
- **What:** the compare's file chips moved from the bottom bar into a panel over the picture (vertical, first = top of
  the stack), opened by a layers button left of the timeline; reorder / solo / offsets / sound / + Add unchanged. The
  timeline gives each clip its own lane row (was: 5th+ piled on one line); past 6 rows the lanes scroll in the track.
- **Where:** compare.js (`paintLayerPanel`, `paintLaneFade`, `paintTimeline`, track pointerdown, chip reorder), labels.js,
  index.html compare host `panScroll`; ARCHITECTURE "Compare". Tests r0_compare / r0_vbar / r5 host open the panel first.
- **Notes:** panel closed by default, `P.lpan` remembers it. No hotkey (D / L are taken in compare).

## 0.188.1 — 2026-12-10 — Canvas unsaved dot = the tracker rows' state dot
- **What:** a board row's unsaved-changes dot is now the shared `.trk-dot` (class `unsaved`, accent colour), placed
  after the icon like a tracker row's state dot, instead of its own absolutely-positioned `.board-dirty`.
- **Where:** index.html `boardDirtyHtml()`, `renderCanvasBoards`, `paintBoardFile`; CSS `.trk-dot.unsaved`.
- **Notes:** the name shifts right while the dot shows, as on tracker rows (owner: reuse that block).

## 0.188.0 — 2026-12-10 — Canvas file keys: Ctrl+S / Ctrl+Shift+S / Ctrl+Shift+L
- **What:** over the open board, Ctrl+S = Canvas › Save ("Saved changes to …" / "No changes to save" when not dirty;
  unbound → Save as…), Ctrl+Shift+S = Save as…, Ctrl+Shift+L = Load…. Also in annotation mode; listed in the ? help.
- **Where:** canvas.js KEYMAP + VIEW_KEYS, option `onFileKey`; index.html `saveBoardFile(bid, as, onlyIfDirty)`;
  server `POST /api/boards/{bid}/save` body `only_if_dirty` → `{unchanged: true}` without writing.
- **Notes:** the dirty check is the server's, after `canvasCtl.flush()` — the client's `file_dirty` can lag the SSE.
  In a field on the board the keys only block the browser's Save page; board keys are off under `askChoice`.

## 0.187.0 — 2026-12-10 — Canvas header +: New Canvas / Load Canvas…
- **What:** the sidebar Canvas header's + opens a micro-menu (#ctx): *New Canvas* or *Load Canvas…* (folder browser →
  a new board, as a drop of that file); palette *Load canvas from file…*. Owner reversed 0.186's "new boards only from
  a drop".
- **Where:** index.html `showNewBoardCtx`, `newBoard`, `loadBoardNew`; server `GET /api/boards/file`.
- **Notes:** Load reuses `dropBoardFile` (bytes fetched, path passed as the drop's uri), so the "already here" question
  and binding come for free. The browser opens in its last folder, else a bound board's folder.

## 0.186.0 — 2026-12-10 — Canvas files: Save / Save as / Load, bound file, unsaved dot, menu on the empty canvas
- **What:** board menu (row, and now right-click / long press on the empty canvas) → *Canvas* › Save / Save as… / Load…
  via the folder browser; the board stays bound to its file, a blue dot marks unsaved changes. A dropped `.scnv` that
  copies an existing board asks: update it or add a copy after it. First submenu in the app (`bindCtxSubs`).
- **Where:** library `import_board_file(into/after/path)`, `mark_board_edited`, `boards_for_file`; server save / load /
  probe-drop / import routes + `board_edited` in every edit route; index.html `fbPickFile`, `askChoice`, `openCtxSub`.
- **Notes:** ARCHITECTURE "Board file" + "Popups". The Canvas header's *Load board from file* is gone on purpose (owner:
  new boards only from a drop). Save marks clean before reading the board, so a mid-write edit stays dirty.

## 0.185.0 — 2026-12-10 — Checked stamp: no second review of another session's uncommitted block (docs only)
- **What:** a block reviewed / tested but left uncommitted carries a `**Checked:**` line in its RECENT entry; a
  later "commit everything" session trusts it instead of re-running the review and tests.
- **Where:** `CLAUDE.md` (Code review → Checked stamp), `docs/RECENT.md` entry format.
- **Notes:** no stamp → ask the user once, don't re-review on your own. The stamp is removed at commit time
  (findings go to the commit message), so RECENT never keeps review findings for committed work.

## 0.185.0 — 2026-12-10 — Board to / from a .scnv file
- **What:** board row menu (right-click / long press) → *Save board to file…* (Downloads, revealed): items, groups,
  camera, every note / drawing with pictures. A `.scnv` dropped anywhere on the window (or *Load board from file…*
  in that menu / the Canvas header's) becomes a NEW board and opens; cards find their files by path, else name + size.
- **Where:** `Library.board_file` / `import_board_file`, `review.parse_board_file` / `embed_shots` / `store_shots`
  (factored out of the .srev code), routes in server.py, index.html `saveBoardFile` / `loadBoardFile`, `showBoardCtx`.
- **Notes:** ARCHITECTURE.md "Board file". Not a merge (unlike .srev): always a copy with fresh ids. Media are not
  embedded on purpose (a board refers to library files). Test: `tests.test_board_file`.

## 0.184.1 — 2026-12-10 — ARCHITECTURE.md split into docs/arch/ parts (docs only)
- **What:** the 217 KB `docs/ARCHITECTURE.md` is now a ~4 KB map; its text moved verbatim (no line lost) into 10
  topic files in `docs/arch/` (layout-frontend, backend, canvas, annotator-host, annotations-notes, review-page-api,
  library-trackers, sequence-compare, phone, phone-viewer).
- **Notes:** code comments still say `ARCHITECTURE.md "Name"` on purpose — the map lists every bold block name per
  part, so a grep of the map resolves them. Add a new block's name to the map. CLAUDE.md / LESSONS pointers updated.

## 0.184.1 — 2026-12-10 — Agent rules revised: cheaper reads, scaled review, MemPalace dropped (docs only)
- **What:** CLAUDE.md rewritten for token economy: RECENT read top 3–5 / grep, ARCHITECTURE never whole (grep
  `^##`, read one section), review by a fresh agent skipped for docs / trivial edits and capped at one or two
  confirmation rounds, findings go to the commit message. RECENT keeps 10 entries, ~6 lines each.
- **Where:** `CLAUDE.md`, new `docs/LESSONS.md`, `docs/RECENT.md` header, `tools/archive_changes.py` (default 10).
- **Notes:** MemPalace is out of the workflow (search in 19% of sessions, writes 3× reads, mostly changelog copies,
  low-similarity hits, a stale FastAPI drawer); its owner preferences, root causes and test setup moved to LESSONS.
  `.mcp.json` and the palace itself were left in place. No version bump (no app change).

## 0.184.1 — 2026-12-09 — Reference image: the shadow follows the alpha with a frame on too
- **What:** a reference image with transparency, a *Frame* (border) and a *Shadow* cast a rectangular shadow
  under the whole picture; now the shadow keeps the picture's alpha shape with or without the frame (Sight, the
  HTML page, the phone app, exports, the tool preview).
- **Where:** `app/static/review-core.js` `primsOf` image branch — the stacked-box shadow for bordered refs is
  gone, the shadow-only image prim (0.83.1) is always used; `tests/tool_preview_e2e.cjs` (bordered sample: a filter,
  no black boxes); MANUAL.
- **Notes:** supersedes 0.83.1's "bordered refs keep the old stacked-box shadow" (owner's call). The frame is
  opaque, so it casts its own shadow: 4 stacked black stroke rings on the border's rect, shifted by the same
  (rotated) offset as the alpha shadow, opacity per ring `1-(1-a)^(1/4)` so the core reaches the shadow alpha.
  Review (fresh agent): the first version dropped the frame's shadow, so a thick frame (e.g. 30 px on 400×300)
  hid the whole shadow — fixed with the ring; the same reviewer confirmed it (rotation, flipped sizes, SVG /
  canvas, draw order), nothing new. A slightly darker overlap just past the picture's corner is cosmetic.

## 0.184.0 — 2026-12-09 — Tool preview: a sample drawn with the tool's settings while they change
- **What:** a change to the current tool's settings (a number dragged / typed / scrolled, a colour, a toggle, a
  choice, Reset, a right-click default, a tool's own reset) shows a 168×84 card under the props bar with a sample
  made with those settings: a hand-drawn wave for brush / pencil / highlighter / stroke arrows (pressure and
  Smoothing visible), a closed loop for the lasso (its pattern), a line / arrow, the shape, "Text", a pin, a stand-in
  picture for references (border, shadow, opacity), a stroke under the eraser's circle (Object: faded, Partial: cut),
  and the stand-in picture with a corrected area for colour correction. Screen scale like the settings; a sample too
  big for the card is shrunk and its scale shown in the corner. Goes 1.5 s after the last change, kept while a value
  is dragged or a mouse rests on the props bar; another tool or a selection closes it. Never for a selection.
  Settings → Drawing → *Tool preview* turns it off (`sight.annotate.preview`, default on, synced like other settings).
- **Where:** `app/static/annotate.js` — module level `PV_W/PV_H`, `PV_PIC` (the stand-in SVG picture), `pvHand`
  (sample stroke: jitter + the same EMA smoothing as onMove, a pen's pressure curve), `pvSample` (per tool),
  `pvMarkup` (viewBox = the card grown to the sample's bounds, `RC.primsOf` → `RC.primSvg`, `RC.gradeSvgMarkup` for
  grade); in the annotator `pokePreview` / `paintPreview` / `pvLater` / `hidePreview` (after `renderProps`), called from
  `setProp` (tool branch), `resetGrade` (tool), `resetTool` (the tool in hand); `renderProps` repaints an open card or
  closes it; `.an-pv` in `buildBar` (+ hover listeners on `.an-props`) and CSS; `labels.js` `preview.text`,
  `preview.scale`; `pvEnabled` reads `sight.annotate.preview` on every `pokePreview` (off: hides, no paint), so the
  switch needs no reload; `app/static/index.html` Settings → Drawing checkbox `#toolPreview` (`annotPreviewOn`,
  written with `putSetting`). A host without Sight's Settings (Coreline) can write the same key through its own
  `putSetting`. `app/static/review-core.js` `primSvg`: an image prim's optional `src` (a URL given directly) wins
  over `imageUrl(shot)` — only the preview sets it. MANUAL. Tests `tests/test_tool_preview.py` +
  `tests/tool_preview_e2e.cjs` (every tool, shadow / border / grade markup, hide timing, hover, drag, scale label,
  selection, touch).
- **Notes:** the sample is built from the tool's style in screen px with k = 1 (no doc conversion). The card has
  `pointer-events: none`, sits in `.an-top`'s column under the props bar, so nothing in the bar moves. Smoothing
  (create-only) shows because the sample goes through the same filter as a drawn stroke. Lasso "Random" shows its
  first pattern. Pressure shows only when the last drawing was made with a pen (`S.lastPtr`), as a mouse stroke has
  none; the grade sample hides its outline while the outlines toggle is off. Painted once per frame (rAF):
  `pokePreview(false)` from `renderProps` repaints without keeping the card longer. Not done: no preview while
  editing a selection (the drawing is the preview) or for the select tool.
  Review (fresh agent): (1) the hover flag could stick when the bar went away under a still mouse (lightbox closed by
  a key) — the timer now also needs a live `.an-props:hover`; (2) pen pressure shown to mouse users; (3) the grade
  outline ignored the toggle; (4, 5) a repaint per pointermove and double paints — one rAF paint; (6) the fixed card
  overflowed very narrow hosts — `max-width: 100%` with a 2:1 aspect. All fixed; the same reviewer confirmed each fix
  (and asked for `box-sizing`, added). The e2e cannot force the stuck-hover case: after a key close and reopen the
  new bar lies under the still mouse, so `:hover` is legitimately true there — the check records `hoverNow`.
  The Tool preview setting was reviewed by the same agent: no bugs (settings.json sync, re-render, an open card).

## 0.183.1 — 2026-12-09 — 3D settings: a light's controls hide while it is off
- **What:** in the lightbox 3D gear panel, Light 1–3 show only the name and the on box while off; ticking the box
  brings back the colour and the Intensity / Azimuth / Elevation / Size sliders (unticking hides them again).
- **Where:** `app/static/index.html` — `v3dLightRows` (colour input and a wrapper `<div>` around the sliders carry
  `data-v3d-light-of="lNon"` and start `hidden` when off), `renderV3DPanel` (the `[data-v3d-check]` change handler
  toggles `hidden` on its `data-v3d-light-of` elements); MANUAL.
- **Notes:** the values stay in `state.v3d` while hidden; sliders are % based, so binding them while hidden is fine.
  Ambient / Rotate all / Raise all and the Environment rows are unchanged (not per light). Review (fresh agent): no bugs; it noted, not new,
  that `resetAllSettings()` does not re-render an open 3D panel (unreachable together in practice) — left as is.
  Not driven in a browser: the panel's functions are module-private and need an open 3D model.

## 0.183.0 — 2026-12-09 — Filter ▾ stays open while you pick; an on / off box on every condition and group
- **What:** (1) the Filter menu closed after every field / operator / value picked. Now it stays open until a click /
  tap outside, Esc or the funnel. (2) Every condition row and every group (not the root) has a box at its start:
  unticked, the row stays (dimmed) but filters nothing and is not counted on the funnel; tick it again to use it —
  a set of conditions is kept and the needed ones switched on.
- **Where:** `app/static/filter-core.js` (`off: true` on a cond / non-root group: `sanitize` keeps it, only as `true`;
  `clean` drops it, so `count`, `toLibWire` and both adapters' `toConditions` ignore it; `mountBuilder` `onBox`,
  the `.flt-on` change handler); `app/static/index.html` (the top-pop pointerdown handler skips `#selPop` /
  `#colorPop`; Filter's `registerAutoClose` removed; `#filterPop .flt-onl` CSS, 38 px on touch); `mobile/index.html`
  (the phone's filter sheet uses the same builder: `.flt-onl` CSS); MANUAL; ARCHITECTURE; tests
  `tests/filter_unit.cjs` (off cases), new `tests/test_filter_pop.py` + `tests/filter_pop_e2e.cjs` (desktop + touch).
- **Notes:** root cause of (1): every `<select>` opens the in-page `#selPop` list, so picking an option was a
  pointerdown *outside* `#filterPop` and the top-pop capture handler closed the menu (and `closeSelectPop` blurs the
  select, so the old focus-guarded close-on-leave fired too). Playwright's `selectOption` bypasses `#selPop` — the
  e2e test picks through it (it fails without the fix). The `off` flag lives in the raw tree everywhere it is stored
  (`sight.filter.lib`, smart collection `rule`, `trkSrc.where`, phone `sgwhere`); the server only ever sees the
  wire form. Known, unchanged from 0.182: a menu left open while the top bar is hidden by a view switch comes back with
  the bar. Not done: the phone's "conditions cannot be applied" sheet (trackers.js, fields failed to load) still counts
  off rows — there `count` would be 0 and hide the only way to clear them. Review (fresh agent): no bugs; it noted
  the missing anchor-gone close (a re-added anchor-only `registerAutoClose` turned out dead code: the loop skips an
  entry whose menu is not laid out — removed again) and the phone sheet above; the same reviewer confirmed both.
  Unrelated failures seen in `test_pwa` / `test_coreline` on Windows (console encoding of non-ASCII, file mode
  0o666, a 3D count) — not filter code.

## 0.182.1 — 2026-12-09 — The picture text field follows the frame / chip while it has the focus
- **What:** after typing in the picture text field (*Text for this frame / view*), a 3D view chip, a timeline mark,
  a frame step or a seek used to leave the old picture's text in the field until it lost the focus. Now a move to
  another picture takes the focus off the field and it shows that picture's text at once.
- **Where:** `app/static/annotate.js` `syncDraft`; `compare.js` / `index.html` (`isPlaying` for the Compare annotator); e2e checks in `tests/note_video_texts_e2e.cjs` (seek with the field
  focused) and `tests/note3d_chips_e2e.cjs` (chip with the field focused).
- **Notes:** the key stays while the picture moves by itself: a playing video (`S.b2.media` not paused, not a `_blip`
  scrub audio run; in Compare the shared clock, new `host.isPlaying` → `cmp.isPlaying()`, since a layer's element is
  paused while buffering / past its end), a playing 3D animation (`getAnimState().playing`), a gliding camera. A new
  picture must hold still 250 ms (`capSeen` {k, at, cam}, re-checked by a 260 ms timer since with drawing on only
  renderPending calls syncDraft; for 3D the camera must also stay within `camMatch` of the one the window began
  with). Left as is: a no-loop video reaching its end / a 3D animation stopping blurs the field (text stays put). Blur (not a silent key swap) so the phone keyboard closes too and the blur handler's `renderMarks` refreshes the
  mark titles. Unrelated, seen in the regression: `test_r0_annotate.test_geometry_golden` fails with 0.01 rounding
  differences in `g_pic` (feather / lasso points) — it fails the same on a clean HEAD (0.181.0), so it predates this work.
  Review (fresh agent): the first version blurred mid-typing (1) while a 3D animation played (every pose a new view),
  (2) while the camera still glided after an orbit (damping, drawing off), (3) in Compare while the clock played but the
  layer's element was paused (buffering, far-seek bridge, a clip past its end) — fixed by the guards above; the same
  reviewer confirmed all three (the glide one after a second round: the camera added to the stillness check).

## 0.182.0 — 2026-12-09 — Picture texts typed per frame / view before the note exists; 3D chips only for loose drawings
- **What:** (1) 3D: with a new note in the making (a drawing on another view, a draft…), a click on an added note's
  picture showed that note's view as a chip above the composer — the chips also listed the camera on screen (and a
  dimmed next number when it was no view yet). The owner: chips are only for drawings not in a note. Now the chips
  are the views of loose drawings and of draft picture texts, the one on screen outlined; nothing else. (2) The
  composer's second field (*Text for this frame / view*) keeps a text per picture while you move between frames /
  views: go back and it shows that picture's text again; *Add* gives every text to its own picture (FORMAT.md
  `captions`) in one go — before, it went only to the picture the note was made on, and the other frames' texts had
  to be typed on the card afterwards. The line under the field counts the texts on other frames / views; a 3D chip
  with a text is underlined (its title shows the text); on a video each frame with a text gets a timeline mark with a
  dot on top (the text in its title; a click / tap goes there as a 3D chip does) — on the lightbox bar, Compare's
  timeline and the sequence bar. Undo of the note puts them back, each on its picture.
- **Where:** `app/static/annotate.js` `renderViews` (no current-camera / `.new` chip; draft views; `.an-vchip.txt`),
  new `S.capDrafts` / `S.capKey` / `S.capStash` with `noDrafts` / `draftPic` / `saveDraft` / `syncDraft` (next to
  `picOfCtx`), `renderPending` (calls `syncDraft`, the count), `addNote` (all drafts → captions; `step.added.caps`
  replaces `cap`), `composerBack`, `viewMode` (a draft counts as compose), `setAsset` (stash / restore per file),
  `rebuildViews` (keeps the views of waiting draft texts), the `.an-cin` input / focus / blur handlers, the tick
  (syncs with drawing off); `app/static/labels.js` (`compose.textsFrames` / `compose.textsViews`; dropped
  `views.new.title`; new `mark.text`); video marks: `marks()` (draft frames, `txt`), `renderMarks`, `draftMarksSig`,
  the exported `marks` API (+`txt`), `app/static/video-timeline.js` (one `.tl-mk.txt` dot style for every timeline),
  `app/static/compare.js` `setMarks` / its marks, `app/static/index.html` `.seq-mk.txt`; MANUAL; new
  `tests/test_note3d_chips.py` (3D + video classes), `tests/note3d_chips_e2e.cjs`, `tests/note_video_texts_e2e.cjs`.
- **Notes:** a draft's key is the picture's caption key (`t:<frame>` from `ctxNow(false).t`, `vk:<view>`); `"here"`
  only for an image / PSD (the note's own picture). 3D: typing at a camera that is no view makes it a view
  (`ctxNow(false, true)`, kept by `rebuildViews` while the text waits), so a text cannot drift to another camera; at
  *Add* a view only a text names (no row carries its camera: no drawing there, not the note's view) would be "View ?"
  after a reload, so that text joins the note's own picture instead. Two texts for one picture are joined with a new
  line. While the field has the focus its key is fixed (a playing video must not scatter the typing over frames);
  focus / blur re-sync. Drafts wait per file (`S.capStash`, this viewer session): a Compare layer switch or another
  file keeps them; closing the viewer drops them (as the composer's screenshots). `draftPic` is undefined until a
  video / model is bound (setAsset runs before the viewer mounts): nothing is saved or loaded then.
  A draft-text frame is a mark like any other: Shift+, / . and the playhead snap stop there too. Not done: with
  drawing off and the video paused the field can show the previous frame's text until it is focused (focus re-syncs
  before typing). Video e2e: ffmpeg is not on PATH here, but `imageio_ffmpeg`'s binary is (copied to a folder on PATH
  for the run); the 3D chip check fails on 0.181.0. Seen once while running it, unrelated: a 400 from `POST /api/vstrip` ("not a 3D model's
  strip") from a library tile, a console error that fails the e2e run intermittently.
  Review (fresh agent): (1) typing while a video played scattered the text over frames (one letter per frame) — the
  key is now fixed while the field is focused; (2) the text carried to the next file went to "here" before the viewer
  was bound and vanished from the field on a video — replaced by the per-file stash and "not bound" = do nothing;
  (3) a 3D "here" text could move to another camera's view — a text now makes its own view; (4) a Compare layer
  switch dropped the texts on other frames — the stash keeps them. Round 2: a text-only 3D view left a caption naming
  a view no row carries after a reload — now joined to the note's own picture; a stale `vk:` key whose view left
  `S.views` is re-picked. The same reviewer confirmed every fix. Its last edge case (two views with the identical camera /
  meshes / explode / pose under different keys: the drawings move to the note's view, the caption kept the old key)
  is closed too: such a view's text goes to the note's own picture (`sameAsNote` in addNote).
  Review of the video marks (a second fresh agent): the sequence bar's text mark was invisible (a box-shadow above
  the clipping track — now a dot inside it, `.seq-mk.txt::after`); Compare titled a text-only frame "drawing at" (the
  API now carries `draw`, label `compare.mark.text`); a tap on a mark with the text field focused kept the old
  frame's text in it (the field is blurred first). The same reviewer confirmed all three.

## 0.181.0 — 2026-12-08 — Files from outside dropped on the open viewer join it, as a library drag does
- **What:** files dragged from Explorer / Finder onto an open lightbox or comparison no longer show the *Library /
  View* zones or replace the file on screen. They join the viewer exactly as files dragged from the library beside
  it: on a picture in Single → Compare; videos on a video → a Sequence; an open Sequence gets the clips at the end;
  an open comparison gets new layers. While annotating, pictures dropped on the frame stay reference images and the
  other files (videos …) join the viewer the same way (0.180.0 refused them with a toast — superseded).
- **Where:** `app/static/index.html` new `dropOnViewer` (elements wired by `bindViewerDrop` now carry
  `data-viewer-drop`), `onOsFileDrag` (no zones over it), the capture `drop` handler (annotator surface → the
  non-picture rest; then board; then viewer), `addDroppedFiles` mode `"viewer"` (server mode `view`, then the shared
  `viewerDropIds`), new `droppedAssets` map consulted by `assetById` (a library file outside the grid's current list
  must still resolve in `addToCompareStack`); `app/static/annotate.js` `onRefDrop` no longer toasts "turn annotating
  on" for OS files when the host has `dropForCompare` (the window handler already routed them); MANUAL.
- **Notes:** the code path is the library drag's own (`viewerDropIds`); do not add a second one. Files not yet in
  the library are opened ephemeral (not added), as a "View" drop. If the viewer closed while the server answered,
  the old "view" behaviour opens them. Hosts without `dropForCompare` (review page) keep the annotator's hint.
  Review (fresh agent, the same one as 0.180.0): (1) files the viewer cannot compare (a model / PDF, or anything
  dropped onto an open 3D model) were swallowed with a toast and no way to open them — now only comparable files go
  to `viewerDropIds` (onto a comparable file or an open comparison); a drop with none of them opens as "view" does,
  a mixed one toasts that the rest was not opened; (2) WebView2 with `getAsFile()` null: a picture on the annotator
  surface went both to the references and to the viewer — the rest filter now tests the entry name too; (3)
  `droppedAssets` is consulted after the open file, not before (its copy may be older). Dropping the file that is
  already open in Single still says "Only images and videos can be compared" (same as a library drag; left).
  The same reviewer confirmed all three fixes (cosmetic: in a mixed drop the "other files were not opened" toast
  replaces the viewer's own toast).

## 0.180.0 — 2026-12-08 — OS file drops: references while annotating, onto the board when a board is open
- **What:** (1) With annotating on, dragging files from outside over the lightbox / compare frame lit the two drop
  zones (*Library* / *View*), as if the drop would open the file. Now no zones show over that frame and the drop is a
  reference only: pictures become reference images (as before); other files open nothing and get a hint toast (also
  when mixed with pictures). (2) Files dropped from outside on an open board (canvas) are added to the library and
  placed on the board at the drop point (several fan out by 24 px), with no zones and nothing opening in the viewer.
  Elsewhere (sidebar, the library beside a board, annotating off) the zones are unchanged.
- **Where:** `app/static/index.html` `dropOnAnnotatorSurface` (now pairs `annot`↔`.light-frame`,
  `cmpAnnot`↔`.cmp-stage`; the board annotator is out: boards take no references), new `dropOnBoard`,
  `onOsFileDrag` (hides the overlay for both), the capture `drop` handler, `takeDroppedFiles` / `addDroppedFiles`
  (mode `"board"` + `at {boardId, x, y}`; the server is called with mode `library`); `app/static/canvas.js` new
  `dropAssets(ids, clientX, clientY)` (→ `placeAssetsAt`); MANUAL.
- **Notes:** a board item needs a library asset, hence library mode; ephemeral results are not placed (toast). If the
  board is closed / switched while the files are added, they stay in the library and are not placed. Board annotating
  on: files still go onto the board (the board annotator never took references). Folder drags are unchanged (folder
  overlay, sources). A `.srev` dropped anywhere is still imported first. Touch: there is no OS file drag on a phone;
  the existing ways (library drag / *Add selected*) stay the touch path.
  Review (fresh agent) of the annotating half: board annotating made every non-picture drop on a board vanish with a
  wrong toast (boards take no references) — fixed by the per-annotator surface pairing above; also the annotator was
  not matched to its own surface (fixed the same way); mixed picture + video drop now toasts. The same reviewer
  confirmed those fixes and, on the board path, found: the drop point was converted to board coordinates only after
  the server call (a pan / zoom / Tab meanwhile moved it) — now `canvasCtl.toWorld` at drop time, `at.world`; and
  `placeAssetsAt` read the live `boardId` across its awaits, so switching boards mid-placement put the rest on the
  new board (library drags too) — now it captures the board id and stops when it changes (and pushes no undo step
  then: the shared undo stack would have run it against the new board). The reviewer confirmed all fixes. Not fixed (edge case):
  closing and reopening the same board while files are added can race its `open()` load (the server copy is right;
  a reload shows it). Not checked in a browser: a fresh asset without width / height yet lands as a square.

## 0.179.5 — 2026-12-08 — A note's edit mode: just a cross on its pictures, no round badge under it
- **What:** the × on a note card's pictures in edit mode (the pencil) sat on a dark round badge with a light rim; the
  owner asked for the cross alone. Now it is a bare white cross with a dark drop shadow (readable on light pictures),
  red on hover / focus.
- **Where:** `app/static/annotate.js` CSS `.an-xpic` / `.an-xpic svg` / `.an-xpic:hover`.
- **Notes:** the button box stays 22×22 px so it is still easy to tap on a phone; only its background and border went.
  The composer's pending-shot `×` (`.an-pshot button`) is a different control and is unchanged. Not checked in a
  browser here (no ffmpeg / Playwright on this machine): run `tests/note_edit_e2e.cjs` where they are.
  Review (fresh agent): one bug — `.an-nprev svg { position: absolute; inset: 0 }` also caught the cross's svg, so on
  frame / page / view previews it sat in the button's top-left, not centred (on attached shots it was centred); fixed
  with `position: static` on `.an-xpic svg`; the same reviewer confirmed the fix.
- **Also (test only):** `tests/r0_3d_e2e.cjs` checks a note on a splat — the screenshot button's shot and the card's
  view picture show the splat (a report of "no picture on a splat" turned out to be old notes; both work). Gotcha:
  Playwright `waitForFunction` with an `async` predicate is always truthy (a Promise) — keep pixel predicates sync.
  Reviewed by a fresh agent: two nits (label, `#annoBtn` instead of Escape at the end) applied and confirmed.

## 0.179.4 — 2026-12-08 — 3D: drawing in a note's edit mode joins the note; a note's views listed in the order added
- **What:** two 3D note card bugs. (1) With a note in edit mode (the pencil), a stroke stayed loose until the + block,
  so the card's picture showed the drawing as of the last + and did not follow further strokes. Now a drawing made in
  edit mode joins the note at once on the view on screen (a new view is made when the camera is on none), as on a
  picture's sheet. (2) A note's view pictures were in view-number order, so a view added later with a lower number
  (an older view) came first. Now the note's own view (the big picture) leads and the rest are placed by the note's
  first drawing there: added later = last; views with only a picture text follow, by number. The report / export uses the same order.
- **Where:** `app/static/annotate.js` `sheetAttach` (3D branch: needs `d.ctx.vk`, which `ctxNow(false, true)` in
  newItem / paste / duplicate makes), new `viewsByDrawn(vks, own, vk0)` used by `view3dPreviews` and the export's
  3D branch; `tests/r0_3d_e2e.cjs` (a second note on view 2, its edit mode, the saved camera back to view 1, two
  strokes: both join, view 1's picture last and showing both — fails without the fix), MANUAL.
- **Notes:** video keeps the old behaviour (in edit mode strokes stay loose until +). The "views" chips above the
  composer keep view-number order (they are views, not a note's pictures). `created` of a drawing attached by + is
  when it was drawn, not when it was attached: a loose drawing made long before, then +, sorts by its drawing time.
  Review (fresh agent): no bugs. Nits applied: the own view pinned first (else a sketch made before the note's view
  led the card and the export's main frame), two comments (sheetAttach, beginMark) corrected; the same reviewer confirmed them, and on its note the own view leads
  only when it has a drawing (a caption-only own view would else become the export's main frame, unlike the card).

## 0.179.3 — 2026-12-08 — 3D: a click on the picked note's picture after a camera move keeps its drawings
- **What:** bug fixed: click a 3D note's picture (the note picked, its view and drawings shown), orbit away, click the
  picture again — the view came back but the drawings did not until a third click. The second click toggled the pick
  off (`goNote` is a toggle) while still restoring the view; unpicked while drawing with a new note in the making (a
  draft in the composer, fresh loose drawings) or right after making one (`S.cleanPic`), the note's drawings hide.
  Now a click on the picked note's **own-view** picture while the camera is off that view (`S.curVk !== ctx.vk`) only
  goes back to the view (`goView` with the note's v3d / explode) and keeps the pick; on its view the click still lets go.
- **Where:** `app/static/annotate.js` `onListClick` (the `own3` branch before the `.an-nprev[data-pt]` one);
  `tests/r0_3d_e2e.cjs` (drawing on, a composer draft, the note picked, orbit, click: still picked, drawing shown —
  fails without the fix), MANUAL.
- **Notes:** only the own-view picture (`.an-nprev:not([data-vk])`); other-view pictures already never toggled. A
  click on the card text still toggles as before. Video note frames (`data-pt`) unchanged. The branch also needs
  `S.views.has(ctx.vk)` (a ctx without a camera makes no view: goView would do nothing and the click could never let go).
  Review (fresh agent): no bugs; that guard (nit) and a test for "on its view a click lets go" added on its advice;
  the same reviewer confirmed both.

## 0.179.2 — 2026-12-08 — 3D: views with drawings not added always listed in the notes panel; a chip turns drawing on
- **What:** a 3D model's views holding drawings not added to a note were listed (the numbered chips above the
  composer) only while a note was being made, so an earlier sketch's views stayed out of sight until the next stroke.
  Now they are always listed, also with drawing off (label *Views with drawings not added*; while composing it stays
  *Views of this note* with the camera chip and the dashed "new" one). A chip (click / tap) turns drawing on and goes
  to its view — the same as a loose-drawing mark on a video's timeline (`renderMarks`).
- **Where:** `app/static/annotate.js` `renderViews()` (label now part of the cached `dataset.sig` markup) and its
  click; CSS `.an-panel.an-read .an-compose` (read mode hides the composer except a shown `.an-views`, via `:has`);
  `app/static/labels.js` `views.loose`; `tests/r0_3d_e2e.cjs` (a loose drawing's view listed after reopening, chip
  turns drawing on and goes back; passes), MANUAL.
- **Notes:** with drawing off the "on" chip is `S.curVk` (tick's view lookup); with it on, `ctxNow(false)` as before.
  Without "write" `toggle(true)` refuses and the chip only moves the camera. Review: the fresh reviewer agent was cut
  off by the API usage limit before reporting — **this change is not reviewed yet**; the next session should run the
  review (CLAUDE.md) before committing.

## 0.179.1 — 2026-12-08 — Colour correction: lasso cursor with + / −, brush shows + / −, a brush cut draws no tangle
- **What:** the colour correction tool's cursor shows what a press will do. Lasso mode: a lasso cursor (was a
  crosshair; with Shift held it showed the "pointer" hand), with a **+** / **−** badge over an area that Shift / Ctrl
  or the bar's + / − would add to / cut. Brush mode: the + / − in the middle of the brush circle (also while the part
  is drawn). Shift / Ctrl now update the cursor on key press, not only on the next mouse move. Bug fixed: while a
  brush **cut** was drawn, the dashed outline showed all the stroke's own overlapping outlines inside the cut (a
  tangle where the brush passed) until release.
- **Where:** `app/static/annotate.js`: `gradeOpNow()` (the op a press would do; as onDown: a target area needed, else
  "" — Ctrl / − outside every area stays the eraser), `lassoCursor(op)` (cached SVG data-URI cursor, hotspot 2 22,
  fallback crosshair), `updateCursor` grade branch, the brush circle in `renderSel` (`.an-gsign` paths),
  `S.shiftHeld` + `shiftChanged`, the document key listeners (`modKey`: Ctrl / Shift ignored during a drag, as
  onMove), `gradeSvg` masks; `tests/grade_parts_e2e.cjs` + `tests/test_grade_parts.py` (cursors, signs, the cut's
  mask, a brush cut that bakes), MANUAL.
- **Notes:** outline masks in `gradeSvg` while a part is drawn: an added shape's lines show only outside **every**
  shape (`angm`: white rect, all shapes black — so the old edge crossing a cut no longer shows inside it); a cut's
  lines show only inside the final area (`angs`: shapes in order, add white, cut black — the cut's interior, where a
  brush stroke's overlapping segment outlines lie, is hidden). Each edge still shows one half of its 4 px line. The
  baked result (rings) is unchanged. Not done: the HTML review page / phone app have no grade add / cut tool.
  Ctrl key down / up now updates `S.ctrlHeld` at once for every tool (before: on the next pointermove), so e.g. the
  brush circle turns into the eraser's while Ctrl is held for Ctrl+Z. `onUp` (mouse) resyncs Ctrl / Shift / Meta.
  Review (fresh agent) found: `effTool()` ignored Shift with the bar's − on (an eraser circle / cursor shown where the
  press adds or draws a new area); Ctrl+Meta showed − but adds; a modifier released mid-drag left the sign stale
  until the next move. All fixed (effTool / gradeOpNow honour Shift and `S.metaHeld`, onUp resyncs); effTool's last line also skips Ctrl+Meta, as onDown). The same reviewer confirmed every fix.
  (0.179.0 is another session's, in progress at the time of writing.)

## 0.178.1 — 2026-12-08 — Colour correction: a new area shows only its outline, no dead transform frame
- **What:** after drawing an area with the colour correction tool (`G`) the area stays selected (its values in the
  bar), but it also got the transform frame, whose handles do nothing with that tool. Now, while `G` is active, a
  selected area shows only its marching outline; the select tool (`V`) still gives it the frame.
- **Where:** `app/static/annotate.js` `xfSel()` (editSel minus grade areas while `S.tool === "grade"`), used by
  `handles()` and the `RC.xfSvg` call in `renderSel()`; `tests/grade_parts_e2e.cjs` + `tests/test_grade_parts.py`
  (`drawnFrame` / `selectFrame`; fails without the fix), MANUAL.
- **Notes:** handles only ever work with the select tool (pointerdown / updateCursor call `handleAt` only there), so
  the filter changes drawing only. Deliberately narrow: other non-select tools still show the (dead) frame after
  Ctrl+A or after typing text — `xfSel = select ? editSel() : []` would drop all of them but also the frame cue after
  typing text; left as a product call. Review (fresh agent): no bugs found, nothing to confirm.

## 0.178.0 — 2026-12-08 — Note edit mode: × on its pictures, + adds the frame on screen; the last frame's picture goes with its drawings
- **What:** the pencil on a note card (or double-click its text; touch: tap the card, then the pencil) opens a lasting
  **edit mode** (dashed edge) instead of a field that closed on blur: the note stays picked while the clip is moved,
  the model turned and drawn on. Text: Enter saves + leaves, Esc drops the typing + leaves, leaving the field saves and
  stays. Each own picture gets a **×** (frame / view / the picture: its own non-reply drawings + that caption are
  deleted; an attached picture: off the note + its caption). A **+** block after the pictures (mouse: on hover; touch:
  always) adds the frame / view on screen: loose drawings shown there go into the note; with none, the view as shown
  is uploaded into `shots` (refused with a toast if the note already has that picture). Bug fixed: deleting a video
  note's last drawing left a clean frame on the card — the card no longer shows the fallback frame (`ctx.t`), for
  text-only notes too (they keep their timeline mark). Also fixed: double-click on the text of the already picked
  note did nothing (the first click unpicked and rebuilt the list; the second click now opens editing).
- **Where:** `app/static/annotate.js` (`S.editId`, `editNote` / `endNoteEdit` / `saveNoteText` / `noteEditor` /
  `paintNoteEdit` / `removeNotePic` / `addFrameToNote` / `addFrameKind`, renderPanel carries the focused field over,
  `notePreview` → `noteFrames(n, false)`, onListClick × / + / Go to / reply / second-click edit, a list `mousedown`
  keeping the field focused, `beginMark` and reference images keep the pick in edit mode, `applyBusy` waits only on a
  focused field, composer lookups scoped to `.an-compose .an-input`, CSS `.an-xpic` / `.an-addf` / `.editing`),
  `app/static/labels.js`, `tests/note_edit_e2e.cjs` + `test_r0_annotate.test_note_edit`, MANUAL, ARCHITECTURE.
- **Notes:** the edit field has class `an-nedit` + `data-ned`, **not** `an-input` (that class is the composer's and is
  looked up by it). renderPanel keeps the live field only while focused (an unfocused one already saved on blur;
  rebuilding it from the note's text keeps live updates). Not done: the phone app and the HTML review page have no
  edit mode / ×/+ yet (their own note editors); report.js / the phone still show the text-only fallback frame.
  Pre-existing, not from this change: `test_r0_annotate.test_geometry_golden` fails on clean HEAD too (0.01 px diffs).
  Review (fresh agent) found: the edit field kept `.an-input`, so `querySelector(".an-input")` (addNote, undo of a note,
  focus-composer, dictation, viewMode) hit it — a note added from the composer took the edited note's text; typing lost
  when the status filter hid the card; "Go to" dead in edit mode (also audio); a reply opened with unsaved typing was
  wiped; a stale save over a live update; + capturing a flat copy of the note's own drawings. All fixed; the same
  reviewer confirmed every fix. Left: hidden (eye off) loose drawings on the frame are attached by + too; an open
  caption editor in the card is rebuilt by × / + (the existing render pattern).

## 0.177.1 — 2026-12-08 — ShotGrid form: the sign-in choice is stored, old setups without a key offer the account; "Note status codes" explained
- **What:** Add Tracker → ShotGrid / Settings… opened on *API script* whenever a script **name** was saved, even
  without its key (the owner's site had `"script": "sight"` left from before 0.177 and never saw the new sign-in).
  Now the choice is stored (`auth: "script"` too, not only `"user"`); with none stored (setups from before) it opens
  on *My ShotGrid account* unless a key is saved; the name stays filled for switching back. The field
  "Note statuses" is now **"Note status codes (only if not opn / ip / clsd)"** with a tooltip saying what it does
  (Sight's Open / In progress / Done ↔ the Note's `sg_status_list`, empty = standard codes).
- **Where:** `app/shotgrid.py` `status()` (`shown`) and `configure()` (stores `auth: "script"`, a missing `auth`
  keeps the stored one, the session goes when not `"user"`, a lone `{"auth": "script"}` deletes the file), `app/static/shotgrid-core.js` (statusMap label / title, phone
  label too), `tests/test_shotgrid.py` (session test), `tests/trackers_e2e.cjs` (expects "user", picks the script),
  MANUAL, docs/SHOTGRID.md.
- **Notes:** `configure()` with `auth` missing keeps what is stored (`"user"`, `"script"` or nothing); only
  `== "user"` is ever tested elsewhere, so a stored `"script"` is safe for `tracker()` / sessions / sudo. A session
  is dropped whenever the result is not `"user"`. Pause and Remove keep the script choice (Remove only drops the key).
  Review (fresh agent): my first version derived the choice from the key alone, so a script-mode Save / Test before
  the key was typed (or a site change that drops the key) flipped the form back to the account and hid the key field
  the message pointed at. Fixed by storing the choice; the same reviewer confirmed the fix and found nothing new.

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

## 0.161.1 — 2026-12-01 — 3D light drag turns and raises at once
- **What:** Shift+right-drag in the 3D viewer changes both at the same time: across turns the lights (`lightYaw`),
  up / down raises / lowers them (`lightPitch`); a diagonal drag does both. Supersedes 0.158.0's axis lock.
- **Where:** `viewers/model3d.js` light-drag pointermove (axis lock removed), `index.html` `lightHelpGroups` text, MANUAL.
- **Notes:** owner's call — the lock (added after 0.158.0's review for vertical wobble while turning) is deliberately
  gone; wobble now tilts the lights slightly. Rates unchanged (0.5°/px both axes).
- **Review (fresh agent):** no correctness bug (event order vs OrbitControls / Ctrl explode, yaw wrap, pitch clamp,
  env map turns only, old views without `lightPitch`, help / MANUAL text). Noted: no dead zone, so a jittery press
  nudges both by ~0.5° — accepted.

## 0.161.0 — 2026-12-01 — Colored sidebar icons (option); hide / solo a source
- **What:** (a) Sidebar icons are colored: folders yellow, each type / section / review state its own color; Settings →
  View → *Colored icons* (default on) turns it off. (b) A click / tap on a source's folder icon hides its files from every
  library list (row greyed + struck); Ctrl(⌘)+click on the source, or a hold on its icon (touch), solos it; the right-click
  menu has *Hide its files* / *Solo* / *Show every source*.
- **Where:** `index.html` (`ICON_TINT`, `iconTint`, `iconSpan`, `row(..., tint)`, `REVIEW_ROWS` 4th field, section / Settings
  header icons, `state.colorIcons` in the layout; `srcOff`, `srcOffIds`, `toggleSrcOff`, `soloSource`, `srcHeldAt`,
  `renderSources`, `showSourceCtx`, `params()` / `filterParams()` / purge body `off`, `isFilterEmpty`, `.src-off` CSS),
  `server.py` (GET `/api/assets?off=`, purge `off`), `library.py` (`_clause` / `list_assets` / `count_filtered` /
  `purge_missing` `off_sources`), `tests/test_filter.py` (`test_off_sources`); MANUAL, ARCHITECTURE.
- **Notes:** off is in memory only (a reload shows all) — deliberate, "temporary". Off = the source's own rows
  (`source_id NOT IN`), not its folder scope: a nested source is its own sidebar row and is switched apart; solo keeps the
  nested ones on. The source the filter is on is never sent as off (clicking a hidden source's name shows it). Sidebar
  counts (Types, All, the source's badge) stay library totals — only the list and its total follow. Tracker source rows
  have no switch, and a tracker's media cache source (no row) is never switched by solo. A user-picked collection / tag /
  board color always wins over the tint. The hold is finger / pen only (`pointerType`); while it is held the row's
  dragstart is cancelled and Android's long-press `contextmenu` solos instead of opening the menu. Hiding a source the
  filter is on (`srcInFilter`: its source, or the source holding its folder) resets the filter to All.
- **Review (fresh agent):** backend / SQL / mono mode clean. Fixed its findings: a subfolder row of a hidden source
  showed an empty list; the hold raced Android's context menu and the row drag, and fired for a slow mouse click;
  hiding / soloing while the filter was on a source did nothing visible; solo switched the hidden tracker-cache source
  and broke "solo again = all"; "Show every source" counted removed ids. Re-review (same agent) confirmed every fix
  and found one new: the cancelled dragstart still reached `bindRowDrag` (row stuck `.dragging`) — now
  `stopImmediatePropagation`; confirmed by the same agent.

## 0.160.0 — 2026-12-01 — "Zoom button"; a separate speed divider for tile / notes-picture zoom
- **What:** Settings → Zoom: *Drag button* is renamed **Zoom button** (UI, help text, MANUAL). New slider **Tile divider**
  (1–8, default 2): the library grid's tile-size drag and the notes list's picture-size drag run at *Speed* ÷ divider,
  so thumbnail sizing is tuned apart from the preview / compare / 3D / board zoom (which keep plain *Speed*).
- **Where:** `index.html` (`DEFAULT_THEME.tileZoomDiv`, `tileZoomSettings()` next to `setTile`, grid `onPtrMove`,
  `annotBase.zoomSettings`, settings row), `defaults.json`, label text in `labels.js` / comments in `annotate.js`,
  `compare.js`, `viewers/model3d.js`; MANUAL, ARCHITECTURE.
- **Notes:** the divider only scales `zoomSpeed` in a copy of the theme; button choice and Invert are shared. A bad /
  zero stored value falls back to the default. The theme key stays `zoomButton` (only the label changed).
- **Review (fresh agent):** no correctness bug (hoisting, math, slider binding, preset / old-theme merge, scope to
  grid + notes only, no leftover "Drag button" all checked).

## 0.159.0 — 2026-12-01 — Grid tile size and notes thumbnails follow the zoom drag
- **What:** the library grid's tile-size drag and the notes list's picture-size drag use the common zoom drag: the
  *Drag button* (right, or middle — then the other button scrolls), any direction, *Speed*, *Invert*, Shift slower.
  A right click in the grid still opens the card / grid menu whichever drag the right button has.
- **Where:** `index.html` grid `pointerdown` / `onPtrMove` / `onPtrUp` (`panDrag.menu`, `tileDrag` as a factor on the
  size at the press), the browser "?" row, `annotBase.zoomSettings`; `annotate.js` `bindThumbZoom` (capture-phase
  pointerdown, sets `e._panScroll` so `attachPanScroll` skips a middle press it takes; right button scrolls the list
  in "middle" mode; `THUMB_PER_PX` gone); `tests/r0_ui_snapshot.json` ("Right-drag ↕" → "Right-drag"); MANUAL,
  ARCHITECTURE.
- **Notes:** the annotator host's `zoomSettings()` is optional (no host value: right-button zoom). Both drags rebase
  when the size hits its limit, so there is no dead zone to drag back through. The size now changes by a factor
  (doubling in ~58 px at speed 1) instead of px per px — faster than the old grid drag (0.9 px/px). Touch unchanged
  (fingers send button 0). Not added: ending the notes drag on `lostpointercapture` (a Windows overlay drops capture
  mid-drag; the buttons-bit check ends a drag released outside).
- **Review (fresh agent):** no correctness bug. Polish taken: the dead zone past the size limit (rebase on clamp).
  Re-review (same agent) confirmed both fixes and found nothing new (left: the zoom cursor may flicker on a shaky
  pointer held against the size limit — cosmetic).

## 0.158.0 — 2026-12-01 — Zoom drag in any direction, zoom on the middle or right button; 3D lights raise / lower
- **What:** (a) Settings → Zoom: *Drag axis* is gone — a zoom drag counts any direction (right / up = in, left / down =
  out; *Invert* flips). New *Drag button*: **Right** (default, middle pans — as before) or **Middle** (right pans). Applies
  to the preview, compare, 3D, boards and the text viewer; the "?" lists show the chosen buttons. (b) 3D: Shift+right-drag
  up / down raises / lowers all lights (new v3d `lightPitch`, added to every light's elevation, clamped ±90°; slider
  *Raise all* in the 3D settings panel — the touch way); across still turns them (`lightYaw`). The drag locks to the
  axis it starts along (past 6 px).
- **Where:** `app/static/viewer-input.js` (`dragButtons(t)` new, `zoomFactorDrag` raw = dx − dy, `attachViewerInput`
  buttons), `canvas.js` (board pan / zoomdrag by `dragButtons`; a right-button pan starts past 4 px so a right click
  still opens the item menu; `pointercancel` drops an unmoved pan), `index.html` (text viewer buttons, settings select
  `zoomButtonSel`, `DEFAULT_THEME.zoomButton`, `DEFAULT_V3D.lightPitch`, *Raise all* slider, `lightHelpGroups`),
  `viewers/model3d.js` (`bind3dZoom(el, controls, THREE)` sets OrbitControls `mouseButtons` from the theme on every
  non-touch press in the capture phase; light drag; `syncRig` pitch), `compare.js` help rows, `labels.js`
  `help.altBoard`, `defaults.json`, MANUAL, ARCHITECTURE.
- **Notes:** OrbitControls binds its pointerdown at construction, before `bind3dZoom`, hence the capture-phase sync;
  with enableZoom off its DOLLY button is ignored by it and handled by `bind3dZoom`. Shift+right (lights), Ctrl+right
  (explode, annotator size) stay on the right button in both modes. The library grid's right-drag tile size and the
  notes list's thumb drag stay on the right (not zooms of a picture). A diagonal right-down drag does not zoom (dx − dy
  cancels) — by design. Theme presets reset `zoomButton` like the other zoom keys. Old saved themes keep a stray
  `zoomAxis` (ignored). Not done: Shift-fine for the 3D pan (OrbitControls: Shift+PAN button = rotate, as before).
- **Review (fresh agent):** no bug in the button routing, board menu / cancel, capture ordering or pitch. Fixed its
  findings: compare's "?" and the annotator's board help still named the fixed buttons; the light drag tilted on
  vertical wobble (now axis-locked). Re-review (same agent) confirmed every fix and found nothing new.

## 0.157.1 — 2026-12-01 — Short video clips get a library thumbnail
- **What:** a video shorter than 0.8 s (e.g. a 10-frame shot cached from ShotGrid) had no thumbnail in the library
  sections (only the tracker view, which draws its own filmstrip from the tracker, showed a picture). It now gets
  its first frame.
- **Where:** `app/library.py` `Library._thumb_video`: `-ss 0.8` first (skips a black / slate first frame), then no
  seek as the fallback; a timeout does not retry.
- **Notes:** ffmpeg with a seek past the end writes nothing, so `has_thumb` stayed 0. Rows that failed before are
  not marked as failed for good: after a server restart the visible tiles ask again (`/api/visible`) and render.
- **Review (fresh agent):** no correctness bug (short clip, empty / partial tmp, 1.0 s clip, timeout, held-open
  orphan checked). Fixed its nit: a dest that PIL cannot read is now deleted, not left to pass as a thumbnail (the old
  code kept it). Left: a locked tmp skips both passes; a corrupt file runs ffmpeg twice (both fast). Re-review (same
  agent) confirmed the fix and found nothing new.

## 0.157.0 — 2026-12-01 — Compare: A / B flip (X); bar buttons and store calls follow the host (Coreline R5)
- **What:** in Sight, the compare gets an **A / B flip**: in Stack with Swipe off, `X` or the new **A / B** bar button
  shows the layer under the top one alone (selected); again → the next, round the chips (two versions: A, B, A…).
  Hidden with Swipe on / in Tile, Row, Column (`X` then toasts). For a host (Coreline): ✎ / ? / guides are hidden without
  `onAnnotButton` / `showHelp` / with `guides: false` (and their "?" rows dropped); `store.convertForPlayback`,
  `store.video.focus` / `.cache` / `.scrubUrl` are optional; `host.getSetting` (when given) reads the stored look;
  `host.assetById` may answer a promise, `host.api` is optional.
- **Where:** `app/static/compare.js` (`flipOn` / `flip` next to `solo`, `[data-a=flip]` in the bar + `paintBar`, `KeyX` in
  `onKey`, hook-gated buttons in `open()` and rows in `helpGroups()`, guards in `ensureScrubs` / the playback fallback /
  `pushFocus` / `pollCaches`, prefs via `getSetting`; CSS `.cmp-bar [hidden] { display: none !important }`),
  `app/static/labels.js` (`compare.flip[.title]`, `compare.msg.flipStack`, `compare.help.flip`), `MANUAL.md` (Stack
  options), `docs/ARCHITECTURE.md` (Compare host: hooks, optional store calls). Tests: `tests/r5_compare_host_e2e.cjs`
  (+ host page `?bare=1`, `?vid=`, `?pref=`; a 4 s clip served by Sight), `tests/r0_ui_snapshot.json` regenerated (only
  the A / B button and its "?" row are new).
- **Notes:** flip is `solo()` of the chip after the first visible one, so it selects that layer (the annotator follows)
  and Ctrl+click on a chip brings every layer back. While annotating, the annotator gets `X` first (delete selection),
  so the button is the way there. Held `X` flips once (`e.repeat` ignored). Without `scrubUrl` or `convertForPlayback`
  no scrub copies are made and a drag seeks the files themselves.
- **Review (fresh agent):** no correctness bug (Sight's bar / rows unchanged, the `!important` hidden rule checked
  against guides.js / annotate.js / paintModes, every bare-store path guarded, flip edge cases). Its test findings fixed:
  the getSetting read path was untested (now `?pref=`); the "scrubbed" check passed without a scrub — the drag started
  on the swipe split (now from ¼ width, time compared before / after); three-layer cycle added. Also fixed: a rejecting
  async `assetById` now falls back to `api`, held X, the "?" row without `showHelp`. Left: a read-only annotator that
  does not take X lets it flip (harmless). Re-review (same agent) confirmed every fix and found nothing new (its doc nit
  on the "?" row fixed). Suite: test_r0_views / test_r0e_labels / test_r5_compare_host pass except R0Export's PDF check (known) and, after
  merging master's 0.154.0 (tracker view, top bar), R0Look's `library.top` / `board.top` snapshot parts — they fail on
  master alone too and were left to that change's owner (the compare parts match).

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
