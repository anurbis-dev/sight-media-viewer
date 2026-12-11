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
