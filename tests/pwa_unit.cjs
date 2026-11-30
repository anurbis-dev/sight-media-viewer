// Unit tests for the phone app's logic (mobile/js) that needs no browser: the review model (rows,
// replies, states, tombstones, review state, the .srev package and its merge), the MP4 frame-rate
// reader and the PDF writer. Run: node tests/pwa_unit.cjs  (CI: .github/workflows/phone-app.yml).
// tests/test_pwa.py also runs it, and checks the PDF it writes with PyMuPDF.
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = path.join(__dirname, "..");
globalThis.SightReviewCore = require(path.join(ROOT, "app", "static", "review-core.js"));
if (!globalThis.crypto) globalThis.crypto = require("crypto").webcrypto;

// The app's modules are browser ES modules without imports of their own (these three).
const load = (name) => import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(path.join(ROOT, "mobile", "js", name))).toString("base64"));

const JPEG = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAGAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDmaKKK8g/RD//Z", "base64");

// ---- a synthetic moov: one sound track, then one video track (timescale, stts) ----------------
function box(type, ...parts){
  const body = Buffer.concat(parts.map((p) => Buffer.isBuffer(p) ? p : Buffer.from(p)));
  const h = Buffer.alloc(8); h.writeUInt32BE(8 + body.length, 0); h.write(type, 4, "ascii");
  return Buffer.concat([h, body]);
}
const u32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32BE(x, i * 4)); return b; };
function trak(handler, timescale, entries, mdhdV1){
  const hdlr = box("hdlr", u32(0, 0), Buffer.from(handler), u32(0, 0, 0), Buffer.from("x\0"));
  const mdhd = mdhdV1 ? box("mdhd", Buffer.from([1, 0, 0, 0]), Buffer.alloc(16), u32(timescale), Buffer.alloc(8), u32(0))
    : box("mdhd", u32(0, 0, 0), u32(timescale), u32(0), u32(0));
  const stts = box("stts", u32(0, entries.length), ...entries.map(([c, d]) => u32(c, d)));
  return box("trak", box("tkhd", Buffer.alloc(84)), box("mdia", mdhd, hdlr, box("minf", box("stbl", stts))));
}
const moovPayload = (...traks) => Buffer.concat(traks);

(async () => {
  const M = await load("model.js");
  const { pdfFromJpegs } = await load("pdf.js");
  const { fpsFromMoov, videoFps } = await load("mp4.js");
  const C = await import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(path.join(ROOT, "app", "static", "model3d-core.js"))).toString("base64"));
  let n = 0;
  const t = (name, fn) => { fn(); n++; };

  // ---- mp4 ----
  t("fps 24 from stts", () => {
    const f = fpsFromMoov(moovPayload(trak("soun", 48000, [[100, 1024]]), trak("vide", 24000, [[96, 1000]])));
    assert.deepStrictEqual(f, { fps: 24, frames: 96, duration: 4, audio: true });
    assert.strictEqual(fpsFromMoov(moovPayload(trak("vide", 24000, [[96, 1000]]))).audio, false);  // no sound track
  });
  t("fps 29.97 (mdhd v1) and variable rate averages", () => {
    assert.strictEqual(fpsFromMoov(moovPayload(trak("vide", 30000, [[300, 1001]], true))).fps, 29.97);
    assert.strictEqual(fpsFromMoov(moovPayload(trak("vide", 600, [[10, 20], [10, 20], [5, 40]]))).fps, 25);
  });
  t("no video track / garbage -> null", () => {
    assert.strictEqual(fpsFromMoov(moovPayload(trak("soun", 48000, [[10, 1024]]))), null);
    assert.strictEqual(fpsFromMoov(Buffer.from("not a box at all")), null);
  });

  // ---- model ----
  const now = 1790000000000;
  t("frame times are stable at any rate (stepping never sticks)", () => {
    for (const fps of [23.976, 24, 25, 29.97, 30, 50, 59.94, 60, 120]){
      for (let n = 0; n < 2000; n++){
        const t = M.frameTime((n + 0.5) / fps, fps);
        assert.strictEqual(M.frameIndex(t, fps), n, `fps ${fps} frame ${n}`);
        assert.strictEqual(M.frameTime(t, fps), t);
        assert.strictEqual(M.frameIndex(M.frameTime((M.frameIndex(t, fps) + 1 + 0.01) / fps, fps), fps), n + 1);
      }
      assert.strictEqual(M.frameIndex(2.5 / fps, fps), 2);  // a raw time: floored
    }
  });
  t("a frame's bare start rounded to 3 dp stays on that frame (ShotGrid notes before 0.149.1)", () => {
    for (const fps of [23.976, 24, 25, 29.97, 30, 50, 59.94, 60, 120]){
      for (let n = 0; n < 2000; n++){
        const b = Math.round(n / fps * 1000) / 1000;   // 107/60 = 1.78333 -> 1.783 (below the boundary)
        assert.strictEqual(M.frameIndex(b, fps), n, `fps ${fps} frame ${n} (${b})`);
        assert.strictEqual(M.frameIndex(n / fps, fps), n);   // the raw boundary itself
      }
    }
    assert.strictEqual(M.frameIndex(1.783, 60), 107);
    assert.strictEqual(M.frameIndex(1.7835, 60), 107);   // a player's time (4 dp): floored as before
  });
  t("note, reply, state, review state, tombstones", () => {
    const rows = [];
    const a = M.newNote({ text: "Sky", author: "Ann", ctx: { t: 1, hold: 0 } }, now);
    const b = M.newNote({ text: "Later", author: "Ann", ctx: { t: 0.5, hold: 0 } }, now + 1);
    rows.push(a, b);
    assert.deepStrictEqual(M.notesSorted(rows, "video").map((r) => r.id), [a.id, b.id]);  // by when made, not by frame
    assert.deepStrictEqual(M.notesSorted(rows, "image").map((r) => r.id), [a.id, b.id]);
    const r = M.addReply(a, { text: "ok", author: "Bob", shots: ["0123456789abcdef"] }, now + 10);
    const ev = M.setNoteState(a, "done", "Bob", now + 11);
    assert.strictEqual(a.data.status, "done"); assert.strictEqual(a.data.status_at, now + 11);
    assert.strictEqual(ev.event, "done"); assert.strictEqual(a.data.replies.length, 2);
    const d = M.drawingRows([{ kind: "stroke", shape_kind: "brush", z: 3, data: { color: "#ff0000", size: 4, pts: [1, 2, 0.5, 30, 40, 0.5] } }], { note: a.id, reply: r.id, ctx: { t: 1, hold: 0 }, z: 5 }, now + 12);
    rows.push(...d);
    assert.strictEqual(d[0].z_index, 5); assert.strictEqual(d[0].data.reply, r.id); assert.ok(d[0].x <= 1 && d[0].x + d[0].w >= 30, "bbox covers the stroke");
    assert.strictEqual(M.drawings(rows).length, 1);
    assert.deepStrictEqual([...M.shotIds(rows)], ["0123456789abcdef"]);
    M.deleteReply(rows, a, r.id, now + 20);
    assert.ok(a.data.replies[0].deleted); assert.strictEqual(d[0].deleted_at, now + 20);
    assert.strictEqual(M.shotIds(rows).size, 0);
    M.setReviewState(rows, "changes", "Ann", now + 30);
    M.setReviewState(rows, "approved", "Bob", now + 31);
    assert.strictEqual(M.reviewState(rows), "approved");
    const st = rows.filter((x) => x.kind === "status");
    assert.strictEqual(st.length, 1); assert.deepStrictEqual(st[0].data.history.map((h) => h.state), ["changes", "approved"]);
    M.deleteNote(rows, b.id, now + 40);
    assert.deepStrictEqual(M.counts(rows), { notes: 1, open: 0, progress: 0, done: 1 });
  });
  t("3D grid: line colours follow the background (contrast on mid greys), round cell steps", () => {
    const hex = (n) => n.toString(16).padStart(6, "0");
    assert.deepStrictEqual(C.gridColors("#0a0a0b").map(hex), ["474748", "272728"]);  // ≈ Sight's old fixed colours
    assert.deepStrictEqual(C.gridColors("#ffffff").map(hex), ["bfbfbf", "e0e0e0"]);  // dark lines on white
    const lum = (n) => (n >> 16 & 255) * 0.2126 + (n >> 8 & 255) * 0.7152 + (n & 255) * 0.0722;
    for (const bg of ["#808080", "#6e7075", "#7f7f7f"]){
      const b = parseInt(bg.slice(1), 16), [c1, c2] = C.gridColors(bg);
      assert.ok(Math.abs(lum(c1) - lum(b)) >= 49 && Math.abs(lum(c2) - lum(b)) >= 27, bg);
    }
    assert.deepStrictEqual([0.07, 0.13, 0.3, 0.6, 1.5, 3.5, 7.5, 12].map((x) => C.niceStep(x)), [0.05, 0.1, 0.2, 0.5, 2, 5, 10, 10]);
    assert.deepStrictEqual([-4, -1, 1, 4].map((k) => C.niceStep(1, k)), [0.05, 0.5, 2, 20]);
  });
  t("3D look: Sight's v3d read as the phone's shading / light and written back; a view keeps its newest note's", () => {
    assert.deepStrictEqual(M.lookOfV3d({ shadeBase: "solid", wireOn: true, xrayOn: false, env: true, envPreset: "sunset", l1on: true, explode: 0.3 }),
      { base: "solid", wire: true, xray: false, light: "sunset" });
    assert.deepStrictEqual(M.lookOfV3d({ env: true, envPreset: "custom" }), { light: "studio" });  // a custom environment
    assert.deepStrictEqual(M.lookOfV3d({ env: false, shadeBase: "bogus" }), { light: "head" });  // Sight's lights, no environment
    assert.strictEqual(M.lookOfV3d({ camFov: 40 }), null);
    assert.strictEqual(M.lookOfV3d(null), null);
    assert.deepStrictEqual(M.v3dOfLook({ base: "normal", wire: false, xray: true, light: "night" }, 0.5),
      { shadeBase: "normal", wireOn: false, xrayOn: true, env: true, envPreset: "night", explode: 0.5 });
    assert.deepStrictEqual(M.v3dOfLook({ base: "textured", wire: false, xray: false, light: "flat" }),
      { shadeBase: "textured", wireOn: false, xrayOn: false, env: false });
    const l = { base: "vertex", wire: true, xray: false, light: "overcast" };
    assert.deepStrictEqual(M.lookOfV3d(M.v3dOfLook(l)), l);  // a round trip through Sight's shape
    const cam = { p: [0, 0, 5], t: [0, 0, 0], fov: 50, turns: 0 };
    const a = M.newNote({ text: "A", author: "S", ctx: { vk: "v1", cam, v3d: { shadeBase: "solid", env: false } } }, 1000);
    const b = M.newNote({ text: "B", author: "S", ctx: { vk: "v1", cam, v3d: { shadeBase: "normal", env: true, envPreset: "night" } } }, 2000);
    const c = M.newNote({ text: "C", author: "S", ctx: { vk: "v2", cam } }, 3000);
    const vs = M.views3d([b, a, c]);
    assert.deepStrictEqual(vs.get("v1").v3d, { shadeBase: "normal", env: true, envPreset: "night" });
    assert.strictEqual(vs.get("v2").v3d, null);
  });
  t("a reply edited: text / pictures, edited stamp; the later edit wins a merge", () => {
    const n = M.newNote({ text: "N", author: "A", ctx: null, shots: [] }, 1000);
    const r = M.addReply(n, { text: "first", author: "B" }, 2000);
    const other = JSON.parse(JSON.stringify(n.data.replies));
    M.editReply(n, r.id, { text: "second", shots: ["s1"] }, 3000);
    const e = n.data.replies.find((x) => x.id === r.id);
    assert.deepStrictEqual([e.text, e.shots, e.edited], ["second", ["s1"], 3000]);
    assert.ok(n.updated_at >= 3000);
    const RC = globalThis.SightReviewCore;
    assert.strictEqual(RC.mergeReplies(other, n.data.replies).find((x) => x.id === r.id).text, "second");
    assert.strictEqual(RC.mergeReplies(n.data.replies, other).find((x) => x.id === r.id).text, "second");
    // A clock behind the reply's stamp still makes a later edit (past it); a tombstone stays one.
    M.editReply(n, r.id, { text: "third" }, 1500);
    assert.strictEqual(n.data.replies.find((x) => x.id === r.id).edited, 3001);
    M.deleteReply([], n, r.id, 1600);
    assert.strictEqual(n.data.replies.find((x) => x.id === r.id).deleted, 3002);
    M.editReply(n, r.id, { text: "back?" }, 9000);
    assert.ok(!n.data.replies.find((x) => x.id === r.id).text);
  });
  t("package round trip and merge both ways", () => {
    const rows = [];
    const a = M.newNote({ text: "One", author: "Ann" }, now); rows.push(a);
    const b = M.newNote({ text: "Two", author: "Ann" }, now + 1); rows.push(b);
    M.deleteNote(rows, b.id, now + 5);
    const asset = { id: "a1", name: "x.png", path: "x.png", ext: ".png", kind: "image", size: 10, width: 4, height: 3, extra: "dropped" };
    const pkg = M.buildPackage({ asset, rows, shots: {}, author: "Ann", app: "Sight Review test" }, now + 6);
    assert.strictEqual(pkg.annotations.length, 1);
    assert.deepStrictEqual(pkg.deleted, [{ id: b.id, deleted_at: now + 5 }]);
    assert.ok(!("extra" in pkg.asset) && pkg.asset.mtime === null);
    assert.ok(!("deleted_at" in pkg.annotations[0]));
    const parsed = M.parsePackage("﻿" + JSON.stringify(pkg));
    // Someone else holds both notes; the package's tombstone deletes the second there.
    const other = [JSON.parse(JSON.stringify(a)), Object.assign(JSON.parse(JSON.stringify(b)), { deleted_at: null })];
    M.addReply(other[0], { text: "reply there", author: "Bob" }, now + 7);
    const res = M.mergePackage(other, parsed, {}, now + 8);
    assert.strictEqual(res.stats.deleted, 1);
    assert.strictEqual(res.rows.find((r) => r.id === a.id).data.replies.length, 1);  // local reply kept
    // And back: their reply comes into ours.
    const back = M.mergePackage(rows, M.buildPackage({ asset, rows: res.rows, author: "Bob", app: "t" }, now + 9), {}, now + 10);
    assert.strictEqual(back.rows.find((r) => r.id === a.id).data.replies[0].text, "reply there");
    assert.strictEqual(M.overlap(rows, pkg), 1);
    assert.throws(() => M.parsePackage("{}"), /Not a Sight review file/);
    assert.throws(() => M.parsePackage(JSON.stringify({ format: "sight-review", version: 99, asset: {}, annotations: [] })), /newer Sight/);
  });

  t("bundle: parse plain / bundle / damaged clip / empty / newer, build", () => {
    const asset = { id: "a1", name: "x.png", kind: "image", size: 10 };
    const pkg = M.buildPackage({ asset, rows: [M.newNote({ text: "One" }, now)], author: "Ann", app: "t" }, now);
    const plain = M.parseReviewFile(JSON.stringify(pkg));
    assert.strictEqual(plain.bundle, null);
    assert.strictEqual(plain.entries[0].asset.name, "x.png");
    assert.throws(() => M.parseReviewFile("{}"), /Not a Sight review file/);
    const bad = { format: "sight-review", version: 1, asset: { name: "broken.mov" } };  // no annotations
    const b = M.buildBundle({ packages: [pkg, bad, 7], id: "b0b0b0b0b0b0b0b0", title: "Seq", author: "Ann", app: "t" }, now);
    assert.deepStrictEqual([b.format, b.version, b.id, b.title, b.exported_at], ["sight-review-bundle", 1, "b0b0b0b0b0b0b0b0", "Seq", now]);
    const r = M.parseReviewFile("\ufeff" + JSON.stringify(b));
    assert.strictEqual(r.bundle.id, "b0b0b0b0b0b0b0b0");
    assert.ok(!("packages" in r.bundle));
    assert.strictEqual(r.entries[0].asset.name, "x.png");
    assert.ok(r.entries[1] instanceof Error && /incomplete/.test(r.entries[1].message) && r.entries[1].clipName === "broken.mov");
    assert.ok(r.entries[2] instanceof Error && r.entries[2].clipName === "");
    assert.throws(() => M.parseReviewFile(JSON.stringify(Object.assign({}, b, { packages: [] }))), /holds no clips/);
    assert.throws(() => M.parseReviewFile(JSON.stringify(Object.assign({}, b, { version: 2 }))), /newer Sight/);
    assert.strictEqual(M.parseReviewFile(JSON.stringify(Object.assign({}, b, { version: 1.5 }))).entries.length, 3);  // int(1.5) = 1
    assert.strictEqual(M.parseReviewFile(JSON.stringify(Object.assign({}, b, { version: " 1 " }))).entries.length, 3);
    ["1.0", "0x1", " ", [1]].forEach((v) => assert.throws(() => M.parseReviewFile(JSON.stringify(Object.assign({}, b, { version: v }))), /incomplete/));
    assert.throws(() => M.parseReviewFile(JSON.stringify(Object.assign({}, b, { packages: null }))), /incomplete/);
    assert.match(M.buildBundle({ packages: [pkg], app: "t" }).id, /^[0-9a-f]{16}$/);
    assert.ok(!("title" in M.buildBundle({ packages: [pkg], app: "t" })));
  });

  // ---- picture texts (FORMAT.md captions) ----
  t("captions: keys, frame match, set / remove, content stamp", () => {
    const RC = globalThis.SightReviewCore;
    assert.strictEqual(RC.picKey({}), "pic");
    assert.strictEqual(RC.picKey(null), "pic");
    assert.strictEqual(RC.picKey({ t: 1.0004 }), "t:1.000");
    assert.strictEqual(RC.picKey({ vk: "ab12" }), "vk:ab12");
    assert.strictEqual(RC.picKey({ shot: "ff00" }), "shot:ff00");
    const note = M.newNote({ text: "Topic", author: "A" }, 1000);
    M.setCaption(note, { t: 1.04 }, "  frame text  ", null, 2000);
    assert.deepStrictEqual(note.data.captions, { "t:1.040": "frame text" });
    assert.strictEqual(note.data.edited_at, 2000);
    assert.strictEqual(note.updated_at, 2000);
    // Another client's time for the same frame finds it with its own frame rule; the default is ±0.5 ms.
    const fps25 = (a, b) => Math.floor(a * 25 + 1e-6) === Math.floor(b * 25 + 1e-6);
    assert.strictEqual(RC.captionOf(note.data, { t: 1.05 }, fps25), "frame text");
    assert.strictEqual(RC.captionOf(note.data, { t: 1.05 }), "");
    assert.strictEqual(RC.captionOf(note.data, { t: 1.0402 }), "frame text");
    // Setting it from the other time replaces the old key (one text per picture).
    M.setCaption(note, { t: 1.05 }, "new", fps25, 3000);
    assert.deepStrictEqual(note.data.captions, { "t:1.050": "new" });
    M.setCaption(note, { shot: "aa" }, "shot text", null, 3500);
    M.setCaption(note, {}, "the picture", null, 3600);
    assert.strictEqual(RC.captionOf(note.data, { shot: "aa" }), "shot text");
    assert.strictEqual(RC.captionOf(note.data, {}), "the picture");
    assert.strictEqual(RC.captionOf(note.data, { vk: "zz" }), "");
    // Empty removes it; the last one gone drops data.captions.
    M.setCaption(note, { t: 1.05 }, "", fps25, 4000);
    M.setCaption(note, { shot: "aa" }, " ", null, 4001);
    M.setCaption(note, {}, "", null, 4002);
    assert.ok(!("captions" in note.data));
    assert.strictEqual(note.data.text, "Topic");
    // Captions merge with the note's content (edited_at): the later copy wins as a whole.
    const a = M.newNote({ text: "T", author: "A" }, 1000), b2 = JSON.parse(JSON.stringify(a));
    M.setCaption(b2, {}, "from the phone", null, 5000);
    const res = M.mergePackage([a], { annotations: [b2], deleted: [] }, {}, 6000);
    assert.strictEqual(RC.captionOf(res.rows[0].data, {}), "from the phone");
  });

  // ---- pdf ----
  let pdfOut = null;
  t("pdf writer: structure and xref offsets", () => {
    const pdf = pdfFromJpegs([{ jpeg: new Uint8Array(JPEG), w: 8, h: 6 }, { jpeg: new Uint8Array(JPEG), w: 8, h: 6 }], { title: "Review — небо 空" });
    const s = Buffer.from(pdf).toString("latin1");
    assert.ok(s.startsWith("%PDF-1.4"));
    assert.ok(s.trimEnd().endsWith("%%EOF"));
    const xref = Number(/startxref\n(\d+)/.exec(s)[1]);
    assert.ok(s.slice(xref).startsWith("xref\n0 10\n"));
    const entries = s.slice(xref).split("\n").slice(3, 12);
    entries.forEach((e, i) => { const off = Number(e.slice(0, 10)); assert.ok(s.slice(off).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`); });
    assert.ok(s.includes("/Count 2"));
    pdfOut = pdf;
  });
  if (process.argv[2]) fs.writeFileSync(process.argv[2], pdfOut);
  console.log(`pwa_unit: ${n} tests passed`);
})().catch((e) => { console.error(e); process.exit(1); });
