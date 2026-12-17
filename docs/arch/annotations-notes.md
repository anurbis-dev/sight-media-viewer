# Architecture — Annotations: notes, drawing and data

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Annotations / review (lightbox) — notes, drawing and data

**Reference images** (kind `image`, FORMAT.md) — a drawing whose picture is a shot (`/api/review/shots`, stored by
`storeRef`: decoded in the browser, ≤ 2048 px, PNG when the source may have alpha else JPEG). Added by `addRefs`
(annotate.js) from a drop on the surface (`onRefDrop`: OS files, or `application/x-sight-ids` from the grid via
`host.pictureSources` → index.html `pictureSource`), a click with the tool (`pickRefs`), or *Add selected*
(`host.selectedPictures`). Not on boards (`host.refImages: false`; a board places pictures as items). Scaling is always
uniform (review-core `transformItem` / `xfDrag` treat it like text). Crop mode (`S.crop`, `cropItem()` gates it to the
one selected editable visible image): `cropFrame(d)` = the whole source picture in doc units (origin + rotated axes +
units per picture), `applyCrop` sets the window and a box that keeps the picture where the frame had it; grips move
an edge, "pan" slides the window; the overlay (`cropSvg`) is in the `.an-ui` layer. Canvas exports await
`RC.imagesReady` (composeView, gatherReport1); `RC.setImageSource` is set by each client (annotate.js with its first store,
the HTML page, the phone's `refShots` which makes object URLs ahead since the core asks synchronously).

**Library beside the lightbox** (index.html, `state.lightSplit` / `lightSplitRatio` in `sight.layout`, Tab and
`#libBtn`) — reuses the board split: `applyViewDom()` shows the grid at its ratio, `#splitHandle`, and behind the
lightbox either the board (still open) or the empty `#lightSlot`; `placeLightSplit()` sets the fixed lightbox's
`left` to the divider's right edge (ResizeObserver on the grid); `body.light-split` hides the inspector. Only while a
viewer is open (`lightSplitOn`: the lightbox, or a comparison opened from the library with no lightbox under it — the
`.cmp` overlay follows `--light-l`; compare's `onOpen` / `onClose` re-run `applyViewDom` then, the close in a microtask
because `cmp.isOpen()` is still true inside `onClose`); closing it restores the layout. In the compare the ◧ is
`.cmp-libb` (host `toggleLib`), and Tab works there too. The divider's double-click (stacked) is ignored
there. Tab also toggles the board split (`toggleCanvasSplit`); `#splitBtn` sits at the left of the top bar.

**Notes panel vs drawing** — two modes: `S.on` (drawing: tools + the panel per `S.panelOn`) and reading
(`S.readOn`, `sight.annotate.read[.board]`): the panel alone, `.an-read` hides the composer; a click on a note /
its picture still picks it and goes to its frame / view / board place. `togglePanel` flips the flag of the mode in
use; the notes button (`#notesBtn` in the lightbox bar, `#boardNotesBtn` in the top bar via `host.notesBtn`) and
`C` open it in either mode. With the mode off a picked note narrows the drawings to its own (`modeAllows`).

**Board notes' place** — a board note's `ctx.bv` (canvas.js `viewRect()`: the rectangle left of the panel); its
card picture (`boardPreview`) shows that rectangle with its drawings; a click → `flyToNote` → `frameRect(…,
{smooth, pad: 0})` → canvas.js `flyTo` (ease-in-out cubic, zoom on a log scale, stopped by any press / wheel).
Older notes without `bv` fall back to their drawings' bounds.

**Drawings while just watching** — `shownOff()` (annotate.js): a board, or a 2D picture / video, keeps its layer
on show with the mode off (not editable, `pointer-events: none`); `modeAllows` shows every drawing of the frame
then (no compose / clean-picture / pin narrowing, except on a board), the tick keeps running while there are
drawings so a video's follow its frame. `S.hidden` is the one hide flag: the toolbar eye, `#drawEyeBtn` in the
lightbox bar / `#boardEyeBtn` for a board (`host.eyeBtn`) — the only eye since 0.74 (none in the toolbar), shown
when there are drawings, while drawing or while watching where they show (`paintEye`) — and Shift+H.

**Onion skin** — `onionFade()`: video, while drawing; the drawings of the last annotated span before the frame fade
out and the next span's fade in, linearly over the gap (1 s at the clip's ends); applied as inline opacity in
`paintVisibility` (no `.ghost` class any more).

**Sequence export** — index.html `seqExportAll(kind)`: finds the clips with notes (`/api/annotations`), visits
each (`seqGo` + `seqWaitClip`: clip on screen, annotator bound and loaded, fps known), takes `annot.report(kind)`
(= `gatherReport`), then POSTs `/api/review/export/pdf-all` | `zip-all` (`review.build_pdf_all` merges per-clip
PDFs and numbers the pages through; `build_zip_all` puts each clip under "NN name/") or one `/export/html` per
clip; `.srev` needs no pictures and no visits: `/export/package-all` with every clip id, the server keeps the clips
with notes or tombstones and writes one bundle (FORMAT.md "Bundle", `review.build_bundle`). Afterwards `seqGo` back to the clip / time it started from. The library's
*Export notes ▸* (`gridExportNotes`, 0.195) reuses it: `.srev` straight to `package-all` with the selected ids; PDF / ZIP /
web page open the selected files with notes as a sequence (`openSequence(list, {min: 1, play: false})`, stills for
pictures) and call `seqExportAll(kind, {noun, left, close, reopen})` — `close` shuts the lightbox in its `finally`
and the last toast comes after it; files no sequence shows (3D) are only named (`left`). Server file names still say
"Sequence review".

**Data** — rows of `annotations` with `scope='asset'`, `target_asset_id` = the asset. `kind` /
`shape_kind`: `stroke` brush|pencil|marker (`data.pts` = flat `[x, y, pressure, …]`), `shape`
rect|ellipse|line|arrow, `text`, `pin`, `note` (the review comment: `text, author, created, status
open|progress|done, status_at, edited_at, shots: [shot ids], replies: [{id, text, author, created,
edited?, deleted?, shots?: [shot ids]} | {id, event: "done"|"progress"|"open", author, created}],
from?: {id, asset, name}` when copied from a previous version — `event` entries log state changes
in the thread and are never edited; reply pictures are review_shots like a note's, packed into
`.srev` `shots` by `build_package` and remapped on import), and
`status` — the asset's review state (`data.state` review|changes|approved|null, `data.history`
[{state, author, at}] with state "" = cleared; the newest row wins, `Library.set_review_status`
keeps one row per asset, appends to the history and on clear keeps the row with state null; it is
not an editable item in annotate.js). A drawing points at its note with `data.note`. Ids are 16 hex chars
made by the client; `POST /api/annotations` with an existing id revives the (tombstoned) row — undo
of a delete relies on that. The x/y/w/h columns hold the drawing's bounding box only for queries;
the geometry is in `data`.

**Coordinates** — "doc" units: image/video pixels (the viewer's `geom()` = `{x0, y0, s, w, h}` from
`attachViewer`); 3D: screen space of the 3D host, 1000 units high, origin at the centre (the
perspective camera keeps its vertical fov, so this holds across resizes). Sizes in tool styles are
screen px and are converted on creation (`LEN_KEYS`), so a 4 px brush looks 4 px at any zoom.

**Context** — `data.ctx`: video `{t, hold}` (visible from t for max(hold, one frame); hold −1 =
whole clip), 3D `{vk, cam:{p,t,fov,turns}}` (+ `v3d`, a copy of `state.v3d`, on notes). A 3D
drawing shows only while the live camera matches its view within 0.4 % of the camera distance
(`camMatch`); orbit damping is switched off while annotating so the camera stops exactly. Images:
no context, always visible.

**Format** — the rows, package and merge rules are specified in `docs/FORMAT.md` (the contract with
the HTML page, the mobile app and the owner's tracker). A drawing made on a reply carries
`data.reply` besides `data.note`; annotate.js hides it with a deleted reply / the reply's eye toggle
(`S.hiddenReplies`, session only) and deletes it with the reply.

**Shared core** — `app/static/review-core.js` is a plain script (no imports, sets
`globalThis.SightReviewCore`, `module.exports` under Node) holding the geometry → primitives
(`primsOf`, `primSvg`, `primCanvas`, `drawCanvas`, `svgMarkup`), bounds / hit tests / transforms,
`validItem` and the JS merge (`mergeRows`, `mergeReplies`, `mergeHistory`, `contentAt` — a port of
`Library.import_annotations`). annotate.js imports it for its side effect and destructures the
global; `review.build_html` inlines it verbatim into the HTML page (`core_js()` refuses a source
containing a closing script tag or an HTML comment opener). `tests/test_merge_parity.py` runs the
Python and the JS merge on `tests/fixtures/merge_cases.json` and compares every row. It also holds the
pickers' shared look: `PATTERN_LABELS` / `patternIcon(id)` (the lasso's fill patterns, inner SVG of a 24 × 24
currentColor icon), `TOOL_ICONS` (lasso, stroke arrows) and `hatchMetrics(d)` (a lasso's spacing / hatch width as drawn — Sight's *Lines* control starts from it) — Sight's props bar and toolbar and review-draw.js both
draw from them (review-draw reads them on open: RC is looked up then, not at its load).

**Colour correction areas** (kind `grade`, FORMAT.md; tool `grade`, `G`) — live, each area is a div in
`.an-grades` (the first child of `.an-layer`, under both SVGs, so it turns with the layer) over the area's bounds
padded by 1.5 × feather: `backdrop-filter` = `RC.gradeFilter(d)`, masked by a data-URL SVG of `RC.gradePath(d)` in
doc units (blurred by feather / 2). The mask is remade only when the path / box / feather change (`div.__key`);
pan / zoom only moves the div (`placeGrade`, from `syncViewBox`). `.an-layer`'s `isolation: isolate` is not a
backdrop root (Chromium: filter / opacity / mask / clip-path / backdrop-filter / blend are), so the backdrop is the
media below — keep it that way: a `filter`, `opacity < 1` or `mask` on `.an-layer` or `.an-grades` would empty the
backdrop and the correction would vanish. The SVG overlay holds only a dashed outline (`gradeSvg`: a mask hides
its inner half, so a brush stroke crossing itself shows no inner lines), shown only while annotating
(`.an-edit`) and per the outlines switch (`.an-nogl`, `sight.annotate.gradeLines`). Exports: `RC.drawCanvas`
applies every area first (`gradeCanvas`: reads the pixels under the area, runs `gradePixels`, draws them back
through the feathered mask with `drawImage`, so the canvas's clip holds), then the other drawings. `hitAt` picks a
mark before an area whatever their z; the eraser takes an area only by an edge (`RC.gradeEdgeAny`).
Adding / cutting (0.119): a Shift / Ctrl (or bar +/−, `S.gradeOp`) press inside an area (`gradeTargetAt`) starts
`beginGradePart`: the stroke is pushed into the live item's `data.parts` (in memory only) and every renderer draws it
through `RC.gradeShapes` (the mask: shapes in order, added white / cut black, in a luminance `<mask>`; canvas:
`destination-out`). `finishGradePart` bakes it with `RC.gradeBake` (grid of half a screen pixel, pixel-edge
tracing, Douglas-Peucker one cell, smoothed by `gradePath`'s smoothPath) into `pts` + `rings`, restores the
pre-press snapshot and commits the baked data as one step; `parts` must never reach the server.
Other clients (0.120): the HTML review page and the phone draw an area corrected inside the drawings' SVG overlay —
`RC.svgMarkup(items, numOf, {media: {href, vb}})` prepends `gradeSvgMarkup`: the picture the overlay lies on, once
as an `<image>` in `<defs>`, then per area a `<use>` through `gradeFilterSvg` (the CSS chain as SVG primitives in
sRGB, equal to `gradePixels`) and a `<mask>` of `gradeMaskSvg` (the same markup annotate.js's live div uses as its
CSS mask, over `gradePadBox`). An area overlapping earlier ones uses them as its source (nested `<use>`; past a cost
of 32 renders it falls back to the plain picture). Ids are `rcg<seq>-…`, unique per page. With media the dashed
outline is dropped unless `gradeLines: true` (review-draw.js shows it on the editable areas only). The phone's
playing video has no picture URL: `gradeMirrors` puts one canvas per area in `.sv` (the frame's area box copied in
on every `paintOverlay`, CSS `filter` = `gradeFilter`, CSS mask = the area's SVG in doc units fitted `meet`,
`object-fit: contain`, turned by `turnEl` like the player) — overlapping areas do not compound there.

review-draw.js (0.121) has its own *Colour correction* slot (`grade`, `G`): `pen.grade` (mode, `soft` index into
`FEATHER` screen px, the four values — saved with the pen) is what a new area gets; `gPick` is the area the grade
tool's sliders tune (the one just drawn, or picked by a tap), with the select tool it is the selected areas
(`gTargets`). The sliders are drawn divs driven by pointer events (`gradeSlider`), not range inputs — the canvas
eats touchmove and is `touch-action: none`. A slider drag edits copies (`gEdit`, made on its first move) and makes
one undo step when it ends (`endGEdit`, also run by `stopAdj`). No add / cut (Shift / Ctrl drag) there: that stays
Sight's (`gradeBake`).

**Tool vs. stored type** — a tool id is not always a drawing type: Sight's *Lasso* tool (`lasso`) makes a
`stroke` / `brush` row with `data.close` (FORMAT.md), and annotate.js maps such a drawing back to the lasso's props
with `propType(it)` (props bar, Ctrl + right-drag, `setProp`'s "does this key apply" check); everything that draws or
hit-tests keeps using `typeOf` (= brush). The *Stroke arrows* tool's id `arrows` is the stored type itself.
review-draw.js keeps both as kinds of its brush / arrows slots (`BRUSHES` lasso, `ARROWS` stroke).
`ctxVisible(c, at)` is the one visibility rule for a context on a frame (`{t, fps}` video, `{vk}`
3D, null = picture); annotate.js `visibleNow` goes through it. `drawingRow(it, at)` makes a
FORMAT.md row (bbox columns from `boundsOf`) from an editor item.

**Picture texts and the text plate** — a note's `data.captions` (FORMAT.md) holds each picture's
own text; `review-core.js` `picKey` / `captionOf` / `withCaption` read and write it (frames match by
the caller's own frame rule). `app/static/caption-plate.js` (ES module, imports `./keys.js`, injects
its own CSS) is the half-transparent plate shown over a full-screen picture: `createPlate(parent,
{storeKey})` → `{set(content), destroy()}` (the HTML reviewer page gets it as a plain script:
review.py `plate_js` drops the import / export keywords of it and keys.js and defines
`SightCaptionPlate`); bottom centre 80 % wide, five lines then a scroll; a tap
folds it into an icon, a drag sticks it to the nearest side (sides: 25 % × 80 %), side / fold kept in
localStorage. Text longer than the plate scrolls by a drag on it (finger: native pan-y; mouse / pen:
`g.scroll`, words follow the pointer) and only the head moves the plate; a middle-button drag anywhere
on it scrolls the same way (`pan`, like index.html `attachPanScroll`, no browser autoscroll). It stops pointer / wheel / touch events from reaching the host (the host's
capture-phase listeners must skip `.scp` targets themselves — annotate.js `onDown` / dblclick do).
Used by annotate.js (on the lightbox surface while a note is picked and one of its pictures is on
screen — `paintPlate` runs every tick — and over an attached picture in `showShot`; `onSave` edits in
place) and by the phone's viewer (`onEdit` opens the app's text sheet); `tools/build_pwa.py`
publishes it as `core/caption-plate.js`.

**Transform (select tool)** — `review-core.js` `xfBox / xfHandles / xfAt / xfStart / xfDrag /
xfSvg / XF_CURSOR / snap15`: handles, hit test, the drag math (move, 8 scale handles, rotate, line
ends / bend) and the selection markup, shared by annotate.js (screen-px overlay: `map` = toScreen,
`u` = 1) and review-draw.js (doc-unit overlay: sizes × doc-per-px). While the rotate knob is
dragged, `D.at` = the pointer: the knob is drawn there with an arm from the pivot (the box centre),
the angle is atan2 about the pivot, so a longer arm turns finer.

**Drawing canvas** (`app/static/review-draw.js`, `SightReviewDraw.open`) — shared by the HTML page
(inlined) and the phone app. Tools: select / transform (`V`), brush, highlighter, arrow, rect,
ellipse, **text**, colour correction (`G`), eraser (Ctrl held = eraser for that stroke). Alt held over a drawing tool (`altCam()`, state `altHeld`,
class `.an-alt` on the lightbox) lets the press through to the viewer (`onDown` returns before `grab`) and
makes the bar / notes panel pointer-inert. The bar (`.dtools`) is built from
`SLOTS`: two slots hold kinds — *Arrows and lines* (`ARROWS`: heads / dash, `line` = shape_kind
"line") and *Shapes* (`SHAPES`: rect / rounded / ellipse, outlined or filled); `pen.arrow` /
`pen.shape` (saved with the pen) pick the kind, `pen.tool` stays the drawing tool key (arrow /
rect / ellipse). A tap on a slot shows its row (`.dfly`, above the bar); a pick, a touch on the
picture, another slot folds it. The rows are `.dfly.rd-panel` (the bars' own look). The *Text*
slot's row is switches (`TEXT_OPTS`: bold, italic, underline, `bgOn`, outline = 6 % of the size,
align cycles; the box (a switch: switched on, it shows its colours `TEXT_COLORS`) and the font
(`FONT_IDS`) use a second row `.dsub` above it — `openSub`) on `pen.text` (also `bg`, `outlineColor`). The Shapes row ends with
*Fill colour* (`fillButton` → `subRow("fill")`): `pen.fill` (null = the line's colour at 0.3, else
that colour at 0.6; the second row: the line's own, then six colours), saved with the pen; recolouring a selection moves a fill only when it
followed the line (saved with the pen, used by a new text); a switch also styles
the text being typed (`edit.it.data`, restored from `edit.before` on cancel; `commitText` compares
`styleOf`) or, with select + texts selected, those texts (copies, one undo step). The Arrows / Shapes
slots do the same with select + arrows / lines or rects / ellipses selected (`groupSel`, `restyleSel`,
`applyVariant`, `setFill`): the choice restyles them and the tool stays select; with nothing of that
kind selected a pick takes the tool as before. While typing,
`mousedown` on the slot / row is prevented so the field keeps the focus (the phone keyboard), and a
resize does not fold the row. `closeFly` hides the row at once and removes it a tick later: the
picking click is still on its way to the host's document handlers, and a detached target reads as
"outside the canvas" (the HTML page then closed an empty new-note draft). The colour is the
`.dcol` circle at the row's end with the colours in its flyout (`useColour`). The trash deletes the selection,
else every item drawn here (one undo step). Ctrl+C / Ctrl+X / Ctrl+V (select tool, exact modifiers via
`ctrlOnly`): `copySel` / `pasteClip` keep copies in the module-level `clipboard` (doc units, shared by
every canvas opened on the page, so a copy crosses frames / pictures); pasted copies get no `id`, no
`note` / `reply` / `ctx` (the host assigns them), `z = ++zc`, offset 20 screen px — 0 for the first paste
after a cut (`clipCut` = the cut objects; not when an undo has put them back) — or moved to the picture's
centre when the clipboard lies wholly outside `vb` (no rescale between pictures of other doc sizes). The
same three as buttons for touch: `.dclip` under the top bar, shown with the select tool and a selection
or a clipboard. Undo keeps whole `items` arrays: a transform drags
*copies* of the selected objects (`stroke.prev` restores on a tap / cancel), never objects an undo
state holds. View: `screen = V.o + Rot(V.r)·diag(V.z·V.m, V.z)·(local − box centre)` (`fwd0` /
`inv` / `pin` keep a local point under a screen point for pinch, wheel, right-drag zoom); two
fingers zoom + pan + turn (snaps to quarters within 6°), the top bar mirrors / fits (no turn
button since 0.33; fit straightens to the nearest quarter, the box size swaps on 90 / 270).
`o.view {rot, mirror}` opens it that way, `o.onView` hears the mirror button (it reports the
host's quarter `viewR` unchanged; a two-finger turn goes back through `onNav`). The text field lives inside the
transformed box (box px = doc / (vb.w / BW)), so it turns and zooms with the picture. Text:
the field opens on pointer *up* (iOS shows the keyboard only from a touch-end gesture), a tap on a
text drawn in this session edits it, a tap elsewhere / Done / Esc commits, empty text removes it;
Sight's text defaults (dark box 0.6, size 24 screen px at the current zoom → doc units).
The bars float over the picture (`.dtop` / `.dbar`, colours from the host's `--rd-bg / --rd-ov /
--rd-fg / --rd-line`, dark by default); fit centres the picture between them when it fits there,
else on the whole screen — unless the host passes `o.fitBox()` (a viewport rect: the picture is
fitted into it with no padding, bars ignored) and `o.nav {z, r, o}` (its own zoom / extra turn /
offset from that fit, opened with; `o.onNav` gets the view back on close, relative to the fit
centre and the quarter turn last reported by `onView`). Gestures: hold (450 ms, touch / pen, ≤ 8 /
4 px) with a tool → `adj`: the stroke it began is aborted, then one axis per hold (the first
10 px), maths in `RC.sizeOpDrag` / `RC.opAfter` (review-core.js, shared with annotate.js's
Ctrl + right-drag `startSizeOp`): a sideways drag sets `SIZE[tool]` as a ratio of what it had (×16 per
view width, clamped to `SIZE_RANGE`), a vertical one `OPAC[tool]` (up = more; 0.05…1, 0.8 × height =
full range; none for the eraser, always size; new items take `OPAC`), preview `.dsize` on the left
("px · %"); with select + a selection, copies are adjusted (x = width key `WKEY[kind]`, y = opacity),
one undo step. When a pinch / pan / right-drag zoom ends (`settleView`, the
player's rule): z < 1 → fit with the turn to the nearest quarter, z < 1.04 straight and < 24 px
from `fitC` → exactly fit; eased .2 s (transform / size), started from the angle nearest the
target so 0° / 360° never spins round; any move clears the ease (`unease`). The wheel stops at fit
and recentres there. Sizes are per tool (`SIZE0` defaults), saved with the pen
(`sight-review:pen` `sizes`, `opac`); a hold on a tool button resets that tool's size and opacity. Two / three touches
down and up within 400 ms, none moved 14 px → undo / redo, the view restored to before (`tap`).
`SightReviewDraw.pinch(g, a, b)` is the two-finger zoom / turn rule, shared with the phone player. A tap on the tool in hand puts it down (`pen.tool = null`, never saved;
each open starts with the last real tool): one finger then calls `o.onScrub({phase, dx, dt, fine})`
if given, else pans; such a finger that comes up within 500 ms having moved ≤ 10 px calls
`o.onTap()` (the phone: play / pause). `o.onTool(tool)` hears a tool taken up / put down;
`handle.live(node)` puts a host node (`.dlive`) in the picture's place (`.dbox.live` hides the
img), `live(null)` takes it out. Video sessions: `o.frameKey` + `o.frames {key: items}` make it multi-frame —
`store` keeps each other frame's `{items, undo, redo}`, `handle.setFrame(key, src, pending)` swaps
them (and the picture, dimmed while pending), `o.onFrames(keys)` reports frames holding drawings,
`o.footer` sits above the tools, `o.onKey(e)` lets the host take keys; Done → `onDone(items,
[{key, items}])`. `open()` returns `{setFrame, close, live, frameKey}`.

**Visibility on the desktop** (annotate.js) — `ctxShown(it)` is the base rule (ctx on screen,
reply not hidden / deleted, its note still exists — a drawing of a deleted note never shows);
`visibleNow` adds the view mode (`viewMode()`, cached per microtask, reset in `afterChange` /
`paintVisibility`): **compose** (the note field focused or filled, a stroke / shape being drawn, a
new text, screenshots or unattached drawings waiting) shows only unattached drawings = a clean
picture for the new note; **pin** (a note clicked — its card or a video / 3D preview frame in it) only that note's; a click on a
screenshot in a note opens it full size and does not pin.
Hover changes nothing on the picture (0.44.3 removed the hover mode and `S.focusNote`; the only state is
`S.pinFocus`). `S.cleanPic` (set by `addNote`) is the clean picture after a note is made: no note's drawings
show until its card is clicked (pinned); compose and pin clear it (`viewMode` / `modeAllows`).
Hit tests, the eraser, selection and "clear on screen" follow `visibleNow`; reports and exports
use `ctxShown` (every drawing on that frame). Cards show the note's own drawings (and each reply's)
over the clean picture / a video frame from a hidden second player (`previewFrame`, per asset). In 3D
the pictures are stills from each view (`view3dPic`, kept per asset / view / camera / hidden meshes / explode, not per shading: a light change
does not re-render them; made with the camera moved and put back; skipped during a drag); `view3dBox` draws the drawings in the host's units.
Preview store (0.113): each video frame / 3D still made for a card (≤ `NP_SIDE` 360 px JPEG) is also PUT to
`/api/review/nprev/<aid>/<key>` (`Library.save_note_preview`, file `thumbs/nprev/<aid>_<size>_<mtime_ns>_<key>.jpg`;
key `f<t.toFixed(3)>` for a frame, `m<cyrb53 of the PIC3 id>` for a still, `[A-Za-z0-9.-]{1,64}`). `pfAsset()` loads
the stored keys (`PF.disk`) once per asset; `previewFrame` / `pumpPF` / `view3dPic` serve a stored one by URL
(`?v=` = the file stamp) and create the hidden player only for a frame that is not stored. A changed source file
makes them stale (dropped by the next listing); asset delete / rename / changed-file cleanups glob
`thumbs/nprev/<aid>_*` too (**not** `thumbs/video`: a finished playback copy deletes every non-scrub `<aid>_*`
there). After a note / reply delete `schedulePrune` runs every live note's `notePreview` / `replyPreview` with
`PF.collect` set (keys only — no seek, no render; hidden replies included; skipped until the player / 3D host /
geometry is up) and POSTs `/prune {keep}`. A PUT carries the listed stamp (`?v=`) and is refused if the file changed
since; the server ignores ids that are not `asset_id()` hex (no glob reaches the prune). An `<img data-np>` that
fails to load (pruned elsewhere) drops the key and makes the picture again (`npMissing`). Stored 3D stills keep
what their key does not cover (lights, live hidden meshes when the view has none, textures / sidecar files) until
the main file changes. Exported margins: only the strips around the frame are filled; `bakeFrame` places the
stamp on the frame (`cv.frameRect`).
Export past the frame (0.113): `composeNative` (2D) widens the picture to `exportExtent` (frame ∪ drawing bounds,
+3 % of the frame's longer side on an overflowing side, capped at 3 frames each way) over `exportBackdrop`
(`sight.annotate.exportBg`: `"auto"` = mean of the frame's outer edge ring, or `#rrggbb`; Export menu). Exports
for the HTML page (`forPage`) draw no drawings, so their pictures stay the bare frame the page maps rows onto.
A note may hold drawings on several frames / views (each row keeps its own ctx): `pendingDrawings`
= loose drawings shown now + every loose one created since `S.openedAt` (any frame / view);
**Note edit mode (0.178):** `S.editId` is the card in edit mode (`editNote` toggles it; it ends when the note is no
longer picked, not writable or gone — checked in `renderPanel`). `renderPanel` rebuilds the list by `innerHTML`, so
`paintNoteEdit` puts the text field back afterwards: the live `textarea.an-nedit[data-ned]` only while it has the focus
(caret kept; `NED.rendering` makes its blur during the rebuild a no-op), else a new one from the note's text. It then
adds `.an-xpic` (× → `removeNotePic(id, picKey)`: `t:` / `vk:` / `pic` delete the note's own non-reply drawings there
plus that caption, `shot:` drops the shot) and the `.an-addf` block (`addFrameToNote`: loose drawings shown now are
attached, 3D ones moved onto the view on screen as `addNote` does; none → `composeView` uploaded into `shots`). A list
`mousedown` keeps the field focused for buttons on the editing card (else its blur-save rebuilds the list between press
and click). Drawing does not drop the pick of the card in edit mode (`beginMark`, reference images). `applyBusy` waits
on the field only while focused.
**Drawing sheets on a still picture (0.179, FORMAT `ctx.pg`):** `S.curPg` is the sheet on screen, honoured only while a
note is picked (`curSheet()`; no pick = main sheet, `null`). `frameNow()` is `{pg: curSheet()}` for image / PSD, so
`ctxShown` / `RC.ctxVisible` hide the other sheets. `noteSheets(n)` lists a note's sheets (main first when it has
drawings there, then by first drawing, caption-only ones, and `S.pgNew` — the empty sheet the edit-mode + just opened,
shown while on screen). `goNote` puts the note's first sheet on; a `.an-nprev[data-pg]` click / its caption row calls
`showSheet`. `ctxNow` gives `{pg}` only in edit mode, and `sheetAttach` (newItem, paste, duplicate) puts drawings made
in a picture's edit mode straight into that note — a loose drawing on a sheet would vanish with the pick. Outside edit
mode, `leaveSheet()` (paste, duplicate, reference images, Shift-lines; `beginMark` unpicks anyway) drops the pick first,
so new drawings land on the main sheet. Export: the cover is the main sheet; each other sheet is a note picture
(`more`, ctx `{pg}`; for the HTML page with no copy — `frameOf` draws it over `R.cover`). compare.js shows main sheets.
**No "note's own frame" (0.47+):** a video note stands on the frames its own drawings are on plus
those with a picture text of it — `RC.noteTimes(data, times, same, fallback)` (shared by annotate.js
`noteFrames`, the phone's `noteTimes`, report.js); the frame it was written on (`ctx.t`, still stored
and still the merge / hold anchor) counts only for a note with neither (`fallback`: markers,
selecting it; reports drop it when the note has attached pictures; Sight's card previews never show it, 0.178). Timeline marks
(annotate `marks()`, phone `markerList`), the card's time, a click on the card, and the reports all
follow it. `notePreview` makes one box per frame in time order (`data-pt`: a click goes there; `.an-fno`
the frame number); `gatherReport` gives the note's first picture as `frame` + `frameCtx` and the rest
as `more [{frame, size, caption, title, text, file, ctx}]` (the note's first: `frameCaption`,
`frameTitle`, `frameText`, `frameFile`; attachments `shotCaptions` / `shotFiles` by shot id — `caption`
= "<title> — <text>" for the PDF, `title` / `text` apart for the page and the ZIP, `file` =
`RC.picFileName(title)`, the page's download / ZIP name) (review.py: PDF after the note's frame; the page's
`frameOf(id)` reads `frameCtx`, `frameOf("<id>|<i>")` the rest). Video labels are
`RC.frameLabel(t, fps)` ("f128 / 0:05+3"), also burned small into the frame's corner (`bakeFrame`).
The lightbox view's **turn / mirror / flip** (index.html `attachViewer`: `turn {rot, mir, mirV}` — `mir` left / right,
`mirV` upside down, `#mirBtn` / `#mirVBtn`, `Shift+M` / `Shift+V`; localStorage `sight.viewTurn` as
`[rot, mir]` or `[rot, mir, 1]` with `mirV`, so older entries load unflipped; newest 500 files) is a CSS prefix
`rotate(rot) scale(mir ? -1 : 1, mirV ? -1 : 1)` about the picture's centre `pivot()` = window centre + `vs.pan` on the
media and on annotate's layer root (`geom().turn`); `unturn(x, y)` (rotate back, then flip x / y) maps the pointer back, so
annotate's `local(e)` / `toDoc` work in the unturned frame. `vs.pan` is a screen-space offset of the picture centre (a pan
adds the raw pointer delta; `zoomAt` moves the pivot `C' = m − k·(m − C)`). Doc units never change.
