# Architecture — Annotations: annotator core and host contract

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Annotations / review (lightbox)

(The same editor also runs on Canvas boards, scope `board` — see "Board annotations" under Canvas.)

**Audio files (notes only).** `supported()` includes `audio`; `drawable()` does not, so `toggle(true)` refuses and the
A button stays hidden. The panel's composer shows without the drawing mode (`syncPanel`: no `an-read` for audio with
"write"); `.an-audio` hides the picture text, screenshot, region and version strip (CSS), `paintBoardPanel` hides the
PDF / page / ZIP exports and the tracker links. There is no viewer binding (`S.b2` / `S.b3` stay null): index.html
`mountWave` calls `annot.bindAudio(audioEl, .wave-marks)` after `setAsset` (only for the lightbox's `waveLight`, only
when `light.asset` is that file); `setAsset` drops `S.au`. `ctxNow` → `{t}` from the player (3 dp, no frame snap),
`ctxLabel` → `fmtClock` (m:ss.d), `goNote` seeks the player on a pick, `renderMarks` → `renderAudioMarks` (numbered
heads over the waveform; their `pointerdown` stops before the waveform's seek). `focusReady` accepts audio without
a viewer. Test: `tests/test_audio_notes_ui.py` (`audio_notes_e2e.cjs`).

**Toolbar preferences** — one styles object and one frame-stamp look (`sharedStyles`, `sharedStamp` in
annotate.js), shared by the lightbox, compare and the board. Keys: `sight.annotate.styles`,
`sight.annotate.stamp` (hold, grade-line visibility and onion were already one device preference). The tool in
hand is not saved: `toggle(true)` sets the brush. `saveStyles` / `saveStamp` debounce; `pagehide` in the capture
phase (before index.html pushes `settings.json`) and `setAsset` call `flushPrefs`, so a quit inside the debounce
still lands in localStorage before the server copy is sent. The next start would otherwise drop that write: the
server copy replaces localStorage and deletes keys it does not have. Right-click on the pen (`bindAnnoReset`,
a long-press for a finger or a pen) resets every tool, the hold time and the stamp look, in place (a replaced
object would leave the other two annotators on the old one), and puts the brush in hand. Right-click on one
tool icon (`resetTool`) resets only that slot (`rect` also resets the old `ellipse` slot). `pokeStyles` repaints
every open toolbar.

**Saving (the write queue, `OB` in annotate.js).** No annotator writes rows with fetch() itself: `serverCreate` /
`stage` (the 300 ms debounced updates) / `serverDelete` put a full copy of the row into one module-level queue shared
by every annotator (lightbox, board, compare) — one entry per row id, the newest wins (`put {body, create}` / `del`,
`key` = asset / board id). The queue drains single-flight (creates and deletes one by one as POST upsert / DELETE,
plain updates in `/api/annotations/batch`, after two batch failures one by one as PATCH, which never revives a
deleted row), retries with backoff, aborts a request after 20 s, and shows a fixed badge (`.an-outbox`, click =
retry) while it fails. It is stored in localStorage per window (`sight-annot-outbox:v2:<id>` = {ts, entries},
refreshed every 5 s, ts 0 on pagehide); a start adopts the keys of windows that stopped refreshing. pagehide
settles every annotator (open editors commit) and sends the queue with keepalive (60 KB budget). `load()` lays the
queued and the lately landed (30 s, `OB.recent`) writes over the GET's rows (`obOverlay`). Invariants: leave an
asset only through `settle()` (blur an open panel field, `finishEdit`, `stage`) while `S.asset` is still the old
one; never write rows outside the queue (ordering per row id depends on it); `flush()` = stage + wait for the queue.

**Annotator store (`host.store`, R0a of docs/PLAN-coreline.md).** annotate.js makes no call to a server of its own:
no `/api/…` URL, no `fetch()` of the host's API, no `localStorage` read of a setting. What it needs comes from the
host: `host.store` (required), `host.getSetting(key)` → string | null (falls back to localStorage) /
`host.putSetting(key, string)`, and `host.author()` (the name in notes, replies, state events, the review state).
`host.userPanel?(anchor)` opens the host's "You" panel from the notes panel's person button (Sight: `openUserPanel`,
with `host.paintUserBtns` drawing the initials); a host without it (its author is the signed-in user: Coreline) gets
no person button.
`annotator.focusNote(id, assetId?)` → `Promise<boolean>` (Coreline's "Open in review" on a mirrored note): opens the
notes panel if closed (`togglePanel(true)`, so the reader's stored panel on/off becomes "on"), puts a status filter that
would hide the note back on "All", picks the note as a click on its card does (`goNote`: video seek, 3D view, board
fly-to; always picks, never toggles off) and scrolls the card into the list's view. A reply's id (an entry of a note's
`data.replies`, status events too) picks its note, scrolls to the reply and shows its drawings if its eye was off.
**Before the rows arrive** (no file set yet, `load()` in flight, no viewer bound, or an export gathering) the call
waits — one pending request, a newer call replaces it (the older resolves false) — and runs when the rows have landed
and a viewer is bound (end of `load()`, `bind2d`, `bind3d`, the export's end). Pass `assetId` (the id exactly as given to `setAsset`) when the note's file is
not open yet: the request then waits for that file, so the host may call it before or after `setAsset`. It resolves
false at once when the annotator is not mounted, the open file's kind has no review, or the panel cannot show (a host
without a reading panel, not drawing); later when the id is not among the loaded rows (rows that arrive afterwards
through `applyRows` are not waited for), when a file other than the request's is set first, or on `unmount`. A viewer
that never binds (a 3D model that fails to load) leaves it waiting until the next `setAsset` / `unmount`. Not handled:
a tracker lock banner may cover the panel (the note is picked under it), and the eye (`S.hidden`) still hides every
drawing. Test: `tests/test_r0h_focus.py`.
Sight's store is `app/static/sight-store.js` (`createSightStore({api})`); index.html makes **one** and gives it to
all three annotators, because the write queue is one per page and takes the first store it sees (it also sets
`RC.setImageSource(store.shotSrc)`). Imports are relative (`./keys.js`), so the module works under any URL prefix;
the tracker registry / adapters (`trackers-core.js`, `shotgrid-core.js`) are imported by the host, not here.
**CSS tokens:** the injected stylesheet reads every host token as `var(--an-<name>, var(--<name>…))` — `border`,
`border-strong`, `fg`, `accent`, `subtle`, `surface`, `surface-2`, `surface-3`, `muted`, `ok`, `font`, `canvas-bg`,
`bg`, `ui-k`, `bar-h`. Sight defines none of the `--an-*` names (so its own tokens apply); another host maps its
theme onto them (Coreline: `--an-fg: var(--ct-fg)` …). Do not define an `--an-<token>` in Sight.
**Narrow layout (R0d):** the annotator watches its host element (ResizeObserver). Below `host.narrowAt` px of the
host's own width (default 600; 0 = never; a board host never) the host gets `.an-narrow` and `--an-ph` (px), and
the panel sits under the player across the host's width, `--an-ph` tall (a share of the host's height capped by the
window: `sight.annotate.panelh`, default 45 %, 20–75 %; the top edge drags it). With the panel on, any narrow host
gets `padding-bottom: var(--an-ph)`, so a flex / grid host lays its player out above it; the wide rules
(`padding-right`, the bar and toast offsets, `--an-right`) are guarded by `:where(:not(.an-narrow))`, so wide is
unchanged. The lightbox's 3D controls on its bottom edge are lifted by `translate`. Give an embedding host a definite height
(a host whose height follows its content grows with the padding and settles over a few frames).
**Labels (R0e):** every user-facing string of annotate.js and `app/static/viewers/` (buttons, tooltips, menus, the
`?` list, badges, toasts, aria labels, placeholders, the report's / copied text's words) is looked up by a stable key in
`app/static/labels.js` (`LABELS`: key → Sight's English; exported, so a host can build its en.json from it).
`host.t(key, vars)` (optional, read at call time) answers a string with the vars filled in, or anything else to fall
back to English; it is asked only for keys the table knows, must return plain text (the annotator escapes it), and a
throw falls back too. Rules: `{name}` placeholders; a plural is `<key>_one` / `<key>_other`, asked for by the base key
with `vars.count` (the host picks its own forms; the English default uses `Intl.PluralRules("en")`); strings built
from parts are whole sentences per case (e.g. `notes.hintVideo` / `notes.hint3d`, `eye.show.guides`), never English
glued at run time. In HTML the annotator uses `th(key, vars)`: the text is escaped, a string var is inserted as given
(the annotator escapes it or passes markup such as `<b>name</b>`). Key groups: `tool.*` / `toolName.*`, `prop.*`
(`.title`), `opt.*`, `pattern.*`, `font.*`, `props.*`, `bar.*`, `panel.*`, `ex.*`, `rs.*`, `state.*`, `compose.*`,
`note.*`, `notes.*`, `filter.*`, `reply.*`, `event.*`, `views.*`, `pic.*`, `prev.*`, `ver.*`, `trk.*`, `stamp.*`,
`help.*` (the `?` list; `help.group.*` its headings), `msg.*` / `shot.*` / `ref.*` / `imp.*` / `bundle.*` / `eye.*` /
`onion.*` (toasts), `report.*` / `text.*` (the PDF's meta, copied text), `queue.*` (the write queue's badge: the first
annotator's labels), `plate.*` (caption-plate.js, which keeps its own English copy: it is inlined as a plain script by
the review page and the phone app), `vbar.*` / `vpos.*` / `vcache.*` / `view.*` / `m3d.*` (the viewers: their host's
`t`, Sight's `viewerHost` and `model3dHost` pass none). `compare.*`: compare.js (see Compare host below). A key never changes meaning: a new text is a new key.
`tests/test_r0e_labels.py` checks that every key the code names exists and drives a host whose `t` answers «key».
Not covered: what index.html draws around the viewers (the video bar's own DOM, the lightbox), `dictation.js`, the
tracker adapters' own messages (`e.message`), RC's pattern names elsewhere (review page, phone app).
**Permissions (R0f):** `host.can(cap)` → boolean (optional, asked at call time), for a host with per-role rights
(Coreline ADR-0039 enforces them on its server; its GET returns `caps`). Caps: `"write"` (draw, notes, replies, edit /
delete, reference images, picture texts, screenshots, `.srev` import, carry-over from the previous version, tracker
sync), `"noteState"` (a note's state switches), `"reviewState"` (the file's review state). No hook, or any answer but
`false`, = allowed (Sight passes none); a throwing hook = refused. Without `write`: drawing cannot be turned on
(`toggle(true)` → false and a `msg.notAllowed` toast; the lightbox's `#annoBtn` is hidden), the panel is read-only (no
edit / reply / delete buttons, no composer, double-click edits nothing, the attached picture's plate is not editable,
no carry-over / import / tracker ▾) — reading, picking a note, its frame / view still work. Without `noteState` /
`reviewState` their buttons render `disabled`. Every path refuses on its own too, whatever the UI shows: `commit(ids,
mutate, merge, cap = "write")` refuses before `mutate` (callers restore their live preview before committing) and
repaints; an undo / redo entry keeps its `cap` and is refused (left on its stack) without it; a move / handle / crop
drag, a Ctrl + right-drag resize and the eraser put the drawings back; `setStatus`, `addNote`, `addRefs`, `screenshot`,
`importFile`, `carryOver`, `trkSync` check first. The host calls `annotator.refreshCaps()` when its answers change (a
role edited live): without `write` it ends an open panel editor (refused), aborts a drag, leaves drawing, closes the
attached-picture view, and repaints the panel and buttons. `setAsset` leaves drawing when the new file's answer says
no. `annotator.can(cap)` gives the annotator's view. Rows already in the write queue are still sent (the server
judges them). Gated on `write` alone: a `.srev` import and a tracker sync, which may also change note states. Not gated:
the stored note previews (`store.previews.put` / `prune`, a cache) and settings. `tests/test_r0f_caps.py` (`tests/r0a_host.html?caps=1`).
**Compare host (`createCompare(host)`, R5 of docs/PLAN-coreline.md).** compare.js is hostable like annotate.js:
Coreline vendors it byte-exact under `/vendor/sight/` (its `tools/dev/sync-sight.mjs`) for its screening screen.
Rules: its imports are relative (`./keys.js`, `./video-cache-bar.js`, `./viewer-input.js`, `./cursors.js`,
`./labels.js`, `./review-core.js`; none of them imports a `/static/` path) — keep it so; every user-facing string goes
through `host.t` by a `compare.*` key of labels.js (bar texts / tooltips / aria labels `compare.<button>[.title|.aria]`,
layouts `compare.layout.<k>[.title]`, blends `compare.blend.*`, the timeline `compare.tl.*` / `compare.time*` /
`compare.mark.*` / `compare.lane`, chips `compare.chip.*`, `compare.add[.title]`, toasts `compare.msg.*`, the "?" list
`compare.help.*` — groups `compare.help.group.*`, key-column words `compare.help.key.*`, `compare.help.title` for the
host's overlay title; key combos like `Shift+M` stay as they are), Sight passing none. Host members:
- required: `store` (`mediaUrl`, `fps`, `loadRows` — the calls the video viewer makes), `mediaSrc(asset)` (the frame's
  source), `putSetting(key, string)` (`sight.compare`, the look), and `assetById(id)` (or `api(path)` for
  `/api/assets/<id>`); optional: `versionsOf(id)` (the "+ Add" menu), `t`, `container`, and the hooks listed in
  compare.js's header (`onOpen` / `onView` / `onPlaced` / `onTime` / `onClose`, `onAnnotButton`, `showHelp`,
  `openInLight`, `paintModes`, `toggleLib` / `libOn` (the ◧ button, Sight's library split), `loadTurn` / `saveTurn`, the cache and snap hooks), `getSetting(key)` → string | null (the
  look, `sight.compare`; without it localStorage, Sight's). `assetById` may answer a promise.
- bar buttons follow the hooks: no `toggleLib` → no ◧ (`.cmp-libb`); no `onAnnotButton` → no ✎ (`.cmp-annb`) and no A / C / Shift+H rows in `helpGroups()`;
  no `showHelp` → no `?` button nor its "?" row (`.cmp-hint` is always empty since 0.175: the bar's spacer); no `paintModes` → no ◱ place-holder (`.cmp-maskb`); `guides: false` → no guides button (`.gd-anchor`) nor its "?" row (Sight binds
  guides.js to `#guidesBtn` in `onOpen`). `.cmp-bar [hidden]` is `display: none !important`, so a host's own `.btn`
  rules cannot show them.
- optional store calls: `convertForPlayback` (missing: no playback copy when the browser cannot decode a file, and no
  scrub copies), `video.scrubUrl` (missing: no scrub copies — a drag seeks the files), `video.focus` / `video.cache`
  (missing: no RAM windows, no green on the lanes), `video.scrubAudio` (missing: no sound while scrubbing; the sound
  button still sets volume / mute). See "Compare scrub sound and host marks" below.
- `container` (an element, read at `open`): the `.cmp` overlay is appended to it as `.cmp.cmp-in`
  (`position: absolute; inset: 0`), so the host keeps its own top bar and gives the compare a positioned box of a
  definite size; a ResizeObserver on the container (and the stage) re-places the media. Without it: the fixed overlay
  on `document.body` (Sight). In a container the "+ Add" menu and the compare's toast are placed inside the overlay
  (`.cmp-in > …` absolute; without one both stay fixed on the window, as Sight's split view needs); the chip drag
  ghost stays `position: fixed` (a container under a CSS transform would offset it). `flash()` (module-level) is
  Sight's, always on body.
- the timeline row (`.cmp-tl`: speed · clock · track · loop) is drawn with `video-timeline.js` (a new relative import:
  Coreline's sync must take it too); it wraps: the track is `flex: 1 1 240px`, so when the buttons and the clock leave it less
  than 240 px (a phone, a narrow host frame — no media query, it follows the frame) it takes a row of its own.
Tests: `tests/test_r5_compare_host.py` (`tests/r5_compare_host.html` served under `/vendor/sight/`, `/static/` blocked).
**Compare scrub sound and host marks (0.196).** *Scrub sound:* compare imports `./viewers/scrub-audio.js` (and, through
it, `./viewers/viewer.js`, `./labels.js`: Coreline's sync must take them). One clip is heard — `C.sound`, a chip's 🔈
(at open the file compare was opened from) — in playback and while scrubbing: the lane playback plays is the lane a drag
sounds like, so the user hears what they picked rather than the selected / top layer changing under them. A drag (the
timeline or the picture: `scrubBegin` → `scrubPrepare`, `scrubTo` → `scrubHear(id, the clip's own time)`, `scrubEnd` →
`scrubSilence`) plays it; nothing while that clip is hidden or the playhead is outside it; silenced when the sound clip
changes or is removed and on close (`scrubAudioStop`). Store contract (the video bar's): `store.video.scrubAudio.status(id)`
/ `start(id)` → a Response of JSON `{state, sr, duration, rev}` (`ready | silent | failed | working | none`; `working` /
`none` are polled every 0.6 s), `range(id, rev, b0, b1)` → headerless s16le mono PCM bytes (206 with Content-Range, or
200 from byte 0; 404 = gone, asked again). `id` is the layer's asset id. The settings are the lightbox's
(`scrub-audio.js` `loadSound` / `saveSound`, localStorage `sight.vsnd` `{vol, muted, scrub}`, read again at each open
by compare and by the video bar), and apply to compare's playback too (only the sound clip's full-size element is
ever unmuted, at `vol`). The timeline's sound button (`.cmp-snd`, left of the loop) uses `pressGesture`: tap mutes,
drag up / down = volume (`.cmp-vpop`), right-click / long press = sound while scrubbing (`.scrub`, the accent). Texts
`compare.tl.sound[None]` / `.pct` / `.on` / `.off` / `.mute` / `.unmute`, toasts `compare.msg.scrubOn|Off`; the
"Caching sound…" toast is scrub-audio.js's own `vbar.scrubCaching`.
*Host marks:* `compare.setHostMarks(marks)` — any time, open or not (kept across open / close; each call replaces the
list, `[]` clears it). A mark: `{ id, t, tEnd?, label?, lane?, color? }` — `t` / `tEnd` in seconds: the clip's own time
when `lane` is a layer's asset id (the mark follows that clip's offset and is not drawn while it is hidden or not in the
compare; default colour the lane's), else the shared timeline's (default colour the accent). `tEnd > t` draws a range.
They sit in a band of their own (`.cmp-hmks`, 44 px, above the track inside `.cmp-trk`; shown only while a mark is
drawn), never over Sight's ticks (`.cmp-mks`, inside the track). Each target is 44 px wide and tall, centred on the mark's start (a range's bar is drawn
past it, `pointer-events: none`, so marks inside a range stay reachable); overlapping targets merge into one button with a
count (`b`), its tooltip listing them. `color` must be a plain CSS colour (`CSS.supports`), else the default. `lane` is
matched as a string (a host's numeric ids work). A tap / click seeks to the group's earliest mark, paused (a lane mark through `seekLayer`), then calls
`host.onHostMark(marks)` — the host's own objects, earliest first. Re-merged on every timeline paint and when the track
is resized (ResizeObserver). Stills-only comparisons have no timeline, so no marks. Texts `compare.hmark.one` /
`.many`. Tests: `tests/r5_compare_sound_marks_e2e.cjs` (`tests.test_r5_compare_host`).

Store members (`?` = optional: missing hides the control and skips the feature):
- rows: `loadRows(scope "asset"|"board", id)` → rows; `writeRow(req, extra)` → a Response-like `{ok, status}`, with
  `req` = `{op: "create", id, body}` (the full row, an upsert) | `{op: "patch", id, body}` (only `obFields`: `data`,
  `z_index`, `color`, the box, `shape_kind`) | `{op: "delete", id}` | `{op: "batch", items: [{id, …obFields}]}`, and
  `extra` = `{signal}` (a drain; aborted after 20 s) or `{keepalive: true}` (pagehide, called synchronously).
  **Stamps** (ms numbers): a create's body carries `created_at` (the loaded row's, or the time this client first
  wrote it) and `updated_at`; a patch / batch item carries `updated_at`; a delete carries `at`. `updated_at` is the
  queue entry's own time, so a stale entry replayed later carries its old time. Sight's server ignores all of them (it
  stamps rows itself). `loadRows` must return `created_at` / `updated_at` as ms numbers, `updated_at` being the
  server's own write time (`obOverlay` compares it with this machine's send time).
  **The store contract** (what the queue relies on): a create upserts; a patch / batch item of a row that is gone on
  the server is skipped, never revived; 2xx = landed; 4xx other than 408 / 429 = refused for good (dropped, the
  badge's note); anything else or a throw = retried with backoff; a batch that failed twice goes one by one.
- `setReviewState(aid, state, author)` → `{history}`; `versions?(aid)` → the version list; `fps(asset)` → number (0 =
  unknown); `mediaUrl(aid, {copy})` (the original for note-preview seeks); `convertForPlayback?(aid, onProgress,
  alive)` → `{ok}`.
- shots: `putShot(blob, type)` → `{id}`; `shotUrl(id)`; `shotSrc(id)` (a reference image's picture, "" = none);
  `shotBlob(id)`.
- `previews?` (stored note previews): `list(aid)` → `{keys, v}`, `url(aid, tok, v)`, `put(aid, tok, v, blob)`,
  `prune(aid, keep)`. Without it every preview is made in the browser each time.
- `exportReview?(kind "pdf"|"html"|"zip"|"package", payload)`; `importReview?(bytes, {restore, before}|null)` → a
  Response (404 = the media is not in the library). `exportKinds?` (an array of those kinds) narrows the Export menu
  to the listed ones (the per-file entries and a sequence's "all clips" block alike; the export backdrop shows only
  while a picture kind — pdf / html / zip — is listed); missing or not an array = every kind (Sight), `[]` = none.
  Coreline: `["package"]`. The "all clips" entries call `host.seqExport(kind)` with the menu's own names
  `pdf` / `zip` / `html` / `pkg` (not `package`).
- `trackers?`: `api(key, p, opts)`, `rows(aid)` (with tombstones), `importPackage(pkg)` — the link ▾.
- `dictation?(opts)` → dictation.js's `createDictationUI` (the mic; hidden without it).
- `video` (the video viewer's RAM window, scrub copy and scrub sound, R0b-2) and `model` (the 3D viewer, R0c):
  `resUrl(aid, url)` (a URL a loader asks for, resolved against `mediaUrl(aid)` → the sibling resource; Sight:
  `/api/model-res/<aid>?name=`), `nameUrl(aid, name)` (a USD layer's texture by bare name), `glbUrl(aid)` (the
  optional `.usdz` → GLB conversion; a failure falls back to three's USDLoader; `null` = no conversion: USDLoader
  straight away, no request, its own error on a broken file), `companions(aid)` → `[{slot, id}]`
  (pictures at `mediaUrl(id)`), `turns(aid)` / `setTurns(aid, n)` and `cam(aid, slot)` / `setCam(aid, slot, cam)`
  (Sight: the settings `sight.v3dRot` / `sight.v3dCams` through `putSetting`). These are the viewers' store members,
  not the annotator's.
- `mergesOnServer` (Sight: false). True: an undo / redo writes the restored note stamped now, part by part as
  `mergeRows` judges it (`undoStamp`): `edited_at` if the content differs from the note now (or it comes back from a
  delete), `status_at` if the state differs, `edited` on a changed reply, a dropped reply as a tombstone
  (`{id, created, deleted}`; state entries are kept). False (Sight): undo restores the old stamps, so an undone copy
  never wins a later `.srev` merge against someone's newer edit.
- Live updates (the annotator's API, not a store member): `applyRows(rows)` applies whole rows by id to the open file
  (`deleted_at` removes a row, also one with a patch queued here, which is dropped; a `status` row sets or clears the
  review state) and returns the ids changed now. Rows wait (`S.applyQ`, retried every 250 ms) while the file loads,
  during a gesture, while an editor is open (text / pin, a note / reply field, a caption plate) or while this window's
  review-state write is on the way. Left alone: rows of another asset / board or with no target, an older copy
  (`updated_at` below the newest seen, `S.seenAt`, or below a landed write's send time), a row with a write of this
  window queued or debounced. Undo / redo steps touching a changed row are dropped, so an echo of one's own write that
  the server changed (a merge) also drops that step. A changed row calls `host.onReviewChanged` (via afterChange):
  a host must not re-fetch and re-apply on it in a loop. Sight does not call it (`reload()` re-reads, clears undo).
  It assumes one clock: the store's `updated_at` and this machine's send times are compared (as in `obOverlay`). A
  state row older than the one held (loaded, applied, or this window's own `setStatus`) is ignored.
- `queue: {prefix, legacy?}` — the write queue's localStorage keys: prefix + window id per window (Sight:
  `sight-annot-outbox:v2:`, legacy `["sight-annot-outbox:v1"]`; default `annot-outbox:<kind>:`). The prefix ends
  with ":" and its parts hold no ":" (a key is adopted only when what follows the prefix has none). One store object
  per page: the queue starts on the first `createAnnotator` (`obStart`), another store throws. Window ids never hold
  ":" (the adoption rule depends on it).
