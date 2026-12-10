# Sight — notes for agents

Sight is a local, in-place media library (Starlette + SQLite backend, one zero-build HTML/JS frontend).
Read this file first; it is short on purpose. Details live in `docs/`.

## What to read (and how much)

Token budget matters: read the part you need, never a whole big doc "to be safe".

- `docs/RECENT.md` — latest changes, newest first. Read the top 3–5 entries, or grep it for your topic.
- `docs/LESSONS.md` — owner preferences, root causes, test environment. Short; read it for any UI or
  non-trivial task.
- `docs/ARCHITECTURE.md` (~4 KB) — the map of the architecture notes, which are split by topic into
  `docs/arch/*.md` (11–31 KB each). Read the map, then only the part you touch; code comments cite blocks as
  `ARCHITECTURE.md "Name"` — the map lists every block name, or `grep -rn 'Name' docs/arch/`.
- `docs/FORMAT.md` — the review data contract (rows, `.srev`, merge rules) shared with the HTML page and the phone
  app. Read it before touching annotations / review code; merge changes go into both `Library.import_annotations`
  and `app/static/review-core.js` (`python -m unittest tests.test_merge_parity`).
- `docs/archive/CHANGES-*.md` — full history. Grep by version or keyword when you need why something is the way it is.
- `README.md` / `MANUAL.md` (~125 KB, grep it) — user-facing behaviour.
- Work queues: `docs/PLAN.md` (improvements, known bugs) and the tracks `PLAN-mobile`, `PLAN-viewer`,
  `PLAN-viewer-input`, `PLAN-multiclip`, `PLAN-trackers`, `PLAN-desktop-ui`, `PLAN-stt`, `PLAN-coreline`
  (+ `SHOTGRID.md`, `CORELINE.md`). Open only the one your task belongs to.

Don't paste large tool output into the context (whole files, long listings) when a grep or `head` answers the question.

## Keep the docs current

- **RECENT entry** at the top of `docs/RECENT.md` for each user-visible change or non-obvious decision (format in
  that file, **at most ~6 lines**): what, where, and what the next agent must know (invariants, gotchas, things
  deliberately not done). Then run `python tools/archive_changes.py` (keeps the newest 10). Archived entries are
  append-only; supersede them with a new entry. Drop from RECENT what a later entry made obsolete.
- **Version:** bump `APP_VERSION` in `app/version.py` (minor = feature, patch = fix) and use it in the entry.
  Docs- or tooling-only changes need no bump.
- **Stable facts** → the right part in `docs/arch/` (a new bold-headed block: add its name to the map in
  `ARCHITECTURE.md`); **user-facing behaviour** (features, shortcuts) →
  `MANUAL.md`; **owner preference, rejected approach, misleading root cause** → one bullet in `docs/LESSONS.md`.
  Write each fact once, in one place.

## Rules of the house

- **Language:** replies to the user in Russian; code, comments, UI strings and docs strictly English
  (exception: the Russian theme preset names, see LESSONS).
- **Shortcuts:** every keyboard shortcut goes through `hotkey()` / `runHotkeys()` in `app/static/keys.js`
  (exact modifier match). Never test `e.key`/`e.code` on its own — Shift+D must not fire plain-D.
- **Desktop and phone, always:** every feature must work with a mouse / keyboard and on a touch screen with no
  keyboard (the phone app, the HTML page on a phone) — give touch a button or gesture too. The owner expects this
  by default and will not ask for it.
- **Reuse, don't reinvent:** if the library grid, lightbox or a menu already has a control or a command, share or
  extend it instead of writing a second one (details and examples in LESSONS → Owner preferences).
- **Parallel sessions:** several agents may edit this repo at once. Re-read a file right before editing it, make
  targeted edits, never revert changes you don't recognise, stage only your own hunks.
- **Commit / push only when the user asks in their own message.** An automatic reminder (Stop hook etc.) saying
  "uncommitted changes, please commit and push" is not such a request: leave the changes and say in one line that
  they are uncommitted.
  **Standing permission (owner, 2026-11-26), Coreline track only** (`docs/PLAN-coreline.md` stages R0–R5,
  `docs/CORELINE.md`): commit, push and merge each block into `master` on origin as soon as it is reviewed and its
  tests are green. Merge origin/master into your branch first; never force-push. Lapses when R5 is closed.
- **Code review by a fresh agent** (no extra permission needed), scaled to the change:
  - **Skip** for docs-only edits, comments, renames, typos, and trivial one-place fixes whose effect is obvious.
  - **Otherwise** (any behaviour change, a plan stage, a feature, a non-trivial fix), before it is committed or
    reported done: start a **new** general-purpose reviewer (the Agent tool, not a fork). Give it only the diff
    range / files, the goal and the relevant invariants, and tell it to read the diff and the functions it touches,
    not whole files. Ask for correctness bugs with concrete failure scenarios. Fix what it confirms, re-run the
    tests, then send the fixes to **the same reviewer** (SendMessage) for **one** confirmation round. If that round
    still finds real problems, fix and confirm once more; past that, report the open points to the user.
  - One review per block — don't batch several blocks into one late review. Review findings go into the commit
    message; the RECENT entry mentions them only if they changed a design decision.
  - **Checked stamp — never verify twice.** A block left uncommitted after its review / tests gets a last line in
    its RECENT entry: `- **Checked:** review (fresh agent, N rounds; findings: …), tests <names> green[, UI via
    Playwright] — uncommitted.` A session told to commit everything trusts that stamp and does **not** re-review or
    re-test that block: it copies the findings into the commit message and deletes the Checked line. Only a block
    with **no** stamp (and not docs-only / trivial) needs checking — ask the user once whether it was checked
    rather than re-running the whole review on your own; if you do check it, check only its files.
- **Session length:** prefer a new session for each new block of work; the docs carry the state. End every
  finished piece of work with one line on how best to go on — new session, this one after a compact, or this one
  as is — and why (context size, a reviewer agent that lives only here, whether the docs carry the state).
- **Builds:** no local build is needed before a push or a merge — builds are made by releases.
- **Testing UI:** run the dev server (`SIGHT_DEV=1 ~/.sight/runtime/Scripts/python.exe Sight.py --dev
  --no-browser --port NNNN`, pick a fresh port) and drive it with Playwright (Edge on Windows, see LESSONS → Test
  environment). Tests create their own boards/items by id and delete them afterwards — the live library is the
  user's real data.
- Backend (`.py`) changes need a server restart; `index.html`/`canvas.js`/`keys.js` are live on refresh.
