# Architecture — Phone app: structure, storage, home, video

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Phone app (mobile/, PWA)

"Sight Review" — local review on the phone (docs/PLAN-mobile.md stages 3–4). Plain HTML + ES modules,
no build step; `tools/build_pwa.py` assembles `dist/pwa/` (what GitHub Pages serves): `mobile/` plus
`app/static/review-core.js`, `review-draw.js`, `keys.js`, `caption-plate.js`, `model3d-core.js` and
`favicon.svg` copied to `core/` / `icons/`, the part of the vendored three.js a glTF needs
(`THREE_FILES`: core, OrbitControls, the loaders of every phone format and the modules they import) to `three/` (index.html's
import map: `three` → `./three/three.module.js`, `three/addons/` → `./three/jsm/`), and fills `%%VERSION%%` (APP_VERSION + a hash of every file) into `index.html` /
`sw.js` and the file list into `sw.js`. Relative URLs everywhere (it runs under `/<repo>/`).

- **Modules** (`mobile/js/`): `app.js` UI (home list, review screen, transport, cards, composer,
  viewer, exports, SW banner); `model.js` every change to the rows + `.srev` build / parse / merge
  (pure, Node-tested); `store.js` IndexedDB; `media.js` file kind / identity / probing / frame
  grabbing; `mp4.js` fps from the MP4 container; `report.js` report content + static HTML + PDF
  layout; `pdf.js` the PDF writer; `model3d.js` the 3D viewer (below). review-core / review-draw are classic scripts loaded first
  (globals `SightReviewCore`, `SightReviewDraw`); keys go through `core/keys.js` `runHotkeys`.
  `trackers.js` (was shotgrid.js before 0.108) every tracker through its adapter: the connections kept on the device
  (per kind, `storeKey("connection", "phone")`; ShotGrid `sight-review:sg`), link / sync, a home page per tracker and
  the tracker list: `trackers()` (entries like Sight's `/api/trackers`: id, kind, key, name, site, host, note) /
  `trackerOn(kind or key)` (connected = the form's `required` fields saved; ShotGrid: site + script + key), `TRACKER_KINDS` (core/trackers-core.js
  registry ∩ a device client + phone form), `trackerSettings(kind, ui)`, `connectTracker`,
  `trackerDisconnect` (drops the key only); `checkTrackers` fires `sight-trackers` when the list changed (after a
  save, on a `storage` event from another tab, on `visibilitychange`) and app.js re-renders the home screen. The ShotGrid tab / page / swipe, the person sheet's
  row and the review's *ShotGrid…* exist only while that tracker is connected (decision 10). The ShotGrid page's quick
  filters live in `sight-review:sgfilter`, its *Filter* sheet's conditions (core/filter-core.js) per project in
  `sight-review:sgwhere`.
- **Identity**: a review per media file, `key = assetKey(name, size)` = first 16 hex of SHA-1 of
  `lower(name) + "\n" + size` (mtime deliberately out: iOS reports the pick time for Photos).
  Re-picking the same file finds its review; Sight matches the app's `.srev` by name + size (its
  `asset.id` is the key, `path` = the name). A review imported from Sight keeps Sight's `asset`
  (id, path) so exporting back matches by id; its local key is still name + size.
- **Storage** (IndexedDB `sight-review`): `reviews` (list entry: asset, fps, counts, thumb data
  URL, kept / keepAsked), `rows` (`{key, rows}` — FORMAT.md rows plus `deleted_at`, tombstones
  kept like Sight's table), `shots` (`{id, blob}`), `frames` (clean pictures by `key|img` = the
  picture ≤ 1600 px and `key|t=<sec 3 dp>` = video frames, so cards / reports work without the
  file), `files` (the media: kept automatically when a file is picked — `autoKeep`, after the
  review is on screen; not when `meta.noKeep` (⋯ *Forget the file*) or the copy would take the
  storage past 90 % of the quota — then a hint says the review will ask for it again).
  `openReview` binds the kept copy when no file is passed; none → the stage's *Pick the file*. Saves are debounced 250 ms
  (`dirty()` → `flush()`), flushed on `visibilitychange: hidden`, `pagehide`, before opening /
  importing / exporting; a failed write stays pending and is retried (3 s / next flush). store.js
  reopens a lost connection (iOS drops it in the background) and retries a call once.
  Async work holds its own review (`rv`) and checks `R === rv` before touching the screen;
  `openReview` has a sequence number (the latest tap wins); late writes go through `putIfAlive`
  (not into a review deleted meanwhile). Back while the canvas / viewer / a sheet is open does not
  leave the review (`route`). `navigator.storage.persist()` is asked on the first file.
- **Rows** are written in Sight's shapes (`model.js`): `newNote`, `addReply`, `setNoteState`
  (status + `status_at` + an event in the thread), `editNote` (`edited_at`), `deleteReply` (reply
  tombstone `{id, created, deleted}` + its drawings' `deleted_at`), `deleteNote` (note + its
  drawings), `drawingRows` (review-core `drawingRow`, `data.note` / `data.reply` / ctx),
  `setReviewState` (= `Library.set_review_status`: one live status row, history unioned).
  Import = `mergeRows` with the package's `deleted` and a shot-id map (non-hex ids → SHA-1 of the
  bytes, as `review.put_shot`); the target review is the one holding most of the package's row
  ids, else name + size, else a new review from the package's asset (it then asks for the file).
- **Layout**: `#app.review` is fixed full-screen; `.slide` = `.player` (height `--ph` = viewport −
  `--pbh` 30 px; with `.compose` — a new note open — also − `--nbh`, the new-note bar's measured
  height) + `.pbar` (Notes Panel) + `.plist` (the scrolling list). `R.panel` (`setPanel`) adds
  `.open`: the slide moves up by `--ph`, the bar grows to hold the filters. The new-note bar is
  slid away (transform + visibility, so it keeps its measured height) unless `.open` or
  `.compose`. Back to the player: pull the list down from its top (`bindPanelPull`: a touch that
  started at scrollTop 0, > 60 px down; wheel up at the top after 300 ms without scrolling). The
  header (`.hdr`) and transport (`.tp`) float over the player, inset 8 px, on the canvas' bar style
  (`.rd-panel` from review-draw.js, put in the page by `DRAW.css()`; one style for both screens,
  half see-through via `--rd-ov`); they take the touches over their whole area.
- **Stage gestures** (`bindStage`, once per stage element): one finger — sideways ≥ 6 px scrubs
  (video), up 40 px opens the panel, down 60 px leaves the review, a tap = click (video: play /
  pause; picture: full screen). Two fingers: `R.pv {z, r, o}` (view only, not saved) as a CSS
  transform on `.sv` (wraps img / video / scrubimg / svg; `turnEl` still turns the children by
  `R.meta.view`); the finger left after a pinch pans; z < 1 snaps back to fit. The header's Fit
  button shows when not fitted. The pencil is a `.fab.pencil` in `.player` (bottom right; on a
  video `applyStageView` lifts it above the transport), matching the viewer's. `drawCanvas` passes `playerPlace()` (fitBox = the stage rect,
  nav = `R.pv`, onNav sets it) when the player is on screen (panel closed, no viewer).
  The root never scrolls (a scroll listener resets it); the list scrolls inside `.plist`.
  Themes: `html[data-theme=light|dark]` (Settings, `sight-review:theme`), none = system; the
  stage, overlays (`--ov*`) and the canvas (`--rd-*`) follow it.
- **Home open buttons**: two pickers, both into `openAny`. *Photo or video* (`label.pick-media`,
  `accept="image/*,video/*"`, one file) — on Android only such an `accept` opens the photo picker
  (gallery); *Open a file…* (`label.pick-file`, no `accept`, `multiple`: 3D models with their textures,
  `.srev`, any media) — with no `accept` Android offers only Camera / Camcorder / Files. iOS shows its
  photo library either way. Big `.opens` buttons while there is no review at all, otherwise two `.ib`
  icons in the bar (`.mini`); one set is removed once the list is in. Multi-file tests go to `pick-file`.
- **Home list**: `reviewRow` — swipe left / right uncovers the bin / eye (`.sw`), hold + drag
  reorders (`sight-review:order` in localStorage, new reviews first), hide for now =
  `sight-review:hidden` in sessionStorage. While dragging, the DOM is not reordered (that drops the
  held card's pointer capture): other rows slide by transform (by the held row's height), the row
  moves on release. The gestures live in `rowGestures(row, it, o)` (`o.open`, `o.menu`,
  `o.group`), shared by review rows and group headers (`groupHead`, no swipe).
- **Home taps / selection**: a tap acts on `pointerup` (`tapAct`; the click after is eaten — a
  click got lost when the page changed under the finger, e.g. right after a swipe back from a
  review), a click with no pointer (keyboard) acts on the click. A tap on a card toggles
  `homeSel` (`.sel`), on its picture (`.th`) opens the review; `.selbar` (Move to… / Hide /
  Delete) acts on all picked.
- **Bundles on the phone** (multi-clip stage 3): `importReviewFile` → `M.parseReviewFile`; a bundle goes
  to `importBundle` (per package `reviewKeyFor` + `mergeInto(key, pkg, bundleId)` — no toast / question /
  open; a duplicate key = "same file as clip N"), then `bundleGroup` (a UI group with `bundle: <id>`, made
  of the clips in no group yet). Review meta fields: `groups: [bundleId]` (every bundle the review came
  in), `changed` (time of the last user edit, `false` after a send; missing = never sent → counts as
  changed), `nomedia` (made by an import, cleared when the file is bound). `dirty(user = true)` sets
  `changed`; merges call `dirty(false)`. Group menu → `exportBundle(g)`: the group's keys plus every review
  whose `groups` has `g.bundle`, changed ones only (else asks), id = `g.bundle || g.id`; `offerFile`'s
  `onSent` (Download / successful Share) → `markSent` clears `changed` only if it still equals the value
  packed (`packageOf`). The single-review `.srev` export clears it too.
- **Sequences** (0.78): the group header's `.th` → `openSequence(g)` (opens `g.cur` or the first key; every
  `openReview` of a grouped review stores `cur`, `seqRemember`). In a review whose key is in a group the header
  has `.seqb` ‹ › (`seqGo(±1)`, also Page Up / Down, no wrap); the switch is `openReview(k, …, {replace: true})`
  — `history.replaceState` and the previous review's `pushed` carried over, so Back leaves the sequence.
  Swiping the header's `.ttl` sideways (> 50 px) = `seqGo` too (`bindTitleSwipe`).
- **Sequence bar** (0.88, `seqLoad` … `seqStop`): `.sqb` in the player's transport, under the timeline, when the
  review's group has 2+ videos (`seqInfo.items` = the group's visible video reviews: name, stored duration,
  other clips' marks read from their rows; rebuilt by `seqLoad` at each `buildStage`). `seqGeom()` = durations
  (the open clip's `durOf()`; unknown = mean of the known), offsets, total. Every clip is still its own review:
  moving into another clip = `seqSwitch` → `openReview(k, …, {replace, seq})` with `seqPend = {key, t, play,
  drag}` applied by `seqApply` on that clip's `loadedmetadata`. Drags (the bar; the picture scrub handed over
  past a clip's edge, `one.mode = "seq"`) run on **window** listeners (`seqDrag`), since the bar / stage holding
  the pointer is rebuilt at each cut. `ended` → `seqEnded` (next clip playing; after the last the first if
  `loopOn`; the element's own `loop` is off in a sequence). The last frame is held as a canvas `.seqhold`
  (`seqHold`, re-appended into the new stage by `buildStage`) until the new clip presents a frame (≤ 1.5 s);
  when the clip being opened has a cached frame for the time (`seqHoldPic`: its cache in `scrubPool`, or the open
  one's on a turn back) the hold is that frame as an `<img class="seqhold">`, updated on every move while it
  opens. On `loadedmetadata` the cache is taken over *before* `seqApply`, so the landing seek shows its frame;
  the window is planned (`cacheFocus`) after it, around where the clip lands.
  A play on across the cut (`seqSwitch(…, play)`) starts `seqRun`: the held `<img>` runs the next clip's cached
  frames at the clip's pace from `p.t` (`p.run` = the clock's start) while it opens, and `seqApply` hands that
  clock to the bridge (`bridgeStart(p.t, p.run)`, below) instead of a plain play from `p.t`.
  Any open that is not a sequence move (`opts.seq`), Back, `route` home → `seqStop`. Rate and hidden controls
  carry over on a sequence move. No preloading of the next clip (unlike Sight): a cut costs one open.
- **Review groups**: `sight-review:groups` = `[{id, name, keys, open, thumb?, bundle?, cur?}]` (localStorage;
  `thumb` = `{url}` a ≤ 200 px data URL or `{color}`); the order list holds a group as
  `"g:<id>"`. Any review (on its own or a member) held over the middle of another visible row's
  `.item` (`st.targets`: not its own group / siblings / the picked ones) and let go →
  `moveInto(keys, on)` (a review on its own → new group in its slot; a header or a member → into
  that group); a picked review takes every picked one. `groupKeys` / `takeOut` serve *Move to…*. `tidyGroups` (each render) drops keys of deleted reviews
  and dissolves groups under two members, putting the rest back in the group's slot. Members are
  ordinary rows in `.gm` (reorder among themselves → `g.keys`); a lifted group header is `.folded`.
- **Full screen** (`enterFS` / `fsUp`): Auto (`sight-review:fs` ≠ "0") requests full screen on the
  `pointerup` (capture) of a plain one-finger tap (≤ 12 px, ≤ 600 ms, no other pointer down; not
  on labels / inputs / text fields / links / sheets / `[data-nofs]` — the file picker), where
  `fsCan()` (the API exists, not standalone, not iOS). A full-screen exit the app did not ask for
  (Android back, Esc) disarms it until the next screen (`fsArm` in `renderHome` / `openReview`).
  Settings: Auto / Off.
- **Notes order**: by `data.created` for every kind (`notesSorted`, same in annotate.js) — numbers
  match Sight; the frame does not count.
- **Frame math** (`model.js frameIndex / frameTime`, same rule in annotate.js): a stored time is
  `(n + 0.01)·fd` to 3 dp and may round below `n·fd`; `frameIndex` recognises it (within 0.6 ms)
  and keeps frame n, other times are floored. Seeks go a quarter into the frame (`pumpSeek`;
  annotate.js `landAt`), so the player shows frame n whatever the rounding.
- **Video**: every playhead move goes through `seekTo(t)` (frame steps, marker jumps, the timeline,
  scrubs): snapped to its frame (`snapT`, never past the clip's last frame), shown at once
  (`R.scrubT` drives timecode, playhead, overlay; the ScrubCache frame), one seek in flight and the
  latest wanted time next (`R.want`, `pumpSeek`); `settle` when it lands and nothing is dragged
  (`R.dragging`). While dragging over a cached frame (`cachedAt`) `pumpSeek` sends nothing (`R.want` stays
  pending, the cached picture is the screen): the player seeks once, from `dragEnd`, to the last time, or
  when the finger rests 250 ms on a frame (`restT`). `settle` also wakes `whenSettled` (`settleWait`): a drag let
  go on the frame the player stands on settles with no seek. On adoption the cache takes the player's duration.
  **Play start from the cache** (`bridgeStart` / `bridgePlan` / `bridgeEnd` / `bridgeTailEnd` / `bridgeHalt`,
  `R.bridge`): the player is slow to start on a phone — a seek decodes from the keyframe before the frame
  (~5-10 ms a frame, 0.5-1.2 s far into a long GOP: phone clips, exports with one keyframe) and even a settled
  clip with sound takes ~0.25 s on Android from `play()` to its first moving frame (the device's audio output latency:
  the picture waits until its sound is heard; muted or with no sound ~0.03-0.06 s, whatever the codec). So
  `togglePlay` plays the scrub cache at once (its frames in `.scrubimg` at the clock `B.t0 + elapsed·B.sp`,
  `R.scrubT` follows it) whenever the player is not on the frame (seeking, `readyState < 2`, another frame) or is but
  slow (`lagNow(silentNow())` > max(0.07 s, 1.5 frames)); the player catches the picture up unseen. Silent
  (`silentNow()`: level 0 or `R.hasAudio === false`) it runs at `catchRate`; with sound it plays at its own rate with
  its sound from its start and the picture's clock slows to `BRIDGE_SLOW` (0.5) of the rate once it is past the frame
  the player stands on, and stays slow from the player's first moving frame (`B.ran`) to the handover (a speed picked
  from an estimate of the player's position stalled just short of the handover); `setVol` switches the mode mid-bridge — never a mute (un-muting a playing video
  stalls it ~0.2 s on Android) and never a rate change with sound playing (Android plays the ~0.2 s already in its
  audio output at the old rate: the player overshot the picture by that much). `bridgePlan` picks the plan with the
  soonest handover `h`: *stay* (not seeking, standing at or ≤ 2 s before the shown frame — a settled frame, a clip
  just opened at 0: played from there; or a seek already on its way there let finish — its cost less the time
  since its "seeking", `R.seekFrom` / `R.seekX`, all of it when that event has not come yet) or *seek* to the shown frame or one ahead (`costAt(x) = a + b·frames from
  its keyframe`, keyframes from `R.scrub.wc.gops`, no track: flat `s`; `+ o` for a clip's first seek or one sent over
  a seek in flight). Ready time `(cost·1.1) + lag`; if the picture would then be past x, `h = ready + lead / close`
  (silent: `lead` at the rate, `close = catchRate − rate`, `catchRate` = 2× capped at 4× — faster starves the decoder
  and stalls; with sound: `lead` at `BRIDGE_SLOW`·rate, `close = rate − BRIDGE_SLOW·rate`), else `h = (x − tn) / rate`
  (it waits for the picture). The handover must fall within the cached frames and 2 frames before the end;
  stay wins unless a seek is ≥ 0.15 s sooner (a seek's cost is a guess). No plan but the cache holds the clip to its
  end and ≤ 3 s are left: *tail* — the cache plays alone (no seek, no player play, no sound) and `bridgeTailEnd`
  ends the clip as if played (`seqEnded` into the next clip, else the last frame / loop). The player is played once
  `T + lag·rate ≥ x` (at once when behind; silent at `catchRate`); an rVFC watch hands over when its `mediaTime ≥ T −
  fd/2` at the frame's display time, a silent one switching to `catchRate` if it falls a frame behind; the cache picture shows
  the clock's frame all along (never held, so never a freeze). A tap on an ended clip plays from 0. `bridgeEnd` puts `playbackRate` (`B.rate`)
  back (the bridge touches neither `muted` nor `volume`); `rateNow()` reads `B.rate`; `setRate` re-bases the clock
  (`t0`, `at`, `sp`, `rate`, `cr`) and goes on. On Android (`androidAudio`) a pause after a play with sound (not
  muted, `hasAudio` not false) notes the frame (`R.padT`; any seek clears it): the device plays out the ~0.2 s already
  in its audio output after the pause, and the next `play()` goes on that far past the frame shown (`padJ`, learnt from
  the first frame off it, default 0.2). The next `togglePlay` with nothing pending bridges (`bridgeStart(…, jump)`):
  the cached frames play from the frame shown and the stay plan expects the player at `x = paused + padJ` — no seek
  (a seek back cost up to ~1 s on a phone clip, frozen whenever no cache could cover it). With no cached frames a
  plain play skips the `padJ`.
  Learnt: `seekCost` (`a`, `b`, `s`, `o`) from every seek ("seeking" → "seeked", `R.seekN`), `lagBy` (by codec —
  `wc.codec` first 4 chars, else the extension — and sound: `:m` silent — muted or a clip with none; `*` / `*:m` the last
  learnt, for a codec not seen yet) from the first moving rVFC frame after any `play()` from a decoded
  frame (the bridge's and plain ones, so a fast codec that stopped bridging still notices a slower start).
  Timeouts: not played within `h + 1.5 s` → stuck (its own play, `R.keepPic`); played but not caught up within
  max(2 s, h + 1 s) → late (its own picture once it shows one: `hideWhenShown`); paused from outside for 0.5 s →
  `bridgeHalt`. While `R.bridge`: the "seeked" handler does nothing (no settle),
  "play" keeps the cached picture, `playPend` holds the caches off; a tap = `bridgeHalt` (paused on the shown frame:
  `seekTo`), any `seekTo` ends it, the panel / a drawing session halt it, no bridge inside a drawing session; WebKit
  only once a `play()` of the element ran inside a tap (`v.sightTap`, set by `playTapped` with
  `navigator.userActivation`): a muted play outside a tap is allowed there, but un-muting it pauses it. No sound before the player
  takes over. `posNow()` = the pending / shown time, so quick steps add up. The timeline
  (`makeTransport`, `.tl`) puts markers, cache bar and playhead in the same track percent; a tap
  within 10 px of a marker lands on it. Its row: ‹ ◀ `fps` timecode `snd` ▶ ›. `vdrag(button,
  {begin, move(dy), tap, hold})` is the small vertical-drag control (pointer captured, stage /
  canvas never see it). Speed = `video.playbackRate` (0.1…4, `R.rate`; shown as `fps × rate`;
  tap → `snapRate` to the nearest `COMMON_FPS` by ratio, hold → 1). Volume = `volLevel`
  (`sight-review:vol`, per device; `applyVol` on each video, 0 = muted; `volWorks` false on iOS
  → only mute / unmute); `.volbar` at the left edge while set. Sound present: `R.hasAudio`
  (true / false / null) from mp4.js (`audio`: a `soun` track), Safari `audioTracks`, Firefox
  `mozHasAudio` — final, stored as `meta.audio` (`audioSure`); Chrome: a guess after 0.25 s of
  unmuted play with no `webkitAudioDecodedByteCount`, taken back if sound decodes later, not stored. `markerList()` = notes (by state: red / yellow / green ticks),
  drawings on other frames (grey dots), and the frames of the open drawing session / new-note draft
  (accent dots) — while a session (`R.drawS`) or a new note (`R.newOpen`) is open, *only* its own
  frames (a clean timeline; marker jumps and the timeline snap follow it); while a reply is
  written over the player (`R.replyTo`) the note's thread frames (`threadFrames`: its tick, dots
  for the other frames it / its replies drew on) and the reply draft's. `paintNewBar` repaints
  the markers.
- **Reply over the player** (video note, video loaded): `startReply(n, at)` → `R.replyTo` (the bar
  is `replyBar`: label, frame chips, ×, composer `{key: note id, multi, here}` — the pencil opens
  `drawVideo` on the frame on screen), panel closed, seek to the thread's first frame. The stage
  shows the note's drawings + the draft (`stageDrawings`). `sendReply` writes one drawing set per
  frame drawn on, each with that frame's ctx. `composing()` = `R.newOpen || R.replyTo` (the
  `.compose` layout, `els.where`); starting a reply closes the new-note bar (its draft stays).
  Selection: `R.curNote` is the selected note, the only card `.cur` (`paintCurrent`, pictures too);
  cards on the frame shown get `.here` (lighter), so play / scrub never move the selection. Set by
  a tap on a card (`selectNote`: seek to `noteFrameList(n)[0]`), a picture tapped (`openThread`
  selects only — no seek while the viewer is up, see RECENT 0.35.4), a marker step landing on a note's frame (`jumpNote`), a
  reply, `goTo`, `showNote`. Controls hidden: `setClean` → `.review.clean` (CSS hides `.hdr`,
  `.tp`, the pencil, `.playbig`, `.pbar` with `--pbh: 0` while the panel is closed; `.fab.showui`
  brings them back). Picture notes / no video: the inline composer in the card (`R.openReply`). A sideways drag on the stage scrubs
  from the current position (`scrubStep`: ¼ frame per px, up to ×12 with finger speed, Shift ¼;
  starts after 6 px of mostly-horizontal movement; the click right after a mouse scrub is
  swallowed); a swipe up on the stage opens the panel. No play button in the transport (tap the
  picture / Space; the big one shows until first play). `togglePlay` first sends the pending /
  in-flight target (`R.want` / `R.scrubT`) to the player, so play starts on the frame on screen —
  but not when the player already stands on / is seeking to that frame (`currentTime` reads the
  target while seeking): setting it again restarts the decoder's seek from the keyframe;
  `.scrubimg` has `pointer-events: none` (it hides as its seek lands, often mid-tap). The player's time is
  the truth; the frame on screen is `floor(t/fd)`; stepping lands on `(frame + n + 0.01)·fd`
  and a new note / drawing ctx is `{t: frameStart(t), hold: 0}` = `(frame + 0.01)·fd` to 3 dp, so it
  shows on exactly that frame (same rule in Sight's annotate.js `frameStart` / `stepFrame`;
  both keep the raw time while the frame rate is still a guess); the overlay shows
  `ctxVisible(ctx, {t, fps})`. fps comes from the MP4 / MOV container (`stts` of the video track,
  averaged); otherwise it is measured while playing (`requestVideoFrameCallback`, gaps near the
  median averaged, snapped to a common rate within 1.5 %), 25 until then (shown as "≈25 fps").
  Frames for cards, reply drawings and reports come from a second hidden `<video>` (`Grabber`,
  one seek at a time) and are cached in `frames`.
- **Debug log** (`debug.js dbg`, Settings → Debug log, `sight-review:debug`): `dbg.log(ev, data)` is a no-op
  while off; on, events go to an in-memory ring (40,000) whose tail (6,000) is saved to localStorage when the
  page is hidden and shown as "previous session" after a reload. Sources: ScrubCache (`turn`, `c.open`,
  `c.plan`, `c.part` — part, rate, seek ms, frames got vs presented, gaps, why it ended —, `c.busy`, `poke`,
  `c.dead`, `c.release`, `c.broken`), the visible player (`dbgPlayer`: play / playing with the delay since
  the tap, waiting, seeking / seeked ms), stage `ptr.down` / `click` / `tap.play`, long tasks, errors, and a
  `sample` each second (playhead, player state, every cache's runs). *Send debug log…* → `offerFile` with
  `dbg.text()`: a header (device, app) then one JSON array per line `[ms, event, data]`.
- **Scrub cache** (`media.js ScrubCache`): ≤ 640 px JPEGs of the frames around the playhead, keyed by
  each frame's own presentation time (`mts` sorted, `urls` by ms) — never on a grid of a guessed rate (a
  WebM's rate is unknown until played; a 25 fps grid lost every sixth frame of a 29.97 clip). Two ways to
  fill it: **WebCodecs** for an MP4 / MOV (non-fragmented) whose codec `VideoDecoder.isConfigSupported` takes
  (avc1/avc3, hvc1/hev1, av01, vp09): `mp4.js videoTrack` reads the first video track's sample table (offsets,
  sizes, pts = (dts + ctts − first non-empty edit's media_time) / timescale — the player's currentTime; on WebKit
  leading empty edits are added as a delay (AVFoundation plays them, Chrome does not); `sorted` = the shown pts; sync
  samples → `gops` with their presentation span; `rot` from the tkhd matrix), a part decodes every GOP that
  shows a frame of it from its keyframe (`fetchWc`: one `blob.slice` per GOP, ≤ 4 chunks queued, ≤ 6 JPEGs
  encoding), each output frame drawn turned by `rot` and closed at once — every frame, no seeks, no hidden
  `<video>`. With WebCodecs a gap between cached frames is a hole only if `sorted` has a frame inside it
  (variable frame rate, before the first / after the last frame: no re-decoding). A decoder with chunks queued
  and no frame for 2 s, or a flush over 3 s, is a `watchdog` error; a frame the canvas cannot draw too. Container
  colours (`colr nclx`) go into `cfg.colorSpace` when the stream says none. A mirrored tkhd matrix → hidden
  player. An H.264 stream with no colour description (no `colr nclx`, no SPS VUI colour: `avcTagged`) under
  720 px is decoded as BT.601 (`cfg.colorSpace`): the player takes such SD for 601, a VideoFrame for 709
  (checked in Chromium: tagged SD and untagged HD agree as they are). A decoder error counts in `wcFails`; three
  and that cache uses the hidden player for good. Otherwise (WebM, no WebCodecs) the **hidden player**: frames
  from `requestVideoFrameCallback` while it plays a part muted; holes of ≤ 3 frames between cached ones cost
  `LATE` (each is a seek from the keyframe, 0.5–0.8 s on a phone — they starved the rest of the window). The host calls `want([{lo, hi, from, end, base}])`: frames outside every range are dropped,
  missing parts are fetched cheapest first — cost = distance from the range's `from` (behind it × `wb()` =
  AHEAD / (1 − AHEAD)) + `base` (the range's own distance from the playhead in the sequence) — forward parts
  played through by a hidden muted player (rate 1.5–4, ≤ 60 presented frames/s, `CHUNK` 2 s ahead of `from`,
  1 s behind it), parts ≤ 6 frames sought frame by frame; a part that yields nothing is not asked again until
  the ranges change (`dead`). A range edge must move > 0.5 s or 5 % of the window for a re-plan (evict, the
  running part dropped); a move of `from` / `base` alone is taken at once without a re-plan (the running part
  ends only if `from` left it: `jolt`). Several caches take turns on the decoder (`turnTake` / `turnGive`):
  the cheapest next part wins (`costOf`), the owner yields only to a part cheaper by `TURN_HYST` (3 s), `prio`
  breaks ties; only the owner keeps a hidden player (`turnPick` releases the others' — phones have few
  hardware decoders; a `VideoDecoder` counts as one); an idle cache gives its player back after 3 s; a failed open is retried twice
  (1.5 s / 3 s, a deadline not woken by re-plans), then `broken`. `ScrubCache.busy()` (host: a play starting
  until `playing` + 300 ms, the visible player seeking, or stalled while playing) keeps every cache off the
  decoder, and `poke()` (on the player's `play` / `seeking`) stops the running part at once. `span(t)` = the
  unbroken run around t; `runs(gap)` = every run, gaps of ≤ `gap` frames ignored (the
  green strip: `runs(3)`, all of them). App side (`cacheFocus`, called from `paintTime`): window = `MAX` (1500) frames, `AHEAD`
  (Settings → Cache ahead, `sight-review:cacheAhead`, 50-90 %, default 70) ahead, the rest behind; past the clip's end / start the rest goes to the next / previous clip of the
  sequence (`seqGeom`, loop on wraps) as a cache of its own in `scrubPool` (file from the `files` store), else
  to the other side. A move along the sequence parks the current cache in the pool (`closeReview(park)`)
  and the clip opened adopts its pooled cache (prio 0); any other close empties the pool. Shown in
  `.scrubimg` over the player while a seek is on its way: a drag shows `near(t)` (the closest), a step /
  jump only `exact(t, fd, n)` (that very frame, by `round(mt / fd)`) — a neighbour would look like a jump
  back. It is hidden only once the player has *presented* a frame of the new position (`hideWhenShown`:
  rVFC after `seeked`, ≤ 250 ms) — `seeked` comes before the paint (Safari), and hiding then flashed the old
  frame. No rVFC (old WebKit): no cache.
