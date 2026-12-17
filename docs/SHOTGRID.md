# ShotGrid link (Autodesk Flow Production Tracking)

Two-way sync of a review (a Sight asset, a phone review) with one ShotGrid **Version**: notes, replies, note
states and pictures. First tracker integration (PLAN-mobile decision 5, order changed by the owner on 2026-11-20:
ShotGrid first). Built in 0.99.0 against the REST API v1.1 **without a real site** (the container cannot reach
one): everything runs against a fake (`tests/sg_fake.cjs`). See "To check on a real site" below.

## Decisions (owner, 2026-11-20)

| Topic | Decision |
|-------|----------|
| Clients | Sight **and** the phone app in one go, one shared core (`app/static/shotgrid-core.js`). |
| Auth | **API script** (Admin → Scripts: script name + application key), `client_credentials`. Optional **post as the reviewer** (`sudo_as_login`) with a reviewer name → login table. No user / password (Autodesk Identity sites refuse it). **Since 0.177 (owner, 2026-12-07)** also — and offered first for a new site — the user's **own account through the browser sign-in** (see "Sign in" below); the owner dropped plain login / password for good (legacy sites are not supported). |
| Scope v1 | Two-way: pull ShotGrid notes / replies / image attachments, push our notes (text, state, pictures with the drawings burned in) and replies. |
| Testing | Fake site in the tests; the owner checks on the studio's site. |

## Pieces

| File | Role |
|------|------|
| `app/static/shotgrid-core.js` | `SightShotGrid`: REST client (`createClient`), `loadVersion`, `linkedVersionOf`, `sync`, and `SightShotGrid.adapter` — the ShotGrid client adapter the generic UI uses (0.107; interface in trackers-core.js, docs/ARCHITECTURE.md "Tracker adapters"). Plain script (like review-core), Node-loadable. |
| `app/shotgrid.py` | Sight's server side — the ShotGrid adapter of `app/trackers.py`: config in `<SIGHT_HOME>/shotgrid.json` (0600; the key is never sent back, dropped when site / script change) — since 0.110 one file per site: `shotgrid.json` = the first (as every older Sight kept its one site), `shotgrid-2.json`, … for more sites (`ShotGridService(home, slot)`, `slots(home)`; the registry `Trackers` keeps one adapter per site), the token (per sudo login), `forward()` for `…/fetch`. |
| `app/server.py` | `GET /api/trackers` (connected trackers — every site), and per tracker `/api/trackers/<ref>/…` (0.107; ref = the tracker key `shotgrid:<host>` since 0.110, or `shotgrid` = the primary site: the first connected, else the first stored; `status` / `config` / `cache` take `?spare=1` with the kind — the site *Connect a tracker…* sets up; `cache?idle=1` / `cache/clear?idle=1` — the media of no connected site; the same site twice → 409; a stored not-connected slot of the same site is dropped, its settings moved into slot 1 when it was slot 1; `&slot=` pins a spare request): `GET status`, `PUT config` (JSON only), `GET/POST/PUT/DELETE fetch?url=…[&sudo=]` (header `X-Sight: 1` required: no other site can use the key), `GET/PUT/DELETE link/{asset}`; the pre-0.107 `/api/sg/status`, `/api/sg/config`, `/api/sg/fetch`, `/api/sg/link/{asset}` … stay as aliases. `GET /api/annotations?asset_id=…&deleted=1` (tombstones too). |
| `app/library.py` | table `tracker_links(asset_id, tracker key, link JSON, state JSON, updated_at)` (0.107; a link is filed under `shotgrid:<host>` of the site configured now; the old `sg_links` rows were copied in once); `get_tracker_link / set_tracker_link / drop_tracker_link`. A new link starts a fresh state. |
| `app/static/index.html` | ShotGrid's settings block (site, script name, key, post as reviewer, reviewer logins, note status codes, media cache limit / Clear cache; Test / Save; Disconnect = a pause, Remove = the key removed; made from the adapter's declarative form, `SightShotGrid.adapter.settings`, by the generic `makeTrackerBlock`) — in Add Source → *Add Tracker* while being connected, in its Sources row's *Settings…* window once connected (0.163); every ShotGrid control in the page shows only while `/api/trackers` lists it (docs/PLAN-trackers.md decision 10). |
| `app/static/annotate.js` | Review panel **SG ▾** (since 0.107 the generic link ▾ of each connected tracker, labelled by the adapter): link (Version from the notes, or project + search), Sync now, link to another, Unlink. |
| `mobile/js/trackers.js` | Phone (was shotgrid.js; generic over the adapters since 0.108): Settings → Trackers → *ShotGrid settings…* (the adapter's settings form: the same fields + **Proxy**), the home screen's ShotGrid page, *Export and more → ShotGrid…* (link / Sync / Unlink). |
| `app/static/tracker-source.js` | ShotGrid Versions in the library grid (0.102 as sg-source.js; tracker-neutral since 0.107, through the adapter): filter bar, Fields ▾ captions, filmstrip scrub, the inspector's fields, open (index.html `pullTrk`, `openTrkItem`, `toggleLight` / `showInLight` / `lightStep` hooks). Server side: `/api/trackers/shotgrid/thumb/{id}?pic=image|filmstrip&u=<updated_at>` (local Host only; disk cache; alias `/api/sg/thumb/{id}?kind=`), `POST …/open/{id}` (proxy → media cache → library file; `gone` when the Version was deleted), `POST …/local/{id}` (the cached copy, no site call: the page shows it while `open` checks it, the notes panel locked meanwhile — 0.146), `POST …/forget/{id}` (a deleted Version's copy dropped), `GET …/cache`, `POST …/cache/clear`; `ShotGridService.picture / fetch_media / make_room` (limit `cacheLimitGB`, 0 = Auto keeping 2 GB free; refused before deleting anything when eviction cannot help). The media cache is one folder (one library source) for every site, each site's files in `sg_cache/media/<host>/` (`cache_dir()`): a site's cache line, limit and *Clear cache* count only its own folder (0.110; before, the whole folder). |
| `tools/sg-proxy-worker.js` | Cloudflare Worker pass-through for the phone when the site does not answer browsers (CORS). Same protocol as `/api/sg/fetch`. |

### Transport
`createClient({site, script, key, via, serverAuth, headers})`. Every request may go through a proxy as
`via + encodeURIComponent(targetUrl)`. **Sight**: `via = "/api/trackers/shotgrid/fetch?url="` (`adapter.serverClient`; the old `/api/sg/fetch?url=` is the same route), `serverAuth: true` — the page never
holds the key or a token; the server adds `Authorization` for the site and nothing for other (https) hosts (signed
storage links); the sudo login goes as `&sudo=`. With several sites (0.110) `via` names the tracker key:
`/api/trackers/shotgrid%3A<host>/fetch?url=`. **Phone**: the core requests tokens itself (keys in localStorage — a
list of connections `sight-review:sg.connections` since 0.110, the single pre-0.110 `sight-review:sg` read while no
list is stored), directly or through the worker (`proxy` → `<proxy>/?url=`).

## Sign in with the user's own account (0.177, Sight only)
An ordinary user cannot make an API script (only a ShotGrid admin can), so Sight also signs in the way ShotGrid
Desktop / RV / tk-core do on Autodesk Identity sites — the "app session launcher" (tk-core
`python/tank/authentication/app_session_launcher.py`, read 2026-12-07):
1. `POST <site>/internal_api/app_session_request`, form `appName=Sight&machineId=<host name>` → 200
   `{sessionRequestId, url}` (403 / 404: the site does not offer it). `url` is the site's approval page.
2. Sight's server opens `url` in the user's **default browser** (`webbrowser.open`: there they are signed in to
   Autodesk already — SSO / 2FA happen there; the app window may be another browser profile). The page also shows a
   link to open it again.
3. `PUT <site>/internal_api/app_session_request/<id>` (empty body) every 2 s for at most 180 s: 200
   `{approved: false}` = wait; 200 `{approved: true, sessionToken, userLogin}` = done; 404 = refused / expired there.
4. REST tokens from the session: `POST /api/v1.1/auth/access_token` `grant_type=session_token&session_token=…`
   (documented in the REST reference). Notes are posted as that user (no sudo: "Post as the reviewer" is for the
   script only and is ignored in this mode). Since 0.193.1 `sync` gets `me` (the login): the user's own notes /
   replies go without a name; anyone else's carry it (subject "Ann — …", reply "Ann: …"), as with the script without
   sudo. "Own" = the author is their ShotGrid name (one HumanUser search by login per sync), their login, or a
   reviewer name the logins table maps to their login.
   **Author (0.193.2).** Signed in as the user, a note / reply / state change written on a file or review linked to
   that site carries the user's ShotGrid name (`adapter.userName(client, login)`, a HumanUser search): Sight
   `annotate.js` `reviewer()` → `trkAuthor()` (the link from `trkCheck` / `trkLink`, the name cached per key + login,
   the login until it is known); the phone `reviewAuthor(meta, who)` (the name stored at sign-in, `signin.keep`).
   The typed-in name stays for everything else.

Which choice the form opens on (0.177.1): the stored `auth` (`"user"` / `"script"`, saved whenever the page sends
it; a PUT without `auth` keeps what is stored). With none stored (a setup from before 0.177.1) only a saved script
**key** means the script: a leftover script name without its key offers the account, the name stays for switching back.

Server side: `ShotGridService.signin_start / signin_poll / signin_cancel / signin_settings`, config fields
`auth: "user"`, `session`, `login` in `shotgrid.json` (0600; the session token never leaves the server: status /
`/api/trackers` carry only `login`, `hasSession`, `expired`). Routes `POST|GET|DELETE /api/trackers/<ref>/signin`
(spare-aware like `config`; `X-Sight` + local Host); POST answers a handle `req` of ours, GET / DELETE take `?req=` —
each sign-in (the re-login window, Settings…, another tab) polls only its own request. A sign-out, a site change or a
switch to the script drops waiting sign-ins and bumps `_gen`; an approval is saved (under the Trackers lock) only
while `gen` is what it was at the start. The approval is saved through `Trackers.configure(…, session=)`,
so the same-site rules hold. A session is never taken from a config PUT (only `"session": ""` = sign out, which
*Remove* sends: `settings.signOut`); another site drops it, like the key.

**Expiry.** No timer on our side (tk-core has none either): when the site refuses the session at the token request
(400 / 401), `_expire` remembers that session as expired (in memory) and every call for the site fails at once with
TrackerError `expired=True` → 401 + header `X-Sight-Session: expired` (+ `"session": "expired"` in the JSON). The
tracker stays *connected* (its controls stay; `/api/trackers` marks `expired`, the dot shows "session expired").
The page (index.html) wraps `window.fetch`: a call that meets that header waits for the **re-login window**
(`trkSessionGate` → `trkReloginWindow`): *Renew* runs the same browser sign-in, then the held call is made once more;
*Later* / Escape lets it fail and keeps the window away for that site for 10 minutes (Settings… → *Sign in again…*
is always there). One window at a time; concurrent calls share it. A call with a stream body is not repeated.

**Phone (0.193).** The phone runs the same protocol itself: `adapter.deviceSignin(conn, {onUrl, stopped})` in
shotgrid-core.js (through the connection's proxy when set — `tools/sg-proxy-worker.js` passes `internal_api` too). The
approval page is shown as a link to tap (a page opened after an await is blocked as a popup); polling every 2 s for at
most 5 min; the approval saves the connection at once. Stored in the connection (localStorage): `auth: "user"`,
`session`, `login` (`settings.signin.keep`, kept while the site is the same); `createClient({session})` asks for
`grant_type=session_token`, no sudo. A connection with no `auth` (before 0.193) opens as the script only while it has a
key (Sight's 0.177.1 rule). Disconnect applies `settings.signOut`. Not done on the phone: the re-login window — an
ended session fails the call with "sign in again" (`err.expired`).

## Mapping

| Ours | ShotGrid |
|------|----------|
| asset / phone review | Version (`link = {site, project, version {id, code}, task, entity, firstFrame}`) |
| note | Note: `note_links = [Version]`, `tasks = [Version.sg_task]`, `project`, `content` = text, then each picture text (`captions`) as a block `— <picture> —\n<text>` (`Frame <studio frame>`, `View <n>` as Sight numbers views, `Sheet <n>` by sorted sheet id, `Attached picture <n>`, `Picture`; `contentOf`), split back on a pull (`splitContent`, also for a Note new to this client): Frame / Picture mean the same picture on every client and are read back; View / Sheet / Attached picture numbers depend on the rows / pictures a client holds, so those blocks are dropped and the local texts kept (Sight wins there; ShotGrid may show an older copy until the note is next sent). Baseline `loc` (per note in the link state) = this client's own content right after it took ShotGrid's: not sent back, and counts as "unchanged here" — without it two clients whose blocks differ rewrite the Note in turn forever; a header that decodes to nothing ends the block before it and stays text; no captions = the text unchanged; a text that already ends with the blocks (an older client took the whole content) is not doubled, `subject` = `<author — >version code · frame N` (author only when not posting as the reviewer), `sg_status_list` = state through the code table (default `opn` / `ip` / `clsd`; a site that refuses the code gets the note without a status) |
| note pictures | Attachments named `sight-<noteId>-<n>.jpg`: the report's frames / views with the drawings burned in (Sight: `gatherReport(false, true)`; phone: report.js) + attached pictures. Re-uploaded (old `sight-<noteId>-*` deleted) when the note's drawings / pictures change (`picSig`). |
| reply | Reply (`entity` = the Note); text `Author: text` when not posting as the reviewer (stripped again on pull) |
| ShotGrid note | note row with id `idFor("<host>:note:<id>")` (stable on every client), author = user name, `edited_at` = `updated_at` |
| ShotGrid reply | reply id `idFor("<host>:reply:<id>")` |
| ShotGrid image attachment (not `sight-*`) | a note picture (shot id `idFor("<host>:att:<id>")`); `annot*.<frame>.png/jpg` names give the note a video frame (`ctx.t` from the Version's first frame) |
| frame number | `firstFrame + round(t · fps)` (`sg_first_frame`, else the start of `frame_range`, else 0) |

Ids on our rows (FORMAT.md): note `data.sg = {site, id, v}` (v = Version id), reply `sg = <Reply id>`. The merge keeps
them from either copy, so a `.srev` carries them to the other client: the phone syncing a review Sight already
sent creates no duplicates. A review whose notes carry `data.sg.v` offers that Version when linking.
Several sites (0.110): a file can be linked to a Version on each connected site (links per tracker key), but a note row
holds **one** `data.sg` — a note already on site A counts as "linked to another Version" for site B and is not sent
there (`res.skipped`); notes pulled from B are B's own rows. A row key per site is stage 5b-2 (2), deferred with 5c.

### Sync (`SightShotGrid.sync`)
1. Read the Version's Notes, their Replies and Attachments.
2. **Pull** → one package merged by the host's own import (Sight `/api/review/import`, phone `mergeInto`):
   new ShotGrid notes; for linked notes the text (when changed on ShotGrid since this client last saw it), the state
   (when its code changed there), new replies / reply edits, new pictures. Conflicts follow the merge rules
   (content stamps): ShotGrid's `updated_at` against our `edited_at`.
3. **Push** what changed here since the last sync: new notes (+ pictures, replies), text / state changes, new /
   edited replies, changed pictures.
4. Stamp the new ShotGrid ids on the rows (a second import; the merge keeps `sg`).
5. The host saves `state` (per client: what it last saw / sent — `notes[id] = {sg, at, sgst, pushed, st, pics}`,
   `replies`, `last`): Sight in `tracker_links.state`, the phone in `reviews.meta.trk["shotgrid:<host>"].state` (before 0.108 `reviews.meta.sg.state`, still read).

**Not done (deliberately, v1):** deletes do not travel either way (a note deleted here stays on ShotGrid and is
not pulled back; one deleted on ShotGrid stays here); reply pictures / reply drawings are not uploaded; the
Version's own status and the review state row are not synced; no Version media download (the phone opens local
files only); no auto sync (a button).

## To check on a real site (could not be done in the container)
- The browser sign-in (0.177): that `app_session_request` answers Sight's POST (tk-core sends the same form; a site
  may want a known `appName` — then try "Flow Production Tracking Toolkit"), that the approval page's `url` opens
  in the default browser, and that a refused session at the token request is 400 / 401 (anything else shows as a
  plain error instead of the re-login window). Also how long a session lives there.
- `sudo_as_login` as a form field of the `client_credentials` token request (the fake accepts it; if the REST API
  wants it elsewhere, change `_token` in app/shotgrid.py and `token()` in the core).
- `Note.sg_status_list` codes of the studio (Settings → note statuses), `options[fields]` on create / update.
- The upload flow: `GET …/_upload?filename=` → `PUT links.upload` → `POST links.complete_upload {upload_info, upload_data}`.
- Attachment `this_file.url` (signed S3 link, or a site link that redirects — both handled).
- The `annot*.<frame>` naming of ShotGrid's own review annotations.
- `Reply.updated_at`: the sync asks for it (`shotgrid-core.js`, the Reply search) and the fake supplies it, but two
  real `schema_read()` dumps (tk-core's and python-api's mockgun schema, read 2026-11-25) have no `updated_at` on
  Reply (only id, content, user, entity, created_at). If a real site lacks it too, the sync falls back to
  `created_at` (`stampOf(sr.updated_at) || stampOf(sr.created_at)`), so nothing breaks, but a reply edited on
  ShotGrid is never seen as changed and not pulled again (the two copies stay different; the push does not overwrite
  it). Check whether ShotGrid ignores an unknown field in `fields` or answers with an error — an error would fail the
  whole Reply search, so the sync itself would fail: then drop `updated_at` from that list.
- CORS: whether the site answers the phone app's origin; if not, deploy `tools/sg-proxy-worker.js`.
- A deleted Version (0.147, from the REST reference): ShotGrid's Delete *retires* a record (its trash, `POST
  /entity/{type}/{id}?revive=true` brings it back). Reads ask for `options[return_only]=active` by default, so
  `GET /entity/versions/{id}` answers a retired Version with 404 "Record does not exist", the same as for an id that
  never was. `ShotGridService._raise_if_gone` asks again with `options[return_only]=retired`: 200 = deleted (in the
  trash), ShotGrid's 404 again = purged; both are `gone`. A 404 that is not ShotGrid's JSON (`errors` list; a
  proxy's / gateway's page) or a refusal of the option is not. To check on a real site: that the retired read
  answers 200 there (the reference lists `return_only=retired` for "Read one record"); if it is refused, a deleted
  Version shows as a plain error instead of the delete / keep question. The fake now retires on `/__fake/del`
  (`purge: true` deletes outright), as the site does.
- The filter builder's hash filters (0.103.0, the adapter's `toConditions`, was filter-core's `toSgConditions`): `Content-Type: application/vnd+shotgun.api3_hash+json`,
  `{filters: {logical_operator, conditions: [[path, relation, value] | group]}}` (0.189.1: a leaf is an array — an
  object is read as a group and refused); `name_contains` / `name_is` /
  `name_not_contains` on entity fields, `is` / `is_not` with `null` for empty, `in_last [n, "DAY"]`, `between` on
  date_time with ISO strings; `properties.valid_values` / `display_values` in `/schema/versions/fields`.

**Owner 2026-11-21:** the media cache's files show in the library's All and type filters like every source's files (the viewer's shared logic); only the cache source's row is hidden from Sources.
