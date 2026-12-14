// ShotGrid sync unit test: shotgrid-core.js against the in-memory fake (tests/sg_fake.cjs), with a host made of
// review-core's merge (what the phone does). Run: node tests/sg_unit.cjs  (tests/test_shotgrid.py runs it too).
"use strict";
const assert = require("assert");
const RC = require("../app/static/review-core.js");
const SG = require("../app/static/shotgrid-core.js");
const { createFakeShotGrid } = require("./sg_fake.cjs");

const N1 = "00000000000000a1", N2 = "00000000000000a2", D1 = "00000000000000d1", R1 = "00000000000000e1";
const T0 = Date.parse("2026-11-19T10:00:00Z");

function note(id, text, extra){
  return { id, kind: "note", shape_kind: null, x: null, y: null, w: null, h: null, rotation: 0, z_index: 0, color: null, locked: 0,
    data: Object.assign({ text, author: "Ann", created: T0, status: "open", ctx: { t: 1, hold: 0 }, shots: [], replies: [] }, extra || {}),
    created_at: T0, updated_at: T0, deleted_at: null };
}
function stroke(id, noteId, upd){
  return { id, kind: "stroke", shape_kind: "brush", x: 0, y: 0, w: 10, h: 10, rotation: 0, z_index: 1, color: "#ff0000", locked: 0,
    data: { color: "#ff0000", size: 4, pts: [1, 1, .5, 9, 9, .5], note: noteId, ctx: { t: 1, hold: 0 }, created: T0 },
    created_at: T0, updated_at: upd, deleted_at: null };
}

function host(rows){
  const h = { rows, shots: {}, imports: 0, picCalls: [] };
  h.getRows = async () => h.rows;
  h.importPackage = async (pkg) => { h.imports++; Object.assign(h.shots, pkg.shots || {}); h.rows = RC.mergeRows(h.rows, pkg.annotations, { now: Date.now() }).rows; };
  h.pictures = async (ids) => { h.picCalls.push(ids.slice()); return new Map(ids.map((id) => [id, [{ blob: new Blob([Buffer.from("jpg-" + id)], { type: "image/jpeg" }), name: "f" }]])); };
  return h;
}

(async () => {
  const fake = createFakeShotGrid({ via: "/proxy?url=" });
  fake.add("HumanUser", { id: 7, login: "bob", name: "Bob Smith" });
  fake.add("Project", { id: 70, name: "Demo", archived: false });
  fake.add("Version", { id: 77, code: "sh010_comp_v003", project: { type: "Project", id: 70, name: "Demo" }, sg_task: { type: "Task", id: 55 }, sg_first_frame: 1001 });
  const client = SG.createClient({ site: fake.site, script: fake.script, key: fake.key, via: "/proxy?url=", fetch: fake.fetch });

  // the phone's browser sign-in (0.193, deviceSignin): the approval page handed over, the session from the approval
  // makes the client (grant_type=session_token, no sudo); a refused sign-in throws; an ended session says so
  {
    const fp = createFakeShotGrid();
    fp.add("HumanUser", { id: 7, login: "bob", name: "Bob Smith" });
    fp.add("Project", { id: 70, name: "Demo", archived: false });
    let page = "";
    const got = await SG.adapter.deviceSignin({ site: fp.site }, { fetch: fp.fetch, every: 5, onUrl: (u) => { page = u; fp.approveSignin("bob"); } });
    assert.ok(page.startsWith(fp.site + "/") && got.login === "bob" && got.session, JSON.stringify(got));
    const fetch0 = globalThis.fetch; globalThis.fetch = fp.fetch;   // (deviceClient uses the global fetch)
    try {
      const dc = SG.adapter.deviceClient({ site: fp.site, auth: "user", session: got.session, script: "sight", key: "secret" });
      assert.deepStrictEqual((await dc.projects()).map((p) => p.name), ["Demo"]);
      assert.ok(fp.log.some((l) => /access_token/.test(l)));
      await assert.rejects(SG.adapter.deviceSignin({ site: fp.site }, { fetch: fp.fetch, every: 5, onUrl: () => fp.denySignin() }), /refused or has expired/);
      assert.strictEqual(await SG.adapter.deviceSignin({ site: fp.site }, { fetch: fp.fetch, every: 5, stopped: () => true }), null);
      fp.endSessions();
      await assert.rejects(SG.adapter.deviceClient({ site: fp.site, auth: "user", session: got.session }).projects(), (e) => e.expired && /sign in again/.test(e.message));
    } finally { globalThis.fetch = fetch0; }
  }

  // wrong key
  await assert.rejects(SG.createClient({ site: fake.site, script: "sight", key: "bad", fetch: fake.fetch }).projects(), /refused/);
  assert.deepStrictEqual((await client.projects()).map((p) => p.name), ["Demo"]);
  assert.deepStrictEqual((await client.versions(70, "comp")).map((v) => v.code), ["sh010_comp_v003"]);

  const link = await SG.loadVersion(client, 77);
  assert.strictEqual(link.firstFrame, 1001);
  assert.strictEqual(link.site, "studio.shotgrid.example");

  // a note made on ShotGrid, with a reply and an annotation picture
  const sgn = fake.add("Note", { subject: "x", content: "Fix the edge", user: { type: "HumanUser", id: 7, name: "Bob Smith" }, note_links: [{ type: "Version", id: 77 }], sg_status_list: "opn", project: { type: "Project", id: 70 } });
  fake.add("Reply", { entity: { type: "Note", id: sgn.id }, content: "Agreed", user: { type: "HumanUser", id: 7, name: "Bob Smith" } });
  fake.add("Attachment", { note: sgn.id, filename: "annot_version_77.1025.png", this_file: fake.addFile("annot_version_77.1025.png", "PNGDATA") });

  const h = host([note(N1, "Too dark", { replies: [{ id: R1, text: "on it", author: "Bob Smith", created: T0 + 5 }] }), stroke(D1, N1, T0 + 1)]);
  const base = { client, link, asset: { id: "asset1", name: "sh010.mov", kind: "video" }, fps: 24, statusMap: {}, logins: { "Bob Smith": "bob" }, sudo: true,
    getRows: h.getRows, importPackage: h.importPackage, pictures: h.pictures };
  let r = await SG.sync(Object.assign({}, base, { state: {} }));
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(r.pulled.added, 1);
  assert.strictEqual(r.pushed.notes, 1);
  assert.strictEqual(r.pushed.replies, 1);
  assert.strictEqual(r.pushed.pictures, 1);
  // the pulled note: id from its ShotGrid id, text, author, reply, picture, frame 1025 → t = 1 s
  const pid = SG.idFor("studio.shotgrid.example:note:" + sgn.id);
  const pulled = h.rows.find((x) => x.id === pid);
  assert.ok(pulled, "pulled note");
  assert.strictEqual(pulled.data.text, "Fix the edge");
  assert.strictEqual(pulled.data.author, "Bob Smith");
  assert.strictEqual(pulled.data.replies[0].text, "Agreed");
  assert.strictEqual(pulled.data.shots.length, 1);
  assert.ok(h.shots[pulled.data.shots[0]].startsWith("data:image/png;base64,"));
  assert.strictEqual(pulled.data.ctx.t, 1);
  assert.deepStrictEqual(h.picCalls, [[N1]], "pictures only for the note sent from here");
  // the pushed note: ShotGrid has it with the version, task, status, subject; the row has data.sg; reply as Bob (sudo)
  const n1 = h.rows.find((x) => x.id === N1);
  assert.deepStrictEqual(n1.data.sg, { site: "studio.shotgrid.example", id: n1.data.sg.id, v: 77 });
  const sgN1 = fake.db.Note.get(n1.data.sg.id);
  assert.strictEqual(sgN1.content, "Too dark");
  assert.strictEqual(sgN1.subject, "Ann — sh010_comp_v003 · frame 1025");
  assert.deepStrictEqual(sgN1.tasks, [{ type: "Task", id: 55 }]);
  assert.strictEqual(sgN1.sg_status_list, "opn");
  const rep = [...fake.db.Reply.values()].find((x) => x.entity.id === sgN1.id);
  assert.strictEqual(rep.content, "on it");
  assert.strictEqual(rep.user.name, "Bob Smith");
  assert.strictEqual(n1.data.replies[0].sg, rep.id);
  const atts = [...fake.db.Attachment.values()].filter((a) => a.note === sgN1.id);
  assert.deepStrictEqual(atts.map((a) => a.filename), [SG.OUR_PREFIX + N1 + "-1.jpg"]);

  // second sync with nothing changed: no writes
  let state = r.state;
  fake.log.length = 0;
  r = await SG.sync(Object.assign({}, base, { state }));
  assert.deepStrictEqual(r.pulled, { added: 0, updated: 0 });
  assert.deepStrictEqual(r.pushed, { notes: 0, updated: 0, replies: 0, pictures: 0 });
  assert.ok(fake.log.every((l) => /_search|access_token/.test(l)), "only reads: " + fake.log.join(", "));
  state = r.state;

  // edits on both sides: text edited on ShotGrid, state + a drawing changed here, a new reply on ShotGrid
  sgN1.content = "Too dark (and noisy)"; sgN1.updated_at = fake.now();
  fake.add("Reply", { entity: { type: "Note", id: sgN1.id }, content: "Noise too", user: { type: "HumanUser", id: 7, name: "Bob Smith" } });
  h.rows = h.rows.map((x) => x.id === N1 ? Object.assign({}, x, { data: Object.assign({}, x.data, { status: "done", status_at: Date.now() }) })
    : x.id === D1 ? Object.assign({}, x, { updated_at: T0 + 99 }) : x);
  r = await SG.sync(Object.assign({}, base, { state }));
  assert.deepStrictEqual(r.errors, []);
  const n1b = h.rows.find((x) => x.id === N1);
  assert.strictEqual(n1b.data.text, "Too dark (and noisy)");
  assert.strictEqual(n1b.data.status, "done");
  assert.strictEqual(sgN1.sg_status_list, "clsd");
  assert.ok(n1b.data.replies.some((x) => x.text === "Noise too"));
  const atts2 = [...fake.db.Attachment.values()].filter((a) => a.note === sgN1.id);
  assert.strictEqual(atts2.length, 1, "old picture replaced");
  assert.notStrictEqual(atts2[0].id, atts[0].id);
  state = r.state;

  // a local edit of the text goes out; a state set on ShotGrid comes in
  h.rows = h.rows.map((x) => x.id === N1 ? Object.assign({}, x, { data: Object.assign({}, x.data, { text: "Darker please", edited_at: Date.now() + 5000 }) }) : x);
  const sgPulled = fake.db.Note.get(sgn.id); sgPulled.sg_status_list = "ip"; sgPulled.updated_at = fake.now();
  r = await SG.sync(Object.assign({}, base, { state }));
  assert.strictEqual(sgN1.content, "Darker please");
  assert.strictEqual(h.rows.find((x) => x.id === pid).data.status, "progress");
  state = r.state;

  // another client (the phone) holding the rows (with data.sg) but no state: no duplicates, no re-upload
  const h2 = host(JSON.parse(JSON.stringify(h.rows)));
  const notesBefore = fake.db.Note.size, attBefore = fake.db.Attachment.size;
  r = await SG.sync(Object.assign({}, base, { state: {}, getRows: h2.getRows, importPackage: h2.importPackage, pictures: h2.pictures }));
  assert.deepStrictEqual(r.errors, []);
  assert.strictEqual(fake.db.Note.size, notesBefore);
  assert.strictEqual(fake.db.Attachment.size, attBefore);
  assert.strictEqual(r.pushed.notes + r.pushed.replies + r.pushed.pictures, 0);

  // without sudo: the author goes into the subject / reply text; a site that refuses our status code still gets the note
  const fake2 = createFakeShotGrid({ noteStatuses: ["wtg"] });
  fake2.add("Project", { id: 1, name: "P" });
  fake2.add("Version", { id: 2, code: "v1", project: { type: "Project", id: 1 } });
  const c2 = SG.createClient({ site: fake2.site, script: fake2.script, key: fake2.key, fetch: fake2.fetch });
  const h3 = host([note(N2, "Hello", { ctx: null, replies: [{ id: R1, text: "yo", author: "Cid", created: T0 + 1 }] })]);
  r = await SG.sync(Object.assign({}, base, { client: c2, link: await SG.loadVersion(c2, 2), state: {}, sudo: false, getRows: h3.getRows, importPackage: h3.importPackage, pictures: h3.pictures }));
  assert.deepStrictEqual(r.errors, []);
  const nn = [...fake2.db.Note.values()][0];
  assert.strictEqual(nn.subject, "Ann — v1");
  assert.strictEqual(nn.sg_status_list, undefined);
  assert.strictEqual([...fake2.db.Reply.values()][0].content, "Cid: yo");
  // and that reply text does not come back with the prefix
  r = await SG.sync(Object.assign({}, base, { client: c2, link: await SG.loadVersion(c2, 2), state: {}, sudo: false, getRows: h3.getRows, importPackage: h3.importPackage, pictures: h3.pictures }));
  assert.strictEqual(h3.rows[0].data.replies[0].text, "yo");

  // signed in as the user (0.193): all posted as them, sudo ignored; their own notes / replies without a name (matched
  // by their ShotGrid name), anyone else's with it
  {
    const fu = createFakeShotGrid();
    fu.add("HumanUser", { id: 7, login: "bob", name: "Bob Smith" });
    fu.add("Project", { id: 1, name: "P" });
    fu.add("Version", { id: 2, code: "v1", project: { type: "Project", id: 1 } });
    const got = await SG.adapter.deviceSignin({ site: fu.site }, { fetch: fu.fetch, every: 5, onUrl: () => fu.approveSignin("bob") });
    const cu = SG.createClient({ site: fu.site, session: got.session, fetch: fu.fetch });
    const N3 = "00000000000000a3", R2 = "00000000000000e2", R3 = "00000000000000e3";
    const hu = host([note(N1, "Mine", { author: "Bob Smith", ctx: null, replies: [{ id: R2, text: "ok", author: "Cid", created: T0 + 1 }] }),
      note(N3, "Theirs", { ctx: null, replies: [{ id: R3, text: "fixed", author: "Bob Smith", created: T0 + 2 }] })]);
    r = await SG.adapter.sync(Object.assign({}, base, { client: cu, link: await SG.loadVersion(cu, 2), state: {}, getRows: hu.getRows, importPackage: hu.importPackage, pictures: hu.pictures,
      settings: { auth: "user", login: "bob", sudo: true, logins: { Ann: "ann" }, statusMap: {} } }));
    assert.deepStrictEqual(r.errors, []);
    const subj = [...fu.db.Note.values()].map((x) => [x.subject, x.user && x.user.id]).sort();
    assert.deepStrictEqual(subj, [["Ann — v1", 7], ["v1", 7]]);
    assert.deepStrictEqual([...fu.db.Reply.values()].map((x) => x.content).sort(), ["Cid: ok", "fixed"]);
  }

  // ---- review findings (0.99.0) ----
  {
    const f = createFakeShotGrid({ noteStatuses: ["rev", "fin", "wtg"], noteDefault: "wtg" });
    f.add("Project", { id: 1, name: "P" });
    f.add("Version", { id: 2, code: "v1", project: { type: "Project", id: 1 } });
    const c = SG.createClient({ site: f.site, script: f.script, key: f.key, fetch: f.fetch });
    const L = await SG.loadVersion(c, 2);
    const run = (hh, state, extra) => SG.sync(Object.assign({}, base, { client: c, link: L, state, sudo: false, getRows: hh.getRows, importPackage: hh.importPackage, pictures: hh.pictures }, extra || {}));
    // 1. a studio status we do not map is left alone (first sync and later)
    const sgRev = f.add("Note", { content: "Check", subject: "s", sg_status_list: "rev", user: { type: "HumanUser", id: 9, name: "Eve" }, note_links: [{ type: "Version", id: 2 }] });
    const hA = host([]);
    let rr = await run(hA, {});
    assert.strictEqual(sgRev.sg_status_list, "rev", "unmapped status kept");
    assert.strictEqual(rr.pushed.updated, 0);
    rr = await run(hA, rr.state);
    assert.strictEqual(sgRev.sg_status_list, "rev");
    // 2. a refused status code on update does not block the text / pictures; 11. create without a status keeps the site default as baseline
    const N3 = "00000000000000a3";
    hA.rows = hA.rows.concat([note(N3, "Mine", { ctx: null })]);
    rr = await run(hA, rr.state);
    const n3 = hA.rows.find((x) => x.id === N3), sg3 = f.db.Note.get(n3.data.sg.id);
    assert.strictEqual(sg3.sg_status_list, "wtg", "created without our code: the site default");
    let st2 = rr.state;
    rr = await run(hA, st2);
    assert.strictEqual(hA.rows.find((x) => x.id === N3).data.status, "open", "site default not taken as a change made there");
    hA.rows = hA.rows.map((x) => x.id === N3 ? Object.assign({}, x, { data: Object.assign({}, x.data, { text: "Mine v2", edited_at: Date.now(), status: "done", status_at: Date.now() }) }) : x);
    rr = await run(hA, rr.state);
    assert.strictEqual(sg3.content, "Mine v2", "text sent although the status was refused");
    assert.ok(rr.errors.some((e) => /refused the status code/.test(e)));
    // 4. a picture added on ShotGrid is pulled, not sent back; 10. removed here, it stays removed
    const ours3 = [...f.db.Attachment.values()].filter((x) => x.note === sg3.id).map((x) => x.id);
    f.add("Attachment", { note: sg3.id, filename: "ref.png", this_file: f.addFile("ref.png", "PNG2") });
    rr = await run(hA, rr.state);
    assert.strictEqual(rr.pushed.pictures, 0, "pulled picture does not trigger a re-upload");
    const shotsN3 = hA.rows.find((x) => x.id === N3).data.shots;
    assert.strictEqual(shotsN3.length, 1);
    assert.deepStrictEqual([...f.db.Attachment.values()].filter((x) => x.note === sg3.id && x.filename !== "ref.png").map((x) => x.id), ours3, "no sight-* copy of ref.png");
    hA.rows = hA.rows.map((x) => x.id === N3 ? Object.assign({}, x, { data: Object.assign({}, x.data, { shots: [], edited_at: Date.now() + 10000 }) }) : x);
    rr = await run(hA, rr.state);
    assert.strictEqual(rr.pulled.updated, 0, "removed picture not pulled again");
    assert.deepStrictEqual(hA.rows.find((x) => x.id === N3).data.shots, []);
    // 3. a sync that broke off after the create (ids never reached the rows): the note is known again by its pictures
    const N4 = "00000000000000a4";
    const hB = host([note(N4, "Lost ids", { ctx: null }), stroke("00000000000000d4", N4, T0 + 1)]);
    let fail = true;
    const brokenImport = async (p1) => { if (fail && p1.annotations.some((x) => x.id === N4 && x.data.sg)) throw new Error("tab closed"); return hB.importPackage(p1); };
    rr = await run(hB, {}, { importPackage: brokenImport });
    const before = f.db.Note.size;
    fail = false;
    rr = await run(hB, {});
    assert.strictEqual(f.db.Note.size, before, "not sent twice");
    assert.strictEqual(hB.rows.filter((x) => x.kind === "note" && x.deleted_at == null).length, f.db.Note.size, "not pulled back as a second note");
    assert.ok(hB.rows.find((x) => x.id === N4).data.sg, "ids recovered");
  }

  // first sync on a client with no state (the phone after Sight's .srev, a re-link): edits made here are kept
  {
    const f = createFakeShotGrid();
    f.add("Project", { id: 1, name: "P" });
    f.add("Version", { id: 2, code: "v1", project: { type: "Project", id: 1 } });
    const c = SG.createClient({ site: f.site, script: f.script, key: f.key, fetch: f.fetch });
    const L = await SG.loadVersion(c, 2);
    const N5 = "00000000000000a5";
    const hS = host([note(N5, "original", { ctx: null })]);
    const run = (hh, state) => SG.sync(Object.assign({}, base, { client: c, link: L, state, sudo: false, getRows: hh.getRows, importPackage: hh.importPackage, pictures: async () => new Map() }));
    await run(hS, {});
    const later = Date.now() + 60000;
    const hP = host(JSON.parse(JSON.stringify(hS.rows)).map((x) => x.id === N5 ? Object.assign({}, x, { data: Object.assign({}, x.data, { text: "edited on phone", edited_at: later, status: "done", status_at: later }) }) : x));
    const rr = await run(hP, {});
    assert.deepStrictEqual(rr.errors, []);
    const pn = hP.rows.find((x) => x.id === N5), sgn5 = f.db.Note.get(pn.data.sg.id);
    assert.deepStrictEqual([pn.data.text, pn.data.status], ["edited on phone", "done"]);
    assert.deepStrictEqual([sgn5.content, sgn5.sg_status_list], ["edited on phone", "clsd"]);
  }

  // the grid's point read: updated_at after a stamp, and retired rows on their own
  {
    const f = createFakeShotGrid();
    f.add("Project", { id: 1, name: "P" });
    f.add("Version", { id: 1, code: "old", project: { type: "Project", id: 1 }, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" });
    const gone = f.add("Version", { id: 2, code: "gone", project: { type: "Project", id: 1 }, created_at: "2026-11-02T00:00:00Z", updated_at: "2026-11-20T00:00:00Z" });
    gone.retired = true;
    f.add("Version", { id: 3, code: "fresh", project: { type: "Project", id: 1 }, created_at: "2026-11-03T00:00:00Z", updated_at: "2026-11-21T00:00:00Z" });
    const c = SG.createClient({ site: f.site, script: f.script, key: f.key, fetch: f.fetch });
    const A = SG.adapter;
    const names = (xs) => xs.map((v) => v.code);
    assert.deepStrictEqual(names(await A.browse(c, { project: 1 }, [], 1, 50)), ["fresh", "old"]);
    assert.deepStrictEqual(names(await A.browse(c, { project: 1, since: "2026-11-10T00:00:00Z" }, [], 1, 50)), ["fresh"]);
    assert.deepStrictEqual(names(await A.browseRetired(c, { project: 1, since: "2026-11-10T00:00:00Z" }, [], 1, 50)), ["gone"]);
  }

  // the tile chips' tracker half: every Note on the Versions asked, open = not the "done" code (a custom map too)
  {
    const f = createFakeShotGrid();
    f.add("Project", { id: 1, name: "P" });
    [1, 2, 3].forEach((id) => f.add("Version", { id, code: "v" + id, project: { type: "Project", id: 1 } }));
    const V = (id) => ({ type: "Version", id });
    f.add("Note", { id: 11, subject: "a", note_links: [V(1)], sg_status_list: "opn" });
    f.add("Note", { id: 12, subject: "b", note_links: [V(1), V(2)], sg_status_list: "fin" });
    f.add("Note", { id: 13, subject: "c", note_links: [V(2)], sg_status_list: "clsd" });
    f.add("Note", { id: 14, subject: "d", note_links: [V(3)] });   // (no status: open, as in Sight)
    const c = SG.createClient({ site: f.site, script: f.script, key: f.key, fetch: f.fetch });
    const A = SG.adapter;
    const plain = (m) => Object.fromEntries([...m].map(([k, v]) => [k, v.map((n) => n.key + (n.open ? "+" : "-")).sort()]));
    assert.deepStrictEqual(plain(await A.openNotes(c, [1, "2"], { settings: {} })), { 1: ["11+", "12+"], 2: ["12+", "13-"] });
    assert.deepStrictEqual(plain(await A.openNotes(c, [1, 2, 3], { settings: { statusMap: { done: "fin" } } })), { 1: ["11+", "12-"], 2: ["12-", "13+"], 3: ["14+"] });
    assert.deepStrictEqual(plain(await A.openNotes(c, [], {})), {});
    // a local note's key: data.sg first, else the sync state's
    assert.strictEqual(A.noteKey({ id: "n1", data: { sg: { site: "x", id: 12, v: 1 } } }, {}), "12");
    assert.strictEqual(A.noteKey({ id: "n1", data: {} }, { notes: { n1: { sg: 13 } } }), "13");
    assert.strictEqual(A.noteKey({ id: "n1", data: {} }, { notes: {} }), null);
    // another site's Note is not this one's: not sent here
    assert.strictEqual(A.noteKey({ id: "n1", data: { sg: { site: "other.example", id: 12, v: 1 } } }, {}, "studio.example"), null);
    assert.strictEqual(A.noteKey({ id: "n1", data: { sg: { site: "Studio.example", id: 12, v: 1 } } }, {}, "studio.example"), "12");
    // the shared count (Sight's tracker tiles and the phone's): the tracker's state wins for its notes, a note not sent
    // yet counts, a key counts once, a copy (noteKey false) never; without the tracker half, the local notes alone
    const TS = require("../app/static/trackers-core.js");
    const R = [{ key: "11", open: true }, { key: "12", open: false }];
    const loc = [
      { id: "a", open: true, data: {}, state: {} },                                   // not sent: counts
      { id: "b", open: true, data: { sg: { site: "h", id: 12 } }, state: {} },        // closed on ShotGrid: does not
      { id: "c", open: false, data: { sg: { site: "h", id: 11 } }, state: {} },       // open on ShotGrid: counted there
      { id: "d", open: true, data: {}, state: { notes: { d: { sg: 99 } } } },         // sent, unknown to this read: once
      { id: "e", open: true, data: {}, state: { notes: { e: { sg: 99 } } } },         // the same Note from another review
    ];
    assert.strictEqual(TS.openCount(A, R, loc, "h"), 1 + 1 + 1);
    assert.strictEqual(TS.openCount(A, null, loc, "h"), 3);
    assert.strictEqual(TS.openCount({ noteKey: () => false }, R, loc), 1);
    const tally = TS.reviewTally([
      { id: "n", kind: "note", data: { status: "progress" }, deleted_at: null },
      { id: "m", kind: "note", data: { status: "done" }, deleted_at: null },
      { id: "x", kind: "note", data: {}, deleted_at: 5 },
      { id: "s", kind: "stroke", data: {}, deleted_at: null },
      { id: "t", kind: "stroke", data: { note: "n" }, deleted_at: null },
      { id: "r", kind: "status", data: { state: "approved" }, deleted_at: null },
    ], { k: 1 });
    assert.deepStrictEqual([tally.notes.map((n) => n.id + (n.open ? "+" : "-")), tally.loose, tally.notes[0].state], [["n+", "m-"], 1, { k: 1 }]);
  }

  // Picture texts (captions): a block per picture under the note's text, split back on a pull, no duplicates
  {
    const fk = createFakeShotGrid({ via: "/proxy?url=" });
    fk.add("Project", { id: 70, name: "Demo", archived: false });
    fk.add("Version", { id: 78, code: "sh020_v001", project: { type: "Project", id: 70, name: "Demo" }, sg_first_frame: 1001 });
    const cl = SG.createClient({ site: fk.site, script: fk.script, key: fk.key, via: "/proxy?url=", fetch: fk.fetch });
    const lk = await SG.loadVersion(cl, 78);
    const S1 = "00000000000000f1", NC = "00000000000000c1", NP = "00000000000000c2";
    const capNote = note(NC, "Overall: too warm", { ctx: { t: 0.5, hold: 0 }, shots: [S1],
      captions: { "t:2.000": "Edge flickers", "t:0.500": "Sky too blue", ["shot:" + S1]: "Reference grade" } });
    const plain = note(NP, "No pictures here  ");   // no captions: sent as it is (trailing spaces kept)
    const hc = host([capNote, plain]);
    const bc = { client: cl, link: lk, asset: { id: "asset2", name: "sh020.mov", kind: "video" }, fps: 24, statusMap: {}, logins: {}, sudo: false,
      getRows: hc.getRows, importPackage: hc.importPackage, pictures: hc.pictures };
    let rc = await SG.sync(Object.assign({}, bc, { state: {} }));
    assert.deepStrictEqual(rc.errors, []);
    const sgC = fk.db.Note.get(hc.rows.find((x) => x.id === NC).data.sg.id);
    assert.strictEqual(sgC.content, "Overall: too warm\n\n— Frame 1013 —\nSky too blue\n\n— Frame 1049 —\nEdge flickers\n\n— Attached picture 1 —\nReference grade");
    assert.strictEqual(fk.db.Note.get(hc.rows.find((x) => x.id === NP).data.sg.id).content, "No pictures here  ");
    // a second sync changes nothing (no header doubling, no update)
    rc = await SG.sync(Object.assign({}, bc, { state: rc.state }));
    assert.deepStrictEqual([rc.pushed.updated, rc.pulled.updated], [0, 0]);
    // edited on ShotGrid: a block's text, the topic, a new frame's block (decoded by its frame) and a header that names
    // no picture (ends the block before it, stays in the text)
    // (an attached picture's block is not read back: its number differs between clients — the local text stays)
    sgC.content = "Overall: too warm, cool it\n— Frame 1099 —\nnew frame\n\n— Frame 1013 —\nSky OK now\n— Bob's list —\nkept as text\n— Attached picture 1 —\nchanged there";
    sgC.updated_at = fk.now();
    rc = await SG.sync(Object.assign({}, bc, { state: rc.state }));
    assert.deepStrictEqual(rc.errors, []);
    const dc = hc.rows.find((x) => x.id === NC).data;
    assert.strictEqual(dc.text, "Overall: too warm, cool it\n— Bob's list —\nkept as text");
    assert.deepStrictEqual(dc.captions, { "t:4.084": "new frame", "t:0.500": "Sky OK now", ["shot:" + S1]: "Reference grade" });
    // and the next sync is quiet again (the normalised content may be written once, then nothing)
    rc = await SG.sync(Object.assign({}, bc, { state: rc.state }));
    rc = await SG.sync(Object.assign({}, bc, { state: rc.state }));
    assert.deepStrictEqual([rc.pushed.updated, rc.pulled.updated], [0, 0]);
    assert.ok(!/— Frame 1013 —[\s\S]*— Frame 1013 —/.test(sgC.content));
    // a second client (the phone) with the note but without its picture texts: it takes the frame blocks, keeps out of
    // the attached picture's, and neither client writes over the other on later syncs (no ping-pong)
    // (B's copy is the note's first version: older content stamp, no picture texts, no pictures)
    const hb = host(hc.rows.map((x) => x.id === NC ? Object.assign({}, x, { data: Object.assign({}, x.data, { text: "Overall: too warm", captions: undefined, shots: [], edited_at: T0 }) }) : x));
    const bb = Object.assign({}, bc, { getRows: hb.getRows, importPackage: hb.importPackage, pictures: hb.pictures });
    let sa = rc.state, sb = {};
    const sgBefore = sgC.content;
    for (let round = 0; round < 3; round++){
      const ra = await SG.sync(Object.assign({}, bc, { state: sa })); sa = ra.state;
      const rb = await SG.sync(Object.assign({}, bb, { state: sb })); sb = rb.state;
      assert.deepStrictEqual([ra.pushed.updated, rb.pushed.updated, ra.errors, rb.errors], [0, 0, [], []], "round " + round);
      assert.strictEqual(sgC.content, sgBefore, "round " + round);
    }
    const db = hb.rows.find((x) => x.id === NC).data;
    assert.strictEqual(db.captions["t:0.500"], "Sky OK now");
    assert.ok(!/Attached picture/.test(db.text));
    // a note that arrives from ShotGrid with frame blocks gets them as picture texts
    const sgNew = fk.add("Note", { subject: "x", content: "From the phone\n\n— Frame 1025 —\nsoft focus", note_links: [{ type: "Version", id: 78 }], project: { type: "Project", id: 70 } });
    await SG.sync(Object.assign({}, bb, { state: sb }));
    const dn = hb.rows.find((x) => x.data && x.data.sg && x.data.sg.id === sgNew.id).data;
    assert.deepStrictEqual([dn.text, dn.captions], ["From the phone", { "t:1.000": "soft focus" }]);
    // 3D views are numbered as Sight numbers them (first use in the rows); a caption on a view of the note
    const v1 = { id: "v1", kind: "stroke", data: { created: 10, ctx: { vk: "kB", cam: {} } }, deleted_at: null };
    const v2 = { id: "v2", kind: "stroke", data: { created: 5, ctx: { vk: "kA", cam: {} } }, deleted_at: null };
    const n3 = note("n3", "Model", { ctx: { vk: "kB", cam: {} }, captions: { "vk:kB": "Hinge gap" } });
    const L3 = { fps: 24, first: 0, views: SG.viewNumbers([v1, v2, n3]) };
    assert.strictEqual(SG.contentOf(n3, L3), "Model\n\n— View 2 —\nHinge gap");
    // a view's block is not read back (numbers differ between clients): the local text stays, the block leaves the text
    assert.deepStrictEqual(SG.splitContent("Model\n\n— View 1 —\nedited there", n3, L3), { text: "Model", captions: { "vk:kB": "Hinge gap" } });
    // sheets numbered by sorted id, whatever the key order
    const n4 = note("n4", "", { captions: { "pg:z": "zz", "pg:a": "aa" } });
    assert.strictEqual(SG.contentOf(n4, L3), "— Sheet 1 —\naa\n\n— Sheet 2 —\nzz");
    // a client without this code took the whole content as its text: not doubled
    const n5 = note("n5", "Model\n\n— View 2 —\nHinge gap", { ctx: { vk: "kB", cam: {} }, captions: { "vk:kB": "Hinge gap" } });
    assert.strictEqual(SG.contentOf(n5, L3), "Model\n\n— View 2 —\nHinge gap");
    assert.strictEqual(SG.capsSig({ a: "x", b: "" }), SG.capsSig({ a: " x" }));
  }

  // helpers
  assert.strictEqual(SG.siteUrl("studio.shotgrid.autodesk.com/"), "https://studio.shotgrid.autodesk.com");
  assert.strictEqual(SG.siteUrl("https://x.shotgunstudio.com/api/v1.1"), "https://x.shotgunstudio.com");
  assert.strictEqual(SG.statusFrom({}, "clsd"), "done");
  assert.strictEqual(SG.statusFrom({ done: "fin" }, "fin"), "done");
  assert.strictEqual(SG.statusFrom({}, "weird"), null);
  assert.match(SG.idFor("a"), /^[0-9a-f]{16}$/);
  assert.notStrictEqual(SG.idFor("a"), SG.idFor("b"));
  assert.strictEqual(SG.linkedVersionOf(h.rows, "studio.shotgrid.example"), 77);

  // tracker web pages: the link line (Version, its entity, project) and note authors (HumanUser by name or login)
  {
    const A = globalThis.SightTrackerAdapters.find((a) => a.id === "shotgrid");
    const pages = A.linkPages({ site: "studio.example.com", version: { id: 77, code: "v3" }, entity: { type: "Shot", id: 5, name: "sh010" }, project: { id: 70, name: "Demo" } });
    assert.deepStrictEqual(pages.map((p) => [p.kind, p.label, p.url]), [
      ["media", "v3", "https://studio.example.com/detail/Version/77"],
      ["entity", "sh010", "https://studio.example.com/detail/Shot/5"],
      ["project", "Demo", "https://studio.example.com/detail/Project/70"]]);
    assert.strictEqual(A.linkPages({ site: "s.example.com", version: { id: 1 }, entity: { type: "Asset", id: 2 } })[1].label, "Asset #2");
    assert.deepStrictEqual(A.linkPages(null), []);
    const up = await A.userPages(client, ["Bob Smith", "bob", "Nobody", ""]);
    const base = SG.siteUrl(client.host);
    assert.strictEqual(up.get("Bob Smith"), base + "/detail/HumanUser/7");
    assert.strictEqual(up.get("bob"), base + "/detail/HumanUser/7");
    assert.ok(!up.has("Nobody"));
  }
  console.log("sg_unit: ok");
})().catch((e) => { console.error(e); process.exit(1); });
