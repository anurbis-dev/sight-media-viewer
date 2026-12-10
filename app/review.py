"""Review sessions on top of the per-asset annotations (see app/static/annotate.js).

- Screenshots: PNG/JPEG files in <SIGHT_HOME>/review_shots/<id>.<ext>, referenced from a note's
  data.shots list by id.
- PDF report: built here with PyMuPDF's Story (HTML layout -> paginated PDF), so any script the
  notes are written in (Cyrillic, CJK ...) renders with MuPDF's bundled fallback fonts.
- .srev package (legacy extension .sightreview): one JSON file holding the media's identity,
  every annotation row and the screenshots (base64), so a review can be mailed / sent by messenger
  and opened on another machine that has the same media file in its library. A bundle (same
  extension, format "sight-review-bundle") holds several packages, one per clip of a sequence.
  The format of everything in it is specified in docs/FORMAT.md.
- HTML page: a self-contained reviewer page; it inlines app/static/review-core.js (the drawing
  primitives and merge rules shared with Sight and the mobile app) and app/static/review-draw.js
  (the drawing canvas, shared with the mobile app).
"""

from __future__ import annotations

import base64
import html
import io
import json
import os
import re
import secrets
import shutil
import sqlite3
import tempfile
import time
from pathlib import Path

PACKAGE_FORMAT = "sight-review"
PACKAGE_VERSION = 1
PACKAGE_EXT = ".srev"  # files exported before 0.16.2 used ".sightreview"; both import
SHOT_ID = re.compile(r"^[0-9a-f]{16}$")


def shots_dir(root: Path) -> Path:
    d = root / "review_shots"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _new_id() -> str:
    return os.urandom(8).hex()


def save_shot(root: Path, data: bytes) -> str:
    ext = ".jpg" if data[:3] == b"\xff\xd8\xff" else ".png"
    sid = _new_id()
    (shots_dir(root) / f"{sid}{ext}").write_bytes(data)
    return sid


def put_shot(root: Path, sid: str, data: bytes) -> str:
    """Stores an imported screenshot under its original id (ids are random 64-bit, so the same id
    is the same picture): importing a package again does not copy its screenshots again. A
    package that uses other ids gets one derived from the picture's bytes — still stable across
    imports; the caller remaps data.shots with the returned id."""
    if not SHOT_ID.match(sid or ""):
        import hashlib

        sid = hashlib.sha1(data).hexdigest()[:16]
    if shot_path(root, sid) is None:
        ext = ".jpg" if data[:3] == b"\xff\xd8\xff" else ".png"
        (shots_dir(root) / f"{sid}{ext}").write_bytes(data)
    return sid


def shot_path(root: Path, sid: str) -> Path | None:
    if not SHOT_ID.match(sid or ""):
        return None
    for ext in (".png", ".jpg"):
        p = shots_dir(root) / f"{sid}{ext}"
        if p.exists():
            return p
    return None


def decode_data_url(s: str) -> bytes | None:
    if not isinstance(s, str) or not s.startswith("data:"):
        return None
    try:
        return base64.b64decode(s.split(",", 1)[1])
    except Exception:
        return None


def export_dir(root: Path) -> Path:
    """Where exported reports/packages land: the user's Downloads folder when there is one."""
    dl = Path.home() / "Downloads"
    d = dl if dl.is_dir() else root / "exports"
    d.mkdir(parents=True, exist_ok=True)
    return d


def safe_name(name: str) -> str:
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "_", name).strip(" .")
    return name[:120] or "review"


def unique_path(folder: Path, stem: str, ext: str) -> Path:
    p = folder / f"{stem}{ext}"
    n = 2
    while p.exists():
        p = folder / f"{stem} ({n}){ext}"
        n += 1
    return p


# ---- PDF -------------------------------------------------------------------------------------

_PDF_CSS = """
body { font-family: sans-serif; font-size: 9.5pt; color: #1d1d1f; }
h1 { font-size: 17pt; margin: 0 0 2pt 0; }
.sub { color: #6e6e73; font-size: 8.5pt; margin: 0 0 8pt 0; }
.meta { font-size: 8.5pt; color: #3a3a3c; margin: 0 0 10pt 0; }
.note { margin: 12pt 0 0 0; padding: 8pt 0 0 0; border-top: 0.6pt solid #c7c7cc; }
.head { font-size: 9pt; color: #3a3a3c; margin: 0 0 3pt 0; }
.num { font-weight: bold; color: #ffffff; background-color: #d0342c; padding: 0 3pt; }
.done .num { background-color: #34a853; }
.ctx { font-weight: bold; }
.who { color: #6e6e73; }
.text { font-size: 10.5pt; margin: 2pt 0 4pt 0; }
.ptext { font-size: 9.5pt; color: #3a3a3c; margin: 0 0 4pt 0; }
.status { color: #34a853; font-weight: bold; }
.prog { color: #c77c02; font-weight: bold; }
.reply { font-size: 9.5pt; margin: 0 0 4pt 10pt; padding: 0 0 0 6pt; border-left: 1.5pt solid #c7c7cc; }
.revent { font-size: 8.5pt; color: #6e6e73; margin: 0 0 4pt 10pt; padding: 0 0 0 6pt; border-left: 1.5pt solid #c7c7cc; }
img { display: block; margin: 4pt 0 2pt 0; }
.cap { color: #8e8e93; font-size: 7.5pt; margin: 0 0 4pt 0; }
"""

# Thread entries that record a note state change (see annotate.js statusEvent).
EVENT_LABEL = {"done": "Resolved", "progress": "In progress", "open": "Reopened"}

PAGE = (595.0, 842.0)  # A4, points
MARGIN = 40.0
# The width PyMuPDF's Story really lays content out in (x ≈ 50..545 with the margins above): text
# and lines stop there, so pictures are sized to it too.
CONTENT_W = 495.0


def _img_tag(name: str, w: int, h: int, max_h: float) -> str:
    cw = CONTENT_W
    if not w or not h:
        return f'<img src="{name}" style="width:{cw:.0f}pt"/>'
    width = min(cw, max_h * w / h)
    return f'<img src="{name}" style="width:{width:.0f}pt"/>'


def _cap_parts(title, text, caption) -> tuple[str, str]:
    """(title, text) of a note picture; a payload without frameTitle / title (before 0.48) has only
    `caption`, "<title> — <text>" — kept whole as the title, since the title itself may hold " — "."""
    if title is not None:
        return str(title or ""), str(text or "")
    return str(caption or ""), ""


def _pic_rows(pics: list, max_h: float, min_h: float, indent: float = 0.0) -> str:
    """A note's / reply's pictures in rows, each row filled across the text column: the pictures of a
    row share one height, chosen so that they span the row. A row takes pictures while that height
    stays at least min_h, and never goes taller than max_h (a lone picture then stops short of the
    right edge). Under each picture its title (small, grey) and then its own text in the note's picture-text
    style (`.ptext`, as the HTML page does), so a screenshot's text looks like any other picture's.
    pics: [(name, w, h, title, text)].
    PyMuPDF's Story does not wrap a table row, so the rows are packed here."""
    gap = 6.0  # each cell's right padding, the last one's included (it shows nothing)
    room_w = CONTENT_W - indent - 1.0  # 1 pt of slack against rounding
    out: list[str] = []
    row: list[tuple[str, float, str, str]] = []  # (name, aspect w/h, title, text)
    esc = lambda s: html.escape(str(s)).replace("\n", "<br/>")

    def flush() -> None:
        if not row:
            return
        h = min(max_h, (room_w - gap * len(row)) / sum(r[1] for r in row))
        cells = ""
        for n, a, title, text in row:
            w = h * a
            cells += (
                f'<td style="width:{w:.1f}pt;padding:0 {gap:.0f}pt 0 0;vertical-align:top"><img src="{n}" style="width:{w:.1f}pt;margin:0"/>'
                + (f'<p class="cap" style="width:{w:.1f}pt;margin:1pt 0 0 0">{esc(title)}</p>' if title else "")
                + (f'<p class="ptext" style="width:{w:.1f}pt;margin:{1 if title else 2}pt 0 0 0">{esc(text)}</p>' if text else "")
                + "</td>")
        out.append(f'<table style="border-collapse:collapse;margin:4pt 0 2pt {indent:.0f}pt"><tr>{cells}</tr></table>')
        row.clear()

    for name, w, h, title, text in pics:
        a = w / h
        used = sum(r[1] for r in row)
        # The picture starts a new row when, with it, the shared height would drop below min_h.
        if row and (room_w - gap * (len(row) + 1)) / (used + a) < min_h:
            flush()
        row.append((name, a, str(title or "").strip(), str(text or "").strip()))
    flush()
    return "".join(out)


def build_pdf(payload: dict, root: Path, out: Path, number: bool = True) -> int:
    """payload: {title, subtitle, meta: [[label, value]], cover, notes: [{num, ctx, author, date,
    text, status (open|progress|done), frame, shots: [id], frameCaption, more: [{frame, caption}] (more
    frames / views the note was drawn on), replies: [{author, date, text, event, shots: [id]}]}]} — images
    are data URLs (cover/frame) or shot ids. Returns the page count."""
    import pymupdf
    from PIL import Image

    tmp = tempfile.mkdtemp(prefix="sight-pdf-")
    counter = [0]

    def put_image(data: bytes | None) -> tuple[str, int, int] | None:
        if not data:
            return None
        try:
            im = Image.open(io.BytesIO(data))
            im.load()
        except Exception:
            return None
        if im.mode not in ("RGB", "L"):
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(im, mask=im.convert("RGBA").split()[-1])
            im = bg
        im.thumbnail((2000, 2000))
        counter[0] += 1
        name = f"i{counter[0]}.jpg"
        im.save(os.path.join(tmp, name), "JPEG", quality=88)
        return name, im.width, im.height

    def shot_bytes(sid: str) -> bytes | None:
        p = shot_path(root, sid)
        return p.read_bytes() if p else None

    esc = lambda s: html.escape(str(s or "")).replace("\n", "<br/>")
    parts = [f"<h1>{esc(payload.get('title') or 'Review')}</h1>"]
    if payload.get("subtitle"):
        parts.append(f'<p class="sub">{esc(payload["subtitle"])}</p>')
    meta = payload.get("meta") or []
    if meta:
        parts.append('<p class="meta">' + " &#183; ".join(
            f"<b>{esc(k)}</b> {esc(v)}" for k, v in meta if v not in (None, "")) + "</p>")
    cover = put_image(decode_data_url(payload.get("cover") or ""))
    if cover:
        parts.append(_img_tag(*cover, max_h=380))
    for n in payload.get("notes") or []:
        done = n.get("status") == "done"
        head = [f'<span class="num">&#160;{esc(n.get("num"))}&#160;</span>']
        if n.get("ctx"):
            head.append(f'<span class="ctx">{esc(n["ctx"])}</span>')
        who = " &#183; ".join(esc(x) for x in (n.get("author"), n.get("date")) if x)
        if who:
            head.append(f'<span class="who">{who}</span>')
        if done:
            head.append('<span class="status">Resolved</span>')
        elif n.get("status") == "progress":
            head.append('<span class="prog">In progress</span>')
        parts.append(f'<div class="note{" done" if done else ""}"><p class="head">{" &#160; ".join(head)}</p>')
        if n.get("text"):
            parts.append(f'<p class="text">{esc(n["text"])}</p>')
        if n.get("picText"):  # the picture's own text when the note has no frame of its own (FORMAT.md captions)
            parts.append(f'<p class="ptext">{esc(n["picText"])}</p>')
        # The note's pictures in rows: its frame / view, the other frames / views it was drawn on,
        # then its screenshots.
        pics = []
        frame = put_image(decode_data_url(n.get("frame") or ""))
        if frame:
            pics.append((*frame, *_cap_parts(n.get("frameTitle"), n.get("frameText"), n.get("frameCaption"))))
        for m in n.get("more") or []:
            pic = put_image(decode_data_url((m or {}).get("frame") or "")) if isinstance(m, dict) else None
            if pic:
                pics.append((*pic, *_cap_parts(m.get("title"), m.get("text"), m.get("caption"))))
        shot_caps = n.get("shotCaptions") if isinstance(n.get("shotCaptions"), dict) else {}
        for sid in n.get("shots") or []:
            shot = put_image(shot_bytes(str(sid)))
            if shot:
                pics.append((*shot, "", str(shot_caps.get(str(sid)) or "")))
        parts.append(_pic_rows(pics, 240, 120))
        for r in n.get("replies") or []:
            if r.get("event"):  # resolve / in progress / reopen entry in the thread
                label = EVENT_LABEL.get(r["event"], "Reopened")
                by = f" by {esc(r.get('author'))}" if r.get("author") else ""
                parts.append(f'<p class="revent">{label}{by} &#183; {esc(r.get("date"))}</p>')
                continue
            who = " &#183; ".join(esc(x) for x in (r.get("author"), r.get("date")) if x)
            text = f"<br/>{esc(r.get('text'))}" if r.get("text") else ""
            parts.append(f'<p class="reply"><span class="who">{who}</span>{text}</p>')
            rshots = [s for s in (put_image(shot_bytes(str(sid))) for sid in r.get("shots") or []) if s]
            parts.append(_pic_rows([(*s, "", "") for s in rshots], 240, 100, indent=16))
        parts.append("</div>")
    story = pymupdf.Story(html="".join(parts), user_css=_PDF_CSS, archive=pymupdf.Archive(tmp))
    mediabox = pymupdf.Rect(0, 0, *PAGE)
    where = mediabox + (MARGIN, MARGIN, -MARGIN, -MARGIN - 10)
    buf = io.BytesIO()
    writer = pymupdf.DocumentWriter(buf)
    more = 1
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev)
        writer.end_page()
    writer.close()
    doc = pymupdf.open("pdf", buf.getvalue())
    total = doc.page_count
    if number:
        _number_pages(doc, str(payload.get("footer") or ""))
    doc.set_metadata({"title": str(payload.get("title") or "Review"), "creator": "Sight"})
    doc.save(str(out), garbage=3, deflate=True)
    doc.close()
    for f in os.listdir(tmp):
        try:
            os.remove(os.path.join(tmp, f))
        except OSError:
            pass
    try:
        os.rmdir(tmp)
    except OSError:
        pass
    return total


def _number_pages(doc, footer: str) -> None:
    total = doc.page_count
    for i, page in enumerate(doc):
        page.insert_text((PAGE[0] - MARGIN - 30, PAGE[1] - 22), f"{i + 1} / {total}", fontsize=7.5, color=(0.55, 0.55, 0.58))
        if footer and footer.isascii():
            page.insert_text((MARGIN, PAGE[1] - 22), footer, fontsize=7.5, color=(0.55, 0.55, 0.58))


def build_pdf_all(reports: list, root: Path, out: Path, title: str) -> int:
    """Several clips' reports (each a build_pdf payload) as one PDF: each clip starts on a new page, the pages
    are numbered through. Returns the page count."""
    import pymupdf

    tmp = Path(tempfile.mkdtemp(prefix="sight-pdfall-"))
    doc = pymupdf.open()
    footer = ""
    try:
        for i, rep in enumerate(reports):
            part = tmp / f"p{i}.pdf"
            build_pdf(rep, root, part, number=False)
            with pymupdf.open(str(part)) as d:
                doc.insert_pdf(d)
            footer = footer or str(rep.get("footer") or "")
        total = doc.page_count
        _number_pages(doc, footer)
        doc.set_metadata({"title": title, "creator": "Sight"})
        doc.save(str(out), garbage=3, deflate=True)
    finally:
        doc.close()
        shutil.rmtree(tmp, ignore_errors=True)
    return total


# ---- notes ZIP ---------------------------------------------------------------------------------

STATE_LABEL = {"open": "Open", "progress": "In progress", "done": "Resolved"}


def _zip_part(name: str, fallback: str) -> str:
    """One path part inside the ZIP: no separators or characters Windows refuses, no trailing dot / space;
    a long name is cut in its stem, so the extension stays."""
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "_", str(name or "")).strip(" .")
    stem, ext = os.path.splitext(name)
    if len(ext) > 6:
        stem, ext = name, ""
    stem = stem[:150].rstrip(" .")
    return (stem + ext) if stem else fallback


def _image_ext(data: bytes) -> str:
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[:3] in (b"GIF",):
        return ".gif"
    return ".jpg"


def build_zip(payload: dict, root: Path, out: Path, media_name: str) -> tuple[int, int]:
    """The notes as a ZIP (the desktop's Export → Notes as ZIP): a folder per note ("Note 01") with its
    pictures — the frames / views with every drawing burned in, then its attached pictures — each named
    by its file and frame as under it in the report (payload `frameFile`, `more[].file`, `shotFiles`,
    made by review-core picFileName), and "Note 01.txt": the note's text, then, under the name of each of
    its pictures that has one, that picture's text. An image's cover (every drawing) sits at the top.
    payload is the PDF report's (gatherReport) with those names. Returns (notes, pictures)."""
    import zipfile

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        return _zip_report(z, payload, root, media_name, "")


def build_zip_all(reports: list, root: Path, out: Path, names: list) -> tuple[int, int]:
    """Several clips' notes in one ZIP: a folder per clip ("01 clip_name"), inside it what build_zip makes for
    that clip. names: each report's media file name. Returns (notes, pictures) over all clips."""
    import zipfile

    width = max(2, len(str(len(reports))))
    notes = pictures = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for i, (rep, name) in enumerate(zip(reports, names)):
            folder = _zip_part(f"{str(i + 1).zfill(width)} {os.path.splitext(name)[0]}", f"Clip {i + 1}")
            n, p = _zip_report(z, rep, root, name, folder + "/")
            notes += n
            pictures += p
    return notes, pictures


def _zip_report(z, payload: dict, root: Path, media_name: str, prefix: str) -> tuple[int, int]:
    """build_zip's content for one report into the open ZipFile z, every path under prefix ("" or "folder/")."""
    import zipfile

    notes = [n for n in payload.get("notes") or [] if isinstance(n, dict)]
    width = max(2, len(str(len(notes))))
    pictures = 0
    used: set[str] = set()

    def put(folder: str, file: str, data: bytes) -> str:
        stem, ext = os.path.splitext(file)
        ext = _image_ext(data) if ext.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif", "") else ext
        name, k = f"{stem}{ext}", 2
        while (folder + "/" + name).lower() in used:
            name, k = f"{stem} ({k}){ext}", k + 1
        used.add((folder + "/" + name).lower())
        # JPEG / PNG are packed already: store them.
        z.writestr(zipfile.ZipInfo(prefix + (folder + "/" if folder else "") + name, time.localtime()[:6]), data,
                   compress_type=zipfile.ZIP_STORED)
        return name

    cover = decode_data_url(payload.get("cover") or "")
    if cover:
        put("", _zip_part(media_name, "cover") + ".jpg", cover)
        pictures += 1
    for i, n in enumerate(notes):
        num = str(n.get("num") or i + 1)
        folder = f"Note {num.zfill(width)}"
        lines = [f"Note {num} · {STATE_LABEL.get(str(n.get('status') or 'open'), 'Open')}"]
        by = " · ".join(str(x) for x in (n.get("ctx"), n.get("author"), n.get("date")) if x)
        if by:
            lines.append(by)
        lines += ["", str(n.get("text") or "").strip() or "(no text)"]
        texts: list[tuple[str, str]] = []
        frame = decode_data_url(n.get("frame") or "")
        if frame:
            name = put(folder, _zip_part(n.get("frameFile"), f"Note {num}"), frame)
            pictures += 1
            texts.append((name, str(n.get("frameText") or "")))
        for m in n.get("more") or []:
            data = decode_data_url((m or {}).get("frame") or "") if isinstance(m, dict) else None
            if data:
                name = put(folder, _zip_part(m.get("file"), f"Note {num}"), data)
                pictures += 1
                texts.append((name, str(m.get("text") or "")))
        caps = n.get("shotCaptions") if isinstance(n.get("shotCaptions"), dict) else {}
        files = n.get("shotFiles") if isinstance(n.get("shotFiles"), dict) else {}
        for k, sid in enumerate(n.get("shots") or []):
            p = shot_path(root, str(sid))
            if not p:
                continue
            name = put(folder, _zip_part(files.get(str(sid)), f"Note {num} picture {k + 1}"), p.read_bytes())
            pictures += 1
            texts.append((name, str(caps.get(str(sid)) or "")))
        if n.get("picText") and not frame:
            texts.insert(0, ("Picture", str(n["picText"])))
        for name, text in texts:
            if text.strip():
                lines += ["", f"== {name} ==", text.strip()]
        z.writestr(f"{prefix}{folder}/{folder}.txt", "\n".join(lines) + "\n")
    return len(notes), pictures


# ---- .srev package ----------------------------------------------------------------------------

_ROW_KEYS = ("id", "kind", "shape_kind", "x", "y", "w", "h", "rotation", "z_index", "color", "data",
             "locked", "created_at", "updated_at")


def embed_shots(rows: list[dict], root: Path) -> dict[str, str]:
    """{shot id: data URL} of every picture the rows use (a .srev package's / a .scnv board file's `shots`)."""
    shots: dict[str, str] = {}
    def row_shots(d: dict) -> list:
        out = list(d.get("shots") or [])
        if isinstance(d.get("shot"), str):  # a reference image's picture (kind "image", FORMAT.md)
            out.append(d["shot"])
        for x in d.get("replies") or []:  # pictures attached to replies
            if isinstance(x, dict) and not x.get("deleted"):
                out += list(x.get("shots") or [])
        return out

    for r in rows:
        for sid in row_shots(r.get("data") or {}):
            p = shot_path(root, str(sid))
            if p and sid not in shots:
                mime = "image/jpeg" if p.suffix == ".jpg" else "image/png"
                shots[sid] = f"data:{mime};base64," + base64.b64encode(p.read_bytes()).decode("ascii")
    return shots


def store_shots(root: Path, shots) -> dict[str, str]:
    """Saves a file's embedded pictures ({id: data URL}) -> {id in the file: id stored here} (put_shot)."""
    out: dict[str, str] = {}
    for sid, url in (shots.items() if isinstance(shots, dict) else ()):
        data = decode_data_url(url) if isinstance(url, str) else None
        if data:
            out[str(sid)] = put_shot(root, str(sid), data)
    return out


def build_package(asset: dict, rows: list[dict], root: Path, author: str, app_version: str,
                  deleted: list[dict] | None = None) -> dict:
    shots = embed_shots(rows, root)
    return {
        "format": PACKAGE_FORMAT,
        "version": PACKAGE_VERSION,
        "app": f"Sight {app_version}",
        "exported_at": int(time.time() * 1000),
        "author": author,
        "asset": {k: asset.get(k) for k in ("id", "name", "path", "ext", "kind", "size", "mtime", "width", "height", "duration")},
        "annotations": [{k: r.get(k) for k in _ROW_KEYS} for r in rows],
        # Rows deleted since: merging the package deletes them on the other side too (unless
        # they were edited there after the delete). Older Sight versions ignore this key.
        "deleted": list(deleted or []),
        "shots": shots,
    }


def _load_json(raw: bytes):
    try:
        return json.loads(raw.decode("utf-8-sig"))
    except Exception as e:
        raise ValueError("Not a Sight review file") from e


def _check_package(pkg) -> dict:
    if not isinstance(pkg, dict) or pkg.get("format") != PACKAGE_FORMAT:
        raise ValueError("Not a Sight review file")
    try:
        version = int(pkg.get("version") or 0)
    except (TypeError, ValueError):
        raise ValueError("Review file is incomplete") from None
    if version > PACKAGE_VERSION:
        raise ValueError("This review file was made by a newer Sight")
    if not isinstance(pkg.get("annotations"), list) or not isinstance(pkg.get("asset"), dict):
        raise ValueError("Review file is incomplete")
    return pkg


def parse_package(raw: bytes) -> dict:
    return _check_package(_load_json(raw))


# ---- .scnv board file: one canvas board, its items and notes (Library.board_file); ARCHITECTURE.md "Board file" --

BOARD_EXT = ".scnv"


def parse_board_file(raw: bytes, newest: int) -> dict:
    try:
        pkg = json.loads(raw.decode("utf-8-sig"))
    except Exception as e:
        raise ValueError("Not a Sight board file") from e
    if not isinstance(pkg, dict) or pkg.get("format") != "sight-board":
        raise ValueError("Not a Sight board file")
    try:
        version = int(pkg.get("version") or 0)
    except (TypeError, ValueError):
        raise ValueError("Board file is incomplete") from None
    if version > newest:
        raise ValueError("This board file was made by a newer Sight")
    if not isinstance(pkg.get("board"), dict) or not isinstance(pkg.get("items"), list):
        raise ValueError("Board file is incomplete")
    for k in ("groups", "annotations"):
        if not isinstance(pkg.get(k), (list, type(None))):
            raise ValueError("Board file is incomplete")
    return pkg


def board_file_path(raw: object) -> Path:
    """The file a board is saved to / loaded from, as the folder browser gave it: an absolute path in a folder that
    exists; `.scnv` is added when the name has no such ending. ValueError otherwise."""
    if not isinstance(raw, str) or not raw.strip() or "\x00" in raw or len(raw) > 4000:
        raise ValueError("A file path is required")
    p = Path(raw.strip())
    if not p.is_absolute():
        raise ValueError("The path must be absolute")
    if p.suffix.lower() != BOARD_EXT:
        p = p.with_name(p.name + BOARD_EXT)
    if not p.stem.strip(" .") or p.stem.strip(" ") != p.stem or p.name.startswith(".") or re.search(r'[<>:"/\\|?*\x00-\x1f]', p.name):
        raise ValueError("That file name cannot be used")
    if not p.parent.is_dir():
        raise ValueError("The folder does not exist")
    return p


def write_board_file(pkg: dict, out: Path) -> None:
    """Writes the .scnv next to its place first and swaps it in, so a failed write never leaves half a file."""
    tmp = out.with_name(f".{out.name}.{os.getpid()}.{secrets.token_hex(4)}.tmp")   # (two saves at once: two temps)
    try:
        tmp.write_text(json.dumps(pkg, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, out)
    finally:
        tmp.unlink(missing_ok=True)


# ---- .srev bundle: several packages (one per clip) in one file; docs/FORMAT.md "Bundle" ---------

BUNDLE_FORMAT = "sight-review-bundle"
BUNDLE_VERSION = 1


def build_bundle(packages: list[dict], author: str, app_version: str, title: str = "",
                 bid: str | None = None) -> dict:
    out = {
        "format": BUNDLE_FORMAT,
        "version": BUNDLE_VERSION,
        "id": bid or _new_id(),
        "app": f"Sight {app_version}",
        "exported_at": int(time.time() * 1000),
        "author": author,
        "packages": list(packages),
    }
    if title:
        out["title"] = title
    return out


def parse_review_file(raw: bytes) -> tuple[dict | None, list]:
    """A .srev file -> (bundle header or None, entries). A plain package gives (None, [pkg]) and
    raises ValueError like parse_package. A bundle gives its header (every key but `packages`) and
    one entry per inner package: the checked package, or the ValueError it failed with — a damaged
    clip is reported for that clip, not for the whole file."""
    obj = _load_json(raw)
    if not isinstance(obj, dict) or obj.get("format") != BUNDLE_FORMAT:
        return None, [_check_package(obj)]
    try:
        version = int(obj.get("version") or 0)
    except (TypeError, ValueError):
        raise ValueError("Review file is incomplete") from None
    if version > BUNDLE_VERSION:
        raise ValueError("This review file was made by a newer Sight")
    pkgs = obj.get("packages")
    if not isinstance(pkgs, list):
        raise ValueError("Review file is incomplete")
    if not pkgs:
        raise ValueError("This review file holds no clips")
    entries: list = []
    for p in pkgs:
        try:
            entries.append(_check_package(p))
        except ValueError as e:
            meta = p.get("asset") if isinstance(p, dict) else None
            e.clip_name = str(meta.get("name") or "") if isinstance(meta, dict) else ""  # for the report
            entries.append(e)
    return {k: v for k, v in obj.items() if k != "packages"}, entries


def find_review_asset(lib, pkg: dict) -> dict | None:
    """The library asset a package belongs to: the same id (same path on this machine), then
    wherever this review's rows already live (an earlier import), then name + size / kind."""
    meta = pkg["asset"]
    a = None
    if meta.get("id"):
        a = lib.get_asset(str(meta["id"]))
        a = a if a and a.get("status") == "ready" else None
    rows = [r for r in pkg["annotations"] if isinstance(r, dict)]
    return a or lib.asset_holding_annotations([str(r.get("id")) for r in rows]) or lib.match_review_asset(meta)


def import_package(lib, pkg: dict, asset: dict | None = None, restore: bool = False,
                   restore_before: int | None = None) -> dict:
    """Merges one checked package into the library (synchronous; the server runs it in a thread).
    -> {ok: True, asset_id, added, updated, deleted, author, deleted_here} | {ok: False, missing, asset}.
    `deleted_here` = rows of the package that stayed deleted because they were deleted here after
    their last edit; `restore=True` brings those back (Library.import_annotations).
    Raises ValueError("Review file is damaged (…)") when the rows do not merge (rolled back)."""
    meta = pkg["asset"]
    a = asset or find_review_asset(lib, pkg)
    if not a:
        return {"ok": False, "missing": meta.get("name") or "", "asset": meta}
    rows = [r for r in pkg["annotations"] if isinstance(r, dict)]
    shot_map = store_shots(lib.root, pkg.get("shots"))
    deleted = pkg.get("deleted") if isinstance(pkg.get("deleted"), list) else []
    kept: list[str] = []
    try:
        stats = lib.import_annotations(a["id"], rows, deleted, shot_map, restore, kept, restore_before)
    # (a value sqlite cannot bind, such as an object for shape_kind, is the file's fault too)
    except (TypeError, ValueError, AttributeError, sqlite3.InterfaceError, sqlite3.ProgrammingError) as e:
        raise ValueError(f"Review file is damaged ({e})") from e
    return {"ok": True, "asset_id": a["id"], **stats, "author": pkg.get("author") or "", "deleted_here": len(kept)}


def import_review_file(lib, raw: bytes, restore: bool = False, restore_before: int | None = None) -> dict:
    """POST /api/review/import: a plain package -> import_package's result (raises ValueError for an
    unreadable / damaged file). A bundle -> {ok: True, bundle: True, id, author, results: [one per
    package, in order]}, each result import_package's or {ok: False, error} (damaged) or
    {ok: False, duplicate: n} (matched the same local file as entry n, 0-based); every entry carries
    `name`. Packages are committed one by one: one failing never undoes or blocks the others.
    `restore` / `restore_before` are passed to import_package (bring back rows deleted here, up to that
    time). Every answer carries `at`: the server time (ms) before this merge — a later restore pass sends it
    back as `restore_before`, so rows deleted after the first pass are not revived."""
    at = int(time.time() * 1000)
    head, entries = parse_review_file(raw)
    if head is None:
        res = import_package(lib, entries[0], restore=restore, restore_before=restore_before)
        return {**res, "at": at} if res.get("ok") else res
    results: list[dict] = []
    seen: dict[str, int] = {}
    for i, e in enumerate(entries):
        if isinstance(e, ValueError):
            results.append({"ok": False, "error": str(e), "name": getattr(e, "clip_name", "")})
            continue
        name = str(e["asset"].get("name") or "")
        try:
            a = find_review_asset(lib, e)
            if a and a["id"] in seen:
                results.append({"ok": False, "duplicate": seen[a["id"]], "name": name})
                continue
            if a:  # (taken even if this one turns out damaged: a second copy of the clip is still not merged)
                seen[a["id"]] = i
            res = import_package(lib, e, a, restore, restore_before)
        except Exception as x:  # this clip only: a damaged row, a picture that would not save
            res = {"ok": False, "error": str(x) or x.__class__.__name__}
        results.append({**res, "name": name})
    return {"ok": True, "bundle": True, "id": str(head.get("id") or ""), "author": str(head.get("author") or ""),
            "results": results, "at": at}


# ---- HTML page for reviewers without Sight ------------------------------------------------------

CORE_JS = Path(__file__).resolve().parent / "static" / "review-core.js"
DRAW_JS = Path(__file__).resolve().parent / "static" / "review-draw.js"
KEYS_JS = Path(__file__).resolve().parent / "static" / "keys.js"
PLATE_JS = Path(__file__).resolve().parent / "static" / "caption-plate.js"
_inline_src: dict[str, str] = {}


def _inline_js(path: Path) -> str:
    """A shared script as inlined into the HTML page. It is put into a <script> verbatim, so it
    must not contain anything that ends the script block or opens a comment there."""
    key = str(path)
    if key not in _inline_src:
        src = path.read_text(encoding="utf-8")
        if re.search(r"</script|<!--", src, re.I):
            raise ValueError(f"{path.name} contains '</script' or '<!--' and cannot be inlined")
        _inline_src[key] = src
    return _inline_src[key]


def core_js() -> str:
    """review-core.js (drawing primitives + merge rules) as inlined into the HTML page."""
    return _inline_js(CORE_JS)


def draw_js() -> str:
    """review-draw.js (the full-screen drawing canvas) as inlined into the HTML page."""
    return _inline_js(DRAW_JS)


def plate_js() -> str:
    """caption-plate.js (the text plate over a full-screen picture) as a plain script for the page:
    the module and the keys.js it imports, their import / export keywords dropped, in one function
    scope that defines the global `SightCaptionPlate` ({createPlate, hotkey, runHotkeys})."""
    key = "plate"
    if key not in _inline_src:
        keys = _inline_js(KEYS_JS)
        plate = _inline_js(PLATE_JS)
        plate = re.sub(r"^import\s[^\n]*\n", "", plate, flags=re.M)
        body = re.sub(r"^export\s+", "", keys, flags=re.M) + "\n" + re.sub(r"^export\s+", "", plate, flags=re.M)
        if re.search(r"^\s*(import|export)\b", body, re.M):
            raise ValueError("caption-plate.js / keys.js: an import / export the page cannot inline")
        _inline_src[key] = 'var SightCaptionPlate = (function(){\n"use strict";\n' + body + "\nreturn { createPlate: createPlate, hotkey: hotkey, runHotkeys: runHotkeys };\n})();\n"
    return _inline_src[key]


def build_html(report: dict, pkg: dict) -> str:
    """One self-contained page: the report (cover, per-note frames, notes, replies, screenshots)
    plus the .srev package it came from. After giving their name the reviewer can reply (with
    pictures), mark notes in progress / resolved / reopened and add notes in the browser (kept in
    localStorage), then download an updated .srev that merges back in Sight
    (see Library.import_annotations). Everything is inline — no network access needed."""
    return _page({"clips": [{"report": report, "package": pkg}]}, str(report.get("title") or "Review"))


def build_html_all(clips: list[tuple[dict, dict]], app_version: str, title: str = "") -> str:
    """Several clips' reviews on one page (a sequence; docs/PLAN-multiclip.md stage 2): a clip strip
    on top, each clip as build_html shows one. Its reply is a bundle (FORMAT.md "Bundle") with this
    page's bundle id; a single clip makes a plain one-clip page (its reply must stay a package)."""
    if len(clips) == 1:
        return build_html(*clips[0])
    bundle = build_bundle([], "", app_version, title)
    head = {"id": bundle["id"], "exported_at": bundle["exported_at"], "app": bundle["app"], "title": title}
    return _page({"clips": [{"report": r, "package": p} for r, p in clips], "bundle": head}, title or "Review")


def _page(data: dict, title: str) -> str:
    # "<" only occurs inside JSON strings, so \u003c is the same data and nothing in it can close
    # the <script> block or open a comment there.
    data_s = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    # One pass, so a note text or title that happens to contain a placeholder stays as it is.
    parts = {"TITLE": html.escape(title), "DATA": data_s, "CORE": core_js(), "DRAW": draw_js(), "PLATE": plate_js()}
    return re.sub(r"%%(TITLE|DATA|CORE|DRAW|PLATE)%%", lambda m: parts[m.group(1)], _HTML_TEMPLATE)


_HTML_TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%%TITLE%%</title>
<style>
:root { --bg: #f5f5f7; --card: #fff; --fg: #1d1d1f; --muted: #6e6e73; --line: #d9d9de; --accent: #0a84ff; --red: #d0342c; --green: #2f9d5b; --amber: #d98200; --chip: #ececf0; }
@media (prefers-color-scheme: dark) { :root { --bg: #141416; --card: #1f1f23; --fg: #f2f2f0; --muted: #9a9aa2; --line: #34343a; --accent: #4c9aff; --amber: #f0a020; --chip: #2a2a30; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
[hidden] { display: none !important; }
.top { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }
.top .in { max-width: 980px; margin: 0 auto; padding: 0 16px; }
.hd { display: flex; align-items: center; gap: 8px; width: 100%; border: 0; background: none; color: var(--fg); font: inherit; padding: 10px 0 4px; cursor: pointer; text-align: left; }
.hd h1 { flex: 1; min-width: 0; font-size: 17px; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hd .chev { flex: none; width: 28px; height: 28px; border-radius: 14px; display: grid; place-items: center; background: var(--chip); transition: transform .15s; }
.hd[aria-expanded="true"] .chev { transform: rotate(180deg); }
.details { padding: 4px 0 6px; max-height: 50vh; overflow: auto; }
.hist { margin-top: 10px; font-size: 12px; color: var(--muted); line-height: 1.6; }
.hist-h { font-weight: 600; color: var(--fg); }
.people { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); min-height: 24px; }
.people .from { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.people b { color: var(--fg); font-weight: 600; }
.me { flex: none; max-width: 55%; display: inline-flex; align-items: center; gap: 4px; border: 0; background: var(--chip); color: var(--muted); border-radius: 999px; padding: 2px 10px; font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.me b { overflow: hidden; text-overflow: ellipsis; }
.frow { display: flex; align-items: center; gap: 8px; padding: 12px 0 8px; }
.seg { flex: 1; min-width: 0; display: flex; background: var(--chip); border-radius: 9px; padding: 2px; }
.seg button { position: relative; flex: 1 1 auto; border: 0; background: none; color: var(--muted); padding: 5px 4px; border-radius: 7px; font: inherit; font-size: 13px; cursor: pointer; white-space: nowrap; }
.seg button.on { background: var(--card); color: var(--fg); box-shadow: 0 1px 2px rgb(0 0 0 / .15); }
.seg .cnt { position: absolute; top: -9px; right: 2px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--muted); color: #fff; font-size: 10.5px; font-weight: 700; line-height: 18px; font-style: normal; text-align: center; box-shadow: 0 0 0 2px var(--bg); }
.seg .cnt.open { background: var(--red); }
.seg .cnt.progress { background: var(--amber); }
.seg .cnt.done { background: var(--green); }
.seg .cnt.zero { opacity: .45; }
.ib { flex: none; width: 34px; height: 34px; border-radius: 9px; border: 0; background: var(--chip); color: var(--fg); display: grid; place-items: center; cursor: pointer; }
.ib.on { background: var(--accent); color: #fff; }
.q { width: 100%; margin: 0 0 8px; }
/* The clip strip (a page with several clips): scrolls sideways, prev / next on its ends. */
.clips { display: flex; align-items: center; gap: 6px; padding: 8px 0 2px; }
.clips .ib[disabled] { opacity: .35; cursor: default; }
.strip { flex: 1; min-width: 0; display: flex; gap: 6px; overflow-x: auto; scrollbar-width: thin; padding: 2px 0; }
.clipb { flex: none; max-width: 220px; display: flex; flex-direction: column; align-items: flex-start; border: 1px solid var(--line); background: var(--card); color: var(--fg); border-radius: 9px; padding: 4px 10px; font: inherit; cursor: pointer; text-align: left; position: relative; }
.clipb .cn { max-width: 100%; font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.clipb .cc { font-size: 11px; color: var(--muted); white-space: nowrap; }
.clipb.on { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.clipb.ch::after { content: ""; position: absolute; top: 4px; right: 4px; width: 7px; height: 7px; border-radius: 4px; background: var(--accent); }
main { max-width: 980px; margin: 0 auto; padding: 14px 16px 90px; }
.sub { color: var(--muted); font-size: 12px; word-break: break-all; margin: 0 0 8px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
.meta span { background: var(--chip); border-radius: 999px; padding: 2px 10px; font-size: 12px; }
.meta b { font-weight: 600; color: var(--muted); margin-right: 4px; }
.cover { width: 100%; border-radius: 10px; display: block; cursor: zoom-in; background: #000; margin-bottom: 4px; }
input, textarea { font: inherit; color: var(--fg); background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 6px 10px; outline: none; }
input:focus, textarea:focus { border-color: var(--accent); }
.note { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; margin: 10px 0; }
.note.done { opacity: .7; }
.note.done .text { text-decoration: line-through; text-decoration-color: var(--muted); }
.nh { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--muted); }
.num { min-width: 22px; height: 22px; border-radius: 11px; background: var(--red); color: #fff; display: inline-grid; place-items: center; font-weight: 700; font-size: 11px; padding: 0 6px; }
.progress .num { background: var(--amber); }
.done .num { background: var(--green); }
.ctx { color: var(--accent); font-weight: 600; font-variant-numeric: tabular-nums; }
.state { margin-left: auto; border-radius: 999px; padding: 1px 9px; background: var(--chip); font-weight: 600; }
.state.progress { color: var(--amber); }
.state.done { color: var(--green); }
.text { white-space: pre-wrap; word-break: break-word; margin: 6px 0; font-size: 15px; }
.frame { width: 100%; border-radius: 8px; display: block; margin: 8px 0 2px; cursor: zoom-in; }
.cap { font-size: 11px; color: var(--muted); }
/* Under a picture: which picture it is (and a download that names it so), its own text below in the note's style. */
.pcap { display: flex; align-items: center; gap: 6px; margin: 3px 0 0; }
.pcap .cap { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.dl { flex: none; width: 26px; height: 26px; border: 0; border-radius: 13px; background: none; color: var(--muted); display: grid; place-items: center; cursor: pointer; padding: 0; }
.dl:hover { background: var(--chip); color: var(--fg); }
.ptext { margin: 2px 0 8px; }
/* Every picture in a card is shown big (full width): no extra click to read it. */
.shots { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
.shots img { width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--line); cursor: zoom-in; display: block; }
.replies { margin: 10px 0 0; padding-left: 12px; border-left: 2px solid var(--line); }
.rep { margin: 6px 0; position: relative; }
.rep .rh { font-size: 11px; color: var(--muted); }
.rep .rt { white-space: pre-wrap; word-break: break-word; }
.rep.mine .rh::after, .rep.ev.mine .el::after { content: " · not sent yet"; color: var(--accent); }
.rep.ev { font-size: 12px; color: var(--muted); }
.rep.ev.progress { color: var(--amber); }
.rep.ev.done { color: var(--green); }
.rep .x { position: absolute; right: -4px; top: -2px; width: 24px; height: 24px; border: 0; background: none; color: var(--muted); font-size: 16px; line-height: 1; cursor: pointer; border-radius: 12px; }
.rep.mine { padding-right: 22px; }
.acts { display: flex; gap: 6px; margin-top: 10px; }
.btn { border: 1px solid var(--line); background: var(--card); color: var(--fg); border-radius: 8px; padding: 5px 12px; font: inherit; font-size: 13px; cursor: pointer; }
.btn:hover { border-color: var(--accent); }
.btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.btn[disabled] { opacity: .45; cursor: default; }
/* Message field: full width, attach on the left and send (paper plane) in the bottom-right corner. */
.cmp { margin-top: 10px; }
.opts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; font-size: 12px; color: var(--muted); }
.opt { border: 1px solid var(--line); background: var(--card); color: var(--fg); border-radius: 999px; padding: 3px 11px; font: inherit; font-size: 12px; cursor: pointer; }
.opt.on.progress { background: var(--amber); border-color: var(--amber); color: #fff; }
.opt.on.done { background: var(--green); border-color: var(--green); color: #fff; }
.opt.on.open { background: var(--accent); border-color: var(--accent); color: #fff; }
.field { position: relative; background: var(--card); border: 1px solid var(--line); border-radius: 18px; }
.field:focus-within { border-color: var(--accent); }
.field textarea { display: block; width: 100%; border: 0; background: none; resize: none; min-height: 40px; max-height: 40vh; padding: 9px 46px 9px 42px; border-radius: 18px; }
.field .atts { display: flex; gap: 6px; flex-wrap: wrap; padding: 8px 10px 0; }
.field .atts span { position: relative; }
.field .atts img { height: 56px; border-radius: 8px; display: block; border: 1px solid var(--line); }
.field .atts button { position: absolute; right: -6px; top: -6px; width: 20px; height: 20px; border-radius: 10px; border: 0; background: #000; color: #fff; font-size: 13px; line-height: 20px; padding: 0; cursor: pointer; }
.clip, .send { position: absolute; bottom: 4px; width: 32px; height: 32px; border-radius: 16px; border: 0; display: grid; place-items: center; cursor: pointer; padding: 0; }
.clip { left: 5px; background: none; color: var(--muted); }
.send { right: 4px; background: var(--accent); color: #fff; }
.send[disabled] { background: var(--chip); color: var(--muted); cursor: default; }
.compose { background: var(--card); border: 1px dashed var(--line); border-radius: 12px; padding: 10px 12px 12px; margin: 16px 0; }
.compose .cmp { margin: 0; }
.compose h3 { display: flex; align-items: center; font-size: 13px; margin: 0 0 6px; color: var(--muted); font-weight: 600; }
.compose h3 span { flex: 1; }
.compose h3 button { width: 26px; height: 26px; border: 0; border-radius: 13px; background: none; color: var(--muted); font-size: 18px; line-height: 1; cursor: pointer; padding: 0; }
.add { flex: none; width: 36px; height: 36px; border-radius: 18px; border: 0; background: var(--accent); color: #fff; display: grid; place-items: center; cursor: pointer; padding: 0; }
.add.on { background: var(--chip); color: var(--accent); }
.foot { position: fixed; left: 0; right: 0; bottom: 0; z-index: 5; background: color-mix(in srgb, var(--card) 92%, transparent); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-top: 1px solid var(--line); }
.foot div { max-width: 980px; margin: 0 auto; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 8px; }
.foot span { flex: 1; min-width: 0; color: var(--muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.foot .btn { white-space: nowrap; }
.zoom { position: fixed; inset: 0; background: #000; z-index: 10; overflow: hidden; touch-action: none; overscroll-behavior: contain; user-select: none; -webkit-user-select: none; }
.zoom .zb { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
.zoom .zb > img { display: block; width: 100%; height: 100%; -webkit-user-drag: none; pointer-events: none; }
/* The text plate (caption-plate.js): at the foot it keeps to the left, clear of the pencil. */
.zoom .zfoot { position: absolute; inset: 0; z-index: 1; pointer-events: none; --scp-b: calc(14px + env(safe-area-inset-bottom)); --scp-t: calc(74px + env(safe-area-inset-top)); --scp-bx: 12px; --scp-bw: min(80%, calc(100% - 82px)); --scp-bmax: calc(100% - 82px); --scp-rb: max(10%, calc(80px + env(safe-area-inset-bottom))); --scp-rt: calc(70px + env(safe-area-inset-top)); --scp-lt: max(10%, calc(70px + env(safe-area-inset-top))); }
.zfab { position: absolute; z-index: 2; width: 46px; height: 46px; border-radius: 23px; border: 1px solid rgb(255 255 255 / .18); background: rgb(28 28 32 / .6); color: #fff; display: grid; place-items: center; cursor: pointer; padding: 0; backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 4px 16px rgb(0 0 0 / .18); }
.zfab:hover { background: rgb(48 48 54 / .75); }
.zback { left: 12px; top: calc(12px + env(safe-area-inset-top)); }
.zdl { right: 12px; top: calc(12px + env(safe-area-inset-top)); }
.zpen { right: 12px; bottom: calc(14px + env(safe-area-inset-bottom)); width: 54px; height: 54px; border-radius: 27px; }
body.zoomed { overflow: hidden; }
.gate { position: fixed; inset: 0; z-index: 20; background: rgb(0 0 0 / .55); display: grid; place-items: center; padding: 16px; }
.sheet { width: 100%; max-width: 360px; background: var(--card); border-radius: 16px; padding: 18px; box-shadow: 0 20px 60px rgb(0 0 0 / .35); }
.sheet h2 { font-size: 17px; margin: 0 0 4px; }
.sheet p { color: var(--muted); font-size: 13px; margin: 0 0 12px; }
.sheet input { width: 100%; font-size: 16px; padding: 9px 12px; margin-bottom: 12px; }
.sheet .acts { justify-content: flex-end; margin: 0; }
.empty { color: var(--muted); padding: 20px 0; }
.gen { font-size: 11px; color: var(--muted); text-align: center; margin-top: 30px; }
/* Pictures with drawings: the vector overlay (review-core) sits on the clean picture. */
.fw { position: relative; display: block; width: 100%; margin: 8px 0 2px; cursor: zoom-in; }
.fw > img { display: block; width: 100%; }
.fw .frame { margin: 0; }
.fw.more { width: 60%; margin-top: 6px; }
.fw.more img { display: block; width: 100%; }
.fw.cover-w { width: 100%; margin: 0 0 4px; }
.fw.sm { margin: 6px 0 0; }
.fw.sm > img { border-radius: 8px; border: 1px solid var(--line); }
.fw.sm > .ov { inset: 1px; width: auto; height: auto; border-radius: 7px; }
.fw.ext, .zoom .zb.ext { background: rgb(128 128 128 / .16); }
.fw.ext > img { box-sizing: border-box; }
.ov { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden; }
.field .atts .fw { margin: 0; width: fit-content; }
.field .atts .fw > img { height: 56px; width: auto; border-radius: 8px; border: 1px solid var(--line); }
.field .atts .fw::after { content: ""; position: absolute; left: 4px; bottom: 4px; width: 14px; height: 14px; background: #fff; filter: drop-shadow(0 0 2px #000); -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z'/%3E%3C/svg%3E") center / contain no-repeat; }
.field textarea.d { padding-left: 74px; }
.pen { position: absolute; bottom: 4px; left: 37px; width: 32px; height: 32px; border-radius: 16px; border: 0; display: grid; place-items: center; cursor: pointer; padding: 0; background: none; color: var(--muted); }
.pen.on { color: var(--accent); }
.vwrap { position: relative; flex: none; }
.vmenu { position: absolute; right: 0; top: 40px; z-index: 6; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 6px 10px; box-shadow: 0 8px 30px rgb(0 0 0 / .2); white-space: nowrap; font-size: 13px; }
.vmenu label { display: flex; align-items: center; gap: 8px; padding: 5px 0; cursor: pointer; }
/* The full-screen drawing canvas (.draw) styles itself: review-draw.js. */
.pick { position: fixed; inset: 0; z-index: 25; background: rgb(0 0 0 / .55); display: grid; place-items: center; padding: 16px; }
.pick .sheet { max-width: 560px; max-height: 85vh; overflow: auto; }
.pick .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin-bottom: 12px; }
.pick .grid button { border: 1px solid var(--line); background: var(--bg); border-radius: 10px; padding: 4px; cursor: pointer; color: var(--fg); font: inherit; font-size: 12px; text-align: left; }
.pick .grid img { width: 100%; border-radius: 7px; display: block; margin-bottom: 3px; }
</style>
</head>
<body>
<header class="top"><div class="in">
<div class="clips" id="clips" hidden><button class="ib" id="cprev" type="button" title="Previous clip (←)" aria-label="Previous clip"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button><div class="strip" id="strip"></div><button class="ib" id="cnext" type="button" title="Next clip (→)" aria-label="Next clip"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button></div>
<button class="hd" id="hd" type="button" aria-expanded="false" aria-controls="details" title="File and review details"><h1 id="ttl"></h1><span class="chev" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></button>
<div class="details" id="details" hidden></div>
<div class="people"><span class="from" id="from"></span><button class="me" id="me" type="button" title="Change your name">You: <b id="myname"></b> <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z"/></svg></button></div>
<div class="frow"><div class="seg" id="seg"></div><div class="vwrap" id="vwrap" hidden><button class="ib" id="vbtn" type="button" title="Show / hide drawings" aria-label="Show or hide drawings"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14 20h6"/></svg></button><div class="vmenu" id="vmenu" hidden><label><input type="checkbox" id="vmine"> My drawings</label><label><input type="checkbox" id="voth"> Others' drawings</label></div></div><button class="ib" id="sbtn" type="button" title="Search notes" aria-label="Search notes"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg></button></div>
<input class="q" id="q" type="search" placeholder="Search notes" hidden>
</div></header>
<main id="app"></main>
<div class="foot"><div><button class="add" id="add" type="button" title="New note" aria-label="New note"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button><span id="status"></span><button class="btn" id="reset" type="button">Discard</button><button class="btn" id="dlpage" type="button" title="This page with your changes: opens in any browser and can be answered and downloaded again">Download page</button><button class="btn primary" id="dl" type="button">Download reply</button></div></div>
<div class="gate" id="gate" hidden><form class="sheet" id="gform"><h2>Who is reviewing?</h2><p>Your name goes on every reply, picture and status change you make on this page.</p><input id="gname" autocomplete="name" placeholder="Your name" maxlength="80" required><div class="acts"><button class="btn" id="gcancel" type="button">Cancel</button><button class="btn primary" type="submit">Continue</button></div></form></div>
<script id="data" type="application/json">%%DATA%%</script>
<script>
%%CORE%%
</script>
<script>
%%DRAW%%
</script>
<script>
%%PLATE%%
</script>
<script>
(function(){
  "use strict";
  var RC = window.SightReviewCore;  // review-core.js, inlined above: merge rules + drawing primitives
  // The page as it was served, before any script ran, and its data block as text: "Download page"
  // writes the page back with the reviewer's edits in place of the data block (downloadPage).
  var ORIG = "<!doctype html>\n" + document.documentElement.outerHTML;
  var DATA_TEXT = document.getElementById("data").textContent;
  var D = JSON.parse(DATA_TEXT);
  if (!D.clips) D = { clips: [{ report: D.report, package: D.package, edits: D.edits }], copy: D.copy };  // (the data shape before 0.76)
  // Several clips (a sequence's page, PLAN-multiclip stage 2): a clip strip on top, one clip shown at a
  // time. Everything below works on the shown clip through these variables, which useClip() swaps;
  // each clip's own state (its edits E, open fields, drafts) is kept in its CL entry meanwhile.
  var MULTI = D.clips.length > 1, BUNDLE = D.bundle || {};
  var R, PKG, KEY, rows, E, M, VEC, noteById, numById, exported, MEDIA_NAME, VIEW_KEY;
  var cur = -1, C = null;
  // Reference images (kind "image") show their picture from the shown clip's package shots.
  RC.setImageSource(function(sid){ return ((PKG && PKG.shots) || {})[sid] || ""; });
  function emptyEdits(){ return { replies: {}, notes: [], att: {}, rows: [] }; }
  // A downloaded page (D.copy) keeps its own local state, apart from the page it was made from. A one-clip
  // page keeps the key it always had; a multi-clip page keys each clip by the page's bundle id.
  function slotKey(pkg){
    var aid = pkg.asset && pkg.asset.id;
    return "sight-review:" + (MULTI ? BUNDLE.id + ":" + aid : aid + ":" + pkg.exported_at) + (D.copy ? ":" + D.copy : "");
  }
  // Local edits, kept in localStorage until downloaded: {replies: {noteId: [entry]}, notes: [note],
  // att: {shotId: dataURL}, rows: [drawing row]}. An entry is a reply ({id, text, author, created,
  // shots?}) or a state change ({id, event: "progress"|"done"|"open", author, created}) — the shapes
  // Sight writes, so the thread keeps who did what and when. A note's state here is its last local
  // change, else the exported one. A new note is {id, text, author, created, shots, frame?, ctx?}
  // (frame: the picture its drawing was made on, ctx: that picture's place in the media). `rows`
  // are the drawings made on this page, as FORMAT.md rows (data.note, data.reply on a reply, ctx).
  // A page made by "Download page" starts with the edits it was made with (D.edits); its own local
  // state, once there is one, is newer and wins.
  var CL = D.clips.map(function(c, i){
    var key = slotKey(c.package), e = emptyEdits(), rs = {};
    if (c.edits && c.edits.replies) e = c.edits;
    try { var saved = JSON.parse(localStorage.getItem(key)); if (saved && saved.replies) e = saved; } catch (x) {}
    e.att = e.att || {}; e.rows = e.rows || []; e.notes = e.notes || [];
    c.package.annotations.forEach(function(r){ rs[r.id] = r; });
    return { i: i, report: c.report, pkg: c.package, key: key, rows: rs, E: e, drafts: {}, openReply: {}, newOpen: false,
      name: (c.package.asset && c.package.asset.name) || c.report.title || "Clip " + (i + 1) };
  });
  var filter = "all", query = "", searchOn = false;
  var drafts = {}, openReply = {};  // unsent text / pictures / state / drawing per field (survive re-render)
  var newOpen = false, opening = null;  // the new-note form (one at a time); a field opened by this click
  var who = "";
  try { who = localStorage.getItem("sight-review:name") || ""; } catch (e) {}
  var STATES = { open: "Open", progress: "In progress", done: "Resolved" };
  var EV = { done: ["✓", "Resolved"], progress: ["▸", "In progress"], open: ["↺", "Reopened"] };
  var warned = false;
  function writeSlot(c){
    try { localStorage.setItem(c.key, JSON.stringify(c.E)); }
    catch (e) { if (!warned){ warned = true; alert("This browser cannot keep that many pictures on the page" + (MULTI ? " (clip " + (c.i + 1) + ": " + c.name + ")" : "") + ". Download the reply now so nothing is lost."); } }
  }
  function save(){
    C.E = E; writeSlot(C);
    paintFoot(); paintSeg(); paintStrip();
  }
  var uid = RC.uid;
  var SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, cls, text){ var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function svg(path, w){ var s = document.createElementNS(SVGNS, "svg"); s.setAttribute("width", w || 18); s.setAttribute("height", w || 18); s.setAttribute("viewBox", "0 0 24 24"); s.innerHTML = path; return s; }
  function fmt(ms){ try { return new Date(ms).toLocaleString(); } catch (e) { return ""; } }
  function clone(v){ return JSON.parse(JSON.stringify(v)); }
  // Changes = new notes + reply entries (drawings always come with one of those).
  function changesOf(e){
    var n = e.notes.length;
    Object.keys(e.replies).forEach(function(k){ n += e.replies[k].length; });
    return n;
  }
  function editsOf(c){ return c === C ? E : c.E; }
  function changes(){ return CL.reduce(function(n, c){ return n + changesOf(editsOf(c)); }, 0); }
  function origStatus(id){ return (rows[id] && rows[id].data.status) || "open"; }
  function statusOf(id){
    var L = E.replies[id] || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].event) return L[i].event;
    return origStatus(id);
  }

  // ---- drawings ------------------------------------------------------------------------------
  // The pictures come clean (Sight's gatherReport(forPage)); the drawings are the package rows,
  // drawn here with review-core as an SVG overlay in doc units (FORMAT.md): pictures and video
  // frames are the whole media scaled, so doc = picture px × media width / picture width; a 3D view
  // is the viewer's screen, 1000 units high, centred.
  function numOf(it){ return numById[it.data && it.data.note] || ""; }
  var show = { mine: true, others: true };
  try { var sv0 = JSON.parse(localStorage.getItem("sight-review:show")); if (sv0) show = { mine: sv0.mine !== false, others: sv0.others !== false }; } catch (e) {}
  function replyOf(r){
    var nd = rows[r.data.note] && rows[r.data.note].data;
    return nd && r.data.reply ? (nd.replies || []).find(function(x){ return x && x.id === r.data.reply; }) || null : null;
  }
  // Shows clip i: points the page-wide variables at it (the shown clip's state is put back first).
  function useClip(i){
    if (C){ C.E = E; C.drafts = drafts; C.openReply = openReply; C.newOpen = !!newOpen; }
    cur = i; C = CL[i];
    R = C.report; PKG = C.pkg; KEY = C.key; rows = C.rows; E = C.E;
    drafts = C.drafts; openReply = {};
    Object.keys(C.openReply).forEach(function(k){ openReply[k] = true; });  // (no "focus" left over)
    newOpen = C.newOpen; opening = null;
    M = R.media || {};
    VEC = M.kind === "model3d" || ((M.kind === "image" || M.kind === "video") && M.w > 0 && M.h > 0);
    noteById = {}; numById = {};
    (R.notes || []).forEach(function(n){ noteById[n.id] = n; numById[n.id] = n.num; });
    // Exported drawings; those of a deleted reply are gone with it (as in Sight).
    exported = PKG.annotations.filter(function(r){
      if (r.kind === "note" || r.kind === "status" || !r.data || !RC.validItem(r)) return false;
      var rp = replyOf(r);
      return !(rp && rp.deleted);
    });
    MEDIA_NAME = (PKG.asset && PKG.asset.name) || "picture";
    // The canvas opens turned / mirrored as it was last left for this media (remembered here).
    VIEW_KEY = "sight-review:view:" + (PKG.asset && PKG.asset.id);
    GAL = []; curG = null; coverG = null;
  }
  function sameName(a, b){ return !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }
  // "Mine": drawn on this page, or made with a reply / note written under this reviewer's name.
  function mineExported(r){
    var rp = replyOf(r), nd = rows[r.data.note] && rows[r.data.note].data;
    return sameName(rp ? rp.author : nd ? nd.author : "", who);
  }
  // A picture drawings are shown and made on: {key, src, size: [w, h] px, at (review-core
  // ctxVisible frame), ctx (the frame's place in the media), note / reply (only that note's /
  // reply's drawings), local (a new note's picture)}. Keys: "cover" = the picture (images / PSD),
  // with every drawing; a note id = that note's frame — the cover with the note's drawings
  // (pictures), or the video frame / 3D view with everything visible there.
  function frameOf(key){
    if (!VEC) return null;
    // "<note id>|<i>": the i-th more frame / view that note was drawn on (report n.more).
    var bar = typeof key === "string" ? key.indexOf("|") : -1;
    if (bar > 0){
      var mn = noteById[key.slice(0, bar)], m = mn && mn.more && mn.more[Number(key.slice(bar + 1))], mc = m && m.ctx;
      // A picture's other drawing sheet (ctx {pg}, Sight 0.179+): the cover with that sheet's drawings of the note.
      if (M.kind === "image" && m && mc && mc.pg) return R.cover ? { key: key, src: R.cover, size: R.coverSize, at: { pg: mc.pg }, ctx: { pg: mc.pg }, note: key.slice(0, bar), title: m.title || "" } : null;
      if (!m || !m.frame || !mc) return null;
      if (M.kind === "video" && mc.t != null) return { key: key, src: m.frame, size: m.size, at: { t: mc.t, fps: M.fps || 25 }, ctx: mc, title: m.title || "" };
      if (M.kind === "model3d" && mc.vk) return { key: key, src: m.frame, size: m.size, at: { vk: mc.vk }, ctx: mc, title: m.title || "" };
      return null;
    }
    // (the cover shows the picture's main sheet: drawings with no ctx.pg)
    if (key === "cover") return M.kind === "image" && R.cover ? { key: key, src: R.cover, size: R.coverSize, at: { pg: null }, ctx: null } : null;
    // A note's picture: its first frame / view (report frameCtx, 0.47+: one it has drawings or a text
    // on), else (an older report) the one it was written on.
    var n = noteById[key], c = (n && n.frameCtx) || (rows[key] && rows[key].data && rows[key].data.ctx) || null;
    if (!n) return null;
    if (M.kind === "image"){
      var pg = (c && c.pg) || null;   // (its first drawing sheet; null = the main one)
      return R.cover ? { key: key, src: R.cover, size: R.coverSize, at: { pg: pg }, ctx: pg ? { pg: pg } : null, note: key, title: pg ? n.frameTitle || "" : "" } : null;
    }
    if (!n.frame || !c) return null;
    if (M.kind === "video" && c.t != null) return { key: key, src: n.frame, size: n.size, at: { t: c.t, fps: M.fps || 25 }, ctx: c, title: n.frameTitle || "" };
    if (M.kind === "model3d" && c.vk) return { key: key, src: n.frame, size: n.size, at: { vk: c.vk }, ctx: c, title: n.frameTitle || "" };
    return null;
  }
  function vbOf(f){
    if (f.vb) return f.vb;
    if (M.kind === "model3d"){ var a = f.size && f.size[1] ? f.size[0] / f.size[1] : 16 / 9; return [-500 * a, -500, 1000 * a, 1000]; }
    return [0, 0, M.w, M.h];
  }
  // Everything that belongs on a picture, and what of it is shown (the Mine / Others switches;
  // a reply's own drawing is always shown on its thumbnail).
  function drawingsOf(f){
    return exported.concat(E.rows).filter(function(r){
      return f.reply ? r.data.reply === f.reply && (!f.at || RC.ctxVisible(r.data.ctx, f.at)) : f.note ? r.data.note === f.note && (!f.at || RC.ctxVisible(r.data.ctx, f.at)) : RC.ctxVisible(r.data.ctx, f.at);
    });
  }
  function shownOn(f){
    var loc = {};
    E.rows.forEach(function(r){ loc[r.id] = 1; });
    return drawingsOf(f).filter(function(r){ return f.reply || ((loc[r.id] || mineExported(r)) ? show.mine : show.others); });
  }
  // The area a picture shows (vb units): the frame, grown to every drawing that reaches past its edge plus 3% of the
  // frame's longer side on that side, capped at three frames each way — Sight's own export rule (annotate.js
  // exportExtent). Not for 3D views (their drawings live in the view, not on a frame). null: nothing reaches out.
  function extOf(f, list){
    var vb = vbOf(f);
    if (M.kind === "model3d" || !list || !list.length) return null;
    var x0 = vb[0], y0 = vb[1], x1 = vb[0] + vb[2], y1 = vb[1] + vb[3], grown = false;
    list.forEach(function(r){
      var b; try { b = RC.boundsOf(r); } catch (e) { return; }
      if (!b || !b.every(isFinite) || (b[2] - b[0] <= 0 && b[3] - b[1] <= 0)) return;
      x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
    });
    var pad = 0.03 * Math.max(vb[2], vb[3]), L = vb[0], T = vb[1], R = vb[0] + vb[2], B = vb[1] + vb[3];
    if (x0 < L){ x0 = Math.max(L - 3 * vb[2], x0 - pad); grown = true; }
    if (y0 < T){ y0 = Math.max(T - 3 * vb[3], y0 - pad); grown = true; }
    if (x1 > R){ x1 = Math.min(R + 3 * vb[2], x1 + pad); grown = true; }
    if (y1 > B){ y1 = Math.min(B + 3 * vb[3], y1 + pad); grown = true; }
    return grown ? [x0, y0, x1 - x0, y1 - y0] : null;
  }
  // A grown area: the box takes its aspect and the picture sits inside it where the frame is (percentages).
  function placeExt(box, img, f, ext){
    if (!ext) return;
    var vb = vbOf(f);
    box.classList.add("ext");
    box.style.aspectRatio = ext[2] + " / " + ext[3];
    var st = img.style;
    st.position = "absolute"; st.margin = "0";
    st.left = (vb[0] - ext[0]) / ext[2] * 100 + "%"; st.top = (vb[1] - ext[1]) / ext[3] * 100 + "%";
    st.width = vb[2] / ext[2] * 100 + "%"; st.height = vb[3] / ext[3] * 100 + "%";
  }
  function overlay(f, list, ext){
    var s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("class", "ov"); s.setAttribute("viewBox", (ext || vbOf(f)).join(" ")); s.setAttribute("preserveAspectRatio", "none");
    // (Colour correction areas: shown corrected over the picture f lies on, no outline — review-core gradeSvgMarkup.)
    s.innerHTML = RC.svgMarkup(list, numOf, { media: f.src ? { href: f.src, vb: vbOf(f) } : null });
    return s;
  }
  // The picture with its drawings on top. cls: "cover-w" (the cover), "sm" (thumbnail), else a frame.
  // flat: keep the frame's own size (the small draft chip under the note field).
  function pic(f, list, cls, flat){
    var w = el("div", "fw" + (cls ? " " + cls : "")), i = el("img", cls === "cover-w" ? "cover" : cls ? "" : "frame");
    i.src = f.src; i.alt = ""; w.appendChild(i);
    var ext = flat ? null : extOf(f, list);
    placeExt(w, i, f, ext);
    if (list.length) w.appendChild(overlay(f, list, ext));
    return w;
  }
  // What a drawing made on frame f gets as data.ctx (the note's own ctx carries more, e.g. v3d).
  function drawCtx(c){
    if (!c) return null;
    if (c.t != null) return { t: c.t, hold: c.hold || 0 };
    if (c.vk) return { vk: c.vk, cam: c.cam };
    if (c.pg) return { pg: c.pg };
    return null;
  }
  // A draft's drawing ({frame, items}) as rows of note `nid` (and reply `rid`), above everything.
  function drawRows(draw, nid, rid){
    var f = frameOf(draw.frame), ctx = drawCtx(f && f.ctx), now = Date.now();
    var z = 1 + Math.max.apply(null, [0].concat(PKG.annotations.concat(E.rows).map(function(r){ return r.z_index || 0; })));
    return draw.items.map(function(it, i){
      var d = Object.assign({}, it.data, { note: nid, ctx: ctx ? clone(ctx) : null });
      if (rid) d.reply = rid;
      return RC.drawingRow({ id: uid(), kind: it.kind, shape_kind: it.shape_kind, z: z + i, data: d }, now);
    });
  }

  // ---- full-screen viewer --------------------------------------------------------------------
  // GAL: the page's pictures in groups, rebuilt with the list (renderList): the cover on its own,
  // then one group per note shown, in the list's order — the note's frames / views, its attached
  // pictures, then each reply's drawings and pictures (the phone's viewer walks a thread the same
  // way). An entry: {f, nid, rid} (a picture of the media with what is drawn there; clean: nothing)
  // or {src, nid, sid, rid} (an attached picture).
  var GAL = [], curG = null, coverG = null;
  function galAdd(e){
    var g = curG;
    if (!g) return function(){};
    var k = g.items.push(e) - 1;
    return function(){ zoom(g, k); };
  }
  function noteFrameKeys(nid){
    var n = noteById[nid], out = [];
    if (!n) return out;
    if (frameOf(nid)) out.push(nid);
    (n.more || []).forEach(function(m, i){ if (frameOf(nid + "|" + i)) out.push(nid + "|" + i); });
    return out;
  }
  var sameT = function(a, b){ return Math.abs(a - b) < 0.5 / (M.fps || 25); };
  // Which picture an entry is, for its label and its own text (FORMAT.md captions).
  function picOfEntry(e){
    if (e.sid != null) return { shot: String(e.sid) };
    var c = e.f && e.f.ctx;
    if (c && c.t != null) return { t: c.t };
    if (c && c.vk) return { vk: c.vk };
    if (c && c.pg) return { pg: c.pg };
    return {};
  }
  function entryLabel(e){
    var p = picOfEntry(e);
    return p.shot != null || !e.f ? "Picture" : p.t != null ? RC.frameLabel(p.t, M.fps || 25) : p.vk ? "View" : p.pg ? "Drawing" : "Picture";
  }
  // Which picture an entry is, as the line under it says and as its download is named (review-core
  // picFileName): the media file's name and the frame / view ("clip.mp4 · f128 / 0:05+3"); an attached
  // picture is "<file> · Note 3 · Picture 2" (e.title, set where it is listed).
  function noteNumOf(nid){ var n = noteById[nid]; return n ? n.num : nid && E.notes.some(function(x){ return x.id === nid; }) ? "new" : ""; }
  function picTitle(e){
    if (e.title) return e.title;
    var nn = e.nid ? noteNumOf(e.nid) : "", note = nn !== "" ? " · Note " + nn : "";
    if (e.f){
      if (e.f.title) return e.f.title;
      var c = e.f.ctx;
      if (c && c.t != null) return MEDIA_NAME + " · " + RC.frameLabel(c.t, M.fps || 25);
      if (c && c.vk) return MEDIA_NAME + " · View" + note;
      return MEDIA_NAME + note;
    }
    var n = noteById[e.nid];
    if (n && e.src === n.frame && n.frameTitle) return n.frameTitle;
    return MEDIA_NAME + note;
  }
  // The picture as a file, with the drawings shown on it burned in (review-core draws them on a
  // canvas), named by picTitle — not the browser's "download.jpg" for an inline picture.
  function savePic(e){
    var src = e.f ? e.f.src : e.src, name = RC.picFileName(picTitle(e));
    if (!src) return;
    var list = !e.f || e.clean ? [] : e.f.reply ? drawingsOf(e.f) : shownOn(e.f);
    function plain(){ fetch(src).then(function(r){ return r.blob(); }).then(function(b){ saveBlob(b, name); }).catch(function(){}); }
    var img = new Image();
    img.onload = function(){ RC.imagesReady(list).then(flat, flat); };  // reference images decoded first
    function flat(){
      var W = img.naturalWidth, H = img.naturalHeight;
      if (!W || !H){ plain(); return; }
      // Drawings past the frame: the picture grows as on the page (extOf), at most 8000 px a side.
      var vb = e.f ? vbOf(e.f) : [0, 0, W, H], ext = list.length ? extOf(e.f, list) : null, X = ext || vb;
      var k = ext ? Math.min(1, 8000 / Math.max(W * X[2] / vb[2], H * X[3] / vb[3])) : 1;
      var sx = W / vb[2] * k, sy = H / vb[3] * k;
      var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(X[2] * sx)); c.height = Math.max(1, Math.round(X[3] * sy));
      var g = c.getContext("2d");
      g.fillStyle = ext ? "#808080" : "#fff"; g.fillRect(0, 0, c.width, c.height);
      if (ext){ g.fillStyle = "#fff"; g.fillRect((vb[0] - X[0]) * sx, (vb[1] - X[1]) * sy, W * k, H * k); }
      g.drawImage(img, (vb[0] - X[0]) * sx, (vb[1] - X[1]) * sy, W * k, H * k);
      if (list.length){
        g.save(); g.setTransform(sx, 0, 0, sy, -X[0] * sx, -X[1] * sy);
        try { RC.drawCanvas(g, list, numOf); } catch (_){}
        g.restore();
      }
      try { c.toBlob(function(b){ if (b) saveBlob(b, name); else plain(); }, "image/jpeg", 0.92); } catch (_){ plain(); }
    }
    img.onerror = plain;
    img.src = src;
  }
  var DL_ICON = '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>';
  // [title, text] of a picture in the report; one before 0.48 has only `caption`: "<title> — <text>".
  function capParts(title, text, caption){
    if (title != null) return [title, text || ""];
    var s = String(caption || ""), i = s.indexOf(" — ", s.indexOf(MEDIA_NAME) === 0 ? MEDIA_NAME.length : 0);
    return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i + 3)];
  }
  // Under a picture: its title with a download, then its own text in the note's style.
  function picCaption(box, e, text){
    var row = el("div", "pcap"), b = el("button", "dl");
    row.appendChild(el("span", "cap", picTitle(e)));
    b.type = "button"; b.title = "Download this picture"; b.setAttribute("aria-label", "Download this picture");
    b.appendChild(svg(DL_ICON, 16));
    b.onclick = function(ev){ ev.stopPropagation(); savePic(e); };
    row.appendChild(b);
    box.appendChild(row);
    if (text) box.appendChild(el("div", "text ptext", text));
  }
  function replyById(nid, rid){
    var n = noteById[nid], L = (n && n.replies || []).concat(E.replies[nid] || []);
    return L.find(function(r){ return r.id === rid; }) || null;
  }
  // What the pencil does for an entry: the cover → a new note drawn on it; any picture of a note's
  // (its frames / views, a reply's drawing on one) → a reply to it drawn on that picture; an
  // attached picture → a reply carrying a copy of it drawn over (a flat picture: attachments are not
  // the media). Null = no pencil.
  function drawTarget(e){
    if (!e) return null;
    if (e.f){
      if (e.f.local) return null;
      if (e.f.key === "cover" && !e.nid) return function(){ startNew("cover"); };
      if (e.nid && noteById[e.nid] && frameOf(e.f.key)) return function(){ startReply(e.nid, e.f.key); };
      return null;
    }
    if (e.sid != null && e.src && e.nid && noteById[e.nid]) return function(){ replyFlat(e.nid, e.src); };
    return null;
  }
  // A picture with its drawings, full screen: Back (or Esc) leaves; the pencil (when it can be drawn
  // on) answers on it; wheel / pinch / double-click / right-drag zoom, a drag pans while zoomed in. At
  // fit a swipe (or the arrow keys) goes sideways to the note's next / previous picture, up / down to
  // the next / previous note. The next picture comes in like a strip: the swiped one goes on the way
  // the finger sent it, fading out, the next follows it in from that side, fading in (decoded first,
  // at most SLIDE_WAIT ms) — as on the phone.
  var SLIDE_MS = 300, SLIDE_WAIT = 600;
  function zoom(g0, k0){
    var gal = GAL, gi = gal.indexOf(g0);
    if (gi < 0 || !g0.items[k0]) return;
    var v = el("div", "zoom"), foot = el("div", "zfoot");
    var back = el("button", "zfab zback"); back.type = "button"; back.title = "Back (Esc)"; back.setAttribute("aria-label", "Back");
    back.appendChild(svg('<path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', 24));
    var pen = el("button", "zfab zpen"); pen.type = "button"; pen.title = "Draw on this picture"; pen.setAttribute("aria-label", "Draw on this picture");
    pen.appendChild(svg('<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 20h6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>', 24));
    var dlb = el("button", "zfab zdl"); dlb.type = "button"; dlb.title = "Download this picture"; dlb.setAttribute("aria-label", "Download this picture");
    dlb.appendChild(svg(DL_ICON, 22));
    v.appendChild(foot); v.appendChild(back); v.appendChild(dlb); v.appendChild(pen);
    var plate = SightCaptionPlate.createPlate(foot, { storeKey: "sight-review:plate" });
    var box = null, size = [1, 1], V = { z: 1, x: 0, y: 0 }, off = [0, 0], busy = false, cur = null, gone = false;
    function close(){
      if (gone) return;
      gone = true;
      plate.destroy(); v.remove(); document.body.classList.remove("zoomed");
      document.removeEventListener("keydown", onKey, true); window.removeEventListener("resize", fit);
    }
    back.onclick = function(e){ e.stopPropagation(); close(); };
    dlb.onclick = function(e){ e.stopPropagation(); if (cur) savePic(cur.g.items[cur.k]); };
    pen.onclick = function(e){ e.stopPropagation(); var t = cur && drawTarget(cur.g.items[cur.k]); close(); if (t) t(); };
    // slide {axis: "x" | "y", dir: 1 (next: comes from the right / bottom) | -1}.
    function show(g, k, slide){
      var e = g.items[k], nb = el("div", "zb"), img = el("img");
      img.alt = ""; img.draggable = false; img.src = e.f ? e.f.src : e.src; nb.appendChild(img);
      var list = !e.f || e.clean ? [] : e.f.reply ? drawingsOf(e.f) : shownOn(e.f);
      var ext = e.f ? extOf(e.f, list) : null;
      placeExt(nb, img, e.f, ext);
      if (list.length) nb.appendChild(overlay(e.f, list, ext));
      var ready = Promise.race([img.decode ? img.decode().catch(function(){}) : Promise.resolve(), new Promise(function(r){ setTimeout(r, SLIDE_WAIT); })]);
      return ready.then(function(){
        if (gone) return;
        var was = box, wasV = V, wasOff = off;
        var vb = e.f ? vbOf(e.f) : null;
        size = img.naturalWidth && img.naturalHeight ? [img.naturalWidth, img.naturalHeight] : vb ? [vb[2], vb[3]] : [4, 3];
        if (ext) size = [size[0] * ext[2] / vb[2], size[1] * ext[3] / vb[3]];  // (drawings past the frame: the grown area)
        cur = { g: g, k: k }; box = nb;
        v.insertBefore(box, foot);
        pen.hidden = !drawTarget(e);
        paintPlate();
        off = [0, 0];
        fit();
        if (!was) return;
        if (!slide || !was.animate){ was.remove(); return; }
        // Along the swipe's axis: the old one from where it was let go to a screen away, the new one
        // from a screen (minus that) behind it to its place — the two move as one strip.
        var ax = slide.axis === "x", D = (ax ? innerWidth : innerHeight) * slide.dir, kk = ax ? 0 : 1;
        var at = function(vv, o2, d){ return "translate(" + (vv.x + o2[0] + (ax ? d : 0)) + "px," + (vv.y + o2[1] + (ax ? 0 : d)) + "px) scale(" + vv.z + ")"; };
        var ease = "cubic-bezier(.25,.8,.3,1)";
        box.animate([{ transform: at(V, [0, 0], D + wasOff[kk]), opacity: 0 }, { transform: at(V, [0, 0], 0), opacity: 1 }], { duration: SLIDE_MS, easing: ease });
        var an = was.animate([{ transform: at(wasV, wasOff, 0), opacity: 1 }, { transform: at(wasV, [0, 0], -D), opacity: 0 }], { duration: SLIDE_MS, easing: ease, fill: "forwards" });
        an.onfinish = function(){ was.remove(); };
        setTimeout(function(){ was.remove(); }, SLIDE_MS + 200);
      });
    }
    // The plate: the note's number, which picture, the note's text (a reply's picture: the reply's
    // words) and the picture's own text.
    function paintPlate(){
      var g = cur.g, e = g.items[cur.k];
      if (!g.id){ plate.set(null); return; }
      var n = g.n, rep = e.rid ? replyById(g.id, e.rid) : null;
      var lab = (rep ? "↳ " + (rep.author || "Reply") + " · " : "") + entryLabel(e) + (g.items.length > 1 ? " · " + (cur.k + 1) + " / " + g.items.length : "");
      var text = rep || !rows[g.id] ? "" : RC.captionOf(rows[g.id].data, picOfEntry(e), sameT);
      plate.set({ key: g.id + "|" + cur.k + "|" + lab, num: g.local ? "+" : n.num, cls: g.local ? "open" : statusOf(g.id), label: lab,
        theme: rep ? rep.text || "" : n.text || "", text: text });
    }
    function fit(){
      if (!box) return;
      var W = innerWidth, H = innerHeight, a = size[0] / size[1], w = W, h = W / a;
      if (h > H){ h = H; w = H * a; }
      box.style.width = w + "px"; box.style.height = h + "px";
      V = { z: 1, x: (W - w) / 2, y: (H - h) / 2 };
      apply();
    }
    function apply(anim){
      if (!box) return;
      box.style.transition = anim ? "transform .2s ease-out" : "";
      box.style.transform = "translate(" + (V.x + off[0]) + "px," + (V.y + off[1]) + "px) scale(" + V.z + ")";
    }
    function zoomAt(x, y, z){
      z = Math.min(12, Math.max(1, z));
      var lx = (x - V.x) / V.z, ly = (y - V.y) / V.z;
      V = { z: z, x: x - lx * z, y: y - ly * z };
      if (z <= 1.01) fit(); else apply();
    }
    function navigate(dir, axis){
      if (busy || !cur){ off = [0, 0]; apply(true); return; }
      var g = cur.g, k = cur.k, ng = null, nk = 0;
      if (axis === "x"){ if (g.items[k + dir]){ ng = g; nk = k + dir; } }
      else for (var j = gal.indexOf(g) + dir; j >= 0 && j < gal.length; j += dir) if (gal[j].items.length){ ng = gal[j]; break; }
      if (!ng){ off = [0, 0]; apply(true); return; }
      busy = true;
      show(ng, nk, { axis: axis, dir: dir }).then(function(){ setTimeout(function(){ busy = false; }, SLIDE_MS); });
    }
    var pts = new Map(), gs = null, sw = null, zd = null, lastTap = 0;
    function start(){
      var p = Array.from(pts.values());
      if (!p.length){ gs = null; return; }
      var m = p.length > 1 ? [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2] : [p[0].x, p[0].y];
      if (sw && sw.axis && (off[0] || off[1])){ off = [0, 0]; apply(true); }  // a swipe that became a pinch
      gs = { v: { z: V.z, x: V.x, y: V.y }, m: m, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
      sw = p.length === 1 && V.z <= 1.01 ? { x: p[0].x, y: p[0].y, axis: null } : null;
    }
    v.addEventListener("pointerdown", function(e){
      if (e.target.closest(".zfab, .scp-plate, .scp-icon")) return;  // (the plate has its own gestures)
      try { v.setPointerCapture(e.pointerId); } catch (_){}
      // Right-drag (mouse, or the pen's side button) zooms about where it started; middle-drag pans.
      if (e.button === 2 || e.button === 1){
        e.preventDefault();
        zd = { id: e.pointerId, x: e.clientX, y: e.clientY, z0: V.z, mid: e.button === 1, vx: V.x, vy: V.y };
        return;
      }
      if (e.button !== 0) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" });
      start();
    });
    v.addEventListener("pointermove", function(e){
      if (zd && e.pointerId === zd.id){
        if (zd.mid){ if (V.z > 1){ V = { z: V.z, x: zd.vx + e.clientX - zd.x, y: zd.vy + e.clientY - zd.y }; apply(); } }
        else zoomAt(zd.x, zd.y, zd.z0 * Math.exp((zd.y - e.clientY) * 0.012));
        return;
      }
      var q = pts.get(e.pointerId);
      if (!q || !gs) return;
      q.x = e.clientX; q.y = e.clientY;
      if (sw){
        var dx = q.x - sw.x, dy = q.y - sw.y;
        if (!sw.axis && Math.abs(dx) + Math.abs(dy) > 10) sw.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (sw.axis){ off = sw.axis === "x" ? [dx, 0] : [0, dy]; apply(); }
        return;
      }
      var p = Array.from(pts.values());
      var m = p.length > 1 ? [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2] : [p[0].x, p[0].y];
      var z = p.length > 1 && gs.d ? Math.min(12, Math.max(1, gs.v.z * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / gs.d)) : gs.v.z;
      var lx = (gs.m[0] - gs.v.x) / gs.v.z, ly = (gs.m[1] - gs.v.y) / gs.v.z;
      V = { z: z, x: m[0] - lx * z, y: m[1] - ly * z };
      apply();
    });
    function up(e){
      if (zd && e.pointerId === zd.id){ zd = null; return; }
      if (!pts.has(e.pointerId)) return;
      var q = pts.get(e.pointerId), moved = gs && Math.abs(q.x - gs.m[0]) + Math.abs(q.y - gs.m[1]) > 10;
      pts.delete(e.pointerId);
      if (sw && sw.axis && e.type === "pointerup"){
        var dx = q.x - sw.x, dy = q.y - sw.y;
        sw = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)){ navigate(dx < 0 ? 1 : -1, "x"); start(); return; }
        if (Math.abs(dy) > 70){ navigate(dy < 0 ? 1 : -1, "y"); start(); return; }
        off = [0, 0]; apply(true);
      } else if (sw && sw.axis){ sw = null; off = [0, 0]; apply(true); }
      // A double tap (a finger) toggles 2.5×; a mouse has its own dblclick.
      if (!pts.size && !moved && e.type === "pointerup" && !q.mouse){
        var t = Date.now();
        if (t - lastTap < 320){ zoomAt(e.clientX, e.clientY, V.z > 1.2 ? 1 : 2.5); lastTap = 0; } else lastTap = t;
      }
      if (V.z <= 1.01 && !off[0] && !off[1]) fit();
      start();
    }
    v.addEventListener("pointerup", up); v.addEventListener("pointercancel", up);
    var inText = function(e){ return !!(e.target.closest && e.target.closest(".scp-plate, .scp-icon")); };
    v.addEventListener("dblclick", function(e){ if (inText(e) || e.target.closest(".zfab")) return; e.preventDefault(); zoomAt(e.clientX, e.clientY, V.z > 1.2 ? 1 : 2.5); });
    v.addEventListener("contextmenu", function(e){ e.preventDefault(); });
    v.addEventListener("wheel", function(e){ if (inText(e)) return; e.preventDefault(); zoomAt(e.clientX, e.clientY, V.z * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016))); }, { passive: false });
    v.addEventListener("touchmove", function(e){ if (!inText(e)) e.preventDefault(); }, { passive: false });
    function onKey(e){
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target && e.target.closest && e.target.closest(".scp-ta")) return;  // (the plate's own editor)
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") navigate(1, "x");
      else if (e.key === "ArrowLeft") navigate(-1, "x");
      else if (e.key === "ArrowDown") navigate(1, "y");
      else if (e.key === "ArrowUp") navigate(-1, "y");
      else return;
      e.preventDefault(); e.stopPropagation();
    }
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", fit);
    document.body.classList.add("zoomed");
    document.body.appendChild(v);
    show(g0, k0);
  }
  function newDraft(){ return { text: "", shots: [], state: "", draw: null }; }
  // fkey: the picture of the note's to draw on (its first frame / view when not given).
  function startReply(id, fkey){ openReply[id] = true; drafts[id] = drafts[id] || newDraft(); render(); editDraw(id, fkey || noteFrameKeys(id)[0]); }
  function startNew(fkey){ newOpen = true; drafts["+new"] = drafts["+new"] || newDraft(); render(); editDraw("+new", fkey); }
  function replyFlat(id, src){
    openReply[id] = true; var dr = drafts[id] = drafts[id] || newDraft(); render();
    drawFlat(src, function(out){ dr.shots.push({ id: uid(), src: out }); render(); });
  }
  // Frames a draft can draw on: a reply — any of its note's frames / views; a new note — the cover
  // (pictures) or any note's frame / view (video / 3D: the new note then sits on that frame / view).
  function drawFrames(dkey){
    if (!VEC) return [];
    if (dkey !== "+new") return noteFrameKeys(dkey);
    if (M.kind === "image") return frameOf("cover") ? ["cover"] : [];
    var out = [];
    (R.notes || []).forEach(function(n){ out = out.concat(noteFrameKeys(n.id)); });
    return out;
  }
  function pickFrame(keys, done){
    if (keys.length === 1){ done(keys[0]); return; }
    var p = el("div", "pick"), sh = el("div", "sheet"), g = el("div", "grid");
    sh.appendChild(el("h2", "", "Draw on which frame?"));
    sh.appendChild(el("p", "", "The drawing goes on the frame you pick."));
    keys.forEach(function(k){
      var n = noteById[String(k).split("|")[0]], f = frameOf(k), b = el("button"); b.type = "button";
      var im = el("img"); im.src = f.src; im.alt = ""; b.appendChild(im);
      b.appendChild(document.createTextNode((n ? "#" + n.num + " · " : "") + entryLabel({ f: f })));
      b.onclick = function(){ p.remove(); done(k); };
      g.appendChild(b);
    });
    sh.appendChild(g);
    var a = el("div", "acts"), c = el("button", "btn", "Cancel"); c.type = "button"; c.onclick = function(){ p.remove(); };
    a.appendChild(c); sh.appendChild(a); p.appendChild(sh);
    p.onclick = function(e){ if (e.target === p) p.remove(); };
    document.body.appendChild(p);
  }
  // Opens the canvas for draft `dkey` on frame `fkey`; Done puts the drawing into the draft.
  function editDraw(dkey, fkey){
    var dr = drafts[dkey], f = frameOf(fkey);
    if (!dr || !f) return;
    if (dr.draw && dr.draw.frame !== fkey && !confirm("This note already has a drawing on another frame. Replace it?")) return;
    // A new note or reply is drawn on the clean picture (the others' drawings stay on their notes).
    drawSheet({ src: f.src, vb: vbOf(f), base: [], items: dr.draw && dr.draw.frame === fkey ? dr.draw.items : [], onDone: function(items){
      dr.draw = items.length ? { frame: fkey, items: items } : null;
      if (dkey === "+new") newOpen = true; else openReply[dkey] = true;
      render();
    } });
  }
  // Draws over a picture that is not the media (an attachment) and gives back a flat copy.
  function drawFlat(src, done){
    var im = new Image();
    im.onload = function(){
      var w = im.naturalWidth, h = im.naturalHeight;
      if (!w || !h) return;
      drawSheet({ src: src, vb: [0, 0, w, h], base: [], items: [], view: null, onView: null, onDone: function(items){
        if (!items.length) return;
        var k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        g.setTransform(k, 0, 0, k, 0, 0); RC.drawCanvas(g, items, numOf);
        done(c.toDataURL("image/jpeg", 0.85));
      } });
    };
    im.src = src;
  }

  // ---- drawing canvas ------------------------------------------------------------------------
  // review-draw.js (inlined above, shared with the mobile app): brush with pen pressure,
  // highlighter, arrow, rectangle, ellipse, eraser, five colours, undo / redo, pinch / pan.
  // o: {src, vb, base, items, onDone(items)}.
  function drawSheet(o){
    var v = null;
    try { v = JSON.parse(localStorage.getItem(VIEW_KEY)); } catch (e) {}
    if (v) v.rot = 0;  // no turn button since 0.33: a turn kept by an older page is dropped
    SightReviewDraw.open(Object.assign({ numOf: numOf, view: v, onView: function(nv){ try { localStorage.setItem(VIEW_KEY, JSON.stringify(nv)); } catch (e) {} } }, o));
  }

  function shotSrc(sid){ return (PKG.shots || {})[sid] || E.att[sid] || ""; }
  // caps: a note's picture texts by shot id (FORMAT.md captions), shown under each picture.
  // rid: a reply's pictures.
  function thumbs(list, nid, caps, rid){
    var sids = (list || []).filter(shotSrc);
    if (!sids.length) return null;
    var sh = el("div", "shots");
    var nn = noteNumOf(nid);
    sids.forEach(function(s, k){
      var src = shotSrc(s), i = el("img");
      var e = { src: src, nid: nid, sid: s, rid: rid || null, title: MEDIA_NAME + (nn !== "" ? " · Note " + nn : "") + " · " + (rid ? "Reply picture " : "Picture ") + (k + 1) };
      i.src = src; i.alt = e.title; i.title = e.title; i.onclick = galAdd(e); sh.appendChild(i);
      var w = el("div", ""); picCaption(w, e, caps && caps[s] || ""); sh.appendChild(w);
    });
    return sh;
  }
  // Pictures are scaled down to 1600 px JPEG so the reply file and the page's storage stay small.
  function readImage(file){
    return new Promise(function(ok){
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function(){
        var k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = function(){ URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  // One message field: text, pictures, a drawing and (for a note) a state to set with it.
  // opts: {key, placeholder, status (current state, or null for a new note), onSend(text, shots, state, draw)}.
  function composer(opts){
    var dr = drafts[opts.key] = drafts[opts.key] || newDraft();
    var frames = drawFrames(opts.key);
    var box = el("div", "cmp"); box.dataset.key = opts.key;
    var send = el("button", "send"); send.type = "button"; send.title = "Send"; send.setAttribute("aria-label", "Send");
    send.appendChild(svg('<path d="M3.4 20.4 21 12 3.4 3.6 3.4 10.2 15 12 3.4 13.8z" fill="currentColor"/>', 17));
    function can(){ return !dr.pending && !!(dr.text.trim() || dr.shots.length || dr.state || dr.draw); }
    function paint(){ send.disabled = !can(); }
    if (opts.status){
      var o = el("div", "opts"); o.appendChild(el("span", "", "Mark as"));
      ["progress", "done", "open"].forEach(function(s){
        if (s === opts.status) return;
        var b = el("button", "opt " + s + (dr.state === s ? " on" : ""), s === "open" ? "Reopen" : STATES[s]); b.type = "button";
        b.onclick = function(){ dr.state = dr.state === s ? "" : s; o.querySelectorAll(".opt").forEach(function(x){ x.classList.remove("on"); }); if (dr.state) b.classList.add("on"); paint(); };
        o.appendChild(b);
      });
      box.appendChild(o);
    }
    var f = el("div", "field");
    var atts = el("div", "atts");
    function paintAtts(){
      atts.textContent = ""; atts.hidden = !dr.shots.length && !dr.draw;
      var fr = dr.draw && frameOf(dr.draw.frame);
      if (fr){
        var s0 = el("span"), th = pic(fr, dr.draw.items, "", true);
        th.title = "Edit the drawing"; th.onclick = function(){ editDraw(opts.key, dr.draw.frame); };
        var x0 = el("button", "", "×"); x0.type = "button"; x0.title = "Remove the drawing";
        x0.onclick = function(e){ e.stopPropagation(); dr.draw = null; paintAtts(); paint(); paintPen(); };
        s0.appendChild(th); s0.appendChild(x0); atts.appendChild(s0);
      }
      dr.shots.forEach(function(a, i){
        var s = el("span"), im = el("img"); im.src = a.src; im.alt = ""; im.title = "Draw on this picture"; s.appendChild(im);
        im.onclick = function(){ drawFlat(a.src, function(out){ a.src = out; a.id = uid(); render(); }); };
        var x = el("button", "", "×"); x.type = "button"; x.title = "Remove picture";
        x.onclick = function(e){ e.stopPropagation(); dr.shots.splice(i, 1); paintAtts(); paint(); };
        s.appendChild(x); atts.appendChild(s);
      });
    }
    var ta = el("textarea"); ta.rows = 1; ta.placeholder = opts.placeholder; ta.value = dr.text;
    function grow(){ ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px"; }
    ta.oninput = function(){ dr.text = ta.value; grow(); paint(); };
    ta.addEventListener("keydown", function(e){
      if (!coarse && e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); send.onclick(); }
      else if (e.key === "Escape" && !can()) closeEmpty(null);
    });
    var file = el("input"); file.type = "file"; file.accept = "image/*"; file.multiple = true; file.hidden = true;
    file.onchange = function(){
      var fs = Array.prototype.slice.call(file.files || []); file.value = "";
      if (!fs.length) return;
      dr.pending = (dr.pending || 0) + 1;  // a picture still loading: the field is not empty (closeEmpty)
      paint();  // (no sending until it is in)
      Promise.all(fs.map(readImage)).then(function(list){
        dr.pending--;
        list.forEach(function(src){ if (src) dr.shots.push({ id: uid(), src: src }); });
        if (drafts[opts.key] !== dr) return;  // (the field was closed meanwhile)
        if (!box.isConnected){ render(); return; }  // (re-rendered meanwhile: the field on screen is another one)
        paintAtts(); paint();
      });
    };
    var clip = el("button", "clip"); clip.type = "button"; clip.title = "Attach pictures"; clip.setAttribute("aria-label", "Attach pictures");
    clip.appendChild(svg('<path d="m20.5 11.5-8.3 8.3a5.2 5.2 0 0 1-7.4-7.4l8.6-8.6a3.5 3.5 0 0 1 4.9 4.9l-8.6 8.6a1.7 1.7 0 0 1-2.5-2.5l7.9-7.9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>', 19));
    clip.onclick = function(){ file.click(); };
    var penB = null;
    function paintPen(){ if (penB) penB.classList.toggle("on", !!dr.draw); }
    if (frames.length){
      penB = el("button", "pen"); penB.type = "button"; penB.title = "Draw"; penB.setAttribute("aria-label", "Draw");
      penB.appendChild(svg('<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 20h6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>', 19));
      penB.onclick = function(){ if (dr.draw) editDraw(opts.key, dr.draw.frame); else pickFrame(frames, function(k){ editDraw(opts.key, k); }); };
      ta.classList.add("d");
      paintPen();
    }
    send.onclick = function(){
      if (!can()) return;
      dr.shots.forEach(function(a){ E.att[a.id] = a.src; });
      delete drafts[opts.key];  // before onSend: it re-renders, which would bring the draft back
      opts.onSend(dr.text.trim(), dr.shots.map(function(a){ return a.id; }), dr.state, dr.draw);
    };
    f.appendChild(atts); f.appendChild(ta); f.appendChild(clip); if (penB) f.appendChild(penB); f.appendChild(send); f.appendChild(file);
    box.appendChild(f);
    paintAtts(); paint();
    requestAnimationFrame(grow);
    return box;
  }
  function entry(r, nid){
    var mine = r.mine;
    if (r.event){
      var ev = EV[r.event] || EV.open;
      var d = el("div", "rep ev " + r.event + (mine ? " mine" : ""));
      d.appendChild(el("span", "el", ev[0] + " " + ev[1] + (r.author ? " by " + r.author : "") + (r.date ? " · " + r.date : "")));
      return d;
    }
    var d2 = el("div", "rep" + (mine ? " mine" : ""));
    d2.appendChild(el("div", "rh", [r.author, r.date].filter(Boolean).join(" · ")));
    if (r.text) d2.appendChild(el("div", "rt", r.text));
    // The reply's drawings, on each of its note's frames / views it drew on.
    if (r.id) noteFrameKeys(nid).forEach(function(key){
      var rf = Object.assign({}, frameOf(key), { reply: r.id }), list = drawingsOf(rf);
      if (!list.length) return;
      var th = pic(rf, list, "sm");
      th.onclick = galAdd({ f: rf, nid: nid, rid: r.id });
      d2.appendChild(th);
    });
    var sh = thumbs(r.shots, nid, null, r.id); if (sh) d2.appendChild(sh);
    return d2;
  }
  function noteCard(n, local){
    var id = n.id, st = local ? "open" : statusOf(id);
    var c = el("div", "note " + st);
    curG = { id: id, n: n, local: !!local, items: [] }; GAL.push(curG);
    var h = el("div", "nh");
    h.appendChild(el("span", "num", local ? "+" : String(n.num)));
    if (n.ctx) h.appendChild(el("span", "ctx", n.ctx));
    h.appendChild(el("span", "", [n.author, n.date].filter(Boolean).join(" · ")));
    h.appendChild(el("span", "state " + st, local ? "New · not sent yet" : STATES[st] || "Open"));
    c.appendChild(h);
    if (n.text) c.appendChild(el("div", "text", n.text));
    if (n.picText) c.appendChild(el("div", "text ptext", n.picText));
    // The note's picture: its video frame / 3D view, or (pictures) the cover when the note has
    // drawings; a new note shows the picture its drawing was made on.
    var f = null, fe = null;
    if (local){ var lf = n.fkey && frameOf(n.fkey); if (lf) f = Object.assign({}, lf, { note: id, reply: null, local: true }); }
    else f = frameOf(id);
    if (f && (M.kind !== "image" || drawingsOf(f).length)){
      var pw = pic(f, shownOn(f));
      fe = { f: f, nid: id };
      pw.onclick = galAdd(fe);
      c.appendChild(pw);
    } else if (!VEC && n.frame && !local){
      var fi = el("img", "frame"); fi.src = n.frame; fi.alt = ""; fe = { src: n.frame, nid: id }; fi.onclick = galAdd(fe); c.appendChild(fi);
    }
    if (fe){ var fc = capParts(n.frameTitle, n.frameText, n.frameCaption); if (fc[0] && !fe.f) fe.title = fc[0]; picCaption(c, fe, fc[1]); }
    // More frames / views the note was drawn on, smaller, with everything shown there.
    if (!local) (n.more || []).forEach(function(m, mi){
      var mf = frameOf(id + "|" + mi), mw, me;
      if (mf){ mw = pic(mf, shownOn(mf), "more"); me = { f: mf, nid: id }; mw.onclick = galAdd(me); }
      else if (m && m.frame){ mw = el("div", "fw more"); var mi2 = el("img"); mi2.src = m.frame; mi2.alt = ""; mw.appendChild(mi2); me = { src: m.frame, nid: id, title: m.title || "" }; mw.onclick = galAdd(me); }
      if (!mw) return;
      c.appendChild(mw);
      var mc2 = capParts(m.title, m.text, m.caption); if (mc2[0] && !me.f) me.title = mc2[0];
      picCaption(c, me, mc2[1]);
    });
    var sh = thumbs(n.shots, id, n.shotCaptions); if (sh) c.appendChild(sh);
    var mineL = E.replies[id] || [];
    var reps = (n.replies || []).concat(mineL.map(function(r){ return { id: r.id, author: r.author, date: fmt(r.created), text: r.text, event: r.event, shots: r.shots, mine: true }; }));
    if (reps.length){
      var rb = el("div", "replies");
      reps.forEach(function(r){
        var d = entry(r, id);
        if (r.mine){
          var x = el("button", "x", "×"); x.type = "button"; x.title = "Remove (not sent yet)";
          x.onclick = function(){
            E.replies[id] = mineL.filter(function(y){ return y.id !== r.id; }); if (!E.replies[id].length) delete E.replies[id];
            E.rows = E.rows.filter(function(y){ return y.data.reply !== r.id; });
            save(); render();
          };
          d.appendChild(x);
        }
        rb.appendChild(d);
      });
      c.appendChild(rb);
    }
    if (local){
      var del = el("button", "btn", "Remove");
      del.onclick = function(){
        E.notes = E.notes.filter(function(x){ return x.id !== id; });
        E.rows = E.rows.filter(function(y){ return y.data.note !== id; });
        save(); render();
      };
      var a0 = el("div", "acts"); a0.appendChild(del); c.appendChild(a0);
      return c;
    }
    if (openReply[id]){
      var cmp = composer({ key: id, placeholder: "Reply", status: st, onSend: function(text, shots, state, draw){
        var L = E.replies[id] = E.replies[id] || [], now = Date.now();
        if (text || shots.length || draw){
          var r = { id: uid(), text: text, author: who, created: now }; if (shots.length) r.shots = shots; L.push(r);
          if (draw) E.rows = E.rows.concat(drawRows(draw, id, r.id));
        }
        if (state) L.push({ id: uid(), event: state, author: who, created: now + 1 });
        delete openReply[id];
        save(); render();
      } });
      c.appendChild(cmp);
      if (openReply[id] === "focus") focusLater(id, function(){ openReply[id] = true; });
    } else {
      var acts = el("div", "acts");
      var rbtn = el("button", "btn", "Reply");
      rbtn.onclick = function(){ opening = id; openReply[id] = "focus"; render(); };
      acts.appendChild(rbtn); c.appendChild(acts);
    }
    return c;
  }
  function render(){
    var app = document.getElementById("app");
    var keepY = window.scrollY;
    app.textContent = "";
    var cf = frameOf("cover");
    // The picture on top is the original: the drawings are on the notes' pictures below.
    if (cf){ var cw = pic(cf, [], "cover-w"); cw.onclick = function(){ if (coverG) zoom(coverG, 0); }; app.appendChild(cw); }
    else if (R.cover){ var cv = el("img", "cover"); cv.src = R.cover; cv.alt = ""; cv.onclick = function(){ if (coverG) zoom(coverG, 0); }; app.appendChild(cv); }
    var list = el("div", ""); list.id = "list"; app.appendChild(list);
    if (newOpen){
      var comp = el("div", "compose"), h3 = el("h3"), x = el("button", "", "×");
      h3.appendChild(el("span", "", "New note")); x.type = "button"; x.title = "Discard this note";
      x.onclick = function(){ newOpen = false; delete drafts["+new"]; render(); };
      h3.appendChild(x); comp.appendChild(h3);
      var nc = composer({ key: "+new", placeholder: "Add a new note…", status: null, onSend: function(text, shots, state, draw){
        var nn = { id: uid(), text: text, author: who, created: Date.now(), shots: shots };
        if (draw){
          var f = frameOf(draw.frame);
          nn.frame = draw.frame; nn.ctx = f && f.ctx ? clone(f.ctx) : null;
          E.rows = E.rows.concat(drawRows(draw, nn.id, null));
        }
        E.notes.push(nn);
        newOpen = false; save(); render();
      } });
      comp.appendChild(nc); app.appendChild(comp);
      if (newOpen === "focus") focusLater("+new", function(){ newOpen = true; });
    }
    document.getElementById("add").classList.toggle("on", !!newOpen);
    app.appendChild(el("p", "gen", MULTI
      ? "Made with " + (BUNDLE.app || PKG.app || "Sight") + ". Download the reply and send the .srev file back — one file for all the clips you answered; it opens on the same clips in Sight 0.75 or newer (an older Sight takes each clip's own reply: tap the clip's title). Download the page to keep it with your changes (it opens in any browser)."
      : "Made with " + (PKG.app || "Sight") + ". Download the reply and send the .srev file back — it opens on the same media in Sight. Download the page to keep it with your changes (it opens in any browser)."));
    renderList();
    paintFoot(); paintSeg(); paintShow(); paintStrip();
    window.scrollTo(0, keepY);
  }
  // Focus a field once the current click is over: closing an empty field re-renders the page
  // again, so look the field up when it is time, not when it was built.
  function focusLater(key, done){
    requestAnimationFrame(function(){
      var ta = document.querySelector('.cmp[data-key="' + key + '"] textarea');
      if (ta){ ta.scrollIntoView({ block: "center" }); ta.focus(); }
      done();
    });
  }
  function stateOfShown(n){ return n.local ? "open" : statusOf(n.id); }
  function allNotes(){
    return (R.notes || []).concat(E.notes.map(function(n){ return { id: n.id, text: n.text, author: n.author, date: fmt(n.created), shots: n.shots, fkey: n.frame, ctx: n.frame && frameOf(n.frame) ? entryLabel({ f: frameOf(n.frame) }) : "", local: true }; }));
  }
  function renderList(){
    var list = document.getElementById("list");
    list.textContent = "";
    var cf = frameOf("cover");
    coverG = cf ? { id: null, items: [{ f: cf, clean: true }] } : R.cover ? { id: null, items: [{ src: R.cover }] } : null;
    GAL = coverG ? [coverG] : [];
    var ql = query.trim().toLowerCase();
    allNotes().filter(function(n){
      if (filter !== "all" && stateOfShown(n) !== filter) return false;
      if (!ql) return true;
      var hay = [n.text, n.author, n.ctx].concat((n.replies || []).map(function(r){ return r.text || ""; }), (E.replies[n.id] || []).map(function(r){ return r.text || ""; })).join(" ").toLowerCase();
      return hay.indexOf(ql) >= 0;
    }).forEach(function(n){ list.appendChild(noteCard(n, !!n.local)); curG = null; });
    if (!list.childNodes.length) list.appendChild(el("p", "empty", "No notes here."));
  }
  function paintSeg(){
    var seg = document.getElementById("seg"), cnt = { all: 0, open: 0, progress: 0, done: 0 };
    allNotes().forEach(function(n){ cnt.all++; cnt[stateOfShown(n)] = (cnt[stateOfShown(n)] || 0) + 1; });
    seg.textContent = "";
    [["all", "All"], ["open", "Open"], ["progress", "In progress"], ["done", "Resolved"]].forEach(function(f){
      var b = el("button", filter === f[0] ? "on" : "", f[1]); b.type = "button";
      b.appendChild(el("i", "cnt " + f[0] + (cnt[f[0]] ? "" : " zero"), String(cnt[f[0]] || 0)));
      b.onclick = function(){ filter = f[0]; paintSeg(); renderList(); };
      seg.appendChild(b);
    });
  }
  // Mine / Others drawing switches (the pencil next to search; highlighted while any is off).
  var vwrap = document.getElementById("vwrap"), vmenu = document.getElementById("vmenu");
  function paintShow(){
    vwrap.hidden = !VEC || !(exported.length || E.rows.length);
    document.getElementById("vmine").checked = show.mine;
    document.getElementById("voth").checked = show.others;
    document.getElementById("vbtn").classList.toggle("on", !(show.mine && show.others));
  }
  function setShow(k, v){ show[k] = v; try { localStorage.setItem("sight-review:show", JSON.stringify(show)); } catch (e) {} render(); }
  document.getElementById("vbtn").onclick = function(){ vmenu.hidden = !vmenu.hidden; };
  document.getElementById("vmine").onchange = function(){ setShow("mine", this.checked); };
  document.getElementById("voth").onchange = function(){ setShow("others", this.checked); };
  // The bottom bar is for the whole page: every clip's changes.
  function paintFoot(){
    var n = changes(), nc = CL.filter(function(c){ return changesOf(editsOf(c)); }).length;
    document.getElementById("status").textContent = n ? n + " change" + (n > 1 ? "s" : "") + (MULTI ? " · " + nc + " clip" + (nc > 1 ? "s" : "") : "") : "No changes yet";
    document.getElementById("dl").disabled = !n;
    document.getElementById("dlpage").disabled = !n;
    document.getElementById("reset").hidden = !n;
    var dc = document.getElementById("dlclip"); if (dc) dc.disabled = !changesOf(E);
  }
  // ---- clips (a multi-clip page) -------------------------------------------------------------
  // Per clip: notes (sent + new on this page), how many of them are open, and whether it has changes.
  function clipCounts(c){
    var e = editsOf(c), n = 0, open = 0;
    (c.report.notes || []).forEach(function(nt){
      var L = e.replies[nt.id] || [], st = "";
      for (var i = L.length - 1; i >= 0 && !st; i--) if (L[i].event) st = L[i].event;
      st = st || (c.rows[nt.id] && c.rows[nt.id].data && c.rows[nt.id].data.status) || "open";
      n++; if (st === "open") open++;
    });
    return { n: n + e.notes.length, open: open + e.notes.length, ch: changesOf(e) };
  }
  var stripEl = document.getElementById("strip"), stripScroll = true;
  function paintStrip(){
    if (!MULTI) return;
    stripEl.textContent = "";
    var onB = null;
    CL.forEach(function(c){
      var k = clipCounts(c), b = el("button", "clipb" + (c === C ? " on" : "") + (k.ch ? " ch" : ""));
      b.type = "button"; b.title = c.name + (k.ch ? " · changed on this page" : "");
      b.appendChild(el("span", "cn", (c.i + 1) + ". " + c.name));
      b.appendChild(el("span", "cc", k.n + " note" + (k.n === 1 ? "" : "s") + (k.open ? " · " + k.open + " open" : "")));
      b.onclick = function(){ switchClip(c.i); };
      stripEl.appendChild(b);
      if (c === C) onB = b;
    });
    document.getElementById("cprev").disabled = cur <= 0;
    document.getElementById("cnext").disabled = cur >= CL.length - 1;
    // Only after a switch (a save repaints too, and must not move the page).
    if (stripScroll && onB && onB.scrollIntoView){ stripScroll = false; onB.scrollIntoView({ block: "nearest", inline: "nearest" }); }
  }
  function switchClip(i){
    if (i === cur || i < 0 || i >= CL.length) return false;
    closeEmpty(null, true);  // an empty field is a cancel: not kept open on the clip left behind
    useClip(i);
    // Another clip starts unfiltered: a search or state filter left on would make its list look empty.
    filter = "all"; query = ""; searchOn = false; q.value = ""; q.hidden = true; sb.classList.remove("on");
    stripScroll = true;
    header(); render();
    window.scrollTo(0, 0);
  }
  // The reply file is the exported package with this page's edits merged in by the shared rules
  // (review-core.js mergeRows = Library.import_annotations): local replies / state changes are
  // unioned into their notes, the state goes by status_at, new notes and drawings are added. The
  // note's own content stamp (edited_at / created) is untouched, so answering never makes this
  // copy of the note's text win over edits made in Sight since.
  function replyPackage(c){
    var PKG = c.pkg, E = editsOf(c);  // (this clip's, shown or not)
    var now = Date.now(), used = {};
    var out = JSON.parse(JSON.stringify(PKG));
    out.author = who; out.exported_at = now; out.app = (PKG.app || "Sight") + " (web reply)";
    out.shots = out.shots || {};
    function keep(list){ (list || []).forEach(function(s){ if (E.att[s]){ out.shots[s] = E.att[s]; used[s] = 1; } }); }
    var mine = [];
    out.annotations.forEach(function(r){
      if (r.kind !== "note") return;
      var L = E.replies[r.id];
      if (!L || !L.length) return;
      L.forEach(function(x){ keep(x.shots); });
      var d = { replies: L };
      var evs = L.filter(function(x){ return x.event; });
      if (evs.length){ var last = evs[evs.length - 1]; d.status = last.event; d.status_at = last.created; }
      mine.push(Object.assign({}, r, { data: Object.assign({}, r.data, d) }));
    });
    E.notes.forEach(function(n){
      keep(n.shots);
      mine.push({ id: n.id, kind: "note", shape_kind: null, x: null, y: null, w: null, h: null, rotation: 0, z_index: 0, color: null,
        data: { text: n.text, author: n.author, created: n.created, status: "open", ctx: n.ctx || null, shots: n.shots || [] }, locked: 0, created_at: n.created, updated_at: n.created });
    });
    mine = mine.concat(E.rows);
    var keys = ["id", "kind", "shape_kind", "x", "y", "w", "h", "rotation", "z_index", "color", "data", "locked", "created_at", "updated_at"];
    // An exported note keeps its exported updated_at: Sight before 0.17 merged notes by it, and a
    // reply must not make this copy of the text win (or revive a note deleted) there.
    var was = {};
    out.annotations.forEach(function(r){ was[r.id] = r.updated_at; });
    out.annotations = RC.mergeRows(out.annotations, mine, { now: now }).rows.map(function(r){
      var o = {}; keys.forEach(function(k){ o[k] = r[k]; });
      if (o.kind === "note" && Object.prototype.hasOwnProperty.call(was, o.id)) o.updated_at = was[o.id];
      return o;
    });
    return out;
  }
  function baseName(c){
    if (!c) return (BUNDLE.title || "Sequence review") + (who ? " - " + who : "");
    return ((c.pkg.asset && c.pkg.asset.name) || "review").replace(/\.[^.]+$/, "") + " review" + (who ? " - " + who : "");
  }
  function saveBlob(blob, name){
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name.replace(/[\\/:*?"<>|]+/g, "_");
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 5000);
  }
  function saveJson(v, name){ saveBlob(new Blob([JSON.stringify(v)], { type: "application/json" }), name); }
  // One clip: the reply is a plain package (older Sight / phones read nothing else). Several: a bundle
  // (FORMAT.md "Bundle") with this page's bundle id, of the clips changed here — an unchanged clip would
  // only re-send what the receiver already has.
  function download(){
    if (!MULTI){ saveJson(replyPackage(C), baseName(C) + ".srev"); return; }
    var pk = CL.filter(function(c){ return changesOf(editsOf(c)); }).map(replyPackage);
    if (!pk.length) return;
    var b = { format: "sight-review-bundle", version: 1, id: BUNDLE.id, app: (BUNDLE.app || "Sight") + " (web reply)",
      exported_at: Date.now(), author: who, packages: pk };
    if (BUNDLE.title) b.title = BUNDLE.title;
    saveJson(b, baseName(null) + ".srev");
  }
  // The shown clip's reply alone, as a plain package: for a receiver on a Sight older than 0.75.
  function downloadClip(){ saveJson(replyPackage(C), baseName(C) + ".srev"); }
  // The same page, with this reviewer's edits in it: the data block gets the report, the original
  // package and the edits (E). The copy opens with them as its starting state and keeps its own
  // local state after that (KEY, D.copy), so it can be answered and downloaded again. Sight does not
  // read this file: the reply to send back is still the .srev (Download reply).
  function downloadPage(){
    var json = JSON.stringify({ clips: CL.map(function(c){ return { report: c.report, package: c.pkg, edits: editsOf(c) }; }), bundle: D.bundle, copy: uid() }).replace(/</g, "\\u003c");
    saveBlob(new Blob([ORIG.replace(DATA_TEXT, function(){ return json; })], { type: "text/html" }), baseName(MULTI ? null : C) + ".html");
  }
  function header(){
    document.getElementById("ttl").textContent = R.title || "Review";
    var det = document.getElementById("details"), hd = document.getElementById("hd");
    det.textContent = ""; document.getElementById("from").textContent = "";
    if (R.subtitle) det.appendChild(el("p", "sub", R.subtitle));
    var meta = el("div", "meta"), sender = PKG.author || "";
    (R.meta || []).forEach(function(m){
      if (m[0] === "Reviewer"){ sender = sender || m[1] || ""; return; }  // shown under the title instead
      if (m[1] === "" || m[1] == null) return;
      var s = el("span"); s.appendChild(el("b", "", m[0])); s.appendChild(document.createTextNode(m[1])); meta.appendChild(s);
    });
    det.appendChild(meta);
    var from = document.getElementById("from");
    if (sender){ from.appendChild(document.createTextNode("From ")); from.appendChild(el("b", "", sender)); }
    var day = ""; try { day = new Date(PKG.exported_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }); } catch (e) {}
    if (day) from.appendChild(document.createTextNode((sender ? " · " : "Sent ") + day));
    // Who set the review state and when (Library.set_review_status keeps the history), newest first.
    var st = PKG.annotations.filter(function(r){ return r.kind === "status"; }).sort(function(a, b){ return (b.updated_at || 0) - (a.updated_at || 0); })[0];
    var hist = (st && st.data && Array.isArray(st.data.history)) ? st.data.history.slice().reverse()
      : (st && st.data && st.data.state) ? [{ state: st.data.state, author: st.data.author, at: st.data.at || st.updated_at }] : [];
    if (hist.length){
      var hb = el("div", "hist");
      hb.appendChild(el("div", "hist-h", "Review state history"));
      var names = { review: "Needs review", changes: "Changes requested", approved: "Approved" };
      hist.forEach(function(h){ hb.appendChild(el("div", "", (names[h.state] || "Cleared") + (h.author ? " by " + h.author : "") + " · " + fmt(h.at))); });
      det.appendChild(hb);
    }
    if (MULTI){
      var cb = el("div", "acts"), b = el("button", "btn", "Download this clip's reply"); b.type = "button"; b.id = "dlclip";
      b.title = "Only this clip's changes, as a review file of its own — for Sight older than 0.75, which cannot open a reply for several clips";
      b.onclick = downloadClip; b.disabled = !changesOf(E);
      cb.appendChild(b); det.appendChild(cb);
    }
    hd.onclick = function(){ var open = det.hidden; det.hidden = !open; hd.setAttribute("aria-expanded", String(open)); };
  }
  // Nothing can be done on the page until the reviewer has said who they are.
  function paintMe(){ document.getElementById("myname").textContent = who || "—"; }
  function askName(){
    var g = document.getElementById("gate"), inp = document.getElementById("gname");
    inp.value = who; g.hidden = false;
    document.getElementById("gcancel").hidden = !who;
    setTimeout(function(){ inp.focus(); }, 30);
  }
  document.getElementById("gform").onsubmit = function(e){
    e.preventDefault();
    var v = document.getElementById("gname").value.trim();
    if (!v) return;
    who = v; try { localStorage.setItem("sight-review:name", who); } catch (x) {}
    document.getElementById("gate").hidden = true; paintMe();
    render();  // "mine" drawings follow the name
  };
  document.getElementById("gcancel").onclick = function(){ if (who) document.getElementById("gate").hidden = true; };
  document.getElementById("me").onclick = askName;
  var sb = document.getElementById("sbtn"), q = document.getElementById("q");
  sb.onclick = function(){
    searchOn = !searchOn; q.hidden = !searchOn; sb.classList.toggle("on", searchOn);
    if (searchOn) q.focus(); else if (query){ query = ""; q.value = ""; renderList(); }
  };
  q.oninput = function(){ query = q.value; renderList(); };
  document.getElementById("dl").onclick = download;
  document.getElementById("dlpage").onclick = downloadPage;
  // The new-note form shows only after the + in the bottom bar (one at a time; + again jumps to it).
  document.getElementById("add").onclick = function(){ opening = "+new"; newOpen = "focus"; render(); };
  // An empty field (no text, picture, drawing or state) is a cancel: a tap anywhere else closes
  // it. Runs after the tap's own handler, so a field that tap just opened (`opening`) stays.
  function isEmpty(k){ var d = drafts[k]; return !d || !(d.text.trim() || d.shots.length || d.state || d.draw || d.pending); }
  function closeEmpty(target, noRender){
    var changed = false;
    function inside(k){ var b = document.querySelector('.cmp[data-key="' + k + '"]'); var w = b && (b.closest(".compose") || b); return !!(target && w && w.contains(target)); }
    Object.keys(openReply).forEach(function(k){
      if (k === opening || inside(k) || !isEmpty(k)) return;
      delete openReply[k]; delete drafts[k]; changed = true;
    });
    if (newOpen && opening !== "+new" && !inside("+new") && isEmpty("+new")){ newOpen = false; delete drafts["+new"]; changed = true; }
    opening = null;
    if (changed && !noRender) render();
  }
  document.addEventListener("click", function(e){
    if (!e.target.closest("#vwrap")) vmenu.hidden = true;
    if (!document.getElementById("gate").hidden || e.target.closest(".zoom, .draw, .pick, .gate")){ opening = null; return; }
    closeEmpty(e.target);
  });
  // Discard: this clip's changes or every clip's (a multi-clip page asks which).
  function discard(all){
    (all ? CL : [C]).forEach(function(c){
      c.E = emptyEdits(); c.drafts = {}; c.openReply = {}; c.newOpen = false;
      if (c !== C) writeSlot(c);
    });
    E = C.E; drafts = C.drafts; openReply = {}; newOpen = false;
    save(); render();
  }
  var DISCARD_Q = "Discard your replies, pictures, drawings, status changes and new notes";
  document.getElementById("reset").onclick = function(){
    if (!MULTI){ if (confirm(DISCARD_Q + " on this page?")) discard(true); return; }
    var g = el("div", "gate"), sh = el("div", "sheet"), a = el("div", "acts");
    sh.appendChild(el("h2", "", "Discard changes?"));
    sh.appendChild(el("p", "", DISCARD_Q + " — on this clip (" + C.name + ") or on every clip of the page?"));
    function btn(t, cls, fn){ var b = el("button", "btn" + (cls ? " " + cls : ""), t); b.type = "button"; b.onclick = function(){ g.remove(); if (fn) fn(); }; a.appendChild(b); return b; }
    btn("Cancel", "", null);
    btn("This clip", "", function(){ discard(false); }).disabled = !changesOf(E);
    btn("All clips", "primary", function(){ discard(true); });
    a.style.flexWrap = "wrap"; sh.appendChild(a); g.appendChild(sh);
    g.onclick = function(e){ if (e.target === g) g.remove(); };
    g.addEventListener("keydown", function(e){ if (SightCaptionPlate.hotkey(e, "Escape")){ e.preventDefault(); g.remove(); } });
    document.body.appendChild(g);
    a.firstChild.focus();
  };
  if (MULTI){
    document.getElementById("clips").hidden = false;
    document.getElementById("cprev").onclick = function(){ switchClip(cur - 1); };
    document.getElementById("cnext").onclick = function(){ switchClip(cur + 1); };
    // ← / → between clips — not while typing, in the full-screen picture (its own arrows), on the
    // drawing canvas or over a sheet.
    document.addEventListener("keydown", function(e){
      if (document.querySelector(".zoom, .draw, .pick, .gate:not([hidden])")) return;
      var t = e.target;
      if (t && (t.isContentEditable || (t.closest && t.closest("input, textarea, select")))) return;
      SightCaptionPlate.runHotkeys(e, [
        ["ArrowLeft", function(){ return switchClip(cur - 1); }],
        ["ArrowRight", function(){ return switchClip(cur + 1); }],
      ]);
    });
  }
  useClip(0);
  header();
  paintMe();
  render();
  if (!who) askName();
})();
</script>
</body>
</html>
"""
