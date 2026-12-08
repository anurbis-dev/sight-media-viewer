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
