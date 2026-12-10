// Board menu (sidebar row / empty canvas) with its Canvas submenu, Save / Save as / Load through the folder browser,
// the unsaved dot, and a dropped .scnv that is a copy of a board already here (0.186.0, ARCHITECTURE.md "Board file").
//   node tests/board_file_menu_e2e.cjs http://127.0.0.1:PORT C:/abs/empty/folder
// Use a server on a throwaway SIGHT_HOME: it creates boards and deletes them after.
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const BASE = process.argv[2];
const DIR = path.resolve(process.argv[3]);
const CHANNEL = process.env.SIGHT_PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "");

(async () => {
  const b = await chromium.launch(CHANNEL ? { channel: CHANNEL } : {});
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const api = (url, method = "GET", body) => p.evaluate(async ([url, method, body]) => {
    const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw new Error(url + " " + r.status + " " + await r.text());
    return r.json();
  }, [url, method, body]);
  const made = [];
  // (polled from here: page.waitForFunction takes an async predicate's Promise as truthy at once)
  const until = async (fn, what, ms = 5000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await p.waitForTimeout(100)) if (await fn()) return;
    throw new Error("timed out: " + what);
  };
  const rowsOf = async (id) => (await api(`/api/annotations?board_id=${id}`)).length;
  const boardOf = async (id) => (await api("/api/boards")).find((x) => x.id === id);
  try {
    await p.goto(BASE);
    await p.waitForSelector("#userBtn");
    const bd = await api("/api/boards", "POST", { name: "E2E canvas" });
    made.push(bd.id);
    const f1 = path.join(DIR, "first.scnv");
    await api(`/api/boards/${bd.id}/save`, "POST", { path: f1 });
    assert.ok(fs.existsSync(f1));
    await p.reload();
    await p.waitForSelector(`.board-row[data-bid="${bd.id}"]`);
    const row = p.locator(`.board-row[data-bid="${bd.id}"]`);
    assert.strictEqual(await row.locator(".board-dirty").count(), 0, "saved: no dot");
    await row.click();
    await p.waitForSelector(".canvas-viewport, #canvasView", { timeout: 5000 }).catch(() => {});

    // An edit of a bound board: the dot comes (board-file event), without a reload.
    await api("/api/annotations", "POST", { scope: "board", board_id: bd.id, kind: "stroke", data: {} });
    await row.locator(".board-dirty").waitFor({ timeout: 3000 });

    // Row menu → hover Canvas: the submenu opens beside it, the menu stays.
    await row.click({ button: "right" });
    const menu = p.locator("#ctx"), sub = p.locator("#ctxSub");
    await menu.waitFor();
    assert.deepStrictEqual(await menu.locator("button").allInnerTexts(), ["Change icon…", "Canvas"]);
    await menu.locator('[data-sub="file"]').hover();
    await sub.waitFor();
    assert.ok(await menu.isVisible(), "menu stays open with its submenu");
    assert.match(await sub.locator(".ctx-note").innerText(), /first\.scnv · unsaved changes/);
    assert.deepStrictEqual(await sub.locator("button").allInnerTexts(), ["Save", "Save as…", "Load…"]);
    assert.ok(!(await sub.locator('[data-act="save"]').isDisabled()));
    const mb = await menu.boundingBox(), sb = await sub.boundingBox();
    assert.ok(sb.x >= mb.x + mb.width - 12, "submenu right of the menu");
    // Into the submenu and back onto another item of the menu: the submenu closes, the menu does not.
    await sub.locator('[data-act="saveas"]').hover();
    assert.ok(await sub.isVisible());
    await menu.locator('[data-act="icon"]').hover();
    await p.waitForTimeout(400);
    assert.ok(await sub.isHidden(), "submenu closed by another item");
    assert.ok(await menu.isVisible(), "menu still open");
    // Save: the dot goes.
    await menu.locator('[data-sub="file"]').hover();
    await sub.locator('[data-act="save"]').click();
    await p.waitForFunction((id) => !document.querySelector(`.board-row[data-bid="${id}"] .board-dirty`), bd.id, { timeout: 3000 });
    assert.ok(await menu.isHidden() && await sub.isHidden());
    const saved1 = JSON.parse(fs.readFileSync(f1, "utf-8"));
    assert.strictEqual(saved1.annotations.length, 1);

    // Empty canvas right-click: the same board menu.
    const vp = p.locator(".cview, .canvas-viewport").first();
    const box = await p.evaluate(() => { const r = document.querySelector("#mainBody")?.getBoundingClientRect(); return r && { x: r.right - 60, y: r.bottom - 60 }; });
    await p.mouse.click(box.x, box.y, { button: "right" });
    await menu.waitFor();
    assert.deepStrictEqual(await menu.locator("button").allInnerTexts(), ["Change icon…", "Canvas"], "empty canvas opens the board menu");

    // Save as: the folder browser opens in the bound file's folder, lists the canvas file, saves under a new name.
    await menu.locator('[data-sub="file"]').hover();
    await sub.locator('[data-act="saveas"]').click();
    await p.locator("#fbOverlay").waitFor();
    assert.strictEqual(await p.locator("#fbOverlay .fb-title").innerText(), "Save canvas");
    assert.ok(await p.locator("#fbTabs").isHidden());
    await p.locator('.fb-file:has-text("first.scnv")').waitFor();
    await p.locator("#fbName").fill("second");
    await p.locator("#fbSelect").click();
    const f2 = path.join(DIR, "second.scnv");
    await p.waitForFunction(() => document.getElementById("fbOverlay").hidden);
    for (let i = 0; i < 30 && !fs.existsSync(f2); i++) await p.waitForTimeout(100);
    assert.ok(fs.existsSync(f2), "Save as wrote second.scnv");
    const after = (await api("/api/boards")).find((x) => x.id === bd.id);
    assert.strictEqual(path.resolve(after.file_path), f2);

    // Load first.scnv into the board, after the warning; first make the board differ (2 rows).
    await api("/api/annotations", "POST", { scope: "board", board_id: bd.id, kind: "stroke", data: {} });
    await row.click({ button: "right" });
    await menu.locator('[data-sub="file"]').hover();
    await sub.locator('[data-act="load"]').click();
    assert.strictEqual(await p.locator("#fbOverlay .fb-title").innerText(), "Load canvas");
    assert.ok(await p.locator("#fbSelect").isDisabled(), "Load needs a picked file");
    await p.locator('.fb-file:has-text("first.scnv")').click();
    await p.locator("#fbSelect").click();
    await p.locator(".ask-overlay").waitFor();
    assert.match(await p.locator(".ask-overlay").innerText(), /Replace this canvas\?/);
    await p.locator('.ask-overlay [data-act="load"]').click();
    await until(async () => (await boardOf(bd.id))?.file_path?.endsWith("first.scnv"), "Load binds first.scnv");
    assert.strictEqual(await rowsOf(bd.id), 1);
    const loaded = (await api("/api/boards")).find((x) => x.id === bd.id);
    assert.strictEqual(path.resolve(loaded.file_path), f1);
    assert.strictEqual(loaded.file_dirty, 0);

    // A dropped copy of this board: asked; "Make a copy" adds one right after it, unbound.
    const drop = (name) => p.evaluate(async ([name, text]) => {
      const dt = new DataTransfer();
      dt.items.add(new File([text], name, { type: "" }));
      window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, [name, fs.readFileSync(f1, "utf-8")]);
    await drop("first.scnv");
    await p.locator(".ask-overlay").waitFor();
    assert.match(await p.locator(".ask-overlay").innerText(), /already here/);
    await p.locator('.ask-overlay [data-act="copy"]').click();
    await until(async () => (await api("/api/boards")).length === 2, "a copy board");
    const list = await api("/api/boards");
    made.push(...list.map((x) => x.id).filter((id) => !made.includes(id)));
    assert.strictEqual(list[1].name, "E2E canvas (copy)");
    assert.strictEqual(list[1].file_path, null);
    // …"Update canvas" replaces the board in place (no new board).
    await api("/api/annotations", "POST", { scope: "board", board_id: bd.id, kind: "stroke", data: {} });
    await drop("first.scnv");
    await p.locator(".ask-overlay").waitFor();
    await p.locator('.ask-overlay [data-act="update"]').click();
    await until(async () => (await rowsOf(bd.id)) === 1, "update replaces the rows");
    await p.waitForTimeout(300);
    assert.strictEqual((await api("/api/boards")).length, 2);
    const upd = (await api("/api/boards")).find((x) => x.id === bd.id);
    assert.strictEqual(upd.file_dirty, 0, "updated from a file of the bound name: still saved");
    console.log("board_file_menu_e2e: ok");
  } finally {
    for (const id of made) await api(`/api/boards/${id}`, "DELETE").catch(() => {});
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
