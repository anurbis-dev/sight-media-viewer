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

## 0.193.0 — 2026-12-17 — Pictures in a sequence; Export notes of selected files
- **What:** Sequence plays stills (images / PSD, mixed with videos or alone; Settings → Video → Still in sequence, 2 s); tile
  right-click / touch bar ⋯ / palette → *Export notes ▸* PDF / ZIP / web page / .srev for any selection.
- **Where:** index.html `seqable`, `seqPic*` clock, `seqGo` / `showInLight` / `seqExportAll(kind, opts)`, `gridExportNotes`,
  `GRID_EXPORTS`, `#tsMenu`; view2d.js still click → `host.seqTap`; tests `test_seq_stills`, `r0_compare_e2e` updated.
- **Notes:** owner: batch export goes through the sequence (pictures need the viewer). Sequence button / Space still need 2+
  videos (`seqSelN`). 3D only in the .srev. Not done: phone stills (PLAN-mobile §9), server file names ("Sequence review").
  Pre-existing reds, not from this block: R0Look snapshot `help.compare`, R0Annotate `test_geometry_golden` (red on HEAD too).

## 0.192.4 — 2026-12-14 — Lightbox: no RAM read-out beside the video bar
- **What:** the "RAM used / limit MB" text right of the lightbox play bar is gone (owner: not needed there; maybe elsewhere later).
- **Where:** index.html (`.vmem` span + CSS, the clear on open), `video-bar.js` `paintVBar`, `labels.js` `vbar.ram`; tests
  `r0_lightbox_e2e` (waits on the green cache bar instead), `r0_ui_e2e` snapshot.
- **Notes:** the green RAM bar on the timeline stays; `light.snap` still feeds it. To show the figure elsewhere, read
  `snap.bytes` / `snap.mb` (as the removed line did).

## 0.192.3 — 2026-12-14 — Download arc only while media is really downloaded
- **What:** opening a tracker record whose copy is already in the cache ran the card's download arc for one turn (during
  the tracker check); now the arc runs only while the media is fetched (first download or a newer upload).
- **Where:** index.html `openTrkItem` (`fetching()`), `trkFetching` replaces `trkOpening` in the card render's `trk-busy`.
- **Notes:** `trkOpening` still guards re-entry for the whole open, sync included.

## 0.192.2 — 2026-12-14 — Tracker sync cover uses the Sight loading mark
- **What:** the cover over the notes panel during a tracker sync showed a generic ring spinner; it is now the app mark `.ld ld-col`.
- **Where:** `annotate.js` (`.an-syncov` markup; `.an-spin` CSS removed), `tests/sg_stale_e2e.cjs` checks `.ld`.
- **Notes:** `.ld` is defined by the host page (index.html, mobile/index.html), not annotate.js; the exported review page has no
  tracker sync, so it needs none. LESSONS: no generic spinners anywhere.

## 0.192.1 — 2026-12-14 — Outside links open in the default browser
- **What:** tracker page links (SG ▾ Linked to, authors) and other outside links open in the system default browser, as a
  tab of the running one — not as a bare Edge popup of Sight's --app profile.
- **Where:** server.py `POST /api/open-url` (`_sg_guard`, http(s) only, `webbrowser.open`); index.html `openOutside`
  (capture click / auxclick on any other-origin http(s) `<a>`).
- **Notes:** only in the app window (local host + `?app`); a Sight tab in the user's own browser and phone / LAN pages keep
  plain links. Failed call → `window.open`. `SIGHT_SIGNIN_OPEN=0` (tests) opens nothing. Verified on Windows only: on
  macOS LaunchServices may hand the URL to Sight's own Chrome instance. Right-click → Open in new tab is not covered.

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
