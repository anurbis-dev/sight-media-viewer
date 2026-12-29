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

## 0.196.0 — 2026-12-29 — Compare: scrub sound, host marks on the timeline
- **What:** compare plays the 🔈 clip's sound while scrubbing (timeline or picture) and has the viewer's sound button
  (tap mute, drag volume, right-click / long press scrub sound; one `sight.vsnd` setting); hosts draw their own marks on
  its timeline (`setHostMarks`, tap seeks + `host.onHostMark`), 44 px targets, close ones merged.
- **Where:** compare.js (sound / host marks sections, `.cmp-trk` wraps the track, `.cmp-snd`); scrub-audio.js
  `loadSound` / `saveSound` (video-bar re-reads at each open, `vReloadSnd` from index.html's compare `onClose`); labels `compare.tl.sound*`, `compare.hmark.*`;
  annotator-host.md "Compare scrub sound and host marks"; tests `r5_compare_sound_marks_e2e.cjs`, `r0_vbar_e2e` row.
- **Notes:** the scrub-sound lane is `C.sound` (what playback plays), not the selected / top layer — deliberate. Compare
  now imports `./viewers/scrub-audio.js` (Coreline's sync must take `viewers/scrub-audio.js` + `viewers/viewer.js`).
  Global mute / volume now apply to compare playback too. Stills-only compare: no timeline, no host marks.

## 0.195.0 — 2026-12-17 — Pictures in a sequence; Export notes of selected files
- **What:** Sequence plays stills (images / PSD, mixed with videos or alone; Settings → Video → Still in sequence, 2 s); tile
  right-click / touch bar ⋯ / palette → *Export notes ▸* PDF / ZIP / web page / .srev for any selection.
- **Where:** index.html `seqable`, `seqPic*` clock, `seqGo` / `showInLight` / `seqExportAll(kind, opts)`, `gridExportNotes`,
  `GRID_EXPORTS`, `#tsMenu`; view2d.js still click → `host.seqTap`; tests `test_seq_stills`, `r0_compare_e2e` updated.
- **Notes:** owner: batch export goes through the sequence (pictures need the viewer). Sequence button / Space still need 2+
  videos (`seqSelN`). 3D only in the .srev. Not done: phone stills (PLAN-mobile §9), server file names ("Sequence review").
  Pre-existing reds, not from this block: R0Look snapshot `help.compare`, R0Annotate `test_geometry_golden` (red on HEAD too).

## 0.194.2 — 2026-12-16 — Phone app: swiped pictures move together, no empty screen
- **What:** a swipe between pictures (full-screen viewer; a group of stills in the player) shows the next one beside the
  dragged one as the finger moves (fading in as the old fades out); let go, both go on as one strip. Never the old alone.
- **Where:** `mobile/js/app.js` `slideStrip` / `slideSpan` / `dragFade`; viewer `peekFor` / `placePeek` / `navigate`;
  player `ppeekFor` / `ppeekPlace` / `pslideOut` / `pslideIn`; tests `pwa_stills.cjs` (`slid`, `minVis`).
- **Notes:** the player's peek is the next review's `frames|img` (else its kept file), no drawings: the real stage swaps in
  once the strip is still. Not ready at release → the old one waits where let go, then both slide. `test_touch`'s viewer
  part has one picture per note (expects "1 / 2"): broken before, not looked into.

## 0.194.1 — 2026-12-15 — Phone app: pictures slide as a strip
- **What:** a swipe to the next / previous picture (full-screen viewer of notes; a group of stills in the player) is a
  strip: the old one goes on fading out, the new one comes in right behind it (24 px gap) fading in, 420 ms.
- **Where:** `mobile/js/app.js` `slideStrip` (shared), viewer `show`; player `pslideOut` / `pslideIn` (from `seqGo` /
  `buildStage`), `.pslide` / `.svgone` in `mobile/index.html`; test `pwa_stills.cjs` (`slid`, `ghostLeft`).
- **Notes:** the old `.sv` node is moved (not cloned: its blob URL is revoked) into a fixed clip, then into the new stage;
  dropped after 1.5 s or on `renderHome` if no still arrives. The pswipe drag now follows the finger 1:1 toward a neighbour.

## 0.194.0 — 2026-12-15 — Phone app: swipe sideways on a picture steps through its group
- **What:** in a group (sequence) of stills, a one-finger (or mouse) swipe sideways on the picture goes to the next (left) /
  previous (right) review, the picture following the finger a little; past the group's ends a toast, no wrap.
- **Where:** `mobile/js/app.js` `bindStage` (mode `"pswipe"`, uses `seqGo`); test `tests/pwa_stills.cjs` (`test_pwa.test_stills_swipe`).
- **Notes:** only for `kindNow() === "image"` at fit (`pvFitted`): zoomed in, a swipe does nothing (as before). Videos keep the
  scrub (and scrub on across the cut), 3D keeps orbit. The title swipe (`bindTitleSwipe`) stays. `test_touch` fails before this
  change too (`.click` on undefined) — not looked into.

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
