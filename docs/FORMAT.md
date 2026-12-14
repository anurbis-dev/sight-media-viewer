# Review format — `sight-review`, version 1

The data contract shared by Sight, the HTML reviewer page, the mobile app (docs/PLAN-mobile.md)
and the owner's tracker. Sight stores the same rows in its `annotations` table; a `.srev` file is
those rows plus the media's identity and the pictures. Code that reads or writes this data:
`app/review.py` (`build_package`, `parse_package`, `build_bundle`, `parse_review_file`), `app/library.py` (`import_annotations` and
friends — the reference merge), `app/static/review-core.js` (rendering + the JS port of the merge),
`app/static/annotate.js` (Sight's editor), `mobile/js/model.js` (the phone app: every row it
writes, the package it builds / merges).

> Rows with `scope='board'` (`board_id`, drawings and notes made on a Canvas board, Sight 0.63+) use the
> same row shapes but live only in the library database: they have no asset, are never written to a `.srev`
> / HTML page / PDF, and are not read by import.
> A board note's `ctx` is `{bv: {x, y, w, h}}` (Sight 0.73+): the board rectangle on screen when it was written
> (world units), used to fly the camera back there; board drawings have no `ctx`.

## Rules for changing the format

- `version` is **1**. Adding an optional field is not a version change: every reader ignores
  fields it does not know and keeps them when it rewrites a row (Sight stores `data` as is).
- Bump `version` only when an older reader would *misread* a file (a field changes meaning, a
  required field goes away). Sight refuses packages with a newer version ("made by a newer Sight").
- Any change to the merge rules is made in `Library.import_annotations` **and** `mergeRows` in
  `review-core.js` together; `tests/test_merge_parity.py` runs both on
  `tests/fixtures/merge_cases.json` (add a case for the new rule).
- Every new field gets a line here, with what older clients do with it.

## Conventions

- **Ids**: 16 lower-case hex chars (64 random bits), made by the client that creates the thing —
  rows, replies, status events, shots and 3D view keys. A client never re-uses an id for something
  else, so the same id is the same object on every machine.
- **Stamps**: integer milliseconds since the Unix epoch (`Date.now()`). Missing / `0` / not a number
  reads as 0. Clock skew between machines decides ties; accepted.
- **Doc units** (all drawing geometry): image / video / PSD → pixels of the media at native size,
  origin top-left. 3D → the viewer's screen space normalised to **1000 units high**, origin at the
  centre, y down (the perspective camera keeps its vertical fov, so this holds at any window
  size). Line widths and sizes are doc units too (the editor converts its screen-px tool sizes on
  creation).
- Colours are CSS hex strings (`#rrggbb`); opacities 0…1.

## Package (`.srev`, legacy `.sightreview`)

UTF-8 JSON (a BOM is accepted on import).

| Key | Type | |
|-----|------|--|
| `format` | `"sight-review"` | required; import checks this, not the file extension |
| `version` | `1` | required |
| `app` | string | who wrote it, e.g. `"Sight 0.20.0"`, `"Sight 0.20.0 (web reply)"`, `"Sight Review 0.23.0 (phone)"` |
| `exported_at` | stamp | |
| `author` | string | the sender's reviewer name |
| `asset` | object | media identity, see below; required |
| `annotations` | array of rows | required |
| `deleted` | `[{id, deleted_at}]` | tombstones of rows deleted on the sending side (since 0.17; older Sight ignores it) |
| `shots` | `{shotId: dataURL}` | pictures referenced by notes / replies (`data:image/jpeg;base64,…` or PNG) |

## Bundle (`.srev` too) — several clips in one file

A sequence's review (Sight 0.75+): an envelope around complete packages, one per clip. Every package in it is
exactly a package as above (its own `asset`, `annotations`, `deleted`, `shots`) and merges by the same rules.

| Key | Type | |
|-----|------|--|
| `format` | `"sight-review-bundle"` | required; import tells a bundle from a package by this, not by the extension |
| `version` | `1` | required; a newer one is refused ("made by a newer Sight") |
| `id` | string | a random bundle id (16 hex), made by the exporter; the HTML page's storage key and the phone's group key use it, and a reply bundle keeps it |
| `app`, `exported_at`, `author` | | as in a package |
| `title` | string | optional, e.g. `"Sequence review — 3 clips"` |
| `packages` | array of packages | required, at least one; in clip order; one asset at most once |

- A bundle with one package is legal; an empty one is an error ("holds no clips").
- An inner package that fails a package's checks (format, version, `asset`, `annotations`) is reported for that
  clip only; the others are imported. Each package is committed on its own (no rollback across packages).
- Two packages that match the same local file (for example by name + size) import once: the later one is
  reported as "same file as clip N".
- Clips are in the bundle when they have notes **or** tombstones (deletes since the last send must still travel).
  Board rows are never in a bundle.
- The phone app (0.77+) opens a bundle as one group of reviews and replies with a bundle of the clips
  changed there, keeping the bundle's `id`.
- Older Sight (< 0.75) and older phone apps reject a bundle as "Not a Sight review file". A one-clip reply from
  the HTML page stays a plain package for that reason.

### Asset identity

`asset = {id, name, path, ext, kind, size, mtime, width, height, duration}` — `id` is Sight's
asset id (a hash of the file's path on the exporting machine; the phone app writes its own key, a
hash of name + size, with `path` = the name, unless the review came from Sight), `kind` is `image` | `video` |
`audio` | `model3d` | …, `ext` like `.png`, `size` in bytes, `width` / `height` in pixels (null
when unknown), `duration` in seconds.

Import finds the media in this order: the same `id` (same path), then the asset that already holds
most of the package's row ids (an earlier import of the same review), then the same `name` +
`size`, then the same `name` + `kind`. No match → the user is told which file is missing.

**Versions** are not listed in the package. Sight finds them itself: files in the same folder
whose names only differ in the last `v` / `ver` / `version` / `rev` / `r` + digits token
(`Library.asset_versions` / `version_key`; images, PSD, video). A note copied from the previous
version carries `data.from` (below).

## Rows

One row per object; the same shape in the package and (plus Sight-only columns) in the table.

| Key | |
|-----|--|
| `id` | row id |
| `kind` | `note` · `stroke` · `shape` · `text` · `pin` · `image` · `grade` · `status` |
| `shape_kind` | `stroke`: `brush` · `pencil` · `marker` · `arrows` (0.81+); `shape`: `rect` · `ellipse` · `line` · `arrow`; else null |
| `x` `y` `w` `h` | the drawing's bounding box in doc units — for queries only, the geometry is in `data`; null for notes / status |
| `rotation`, `z_index` | `z_index` = paint order (higher on top); `rotation` stays 0 (rotation lives in `data.rot`) |
| `color` | the drawing's main colour (copy of `data.color`), or null |
| `locked` | 0 / 1, unused so far |
| `data` | the object itself, per kind below |
| `created_at`, `updated_at` | stamps; `updated_at` changes on every edit of the row |

Sight's table also has `scope` (`asset`), `target_asset_id`, `revision` and `deleted_at` (a deleted
row is a tombstone: kept with `deleted_at` set); they are not written into packages.

### `note` — a review comment

```
data = {
  text, author, created,              // created: stamp
  status: "open" | "progress" | "done",
  status_at?,                         // stamp of the last state change (merge key for status)
  edited_at?,                         // stamp of the last text / shots edit (merge key for content)
  ctx,                                // where it sits, see Context (3D notes add ctx.v3d)
  shots: [shotId],                    // attached pictures (screenshots, uploads)
  replies?: [reply | event],          // the thread, oldest first
  from?: {id, asset, name},           // copied from note `id` on the previous version `asset`
  captions?: {key: text},             // 0.46+: each picture's own text, see below
  sg?: {site, id, v},                 // 0.99+: the ShotGrid Note it is synced with (host, Note id, Version id), docs/SHOTGRID.md
  compare?: {                         // 0.68+: written in Sight's version compare — that comparison
    ids: [assetId],                   //   its files in layer order (2+, this note's file among them)
    sel,                              //   the selected layer (= this note's file); the first id is the base
    ref?,                             //   0.114+: written as ids[0] for older Sights (their reference layer); ignored on read
    layout: "swipe"|"stack"|"grid"|"row"|"col", //   0.112+: "swipe" = Stack with Swipe on, "stack" = Swipe off
    blend: "over"|"difference", dir: "x"|"y",    //   (blend applies in Stack only)
    starts: {assetId: frames}         //   video layers' first-frame offsets (0 omitted)
  }
}
```

**Comparison** (`compare`, 0.68+): Sight only. The note button "⧉ Compare" and `K` on the file open
these files again with this look; ids not in the receiving library are skipped. Older Sights, the HTML
page and the phone app ignore it and keep it (rows are rewritten with `data` as is); it does not take
part in merging (the note's content stamp decides, as for every field).

**Picture texts** (`captions`, 0.46+): the note's `text` is the topic; each of the note's own
pictures may carry a text of its own. Keys (`picKey` in `review-core.js`):

| Key | Picture |
|-----|---------|
| `pic` | the image / PSD itself (also a note with no frame / view) |
| `t:<seconds, 3 dp>` | the video frame at that time (e.g. `t:1.000`, the stored `ctx.t` of the frame) |
| `vk:<view key>` | the 3D view `vk` |
| `shot:<shot id>` | an attached picture in `data.shots` |

A frame is found by its frame, not the exact string: a reader compares the key's time with the
picture's time by its own frame rule (`captionOf(data, pic, same)`), so a time written by another
client still matches; writing a text replaces any key of the same frame (`withCaption`). Values
are trimmed strings; an empty text removes the key, and no keys left removes `captions`. A
caption is the note's content: changing one stamps `edited_at`, so it merges with the note's
text (the later content stamp wins the whole note's content, rule 3 — two people editing
different pictures' texts at once keep only the later copy, as with the text and `shots`).
Reply pictures have no captions (the reply's own words are their text). ShotGrid has no field for
them: its sync writes them into the Note's content as headed blocks and reads them back (SHOTGRID.md). Older clients ignore the
field and keep it (Sight stores `data` as is; the HTML page and the phone copy `data` when they
add replies).

`progress` appeared in 0.19; older Sight shows such a note as open. "Open notes" (counts,
carry-over, the report's *Open*) means status ≠ `done`.

**ShotGrid link** (`sg`, 0.99+): set by the ShotGrid sync (docs/SHOTGRID.md) on a note sent to or pulled from
ShotGrid, and `sg: <Reply id>` on such a reply. Kept from either copy by the merge (rule 4), so a `.srev` carries it to
the other client and its sync finds the same ShotGrid records. Older clients ignore it and keep it (rows are rewritten
with `data` as is; an older merge may drop it when the other copy wins — the next sync then sends a duplicate).

**Reply**: `{id, text, author, created, edited?, shots?: [shotId]}` — `edited` is stamped on a
change of its text or pictures (the phone app since 0.32 keeps it past the reply's own stamp); the
reply merges as one unit (the later `edited` keeps its text *and* pictures), its drawings as rows of
their own. Deleted:
`{id, created, deleted: stamp}` — a tombstone that stays in the list so an older copy cannot bring
the reply back. Reply pictures appeared in 0.19 (older Sight ignores `shots` on a reply).

**Status event** (thread log of state changes, 0.18+): `{id, event: "progress" | "done" | "open",
author, created}`. Never edited or deleted. The note's real state is still `status` / `status_at`;
events are only the history. Older Sight shows an event as an empty reply.

### Drawings — `stroke`, `shape`, `text`, `pin`, `image`

Common `data` keys:

| Key | |
|-----|--|
| `note` | id of the note the drawing belongs to, or null (drawn, not attached yet) |
| `reply` | **0.20+**: id of the reply (in that note's `replies`) the drawing was made with. The drawing also keeps `data.note`. Sight hides it when the reply is deleted and while the reply's eye toggle is off, and deletes it together with the reply; older Sight just shows it as a note drawing. |
| `ctx` | Context, below |
| `created` | stamp |
| `opacity` | 0…1 (default 1; marker 0.4) |

Per type (all lengths in doc units):

- **`stroke` brush / pencil**: `pts: [x, y, pressure, x, y, pressure, …]` (pressure 0…1, 0.5 for
  mouse input), `color`, `size` (full width at pressure 1), `pen` (true = pressure was recorded),
  `pressure` (false = draw at constant width even with a pen). Rendered as a filled outline from
  per-point radii: pen → `size/2 · (lo + (1 − lo)·p)` with lo = 0.12 brush, 0.45 pencil; mouse
  brush → a short taper at both ends; mouse pencil → constant. **0.81+ closed strokes** (Sight's brush
  *Close*): `close` (true = the outline runs back to the first point; a mouse brush then has no taper),
  `pattern` `none` | `solid` | `diag` (╱) | `diag2` (╲) | `horiz` | `vert` | `grid` | `cross` | `dots` |
  `dashes` (the fill inside the centre-line polygon, nonzero winding), `fill` (colour), `fillOpacity` (default 0.5,
  times `opacity`), `gap` (pattern spacing; staggered rows of dots), **0.109+** `hatchWidth` (the hatch lines'
  width, for `dots` the dots' diameter; absent or ≤ 0 = auto: lines 0.18·gap wide, dots 0.2·gap in radius — the
  look before the field existed; a length, scaled with the drawing like `gap`; where a huge area caps the spacing,
  it grows by the same factor; **0.111.3+** drawn at most 0.9·`gap` wide so lines / dots stay distinct, a larger stored value draws as that). The fill never depends on the outline `size`: editors write `gap` down before changing `size`; only rows without `gap` (before 0.109) still fall back to `size` for it. Sight's *Lasso* tool makes these (0.109+; before, the brush's *Close* switch).
  Patterns are plain geometry clipped to the polygon (no SVG pattern / clip ids). Older clients draw the open
  stroke only; clients before 0.109 ignore `hatchWidth` (auto widths).
- **`stroke` arrows** (0.81+, Sight's *Stroke arrows* tool; 0.81–0.108 the arrow tool's *Stroke* mode): `pts` as above (pressure unused, 0.5),
  `color`, `width`, `opacity`, `dash` (the guide), `guide` (false = the stroke itself is not drawn), `head1`
  (the arrows' heads, kinds as for line / arrow), `headSize`, `step` (spacing along the stroke: the count is
  round(length / step), at least 1, spread evenly, centred), `len` (each arrow's length), `dir` `out` (away
  from the stroke) | `in` (at it), `side` `left` | `right` | `both` (left = the tangent turned a quarter
  anticlockwise on screen, y down — the left of the drawing direction). Arrows start 1.2·width (+ width / 2
  with the guide) off the stroke. Older clients skip it (`validItem` false).
- **`stroke` marker** (highlighter): same `pts`, `color`, `size` = stroke width; a round-capped
  stroked path, default opacity 0.4.
- **`shape` rect / ellipse**: `x, y, w, h` (box, may be negative before normalising), `rot`
  (degrees about the box centre), `strokeOn`, `color`, `width`, `dash` `solid` | `dashed` |
  `dotted`, `fillOn`, `fill`, `fillOpacity`, `radius` (rect corners).
- **`shape` line / arrow**: `pts: [x1, y1, x2, y2]`, `color`, `width`, `dash`, `head0` / `head1`
  (start / end) `none` | `triangle` | `open` | `diamond` | `dot` | `bar`, `headSize` (×), `body`
  `straight` | `curve` | `elbow`, `bend` (curve: signed offset of the curve's middle point from the chord's
  midpoint, across the chord; default a quarter of the length), `bendA` (optional, 0 when absent: the same
  point's offset along the chord, positive toward `pts[2..3]`; the quadratic's control point is 2·H − M). A reader without
  `bendA` draws a symmetric arc of the same `bend`. `arrow` and `line` differ only in defaults.
- **`text`**: `text` (lines split by `\n`), `x, y` (top-left of the first line), `font` `sans` |
  `serif` | `mono` | `hand` | `impact`, `size` (px of the font), `color`, `bold`, `italic`,
  `underline`, `align` `left` | `center` | `right`, `bgOn`, `bg`, `bgOpacity` (box behind the text,
  padding 0.3·size), `outline` (width), `outlineColor`, `rot`. Line height 1.25·size.
- **`pin`**: `x, y` (centre of the circle), `color`, `size` (diameter). **0.86+**: `label` (string, the number
  typed for it — shown in the circle; absent / empty = older pins: the number of its note), `ax, ay` (optional:
  the start of a leader line, drawn from there to the circle's edge, width max(1.5, 0.07·size), with a dot of
  1.3× that radius at the start; ignored when inside the circle). Moving / scaling moves both points. Older
  clients show the note's number and no line.
- **`image`** (reference image, Sight 0.79+; `shape_kind` null): `shot` (id of the picture in the shots — the
  package's `shots` map carries it like a note's screenshot; import remaps it like `data.shots`), `x, y, w, h`
  (the box the shown part fills, positive), `rot` (degrees about the box centre), `crop` (`[x, y, w, h]` of the
  source picture, 0…1; null / absent = all of it — the box keeps the shown part's aspect, so the picture is
  never stretched), `iw, ih` (the stored picture's pixel size), `border` (frame width outside the box, doc
  units; 0 = none), `borderColor`, `shadow` (0…1, strength of a soft shadow down-right), `opacity`. Older
  clients (before 0.79) skip it as an unknown kind (`validItem` false) and keep the row.

- **`grade`** (colour correction area, Sight 0.118+; `shape_kind` null): `mode` `lasso` (the closed outline
  through `pts`, filled nonzero) | `brush` (a stroke `size` wide along `pts`, even width, round ends), `pts` (flat
  `[x, y, p, …]` like a stroke; p unused), `rings` (0.119+, lasso only, optional: every closed outline of an area
  that was added to / cut from — outer outlines and holes, filled nonzero, so holes run the other way; `pts` is then
  the biggest ring, which is all a 0.118 client draws), `size` (brush only), `feather` (soft edge, doc units: the area's mask
  blurred by feather / 2), `hue` (degrees, −180…180), `sat`, `bright`, `contrast` (−100…100, 0 = unchanged). No
  colour or fill of its own: inside the area the picture is shown as the CSS filter chain
  `brightness(1 + bright/100) contrast(1 + contrast/100) saturate(1 + sat/100) hue-rotate(hue deg)` (review-core
  `gradeFilter`; `gradePixels` is the same on pixels), under every other drawing; overlapping areas apply in z
  order. A client that cannot apply it draws a dashed outline (`primsOf`). Older clients skip it as an unknown
  kind (`validItem` false) and keep the row.

The exact rendering (primitives, SVG and canvas) is `primsOf` / `primSvg` / `primCanvas` in
`review-core.js`; every client draws through it, so a drawing looks the same everywhere. An `image`
drawing's picture is found through `setImageSource(fn)` (shot id → URL: Sight's `/api/review/shots/<id>`, the
page's / phone's data or object URLs); canvas drawing needs it decoded first (`imagesReady(items)`), else a grey
placeholder is drawn.

### Context — `data.ctx`

- Image / PSD: `null` — the picture's main sheet. **0.179+:** a drawing may carry `{pg: "<sheet key>"}` — another
  drawing sheet of its note (Sight's edit-mode **+**: several separate drawings in one note on a still picture, the
  counterpart of a video note's frames / a 3D note's views). A sheet shows only its own drawings: a reader that knows
  sheets shows the main sheet (no ctx / no `pg`) on the cover and in the plain view, and a note's other sheets as
  pictures of their own (`ctxVisible(c, {pg})`, the null key = the main sheet; picture text key `pg:<sheet key>`).
  Notes keep `ctx: null`. Older readers (and the phone app so far) show every sheet's drawings at once, stacked.
- Video: `{t, hold}` — the frame at `t` seconds; visible from `t` for `max(hold, one frame)`
  seconds; `hold: -1` = the whole clip. Notes take the same `{t, hold}`.
- Audio (Sight 0.167+): notes only, no drawings. A note's ctx is `{t}` — seconds into the file (3 dp, the player's
  time when it was written; no frame snapping, no `hold`). Older Sight cannot open an audio file's notes (it has no
  notes panel for audio) but imports / keeps the rows as is; the HTML page and the phone app do not handle audio yet.
- 3D: `{vk, cam: {p: [x, y, z], t: [x, y, z], fov, turns}}` — `vk` is the view key (all drawings
  of one camera view share it), `cam` the camera position, orbit target, vertical fov (degrees)
  and the model's quarter-turn count. A drawing shows only while the live camera matches its view
  (within 0.4 % of the camera distance). A note's ctx also carries `v3d` — the viewer settings
  (shading, lights, explode, fov) it was written with, restored when the note is opened (merged into the
  viewer's settings: keys it lacks stay as they are). **0.53+:** the phone app restores it too (shading base,
  wire / x-ray, `env` + `envPreset` as its light; `env: false` = its key light) and writes a partial one on its
  own notes: `{shadeBase, wireOn, xrayOn, env, envPreset?, explode}`.
  **0.41+:** a 3D ctx may carry `hidden` — the indices (ascending) of the model's meshes hidden in that
  view, in the viewer's mesh order. A view matches only with the same hidden set (an absent `hidden`, a
  file from before 0.41, matches any). `[]` = nothing hidden.
  **0.42+:** a 3D ctx may carry `explode` — the explode amount (0–1) the row was made at. Optional: rows from
  before 0.42 have none, and an absent `explode` is not "0". A view's explode is the newest such value among its
  rows, and the slider's last value at the view for this session (not stored in the file) — but the slider does
  not change a view that holds an added note or a drawing attached to one (0.44.1). A note's own pictures and
  exports use the `explode` of its own rows on that view (an older note, with none, uses the `v3d.explode` it was
  written with), so two notes on one view may show two amounts.
  **0.51+:** a 3D ctx may carry `anim` — `{clip, t}`: the animation clip (index in the model's clip list) and
  its time in seconds (3 dp) the row was made at, on a model with animation. Like `hidden`, it is fixed when the
  view is made: a view with `anim` matches only that clip within 1.5 ms (`RC.animMatch`); a view without one
  (a static model, an older row) matches any pose, and so does every view on a viewer that found no clips in the
  model (loaders differ). Going to a view puts its pose back (paused).
  **0.44.2 (UI rule, not in the file):** a view is a camera, its hidden meshes and an explode amount (within
  0.001). A new row made at another amount is another view, so it gets its own `vk`; the same camera can have
  several views.
- A drawing made later on a note's frame (a reply's drawing on the HTML page / in the app) takes
  that note's place: video `{t, hold}` copied from the note, 3D `{vk, cam}` of the note's view; a
  new note drawn on another note's frame copies that note's whole `ctx`. **0.29+:** a reply on a
  video note in the phone app may also draw on frames the note is not on (each drawing keeps its
  own `{t, hold}`); readers place a reply's drawings by their own ctx, as any drawing, and treat
  those frames as the note's thread (Sight's export adds them to the note's extra frames). The rule for whether a
  context shows on a frame is `ctxVisible` in `review-core.js`.

### `status` — the file's review state

```
data = { state: "review" | "changes" | "approved" | null,   // null = cleared
         author, at,                                        // the latest change
         history: [{state, author, at}] }                   // every change, oldest first; state "" = cleared
```

The newest live status row wins (a merge can leave two; setting the state again retires the
others). Rows from 0.17.0 have no `history`: their current state counts as its only entry.

## Shots

Pictures live outside the rows: `data.shots` / `replies[].shots` list ids, the package's `shots`
map holds the bytes as data URLs (JPEG or PNG). Sight keeps them as files
`<SIGHT_HOME>/review_shots/<id>.jpg|png`. On import a hex id is kept (so importing the same file
twice stores each picture once); a non-hex id gets one derived from the picture's bytes and the
rows are remapped. The HTML page scales uploaded pictures to ≤ 1600 px JPEG.

## Merge rules

Merging a package into what a client holds (Sight: `Library.import_annotations`; JS:
`SightReviewCore.mergeRows`). The same input gives the same rows on every client.

1. Rows keep their ids (lower-cased). *Sight only:* an id that belongs to another asset, or is not
   hex, becomes a stable derived id (`sha1("anno-import:<asset>:<id>")[:16]`); `data.note` links
   follow. The JS port works on one asset and keeps ids.
2. A row that is new here is added (`created_at` = the incoming one, else its `updated_at`).
3. Otherwise the **content stamp** decides which copy's `data` and columns win: a note's
   `data.edited_at`, else `data.created`; any other row's `updated_at`. The incoming copy wins
   only if its stamp is **later** (a tie keeps the local copy). Notes deliberately ignore
   `updated_at`: a reply or a resolve bumps it, and a stale copy of the text must not win because
   someone answered it.
4. Whatever copy wins, for a **note**: the replies are the union of both lists by id — for the
   same id the later of `edited` (else `created`) / `deleted` wins; sorted by `created` — and
   `status` comes from the copy with the later `status_at` (no change on a tie). For a **status**
   row the `history` lists are unioned (same `at` + `state` + `author` = one entry, the local one
   kept), sorted by `at`. *0.99+:* a note's `data.sg` and a reply's `sg` (ShotGrid ids) are kept from the other copy
   when the winning one has none.
5. A row **deleted here** comes back only if the incoming content stamp is later than the delete.
   *Sight only (0.83+):* the import reports how many rows stayed deleted this way (`deleted_here`) and, when
   the user agrees, merges again with `restore` — those rows come back stamped as edited at the merge
   (`data.edited_at` / `updated_at` = now), so old tombstones do not delete them again. Not in the JS port.
6. Each package tombstone deletes the local row if the tombstone is later than that row's content
   stamp.
7. Bookkeeping: an updated row gets `updated_at = max(now, old)` when only its replies / state /
   history changed, and the incoming `updated_at` (notes: `max(incoming, now)`) when the incoming
   copy won. A merge that changes nothing reports the row as unchanged.

So: a reply or a state change never makes a stale copy of the text win, and never revives a
deleted note; deletes travel as tombstones; nothing is lost when both sides edit different
things.

## Example

```json
{
  "format": "sight-review", "version": 1, "app": "Sight 0.20.0", "exported_at": 1790000000000, "author": "Ann",
  "asset": {"id": "1f0c2a9e5b7d4c31", "name": "shot_v002.png", "path": "D:/proj/shot_v002.png", "ext": ".png",
            "kind": "image", "size": 1843211, "mtime": 1789990000, "width": 1920, "height": 1080, "duration": null},
  "annotations": [
    {"id": "a1b2c3d4e5f60718", "kind": "note", "shape_kind": null, "x": null, "y": null, "w": null, "h": null,
     "rotation": 0, "z_index": 0, "color": null, "locked": 0, "created_at": 1790000000000, "updated_at": 1790000100000,
     "data": {"text": "Sky too dark", "author": "Ann", "created": 1790000000000, "status": "progress",
              "status_at": 1790000100000, "ctx": null, "shots": [],
              "replies": [{"id": "0f1e2d3c4b5a6978", "text": "Lifting it", "author": "Bob", "created": 1790000090000},
                          {"id": "99aa88bb77cc66dd", "event": "progress", "author": "Bob", "created": 1790000100000}]}},
    {"id": "5566778899aabbcc", "kind": "stroke", "shape_kind": "brush", "x": 97, "y": 37, "w": 206, "h": 86,
     "rotation": 0, "z_index": 1, "color": "#ff3b30", "locked": 0, "created_at": 1790000000000, "updated_at": 1790000000000,
     "data": {"color": "#ff3b30", "size": 6, "opacity": 1, "pressure": true, "pen": true,
              "pts": [100, 40, 0.4, 180, 90, 0.8, 300, 120, 0.3], "ctx": null,
              "note": "a1b2c3d4e5f60718", "reply": "0f1e2d3c4b5a6978", "created": 1790000090000}}
  ],
  "deleted": [{"id": "deadbeefdeadbeef", "deleted_at": 1790000050000}],
  "shots": {}
}
```
