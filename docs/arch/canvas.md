# Architecture — Canvas (boards)

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Canvas (boards)

**Data** — tables `boards`, `board_groups`, `board_items`, `annotations` (groups: schema + CRUD +
routes exist, no UI yet; board annotations: see "Board annotations" below). `board_items` = one placement of one asset: `x y w h rotation z_index
opacity desaturate always_on_top crop_x crop_y crop_w crop_h flip_x flip_y color_label locked
playback_state`. Crop is a normalized rectangle of the *source image* (null = uncropped); flip is
per item. Boards hold the saved camera (`viewport_x/y/zoom`).
`board_items` also carries `asset_name` / `asset_path`, a server-side snapshot of the asset row (filled by
`add_board_item`, backfilled once by the migration, rewritten with `asset_id` by `_migrate_asset` when a file moves;
not in `_BOARD_ITEM_FIELDS`, so PATCH cannot touch it; POST only uses a body copy when the asset row is gone —
duplicate / undo of a placeholder). Removing a source deletes its asset rows but not the board items. A card whose
asset is gone or `status='missing'` is drawn by `fillItemEl` (canvas.js) as a `.citem.missing` placeholder (icon,
"Missing", name, path; sizes in `cqmin` of the card; `data-state` = `missing` / `nothumb` / `ok`). `assetResolved`
never holds a gone asset, so Space / Find / Reveal ignore it (Space flashes "File is missing"). `canvasCtl.refreshMissing(all)`
(debounced 500 ms, called from index.html's SSE handler on `thumb` / `batch` / `scan` / `source`) drops the cached
`getAsset` answers of cards that are not `ok` — all cards on `source` and on scan end — and repaints them, so
re-adding a folder (same path = same asset ids) or a late thumbnail fixes the cards without a reload.

**API** — `GET/POST /api/boards`, `PATCH/DELETE /api/boards/{id}`, `POST /api/boards/reorder`,
`GET /api/boards/{id}/full` (board+items+groups+annotations), `POST /api/boards/{id}/items`,
`PATCH …/items/{item}`, `POST …/items/batch`, `DELETE …/items/{item}`, `POST …/items/batch-delete`,
groups (`POST/PATCH/DELETE …/groups[/{gid}]`, `…/ungroup`), annotations (`GET/POST /api/annotations`,
`PATCH/DELETE /api/annotations/{id}`, `POST /api/annotations/batch`; `GET /api/annotations` takes
`asset_id` or `board_id` → `Library.annotations_for_board`). Board file: `POST /api/boards/{id}/export`, `POST /api/boards/import`
(see "Board file"). Field whitelist:
`Library._BOARD_ITEM_FIELDS`.

**View (canvas.js)** — DOM + CSS-transform "world" (`translate(vx,vy) scale(zoom)`), items are absolutely
positioned cards (same theme variables as library cards; frame widths divided by `--cz` so they stay
constant on screen). Screen-space overlays sit beside the world so handles are zoom-independent:
`.cframe` (transform frame: one item's rotated box, or the common box for a multi-selection) and
`.ccrop` (Alt-crop grips). The board opens beside the library grid (`#mainBody`, draggable
`#splitHandle`, ratio/orientation persisted in the `sight.layout` setting, double-click flips
side-by-side/stacked); header button `#splitBtn` toggles the grid pane.
- Persistence: edits update local state, `scheduleSave()` debounces (300 ms) a batch PATCH; camera is
  saved on close/switch (`persistCurrent`).
- Undo/redo: `pushUndo` entries `move` (whole-item before/after snapshots — used by move, resize,
  rotate, crop, mirror, align/arrange, layers, group ops), `add`, `delete`. Delete-undo and add-redo
  re-POST rows (fresh ids written back into the entry). `commitLayout(list, mutate)` = one undo step
  for any layout command; it diffs `TRACKED` fields.
- Interactions: left-drag item = move; Ctrl+drag anywhere = marquee (Ctrl toggle, Ctrl+Shift add, plain
  drag on background = replace); middle-drag / Alt+drag on background = pan; right-drag / Ctrl+wheel =
  zoom (lightbox formula); wheel = pan; Shift while rotating = 15° steps; Ctrl while moving/resizing =
  snap to the dot grid; frame handles: resize on the corner nearest the cursor, opposite corner pinned (single: free, Shift keeps asset ratio;
  cropped: proportional; Shift on a cropped item drops the crop), top knob rotate; multi-selection
  scales uniformly / rotates about the common box.
- Crop: hold **Alt** over an item → grips on edges/corners (drag = crop that edge, picture stays put; drag
  back out to restore); **Alt+drag on the picture** pans it inside the crop. Rendering: cropped `<img>` is
  sized by width only (`width = 100/crop_w %`, `height:auto`, `translate(-crop_x, -crop_y)`), so it can
  never be stretched; an uncropped item shows a cover-fitted image, and `cropBasis()` starts a first
  crop from exactly that window (no jump). Mirror flips the whole thumb area (crop stays in
  un-mirrored source coordinates; `cropAxis` accounts for flips and rotation).
- Resolution: items load `/api/thumb` (360px). `syncResolution()` (debounced via `scheduleResCheck()` from
  `worldTransform`, `layoutItemEl`, img `load`, window resize) swaps a visible item's `<img>` to the original
  (`fullResUrl`: `/api/file` for browser-decodable rasters, `/api/psd/{id}/preview` for PSD; no SVG/TIFF/HEIC)
  once the shown source width in device px exceeds 1.25× the thumbnail's, and back below 0.8×. State lives in
  `img.dataset` (`res` = thumb/loading/full/failed, `thumbW`, `fullW`); at most 3 decodes at once, nearest the
  view centre first. An original more than a screen away from the view goes back to the thumbnail too
  (panning a zoomed-in board kept every original it passed decoded). The original has the same aspect,
  so crop maths is unaffected.
- Shortcuts (canvas.js `KEYMAP`; PureRef-compatible where PureRef has one): F frame selection, A frame
  all, Ctrl+A select all (index.html), Ctrl+arrows align, Ctrl+Alt+arrows normalize
  height/width/size/scale, Ctrl+Alt+Shift+↑/↓ distribute row/column, Ctrl+P arrange optimal,
  Ctrl+Alt+N/A/O/D/R arrange by name/addition/order/path/random (repeat reverses), Ctrl+Alt+S stack,
  ↑/↓ front/back, `[` `]` one layer, X/Delete/Backspace delete, Ctrl+D duplicate (new instance),
  Alt+X / Alt+V mirror, Ctrl+Z / Ctrl+Shift+Z undo/redo. Align = "gravity" (items stop against each
  other, padding 10) and Normalize separates overlaps, so results never overlap; Stack overlaps on
  purpose.
- **Board annotations (0.63.0)** — drawings and review notes on a board, made by a SECOND instance of
  annotate.js (`boardAnnot` in index.html, `createAnnotator({board: true, …})`) that canvas.js receives as
  `annot` and hosts. Rows: `scope='board'`, `board_id` = the board (no `target_asset_id`), `data.pts` etc.
  exactly as in the lightbox (see "Annotations / review"), so a drawing is in **world units** (the board's
  own coordinates, same as items), free of any item. `/api/boards/{id}/full` and `GET
  /api/annotations?board_id=` read them through `Library.annotations_for_board` (scope 'board', not deleted,
  by z_index); `delete_board` soft-deletes them with the board. Not part of `.srev` / HTML / PDF / ZIP
  exports (those are per asset, FORMAT.md).
  - *Hosting (canvas.js):* `annot.mount(canvasView)` builds the bar, panel and toast inside the view (the view
    is `position: relative; isolation: isolate`; the panel overlays the right edge, `--an-pw`); the toggle
    button `#boardAnnoBtn` in the top bar (index.html, passed as `annButton`; `.canvas-annbtn` only when a host passes none) and **Shift+A** (`KEYMAP`) switch the mode. `open(id)` calls
    `annot.setAsset({id, kind: "board", name})` at once (before the `/full` fetch, so the previous board's
    drawings never show over the new one) and, once loaded, `annot.bind2d({wrap: viewportEl, media: null,
    isVid: false, board: true, geom: () => ({x0: vx, y0: vy, s: zoom, w, h})})` (w/h = the visible world
    size); `worldTransform()` and a ResizeObserver call `annot.viewChanged()` (a board's layer follows the
    camera with the mode OFF too). `persistCurrent()` awaits `annot.flush()` before the board changes
    (`setAsset`'s own flush is not awaited and would find the item map already cleared); `close()` switches the
    mode off. `bind2d` is called for every board on the same viewport: `attachInput` wires it once (`wired`
    WeakSet) and `setAsset` removes the old `.an-layer` of a board view.
  - *Input:* annotate's capture-phase pointer listeners on the viewport stop left-button / pen gestures
    before canvas.js's item / frame / marquee handlers; middle / right / wheel / Alt+drag (drawing tools) fall
    through to canvas.js (pan / zoom). The canvas keydown handler gives `annot.onKey(e)` the key first; while
    the mode is on the board's own item commands are filtered to `VIEW_KEYS` (F, A, Esc), so X / Delete / arrows
    cannot act on items; Shift+A in KEYMAP turns the mode on (the annotator's own table turns it off, and its
    plain-`A` row is dropped in board mode so A keeps framing). index.html: `annotModal()` makes the board's
    help popup modal for its global handler; Ctrl+A is left to the annotator while the mode is on. Touch:
    canvas.js tracks touch pointers on the viewport (capture, registered before annotate's): the second finger
    calls `annot.abortGesture()` (drops the stroke / shape / move the first finger began, an eraser pass keeps
    what it erased), finishes any item drag and starts a pan + pinch-zoom (works with the mode off too;
    `.canvas-viewport` is `touch-action: none`).
  - *Board mode of annotate.js (`isBoard()` = `S.kind === "board"`, host flag `board`)*: `rowBody` →
    `scope: "board", board_id`; `load` → `?board_id=`; `modeAllows`: every drawing shows all the time (no
    "clean picture" compose / cleanPic), a picked note narrows to its drawings and `goNote` calls
    `host.frameRect` (canvas `frameRect`, fits into the strip left of the open panel); with the mode off the
    layer stays visible (`renderAll`, `viewChanged`; `toggle(false)` clears `S.hover` / `S.hidden`); "Clear" /
    "Select all" act on the drawings touching the visible part of the board (`shownDrawings`). The panel key is
    `sight.annotate.panel.board` (default closed). Skipped / hidden: screenshots (bar, panel, S / Shift+S),
    review state row, versions and carry-over, picture text field, note previews (`notePreview` / `previewBox`
    only handle image / psd / video), frame stamp, onion, video / 3D keys, PDF / page / .srev / ZIP export and
    import (the Export menu keeps *Copy notes as text*). CSS rules that were keyed on `.light.<state>`
    (`an-panel-on`, `an-alt`, `an-regioning`) are keyed on `.an-host.<state>` now (`mount()` adds `an-host`, and
    `an-bhost` for a board); the lightbox-only ones (padding, v3d panels) stay on `.light`.
  - *Gotchas:* a loose drawing (no note) joins the NEXT note whatever its place on the board (lightbox rule:
    `pendingDrawings`); a board's notes panel is hidden-and-stale until shown (renderPanel skips a hidden panel,
    as in the lightbox).
- **Board file** (0.185, binding 0.186, `.scnv`) — one board as JSON: `{format: "sight-board", version: 1, app, exported_at,
  board: {id, name, color, icon, bg_color, viewport_*}, items: [board_items row less board_id / revision / deleted_at,
  + asset {id, name, path, size, kind}], groups: [...], annotations: [board rows less scope / board_id], shots: {id:
  data URL}}`. Written by `Library.board_file` + `POST /api/boards/{id}/save` (`review.embed_shots` — the same picture
  embedding as a .srev; `review.write_board_file`: temp file + `os.replace`), read by `review.parse_board_file` →
  `Library.import_board_file`: a NEW board (or, with `into`, the board's own items / groups / rows soft-deleted and
  replaced, name / look / camera from the file), fresh ids for items / groups / rows, and every string in a
  row's `data` equal to an old id (or a renamed shot id) is rewritten, so `data.note` links survive; group / item links
  are remapped by column. Inserts are generic (the row's keys ∩ the table's columns), one transaction. An item's asset:
  same id if ready → the saved path if on a local disk (`add_dropped_file`, outside the lock; `_local_abs_path`: only a
  drive-letter path on Windows, `/…` elsewhere — UNC and NT forms like `\??\UNC\…` are never probed: SMB timeouts,
  NTLM to a crafted host) → a ready asset of the same name + size → the saved id (a *Missing* card
  from the snapshot). Items with no asset id are dropped.
  **Binding (0.186):** `boards.file_path` (the file the board was last saved to / loaded from) + `file_dirty`. Routes:
  `POST /api/boards/{id}/save` `{path?}` (Save as with a path from the folder browser — `review.board_file_path`: an
  absolute path in an existing folder, `.scnv` added; Save without one = the bound path), `POST /api/boards/{id}/load`
  `{path}` (replace + bind), `POST /api/boards/probe-drop` (a dropped file's disk path via `drop_file_paths` + size, and
  `Library.boards_for_file`: the board with the file's board id → bound to the same path → bound to a file of the same
  name), `POST /api/boards/import?into|after|name|path|fname` (raw file body; `path` binds only when the bytes on disk
  equal the body). Dirty: every board / annotation edit route calls `board_edited(bid)` → `Library.mark_board_edited`
  (only a bound board, clean → dirty) → SSE `{type: "board-file", board, path, dirty}` (index.html `paintBoardFile`);
  `update_board` marks it for name / colour / icon / bg changes, never for the camera alone. index.html:
  `saveBoardFile(bid, as)` (flushes `canvasCtl.flush()` first), `loadBoardInto`, `dropBoardFile` (asks with
  `askChoice`: update in place / a copy after it, unbound), `replaceBoard` (an open board: `canvasCtl.release()` —
  closed, boardId and undo forgotten — then reopened), `fbPickFile(mode)` = the Add Source folder browser in a file
  mode (`fbFile`; `/api/fs/list?ext=.scnv` adds `files`; its folder is kept apart from Add Source's `fbLastPath`).
  `.scnv` names are kept out of `/api/files/drop`.
  The Canvas header's + (`showNewBoardCtx`, 0.187): *New Canvas* / *Load Canvas…* — `loadBoardNew` picks a file,
  fetches its bytes (`GET /api/boards/file?path=`) and hands them to `dropBoardFile` as a `File` with that path, so a
  picked file and a dropped one take the same probe / question / bind route (no second import path).
- Not built yet (planned): groups UI,
  frames/connectors, opacity/desaturate UI, real multi-user/sync (groundwork only:
  revision/updated_at/deleted_at columns, single mutation path).
