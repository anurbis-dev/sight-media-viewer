# Architecture — Filter, smart collections, trackers

Part of the architecture notes; the map of all parts is `docs/ARCHITECTURE.md`.

## Library: filter, smart collections, trackers

**Filter builder** (Filter ▾ in the top bar; app/static/filter-core.js, `SightFilter`). A tree
`{op: "and"|"or", c: [cond | group]}`, cond `{f, o, v}`; a cond or a non-root group may carry `off: true` (its box in
the builder unticked: kept in the tree and in smart rules, dropped by `clean`, so by `count`, `toLibWire` and every adapter's `toConditions`); one UI (`mountBuilder`) for every source, the fields
differ. Library: `LIB_FIELDS` (name, kind, ext, tags, rating, mtime, added, path, note, review), the raw tree in
`state.filter.where` (kept across sidebar picks like `q`, saved as `sight.filter.lib`), sent as
`GET /api/assets?where=<json>` in the wire form (`toLibWire`: incomplete rows dropped, dates resolved to local
epoch-ms bounds) and ANDed in `Library._clause` by `where_sql` (whitelisted fields / ops, ≤ 4 levels, ≤ 100
conditions; anything else → 400). Also in the scoped "Remove missing" (`/api/missing/purge` body `where`).
ShotGrid project: `trkSrc.where` (`sight.sg.where`, the adapter's `storeKey("where")`), fields from the Version schema (the adapter's `filterFields`, shotgrid-core.js: text, entity,
status / list with `valid_values`, date / date_time, number, checkbox), sent by `browseVersions` as a REST **hash**
filter (the adapter's `toConditions`, content type `api3_hash+json`) ANDed with the bar's own filters; without conditions the
array format is used as before. `filterFields(schema, {seen, tree})`: a list / status field with no schema choices offers
the values seen on loaded Versions plus the ones the tree names (both apps pass `seen: {sg_status_list}`).
Phone (stage 3d): build_pwa ships filter-core.js as `core/filter-core.js`; the ShotGrid page's *Filter* button opens
`mountBuilder` in a bottom sheet (`.flt-sheet`, mobile/js/trackers.js `openWhere`), the tree per project in
localStorage `sight-review:sgwhere` (`{"<host> <project id>": tree}`, newest 100), sent through the same
adapter `toConditions` → `browse(…, cond)`. Since 0.108 filter-core.js holds no tracker code: a tracker's fields and its filter form are its adapter's (`filterFields` / `toConditions`), built on filter-core's generic `clean` / `fieldOf` / `opsOf` / `isGroup` / `dayStart` / `namedIn`. Smart collections are Sight-only (they live in the library DB; the
phone talks to ShotGrid directly). Text comparisons in SQL (the search box `q` and the filter builder) use `ulower` (Python `str.lower`) so non-ASCII, including Cyrillic, folds; SQLite's own `lower()` is ASCII-only and is not used on these paths.
**Smart collections** (stage 3c): rows of `collections` with `rule` (JSON — the client's raw tree, not the wire form;
≤ 64 000 chars, `_rule_json`) and no members (`add_to_collection` ignores them; nothing nests in one; `parent_id`
forced NULL for tracker ones). A tracker project's one also has `tracker` (the tracker key "<kind>:<host>") +
`tracker_project` (TEXT) and is drawn under its project in `renderTrackerSource`, not under Collections; a ShotGrid one
also fills the pre-0.107 `sg_site` (host) / `sg_project` (int) for an older Sight, and rows with only those get their
key on every launch (idempotent UPDATE in `_migrate`). `/api/state` → `rule`, `tracker`, `trackerProject` (string),
plus `sgSite` / `sgProject` (compat); `POST /api/collections` takes `tracker` + `trackerProject` (or the old `sgSite` +
numeric `sgProject` → `shotgrid:<host>`), `PATCH {rule}` changes a smart one's rule only. Client: `state.filter.smart`
(library) / `trkSmartOn` + `trkSrc.setSmart(tree)` (tracker project) — while set, `libTree()` / `trkSrc.where` return
the smart rule, so Filter ▾ and `params()` use it and edits go to `saveSmartRule` (PATCHes serialised; `smartPending`
keeps the local rule over a stale `/api/state` until the server returns the same). The free tree (`state.filter.where` / trkSrc's own) waits
underneath; *Save as smart collection* moves it into the new row (`saveAsSmart`). Counts are not shown on smart rows
(each would cost a filtered COUNT on every `/api/state`).
**Tracker adapters** (docs/PLAN-trackers.md decision 11, stage 5b). Several trackers can be connected at once; the
UI is one for all and talks to a tracker only through its **adapter** — one per *kind* on the client ("shotgrid", "coreline" since 0.135 —
docs/CORELINE.md), one per configured *site* on the server (0.110: several sites of one kind can be connected at once;
each is a tracker of its own). A tracker is kind + site; the **tracker key** `"<kind>:<host>"` (host = `URL.host`: lowercased, default port
dropped — `app/trackers.py host_of / tracker_key / split_key` and `SightTrackers.hostOf / key / split` follow the same
rule — WHATWG canonical hostnames: IPv6 compressed without a dotted tail, IPv4 in any spelling as a dotted quad, punycode,
percent-decoded; http(s) only —, tests/test_trackers.py checks they agree; `valid_site` refuses a hostname the browser
would spell differently (ShotGrid's `configure` first rewrites a saved site to that spelling with `canonical_site`; a non-ASCII
hostname is refused, never converted — Python's IDNA 2003 differs from the browser's for ß / ς), and a host stored *without* a scheme (a link's `site`, an old `sg_site`) goes through
`host_norm` / `tracker_key_of_host`, which keep its port and guess no scheme) files everything kept per tracker: sidebar source rows
(`data-tracker`), smart collections (`collections.tracker` + `tracker_project`), a file's link (`tracker_links`).
- *Server* (`app/trackers.py`): `Trackers(home)` is the registry (made once in `build_app`): per kind, one adapter per
  stored site — `cls(home, slot)`, `cls.slots(home)` (ShotGrid: `shotgrid.json` = slot 1, the file every pre-0.110 Sight
  kept its one site in, read as is; `shotgrid-<n>.json` more), instances kept for the process (tokens). `sites(kind)`,
  `by_key(key)` (any stored slot, connected or not), `get(kind)` = the kind's **primary** site (the first connected and not paused, else a paused one, else
  the first stored, else slot 1), `resolve(ref)` (a key, or a kind → primary), `spare(kind)` (where *Add Tracker*
  saves: the first stored site not connected — its settings kept from a Remove —, else a new slot, written only by
  a save; `spare(kind, slot)` = a slot pinned by the page, 409 once it is connected), `configure(a, data)` → the adapter
  holding the settings (refuses a site another *connected* slot has — `TrackerError` 409 — and drops a stored
  not-connected slot with the same site: never two slots of one site; when the dropped one is slot 1 the saved settings
  move into it, `take_over`, so the first site stays in `shotgrid.json`), `idle_cache(kind)`; `by_key` prefers a
  connected slot. A slot past the first needs a site (400 "The site is needed"). The
  adapter interface (duck-typed, listed in the module docstring; `ShotGridService` implements it): `kind`, `name`,
  `tracker()` (its `/api/trackers` entry while connected), `site()`, `status()` (never a secret; `configured`,
  `ident` = "another connection" when it changes), `configure(data, taken)`, `forward(method, url, body, headers, sudo)`
  (the page's client goes through it; the server adds the credentials), `parse_media_id(str)`, `picture(id, kind,
  stamp)`, `fetch_media(id, root, can_open)`, `media_dir()` (the kind's one folder / library source), `cache_dir()` (this
  site's `<media_dir>/<host>`: its downloads, size, limit, *Clear cache*), `cache_info()`, `clear_cache()`, `slot`,
  `slots(home)`, `stored()`, `remove()`, `take_over(other)`; errors are
  `TrackerError(status, detail)` (`SgError` is ShotGrid's subclass). Routes: `GET /api/trackers` →
  `{trackers: [{id, kind, key, name, site, host, note}], kinds: [{id, name}], cacheSources: [source id]}` (id = kind,
  as before 0.107 — not unique with several sites: use `key`; `note` e.g. "as reviewer"; every kind's media cache source,
  connected or not); `/api/trackers/{ref}/status | config | fetch (GET/POST/PUT/DELETE) | thumb/{id}?pic=image|filmstrip&u= |
  open/{id} | local/{id} | forget/{id} | cache | cache/clear | link/{asset}` (`open` → `{asset, record, fresh}`, or
  `{errors, gone: true}` when the entity was deleted on the tracker — `TrackerError(gone=True)` from the adapter's
  record lookup (ShotGrid: its own 404, confirmed by a read with `options[return_only]=retired` — 200 = in the trash,
  its 404 again = purged; anything else is not "gone", `ShotGridService._raise_if_gone`); `local` → `{asset | null}` from the cache without a tracker call, `cached_media()`; `GET reviews` → `{items: [{asset, link, state, loose, notes: [{id, open, data}]}]}` — every file linked under the site's key with its local review for the tile chips (`Library.tracker_reviews`; `data` without text / pictures / replies); `PUT open {counts: {asset: n}}` → `tracker_links.open_remote` (`Library.set_tracker_open`, existing links only, a relink resets it): the linked record's open notes as the page read them (index.html `trkOpenRefresh`: `/reviews` → one `adapter.openNotes` per 200 records; on a change of the connected list, Force rescan, after a sync, a focus re-check at most every 5 min) — Reviews → Open notes counts / filters a file with local open notes OR `open_remote > 0` under a key in `Library.live_trackers()` (the server's connected, not paused sites; `Library._open_sql`); `forget` deletes
  the cached file + upload mark, link and index entry, `forget_media()` + `Library.drop_entries`) — ref = a tracker key (URL-encoded or not; any stored site) or a kind
  (its primary site); `status` / `config` / `cache` with a kind and `?spare=1` = `spare(kind)` (`&slot=<n>`: pinned to
  the slot a first answer named — status carries `slot`); `cache?idle=1` /
  `cache/clear?idle=1` with a kind = its files of no connected site; `status` carries `key` (this site's) and `kind`
  (an unknown kind / key → 404; the same guards as before: `X-Sight: 1` +
  a local Host for anything that acts, a local Host for thumbnails). **Compatibility:** every pre-0.107
  `/api/sg/…` route and `/api/trackers/<kind>/…` stay aliases of the kind's primary site — for a single-site user the
  one site, exactly as before; `/api/sg/…` = kind "shotgrid" (same handlers; `/api/sg/thumb` keeps `kind=`), for the
  tests, scripts and the proxy-worker protocol; `/api/sg/open` answers `{asset, version, record}`.
- *Sign-in and expiry* (0.177): `POST|GET|DELETE /api/trackers/<ref>/signin` = an adapter's browser sign-in with the
  user's own account (ShotGrid only, docs/SHOTGRID.md "Sign in"). An adapter error with `expired=True` (the user's
  sign-in ended on the site) answers 401 + `X-Sight-Session: expired`; the page's `window.fetch` wrapper (index.html,
  installed before any tracker call) holds such a call for the re-login window and repeats it after a renewal — so no
  caller handles expiry itself. Form fields may carry `when: {field, is}` (shown only for that value; trackers-core.js
  `mountForm`) and `save: false` (display only); `settings.signOut` is merged into the Remove body.
- *Links* (`Library.get_tracker_link / set_tracker_link / drop_tracker_link`, table `tracker_links(asset_id,
  tracker, link, state, updated_at)`, PK asset + tracker key): the route files a link under the key of the addressed
  site as configured **now**, so a link made on another site is not shown (nor synced against the wrong site) and comes back
  when that site is configured again. Migration: the pre-0.107 `sg_links` rows are copied once under
  `"shotgrid:" + host_of(link.site)` (meta `tracker_links_from_sg`; once only, so a link dropped later is not revived;
  a row whose link JSON is unreadable is left behind); `sg_links` itself is left as it was and never written again.
- *Client* (`app/static/trackers-core.js`, plain script, global `SightTrackers`, Node-loadable, shipped to the phone
  as `core/trackers-core.js`): `hostOf`, `key`, `split`, `adapter(kind)`, `adapterOf(entry)`, `kinds()`. Adapters
  register by pushing onto `globalThis.SightTrackerAdapters` (load order free). The client adapter interface is listed
  at the top of trackers-core.js (id / name / short / media names, the browser bar's entity types and status field,
  `serverClient(site, ref)` (ref = the tracker key), `projects`, `entities`, `mediaFields`, `filterFields`, `toConditions`, `browse`,
  record accessors, filmstrip, `fmtField`, `siteHost(site)` (the host links and rows carry — every link is built and
  compared with it, never with the server's entry host), `findMedia`, `loadLink`, `linkOf`, link accessors, `linkedIdOf`,
  `recordSub`, `sync(o)` (`o.settings` = the connection's settings, the adapter picks its own options from them),
  `storeKey(name, app)`, `settings` (the declarative settings form, below), and for a device holding the credentials
  itself (the phone) `deviceClient(cfg)`, `deviceHint`, `deviceNote`, `pictureUrl(rec, "image"|"filmstrip")`,
  `mediaSource(rec, {still})`, `download(client, url)`). ShotGrid's is `SightShotGrid.adapter` (shotgrid-core.js); its
  `storeKey` keeps the pre-0.107 names — Sight's page `sight.sg.fields / filter / where / project`, the phone's
  (`app "phone"`) `sight-review:sg` (connection), `sgfilter`, `sgfields`, `sgwhere`, `sg.project`, the Cache Storage
  `sight-review-sgthumbs` and its key prefix `https://sg-thumb.invalid/` (nothing to migrate). Several sites (0.110):
  `SightTrackers.siteLabel(t, list)` names a site only while another connected tracker of its kind is listed (first host
  label + port, the whole host when those clash or for an IP: "SG · studio-b ▾", phone tab "SG · studio-b");
  `storeName(a, name, app, host)` = `storeKey(name, app) + "@" + host` is where a per-site UI setting is written (Sight:
  `fields`, `filter`, `where`, `project`; the phone: `filter`, `fields`, `project` — `where` is per "<host> <project>"
  already, the thumbnail cache keys carry the host) and `readStored(get, a, name, app, host)` reads it, falling back to
  the per-kind name — for the owner host only (`storeKey("legacyHost", app)`), recorded eagerly by `claimLegacy(get,
  set, a, app, hosts)` while unset and exactly one host is given (Sight: `refreshTrackers` with the kind's connected
  sites; the phone: at start, the host of its pre-0.110 connection, `legacyConnectionHost`), never by reading order;
  no owner = no fallback (a pre-0.110 value is kept, nothing migrated; writes never go to
  the old name).
- *Settings form* (0.108, `adapter.settings`, rendered by `SightTrackers.mountForm(host, adapter, app, {parts})` in both
  apps): `fields` in order — `{name, label, type, placeholder?, title?, apps?, input?, part?, clean?}`, any text may be
  `{sight, phone}`; types `text`, `secret` (never shown back; `has` = the status flag, `keptWith` = the fields it goes
  with, `lostText`), `checkbox`, `pairs` ("Name = value" lines ↔ object), `number` (> 0 else 0), `custom`
  (`build(document, app) → {el, get, set}`, `empty`: a section too specific for the types — ShotGrid's note status codes);
  `required` (connected = all set, the phone's test), `needs` (the same in words), `intro.phone`, `disconnectTitle`,
  `testTitle`, `saveError`, `cache.clearTitle`. Helpers: `formFields(a, app)`, `secretOf`, `formReady`, `secretLost`,
  `formStored(a, app, status)` (Disconnect's body: the stored values, the secret ""). The form's `read()` returns a
  secret only when typed (Sight's server keeps its own; the phone keeps the stored one while every `keptWith` field is
  unchanged) and does not `clean` (the phone applies `clean`, e.g. ShotGrid's `siteUrl`; Sight's server cleans itself).
  Sight renders a field with `part: "cache"` (ShotGrid's media cache limit) in the block's cache box with the cache line
  and *Clear cache*, shown while connected. The two apps' field order is the form's (one order for both).
- *Stored as before, mapped at the boundary:* the review rows' ShotGrid ids (`data.sg`, reply `sg`, FORMAT.md) are the
  ShotGrid adapter's own; the phone keeps its ShotGrid connections (0.110: a list `sight-review:sg.connections`, one
  entry per site; the pre-0.110 single `sight-review:sg` is read as the list while none is stored and never written
  again) and browser filters
  (`sight-review:sgfilter` / `sgwhere`) under the same names (the adapter's `storeKey(name, "phone")`); the media /
  thumbnail caches stay under `<SIGHT_HOME>/sg_cache/`.
- *Phone review links* (0.108): `reviews.meta.trk = {"<tracker key>": {link, state}}` (mobile/js/trackers.js
  `reviewLinks` / `reviewLink` / `setReviewLink` / `linkReview`). A review saved before 0.108 has ShotGrid's in
  `meta.sg = {link, state}`: read as the entry under `"shotgrid:" + link.site` (the host as stored, port kept, no
  scheme guessed — like the server's `sg_links` copy), never written back there; the next `setReviewLink` (link, unlink,
  sync) folds it into `meta.trk` and deletes `meta.sg` (a `meta.sg` without a readable site is left alone). A key in
  `meta.trk` wins over `meta.sg`. Only the phone ever had `meta.sg` (the `.srev` carries neither).
- *Page* (index.html): `trackers` (connected entries) / `trackerOn(kind — any site of it — or key)` / `trackerByKey` /
  `trkStat` (ref → status: every kind's primary + every connected key) / `trkCacheIds`; everything else is keyed by the
  tracker key, never the kind; the sidebar draws a source row per connected tracker (`renderTrackerSource(wrap, t)`, placed among the folder rows
  by `srcEntries`: folders in the server's order, each tracker after the folder it was last dragged below — `state.srcMix`
  in the layout, keys = folder id / `t:<tracker key>` = each row's `data-ord`; `bindSrcDrag` reorders both kinds; a tracker
  row's icon hides / solos it like a folder's — `srcOff` key `t:<key>`, sends its `cacheSource` in `off`; state per key in `trkTree`), a project opens through `openTrkProject(t, p, smartId)`
  with that tracker's item source (`trackerSource(t)`: one `createTrackerSource` per key, the top bar's type buttons `#trkSeg` shared; no bar of its own — entity / status sit in `#filterPop`'s `.flt-ctx` section under the conditions and count on the Filter button, the tile fields are `#viewOptPop` while a project is open);
  grid items are `{id: "trk:<id>", trk: record, kind: "trkmedia"}`. Their review chips (`paintCardBadges`, 0.155): open = the record's open notes from `adapter.openNotes` (asked for the tiles painted, batched by `trkRvQueue`) + the linked local copy's open notes whose `adapter.noteKey` is null or not listed by the tracker; the dot = the local copy's loose drawings (`/reviews`, `looseLive` ahead of the save). `tracker-source.js reviewsReset(true | {asset} | {record})`: Force rescan / project opened, a local review changed (`onReviewChanged` → `trkReviewChanged`); a failed read is not retried until a reset. A view (tracker + project + type + entity +
  status + search + filter) is kept in memory and in IndexedDB `sight-tracker-views` (`tracker-view.js`): opening it
  paints the stored rows, then `sync()` reads only records newer than the newest stored stamp and merges them by id
  (a newer stamp replaces that row; a new row is inserted by time when it belongs in the pages already loaded; a
  retired id that the active read did not also return is removed). Further pages load only past what is stored.
  The source row shimmers while the first project list is in flight and is red when the site does not answer; it is
  not removed until the user disconnects. Tracker thumbnails take at most 3 of the browser's 6 connections to
  localhost (the event stream holds one). The event stream refreshes `last_heartbeat` every second so the packaged
  watchdog does not quit while those sockets are busy. annotate.js shows a link ▾ per connected tracker
  (`host.trackers()`; `data-tracker` = its key; label = `adapter.short` (+ " · " + `siteLabel`) + " ▾", ShotGrid "SG ▾")
  with one popover `.an-trk` (`trkState.key`; routes `/api/trackers/<key>/…`, `trkAdapter(key)`). On each `load()` of a
  linked file `trkCheck` reads the tracker's notes on its entity (`adapter.openNotes`, keys by `adapter.noteKey`, local
  tombstones ignored) into `TRKCHK.remote`: no live notes here and some there → `trkSync` at once (once per
  `aid|key` a session, `TRKCHK.auto`); else `trkStale(key)` (local, run by `paintTrkStale` on every `renderPanel`) paints
  the link button `.stale` (amber) while the two differ. While `trkState.busy`, `paintSyncing` shows `.an-syncov` and
  `paintLock` makes the panel below the header inert (close stays live). Tracker settings
  (0.163 — no longer in Settings): `trkBlocks`, each `makeTrackerBlock(kind, key, slot, host)` → a block
  `.trk-set[data-tracker=<kind>][data-key=<key>]` made from its kind's form (fields by `name`, `[data-act=pause | remove
  | cancel | test | save | clearcache]`, `.trk-dot`, `.trk-state`, `.trk-msg`, `.trk-cache`). Two homes: Add Source
  (`#fbOverlay`, the + of Sources; tabs `#fbTabs` folder / tracker, `fbShowTab`, `fbTab` remembered) → *Add Tracker*
  (`#fbTrkPane`): `#trkKinds` = a button per kind with a form (connected ones too: another site), `#trkForms` = the
  one block being connected (`trkOpen`, `key` "" = the kind's spare site via `?spare=1&slot=<pinned>`; another kind
  picked drops it); a block whose key turns connected (or paused) leaves (`dropTrkBlock`) and closes the dialog. And a
  connected / paused tracker's *Settings…* window (`#trkSetOverlay`, `trkSetBlock`, `openTrackerSettings(key)` /
  `closeTrkSettings` — from its row's menu or the You panel); it closes when the tracker leaves both lists (Remove).
  `paintTrackerSettings` paints the blocks + the kind buttons + `#trkCacheRow` = every kind's
  `cache?idle=1`. No tracker-specific markup or code in index.html.
  Phone (mobile/js/trackers.js, no tracker named): `trackers()` entries carry `kind` / `key` / `note` like Sight's, one
  per connected connection (`trackerConnections(kind)`, connected = `formReady`; the same key twice: the first counts);
  `trackerConfig(ref)` (a key, or a kind = its first connected); `trackerSettings(kind, ui, key)` edits that connection
  (no key: the spare one — the first stored not connected, else a new one; the same site as another *connected* one is
  refused, a not-connected one with it is replaced; the entry is found again at save by its stored value);
  `trackerDisconnect(key)`; `trackerLabel(t, list, short)` for tabs (short: "SG · site") / ⋯ items / sheets; `TRACKER_KINDS` = the registry's kinds with `deviceClient` + a
  phone form; `trackerSettings(kind, ui)` renders the form (`form.trkform`, `p.trkmsg`; Forget / Test / Save);
  a home page per connected tracker (`trackerBrowser(ctx, box, t)`, tab `data-p` = its tracker key, `main.sgb[data-tracker]`),
  a ⋯ item per connected tracker (`trackerSheet(ctx, t)`: link / Sync / Unlink); the `.sgb-*` / `.sgproj` / `.sglist`
  class names are styling only and were kept.
**Trackers: UI only while connected** (docs/PLAN-trackers.md decisions 10, 11; stage 5a). `GET /api/trackers` lists
the *connected* trackers — an adapter's `tracker()`; ShotGrid: connected = `_connected()` (site + script name + key
saved), the same test as `status().configured` and `forward()`'s refusal. Page: `refreshTrackers(changed)` in
index.html (reads `/api/trackers`, then the status of every kind's primary site and of every connected key; runs at start, after Save /
Test / Disconnect / Remove in a tracker block, on every opening of the You panel and on `visibilitychange` / `focus`; an
unchanged answer repaints nothing; a tracker's projects are re-read only when its `key` / `ident` / connected changed —
`trkSig`); it repaints the sidebar sources, the You panel's rows (`paintUserTrackers`), the tracker blocks
(`paintTrackerSettings`), closes a tracker project on screen whose connection went / changed (`closeTrkList(true)` —
Filter ▾'s tracker fields only exist inside one), and fires `sight-trackers` on window when the list changed;
annotate.js listens and repaints its link buttons (`paintTrkBtns`; a host without `trackers` shows none).
Remove (was *Disconnect* before 0.163) = the key removed (the stored settings re-read from its status, PUT back with
`key: ""`): site, script, logins and statuses stay for the next connect. **Disconnect = a pause** (0.163): `POST
/api/trackers/<ref>/pause {paused}` (X-Sight) → `Trackers.set_paused`, kept in `<home>/trackers-paused.json` (tracker
keys). A paused site keeps its key; it is left out of `connected()` (so out of `GET /api/trackers` `trackers` — every
client sees it as not connected) and listed under `paused`; its `…/fetch` answers 409; `status.paused`; it still
counts as connected for `spare` / `configure` (its slot is never handed out, its site never taken twice) and is the
kind's primary (`get`) only when no other site is on. A save that moves its site keeps it paused under the new key;
one that drops its key un-pauses it. Page: `trkPaused` (rows via `srcTrackers()` — grey `.trk-paused`, no projects,
click / menu → Connect / Settings…; hide / solo and drag work as for a connected row).
**State dot** (`.trk-dot`, `trkDotState` / `paintTrkDot` / `trkDotHtml`, every dot `[data-trkdot=<key>]` repainted by
`paintTrkDots`): paused → grey; `trkPhase` "connecting" (ensureTrkLink) or a read in flight (`trkBusy(key, promise)`
around `src.reload/sync/more`) → blinking green; "warn" (an error answer: `!trkDown(e)`) → blinking orange; "down" (no
answer) → red; else green. The blink is a CSS animation with a shared clock (`animation-delay` = −now mod period), so
a sidebar repaint never restarts it and no data read drives it (the text shimmer of before is gone). While media of sites that are not connected sit in the cache
(`cache?idle=1`), `#trkCacheRow` (*Tracker media cache … Clear*) keeps them clearable.
Add Tracker lists the kinds (page adapter + server adapter + a settings form), connected ones too (another site);
`trkOpen` keeps the connecting block open (also after a save that left it unconnected). Data of a disconnected tracker (its smart
collections, links, the media cache source) stays and is just not shown.
Moving / renaming a file (`_migrate_asset`) re-targets its annotations.
