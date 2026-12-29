# Sight — user manual

- **Sources** — add the folders you want browsed (sidebar → the blue **+** of *Sources* — it shows while the pointer is over the section, always on a touch screen —
  → *Add Folder*, or drop a folder on the window). The same blue **+** adds a collection / a board in their sections.
  Sight watches them live; nothing is imported or duplicated.
  **Hide a source for now:** click (tap) its folder icon — its files leave every library view (All, Types, Collections,
  Reviews…) and the row greys out; click again to bring them back. **Solo:** Ctrl+click the source (icon or name), or
  hold its icon on a touch screen — only that source (and sources inside its folder) stays; solo it again to show all.
  The source's right-click menu has *Hide its files*, *Solo* and *Show every source* too. This is not saved: a reload
  shows every source. Clicking a hidden source's name (or one of its folders) still opens it; hiding the source you are
  looking at goes back to All. The icon is the switch, so it needs Settings → View → *Sidebar icons* on.
  A tracker's row (*ShotGrid · site*) works the same way: its icon hides the media opened from it (and closes its project
  if one is on screen), Ctrl+click / hold solos it. Drag any source row — folder or tracker — up or down to reorder the
  list; where a tracker sits among the folders is remembered.
- **Colored icons** — the sidebar icons are colored (folders yellow, each file type and review state its own color).
  Settings → View → *Colored icons* off gives the monochrome look; a color picked for a collection, tag or board stays.
  Drop a media file on the window to open it: the left strip (the sidebar's width, in the accent colour) adds it to the library (**Dropped files** — the file stays where it is; notes and tags work). The rest of the window opens it only to view; **A** (the pencil) adds it if you then want to draw. A file already in a source just opens. A `.srev` in the same drop still imports.
- **Search** — press `/` to jump to the search box (matches file names, tags and notes, ignoring
  letter case including Cyrillic). Moving the cursor onto a result takes focus off the search box, so Space previews it right away.
- **About Sight** — click (or tap) the Sight icon at the top of the sidebar: version, Python / OS, library and ffmpeg paths, counts, uptime and log file. *Copy* puts the whole list on the clipboard (handy for bug reports); Esc, the x or a click outside closes it.
- **Command palette** — `Ctrl/Cmd+K`: run actions, jump to a kind/collection/file.
- **Controls list (`?`)** — `?` (or the **?** button in the top bar, for touch) lists every control and shortcut of what is
  on screen: the library (and a board shown in it), the viewer of a picture / PSD, a video, a sequence, a 3D model, or the
  comparison. While drawing, `?` is the drawing tools' own list. Esc, `?`, ✕ or a click outside closes it; nothing
  underneath reacts while it is open. The viewer's and the comparison's top bars no longer spell out the shortcuts.
- **Filters** — sidebar lists kinds (image, video, audio, PSD, font, document, 3D model),
  tags and collections; click to filter, and drag assets into a collection to group them.
  A click with a slightly shaky hand stays a click: a thumbnail is dragged only after the pointer has moved about 12 px.
  A drag that is dropped on nothing (or cancelled with Esc) leaves the selection where it was.
- **Sort: Manual** — in the library, a source or a folder it is the order files were added. Inside a collection
  it is the collection's own order: drag thumbnails within the grid to rearrange them (a bar on the tile under the
  pointer shows where they land; several selected files move together). New files join at the end. On a touch
  screen: hold a thumbnail to select (tap more to add), press **Move**, then tap the tile they should go before, or
  **To end**. Other sorts (Name, Date…) leave the manual order as it was. Smart collections have no manual order.
- **Filmstrips on video tiles** — move the pointer over a video's thumbnail to play through its frames (on a touch
  screen: drag a finger sideways over its picture); the frame under the pointer shows, from the first at the left edge
  to the last at the right. The strip is made the first time you hover a video (a moment; until then the thumbnail
  stays, with the turning Sight mark in its top-right corner) and kept. Settings → Video: *Filmstrips on tiles* switches it off; *Filmstrip frames* — empty = Auto (one
  frame per 3 seconds of video, at least 5, at most 50), or 2–50; *Filmstrip cache (MB)* — the disk space they may use
  (empty = 500 MB; when full, the strips used longest ago are deleted and made again on the next hover); the line
  under it shows how much they use now, and *Clear* deletes them all. Frames are small (240 px on the long side, never
  bigger than the thumbnail), about 5–10 KB each.
  **3D models** get a turntable instead: 8 views of the model turning once round (the first is the thumbnail), made in
  the browser on the first hover / touch and kept in the same cache, under the same switch. Gaussian splats have none.
- **Tags** — select one or more assets and edit tags in the details panel.
- **Details preview** — the details panel shows only the file's thumbnail plus its info, for every
  type. Playback, waveforms, font/text previews and the 3D viewer are in the lightbox (Space /
  double-click).
- **Fit and find** — in the lightbox `F` fits the picture / video to the frame (as a double-click does); on a turned
  picture / video `F` or a double-click first takes the turn off (mirrors stay) and fits it; over the
  thumbnail grid `F` scrolls it to the selected files. The cursor shows what a held R / Alt / Shift does on a picture or video (turn, scrub).
- **Guides** — in the lightbox or version compare of a picture, a PSD or a video, the guides button in the top bar opens **Grid** or
  **Perspective** with 1, 2 or 3 vanishing points (the count beside it; choose an item again, or **Off**, to hide it). **Grid** puts rulers just
  outside the top and left edges of the picture, in image pixels: drag down from the top ruler for a vertical guide,
  drag right from the left ruler for a horizontal one. A guide may go past the picture; its ruler then reaches out
  to it. Zoomed in, the rulers stay at the edge of the window. Guides snap to the step in the field beside **Grid**
  (1–500 px, default 10); a field while dragging, or a click on a guide, types an exact pixel. To delete a guide,
  `Ctrl`+click it, long-press it with a finger, or drag it back onto its ruler. `Shift+H` (or the eye button) hides
  and shows the guides together with the drawings; the eye shows whenever guides are on.
  Perspective places a handle for each vanishing point (drag it, including outside the picture) and draws lines
  through the picture toward it; each point has its own line count (2–40, default 8). With 2 or 3 points the lines run
  between the vanishing points — through the other points, and through rows those points share — whether the handles
  sit inside the picture or outside it. They are not aimed at the corners of the picture. A dashed horizon runs through
  point 1 (and 2). In 2- and 3-point perspective both points always sit on it, so moving either up or down, or
  dragging the small diamond on the horizon between them, moves both (verticals stay vertical). Point 3 is the zenith / nadir: the vertical
  lines run to it, and it is kept off the horizon. Guides stay stuck to
  the picture through pan, zoom, turn and mirror, and are remembered on this computer for each file. The button
  is hidden for 3D and for audio. Esc closes the menu.
- **File info** — in the lightbox press `I` (or the round *i* button in the top-left corner) for a translucent info
  overlay in the top-left corner, like Blender's viewport info. It shows the file's basics plus what
  only that type has: EXIF/camera data for photos, codecs/frame rate/bit depth for video, sample
  rate/channels/tags for audio, family/glyphs/axes for fonts, pages/metadata for PDFs, layers for
  PSDs, the Blender version for .blend, file counts and live mesh/triangle/texture stats for 3D.
  Video shows duration with the exact frame count, fps, codecs and the color profile (Rec. 709 /
  Rec. 2020, range, SDR/HDR). For 3D models it lists every material (as a shaded ball) and every
  texture (thumbnail, size, slot); click one to highlight in orange the polygons that use it,
  click it again to clear. The Materials, Textures and Meshes lists open on a click on their
  header (remembered) and scroll on their own (wheel or middle-drag).
  In the 3D view itself, **Ctrl+click** a part of the model to select its mesh (Ctrl+click it
  again to deselect); a click on empty space clears any selection. `F` frames the selection, or
  the whole model as it is now (exploded, minus hidden meshes), without turning the view. In a tall, narrow window
  (a phone held upright) a model or splat opens, and frames, from further back, so it fits across the screen too.
  `H` hides the selected mesh, `Ctrl+H` hides everything else, `Alt+H` shows all meshes again.
- **3D animation** — a model with animation clips (glTF / GLB, FBX, USD — moving transforms and skeletons) shows a bar above the shading
  toolbar: ▶ / ❚❚, a time slider to scrub (pauses) and, with several clips, a clip picker. A drawing or note
  belongs to the pose it was made at: playing or scrubbing away hides it, clicking the note puts the clip
  and time back (Sight and the phone alike).
- **3D toolbar extras** — **Ctrl+right-drag** over the model pulls its parts apart (explode, same as
  the slider at the right end of the toolbar). It works like a CAD exploded view: the largest part
  stays in place, every other part slides out along one axis of the model in a direction it can
  leave without passing through its neighbours, parts go together with the part they sit on, and
  groups from the file's hierarchy separate first and then come apart themselves. Next to the 90° turn button: Floor, Grid, Shadow only
  (an invisible floor that still catches the shadow) and the light anchor — globe = lights fixed
  to the world, camera = lights follow the camera. The gear panel has the camera's field of view
  and the Solid shading material (color, metallic, roughness). Each of the three lights shows its colour
  and sliders (intensity, azimuth, elevation, size) only while its box is ticked.
- **UV editor** — in the lightbox of a 3D model press `U` (or the *UV* button at the left end of the
  bottom toolbar): the view splits into the UV layout on the left and the model on the right; drag the
  divider to resize. The UV side pans/zooms like an image (middle-drag, right-drag, wheel, 1–9,
  double-click); `F` fits whichever side is under the cursor. It shows the UVs of the selected
  material / texture / mesh from the info overlay (in orange) over its base-color texture, or all
  UVs when nothing is selected. The UV side has its own bottom toolbar: *UV1 / UV2 …* to pick the
  UV set (shown when the part has more than one) and a channel list for the texture —
  RGB, RGBA (over a checker), R, G, B or A as grayscale.
  It stays open while you flip through files and is remembered next time.
- **PSD layers** — in the lightbox of a PSD press `D` (or the ☰ button bottom-right) for the layer
  list; click a layer to view it alone, "Composite" to return to the full image.
- **Library beside the player** — `Tab` (or ◧ at the left end of the lightbox's top bar) shows the sidebar
  and the library grid on the left and the lightbox / video player on the right, with a divider to drag
  (the width is remembered; the sidebar's Canvas section is hidden there). Click a thumbnail — or press `Space` over it — to show it in the player in *Single*: an open comparison
  closes, a sequence ends, and the file already on screen stays (Ctrl / Shift-click only selects; drag files onto the
  viewer to add them instead — files dropped from outside (Explorer / Finder) on the open viewer are added the same
  way: on a picture they open Compare, videos on a video a Sequence, an open sequence / comparison grows), drag pictures from the grid onto the frame
  as reference images while annotating. `Tab` again (or ◧) gives the lightbox the whole window; it opens the
  way you left it. In a comparison (also one opened straight from the library) `Tab` and the ◧ at the left of its
  bar do the same: the library on the left, the comparison on the right. On a board `Tab` shows / hides the library beside it in the same way (◧ now sits at the
  left of the top bar). It opens with the grid scrolled to the file being viewed. It is the library itself, top bar
  included (search, Filter, Sort), cut at the divider: as it gets narrower the search box shrinks, then Sort
  and the other labelled buttons shorten to a few letters (Sort by Date modified = *DM*), then to icons only (the
  full name is in the tooltip). Filter is always the funnel icon. The same happens in a narrow window.
- **Reading notes** — the speech-bubble button in the lightbox's top bar (its badge counts the notes) or `C`
  opens the notes panel without the drawing tools: read the notes and replies, click a note or its picture to go
  to its frame / view (only its drawings show; Esc shows all again). The same button sits in the top bar for a
  board; there a note's picture is the part of the board you were looking at when you wrote it, and a click on it
  glides the camera back there.
- **Notes on audio files** — open a sound file in the lightbox and press the speech-bubble button (or `C`): the
  notes panel opens with its composer (there is nothing to draw on, so no drawing tools). Play or click the waveform
  to the moment you mean, type the note and press Enter (or *Add*): it is pinned to that time — the composer shows
  it (e.g. `0:12.4`) — and appears as a numbered mark above the waveform (red open, orange in progress, green
  resolved). Click / tap a mark or the time on a note's card to play from there. Replies, states, filters, the
  review state, *Copy notes as text*, the `.srev` file and its import work as for pictures; the PDF / HTML page / ZIP
  exports, picture texts, screenshots and tracker links are not offered for audio.
- **Saving notes** — notes, replies and drawings save on their own. If Sight cannot save them (the app is busy or
  was closing), a red "unsaved annotation changes — retrying" badge shows at the bottom; the changes are kept and
  sent as soon as possible, also at the next start. Click / tap the badge to retry now.
- **Annotations & review** — in the lightbox of an image, PSD, video or 3D model press `A`
  (`Shift+A` in 3D, where A flies the camera) or the pen button in the top bar. A compact toolbar
  appears at the top with a second row that always shows the settings of the current tool — or of
  the selected drawings, which stay editable. Each tool's colour, size and options are remembered for
  the next file and the next time Sight starts. Turning annotating on always starts on the brush.
  Changing a tool's setting shows a **preview** under the settings row: a sample stroke, shape, text, pin, picture
  (a stand-in with the reference's border, shadow and opacity) or corrected area drawn exactly as the tool will draw
  it now, at screen size (shrunk to fit when it is too big — the corner then shows its scale). It stays while you
  drag a value or keep the mouse on the settings row and goes a moment after the last change; restyling a selected
  drawing shows no preview (the drawing itself changes). Settings → Drawing → *Tool preview* turns it off.
  Right-click the pen button (long-press it with a finger) to put every tool back to the defaults;
  right-click a tool's own icon (or long-press it) to reset only that tool. Every drawing is a vector object you can select, move,
  scale, rotate, restyle and delete at any time. With annotating off, a picture's or video's drawings still
  show while you just watch (a video's on their frames as it plays); the eye button next to the pen (or
  `Shift+H`) hides / shows them — the one eye, in the top bar, while drawing too (a board's sits next to its pen). In a 3D model a note shows a picture of each camera
  view its drawings were made from (its own view first), like a video note's frames; click a picture
  of another view to go to it; after the camera has moved, a click on the picked note's own picture brings its view
  and drawings back (the note stays picked; a click there while on its view lets go of it). Hold **Alt** with a drawing tool to work the picture without switching to
  the select tool: a drag orbits a 3D model or scrubs a video (sideways on the picture), and the toolbar and
  the notes panel stop taking the pointer until Alt is let go. With the select tool Alt keeps its own
  duplicate-drag on a drawing; Alt+drag on empty space scrubs the video (pans a picture), as without
  annotating; with `R` held as well it turns the picture or video.
  - **Brush size and opacity on the fly:** **Ctrl + right-drag** sets the drawing tool's size and
    opacity: sideways the size (right = bigger, from the size it has), up / down the opacity (up = more
    solid) — one direction per drag, set by the first move; a circle at the press shows it with the
    "px · %". With the select tool it does the same to the selected drawings' line width / text size and
    opacity (one undo step). In a 3D view, while a drawing tool (or the select tool with a selection) is
    active, it takes the place of Ctrl + right-drag explode. On a phone or tablet: press and hold with
    the tool, then drag (the phone app and the review page's drawing canvas).
  - Tools: `V` select · `B` brush (pen-tablet pressure changes the width) · `P` pencil ·
    `M` highlighter · `L` lasso (a closed stroke filled with a pattern) · `G` colour correction (below) · `E` eraser (whole object, or *Partial* to
    cut through strokes; the pen's eraser end erases too) · `W` arrow (set both heads to *none* for a plain line) ·
    `Shift+W` stroke arrows (arrows along a freehand stroke) · `R` / `O` the shape tool as
    a rectangle / an ellipse (its *Shape* switch ▭ / ◯ in the styles bar does the same by touch) · `T` text ·
    `N` number pin: a click puts a numbered circle there, a drag draws a line from where you pressed and puts the
    circle where you let go (a callout). A small field then asks for the number — type it and Enter (or tap
    elsewhere); left empty it takes the next free number, Esc drops the new pin. A click on a pin with this tool
    (or a double-click with another one, or *Number…* in the styles bar of a selected pin) changes its number or
    text. A selected pin (select tool) shows a handle on each of its points: drag the square to move the point
    pinned, the ring to move the circle (Shift: the line horizontal / vertical); a pin with no line has the square
    on its rim, drag it out for one, drop it back on the circle to remove the line. Pins from before 0.84 keep showing their note's
    number. On a light pin colour (yellow, white, light green) the number turns dark, on a dark one it stays white. The tool's keys stay live once the number is set. `[` / `]` make the brush / width smaller / larger. Switching annotating on always starts with
    the brush. The drawing tools and the notes panel are independent: the ✎ button / `Shift+A` shows / hides
    the tools only, the speech-bubble button / `C` the panel only.
  - **Colour correction** (`G`, the half-filled circle in the toolbar): an area of the picture / frame shown with
    its own *Hue* (shift in degrees), *Sat* (saturation), *Bright* (brightness) and *Contrast* (−100…+100, 0 =
    unchanged; right-click a value for 0, *Reset* sets all four to 0). *Area* picks how it is drawn: **lasso** (draw
    round it) or **brush** (paint it; *Size* is the brush width). *Soft* fades the correction out at the edge. The
    area has no fill: while annotating it shows a dashed outline (marching while selected) and the corrected
    picture inside; outside annotation mode only the correction shows (the eye / `Shift+H` hides it with the
    drawings). The outline button next to *Reset* hides the dashed outlines while drawing, to judge the result.
    A new area is selected at once, so its values can be tuned straight away, and starts from the last values
    set; with this tool it shows only its marching outline — to move, scale or turn it, switch to the select tool. **Adding to / cutting from an area:** hold `Shift` and drag from inside an area to add what you draw (lasso
    or brush, as set in *Area*) to it; hold `Ctrl` and drag from inside an area to cut it out (a cut inside makes a
    hole, a cut through everything removes the area). The stroke is only a guide while you draw: on release it
    becomes part of the area's new edge, and one `Ctrl+Z` undoes it. `Ctrl` + drag that starts outside every area is
    the eraser, as with the other tools. On a touch screen the **+** and **−** buttons in the tool's bar do the same
    (on until pressed again; − outside an area erases). The cursor tells what a press will do: with *lasso* a lasso,
    with **+** / **−** next to it over an area that would be added to / cut; with *brush* the + / − shows in the
    middle of the brush circle. A click inside an area (with this tool or the select tool) picks it — a mark drawn inside it is picked
    before the area; drag / scale / rotate it like any drawing. The eraser removes an area only when it touches
    its edge. On a video an area follows *Hold* like any drawing. Exported pictures (PDF, ZIP, note
    screenshots) show the correction without the outline. The web review page and the phone app show it too
    (pictures, video frames and a playing video on the phone; the drawing canvas adds the dashed outline to the
    areas you can edit there); a 3D view on the phone shows only the dashed outline. Their drawing canvas has the
    tool too (`G`, the half-filled circle; below).
  - **Reference images** (`Shift+I`, the picture button in the toolbar): put pictures on the frame /
    picture as references. Drop picture files from outside onto the frame (any tool — annotating turns on
    by itself; while annotating, pictures dropped on the frame are references and other files, videos for example,
    join the viewer as below), drag pictures from the library beside the player (below), click the frame with the tool to
    pick files on the computer (they land where you clicked), or use the tool's *From disk…* / *Library* /
    *Add selected* buttons (*Add selected* takes the pictures selected in the library — the way on a touch
    screen). On a video a reference image belongs to the frame it was dropped on (and *Hold*, like any
    drawing). A selected reference image has: *Frame* (border width) and its colour, *Shadow* (strength; it follows a transparent picture's shape, frame or not),
    *Opacity*; corners scale it without stretching, the knob turns it. *Crop* (or double-click the picture)
    shows the whole picture dimmed with grips: drag an edge or corner to cut it, drag inside to slide the
    picture within the cut; Enter / Esc / a press elsewhere finishes, *Reset crop* shows it all again.
    Reference images travel with the review (web page, `.srev`, PDF / ZIP pictures, the phone app shows
    them).
  - Shapes: width, dash (solid / dashed / dotted), fill on/off (off by default, 50 % when on), fill colour and
    opacity, corner radius (rectangle), overall opacity. Lines and arrows: start and end heads
    (none, triangle, open, diamond, dot, bar), straight / curved / elbow body, head size; drag the
    middle handle of a selected line (mouse or finger) to bend it — in any direction: the curve passes through
    the handle, so dragging it toward one end leans the arc that way; Shift keeps the arc symmetric. **Stroke arrows** (`Shift+W`, its own toolbar button: a wave
    with arrows) draws a freehand stroke with arrows along it, each turned to the stroke's normal —
    *Every* (distance between them), *Length*, *Tip* (head) and three icon buttons that step through their
    states on each click / tap: direction (away from the stroke / toward it), side (left / right / both,
    relative to the direction you drew in), guide (draw the stroke itself; its dash). **Lasso** (`L`, its own
    toolbar button: a hatched loop) draws a stroke whose end joins its start and fills it — *Fill* is a row of
    icons, the same set as the phone app's: none, solid, a pattern (lines in four directions, grid, cross-hatch,
    dots, dashes) or *?* Random (a different pattern each stroke) — then fill colour, *Fill α*, *Spacing*
    (pattern density) and *Lines* (the hatch lines' thickness, for dots their size; *Auto* follows the spacing as
    before — type 0 or right-click it to go back to Auto; it is capped at 0.9 of the spacing, so the lines never merge, and neither it nor the spacing follows the outline's width). A selected lasso (also one drawn before these tools,
    with the brush's old *Close* switch) shows the same settings; erasing a piece out of it opens it. (The brush's
    *Close* switch and the arrow tool's *Stroke* button are gone: these two tools replace them.) Text: font, size,
    colour, bold / italic / underline,
    alignment, background box (colour, opacity), outline; double-click a text to edit it again
    (`Ctrl+Enter` or Esc finishes).
  - While drawing: **Shift+click** draws a straight line from the last point of that tool (brush, pencil, marker,
    lasso, stroke arrows, line, arrow, eraser) to this click, as in Photoshop. A click with the line or arrow
    that leaves no mark still counts as that point, so the next Shift+click can start there. Holding `Shift` and dragging keeps
    lines, arrows, a pin's line and straight brush strokes horizontal or vertical
    (also when dragging a line's end), and makes rectangles square and ellipses round. Select tool: click /
    drag a box on empty space to select (the box stays upright on screen when the picture is turned). `Ctrl`+click or a `Ctrl`+drag box (even one starting on a drawing)
    toggles, as in the library grid; `Shift`+click, a `Shift`+drag box and `Ctrl+Shift`+drag add. In 3D, where
    empty space orbits, `Ctrl`+drag or the *Box* switch draws the box. Drag to move (Shift locks the axis), Alt+drag duplicates,
    corner handles scale (Shift keeps the ratio), the round knob rotates (Shift: 15° steps) — while
    you turn it the knob follows the pointer out from the centre, so pulling it further away turns
    more finely; arrows nudge (Shift ×10). Hold `Ctrl` with any drawing tool to erase for a moment;
    the bin in the toolbar (`Shift+Delete`) clears the drawings on screen in one step (undo brings
    them back); `Ctrl`+click on it (touch: a long press; keys: `Ctrl+Delete`) deletes every drawing of the
    file that is not in a note, on all frames of a video, also in one undo step — notes' and replies' drawings and reference pictures stay (the drawings of a note still
    being written go too; on a board it is the plain clear). `Ctrl+Z` / `Ctrl+Shift+Z` undo / redo, `Ctrl+C` / `Ctrl+X` / `Ctrl+V`
    copy / cut / paste the selected drawings (a paste after a cut puts them back where they were, after
    a copy 20 px down-right), `Ctrl+D`, `Delete`, `Ctrl+A`, `Ctrl+[` / `Ctrl+]` back / front. Middle- and right-drag still pan and zoom.
    Drawings already added to a note stay editable like any other.
  - **Review notes** — the panel on the right (`C`) collects notes. Type and press Enter: the note
    takes every drawing that isn't attached to a note yet — on screen, on other frames of a video or
    other views of a 3D model, including a sketch left from an earlier opening of the file or one an
    undo took off its note (the line under the field counts them, "+3 drawings (2 on other frames)"),
    so no drawing is left hanging — one note can hold pictures of several frames / views (as vector drawings, shown on a
    picture of each frame in its card; click one of the other frames to go to it; the PDF / web page
    show every frame / view). A card's pictures — its frames and screenshots, a reply's too — are
    small equal squares, each cut to fill (as in the phone app), as many to a row as fit; the zoom drag on the list
    (right-drag, or middle with *Zoom button* Middle; any direction; slowed by *Tile divider*) makes them bigger / smaller (like the thumbnails in the library grid), kept; the panel's left edge is a handle — drag it (touch too) to set the panel width, double-click / double-tap to reset, on a narrow screen (a phone, or a lightbox under about 600 px wide) the panel sits under the player instead: its top edge (the grabber) sets its height the same way, the reviewer name (field at the top), and the date. While a new note is being made — you draw, or type in the field — the picture is clean:
    other notes' drawings are hidden until the note is added. *All / Open / In progress / Resolved*
    above the list filter the notes. `?` (or the ? button in the toolbar) opens a list of every annotation shortcut; Esc / ? / a click outside closes it, and nothing underneath reacts while it is open. `S` adds a screenshot of what you see, `Shift+S` one of an area
    you drag out; they go into the note you are writing. Click a note to jump to it (only its drawings
    show; click it again, click empty space in the list, or Esc to see all; hovering a note does nothing to the picture; right after you make a note the picture is clean, and that note's drawings come back when you click its card or a video / 3D preview frame in it), attached screenshots carry a small camera badge and a dashed edge (drawing previews do not); click one to enlarge it — the enlarged picture zooms and pans like the viewer (wheel, right / middle drag, left drag, two fingers on a touch screen), double-click or F fits it again, Esc or a click (a tap) closes it; double-click its text (or the pencil on the card) to edit — a card's buttons (pencil, reply, in progress,
    resolve, delete; a reply's) show while the pointer is over it, and on the picked (tapped) card on a touch
    screen; `Ctrl+C` with the pointer over a note's, a reply's or a picture's text (in the panel or on the text
    plate over the picture) copies that text — a real text selection is copied as usual, the clock marks it *In progress* (someone took
    it), ✓ resolves it, the bin deletes it with its
    drawings. Alt+click a screenshot in a note removes it.
  - **Editing a note** (the pencil on its card, or double-click its text; touch: tap the card, then the pencil): the
    card gets a dashed edge and stays in edit mode while it is picked — you can move the clip, turn the model and draw
    meanwhile. Its text is a field (Enter saves and leaves edit mode, Shift+Enter a new line, Esc drops what you typed
    and leaves; clicking elsewhere saves and stays). Every picture of the note gets a **×**: on a frame / view / the
    picture it deletes the note's drawings there and that picture's text (the picture goes with them — also the last
    one); on an attached picture it takes it off the note. A **+** block after the pictures (with a mouse: while the
    pointer is over the card; on touch always) adds the frame / view on screen: whatever you drew there since goes
    into the note, and if nothing is drawn there, the frame as shown is attached as a picture. The pencil again, Esc
    on the list or picking another note ends edit mode. On a 3D model, what you draw in edit mode goes straight into
    the note on the view on screen (its picture on the card follows); a note's views are on its card in the order
    they were added. A note with no drawings left (or a text-only note) shows no
    frame picture on its card; it keeps its mark on the timeline.
    **Several drawings on a picture** (an image / PSD): in edit mode the **+** clears the picture for a new drawing —
    the current one stays on its own picture in the card, and what you draw now goes straight into the note. Each
    drawing is a picture of its own on the card (click one to show it on the image, as a video note's frames or a 3D
    note's views; the one on screen is outlined); its **×** deletes that drawing only. With no note picked the image
    shows its first (main) drawing layer. In the PDF / zip report each drawing is a picture of the note.
    **Picture texts** — the note's text is its topic; each of its pictures (the image, a video frame,
    a 3D view, an attached screenshot) can carry a text of its own. The second field under *Add a
    note…* (*Text for this frame / view / picture*) gives one to the picture on screen, before the note
    exists: on a video or a 3D model each frame / view keeps its own text while you move between them,
    even with the cursor still in the field (only while a video plays does the typing stay on the frame
    you began on) (go back and the field shows it again; the line under the field counts the texts on other frames /
    views, a 3D view chip with a text is underlined, a video frame with a text gets a timeline mark with
    a dot on top — click or tap it to go back there), so you can draw and comment frame by frame and
    make the whole note with one *Add* — every text lands on its own picture. Undo puts them back; the
    texts wait while you switch Compare layers or files, until the viewer is closed. (3D: a text typed
    at a camera that is no view makes it a view; if that view gets no drawing, its text joins the
    note's own view when the note is added.)
    While a note is picked and one of its pictures is on screen (its frame, a frame it was drawn on,
    its view), a half-transparent plate over the picture shows the note's text with the picture's
    text under it; the pencil on the plate edits that picture's text (Enter saves, Shift+Enter new
    line, Esc cancels, an empty text removes it). Click an attached screenshot of the note: the same
    plate over it. The plate sits at the foot, 80 % wide (more than five lines scroll inside it, with
    no scrollbar — the last line shown fades out while there is more; the plate keeps its size);
    drag the small bar in the middle of its inner edge to resize it (across the edge: height, along it:
    width; double-click the bar: default size — kept per device, one size for top / bottom, one for the sides);
    click it to fold it into a round icon, click the icon to open it; drag the plate or the icon to
    any of the four sides — on the left / right it is 25 % wide and 80 % high. The side and the fold
    are kept. A long text scrolls by the wheel, a drag on the text or a middle-button drag (the words
    follow the mouse); then only the plate's head (number / label) moves the plate. In the note card the texts are listed under its pictures (a mark in a preview's
    corner shows which have one); click one to go to that frame / view, double-click to edit it.
    The PDF report and the reviewer page show them under the pictures, in the same size for every picture (a screenshot's text included). The arrow button on a note adds a
    **reply** (Enter sends); double-click a reply to edit it, × deletes it. **Dictation:** the mic button under the note field (and next to a reply, note or picture text while you edit it) listens and types what you say at the cursor; click it again, Esc or Alt+M stops; the small language chip next to it (RU / EN…) switches between the two languages you used last in one tap (Alt+Shift+M from the field; mid-dictation it carries on in the new language); right-click / long-press the chip or the mic for all languages (default: the browser's). Needs Chrome, Edge or Safari; Chrome / Edge send the audio to Google, so it is online only. Or use **any speech-to-text service you like** (Settings → Dictation → Engine *My service*): paste its OpenAI-compatible transcription address (a local whisper server such as `http://localhost:8000/v1/audio/transcriptions`, or OpenAI, Groq…), the model name and, if it needs one, an API key, then *Save*. Whisper-type services detect the language by themselves (leave the language on *Auto*); each phrase is sent after you pause, so words appear phrase by phrase. The key stays on the Sight server (never shown again; *Forget key* removes it; changing the address drops it). Resolving or reopening
    a note — or marking it in progress — adds a line to its thread (*✓ Resolved by Anna · date*), so
    the history shows who did it and when; these lines cannot be edited or deleted. Pictures a
    reviewer attached to a reply (on the web page) show under it; click to enlarge. A reply that
    came with drawings (made in the mobile app or on the web page) shows them on a picture under it
    and an eye with their count: click it to hide / show those drawings; deleting the reply (or the
    note) deletes its drawings too.
  - **Review state** — the *State* row at the top of the panel marks the file *Needs review*,
    *Changes* or *Approved*. Under it: who set the state last and when; *History* lists every
    change. The grid shows it as a pill on the card together with the number of open
    notes, and the sidebar (its own *Reviews* section, hidden while empty) gets *Open notes / Needs review / Changes requested /
    Approved* rows that filter the library. *Open notes* also takes a file linked to a connected tracker
    (a ShotGrid version downloaded to the cache, or a file you linked) whose record has open notes there, even before
    you open it; Sight asks the tracker again when it connects, on its Force rescan, after a sync and every few
    minutes when the window comes back to the front. Versions never downloaded are not library files and stay out.
  - **Turn / mirror the view** — `Shift+R` turns a picture or video by 90°, the mirror button at
    the top of the viewer (`Shift+M`) mirrors it left to right, and the flip button next to it
    (`Shift+V`) turns it upside down; Sight remembers all three per file. Only the
    view changes: the file and the drawings on it stay as they are (drawings follow the turned /
    flipped picture). The version compare uses the same memory on the selected layer (its own mirror and
    flip buttons, `Shift+M` / `Shift+V`). Mirror, flip and the annotate
    button show only for pictures, PSDs and video (annotate also for 3D models); documents hide them.
  - **Reset the toolbar** — right-click the pen button (the one that turns annotating on), or long-press it
    with a finger: every tool's colours, sizes and options, the hold time and the frame stamp's look return
    to their defaults, and the brush is in hand again (a normal click still toggles annotating). Right-click
    one tool's icon in the drawing toolbar, or long-press it, resets only that tool.
  - **Turn by hand** — hold `R` and drag on a picture or a video: it turns about its own centre (where it is after panning, not the window centre; Shift+R too), to any angle (while
    annotating `R` is the rectangle tool, so hold `R` and Alt+drag. On a video a drag or Alt+drag scrubs, `Ctrl` held snaps it to the annotated frames. A clip with few keyframes — many phone and screen
    recordings — seeks slowly in the middle. A clip of a few seconds gets a small scrub copy (a keyframe
    every few frames) as soon as it opens, and a drag shows that copy; the full file is sought once when
    you let go. The green on the timeline is the RAM cache, not this copy: a file that fits the cache
    budget turns the whole line green while seeks can still be slow until the copy is ready. Sight keeps
    the newest 20 scrub copies, 1 GB at most, and makes one again when needed); press
    Shift during the drag to snap to absolute 15° steps (0, 15, 30 …). Sight remembers the angle per file.
  - **Video bar** — the same in *Single*, *Sequence* and *Compare*: the speed, the position, the timeline (a thin
    line per clip with the RAM cache in green; ticks for frames with drawings, taller ones for notes, in the clip's
    colour — click or tap one to go there), then the *sound* and, always last, the *loop* button. A click on the
    picture plays / pauses at once (a double-click undoes it and fits). There are no frame / clip / start buttons:
    `,` `.` `Home` `←` `→` do that (touch: drag the picture or the timeline, tap a mark or a clip's segment).
    The *speed* button at the left shows the frame rate it plays at (`25 fps`; `≈` while the clip's rate is a
    guess): drag it up / down for faster / slower (×0.1 … ×4, shown as the resulting fps, in the accent colour
    while it is not the clip's own), click = the nearest common frame rate (24, 25, 29.97, 30, 50, 60 …), the
    wheel = the next / previous common rate, right-click or long press = back to the clip's own. It holds while
    the viewer stays open (other files, every clip of a sequence) and starts at the clip's own each time.
    Right of the timeline: the *sound* icon (click = mute / unmute; press and drag up / down,
    or the mouse wheel = volume, with a slider above the icon; right-click or long press = *sound while
    scrubbing* on / off, shown by a dot on the icon — the clip's sound is cached once, then a drag
    plays it from that cache, following the playhead) and the *loop* button or `L` (replay at the end; inside a
    sequence it loops the whole sequence). The position field left of the timeline: click and type a
    frame number (or a time such as 1:05) + Enter to jump, Esc cancels; right-click or long press picks
    *Frame / Time / Frame + time* and, with a sequence of 2+ clips, *local* or *global* counting.
    Shift+← / Shift+→ jump to the first / last frame (of the whole sequence while one plays). All kept per device.
  - **Versions** — files in the same folder whose names differ only in a version token
    (`shot_v001`, `shot_v002`, `shot.v3`, `shot_rev4`, `shot_r5`; a name without one counts as the
    first) are versions of each other. The panel shows *Version 2 of 3* with ‹ › to step through them;
    *Compare versions* in the viewer's mode menu (or `K`) compares them. When the previous version still has open notes, *Copy here* brings them over
    with their drawings (scaled if the size changed; the note says where it came from).
  - **Video** — drawings belong to the frame they were made on. A note has a marker on each frame
    its drawings (or a text of one of its pictures) are on — not on the frame where it was typed; a
    note with nothing but words keeps the frame it was written on (red = note, orange = in progress,
    green = resolved, yellow = a drawing with no note). The note's previews in the panel show each
    of those frames, numbered in the top-left corner. Click a marker to go there. `,` / `.`
    step one frame, `Shift+,` / `Shift+.` or `Ctrl+←` / `Ctrl+→` jump to the previous / next marker (these work outside the
    annotation mode too). Hold `Ctrl` while scrubbing — dragging the picture or the timeline — and the playhead
    snaps to a marker within about 10 px of the pointer (on a phone: tap the marker). *Hold* in the tool settings keeps new drawings visible for 0.5–2 s or the
    whole clip; onion skin — right-click or long-press the eye in the top bar (a way of viewing, drawing or not; remembered; picking a note in the panel goes to its frame but keeps every drawing and ghost on show)
    — cross-fades between annotated frames: as the playhead moves on,
    the last frame's drawings fade out and the next annotated frame's fade in (over the last / first second at
    the clip's ends).
    The frame-stamp button (Shift+F, annotation mode only) is on by default; switch it off per video (the others keep it). On, it shows the current frame over the video and is burned into every report picture of that video; drag it (mouse, pen or finger) and it snaps to
    a corner or the middle of a side. The ▾ next to it (or a tap on the stamp) sets what it shows, size, colours, backdrop,
    font and position. The same label is burned into the report pictures (ZIP, PDF, the
    reviewer page); switched off for a video, its pictures carry no frame label.
  - **3D** — a drawing belongs to the camera view it was made in, and a note also saves the shading,
    lights, explode and field of view. A view also keeps which meshes were hidden (H / Ctrl+H / Alt+H)
    when it was made: a change of hidden meshes starts a new view, and going back to a view shows its
    meshes as they were. Orbiting away hides the drawings; a click on the note (or on one of its
    view pictures) brings the camera, settings and meshes back. While you make a note (draw, or type in
    its field), the numbered *Views of this note* chips sit right above its field: the views the new note
    will hold — those of its waiting drawings and picture texts (the one on screen outlined; a view
    that is only the camera on screen, or a view of a note already added, gets no chip); a chip goes to
    its view. Drawings not added to a note
    yet (left from earlier, or drawn and never sent) keep their views listed there as *Views with drawings
    not added* at all times, even with drawing off: a click or tap on a chip turns drawing on and goes to
    that view, as a drawing's mark on a video's timeline does. Once the note is added the
    chips go; its views are its pictures in the card. Views and a note's pictures are numbered in the
    order the views were made. A note's pictures are stills taken
    once per view: turning the light or the shading does not redraw them (the drawings on them do follow
    the view). Explode is kept too: a note's pictures and exports stay at the explode it was added at, and
    clicking the note goes back to that explode. Moving the explode slider (or Ctrl+right-drag) changes only
    the view you are on while it holds no added note; a drawing not yet added takes the slider's amount when
    its note is added. If the view already has added notes, the slider cannot move it, so a new note made at
    the changed explode starts a new view with its own number. Going to a view puts the view's
    explode back. An older drawing has none.
    While annotating, left-drag on
    empty space with the select tool orbits; Ctrl+drag draws a selection box instead (a Ctrl+click on
    empty space still picks the model's mesh), and the select tool's *Box* button makes a plain drag
    box-select — the touch way. The zoom settings (Speed, Zoom button, Invert) apply to the 3D
    camera too — the wheel and right-drag — as they do to images, video, text and version compare.
  - **Drawings past the frame** in exports (PDF, ZIP, report pictures): the picture widens to take them
    in, with a small margin. *Export ▾ → Backdrop past the frame*: **Auto** (the colour of the frame's
    edge, so the margin reads as the frame going on) or **Colour** (pick one; picking also switches to it). The HTML review page widens its note pictures and the full-screen view the same way (its margin is a neutral grey; the drawing chip under the note field keeps the frame size).
  - **Note pictures in the panel** are small (360 px) and kept on disk: a video frame or 3D view is made
    once, later openings of the panel only load it; they go when their note (or reply) is deleted.
  - **Export** (panel → Export): *PDF report* (every note with its frame / view and screenshots —
    a note's pictures side by side in rows under its words, then its replies — saved to Downloads and shown in the file manager; a video note brings only the frames it has drawings or picture texts on; each video frame is captioned with its file name, frame number and timecode, e.g. "clip.mp4 · f128 / 0:05+3" — the frames after the full second — and carries that label, small, in its top-left corner), *Notes as ZIP* — a folder per note ("Note 01" …) with its
    pictures, drawings burned in, each named by the file and the frame / view as under it in the reports
    ("clip.mp4 · f128 · 0.05+3.jpg", attached pictures "clip.mp4 · Note 1 · Picture 2.png"), and
    "Note 01.txt": the note's text, then the text of each of its pictures that has one under that
    picture's file name; a still picture's cover with every drawing sits at the top of the archive. *Review file (.srev)* — one file with
    all drawings, notes and screenshots to send by mail or messenger; whoever opens it in Sight
    (drag it onto the window, the same Export menu → Import, or the palette "Import review file")
    gets the review on the same media file, found by path, else by name and size. Importing
    **merges**: the same file twice changes nothing, a file that went to someone and came back adds
    their replies / new notes / resolved states, and what was deleted on one side is deleted on the
    other (unless it was edited there later). A file that holds notes / drawings you deleted here
    (an older copy of your own review, say) merges first, then offers *Restore* on a bar at the top of the window
    (it goes away by itself after a while, or on ✕). *Web page for reviewers (.html)* — one file that opens
    in any browser, on a phone too, no Sight needed: the picture / frames with the drawings, every
    note, screenshot and reply. The picture on top is the original; each note shows its frame with
    its drawings, and every picture in a card is shown at full width. Under each picture: which
    picture it is (file name and frame) with a download button, and the picture's own text on the next
    line, in the note's text size. The download (and the one at the top right of the full-screen
    viewer) saves the picture with the drawings shown on it, named after that line —
    "clip.mp4 · f128 · 0.05+3.jpg" — not "download.jpg". The page first asks the reviewer's name (nothing can be done
    without it; *You: … ✎* changes it). The title, who sent the page, and the *All / Open / In
    progress / Resolved* filters with their counts stay pinned at the top; tap the title (or the
    arrow) for the file details and the review-state history. *Reply* opens a message field (paper
    clip attaches pictures, the paper plane sends) with *Mark as In progress / Resolved / Reopen*
    above it — a state can be sent alone or with the reply, and is logged in the thread like in
    Sight. A field left empty closes when you tap anywhere else. A new note starts from the blue
    *+* in the bottom bar (one at a time; it can carry pictures too). Unsent entries have × to take
    them back. Tap a picture to view it full screen, as on the phone: swipe left / right (or ← / →)
    for the note's next / previous picture (its frames, its attachments, then its replies'), swipe up
    / down (or ↑ / ↓) for the next / previous note — the picture goes on the way you swiped, fading
    out, and the next one follows it in like a strip; the round ← Back button (or Esc) leaves. A
    half-transparent plate at the foot shows the note's number, which picture it is, the note's text
    and the picture's own text (tap it to fold it into an icon, drag it to another side). Right-drag
    (mouse, or the pen's side button) zooms as in Sight, so do the wheel, a pinch and a double-click;
    drag to pan while zoomed in. **Drawing**: the pencil in a message field (or the round pencil in
    the full-screen viewer, bottom right) opens a full-screen canvas over the picture — a reply can be
    drawn on any of the note's pictures (any of its frames / views; an attached picture gives a
    drawn-over copy), a new note over the picture or — video / 3D — over a note frame you pick; the
    new note then sits on that frame. A new note or a reply is drawn on the clean picture. Tools:
    select / transform (`V`: tap or drag a box to select, drag to move, handles scale, the round knob
    rotates and follows your finger out from the centre for finer turns; a colour recolours the
    selection; *Cut / Copy / Paste* under the top bar — or `Ctrl+X` / `Ctrl+C` / `Ctrl+V` — cut, copy and
    paste it, also onto another frame or picture while the page / app is open; a paste after a cut lands
    where the drawing was), brush (pen pressure), highlighter, arrow, rectangle, ellipse, text (tap where it
    goes, type; tap your text again to change it, empty it to remove it), eraser (or hold Ctrl),
    five colours, undo / redo (Ctrl+Z / Ctrl+Shift+Z), the bin (deletes the selection, else clears
    everything drawn here), *Done* / *Cancel*. Two fingers zoom, pan and turn the picture (a
    quarter turn snaps); the top bar turns it 90°, mirrors it and fits it back. Once you have drawn
    with a pen (Apple Pencil, stylus) the pen draws and a finger pans; with a mouse the wheel and
    right-drag zoom, the middle button pans. The drawing goes with
    the reply as vectors and shows in Sight on that frame / view under the reply's eye toggle. Tap
    an attached picture in the field (or *✎ Draw* on an attachment in the viewer) to draw over a
    copy of it instead — that one is sent as a flat picture. The pencil next to the search shows
    or hides *My drawings* / *Others' drawings* on the page. Everything
    stays in that browser until *Download reply*; importing that `.srev` file brings it all in. *Download page*
    saves the same page with your changes in it (it opens in any browser, with the replies, notes and drawings
    already there, and can be answered and downloaded again); Sight does not import that file — send the `.srev` back for that. *Copy notes as text* puts a numbered list with timecodes on the clipboard.
- **Trackers** — Sight shows a production tracker's controls only while that tracker is connected: until then
  there is no trace of it (no sidebar source, no row in the You panel, no SG ▾ in the review panel, no ShotGrid page
  on the phone). To add one: the **+** of *Sources* → **Add Tracker** → ShotGrid or Coreline → its fields → *Save*
  (the dialog closes and the tracker is a row under Sources). A connected tracker's own settings (site, logins,
  statuses, cache, Test) open from its row's menu (right-click, or a long press on a touch screen) → **Settings…**, or
  from the You panel. **Disconnect** (the row's menu or its Settings…) stops syncing for a while: the key and settings
  stay, the row stays grey under Sources, and **Connect** brings it back. **Remove** (its Settings…) deletes the key and
  takes the row away (the site, script name and logins stay for the next *Add Tracker*). The dot left of the tracker's
  name says its state: green — connected; blinking green — connecting / reading; blinking orange — log in again or
  another problem that is not fatal; red — the site does not answer; grey — disconnected by you. Connecting or
  disconnecting shows / hides the controls at once, no reload; a project open in the grid goes back to the library on
  a disconnect (a change made in another window shows when you come back to this one). Smart collections and links
  made for a tracker stay and come back when it is connected again; Versions already downloaded stay in Sight's cache —
  a *Media of trackers not connected … Clear* line under *Add Tracker* empties what belongs to no connected site. The phone app: Settings → *Trackers* (*Connect a tracker…*, *Disconnect ShotGrid*, *ShotGrid settings…*).
- **Several sites of one tracker** (e.g. two ShotGrid studios) — *Add Tracker* keeps offering a tracker that is
  already connected: pick it again and fill in the other site (its own script name and key). Each site is then a tracker
  of its own: its own row under Sources with its projects, its own *Settings…* window (settings, Test, cache,
  Disconnect, Remove), its own row in the You panel and its own link button in the review panel — named by its site once there
  are two (*SG · studio-a ▾*, *SG · studio-b ▾*); a file can be linked to a Version on each site, and smart collections
  sit under their own site's project. The same site cannot be connected twice. Removing one site leaves the others;
  its settings are kept, and *Add Tracker* → ShotGrid fills them in again. On the phone the same: Settings →
  *Connect a tracker…* → *ShotGrid — another site*; the home screen then has a tab per site (*SG · studio-a*, …) and
  *Export and more* an item per site.
- **ShotGrid** — sync a file's notes with a ShotGrid (Flow Production Tracking) Version, both ways. Connect it once in
  the + of Sources → *Add Tracker* → ShotGrid: the site, then **Sign in with** — *My ShotGrid account* (the default):
  *Sign in…* opens ShotGrid's own sign-in page in your browser, approve Sight there and the site connects by itself
  (notes are posted as you); or *API script*: a script's name and key (a ShotGrid admin makes one: Admin → Scripts; Sight's
  server keeps the key and never shows it again), optionally *Post as the reviewer* with a *Reviewer logins* list
  (`Name in Sight = ShotGrid login`, one per line); *Test* lists the projects. The form remembers the choice; a setup from
  before 0.177.1 opens on *API script* only if its key is saved. *Note status codes* (both ways): a note's Open / In progress / Done in Sight is the
  ShotGrid Note's status; leave the three fields empty when the site uses the standard `opn` / `ip` / `clsd`, fill
  them in only if your admin set other codes (Admin → Status list) — otherwise ShotGrid refuses the status. When the site ends your session, Sight shows
  *ShotGrid session expired* with **Renew** (the same browser sign-in; what you were doing goes on by itself once
  approved) and **Later** (Escape; it asks again in 10 minutes, or use the site's *Settings…* → *Sign in again…*).
  The phone app signs in with an API script only. Then in the review panel **SG ▾** → pick the project
  and the Version (the search starts with the file's name; a Version already named by the notes is offered first)
  → *Sync now*. A sync brings ShotGrid's notes, replies and pictures in (as notes here, a picture named like
  `annot….1025.png` lands on that frame), and sends the notes written here — text, state, the frame / view with the
  drawings burned in, attached pictures — and their replies. A ShotGrid note has one text field, so each picture's own
  text goes under the note's text as a block headed by its picture (`— Frame 1012 —`, `— View 2 —`,
  `— Attached picture 1 —`); edit a frame's block on ShotGrid (or add one for another frame) and the next sync
  brings it back to that frame. The texts of 3D views, sheets and attached pictures are edited in Sight only. Later edits travel on the next sync (the later edit
  wins). Deleting a note does not delete it on the other side. The phone app has the same: the + of Sources → *Add Tracker* → ShotGrid
  (later *ShotGrid settings…*) and *Export and more → ShotGrid…*; if the site does not answer the phone app, put a proxy's address in
  the connection (`tools/sg-proxy-worker.js`, a Cloudflare Worker). On the phone too *Sign in with* offers **My ShotGrid account**:
  tap *Sign in…*, then *open the sign-in page*, approve Sight on ShotGrid's page and come back — the app connects (notes
  are posted as you); *Disconnect* signs out. An API script works as before. In Sight (not yet the phone app), when a linked file opens its tracker's notes are read: a
  file with no notes of its own is synced at once; otherwise, while the notes here and there differ (a note on one side
  only, or resolved on one side and open on the other), its **SG ▾** (or **CL ▾**) button turns amber — open it and
  *Sync now*. While a sync runs, the review panel is shut under a *Syncing…* cover. In **SG ▾** the *Linked to* line's
  Version, Shot / Asset and project are links to their ShotGrid pages; the author of a note or reply synced with
  ShotGrid links to that person's ShotGrid page (when the name or login is a ShotGrid user there) — in Sight and the
  phone app. Details: `docs/SHOTGRID.md`.
- **Coreline** — review a Coreline Version's media in Sight and sync its notes both ways. Connect it once in
  the + of Sources → *Add Tracker* → Coreline: the server's address and an API key (made in Coreline under
  your account → API keys; Sight's server keeps it and never shows it again, and Sight acts with that user's
  permissions). *Coreline · <server>* then appears under Sources like ShotGrid's: its projects, their Versions as tiles
  (All / Shots / Assets in the top bar, an entity and a status in Filter, the tile fields in Display options; a video's tile plays through its frames under the pointer or a
  finger dragged sideways). Double-click a Version (on a touch screen: tap it, then tap it again) to download its
  original and open it with its review linked; in the review panel **CL ▾ → Sync now** brings the notes, drawings,
  replies and pictures written in Coreline in and sends the ones written here — the drawings themselves, not
  pictures of them; deletes travel too, and the later edit wins. A local file can be linked too: CL ▾ → pick the
  project and the Version. A Version whose original Coreline no longer keeps opens as its smaller web preview, which
  cannot be synced (its pixels do not match the original's). A Version opened before opens at once from the cache,
  with the notes locked until Coreline confirms it, as with ShotGrid (below). Sight does not upload new Versions. Desktop only (not
  the phone app). Details: `docs/CORELINE.md`.
- **You (reviewer name, tracker logins)** — the round person button (your initials once you have a name) at the top
  of the sidebar, and the same button in the review panel's header: your reviewer name (stored with every note) and
  a row per connected tracker with its state dot (its site, *Settings…* opens its settings window); with none
  connected it holds only the name. On the phone it sits at the left of the home bar. The name is for local reviews:
  on a file / review linked to a tracker you are signed in to with your own account (ShotGrid: *My ShotGrid account*),
  notes, replies and state changes carry your name on that tracker instead.
- **ShotGrid in the sidebar** — once ShotGrid is connected, *ShotGrid · <site>* is a row under Sources. Its dot blinks
  green while Sight is connecting or reading, blinks orange on an error answer and turns red if the site does not
  answer; the row stays until you remove it. Open it for the projects and click one: its Versions fill the library grid as tiles, newest first
  (more load as you scroll). A project or a type you already opened comes back at once from this browser, and Sight
  then updates only the Versions that changed on the site. To read a project again from the site (Versions that left
  the filter, ones deleted there), right-click its row — or the *ShotGrid · <site>* row, which also lists the projects
  again — → **Force rescan**, as on a folder source (a long press on a touch screen); a message says what came back,
  and pictures that failed are asked for again. A Version with no picture on the site (a scene file such as a `.ma`:
  ShotGrid makes none) shows *No preview*. Like a library file's, a Version's tile shows **N open** (its open notes)
  and the red dot (drawings not added to a note) — counted as the tracker has them, not only as this computer does:
  the Version's open notes on the tracker (a note's state there wins, even if it was closed here and not synced yet)
  plus the notes on its local copy that were not sent yet; the dot comes from the local copy (on the tracker every
  drawing belongs to a note). Force rescan reads the tracker's notes again; a note added or changed here updates the
  tile at once. The inspector of a selected Version lists them too (*Open notes*, *Drawings not in a note*). The tiles use the grid's own size and layout. The top bar narrows them:
  **All / Shots / Assets / Sequences** left of the search box (which finds part of a name), and the **Filter** menu
  (the funnel) holds, under its conditions, the entity of the type picked (a shot, an asset…) and the status — the
  funnel lights up while one is set. **Display options** (▤) lists the site's Version fields with a search: tick the
  ones the tiles show; right-click it (a long press on a touch screen) for the default fields. Right-click / long
  press resets the library's Display options to theirs too. Every top-bar menu opens under its button and scrolls
  with a middle-button drag. Click a Version for its fields in the inspector. Move the pointer over a
  video's tile to play through its frames (on a touch screen: drag a finger sideways over its picture). Double-click
  a Version (Space, or *Open* in the inspector) to open it: its playable copy is downloaded into Sight's cache and
  opens in the preview with its review linked (*SG ▾ → Sync now*); ← / → in the preview step to the next Version
  (downloading it). A Version opened before opens at once from the cache while Sight asks ShotGrid whether it still
  exists and is the same upload ("Syncing with ShotGrid…"); until ShotGrid answers, the notes panel is locked and
  drawing cannot be turned on. A newer upload replaces the copy and reopens. A Version deleted on ShotGrid (in its
  trash, or emptied from it): the notes panel asks to *Delete local copy* or *Keep, unlinked* (the file stays as a plain local file, no longer linked
  to ShotGrid). If ShotGrid cannot be reached, the panel stays locked with *Try again*. ShotGrid's *Settings…* (its Sources row's menu) → *Media cache limit* caps that cache (per site) (empty = Auto: as much as the disk
  holds, 2 GB kept free; the oldest opened go first) and *Clear cache* empties it. Any library row in the sidebar
  returns to the library.
- **Filter** — the funnel next to the search box narrows what the grid shows by fields: *+ Condition* adds a row
  field · operator · value (Name contains…, Type is…, Tags has…, Rating greater than…, Modified in the last … days /
  on / before / after a day, Path, Note, Review state, Extension), *All* / *Any* at the top decides whether every row
  or one of them must hold, and *+ Group* adds a box of rows with its own All / Any (e.g. *Name contains sh010* AND
  *(Type is Video OR Rating greater than 3)*). A row still missing its value is outlined and filters nothing; *✕*
  removes a row or group, *Clear* removes them all. The box at the start of a row or group switches it off without
  removing it (dimmed, filters nothing; tick it again to use it) — keep a set of conditions and turn on the ones you
  need. While any condition is on, the funnel is filled. The conditions stay
  while you move between sources, collections and tags (like the search text) and are remembered. While a ShotGrid
  project is open the same button filters its Versions by the site's Version fields (Status is…, Link contains…,
  Date Created in the last … days, any text / number / date / checkbox field) — kept apart from the library's.
  Works with a mouse or a finger (on a narrow window it spans the width under the top bar). It stays open while you
  pick fields and values and move the pointer away; a click / tap outside, the funnel again or Esc closes it.
- **Smart collections** — *Save as smart collection…* at the bottom of Filter ▾ keeps the conditions as a row with a
  funnel icon: under **Collections** for the library, under its project (Sources → ShotGrid) for a ShotGrid project.
  Click / tap the row to show what its conditions match; while it is open, Filter ▾ shows and edits *its*
  conditions (changes are saved to it at once), and your own conditions come back when you pick another row. The
  conditions you saved move into the smart collection (Filter ▾ is empty again elsewhere). A smart collection has
  no members — files cannot be dropped into it and nothing nests in it, but it can be dragged up / down among the
  collections. Double-click / double-tap renames it, *×* deletes it, right-click changes its icon. The search box
  and the ShotGrid bar's type / entity / status still apply on top of it.
- **ShotGrid on the phone's home screen** — while ShotGrid is connected, two pages, *Reviews* and *ShotGrid* (tap the
  tabs in the bar, or swipe sideways anywhere but on a review card). The ShotGrid page lists a project's Versions as thumbnails, newest first:
  pick the project, then All / Shots / Assets / Sequences, an entity, a status, or type part of the name; *Filter*
  opens the same builder as Sight's Filter ▾ in a sheet (field · operator · value rows, All / Any, *+ Group*; the
  site's Version fields), applied together with the filters above and remembered per project — the button shows
  how many conditions apply; *Fields* picks what the tiles show, and a finger dragged sideways over a video's tile plays through its frames. Thumbnails
  are kept on the device and only downloaded again when the Version changes. As in Sight, a tile shows **N open** (the
  Version's open notes on ShotGrid plus the linked review's notes not sent yet) and the red dot (the review's drawings
  not added to a note); the page reads them again each time it is shown. Tap a Version: its review opens (one
  you already have is outlined), or its playable copy is downloaded, kept on the device and opened as a review that
  is linked to the Version — *Export and more → ShotGrid… → Sync now* exchanges the notes. A Version whose copy is
  kept on the device opens from there, with nothing downloaded; if ShotGrid has a newer upload of it, the app asks:
  *Download it* (replaces the copy, the notes stay) or *Open the copy here*.
- **Phone app (Sight Review)** — review pictures, videos and 3D models on a phone or tablet, offline, without
  Sight: open the app's link (GitHub Pages of this repository) in Safari → Share → *Add to Home
  Screen* (Android: *Install app*); it then starts like an app and works without network. Reviews
  made in Safari before installing stay in Safari. Two open buttons — big ones on an
  empty home screen, two small icons in the bar once there are reviews: *Photo or video* opens the phone's
  gallery; *Open a file…* opens Files (pictures, videos, 3D models — glTF / GLB, FBX, OBJ, STL, PLY, USDZ / USD,
  Gaussian splats, picked together with their textures — or a `.srev` someone sent). Nothing is
  uploaded: the review lives on the device. The app asks your name once (tap the name in Settings ⚙ to change it).
  Settings and the menus slide up from the bottom: swipe one down (or tap beside it) to close it. The review is a full-screen player: a header over the picture (no background, the
  picture shows through) holds ← (all reviews), the name, ⋯, and a row with the eye (hide
  drawings) and mirror (the full-screen view and the canvas follow; the drawings stay put on the
  picture) in the middle of the bar and, when the view is zoomed, *Fit* at its right end; at its
  left end the button that hides every control (header, transport, pencil, Notes Panel bar) — only
  a round button in the top left corner is left, which brings them back; the gestures keep working.
  Two fingers on the picture pan, zoom and turn it (as on the drawing canvas — on both, letting go
  smaller than the screen, or nearly at fit and straight, goes back to fit with the turn to the
  nearest quarter); a swipe down goes
  back to the list of reviews. Under the picture the thin **Notes Panel** bar: tap it (or swipe up
  on it / on the picture) and the player slides up off the screen and the notes come in; the bar
  then holds the filters (All / Open / In progress / Resolved) — a swipe left / right on the list
  steps to the next / previous one; a playing video pauses where it is. A tap on a note selects it
  (the accent frame) and puts the player on the first frame of its drawing; a tap on one of its
  pictures selects it and opens the picture full screen (Back leaves the player on the frame last
  looked at); stepping to a note's marker selects it too. A
  lighter frame marks the notes on the frame shown now. A note's pictures (its
  frames, attached pictures; a reply's too) are equal squares in a row, each cut to fill its
  square — Settings → *Pictures in a row* (3–6, 4 by default); a reply's drawing shows on the
  reply's pictures only, not on the note's. Pull the list down when it is at
  its top note to go back to the player. *+ Note* shows only with the panel open. The pencil
  (*Draw a note*) floats at the bottom right of the picture — on a video just above the
  transport — the same place as in the full-screen view, for pictures and videos alike. On a video the transport sits over the foot of the picture: ‹ › previous / next marker
  (notes and frames drawn on), ◀ ▶ one frame back / forward, the timecode and frame number with
  the frame rate ("25 fps") on its left and the sound on its right, then the playing mode — once (stops at the
  end; the default) or loop, a tap switches, kept on the device — and a timeline with the markers. The
  frame rate (≈ while the app is still measuring it) is also the speed: drag it up / down to play
  faster / slower (the number shows the rate it plays at, in the accent colour when not the
  clip's own), tap it for the nearest common rate (24, 25, 30, 12, 15…), hold it for the clip's own
  speed. The speaker: drag it up / down for the volume from where it is (a thin bar at the screen's
  left edge shows the level; kept on the device), tap it to mute / back to full volume; grey when the clip has no sound
  (iPhone / iPad Safari only mutes / unmutes). The canvas' transport has both too. The timeline (tap / drag anywhere; near a marker it lands on it). Drag left / right
  across the picture to scrub from where the clip is (a frame per few pixels, faster when you move
  faster; Shift with a mouse = finer) — the clip's length no longer spreads over the screen's
  width; the app keeps small frames around the playhead in memory (the green strip in the timeline shows
  every cached part of the clip: about 1,500 frames, 70 % ahead and 30 % behind by default — Settings →
  *Cache ahead* — filled outwards from the playhead and following it, across a sequence's cut as one window;
  it pauses while a play starts or the player seeks, so the player itself goes first; MP4 / MOV clips are
  decoded frame by frame in the background where the browser can (WebCodecs), which fills it several times
  faster than playing them), so the picture follows at once. While you drag over cached frames the player is
  not sought; it seeks once, to where you let go. Dragging across a sequence's cut shows the next clip's
  cached frame at once while that clip opens. Play starts at once from cached frames too: the player needs
  a moment to reach a frame far from a keyframe (phone clips may have one keyframe in seconds), and a clip
  with sound a moment to start even from where it stands (on Android its sound output starts first), so the cached frames play until it has caught up, then it takes over: with sound
  the player starts with its sound as soon as the phone allows and the cached picture runs slower for a fraction of a
  second until the player has caught up (silent clips: the player catches up faster instead). The same at a
  cut when a sequence plays on into the next clip. Near a clip's end, where the player could not catch up in
  time, the cached frames play the rest of the clip alone (no sound) and play goes on into the next clip. In a group's sequence, near a clip's end the window runs on into the
  next clip's start (near its start: into the previous clip's end), so playing or scrubbing across the
  cut finds frames both ways. Settings → *Debug log* (On / Off) records what the player and the frame cache do
  on this device (taps, play and seek delays, every part of the clip the cache reads, a sample each second);
  reproduce the problem, then *Send debug log…* shares or downloads it as a `.txt` file to send to the developer.
  The app never zooms the page itself: a pinch only zooms the picture or the model (the page stays at its size, so
  the bars cannot grow past the screen edges).
  Tap the picture to play / pause
  (keyboard: Space, `,` / `.` or ← / →, Shift+← / → for markers); play starts from the frame on
  screen, also right after a scrub. Notes are listed and numbered in
  the order they were made (on a video too — not by frame; Sight numbers them the same). *+ Note*
  adds a note — on a video at the frame on screen; while it is open the picture is clean (only its
  own drawing) and so is the timeline (only the frames it is drawn on). The pencil opens the drawing canvas (select / transform, brush with pen pressure,
  highlighter, arrows and lines, shapes, text, colour correction, eraser, the colour, undo / redo, clear, pinch / pan /
  turn), its buttons floating over the picture; on a video the tools sit above the transport, and when they do
  not fit the screen's width, drag the row sideways to reach the rest. A tap on *Arrows and lines* or *Shapes* takes it and
  shows its kinds in a row above the bar (arrow, open arrow, double arrow, dashed arrow, line, arrows
  along a stroke — with it, three tap-to-cycle switches: side left / right / both, away / toward the
  stroke, guide drawn or not; spacing and length follow the size /
  rectangle, rounded, ellipse, filled rectangle, filled ellipse — and at its end the fill colour:
  a second row with the line's own colour (lighter, the default) or one of six; picking a colour
  with an outlined shape in hand takes its filled kind): tap one to draw with it, or just
  draw — the row folds and the tool stays. The brush has such a row too: brush, or lasso (the end
  joins the start and the inside is filled in the line's colour, half see-through) with its pattern
  button — a second row of patterns (none, solid, lines, grid, cross-hatch, dots, dashes, random) — and,
  for a pattern with lines or dots, a tap-to-cycle switch for the hatch lines: auto / thin / thick. With a
  keyboard, `L` takes the lasso and `Shift+W` arrows along a stroke, as in Sight; tapping the slot again with its row up puts the tool
  down. *Colour correction* (`G`) shows a panel above the bar: **lasso** (draw round the area) or **brush** (paint
  it; press and hold, then drag sideways for its width), the edge (tap to cycle hard / soft / very soft), *Reset*
  (no correction), and sliders for *Hue*, *Saturation*, *Brightness* and *Contrast* (tap a slider's name, or
  right-click the slider, for 0). The picture inside an area shows corrected. A new area starts from the values
  set last and stays picked (blue outline): tap the tool again and the sliders tune it. A tap inside an area picks
  it; with the select tool, the sliders tune the selected areas (move / scale them like any drawing). The eraser
  takes an area only by its edge. *Text* has a row of switches: bold, italic, underline, the box behind the text, outline,
  alignment (left / centre / right) and font; switched on, the box shows its colours in a second
  row above (tap it again: no box), the font button opens the fonts there (sans, serif, mono,
  hand, impact). They style the
  text being typed and the next ones; with the select tool and texts selected, a tap on *Text*
  shows the row for those texts (the tool stays select; `T` takes the text tool). The colour is the circle at the bar's right end: a tap shows the colours above it. Opened from the player, the picture stays exactly
  where and as big as it was (zoom and turn too) — drawing only brings the tools up; closing keeps
  the view. Press and hold with a tool, then drag sideways: that tool's size (right = bigger, from
  the size it had; a circle on the left shows it), up / down: its opacity (up = more solid; the
  circle and the "px · %" under it show it; kept like the size) — one direction per hold, set by the
  first move; with the select tool and a selection, sideways scales the line width, up / down the
  opacity. The same as Ctrl + right-drag in Sight. Press and hold a
  tool's button: its default size and opacity. Tap with two fingers
  to undo, with three to redo. On a video the canvas has the timeline at its
  foot: tap the tool in hand to put it down (no fill), then drag the picture or the timeline / the
  step and marker buttons to another frame — or tap the picture to play and tap again to stop on
  a frame (the drawings of each frame show as it plays; taking a tool up stops it) — take a tool
  again and draw there — as many frames as
  you like; *Done* makes them one note (its card shows every frame drawn on, each with its frame number in the
  corner; the note's markers are on those frames, not on the frame where it was typed). Each note has
  *Reply* (text, pictures, a drawing, *Mark as In progress / Resolved / Reopen*; on a video note
  the panel goes and the reply is written in the bar over the player, which stands on the note's
  first frame — its frames are on the timeline and as chips to tap, and the pencil draws on any
  frame you move to, as many as you like, e.g. one the note forgot; closing it or sending leaves
  the player on the frame reached and the note lit in the list; a picture note's reply opens under
  it and draws on its picture),
  *Resolve* / *Reopen*, and ⋯ for *Edit text*, *Edit the drawing* (a video note: all its frames),
  *Mark in progress*, *Delete*; a reply's ⋯ has *Edit text*, *Edit the drawing* (*Draw on it*; on a
  video over the player, any frames), *Add pictures…*, *Remove its pictures*, *Delete reply…* (an
  edited reply says so). Tap a timecode to go to that frame, a picture to
  view it full screen (pinch / double-tap to zoom; at full size a swipe left / right — or ← / → —
  goes through the whole note: its frames, its attached pictures, then each reply's drawings and
  pictures; a half-transparent plate at the foot (80 % wide, at the left edge so the pencil bottom right stays free) tells which ("0:01.05 · f 30 · 2 / 7",
  "↳ Bob · Picture") with the note's / reply's words and, on the note's own pictures, the picture's
  own text under them — more than five lines scroll inside the plate (no scrollbar: the last line shown
  fades out while there is more; drag the small bar on its inner edge to resize it, double-tap the bar for
  the default size; drag the text; to move the
  plate then, drag its head); the pencil on the plate writes
  or changes that picture's text (the note's text stays its topic; a picture with a text has a mark
  in its corner in the card, and the PDF / HTML exports show the text under it); a tap on the plate
  folds it into a round icon, a tap on the icon opens it; drag the plate or the icon to any side of
  the screen — on the left / right it is 25 % wide and up to 80 % high (on the right it ends above the
  pencil; kept for next time); a swipe up /
  down shows the next / previous note — the next picture comes in beside the one you drag, and when you let go
  both move on together like a strip, one fading out as the other fades in; the round ← Back button (top left) leaves — no swipe does; the pencil
  (bottom right) draws a reply on it; back in the review the player stands on the frame you left on). Settings (⚙ on
  the home screen, or ⋯ → *Settings*) has the theme: Auto (the system's), Light, Dark — the player
  and the notes share it — and *Full screen*: Auto (the default — the app goes full screen at the
  first tap in a browser tab; left with Back, it comes back on the next screen) or Off. Safari on
  iPhone / iPad does not do it; the installed app (Add to Home Screen) is full screen anyway. The eye hides the drawings on the picture. (The file's review state —
  Needs review / Changes requested / Approved — is set in Sight; the app keeps and exports it.)
  ⋯ menu: *PDF report* and *Web page (HTML)* — the same content as Sight's PDF report (pictures /
  frames with the drawings, every note, reply and picture; in the PDF a note's pictures sit side by
  side in rows), plain files anyone can open; *Review
  file for Sight (.srev)* — drag it into Sight to merge everything (Sight finds the file by name and
  size); *Merge a review file…*; *Share…* sends a finished file to Files, mail or a messenger. On the home screen, tap a review's
  picture to open it; a tap on the review itself picks it (a tick on the picture; tap again to drop
  it) — with reviews picked, the bar at the foot has *Move to…* (into a group, a new group of them,
  out of their groups), *Hide*, the bin (delete them) and ×; a picked review swiped left / right
  takes the other picked ones along, and the bin / eye it uncovers deletes / hides all of them. Swipe a review
  left to uncover the bin (tap it to delete the review), right to uncover the eye (tap it to hide
  the review for now — until the app is closed, or *Show* under the list); press and hold a review
  and drag it up / down to move it in the list (the order is kept; new reviews come first); let go
  without moving for its menu. Drag it onto the middle of another review (it lights up) and let
  go: the two make a group (named by what their names start with — hold the group for *Rename…*,
  *Picture…*, *Ungroup*); drop more onto the group's header to add them. A review in a group can
  be dropped the same way onto another group's header or onto one of its reviews (it moves
  there), or onto a review on its own (a new group); a picked review takes all the picked ones with
  it. A group's row counts open / in progress / resolved notes over all its reviews; its picture
  is its first four reviews', or (*Picture…*) one of its reviews' pictures or cached frames, or a
  colour. Tap a group's header to open / close
  it; hold and drag it to move the whole group; inside, reviews swipe and move as in the list, and
  a review's menu has *Move to…* and *Take out of the group* (a group of one goes away). The two big open buttons show only while there is no review yet;
  after that they are the two small icons next to ⚙.
  Opening a `.srev` from Sight makes (or updates) the review of that file; pick the file once to
  see it. The app remembers the file you picked (it keeps a copy on the device — a web app
  gets no lasting access to a picked file) and opens the review with it next time; ⋯ → *Forget the
  file on this device* frees the room. When there is no copy (it was forgotten, the device was
  short of room, or the review came from a `.srev`), the review shows *Pick the file*. Notes and
  their frames stay readable without the file.
  A `.srev` of a whole sequence (Sight's *Review file, all clips*, or the reply of the all-clips web page)
  opens every clip at once: one toast sums them up (a damaged clip or one that is not a picture, video
  or 3D model is named, the rest still land), and the clips become one group on the home screen
  (named by the file's title). A clip whose media is not on the phone is greyed (“Media not on this
  device — notes readable”) until you open it and pick its file. Hold the group for *Review file for
  Sight (.srev)*: one file with every clip you changed since the last send (notes, replies, states,
  drawings, deletions) — Sight 0.75+ merges each into its clip. With nothing changed it asks whether to
  send all. Any group you made yourself sends the same way.
  Tap a group's picture to review it as a sequence: it opens on the clip you saw last there (the first one
  at first); the header shows ‹ / › around the clip's name and “group · 2 / 5” under it (keyboard: Page Up /
  Page Down), or swipe the clip's name sideways (left: next, right: previous). Back leaves the sequence in one
  step. Pictures and 3D models in a group work the same way; on a picture (not zoomed in) a swipe sideways
  anywhere on it steps too, as on the name. When a group has two or more videos, a bar under
  the timeline shows them end to end (a segment per clip, its name inside, the current one highlighted, ticks
  for notes and drawings): tap or drag it to move through the whole sequence, playing runs on from one clip into
  the next (loop: back to the first after the last), and dragging on the picture past a clip's start or end
  carries on into the neighbouring clip. The last frame stays on screen until the next clip's is ready. For a round trip with Sight, open the
  original from Files (*Open a file…*): the Photos picker hands over a converted copy (HEIC becomes
  JPEG, video may be re-encoded), whose name / size Sight does not know. Press and hold a review in
  the list to delete it. When a new version of the app is out, a bar offers *Reload*.
- **3D on the phone** — *Open a file…* takes `.glb` / `.gltf`, `.fbx`, `.obj`, `.stl`, `.ply` and USD
  (`.usdz`, `.usd`, `.usda`, `.usdc`; read on the phone itself, no Sight needed — placed exactly as Sight
  shows it, so views match). A model that uses files beside it (a `.gltf`'s `.bin`, an FBX's textures):
  pick them together with it (select several files in Files); they are kept with the model on the device,
  and a `.gltf` without its `.bin` says which file it needs. **Gaussian splats** (`.splat`, `.spz`, `.ksplat`,
  `.sog`, a splat `.ply`) open too, placed as Sight places them: notes and drawings go on views as on a model;
  a splat has no meshes, shading, light or explode, so those controls are not shown; it does turn (the
  ⟳ button below, for a splat that arrives upside down or Z-up), as a mesh does.
  One finger turns the camera round the model, two zoom and pan.
  The header has the eye (drawings), ⟳ *Turn the model a quarter* (which way is up, as Sight's turn
  button; kept with the review) and ⛶ *Frame the model*. **Tap a part** of the model to pick its mesh
  (orange); a row under the header then offers *Hide*, *Only this* (hide the others), *UV* (the mesh's UVs
  over its texture, full screen, pinch to zoom; the UV set is named at the top — *UV1 · 1 / 2* — and a mesh with
  several sets shows the next one with a swipe to the side) and ✕; a tap on empty space lets it go. While meshes are
  hidden the row shows *Show all*. The **bottom bar** has Shading, Grid, Light, Background and Explode icons;
  a tap opens its choices in a row above (Solid / Vertex / Textured / Normal + Wire / X-ray; Off / Grid / Grid +
  axes, with a *Cell* slider under it — round cell sizes, shown in model units; Studio / Sunset / Overcast /
  Night / Headlight / Flat; background swatches and a colour picker; the explode slider). The grid's lines take
  their colour from the background (light on a dark one, dark on a light one), in Sight too. Shading, grid,
  light and background are this phone's (a splat has only the background). A note keeps the shading and light it was written with: opening it (here or in Sight)
  shows them again (for that look only — the phone's own choice is not overwritten), as Sight does with its own notes (Sight's lights without an environment read as Headlight;
  the phone's Headlight / Flat as Sight's lights without an environment). A model with **animation** adds a row with ▶ / ❚❚ and a time slider
  (several clips: a chip switches them). A note goes on the **view** on screen — the camera, the hidden
  meshes, the explode and the animation pose — like a video note on its frame; views are numbered as in Sight (View 1 is the
  first one made). The pencil draws over the view on screen; turn to another view and draw again for
  the same note (each view keeps its drawings). A card shows each of the note's views (V1, V2… in the
  corner); a tap on the card or its *View N* button puts the camera there. *Reply* writes over the model
  on the note's view, with chips for its other views; *Edit the drawing* asks which view when there are
  several. Views from Sight (their hidden meshes and explode included) open the same way, and the
  `.srev` goes back to Sight with every view in place. PDF / web page: each view as a picture, "View N".
- **Compare versions** — `K`: in the grid with two or more images / videos selected, compares
  those; with one selected or under the cursor (or in the lightbox), compares the versions of that
  file (see *Versions* above). Also the palette and *Compare* in the viewer's mode menu. With two or
  more files selected, one button appears in the top bar (and in the touch selection bar): with two or more videos
  among them it is *▶▶ Sequence* (the shots one after another, the pictures selected with them as stills in their
  places), otherwise *Compare*, which opens the pictures side by side as *Tiles*; the viewer's mode menu switches to the other one. The right-click menu still has
  *Compare (N)* beside *Play in sequence*.
  - **How much fits**: every layer of a comparison is live on screen, so a comparison holds at most 8 HD videos
    (a clip larger than about 2.5 MP — QHD, 4K — counts as two), 400 megapixels of pictures and 16 layers. Over
    that it opens the first files that fit and says how many were left out (the mode menu says so too).
    *Sequence* and *Single* show one file at a time and have no limit: reviewing hundreds of short shots back to
    back is fine.
  - **Any files from the viewer**: with the library beside the viewer (`Tab`), drag images / videos from the
    grid anywhere onto the viewer, in any mode — they join what is open at once: in *Single* the viewer's set
    (the mode button counts them; *Compare* in its menu or `K` opens them), in *Sequence* new clips at its end
    (pictures too, as stills), in *Compare* new layers (up to the limit above). While drawing, pictures dropped
    on the frame itself become reference images instead. The dragged tiles stay visible over the viewer. Moving the viewer
    to a file outside that set starts a new one. On a touch screen:
    select the files in the library beside the viewer (long-press a tile), tap the mode button and *Compare*. A picture
    dropped while annotating is still added as a reference image instead; a drop no longer turns annotating on.
  - Layouts (`1`–`4`, or the layout button — its icon shows the current one, ▾ opens the list): **Stack** — all
    layers in one view, on top of each other. **Tile**, **Row** (horizontal strip), **Column** (vertical strip) —
    one cell per layer.
  - Stack has its own options in the top bar (greyed out in the other layouts; the bar keeps its shape). They are
    icons — the names are in the tooltips:
    - The stack is the chip order, the first chip on top; every layer lies on its own level, as in Open RV.
    - **Swipe** (the swipe button ▾: *Off* / *Side by side* / *Top / bottom*, like the guides button; or `S` on / off):
      on — split lines cut the stack like RV wipes: each layer keeps only the view
      before its own line, and past the line you see the layers below it (the bottom layer is never cut). So
      region 1 shows the first chip, region 2 the second, and so on (the first chip on the left / top); press right on a split line to move it (anywhere else the press is the picture's,
      see below), `V` (or the swipe menu) switches between side-by-side and top / bottom splits.
      Off — no split lines: every layer lies whole, the first chip on top; a press on the picture selects that
      top layer. Hide a layer (`H`) or drag the chips to see the ones under it.
    - **Cycle** (`X`, or the button with two pictures and round arrows; works in every layout): the layer order turns
      round — the first chip goes to the end and the next one comes on top (in Swipe / Tile: into the first region /
      cell); with two versions it flips A, B, A… Nothing is hidden or shown: hidden layers keep their places and
      only the visible ones turn. The other way: `Shift+X`, Shift+click, right-click or long-press the button. While
      annotating, `X` deletes the selected drawings, so use the button there.
    - **Over / Difference** — one button showing the blend in use (overlapping squares = Over, half-filled circle =
      Difference); a click or `D` toggles it. Over shows the layers as they are; Difference — identical pixels turn black, so any
      change stands out. Each layer is compared with all the layers below it, so the picture is the
      difference of the whole visible stack (with 5 files, of all 5); hide a layer (`H`) to take it out. With
      Swipe, a region holds its layer and every layer below it, so each region shows the difference of what
      is left there.
    - Every Stack layer covers the layers below it completely, whatever its size: the space past its picture
      and its transparent pixels are black. **See-through** (the checkerboard icon, or `T`; off by default) lets that space and
      the alpha show the layers below, and hides a clip while the playhead is outside it. A clip shorter than
      the others shows its last frame after it ends (its first frame before it starts), at full strength.
  - On the picture, as in the viewer: **click** plays / pauses, **left drag** scrubs every clip (the width of the
    view is the whole timeline), **right drag** zooms, **middle drag** (or `Alt`+drag) pans. A press selects the
    layer under it. Touch: tap plays / pauses, one finger scrubs, two fingers pinch-zoom and pan. With pictures
    only (no video), a left drag pans. **`Shift` slows every drag down** — scrub, zoom, pan, a split, a clip's
    offset — and can be pressed or let go mid-drag without a jump.
  - **Layers panel**: the layers button (three stacked sheets) at the left end of the bottom bar, left of the
    timeline, opens a panel over the picture with one chip per file, one under another like a layer stack (the
    first chip is the top layer); it scrolls when the files do not fit (wheel, middle-drag, a swipe on touch) and
    stays open or closed the next time. **Click a chip** shows / hides that layer (`H`; one brought back becomes the
    selected layer, `↑` / `↓` select). **Ctrl+click** (Cmd+click) solos it — that layer alone, or every layer
    if it already is the only one. **Middle-click** removes it (or ×) — for good: closing the comparison or
    switching mode does not bring it back; when only one file is left, it goes on alone in *Single*. Drag a
    chip to reorder (touch: hold it, then drag; the whole chip follows) — the order is the order of the splits, the stack (first on top) and the tiles and is kept
    with a note written in the comparison. The first visible chip's picture sets the frame every layer is fitted
    to. A new comparison puts the file it was opened from first.
    ⤢ opens the file in the viewer, *+ Add* brings in another version.
  - Video: one timeline for all clips, played in sync (`Space` or a click on the picture, `,` / `.` frame,
    `Shift` ×10, `Home`, `L` or the loop button at the right end). The speed button at the left (as in the viewer)
    plays every clip faster or slower together; it shows the first clip's frame rate × the speed. Clips with
    different frame rates are not retimed: each plays at its own rate in real time on one clock in seconds; the
    frame numbers, `,` / `.` and the offsets count in the first video's frames. Frames with drawings or a note's picture show as ticks in the clip's colour (a taller one for a note); click or tap one to go to that frame. A clip that is still loading or seeking holds the others on their frame ("loading" next to
    the time) and they go on together. Drag the timeline (mouse or finger) to scrub every clip at once; playback
    goes on from where you let go. A click or drag while playing starts again almost at once: each clip
    plays from its small scrub copy for a moment while the full file catches up, then the full file takes over. Each clip gets a small scrub copy (a keyframe every few frames) as soon as
    the comparison opens, and a drag shows those, so several clips follow the pointer together. Until a copy
    is ready, that clip's full file is still seeked (the green RAM bar is not a fast long-GOP seek, as in the
    viewer). `Ctrl` held while scrubbing snaps the playhead to a frame with a drawing or a note (the ticks),
    as in the viewer — the drawings of that frame show while the pointer is still down. A clip
    you have dragged past shows its last frame, and one the playhead has not reached shows its first. The RAM cache (Settings) is shared between the clips around the playhead as soon as the comparison opens, paused or playing. Each clip has a **first-frame offset** (drag the number on its chip sideways to
    slide the clip frame by frame and line it up by eye, `Shift` slower; click it to type a number; or `[` / `]`
    for the selected clip, `Shift` ×10): where its first frame sits on the
    timeline, to line up clips that start or run differently. Each clip has a faint bar (a row of its own) showing where it
    sits on the timeline — past six clips the rows scroll inside the timeline (wheel or middle-drag over it; on
    touch an up / down swipe that starts on it), with a fade on the edge that has more; the green on that bar is the part of the file actually held in RAM (it grows as
    the cache fills, from the playhead, and a gap stays a gap). 🔈 picks whose sound plays — in playback and while
    scrubbing. The sound button left of the loop button is the viewer's: click / tap mutes or unmutes, drag up / down
    sets the volume, right-click / long press turns *sound while scrubbing* on / off (one setting with the viewer's
    bar). With it on, a drag on the timeline or the picture plays the sound of the clip 🔈 picked (nothing while that
    clip is hidden or the playhead is outside it).
  - The right end of the top bar is the viewer's: the notes button (`C`, reads the selected layer's notes),
    the eye (`Shift+H`, drawings stay on show while watching, on every file in the stack that has them on
    this frame; Swipe cuts them with that layer's video), the mode menu (*Single* / *Sequence* leave the comparison),
    annotate, mirror / flip of the selected layer, guides, ◱ (greyed: the mask is the single viewer's), `?` and ✕ —
    in the same places as in *Single* and *Sequence*, so switching modes moves no icon. The top bars carry no hint
    line any more: `?` lists every control.
  - **Annotate** (✎ in the top bar, or `A`): the notes panel and drawing tools of the viewer, on the
    **selected layer** — notes and drawings go to that file, at its own frame (a video layer's local
    time). While annotating, a click on a layer chip picks that layer (showing it if hidden) instead of hiding it — that is how you annotate another file. Ctrl+click still solos. A note written here remembers the
    comparison — the files, their order, layout (with Swipe on / off) and offsets: its card in the viewer has
    *⧉ Compare · N files*, which opens it again on the note's frame, and `K` on that file brings the same
    files back (the newest such note wins) instead of its versions. While annotating, the left button draws; with `Alt`
    held a press is the comparison's own, as without annotating (as Alt scrubs a video in the viewer): right on a
    split it moves that split, anywhere else a drag scrubs. A finger or stylus that lands on a split moves it
    instead of drawing. The tools' keys (`[` `]` brush size, `R` `V` `L` tools, `S` screenshot, `Shift+,` / `.`
    markers) win over the compare's; leave annotating (`A` / Esc) to shift layers by key. The screenshot (`S` / the camera, or an area with `Shift+S`) is the comparison as shown — every
    layer in its split, stack or tile, Difference, the split lines and names — with the drawings on top. Adding the note stores that same picture (not only the file the note belongs to).
  - Wheel zooms around the cursor (`Shift` slower), double-click (double-tap) or `F` fits (there is no Fit button), `0` shows the first visible layer at 100 %. `Esc` / `K` closes.
- **The viewer's mode: Single / Sequence / Compare** — one drop-down button in the viewer's top bar (and in the
  same place in the compare's bar) shows the current mode, with the number of files when there are several
  (`Space` over one of 2+ selected images / videos, files dropped onto the picture from the library beside it, a
  sequence, or a comparison). Its menu: *Single* — the files one at a time (the viewer, `←` / `→` as usual);
  *Sequence* — the videos and pictures played back to back; *Compare* — side by side or stacked (also `K`; with a single file,
  *Compare versions*). The button is always there; a mode that can't be used right now stays in the menu, greyed,
  with what it needs (two videos or pictures, files to compare). Switching keeps the set, so you go back and forth without
  losing it; ⤢ on a compare chip also keeps it. The button shows the mode's icon (and the count), not its name —
  the name is in the menu and the tooltip. `Esc` closes
  the open menu. Beside the library (`Tab`) the comparison opens in the viewer's place
  and the library stays visible. Mouse, keyboard or touch alike.
  Dropping library files on a single file (or *Add the N selected* on touch) switches the mode by itself:
  videos dropped on a video play as a *Sequence*, anything else (pictures, a mix) opens *Compare*. On an open
  sequence or comparison they join it (new clips / layers).
- **Play in sequence** — select two or more videos (Ctrl-click them in the order you want: that order
  is kept; a Shift-range or a marquee adds them in grid order) and press Space over one of them, or
  click *▶▶ Sequence* in the top bar (the one button for the selection; also in the right-click menu and the palette).
  Pictures (images, PSD) can be in it too, mixed with the videos or alone (the right-click menu's *Play in
  sequence*, the viewer's mode menu): each **still** holds for *Settings → Video → Still in sequence* seconds
  (2 by default, 0.5–30) and is a segment of that length on the bar; `Space` or a click / tap on the picture plays
  and pauses it as on a video, dragging on the bar moves within it, and its notes show as one tick at its start.
  A playing still stops while the notes panel / drawing is on (so it does not cut away under the pen). The clips play back
  to back in the full-screen viewer, cut to cut with no black frame. The bar above the timeline shows
  every clip as a segment (alternating shades, name inside); tap or drag it to move through the whole
  sequence, the timeline under it is the current clip's own. A green strip along the bottom of a segment is
  that clip's RAM cache (only the bytes already in memory). Dragging on the picture scrubs the whole sequence
  too: it runs on past a clip's start or end into the neighbouring clip (the last frame stays on screen until
  the next clip's frame is ready — no black flash). `←` / `→` (touch: a tap on a clip's segment) go to the previous /
  next clip's start, `Home` to the first clip, the video bar's loop button, `L` or `Shift+L` loops the whole sequence; `,` / `.` step
  frames across the cuts. Ticks on the sequence bar mark every clip's drawings and notes (the taller ones
  are notes); `Shift+,` / `Shift+.` (or `Ctrl+←` / `Ctrl+→`) jump to the previous / next one, on into the other clips, and a scrub with
  `Ctrl` held snaps to them. A clip the
  browser cannot play is converted as soon as the sequence opens, so it is usually ready by its turn. Each clip keeps its own notes and drawings: the notes panel and the drawings
  switch with the clip on screen, and a note written there belongs to that clip. While annotating, the
  arrows stay the nudge keys. **Export** (notes panel → *Export ▾* → *…, all clips*) takes the review of every
  clip in the sequence that has notes: one PDF (a section per clip), one ZIP (a folder per clip), one web
  page for all of them, or one `.srev` review file for all of them (a clip whose notes were all deleted since is
  included too, so the deletes reach the other side); for the PDF, ZIP and web pages the viewer visits the clips
  to picture them, then returns to where you were. Importing such a file (drag it in, or *Import review file*) merges every clip it holds that
  is in your library and tells you in one message how many were updated, which are not in your library and which
  could not be read; the others still land. Older Sight versions (before 0.75) cannot open it.
- **Export notes of selected files** — in the library, right-click the selection (touch: the *⋯* button of the
  selection bar) → *Export notes ▸* → *PDF report* / *Notes as ZIP* / *Web page* / *Review file (.srev)*; also in
  the palette (*Export notes of selection*). The same files as the sequence export above, for any selection: the
  `.srev` is written at once from the stored notes (3D models included); for the PDF, ZIP and web page Sight opens the
  selected files that have notes as a sequence (pictures as stills), pictures each one, then closes the viewer again.
  Files no sequence can show (3D models, documents) are left out of those three and named in the message — export
  them from their own viewer.
  The **web page for all clips** has a strip of the clips on top (name, notes, open notes; a dot marks a clip
  changed on the page): tap one, use the ‹ / › buttons at its ends, or `←` / `→` (not while typing). The bottom
  bar counts every clip's changes; *Download reply* gives one `.srev` with the clips answered, *Discard* asks
  whether to drop this clip's changes or every clip's. For a Sight older than 0.75, tap the clip's title and use
  *Download this clip's reply* (a review file for that clip alone). A sequence with one clip with notes gets
  the ordinary one-clip page.
  Opening any other file from the viewer ends the sequence; `Esc` closes.
- **Selecting by touch** — hold a tile for half a second to start touch selection with just that tile;
  then each tap adds or removes a tile (the order you tap is the sequence order) and a double tap opens
  nothing. A bar at the bottom shows how many are selected, *▶▶ Play in sequence* (2+ videos), *⋯* (the
  right-click menu of the tiles: collections, rating, *Export notes ▸*…) and ✕;
  ✕ or `Esc` ends it (a tap that misses a tile does nothing then). A stylus works like a finger. Moving
  the finger while holding just scrolls.
- **Missing files** — files that were moved or deleted stay in the library as "Missing" (sidebar row, shown only while there are some),
  and show up right away (no need to switch views/sources to see it — the grid updates live).
  To clear them out: hover the Missing row and click 🧹 (whole library), run "Remove missing files
  from library" in the palette (whole library), or right-click empty grid space (no selection
  needed) → "Remove missing files" — that one is scoped to whatever filter/search is currently
  active, so it only touches what you're looking at. Only the library entries go (with their tags,
  ratings, notes and collection membership) — nothing on disk is touched. A file that is back at
  its path is restored instead, and entries from a source folder that can't be reached right now
  (unplugged drive) are kept.
  A file moved to another folder (even a different source) is recognized rather than treated as a
  delete-plus-new-file, as long as its name and size still match exactly one missing entry — its
  tags, rating, note and cached thumbnail carry over to the new location. Moves inside a watched
  folder are caught live; moves across sources or made while Sight wasn't running are caught on
  the next scan of the destination (right-click a source → Force rescan) or when you clear missing
  files. A genuine rename (same folder, new name) isn't matched this way — matching is by name, so
  a changed name looks like a different file — except when caught live by the watcher, which knows
  the exact old/new pairing and always carries the metadata over.
- **Reveal in File System** — right-click → "Reveal in File System" (or "Reveal" in the details
  panel) shows the selection in Explorer / Finder: one window per folder, with every selected file
  in that folder selected.
- **Find in Folder** — right-click → "Find in Folder" (library grid or a board) jumps the library to
  where the selected files live and selects them there. One folder opens that folder; files from
  several subfolders of one source open the deepest folder that holds them all (the folder view
  includes subfolders); files from different sources open "All". The sidebar tree unfolds to the
  folder, search and type filters are cleared, and the grid scrolls to the first file. Both commands
  are also in the palette.
- **Force rescan** — right-click a source in the sidebar → "Force rescan" to walk its folder again
  right away, instead of waiting on the live file-watcher (useful after changes on a network share,
  or to reconcile a move immediately — see above). On a tracker's row (ShotGrid, Coreline) or one of its projects it
  reads the project again from the tracker.
- **Refresh thumbnails** — thumbnails are cached once made. To force new ones for the current
  selection (stale or black-backed tiles), use the ⟳ button in the details panel, "Refresh
  thumbnail(s)" in the right-click menu, or "Refresh thumbnails of selection" in the palette.
- **Preview** — double-click an asset, or point at it and press Space, to open it full-screen.
  Space previews the thumbnail under the cursor whatever is selected, and leaves the selection as
  it was — except over one of two or more selected videos, where it plays them in sequence (below). ←/→ move to the next/previous asset and ↑/↓ move one row up/down in the
  thumbnail grid; `D` (or the panel button at the right end of the top bar, which also works by touch) toggles the
  details panel (lit in the accent colour while shown, like every switched-on toggle button); its "File" block
  (preview + name + facts) collapses by its header, and the panel scrolls with the wheel or a middle-button drag; the zoom drag on the grid (right-drag, or middle with *Zoom button* Middle; any
  direction, as in the preview, at Speed ÷ *Tile divider*) resizes tiles, the other button scrolls, a right click still opens the menu; the size snaps to the nearest one where a row of tiles fills the width exactly.
  `Esc` closes the preview; with none open it clears the thumbnail selection.
  Opening or stepping onto a heavy asset (a 3D model, a PSD, anything over 100 MB) with Space or
  the arrow keys has a short cooldown (~0.7 s), and holding the key down does nothing — so a burst
  of presses can't pile up loads. Light assets like images are never throttled.
- **Mask and corner radius** — the ◱ button in the full-screen preview's top bar opens a popover:
  pick a mask (16:9, 4:3, 1:1, 9:16, … or Circle) to clip the preview to a frame of that shape, and
  set the frame's corner radius. "Full" with radius 0 is the plain edge-to-edge preview. Works for
  images, video and 3D models alike; the choice is saved with the theme. With a radius set, the corner
  icons (info, 3D gear, video strip) move in from the corners so the rounding does not cut them.
- **Look** — the default theme is *Graphite*: compact rows, Inter, one blue accent, captions under the
  thumbnails. Settings → Theme switches presets (*Classic* brings back the sizes and colours from before 0.54:
  larger text, framed cards, names on the thumbnail; the panels stay compact); Settings → Colors → *Accent* changes the selection / focus colour, and
  Settings → Layout → *Captions* puts names under or on the thumbnails.
- **Panel widths** — drag the inner edge of the sidebar or of the inspector (mouse, pen or finger) to
  make it wider or narrower (the thumbnails keep their size, the number of columns changes); double-click
  the edge for the default width. The widths are remembered.
- **Settings panel** — the *Settings* header at the bottom of the sidebar opens the panel over the whole
  sidebar; click the header again or press Esc to close it (it stays open across restarts until closed).
- **Interface scale** — Settings → *Interface* → *Scale* (0.75–1.75×) enlarges or shrinks the whole interface
  in proportion — sidebar, top bars, inspector, the drawing toolbar, menus and pops — on top of every other size
  setting (text size, row height …). Pictures, thumbnails (their own size), boards and the viewers' controls
  are not scaled. *Icon buttons* (0.75–2×) sizes the square icon buttons on top of that. Drag the value, or
  click it and type a number; right-click resets. Works the same with a mouse or on a touch screen.
- **Settings are remembered** — every option (Settings panel, 3D viewer rig, saved camera views,
  tile size, inspector/sidebar sections) and the app window's position, size and maximized state
  are saved to `settings.json` in the Sight data folder (`~/.sight`, or `SIGHT_HOME`) and come
  back on the next launch, whichever port or browser profile it opens on.
  **Themes** — the *Theme* row at the top of Settings picks a preset; once you change a value it shows
  *Custom* and a save button appears: *Save to <name>* (when you started from one of your own themes) or
  *Save as new…*. The × deletes one of your themes. *Section titles* (colour) and *Section title size*
  restyle the sidebar headers and the Settings header.
  **Reset all to defaults** (the round-arrow button in the theme row, or `Ctrl/Cmd+K`) puts the theme, 3D viewer settings and
  tile size back to the app defaults; your saved views, model turns and named themes stay.
- **Color picker** — clicking any color swatch (theme colors, 3D viewer colors, icon color) opens
  a small picker next to it: drag in the square for shade, on the strip for hue, type a hex code,
  or use the eyedropper to pick a color from the screen. Changes apply live. It closes when the
  cursor moves away from it, on a click elsewhere, on `Esc`/`Enter` (in the hex field), or on a
  second click on the swatch.
- **Canvas (boards)** — the **Canvas** section in the sidebar holds boards: free-form moodboards.
  `+` creates one; click a board to open it, click it again to close. Double-click a board to rename
  it, right-click it to change its icon/colour, drag rows to reorder. A board opens **beside the
  library** so you can drag files from the grid onto it (the header button ◧ hides/shows the library
  pane; drag the divider to resize it — the size is remembered — and double-click the divider to
  switch between side by side and stacked). Files dropped from outside (Explorer / Finder) onto an open board
  are added to the library and placed on the board where you drop them — they do not open in the viewer.
  The same asset can be placed on a board any number of times.
  - **Move around:** middle-drag (or Alt+drag on empty space) pans, mouse wheel pans, Ctrl+wheel or
    right-drag zooms — the same zoom controls as the full-screen preview. `F` frames the selection
    (everything if nothing is selected), `A` frames everything. Pictures are shown from their small
    library thumbnails so large boards stay fast; zoom in on one and it switches to the original file
    (JPEG, PNG, GIF, WebP, BMP, AVIF, PSD) a moment later, and back to the thumbnail when you zoom out.
  - **Missing files:** if a file is gone (its folder was removed from Sight, or the file was deleted / moved
    away) its card turns into a **Missing** placeholder showing the file name and the path it had (hover for
    the full path). Add the folder again and the pictures come back by themselves, no reload needed.
  - **Select:** click, Shift/Ctrl-click, or drag a box (plain drag replaces the selection, Ctrl-drag
    toggles, Ctrl+Shift-drag adds — same as in the library, and it also works when you start over an
    item). `Ctrl+A` selects all in the pane you last used. `Esc` clears.
  - **Right-click** an item (a click, not a drag — right-drag still zooms) for Find in Folder, Reveal
    in File System and Open Natively. It acts on the selection; an unselected item is selected first.
  - **Transform:** one frame with a resize handle that sits on whichever corner the cursor is nearest (the
    opposite corner stays put; Shift keeps the picture's proportions) and a
    knob above (rotate; Shift = 15° steps). With several items selected the frame is common to all and
    scales / rotates them together. Hold Ctrl while moving or resizing to snap to the dot grid.
  - **Crop (non-destructive):** hold **Alt** over an item — grips appear on its edges and corners; drag
    one to crop that side (the picture stays where it is; drag back out to restore). **Alt+drag on the
    picture** slides it inside the crop. Resizing a cropped item keeps its proportions; **Shift** while
    resizing removes the crop. The original file is never touched.
  - **Edit:** `Ctrl+D` duplicates (a new instance of the same file), `X` / `Delete` removes from the
    board, `Alt+X` / `Alt+V` mirror horizontally / vertically, `[` / `]` move one layer back / forward,
    `↑` / `↓` bring to front / send to back, `Ctrl+Z` / `Ctrl+Shift+Z` undo / redo.
  - **Arrange (PureRef's shortcuts; act on the selection, or on everything if nothing is selected):**
    `Ctrl+←/→/↑/↓` align left/right/top/bottom (items stop against each other, they don't overlap);
    `Ctrl+Alt+←/→/↑/↓` normalize height / width / size / scale; `Ctrl+Alt+Shift+↑/↓` distribute in a
    row / column; `Ctrl+P` arrange optimally to fit the view; `Ctrl+Alt+N/A/O/D/R` arrange by name /
    addition / layer order / path / randomly (press again to reverse); `Ctrl+Alt+S` stack.
  - **Draw and write notes on a board:** the pen button in the top bar, next to ◧ (or
    **Shift+A**; Shift+A or Esc leaves again) switches on the same tools as the full-screen viewer: brush,
    pencil, highlighter, eraser, arrow, shape (rectangle / ellipse), text, note pin, select / transform,
    undo / redo and the styles bar (`B P M E W R O T N V`, `Ctrl+Z` — press `?` in the mode for the list).
    Drawings are **free on the board** (they do not belong to items and do not move with them), at any
    zoom. While the mode is on, a drag draws (items and their frame do not react; one finger draws on a
    touch screen) and the keys go to the tools, so `X` / `Delete` act on the selected drawing, never on
    items. Panning and zooming still work as usual: wheel, middle-drag, Alt+drag, Ctrl+wheel / right-drag
    — and **two fingers** pan and pinch-zoom the board (also with the mode off). `F` / `A` frame the board
    (drawings included). With the mode off the drawings stay visible and the board behaves exactly as
    before. The notes button in the top bar opens the **notes panel** (starts closed on a board): type a note
    and press Enter — the drawings made since the last note are attached to it; a note has replies, an
    Open / In progress / Resolved state and a delete button as in the viewer. Clicking a note card shows
    only its drawings and moves the camera to them (click it again to show everything). A board has no
    picture, so there are no screenshots, review state, versions or export formats here — only
    *Copy notes as text*. Deleting a board deletes its drawings and notes.
  - Boards, their items, crops and the camera position are saved automatically.
  - **Canvas files (`.scnv`):** right-click a board in the sidebar, or right-click the empty canvas of the open
    board (long press on touch) → **Canvas** ›
    - *Save as…* — pick a folder and a name in Sight's folder browser; the board is written there (the items with
      place, size, crop, mirror, layer and groups, the camera, every note and drawing with their pictures) and
      stays **bound** to that file.
    - *Save* — writes the board to the file it is bound to (greyed while it has none; the submenu's first line
      names the file, or says *Not saved to a file yet*).
    - *Load…* — pick a `.scnv` file; after a warning the board's content is **replaced** by the file and the
      board is bound to it.
    - A bound board with changes not saved to its file shows a **blue dot** left of its name (moving the camera
      is not a change). Hovering the row shows the file's path.
    - **Keys** (cursor over the open board): `Ctrl+S` *Save* — "Saved changes to …", or "No changes to save" when
      there is no blue dot (a board with no file yet opens *Save as…*); `Ctrl+Shift+S` *Save as…*;
      `Ctrl+Shift+L` *Load…*. They work in the annotation mode too.
  - The **+** in the Canvas header opens a small menu: **New Canvas** (an empty board) or **Load Canvas…** (pick a
    `.scnv` in the folder browser; it loads as a new board exactly like a dropped file, below). Also in the command
    palette: *Load canvas from file…*.
  - **Drop a `.scnv` file on the window** (anywhere) to load it as a **new board** — it opens at once. When the
    file is a saved copy of a board you already have, Sight asks: *Update canvas* (that board's content is
    replaced by the file) or *Make a copy* (a new board "<name> (copy)" right below it, e.g. to compare). A new
    board is bound to the dropped file when Sight can tell where it lies on disk.
  - The board refers to the files, it does not carry them: each card finds its
    file by the same path (a local file that is not in the library yet is added, as a drop on a board does;
    network paths are not looked up), else by the same name and size in the library; the rest show as *Missing* cards and the message
    says how many were not found.
- **Excluding folders** — the × next to a subfolder removes it from the library; everything
  under it goes with it, so its subfolders aren't listed while it's excluded.
- **Ignore list** — Settings → Scan Filtering → Ignore skips files and folders by name in every source,
  one pattern per line, then *Apply*: `*.meta` or `Thumbs.db` (a file or folder name anywhere,
  `*` `?` `[..]` wildcards), `Library/` (folders only), `Library/PackageCache` (that folder path
  anywhere), `#` for comments. Case-insensitive. Hidden files keep their tags and ratings and come
  back when the pattern is removed. `.obj` files that are compiled code (Unity BurstCache, Visual
  Studio build output) are skipped automatically — they are not 3D meshes.
- **Default filters** — under your Ignore list Sight applies a built-in list (`app/initial_filtering.ini`:
  Thumbs.db, .DS_Store, *.tmp, *.part, *.db, .git/, node_modules/ ...). Open it with the shield button
  next to *Apply* (Settings → Scan Filtering), edit it and *Save* (a copy goes to your Sight folder and
  replaces the shipped one; sources are rescanned), or *Restore shipped* to go back. Works the same on a phone.
- Mouse and touch in the full-screen preview (the same as in version compare): click a video to play /
  pause, double-click to switch Frame ↔ 100 %; a left drag on a picture pans it; middle-drag pans,
  right-drag and the wheel zoom. On a touch screen tap plays / pauses, one
  finger scrubs a video or pans a picture, two fingers pinch-zoom and pan.
- **Zoom drag** (Settings → Zoom): a zoom drag works in any direction — right or up zooms in, left or down
  zooms out. *Zoom button* picks which mouse button zooms: **Right** (default; the middle button pans) or
  **Middle** (the right button pans). It applies to the preview, version compare, 3D, boards and text
  documents, the library grid's tile size and the notes list's pictures. On a board and in the grid a right
  *click* still opens the menu whichever drag the right button has. *Speed* and *Invert* as before. *Tile divider*
  (default 2) slows only the library tiles' and the notes pictures' zoom drag: they size at *Speed* ÷ divider, so
  the preview's zoom can stay fast while thumbnails resize calmly.
- The pointer shows what a drag does, the same everywhere (preview, compare, 3D, board, library, while annotating):
  a grab hand over a picture, a closed hand while panning, zoom-in / zoom-out while zooming (by the drag's direction),
  a turning arrow while rotating (Alt-turn, 3D orbit, a board item's turn handle) and a resize arrow while scrubbing.
- **`Shift` slows every pan / zoom / scrub drag** — in the preview, version compare, on a board, in 3D and in a
  text document: scrubbing to a tenth, panning and zooming (right-drag and the wheel; Ctrl+Shift+wheel on a board)
  to a fifth. Press or let go of it mid-drag and the drag carries on from where it is, without a jump. Not slowed:
  moving / resizing / turning items on a board (Shift keeps its own meaning there), the 3D orbit, the text's own
  scrolling. In the 3D preview of a model Shift+right-drag turns the lights, so press Shift after starting a
  right-drag zoom to slow it.
- Video in the full-screen preview: drag on the picture (or the timeline) to scrub — dragging
  across the window covers the whole clip, hold `Shift` for fine control; `Space` plays/pauses.
  The green on the timeline is the RAM cache actually in memory: the parts of the file held around the
  playhead (a gap is left empty). A file smaller than the budget fills the whole line; that is the file
  in RAM, not a sign that scrubbing will be instant. A clip of a few seconds also gets a short-GOP scrub
  copy when it opens: a drag shows the copy, and the full file is sought once when you let go. The cache budget is
  set in Settings → RAM cache (empty = Auto: as much as the machine holds, keeping 2 GB free; type a size
  in MB to cap it) and it slides as you play or scrub. Settings → Cache ahead
  (50–90 %, 70 % by default) is the part of it ahead of the playhead; the rest stays behind it, and both
  fill outwards from the playhead. In a sequence the window runs on into the next clip's start near a
  clip's end (and into the previous clip's end near its start), so a cut either way reads from memory.
- Video the browser cannot play (old `.mpg` / `.mpeg` / `.vob`, DivX / Xvid, WMV, FLV and similar)
  is converted once to an H.264 copy: the viewer shows "Converting for playback… N%" and then plays
  it. The copy is kept in the library's `thumbs/video` folder (about the size of the original), so
  the next open is immediate. Delete a file's copy from that folder to make it again.
- Video gets automatic thumbnail stills (needs ffmpeg — bundled in the standalone builds,
  otherwise Sight shows an "Install" banner if it can't find one). PSD opens per-layer;
  fonts get a live specimen; 3D models get an interactive viewer (drag to orbit,
  Shift+right-drag to turn the lights — across turns them around, up / down raises / lowers them (both at
  once, a diagonal drag does both; the
  settings panel's *Rotate all* / *Raise all* sliders, also for touch), Shift+1–4 to switch shading, Shift+5/6 to toggle wireframe/x-ray,
  Shift+7 to turn the model 90°, `G` for the view-settings panel). The toolbar shown over the
  viewer belongs to the asset's type — images, fonts etc. don't get the 3D one. The explode
  slider only appears for models made of several parts; while parts are pushed below the floor,
  the floor and its shadows fade out. Each light's **Size** sets how soft its shadow is (0 =
  crisp; larger = softer away from the contact point). With the floor on, ambient and
  Environment light also cast a soft shadow on it. A model opened recently is kept in
  memory (up to Settings → RAM cache) and reopens without the loading bar; a model
  bigger than that budget loads from disk every time.
  - **Camera** — `W A S D` fly the camera, `E` raises it and `Q` lowers it (the motion eases in and out; hold `Shift` to fly slower; speed slider under Camera in the settings panel);
    `F` frames the whole model again; `Alt+1…9` saves the current view under that digit
    (overwriting what was there) and `1…9` jumps back to it. Saved views are kept per model.
  - USD: `.usdz` is converted once into glTF when the optional usd-core library is installed; `.usd`,
    `.usda` and `.usdc`, a `.usdz` without usd-core and an **animated** `.usdz` are read in the viewer itself
    (as the phone app reads them), so their animation plays. A standalone `.usda` / `.usdc` finds its textures
    by name beside the model (or in the usual texture folders); other USD files it references are not loaded.
  - Gaussian splats (`.splat`, `.spz`, `.ksplat`, `.sog`, and splat-flavored `.ply`) get their
    own interactive viewer too (drag to orbit, same camera keys) — no shading controls, since a
    splat's color is already baked in. The toolbar keeps the 90° turn button (`Shift+7`): a splat that
    arrives upside down or Z-up turns a quarter about X per click, framed again, remembered per file
    (its card follows), exactly as a mesh turns — so views and notes match the phone app.
