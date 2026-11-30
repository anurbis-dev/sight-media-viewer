// R0f (docs/PLAN-coreline.md): the permissions hook. host.can(cap) → boolean for "write", "noteState" and
// "reviewState"; no hook or an undefined answer = allowed (Sight passes none: the R0-0 tests stay unchanged), a throw =
// refused, and host calls annotator.refreshCaps() when its answers change. On tests/r0a_host.html?caps=1 (host.can
// answers window.__caps[cap]), desktop and a touch screen (a tablet: the fake host's
// picture is a fixed 800 px, which a phone's layout would put under the panel):
//   - every capability allowed: the panel's edit / reply / delete / state buttons and the review state are there;
//   - "write" off (refreshCaps): drawing cannot be turned on (a toast), the panel is read-only (no edit / reply /
//     delete, no composer, a double-click edits nothing), picking a note still works, a note's state still changes;
//     an open editor is refused; and with the hook flipped WITHOUT refreshCaps every path refuses on its own: a stroke,
//     undo, Delete, a select-tool drag, paste, a reply typed in the panel — no row is written, the drawings stay;
//   - "noteState" off: the state switches are disabled, a forced click and an undo of a state change are refused;
//   - "reviewState" off: the review state buttons are disabled, a forced click calls no store;
//   - a throwing hook refuses; refreshCaps with every answer back gives every control back and they write again.
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("./r0_lib.cjs");

const HOST_HTML = fs.readFileSync(path.join(__dirname, "r0a_host.html"), "utf8");
const AID = "fake-asset-1";
const NOTE = "00000000000000c1", DRAW = "00000000000000c2", REPLY = "r1";

L.run(async (cfg, t) => {
  const b = await t.browser();

  async function open(ctxOpts, label){
    const ctx = await b.newContext(ctxOpts);
    await ctx.route(cfg.base + "/__r0a/host.html*", (r) => r.fulfill({ status: 200, contentType: "text/html", body: HOST_HTML }));
    const p = await ctx.newPage();
    t.watch(p, label);
    await p.goto(cfg.base + "/__r0a/host.html?caps=1");
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
    // A note with a reply and a drawing of its own, then the file opened again so they load.
    await p.evaluate(({ AID, NOTE, DRAW, REPLY }) => {
      const now = Date.now();
      window.__rows.set(NOTE, { id: NOTE, scope: "asset", target_asset_id: AID, kind: "note", z_index: 0, created_at: now, updated_at: now,
        data: { text: "the note", status: "open", author: "Someone", created: now, replies: [{ id: REPLY, text: "a reply", author: "Someone", created: now }] } });
      window.__rows.set(DRAW, { id: DRAW, scope: "asset", target_asset_id: AID, kind: "stroke", shape_kind: "brush", z_index: 1, created_at: now, updated_at: now,
        x: 100, y: 100, w: 100, h: 100, data: { pts: [100, 100, 0.5, 200, 200, 0.5], color: "#ff0000", size: 6 } });
      window.A.setAsset({ id: AID, kind: "image", ext: ".png", name: "fake.png", width: 800, height: 500 });
      window.A.bind2d({ wrap: document.getElementById("wrap"), media: document.getElementById("pic"), isVid: false, geom: () => ({ x0: 0, y0: 0, s: 1, w: 800, h: 500 }) });
    }, { AID, NOTE, DRAW, REPLY });
    await p.waitForSelector(`#light .an-panel .an-note[data-id="${NOTE}"]`);
    return p;
  }
  const caps = (p, c, refresh = true) => p.evaluate(([c, r]) => { window.__caps = c; if (r) window.A.refreshCaps(); }, [c, refresh]);
  const writes = (p) => p.evaluate(() => window.__log.filter((x) => x.m === "writeRow").length);
  const states = (p) => p.evaluate(() => window.__log.filter((x) => x.m === "setReviewState").length);
  // the refusal toast (the annotator's own, in #light): cleared, then read
  const clearToast = (p) => p.evaluate(() => { const el = document.querySelector("#light .an-toast"); if (el) el.textContent = ""; });
  const toasted = (p) => p.evaluate(() => document.querySelector("#light .an-toast")?.textContent === "You do not have permission to change this");
  const has = (p, sel) => p.evaluate((sel) => !!document.querySelector(sel), sel);
  const settle = (p) => p.waitForTimeout(700);   // (row writes are debounced up to 600 ms)
  const row = (p, id) => p.evaluate((id) => structuredClone(window.__rows.get(id) || null), id);
  const items = (p) => p.evaluate(() => window.A.drawList().items.length);
  const panelButtons = (p) => p.evaluate(() => {
    const q = (s) => document.querySelectorAll(`#light .an-panel .an-list ${s}`);
    const rs = [...document.querySelectorAll("#light .an-panel [data-rs]")];
    return {
      edit: q("[data-edit]").length, reply: q("[data-reply]").length, del: q("[data-del]").length, rdel: q("[data-rdel]").length,
      stateOff: [...q("[data-done], [data-prog]")].filter((x) => x.disabled).length, state: q("[data-done], [data-prog]").length,
      rsOff: rs.filter((x) => x.disabled).length, rs: rs.length,
    };
  });

  for (const touch of [false, true]){
    const tag = touch ? "touch" : "desktop";
    const p = await open(touch ? { viewport: { width: 1280, height: 800 }, hasTouch: true } : { viewport: { width: 1400, height: 900 } }, tag);
    // a note's buttons show on hover or on the picked note: the note is picked first
    const tap = async (sel) => {
      if (sel.includes(".an-note[") && !(await has(p, `#light .an-note.on[data-id="${NOTE}"]`))) await (touch ? p.tap : p.click).call(p, `#light .an-note[data-id="${NOTE}"] .an-nt`);
      await (touch ? p.tap(sel) : p.click(sel));
    };

    // ---- no answer: everything allowed ---------------------------------------------------------------------------
    t.eq(`${tag}: no answer = every capability`, await p.evaluate(() => ["write", "noteState", "reviewState"].map((c) => window.A.can(c))), [true, true, true]);
    t.eq(`${tag}: no answer = every panel control`, await panelButtons(p), { edit: 1, reply: 1, del: 1, rdel: 1, stateOff: 0, state: 2, rsOff: 0, rs: 4 });

    // ---- write off --------------------------------------------------------------------------------------------------
    await caps(p, { write: false });
    t.eq(`${tag}: write off: can()`, await p.evaluate(() => [window.A.can("write"), window.A.can("noteState")]), [false, true]);
    t.eq(`${tag}: write off: the panel is read-only`, await panelButtons(p), { edit: 0, reply: 0, del: 0, rdel: 0, stateOff: 0, state: 2, rsOff: 0, rs: 4 });
    await clearToast(p);
    t.eq(`${tag}: write off: drawing cannot be turned on`, await p.evaluate(() => [window.A.toggle(true), window.A.isOn()]), [false, false]);
    t.ok(`${tag}: …and says why`, await toasted(p));
    let w0 = await writes(p);
    await p.dblclick(`#light .an-note[data-id="${NOTE}"] .an-nt`);
    t.ok(`${tag}: write off: a double-click opens no editor`, !(await has(p, "#light .an-panel .an-nedit")));
    t.ok(`${tag}: write off: a note can still be picked`, await has(p, `#light .an-note.on[data-id="${NOTE}"]`));
    await tap(`#light .an-note[data-id="${NOTE}"] [data-done]`);
    await settle(p);
    t.eq(`${tag}: write off: the note's state still changes (noteState)`, (await row(p, NOTE))?.data.status, "done");
    t.ok(`${tag}: …written`, (await writes(p)) > w0);
    // the state back to open (allowed), for the checks below
    await tap(`#light .an-note[data-id="${NOTE}"] [data-done]`);
    await settle(p);

    // ---- write flipped while drawing, with and without refreshCaps ------------------------------------------------
    await caps(p, {});
    t.ok(`${tag}: write back: drawing turns on`, await p.evaluate(() => window.A.toggle(true)));
    t.eq(`${tag}: write back: the panel's controls are back`, await panelButtons(p), { edit: 1, reply: 1, del: 1, rdel: 1, stateOff: 0, state: 2, rsOff: 0, rs: 4 });
    if (!touch){
      // a stroke, then the hook says no without refreshCaps: every path refuses by itself
      await p.mouse.move(400, 300); await p.mouse.down();
      for (let i = 1; i <= 6; i++) await p.mouse.move(400 + i * 15, 300 + i * 8);
      await p.mouse.up();
      await settle(p);
      const n0 = await items(p);
      t.eq(`${tag}: a stroke drawn while allowed`, n0, 2);
      await caps(p, { write: false }, false);
      w0 = await writes(p);
      await p.mouse.move(400, 100); await p.mouse.down();
      for (let i = 1; i <= 6; i++) await p.mouse.move(400 + i * 15, 100 + i * 8);
      await p.mouse.up();
      await p.keyboard.press("Control+z");
      await p.keyboard.press("Control+a");
      await p.keyboard.press("Delete");
      await p.keyboard.press("Control+c");
      await p.keyboard.press("Control+v");
      await p.keyboard.press("Control+d");
      // the select tool: drag the first drawing
      await p.keyboard.press("v");
      await p.mouse.move(150, 150); await p.mouse.down();
      for (let i = 1; i <= 6; i++) await p.mouse.move(150 + i * 10, 150);
      t.eq(`${tag}: …the drag moves the drawing live`, await p.evaluate((id) => window.A.drawList().items.find((x) => x.id === id)?.data.pts[0], DRAW), 160);
      await p.mouse.up();
      await settle(p);
      t.eq(`${tag}: hook says no (no refreshCaps): a stroke, undo, Delete, paste, duplicate, a drag write nothing`, await writes(p) - w0, 0);
      t.eq(`${tag}: …and the drawings are as they were`, await items(p), n0);
      t.eq(`${tag}: …the dragged drawing is back in place`, await p.evaluate((id) => window.A.drawList().items.find((x) => x.id === id)?.data.pts.slice(0, 2), DRAW), [100, 100]);
      await p.keyboard.press("Escape");   // (drop the selection)
      // a note typed in the composer, the hook says no before Enter: no row, the words stay
      await caps(p, {});
      await p.fill("#light .an-panel .an-input", "a note not allowed");
      await caps(p, { write: false }, false);
      w0 = await writes(p);
      await p.press("#light .an-panel .an-input", "Enter");
      await settle(p);
      t.eq(`${tag}: hook says no: a typed note is refused, its words stay in the composer`, [await writes(p) - w0, await p.inputValue("#light .an-panel .an-input")], [0, "a note not allowed"]);
      await p.fill("#light .an-panel .an-input", "");
      // another file opened while drawing, the hook says no: drawing ends
      await p.evaluate(() => { window.A.setAsset({ id: "fake-asset-1", kind: "image", ext: ".png", name: "fake.png", width: 800, height: 500 }); window.A.bind2d({ wrap: document.getElementById("wrap"), media: document.getElementById("pic"), isVid: false, geom: () => ({ x0: 0, y0: 0, s: 1, w: 800, h: 500 }) }); });
      t.ok(`${tag}: hook says no: opening a file leaves drawing`, !(await p.evaluate(() => window.A.isOn())));
      await p.waitForSelector(`#light .an-panel .an-note[data-id="${NOTE}"]`);
      await caps(p, {});   // (the panel was repainted read-only meanwhile: the host calls refreshCaps)
      await p.evaluate(() => window.A.toggle(true));
    }
    // an editor open in the panel when write goes: refused
    await tap(`#light .an-note[data-id="${NOTE}"] [data-reply]`);
    await p.fill("#light .an-panel .an-redit", "not allowed");
    w0 = await writes(p);
    await caps(p, { write: false });
    await settle(p);
    t.ok(`${tag}: refreshCaps leaves drawing`, !(await p.evaluate(() => window.A.isOn())));
    t.ok(`${tag}: an open reply editor is refused`, !((await row(p, NOTE))?.data.replies || []).some((r) => r.text === "not allowed") && (await writes(p)) === w0);

    // ---- noteState off ----------------------------------------------------------------------------------------------
    await caps(p, {});
    await p.evaluate(() => window.A.toggle(true));
    await tap(`#light .an-note[data-id="${NOTE}"] [data-prog]`);   // a state change on the undo stack
    await settle(p);
    t.eq(`${tag}: noteState on: In progress`, (await row(p, NOTE))?.data.status, "progress");
    await caps(p, { noteState: false });
    t.eq(`${tag}: noteState off: the switches are disabled`, (await panelButtons(p)).stateOff, 2);
    w0 = await writes(p);
    await p.evaluate((id) => { const x = document.querySelector(`#light .an-note[data-id="${id}"] [data-done]`); x.disabled = false; x.click(); }, NOTE);
    if (!touch){ await p.evaluate(() => document.activeElement?.blur?.()); await p.keyboard.press("Control+z"); }
    await settle(p);
    t.eq(`${tag}: noteState off: a forced click${touch ? "" : " and an undo of the state"} are refused`, [(await row(p, NOTE))?.data.status, (await writes(p)) - w0], ["progress", 0]);
    t.eq(`${tag}: noteState off: drawing and the rest still allowed`, (await panelButtons(p)).edit, 1);

    // ---- reviewState off --------------------------------------------------------------------------------------------
    await caps(p, { reviewState: false });
    t.eq(`${tag}: reviewState off: the review state is disabled`, (await panelButtons(p)).rsOff, 4);
    const s0 = await states(p);
    await p.evaluate(() => { const x = document.querySelector('#light .an-panel [data-rs="approved"]'); x.disabled = false; x.click(); });
    await p.waitForTimeout(100);
    t.eq(`${tag}: reviewState off: a forced click calls no store`, (await states(p)) - s0, 0);

    // ---- a throwing hook: refused --------------------------------------------------------------------------------------
    await caps(p, { write: "throw" });
    t.eq(`${tag}: a throwing hook refuses`, await p.evaluate(() => [window.A.can("write"), window.A.isOn()]), [false, false]);
    t.eq(`${tag}: …the panel is read-only`, (await panelButtons(p)).edit, 0);

    // ---- every answer back --------------------------------------------------------------------------------------------
    await caps(p, {});
    t.eq(`${tag}: refreshCaps with every answer back: every control`, await panelButtons(p), { edit: 1, reply: 1, del: 1, rdel: 1, stateOff: 0, state: 2, rsOff: 0, rs: 4 });
    await tap('#light .an-panel [data-rs="approved"]');
    await p.waitForTimeout(100);
    t.ok(`${tag}: …the review state writes again`, (await states(p)) > s0);
    await tap(`#light .an-note[data-id="${NOTE}"] [data-reply]`);
    await p.fill("#light .an-panel .an-redit", "allowed again");
    await p.press("#light .an-panel .an-redit", "Enter");
    await settle(p);
    t.ok(`${tag}: …a reply writes again`, ((await row(p, NOTE))?.data.replies || []).some((r) => r.text === "allowed again"));
    t.ok(`${tag}: …drawing turns on again`, await p.evaluate(() => window.A.toggle(true)));
    await p.context().close();
  }
});
