// The Canvas header's +: a menu New Canvas / Load Canvas… (0.187.0, ARCHITECTURE.md "Board file").
//   node tests/board_new_menu_e2e.cjs http://127.0.0.1:PORT C:/abs/empty/folder
// Use a server on a throwaway SIGHT_HOME: it creates boards and deletes them after.
"use strict";
const assert = require("assert");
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
  const until = async (fn, what, ms = 5000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await p.waitForTimeout(100)) if (await fn()) return;
    throw new Error("timed out: " + what);
  };
  const boards = () => api("/api/boards");
  const made = new Set();
  let had = null;   // (boards there before: never deleted)
  const track = async () => (await boards()).forEach((x) => { if (had && !had.has(x.id)) made.add(x.id); });
  try {
    await p.goto(BASE);
    await p.waitForSelector("#userBtn");
    had = new Set((await boards()).map((x) => x.id));
    const before = had.size;
    const add = p.locator(".nav-canvas .sec-add");
    const menu = p.locator("#ctx");
    const openMenu = async () => { await add.click(); await menu.waitFor(); };

    // + opens the menu below it; New Canvas makes and opens an empty board.
    await openMenu();
    assert.deepStrictEqual(await menu.locator("button").allInnerTexts(), ["New Canvas", "Load Canvas…"]);
    const ab = await add.boundingBox(), mb = await menu.boundingBox();
    assert.ok(mb.y >= ab.y + ab.height - 2, "menu below the +");
    await menu.locator('[data-act="new"]').click();
    await until(async () => (await boards()).length === before + 1, "New Canvas adds a board");
    await track();
    assert.ok(await menu.isHidden());

    // A tap outside closes the menu.
    await openMenu();
    await p.mouse.click(900, 600);
    assert.ok(await menu.isHidden(), "closed by a press outside");

    // + › Load Canvas… of a file that is a saved copy of a board here: the drop's question; Cancel adds nothing.
    // (the folder browser opens in the folder of a bound board, then in the last one it showed)
    const src = await api("/api/boards", "POST", { name: "E2E load me" });
    made.add(src.id);
    const f1 = path.join(DIR, "loadme.scnv");
    await api(`/api/boards/${src.id}/save`, "POST", { path: f1 });
    await p.reload();
    await p.waitForSelector("#userBtn");
    const pickF1 = async () => {
      await openMenu();
      await menu.locator('[data-act="load"]').click();
      await p.locator("#fbOverlay").waitFor();
      assert.strictEqual(await p.locator("#fbOverlay .fb-title").innerText(), "Load canvas");
      await p.locator('.fb-file:has-text("loadme.scnv")').click();
      await p.locator("#fbSelect").click();
    };
    const n0 = (await boards()).length;
    await pickF1();
    await p.locator(".ask-overlay").waitFor();
    assert.match(await p.locator(".ask-overlay").innerText(), /already here/);
    await p.locator('.ask-overlay [data-act="cancel"]').click();
    await p.waitForTimeout(300);
    assert.strictEqual((await boards()).length, n0, "Cancel adds nothing");

    // With that board gone, the file loads as a new board, bound to it and opened.
    await api(`/api/boards/${src.id}`, "DELETE");   // (no reload: the browser keeps its last folder)
    await pickF1();
    await until(async () => (await boards()).length === n0, "Load Canvas adds a board");
    await track();
    const nb = (await boards()).find((x) => x.file_path && path.resolve(x.file_path) === f1);
    assert.ok(nb, "the new board is bound to the file");
    assert.strictEqual(nb.file_dirty, 0);
    await until(async () => (await p.locator(`.board-row[data-bid="${nb.id}"]`).getAttribute("class") || "").match(/\bon\b/), "the loaded board is opened");

    // A path that is not a canvas file: refused by the server.
    const bad = await p.evaluate(async () => (await fetch("/api/boards/file?path=" + encodeURIComponent("Z:/nope/none.scnv"))).status);
    assert.strictEqual(bad, 400);
    console.log("board_new_menu_e2e: ok");
  } finally {
    await track().catch(() => {});
    for (const id of made) await api(`/api/boards/${id}`, "DELETE").catch(() => {});
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
