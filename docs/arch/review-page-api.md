# Architecture — Annotations: HTML reviewer page, rendering, input, review API

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Annotations / review (lightbox) — reviewer page, rendering, input, API

**HTML reviewer page** (`review._HTML_TEMPLATE`, built by `build_html(report, pkg)` or, for a sequence,
`build_html_all([(report, pkg)…], app_version, title)`) — data block `{clips: [{report, package, edits?}], bundle?, copy?}`
(`bundle` = `{id, exported_at, app, title}`, only with 2+ clips; one clip → a plain one-clip page). **Several clips**:
the script works on the shown clip through page-wide variables (`R`, `PKG`, `KEY`, `rows`, `E`, `M`, `VEC`,
`noteById`, `exported`, `MEDIA_NAME`, `VIEW_KEY`, `drafts`, `openReply`, `newOpen`) that `useClip(i)` points at
`CL[i]` (stashing the shown clip's `E` / drafts / open fields back first); `switchClip` = `useClip` + `header()`
(clears and redraws) + `render()`; listeners are bound once. Per-clip storage key: one clip
`sight-review:<asset id>:<exported_at>[:copy]` (unchanged since before 0.76), several
`sight-review:<bundle id>:<asset id>[:copy]`. `changes()` sums all clips (`changesOf(E)` = new notes + reply entries);
*Download reply* = a plain package (one clip) or a bundle with the page's `bundle.id` of the changed clips
(`replyPackage(c)` per clip); `#dlclip` in the clip's details = that clip's plain package (Sight < 0.75).
`←` / `→` switch clips via `SightCaptionPlate.runHotkeys` (keys.js exposed by `plate_js`), skipped in text fields
and while `.zoom` / `.draw` / `.pick` / a `.gate` is up. The report
comes from `gatherReport(true)`: **clean** pictures (no drawings burned in) — `cover` (images /
PSD, ≤2000 px) + `coverSize`, per note `frame` (video frame ≤1600 px, or the 3D view capture) +
`size`, reply `id`s, and `media: {kind: image|video|model3d, w, h, fps}`; picture notes get no
frame of their own (the page shows the cover with the note's drawings). The PDF uses
`gatherReport(false)` and still burns drawings in. The page draws the package's drawing rows with
review-core as an SVG overlay (`.ov`, `viewBox` in doc units: `0 0 w h` for pictures / video —
frames are the whole media scaled; `-500·a -500 1000·a 1000` for 3D, a = frame aspect). Frames
(`frameOf(key)`): `"cover"` = every drawing (the page shows the cover itself clean — gallery
entry `clean: true` — the drawings are on the note pictures); a note id = picture notes: the cover filtered by
`data.note`; video / 3D: everything `ctxVisible` at the note's first picture (`frameCtx`; an older
report: its `ctx`); `"<id>|<i>"` its i-th `more` picture. **Viewer** (`zoom(group, k)`): `GAL` is
rebuilt by `renderList` — the cover's group, then one group per listed note (`curG` while its card
is built; `galAdd(entry)` returns the click handler): its frames, shots, then each reply's drawings
(per frame key, `noteFrameKeys`) and shots. Left / right walks a group, up / down the groups; the
step is the phone viewer's strip slide (WAAPI, `SLIDE_MS` / `SLIDE_WAIT`); floating `.zfab` Back /
pencil (`drawTarget`: cover → new note, any note picture → `startReply(id, frameKey)`, a shot →
`replyFlat`); the plate is caption-plate.js (`SightCaptionPlate`, review.py `plate_js`), the
picture's text from the note row's `captions` (`picOfEntry`). A reply draft may be drawn on any of
the note's frame keys (`drawFrames`). Its drawing canvas
(`drawSheet`) edits items in the same doc units, on the clean picture (`base: []`) for a new note
or reply, and opens turned / mirrored as last left (localStorage `sight-review:view:<asset id>`); drafts keep `{frame, items}`; sending turns them
into rows in `E.rows` (localStorage) with `data.note`, `data.reply` (a reply) and the frame's ctx
(`drawCtx`: video `{t, hold}` of the note, 3D `{vk, cam}`); a new note drawn on a frame takes that
note's whole ctx. *Download reply* merges `E.rows` like any other row (`RC.mergeRows`). *Download page* (`downloadPage`)
writes the page back: `ORIG` (the page's markup, captured before any script ran) with the data block replaced by
`{clips: [{report, package, edits}], bundle?, copy}`; the copy starts from each clip's `edits` and keeps its own localStorage keys (`D.copy`). Drawing on
an attachment is flattened into a new JPEG attachment (`drawFlat`): attachments have no doc space.

**Rendering** — every object becomes primitives (`primsOf`) that both the SVG overlay (`primSvg`) and
the canvas compositor (`primCanvas`, screenshots and PDF frames) draw, so they match. The overlay is
two SVGs in the viewer's surface (`.view` wrap or `#light3d`): `an-doc` (viewBox = the visible doc
rect) and `an-ui` (screen px: selection, handles, marquee, brush cursor, region). Brush/pencil are
filled outlines from per-point radii (pressure, or a taper for mouse strokes); the highlighter is a
stroked path.

**Input** — capture-phase listeners on the surface take left-button / pen gestures before the
viewer's own pan/scrub/play/orbit handlers (`stopImmediatePropagation`); middle/right and, in 3D,
select-tool drags on empty space pass through. `pointerType === "pen"` strokes store pressure;
`buttons & 32` (pen eraser end) erases. Keys: `annot.onKey(e)` runs first in the document keydown
handler while the lightbox is open (A / Shift+A toggle is in index.html: plain A in 3D flies the
camera).
The hotkeys are one table, `keyTable()` in annotate.js: rows `[combo, handler, label, group]`. `runHotkeys`
runs it and the "?" help overlay (`openHelp`, toolbar button + Shift+/) is rendered from the same rows, so
a new shortcut = a new row with a label (rows without one are not listed). While the overlay is open it owns
the keyboard: index.html's keydown handler hands every key to `annot.onKey` first (`annot.helpOpen()`) and
returns; only Esc / ? close it. The overlay is a key-help.js `.kh` backdrop (`buildKeyHelp`) inside `.light` that
swallows pointer, wheel and touch events. The other modes' "?" lists (lightbox picture / PSD / video / sequence /
3D, compare — `cmp.helpGroups()`, library and board) are written by hand in index.html (`lightHelpGroups`,
`browserHelpGroups`, `openModeHelp`) and shown with `showKeyHelp` (one `.kh-fixed` overlay on `<body>`, modal via
`keyHelpOpen()` / `onKeyHelpKey` at the top of the keydown handler): a new or changed lightbox / compare / library
shortcut must be added to those rows too. The top bars carry no hint line (0.175; `#lightHint` / `.cmp-hint` stay empty as spacers). The compare bar's right end
(mode ▾, notes, eye, ✎, mirror, flip, guides, ◱, ?, ✕) mirrors the lightbox's in order, gap and padding, so a mode switch
moves no icon — keep both in step (r0_compare_e2e measures them from each bar's right edge). `.light.an-panel-on` sets `--an-right: 320px`; bars centred on the lightbox width
(`#v3dShade`, `#v3dAnim`) subtract it so they centre on the visible strip (left of the notes panel).

**Host hooks** — `createAnnotator(host)` gets `api, putSetting, registerAutoClose, toast, getV3D,
setV3D, openAsset, onModeChange`. The lightbox calls `mount` / `unmount`, `setAsset(a)` (before
`fillStage`), the 2D viewer (viewers/view2d.js) calls `bind(viewer)` (→ `bind2d({wrap, media, isVid, geom, unturn})`;
the board and compare still call `bind2d` with their own view objects) + `viewChanged()` from
`apply()`, the 3D viewer (viewers/model3d.js `boot3d`) calls `bindAnnot3d` → `bind({kind: "model3d", surface, aid,
host, getCam, setCam, capture, annotating, …})` → `bind3d(…)` after the explode rig, animator and mesh inspector exist (note stills need them);
`bind3d` paints the notes panel the same way `bind2d` does (3D drawing previews need the stills —
`load()` often finished while `S.b3` was still null). `capture()` renders and returns the WebGL
canvas in the same task (no preserveDrawingBuffer needed). The camera rig has `getView()` /
`setView()` for this.

**Review API** — `POST /api/review/shots` (raw PNG/JPEG body → `{id, url}`), `GET
/api/review/shots/{id}`, `POST /api/review/export/pdf` (client sends notes + JPEG data URLs; server
lays out HTML with PyMuPDF `Story`, which brings fallback fonts for Cyrillic/CJK), `POST
/api/review/export/package` (server builds the `.srev` JSON from the rows + shots; legacy `.sightreview` files still import),
`POST /api/review/export/zip` (`gatherReport(false, true)` — every picture note gets its own
picture — → `review.build_zip`: a folder per note with its pictures under their `file` names, extension
from the bytes, and "Note NN.txt"), `POST /api/review/export/html` (the page's report: clean pictures + `coverSize` / `media`, see
"HTML reviewer page"; the page embeds the report and the package, see `review.build_html`),
`POST /api/review/export/html-all` (`{reports, author}` like `pdf-all` → per report the asset's package →
`review.build_html_all`; a report whose asset is missing / repeated is dropped, none left → 404), `POST /api/review/import` (raw file body → `review.import_review_file`, the one import
function the tests call too; asset matched by id, then the asset holding most of its row ids, else name+size, else
name+kind; 404 `{missing}` if no match). A bundle answers 200 `{ok, bundle, id, author, results}`, one result per
package (`import_package`'s, or `{ok: false, error}` / `{duplicate: n}` when two packages match one local file),
each committed on its own. Import **merges**
(`Library.import_annotations`, one transaction, rolled back on a malformed row): rows keep their
ids (an id that already belongs to another asset gets a stable derived one), the later **content
stamp** wins (`_content_at`: a note's `data.edited_at`, else `data.created`; a drawing's
`updated_at`), a local delete beats an incoming row not edited after it, package `deleted`
tombstones delete rows not edited since, a note's replies are always unioned by id
(`merge_replies`; deleted replies stay as tombstones) and its open/done state goes by
`data.status_at`; a status row's `history` is unioned (`merge_history`). So a reply or a resolve never makes a stale copy of a note's text win, and never
revives a deleted note. annotate.js sets `edited_at` on text / screenshot edits and `status_at`
on resolve. The import route matches the asset by package id, then the asset already holding most
of the package's row ids (`asset_holding_annotations`), then name+size / kind. Shots keep their ids
(`put_shot`; a non-hex id becomes a content hash and `data.shots` is remapped).
`GET /api/assets/{id}/versions` (`Library.asset_versions` / `version_key`: same folder, same name
once the last v/ver/version/rev/r + digits token is cut out), `PUT /api/assets/{id}/review-status`.
`GET /api/assets` takes `review=open|review|changes|approved` and returns `review` / `open_notes`
per item (subqueries `_REVIEW_SQL` / `_OPEN_NOTES_SQL`); `/api/state` counts carry `review_*`.
