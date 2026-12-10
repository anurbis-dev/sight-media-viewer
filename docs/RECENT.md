# Recent changes

Newest first. Keep the **newest 10** entries here; `python tools/archive_changes.py` moves the rest to
`docs/archive/CHANGES-YYYY-MM.md`. Stable facts belong in `ARCHITECTURE.md`, owner preferences and misleading
root causes in `LESSONS.md`, review findings in the commit message — not here. **At most ~6 lines per entry.**

Entry format (heading must be exactly `## <version> — <YYYY-MM-DD> — <title>` so the script can parse it):

```
## 0.2.1 — 2026-09-24 — Short title
- **What:** user-visible change in one or two lines.
- **Where:** files / functions touched.
- **Notes:** invariants, gotchas, decisions, things deliberately NOT done — what the next agent must know.
- **Checked:** only while uncommitted (CLAUDE.md "Checked stamp"); the committing session moves it to the commit.
```

Add new entries directly below this line.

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
