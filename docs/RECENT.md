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
