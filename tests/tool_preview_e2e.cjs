// The tool preview (0.184.0), run by tests/test_tool_preview.py: a change to a tool's settings shows a sample drawn
// with them under the props bar; it follows the values, goes a moment after the last change, never shows for a
// selection, and works on a touch screen (no hover).
"use strict";
const path = require("path");
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  // (after two frames: the card paints once per frame)
  const pv = (p) => p.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const el = document.querySelector(".an-pv");
    return el ? { shown: !el.hidden, tool: el.dataset.tool || "", html: el.innerHTML, scale: el.querySelector(".an-pvk")?.textContent || "" } : null;
  });
  const tool = (p, id) => p.evaluate((id) => { const b = document.querySelector(`.an-bar [data-tool="${id}"]`); if (!b) return false; b.click(); return true; }, id);
  const typeNum = async (p, key, v) => {
    await p.click(`.an-props .an-num[data-k="${key}"]`);
    await p.fill(".an-props .an-numedit", String(v));
    await p.keyboard.press("Enter");
    await p.waitForTimeout(80);
  };
  const pvShot = async (p, name) => { if (cfg.shots) await p.locator(".an-pv").screenshot({ path: path.join(cfg.shots, name) }); };
  const away = (p) => p.mouse.move(700, 860);

  const p = await L.newPage(t, cfg, { label: "desktop" });
  const id = cfg.ids["pic.png"];
  await L.openLight(p, id);
  await L.waitMedia(p, "image");
  await p.keyboard.press("KeyA");
  await p.waitForSelector(".an-top:not([hidden])");
  t.ok("hidden at first", !(await pv(p)).shown);

  // every tool: a value changed → its sample (the key it shows, something drawn in it)
  const cases = [["brush", "size", 20], ["pencil", "size", 6], ["marker", "size", 30], ["lasso", "size", 6], ["arrows", "width", 6], ["arrow", "width", 8],
    ["rect", "width", 6], ["text", "size", 30], ["pin", "size", 40], ["eraser", "size", 30], ["image", "shadow", 80], ["grade", "hue", 90]];
  for (const [tl, key, v] of cases){
    if (!(await tool(p, tl))){ t.ok(`${tl}: tool button`, false); continue; }
    await p.waitForTimeout(60);
    t.ok(`${tl}: not shown by picking the tool`, !(await pv(p)).shown);
    await typeNum(p, key, v);
    const s = await pv(p);
    t.ok(`${tl}: shown by a change`, s.shown && s.tool === tl, s.tool);
    t.ok(`${tl}: draws something`, /<(path|image|text|circle)\b/.test(s.html), s.html.slice(0, 200));
    await pvShot(p, `pv-${tl}.png`);
  }
  // the preview follows the value: a reference image's shadow on / off changes the sample
  await tool(p, "image");
  await typeNum(p, "shadow", 0);
  const noShadow = (await pv(p)).html;
  await typeNum(p, "shadow", 90);
  const withShadow = (await pv(p)).html;
  t.ok("image: the shadow shows in the sample", noShadow !== withShadow && /filter/.test(withShadow) && !/filter/.test(noShadow));
  t.ok("image: the stand-in picture, not a grey box", /<image href="data:image\/svg\+xml/.test(withShadow));
  await typeNum(p, "border", 6);
  const bordered = (await pv(p)).html;
  t.ok("image: a border with a shadow: still the alpha shadow", bordered !== withShadow && /filter/.test(bordered) && !/fill="#000000"/.test(bordered));
  await pvShot(p, "pv-image-border.png");
  // colour correction: the corrected copy of the picture
  await tool(p, "grade");
  await typeNum(p, "hue", 120);
  t.ok("grade: a corrected area", /feColorMatrix/.test((await pv(p)).html));
  // a toggle and a choice show too (no number dragged)
  await tool(p, "brush");
  await away(p); await p.waitForTimeout(1900);
  t.ok("brush: gone after the last change", !(await pv(p)).shown);
  await p.click('.an-props button[data-k="pressure"]');
  t.ok("brush: a toggle shows it", (await pv(p)).shown);
  await tool(p, "arrow");
  t.ok("another tool closes it", !(await pv(p)).shown);
  await p.selectOption('.an-props select[data-k="body"]', "curve");
  t.ok("arrow: a choice shows it", (await pv(p)).shown);
  // kept while the mouse rests on the props bar
  const nb = await p.locator('.an-props .an-num[data-k="width"]').boundingBox();
  await p.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2);
  await p.waitForTimeout(2000);
  t.ok("kept while the mouse is on the bar", (await pv(p)).shown);
  await away(p); await p.waitForTimeout(1900);
  t.ok("gone once the mouse leaves", !(await pv(p)).shown);
  // the mouse on the bar while the lightbox closes by a key (its bar gets no pointerleave), the mouse not moved again:
  // reopened, a change made without the mouse still goes
  await p.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2);
  await p.waitForTimeout(100);
  for (let i = 0; i < 3 && await p.$(".light.on"); i++){ await p.keyboard.press("Escape"); await p.waitForTimeout(250); }
  t.ok("lightbox closed by keys", !(await p.$(".light.on")));
  await p.$eval(`.card[data-id="${id}"]`, (c) => c.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 })));
  await p.waitForSelector(".light.on");
  await L.waitMedia(p, "image");
  await p.keyboard.press("KeyA");
  await p.waitForSelector(".an-top:not([hidden])");
  await tool(p, "rect");
  await p.$eval('.an-props button[data-k="fillOn"]', (b) => b.click());
  t.ok("reopened: shown by a change", (await pv(p)).shown);
  await p.waitForTimeout(1900);
  const still = await p.evaluate(() => !!document.querySelector(".an-props:hover"));
  t.ok("no stuck hover after a key close", still || !(await pv(p)).shown, { hoverNow: still });
  await tool(p, "arrow");
  // a value too big for the card: shrunk, its scale shown
  await tool(p, "brush");
  await typeNum(p, "size", 300);
  const big = await pv(p);
  t.ok("brush 300 px: scale shown", /^\d+%$/.test(big.scale) && parseInt(big.scale, 10) < 100, big.scale);
  await pvShot(p, "pv-brush-big.png");
  await typeNum(p, "size", 8);
  t.ok("brush 8 px: no scale", (await pv(p)).scale === "");
  // a number dragged: shown all through the drag, the sample follows
  await away(p); await p.waitForTimeout(1900);
  const sb = await p.locator('.an-props .an-num[data-k="size"]').boundingBox();
  await p.mouse.move(sb.x + 10, sb.y + sb.height / 2);
  await p.mouse.down();
  await p.mouse.move(sb.x + 60, sb.y + sb.height / 2, { steps: 5 });
  const d1 = (await pv(p)).html;
  await p.mouse.move(sb.x + 140, sb.y + sb.height / 2, { steps: 5 });
  await p.waitForTimeout(1900);
  const d2 = await pv(p);
  t.ok("drag: shown and following", d2.shown && d1 !== d2.html);
  await p.mouse.up();

  // a selection: never (the drawing itself shows the change)
  await typeNum(p, "size", 8);
  const box = await L.mediaBox(p);
  await p.mouse.move(box.left + box.width * 0.3, box.top + box.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(box.left + box.width * 0.6, box.top + box.height * 0.55, { steps: 8 });
  await p.mouse.up();
  await away(p); await p.waitForTimeout(1900);
  await tool(p, "select");
  await p.mouse.click(box.left + box.width * 0.45, box.top + box.height * 0.525);
  await p.waitForTimeout(150);
  const selected = await p.evaluate(() => !!document.querySelector('.an-props .an-num[data-k="size"]') && !!document.querySelector(".an-props .an-pl")?.textContent);
  t.ok("a stroke selected", selected);
  if (selected){
    await typeNum(p, "size", 20);
    t.ok("a selection's change: no preview", !(await pv(p)).shown);
  }
  await p.keyboard.press("Delete");

  // Settings → Drawing → Tool preview off: no card; on again: back (no reload)
  const setPv = (on) => p.evaluate((on) => { const c = document.getElementById("toolPreview"); if (c.checked !== on) c.click(); return localStorage.getItem("sight.annotate.preview"); }, on);
  t.eq("setting: stored off", await setPv(false), "false");
  await tool(p, "brush");
  await typeNum(p, "size", 12);
  t.ok("setting off: no preview", !(await pv(p)).shown);
  t.eq("setting: stored on", await setPv(true), "true");
  await typeNum(p, "size", 14);
  t.ok("setting on: preview again", (await pv(p)).shown);

  // touch: a tap on a choice shows it, it goes by itself
  const tp = await L.newPage(t, cfg, { touch: true, label: "touch" });
  // (phone width: the first tap opens the inspector over the grid; the card's double-click opens the lightbox)
  await tp.tap(`.card[data-id="${id}"]`); await tp.waitForTimeout(150);
  await tp.$eval(`.card[data-id="${id}"]`, (c) => c.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, detail: 2 })));
  await tp.waitForSelector(".light.on", { timeout: 10000 });
  await L.waitMedia(tp, "image");
  await tp.tap("#annoBtn");
  await tp.waitForSelector(".an-top:not([hidden])");
  await tool(tp, "rect");
  await tp.tap('.an-props button[data-k="fillOn"]');
  const ts = await pv(tp);
  t.ok("touch: a tap shows it", ts.shown && ts.tool === "rect");
  await L.shot(cfg, tp, "pv-touch.png");
  await tp.waitForTimeout(2000);
  t.ok("touch: gone by itself", !(await pv(tp)).shown);
});
