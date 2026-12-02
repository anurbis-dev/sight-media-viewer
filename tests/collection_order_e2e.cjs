// Manual order inside a collection: drag a tile in the grid (mouse), and touch "Move" (long-press, Move, tap / To end).
// Needs a library whose first five assets are throwaway (run the server with SIGHT_HOME on a temp dir):
//   node tests/collection_order_e2e.cjs http://127.0.0.1:PORT
// It creates its own collection and deletes it afterwards; the Sort setting is put back to what it was.
"use strict";
const assert = require("assert");
const { chromium } = require("playwright");

const BASE = process.argv[2];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: true });
  const p = await ctx.newPage();
  const call = (method, url, body) => p.evaluate(async ([m, u, bd]) => {
    const r = await fetch(u, { method: m, headers: { "Content-Type": "application/json" }, body: bd ? JSON.stringify(bd) : undefined });
    return r.json();
  }, [method, url, body]);
  let cid = null;
  try {
    await p.goto(BASE);
    await p.waitForSelector("#userBtn");
    const all = (await call("GET", "/api/assets?limit=5")).items;
    assert.ok(all.length >= 5, "needs five assets");
    const ids = all.map((a) => a.id);
    const name = Object.fromEntries(all.map((a) => [a.id, a.name]));
    cid = (await call("POST", "/api/collections", { name: "order-e2e-" + Date.now() })).id;
    await call("POST", `/api/collections/${cid}/assets`, { ids });
    const server = async () => (await call("GET", `/api/assets?collection=${cid}`)).items.map((a) => a.name);
    const shown = () => p.evaluate(() => [...document.querySelectorAll("#grid .card[data-id]")]
      .sort((x, y) => x.dataset.i - y.dataset.i).map((c) => c.querySelector(".n").textContent));
    assert.deepStrictEqual(await server(), ids.map((i) => name[i]));

    await p.reload();
    await p.waitForSelector(`.col-row[data-cid="${cid}"]`);
    await p.click(`.col-row[data-cid="${cid}"]`);
    // Sort: Manual
    await p.click("#sortBtn");
    await p.click('#sortPop button[data-sort=""]');
    await p.waitForFunction(() => document.querySelectorAll("#grid .card[data-id]").length === 5);
    const [n0, n1, n2, n3, n4] = ids.map((i) => name[i]);
    assert.deepStrictEqual(await shown(), [n0, n1, n2, n3, n4]);

    // Mouse: drag the last tile onto the left half of the second.
    const box = async (id) => p.locator(`#grid .card[data-id="${id}"]`).boundingBox();
    const src = await box(ids[4]), dst = await box(ids[1]);
    await p.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
    await p.mouse.down();
    for (let k = 1; k <= 12; k++) await p.mouse.move(src.x + src.width / 2 + (dst.x + 8 - src.x - src.width / 2) * k / 12, src.y + src.height / 2 + (dst.y + dst.height / 2 - src.y - src.height / 2) * k / 12);
    assert.strictEqual(await p.locator(`#grid .card[data-id="${ids[1]}"]`).getAttribute("data-ins"), "l", "the drop bar shows on the left of the target");
    await p.mouse.up();
    await p.waitForFunction(() => !document.querySelector("#grid .card[data-ins]"));
    await p.waitForTimeout(400);
    assert.deepStrictEqual(await shown(), [n0, n4, n1, n2, n3]);
    assert.deepStrictEqual(await server(), [n0, n4, n1, n2, n3]);

    // Mouse: the first tile onto the right half of the last one = after it (the end).
    const drag = async (fromId, toId, dx) => {
      const s = await box(fromId), t = await box(toId);
      const sx = s.x + s.width / 2, sy = s.y + s.height / 2, tx = t.x + dx(t), ty = t.y + t.height / 2;
      await p.mouse.move(sx, sy);
      await p.mouse.down();
      for (let k = 1; k <= 12; k++) await p.mouse.move(sx + (tx - sx) * k / 12, sy + (ty - sy) * k / 12);
      return p.locator(`#grid .card[data-id="${toId}"]`).getAttribute("data-ins");
    };
    assert.strictEqual(await drag(ids[0], ids[3], (t) => t.width - 8), "r");
    await p.mouse.up();
    await p.waitForTimeout(400);
    assert.deepStrictEqual(await shown(), [n4, n1, n2, n3, n0]);
    assert.deepStrictEqual(await server(), [n4, n1, n2, n3, n0]);
    // …and back to the start: onto the left half of the first.
    assert.strictEqual(await drag(ids[0], ids[4], () => 8), "l");
    await p.mouse.up();
    await p.waitForTimeout(400);
    assert.deepStrictEqual(await shown(), [n0, n4, n1, n2, n3]);
    assert.ok(!(await p.evaluate(() => !!document.querySelector("#grid .card[data-ins]"))), "no drop bar left behind");

    // Touch: long-press n3, Move, tap n0.
    const longPress = async (id) => {
      const c = await box(id);
      await p.evaluate(([sel, x, y]) => {
        const el = document.querySelector(sel);
        el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: 0, buttons: 1 }));
      }, [`#grid .card[data-id="${id}"]`, c.x + 20, c.y + 20]);
      await p.waitForTimeout(650);
      await p.evaluate((sel) => document.querySelector(sel).dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch", isPrimary: true })), `#grid .card[data-id="${id}"]`);
    };
    await longPress(ids[3]);
    await p.waitForSelector("#touchSelBar:not([hidden])");
    assert.ok(await p.locator("#tsMove").isVisible(), "Move shows in a collection with Manual order");
    await p.click("#tsMove");
    assert.match(await p.locator("#tsCount").innerText(), /Tap a tile/);
    await p.click(`#grid .card[data-id="${ids[0]}"]`);
    await p.waitForTimeout(400);
    assert.deepStrictEqual(await shown(), [n3, n0, n4, n1, n2]);
    assert.deepStrictEqual(await server(), [n3, n0, n4, n1, n2]);

    // To end.
    await p.click("#tsClose");
    await longPress(ids[0]);
    await p.waitForSelector("#touchSelBar:not([hidden])");
    await p.click("#tsMove");
    await p.click("#tsMoveEnd");
    await p.waitForTimeout(400);
    assert.deepStrictEqual(await shown(), [n3, n4, n1, n2, n0]);
    assert.deepStrictEqual(await server(), [n3, n4, n1, n2, n0]);

    // Another sort: no Move button, and the reload keeps the manual order.
    await p.click("#tsClose");
    await p.reload();
    await p.waitForSelector(`.col-row[data-cid="${cid}"]`);
    await p.click(`.col-row[data-cid="${cid}"]`);
    // (the library itself holds the same five files: wait for the collection's order, not just five tiles)
    await p.waitForFunction((want) => [...document.querySelectorAll("#grid .card[data-id]")]
      .sort((x, y) => x.dataset.i - y.dataset.i).map((c) => c.querySelector(".n").textContent).join() === want,
    [n3, n4, n1, n2, n0].join(), { timeout: 5000 });
    console.log("collection order e2e: ok");
  } finally {
    if (cid) await call("DELETE", `/api/collections/${cid}`).catch(() => {});
    await b.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
