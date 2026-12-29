# Architecture (stable facts) — map

The architecture notes are split by topic into `docs/arch/*.md`. Open only the part you touch; to find a named block (code comments cite them as `ARCHITECTURE.md "Name"`), grep this file for the name, or
`grep -rn 'Name' docs/arch/`.

For "what changed lately" see `RECENT.md`. Update a part only when something in it stops being true. When you add a new bold-headed block to a part, add its name to that part's line below.

## [layout-frontend.md](arch/layout-frontend.md) (~22 KB)

The file / module map, SIGHT_HOME; frontend conventions (zero-build modules, shortcuts, loading mark, reused controls, cursors, popups, pane splits, toggles, top-bar menus, theme, grid scrolling, 3D selection / shadows); CSS zoom (uiScale / iconScale, placeMenu / uiPx).

Sections: "Layout"; "Frontend conventions"; "Interface scale (CSS zoom)".

Blocks: Shortcuts; Loading mark `.ld`; Cursors.

## [backend.md](arch/backend.md) (~26 KB)

IDs, JSON bodies, table columns, /api/state, manual collection order, folder / file drops, app-info, asset status, meta table, 3D loading (animation, USD, fly, guides, explode, multi-material), ffmpeg and console children, video RAM window / range cap / playback / filmstrips / scrub copy / scrub audio, thumbnails and heavy workers, no FastAPI (app/web.py), startup scan, grid refresh, launch order, Windows splash.

Sections: "Backend conventions".

Blocks: Manual order in a collection.

## [canvas.md](arch/canvas.md) (~11 KB)

Boards: items, viewport, board annotations.

Sections: "Canvas (boards)".

Blocks: Data; API; View (canvas.js); Board annotations (0.63.0); Board file.

## [annotator-host.md](arch/annotator-host.md) (~22 KB)

annotate.js core: audio notes, toolbar prefs, the write queue, the host store, CSS tokens, narrow layout, labels, permissions, the compare host.

Sections: "Annotations / review (lightbox)".

Blocks: Audio files (notes only); Toolbar preferences; Saving (the write queue, `OB` in annotate.js); Annotator store (`host.store`, R0a of docs/PLAN-coreline.md); Before the rows arrive; CSS tokens; Narrow layout (R0d); Labels (R0e); Permissions (R0f); Compare host (`createCompare(host)`, R5 of docs/PLAN-coreline.md); Compare scrub sound and host marks.

## [annotations-notes.md](arch/annotations-notes.md) (~31 KB)

Reference images, notes panel, data / coordinates / ctx, shared review-core, colour correction, tools, picture texts, transform, the drawing canvas, visibility, edit mode, sheets.

Sections: "Annotations / review (lightbox) — notes, drawing and data".

Blocks: Reference images; Library beside the lightbox; Notes panel vs drawing; Board notes' place; Drawings while just watching; Onion skin; Sequence export; Data; Coordinates; Context; Format; Shared core; Colour correction areas; Tool vs. stored type; Picture texts and the text plate; Transform (select tool); Drawing canvas; Visibility on the desktop; Note edit mode (0.178); Drawing sheets on a still picture (0.179, FORMAT `ctx.pg`); No "note's own frame" (0.47+).

## [review-page-api.md](arch/review-page-api.md) (~11 KB)

The standalone HTML reviewer page, primitives rendering, input, host hooks, review API.

Sections: "Annotations / review (lightbox) — reviewer page, rendering, input, API".

Blocks: HTML reviewer page; Rendering; Input; Host hooks; Review API.

## [library-trackers.md](arch/library-trackers.md) (~25 KB)

Filter builder, smart collections, tracker adapters (ShotGrid etc.), tracker UI and state dot.

Sections: "Library: filter, smart collections, trackers".

Blocks: Filter builder; Smart collections; Tracker adapters; Trackers: UI only while connected; State dot.

## [sequence-compare.md](arch/sequence-compare.md) (~18 KB)

Sequence player, dictation engines, annotating in compare, compare.js, the Shift-fine rule.

Sections: "Sequence, dictation, compare".

Blocks: Sequence; Dictation engines; Annotating in compare; Compare; Shift-fine rule (every viewer).

## [phone.md](arch/phone.md) (~30 KB)

mobile/ PWA: modules, identity, storage, rows, layout, gestures, home list, bundles, sequences, groups, video, replies, debug log, scrub cache.

Sections: "Phone app (mobile/, PWA)".

Blocks: Modules; Identity; Storage; Rows; Layout; Stage gestures; Home open buttons; Home list; Home taps / selection; Bundles on the phone; Sequences; Sequence bar; Review groups; Full screen; Notes order; Frame math; Video; Reply over the player; Debug log; Scrub cache.

## [phone-viewer.md](arch/phone-viewer.md) (~19 KB)

mobile/ PWA: drawing on video, viewer, threads, view, overlays, 3D, exports, address, service worker.

Sections: "Phone app (mobile/, PWA) — drawing, viewer, 3D, exports".

Blocks: Drawing on a video; Viewer; Thread viewer; Reply editing; View; Overlays; 3D; Exports; Address; Service worker.
