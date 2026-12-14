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
