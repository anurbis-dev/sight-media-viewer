# Architecture — Sequence, dictation, compare

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Sequence, dictation, compare

**Sequence** (index.html, `openSequence` … `bindSeqBar`) — selected videos played back to back in the
lightbox. `light.seq = {list, i, durs, loop, buf, pendT, pendPlay}`; every clip is shown through the
ordinary `showInLight`, so annotate.js's `setAsset` brings that clip's own notes / fps (nothing is merged,
FORMAT.md `t:` keys stay local). `showInLight` follows the clip by id and ends the sequence for any file
not in it. The next clip is preloaded in a hidden muted `<video class="seq-buf">` inside `.light`
(`seqPreload`); on `ended` `seqAdvance` passes it to `showInLight(a, {adopt})` → `attachViewer`, which
puts it in the place of the element it would have made **in the same task** (so it never leaves the
document and keeps its decoded first frame) and does not reset its `src` (`startVideoCache(…, keep)`).
Gotcha: `<video … />` in the stage markup is not self-closing — the HUD is parsed as its child, so the
adopted element takes the made one's children. Non-adopted moves (`seqGo`: jumps, frame steps across a
cut, scrubbing the bar into another clip) land via `pendT` (< 0 = from the end) / `pendPlay` in
`seqOnReady`, called from the viewer's `onReady`; `autoplay` is turned off for a jump that lands paused.
annotate.js's `stepFrame` calls `host.seqEdge(n, fd)` past either end of a clip. `light.vctl` exposes
the viewer's `seekVideo / beginScrub / endScrub` for the sequence bar. Drags through the sequence (the bar, and the
picture scrub — handed over by attachViewer's `scrub.begin` once it starts, `seqScrubBegin`, on window listeners
because the stage and the element holding the pointer are replaced at each cut; the viewer-input gesture stays
claimed with no-op `to` / `end` until release, so destroying that viewer at a cut does not end it) go through `seqDragTo(drag, T)`. Every non-adopted
`seqGo` holds the frame on screen as a canvas over `.light-stage` (`seqHold`) until the new clip presents its
frame (`seqReleaseHold` from `seqOnReady`, 1.5 s cap). Marks: `s.marks[k]` = `[{t, note}]` — the clip on
screen reports annotate.js's own `marks()` through `host.marksChanged` (called by `renderMarks`); other clips
are read from `/api/annotations` (`seqLoadMarks`, an approximation: drawings' `ctx.t`, notes' caption frames),
re-read when the player leaves them. `jumpMarker` with no marker left asks `host.seqMarker(dir)`. Playability:
`seqProbe` loads each other clip's metadata once (hidden `<video preload=metadata>`) and POSTs a playback copy
only for those without a picture — never for all (`start_playback_copy` transcodes anything without a copy).
Touch selection mode (`state.touchSelect`, long-press) — see RECENT 0.66.0.
Stills (0.195): `seqable` (video, image, PSD) / `seqIsStill`. A still has no player and no `light.video`: its clock is
`light.seqPic = {t, at, play, raf}` (`seqPicSet` / `seqPicTick` / `seqPicToggle`; `seqPlaying()` covers both kinds),
`s.durs[k]` = `seqStillSec()` (theme `seqStillSec`, `seqStillSecChanged` on the slider). `showInLight` stops the
clock first, then a still consumes `pendT` / `pendPlay` itself right after `fillStage` (default: play from 0, as a
video autoplays); `seqGo` to a still makes no hold and no preload (`seqPreload` skips a still next). Space and the
view2d click (`host.seqTap`) toggle it; `seqPicTick` pauses it while `annot.isOn()`. Marks: a still's rows give one
mark at t 0 (also for the still on screen, re-read 1.2 s after `marksChanged`). `seqProbe` skips stills (never
`convertForPlayback` an image). Library rule unchanged: the Sequence button / Space need 2+ videos (`seqSelN`) — the
selection's pictures then play in place; stills alone come from the right-click menu or the mode menu.

**Dictation engines** (`dictation.js`): `webspeech` (browser, default) and `service` (the user's own
OpenAI-compatible speech-to-text endpoint) — chosen by the UI setting `sight.dictation.engine` (Settings → Dictation;
annotate.js passes `getEngine`). `service` records one phrase per MediaRecorder (an AnalyserNode RMS gate: 0.7 s of
quiet after ≥ 0.25 s of voice, or 20 s) and POSTs it to `/api/stt/transcribe?lang=xx` (no `lang` = detect).
Server: `app/stt.py` `SttService` — `{url, model, key}` only in `<SIGHT_HOME>/stt.json` (0600; the key never goes
back to the page; a new URL drops the key), set by `PUT /api/stt/config` (JSON only), stdlib multipart POST
(`file`, `model`, `language`?, Bearer key if any, no redirects); errors → `{error: not-set|bad-key|rate|offline|failed}`
→ the mic's toasts. Each mic has a language chip (tap = the other of the two recent languages, Alt+Shift+M).

**Annotating in compare** (index.html `cmpAnnot`) — a second `createAnnotator` instance mounted on the compare
overlay (`host.onOpen` → `mount(C.el)`); compare reports the selected layer's viewer when its surface node or its
file changes (`host.onView({asset, wrap, media, isVid, geom, unturn, layerHost})`: wrap is the pointer surface
(Stack → `.cmp-box`, tiles → `.cmp-cell`); `layerHost` is that layer's `.cmp-ly` so the annotator's `.an-layer`
sits inside the swipe clip-path; `geom` is object-fit: contain inside the media element's box). Other visible
layers paint their drawings with review-core into `.cmp-draws` on their own `.cmp-ly` (`paintDraws`, the same
clip-path). Hiding a layer, or Over / Difference,
keeps that element, so `onView` is not called again. `setAsset` runs only when the file changes and removes any
`.an-layer`; `bind2d` keeps the layer when that same wrap still holds it (`layerHost` is the parent). `onPlaced` → `viewChanged`; `onTime` / `host.videoTime` (`cmp.selTime` = `C.T` minus the layer's offset) → `followPlayhead` so drawings follow the playhead during a Ctrl-snap, not mouseup. The compare runs every clip on one clock, so the annotator
must not drive the element: annotate.js goes through `vidPause` / `vidSeek`, which use `host.pauseVideo` /
`host.seekVideo` when present (→ `cmp.pause()` / `cmp.seekLayer(sel, t)`). New notes get `host.noteExtra()`
= `{compare: cmp.session()}` (FORMAT.md `compare`); a note card with it shows a button when the host has
`openCompareSession` (the lightbox's annotator — not the compare's own). `compareFromContext` asks
`latestCompareSession(focus)` before the file's versions. Keys while compare is open: the annotator's (when on)
→ `A` → compare's. On close, a lightbox underneath is reloaded if anything was annotated (its notes are stale).
The viewer's mode menu (index.html `paintModes(box, files, mode, ctx)` / `vmodeRows`, since 0.168): ONE drop-down
(`.vm-anchor` > `.vm-btn` + `.top-pop.vm-pop`) painted into the lightbox's `#lightModes` (`paintLightModes`, from
`paintCmpBtn`, which every set change still calls) and the compare's `.cmp-modes` (`host.paintModes`). It is always
shown; rows that can't be used are disabled with a reason (`vmodeRows`). A pick runs `switchViewMode` (or
`compareFromContext` for *Compare versions*). A compare host WITH `paintModes` hides its own ⧉ `.cmp-lbtn`; one
without (the Coreline host) keeps it. The compare bar's click listener returns when `C` is null: a menu pick inside
the bar can close the comparison before the click bubbles there. Esc / an outside press close the menu (window /
document capture listeners). The bars are `container-type: inline-size`; under 620 px the button drops its label.
Library files dropped on the viewer (0.171): `bindViewerDrop(el)` on the `.light` wrap and the compare overlay
(`host.onOpen`) takes any `application/x-sight-ids` drop over the whole viewer → `viewerDropIds(ids)`: compare open →
`cmp.add(ids)` (new layers), a sequence → `seqAppend` (videos appended to `light.seq.list` / `durs` / `marks`, pictures
to `light.cmpStack`), else `addToCompareStack` (the set). The annotators' `onRefDrop` runs first on the surface: while
annotating it makes reference images; otherwise it calls `host.dropForCompare` → `viewerDropIds` and stops propagation.
Compare's size limit: `compare.js` `CMP_LIMIT` / `cmpFit(list, have)` (8 video "decoders", >2.5 MP counts 2; 400 MP of
stills; 16 layers; one file always fits an empty compare), applied in `open()` (focus first, rest cut + toast), `add()`
and the "+ Add" menu; `vmodeRows` warns in the Compare row. Sequence has no cap: one clip is decoded (+ one preload);
its clip mark reads go through `seqQueueMarks` (4 at a time) and `seqProbe` resumes on appended clips (`s.probed`).
`cmp.open(ids, focus, session, { layout })` opens in a layout without saving it as the preference (`C.pBase`), as a
note session does — the library's one `#viewSelBtn` / `#tsView` (`selViewMode`, `viewSelection`: 2+ videos → Sequence,
else 2+ stills → Compare as Tiles) uses it.
`host.passThrough(e)` (→ `cmp.wantsPress`: Stack with Swipe on, Alt+left or a touch / pen press within 24 px of a split) makes
the annotator's capture `onDown` leave the press to compare (whose Alt+left pans only when not annotating). While
annotating an Alt+left press is a plain press there (a split within 10 px moves, elsewhere a scrub / click) — there is no
"nearest split at any distance" any more (0.176).
`host.captureView(dpr)` (→ `cmp.captureView`) paints the screenshot: the Stack box or whole stage from the media
elements' boxes, the layers' `clip-path: inset()` regions, `mix-blend-mode: difference` as canvas
`difference`, an opaque Stack layer as a black fill under it, a See-through `.out` layer skipped, split lines and labels; `{cv, ox, oy}` places the annotated surface in it
(`composeView` draws the drawings there; an area capture offsets its rect).

**Compare** (`compare.js`, `createCompare(host)`) — a fixed overlay above the lightbox (z 60).
The layer chips live in the **layers panel** (`.cmp-lpan`, also class `.v3d-panel` = Sight's lightbox panel; inside
`.cmp-foot`, absolute above it; `host.panScroll` middle-drag), a vertical list (reorder by vertical halves), toggled by
`.cmp-lpb` at the left of `.cmp-tl` — the row stays with stills (`.novid` hides the rest); open state = pref `P.lpan`.
Chips are `touch-action: pan-y` (the list scrolls on touch); a held chip cancels `touchmove` so the reorder keeps the
finger. Timeline lanes: a row each (`LANE_TOP` / `LANE_PITCH`), the track grows to `LANE_ROWS` rows, then `.cmp-spans`
scrolls (no scrollbar: it would narrow the lanes against the playhead; `.up` / `.dn` fades); marks sit in `.cmp-mks` over
it (pointer-events only on the marks). On touch with overflow, a track drag that starts vertical scrolls the lanes.
Every layer's media is placed in the frame layer's frame (`frameLayer()` = the first visible chip; there is
no separate reference layer since 0.114 — a fresh open moves the focus file to the front) (`object-fit: contain`, shared
zoom / pan as doc-normalised centre + zoom over fit). Layouts: `stack` / `grid` / `row` / `col` (`P.layout`);
Stack has two options, `P.swipe` and `P.blend` (`swiping()` / `diffOn()`; the bar hides Swipe, the split
direction and Over / Difference outside Stack, and cells never blend). Stack (0.116, as Open RV): one stack, DOM bottom → top = chips last → first (first chip on top), the bottom
layer `.base`; Difference puts `mix-blend-mode: difference` on every layer but the bottom one (each against
everything below it = the difference of the whole visible stack). Swipe only cuts: layer i (`data-i`, all but
the bottom) gets `clip-path: inset` keeping the view up to `C.splits[i]` (an RV wipe), so region i shows layer
i over every layer below it (in Difference: the difference of layers i..n-1); without Swipe nothing is cut
(`C.splits` is kept for when Swipe comes back); names: the top layer's (Over) or all, top first (Difference); a press selects the top layer
(Over) or keeps the selection (Difference). A stored layout `"swipe"` (prefs before 0.112, notes) reads as
Stack + Swipe (`readLayout`); `session()` writes `"swipe"` / `"stack"` for Stack with Swipe on / off. There is
no Fit button (double-click / `F`); the selected layer uses the lightbox's per-file turn / mirror (`loadTurn` /
`saveTurn`, `#mirBtn` / `#mirVBtn`, `Shift+M` / `Shift+V`; `geom().turn` / `unturn` as in the viewer) and the
same guides overlay (`guides.js` rebound onto the compare bar while it is open). `build()` runs only when the layout, Swipe, the chip order or the set of layers changes (`structureKey`);
it moves each layer's media node (`ensurePrimary`) instead of dropping its `src` (the Stack DOM is the same order — chips reversed — with Swipe on or off; `applyLook` marks the bottom, the cut `data-i` layers and the blend), and ends any fast start. Hide / show and Over / Difference go
through `applyLook` (class `off` is `display: none`, blend is `mix-blend-mode` on the layer). Hidden videos stay loaded
and paused; showing one sets `_catch` so the next tick seeks it onto the clock. Stack layers sit in `.cmp-stack`
(`isolation: isolate`) so the blend group does not paint a sibling overlay twice; each layer's drawings live
inside `.cmp-ly` (`.an-layer` on the selected one, `.cmp-draws` on the others) and take that layer's swipe
`clip-path` / Difference blend.
Each `.cmp-ly` is `isolation: isolate`: the scrub proxy is `z-index: 2` so it paints over its own file, and that context keeps it inside the layer. The bottom layer stays unclipped; without the context its proxy joined the box and covered the other regions, so a swipe drag showed only the bottom layer. The same context keeps a lower layer's proxy under the layers above it in a Stack without Swipe. Video: `C.T` is a wall-clock timeline;
layer local time = T − start/fps; `syncVideos()` holds the clock
(`C.wait`) while any in-span clip is seeking / not ready / > 0.3 s off, then resumes all together (small drift: playbackRate);
never seek towards a running clock. **Fast start** (0.116, `bridge()` / `aimFull()` / `endBridge()`, `l.br`): a jump while playing (clip in span, full element seeking / queued / > 0.3 s off) plays the clip's scrub copy at once while the full element seeks to `local + lead` (lead from the measured `l.seekCost`, ×1.5 per miss) and waits there paused; when the clock reaches the target it plays and, once on the clock past the target, the copy is hidden and its decoder dropped. Not for clips without a copy (< 3 s, still encoding) or within 0.5 s of their end. `settleScrub` skips a layer in a bridge; a drag start, `build()`, leaving the span or stopping ends it. `scrubEnd` keeps the copies armed by the press while playing (bridge() drops an unused one). Measured on 1080p GOP-250 ×3 in headless Edge: the clock moves 70–190 ms after a click (was 490–760 ms). Clips outside their span pause, parked on their edge frame (frame 0 / the last; `syncVideos` seeks an
element that is not there, e.g. after `build()` or a jump), drawn at full strength. Stack layers are opaque
(`.cmp-box:not(.thru) .cmp-ly { background: #000 }`), so a smaller picture, alpha or an ended clip never shows
the layer below; **See-through** (`P.thru`, a pref, not in notes; `T`) puts `.thru` on the box: alpha / empty
space show through and an `.out` clip is cut away (`clip-path: inset(50%)`, never opacity: `.out` is toggled mid-drag too). Compare `<video>` elements
use `clip-path: inset(0)` so Windows does not promote them to hardware overlays. A timeline drag shows
each visible clip's scrub proxy when that copy can; a hidden clip is not armed, and while it stays hidden its proxy is marked `hidden` and drops `src` (a decoding proxy under `display: none` holds a hardware decoder, and an empty proxy left visible would cover the file when the layer is shown). Until a proxy can show, that clip's full file is still seeked (one in flight); the release seeks every visible clip once (a clip the playhead has left goes to its last frame, one it has not reached goes to its first). A hidden clip is not seeked and does not hold the clock. On a visible layer the proxy stays until that frame is presented. `SlidingVideoCache` holds one RAM window per file, budget split evenly (`focus_many`). Keys go through `cmp.onKey` first while it is
open and do not reach the library / lightbox. The stage's layout class is `lay-<layout>` (a bare `row` is the
sidebar's menu-row class and collapses the stage). Stage input goes through `viewer-input.js` `attachViewerInput(stage, …)`
(`C.input`, destroyed in `close`): the module owns the press / click / drag decision (4 px; the click: `instantClick`
— play / pause on the release, a second click within 250 ms calls it again to undo, then the dblclick fits; the video
viewer uses it too — `dropClick()` ends that window), Shift-fine, pointer capture (retaken ≤ 3× on `lostpointercapture`), window up / cancel
fallbacks, the touch map and the pinch (its only capture-phase listeners: a second finger stops propagation, ends the
first finger's gesture and calls `abortOthers` — the annotator's `abortGesture`, a timeline scrub). Callbacks are
incremental: `pan(dx, dy)` CSS px, `zoom(factor, clientX, clientY)` about a point; `scrub.to(frac)` is cumulative from
the drag start. A mode's own drag is a `claim` (compare: a split within 10 px, finger / pen 24 px, `splitNear`;
Alt+left → `"pan"`). The picture scrub shares `scrubBegin` / `scrubTo` / `scrubEnd` with the timeline's own
`startScrub` (`C.scrub`, proxies, `queueRelease`); right = zoom (`zoomAt`, the viewer's zoom settings), middle / Alt = pan, two touches = pinch. Shift rebases a drag
and slows it (scrub / track ×0.1, zoom / pan ×0.2, offset 6 px → 30 px per frame; once Shift has been used, the timeline drag stays relative). The compare annotator has
`readPanel` on, with `notesBtn` / `eyeBtn` pointing at the compare bar's own buttons; drawings stay on show
while watching (the eye, `Shift+H`) as in the lightbox, on every layer that has them at the playhead. It binds the selected layer
on `onView` (a hide or a blend restyle does not call it), drawing or not. A leftover `C.scrub` from a lost
pointer is dropped on the next press; a focused field that is not a visible input in the overlay is blurred so
keys reach compare. A middle / right press does not select a
layer (`claim` only on button 0): selecting did rebind the annotator and left a second copy of the drawings, and the
brush circle stuck because the stage holds the pointer. `trackHover` follows it from window `pointermove`. Shift+click
in annotate.js draws a straight line from that tool's last point when the gap is at least 3 screen px (a zoomed-in click is a small document distance). A line or arrow click that is too short to keep still stores that point. A note added while comparing uploads `captureView`
(the whole comparison) as its picture; the card then does not also show the selected file's frame. The note's frame and file are the ones when that picture is taken; if the selected layer changes before the upload finishes, the note is not filed.
**Shift-fine rule (every viewer):** Shift held slows a drag — scrub ×0.1 (`FINE_SCRUB`), pan / zoom ×0.2 (`FINE`,
`zoomFactorDrag(…, fine)`, `zoomFactorWheel(…, fine)`) — in the lightbox, compare, the board, 3D dolly and the text
viewer; a change of Shift mid-drag rebases (incremental code needs nothing; anchored code counts that move at the old
speed, then re-anchors; Shift held at the press is recorded as `fine` there). Exceptions: a Shift+right press anywhere
on the full-screen mesh-model canvas turns the lights (splats / the inspector viewer have no such handler); the board's
plain wheel pans (Shift turns it sideways, the browser's way); board item moves / resize / crop / rotate and the marquee
keep their own Shift meanings; the 3D orbit / OrbitControls pan and the text viewer's native scroll are not slowed.
Exports land in `~/Downloads` (else `<SIGHT_HOME>/exports`) and are revealed in the file manager.
