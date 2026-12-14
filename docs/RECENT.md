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

## 0.193.2 — 2026-12-14 — Author = the tracker user's name when signed in
- **What:** on a file (Sight) / review (phone) linked to a tracker signed in with the user's own account, new notes,
  replies and state changes carry the user's ShotGrid name; the typed-in name only for local reviews (owner).
- **Where:** `shotgrid-core.js` `userName`; `annotate.js` `reviewer()` → `trkAuthor` / `trkMe` (`TRKCHK.linked`);
  `mobile/js/trackers.js` `reviewAuthor`, the name stored at sign-in; `mobile/js/app.js` `author()`; tests
  `test_sg_author_ui` + `sg_author_e2e.cjs`, `pwa_sg_signin.cjs`.
- **Notes:** Sight knows a file is linked after `trkCheck` (~0.3 s after opening); a note written before that takes the
  typed-in name. Exports of several reviews (the phone's bundle) keep the typed-in name.

## 0.193.1 — 2026-12-14 — ShotGrid: who wrote a note, when signed in as the user
- **What:** signed in with the user's own account (Sight and phone), notes / replies of that user go without a name (posted as
  them); anyone else's carry their name in the subject / reply text. Before, a stored "Post as the reviewer" dropped the names.
- **Where:** `shotgrid-core.js` `sync` (`o.me`, `named()`; one HumanUser search by login for the user's ShotGrid name),
  `adapter.sync` (no sudo, `me` = the signed-in login); test `sg_unit`.
- **Notes:** "theirs" = author equal to their ShotGrid name, their login, or a logins-table name mapped to their login
  (logins in any letter case).

## 0.193.0 — 2026-12-14 — Phone: ShotGrid sign-in with the user's own account
- **What:** the phone's ShotGrid settings get *Sign in with: My ShotGrid account / API script* and *Sign in…* — the same
  Autodesk sign-in as Sight (approve on ShotGrid's page, notes posted as you); a new connection offers it first.
- **Where:** `shotgrid-core.js` (`deviceSignin`, createClient `session`, fields `auth`/`account` on both apps, `required` as a
  function, `signin.keep`), `trackers-core.js` (`requiredOf`, phone `when` hiding), `mobile/js/trackers.js` (Sign in…, the
  session kept with the site, Disconnect = signOut), mobile CSS; tests `pwa_sg_signin.cjs`, `sg_unit`, `test_trackers`, pwa_sg*.
- **Notes:** no re-login window on the phone (an ended session errors with "sign in again"); a site that does not answer the app
  needs the proxy for `internal_api` too. A first try with login + password was dropped (owner: ShotGrid signs in via Autodesk).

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
