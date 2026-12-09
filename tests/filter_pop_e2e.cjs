// Filter ▾ (0.183.0), run by tests/test_filter_pop.py:
//   - the menu stays open while a condition is made (field, operator, value picked) and the pointer wanders far off;
//     a click outside / Esc still close it;
//   - each condition / group has an on / off box: unticked, the row stays (dimmed) and filters nothing, the funnel
//     counts only the rows on; ticked again it filters again; kept after a reload;
//   - touch (a phone-size page): the box is tapped, and is at least 38 px for a finger.
"use strict";
const L = require("./r0_lib.cjs");

L.run(async (cfg, t) => {
  const until = async (p, fn, ms = 6000) => { const end = Date.now() + ms; let v; while (Date.now() < end){ v = await fn(); if (v) return v; await p.waitForTimeout(100); } return v; };
  const cards = (p) => p.evaluate(() => document.querySelectorAll(".card[data-id]").length);
  const isOpen = (p) => p.evaluate(() => !document.getElementById("filterPop").hidden);
  // a pick the way a person makes it: the select opens Sight's in-page list (#selPop), a click on the option there
  const pick = async (p, sel, label, touch) => {
    if (touch) await p.tap(sel); else await p.click(sel);
    await p.waitForSelector("#selPop:not([hidden])");
    const b = p.locator("#selPop button", { hasText: label }).first();
    if (touch) await b.tap(); else await b.click();
    await p.waitForTimeout(150);
  };
  const funnelOn = (p) => p.evaluate(() => document.getElementById("filterBtn").classList.contains("on"));

  const p = await L.newPage(t, cfg, { label: "desktop" });
  await p.waitForTimeout(300);
  t.eq("both files at first", await cards(p), 2);
  await p.click("#filterBtn");
  t.ok("opens", await isOpen(p));
  await p.click('#filterPop [data-act="add"]');
  await pick(p, "#filterPop .flt-row .flt-f", "Name");
  t.ok("open after a field is picked", await isOpen(p));
  await pick(p, "#filterPop .flt-row .flt-o", "contains");
  t.ok("open after an operator is picked", await isOpen(p));
  await p.click("#filterPop .flt-row .flt-v");
  await p.keyboard.type("red");
  t.eq("filtered to one", await until(p, async () => (await cards(p)) === 1 && 1), 1);
  await p.mouse.move(700, 880, { steps: 8 });
  await p.mouse.move(5, 5, { steps: 8 });
  await p.waitForTimeout(300);
  t.ok("stays open with the pointer far off", await isOpen(p));
  // a field picked in the list: the row repaints and the focus is lost — still open
  await p.click('#filterPop [data-act="add"]');
  await pick(p, '#filterPop [data-path="1"] .flt-f', "Type");
  await pick(p, '#filterPop [data-path="1"] .flt-v', "Image");
  t.ok("open after a value is picked", await isOpen(p));
  await p.mouse.move(700, 880, { steps: 8 });
  await p.waitForTimeout(300);
  t.ok("stays open after a value is picked and the pointer goes to the grid", await isOpen(p));
  await p.click('#filterPop [data-path="1"] .flt-x');

  // the box
  t.ok("a row has a ticked box", await p.$eval('#filterPop [data-path="0"] .flt-on', (e) => e.checked));
  t.ok("the root has no box", await p.$eval("#filterPop .flt-group.root > .flt-ghead", (e) => !e.querySelector(".flt-on")));
  await p.click('#filterPop [data-path="0"] .flt-onl');
  t.eq("unticked: everything shows", await until(p, async () => (await cards(p)) === 2 && 2), 2);
  t.ok("unticked: the row stays, dimmed", await p.$eval('#filterPop [data-path="0"]', (e) => e.classList.contains("off") && e.querySelector(".flt-v").value === "red"));
  t.ok("unticked: the funnel is not filled", !(await funnelOn(p)));
  t.ok("still open after the box", await isOpen(p));
  await p.click('#filterPop [data-path="0"] .flt-on');
  t.eq("ticked again: filtered", await until(p, async () => (await cards(p)) === 1 && 1), 1);
  t.ok("ticked again: the funnel is filled", await funnelOn(p));
  // a group's box switches the whole group
  await p.click('#filterPop .flt-group.root > .flt-gacts [data-act="addg"]');
  const g = await p.$eval("#filterPop .flt-group:not(.root)", (e) => e.getAttribute("data-path"));
  t.ok("a group has a box", !!(await p.$(`#filterPop .flt-group[data-path="${g}"] > .flt-ghead .flt-on`)));
  await p.selectOption(`#filterPop [data-path="${g}.0"] .flt-f`, "name");
  await p.selectOption(`#filterPop [data-path="${g}.0"] .flt-o`, "contains");
  await p.fill(`#filterPop [data-path="${g}.0"] .flt-v`, "nothing-matches-this");
  await p.click(`#filterPop [data-path="${g}.1"] .flt-x`);
  t.eq("the group filters", await until(p, async () => (await cards(p)) === 0 && 1), 1);
  await p.click(`#filterPop .flt-group[data-path="${g}"] > .flt-ghead .flt-on`);
  t.eq("the group off: back to one", await until(p, async () => (await cards(p)) === 1 && 1), 1);
  t.ok("the group off: dimmed", await p.$eval(`#filterPop .flt-group[data-path="${g}"]`, (e) => e.classList.contains("off")));

  // closing still works
  await p.mouse.click(700, 600);
  t.ok("a click outside closes it", !(await isOpen(p)));
  await p.click("#filterBtn");
  await p.focus("#filterPop .flt-join");
  await p.keyboard.press("Escape");
  t.ok("Esc closes it", !(await isOpen(p)));

  // kept after a reload (the server's settings)
  await p.waitForTimeout(600);
  await p.reload();
  await p.waitForSelector(".card[data-id]", { timeout: 30000 });
  t.eq("after a reload: one file", await until(p, async () => (await cards(p)) === 1 && 1), 1);
  await p.click("#filterBtn");
  t.ok("after a reload: the group is still off", await p.$eval(`#filterPop .flt-group[data-path="${g}"] > .flt-ghead .flt-on`, (e) => !e.checked));
  await p.click('#filterPop [data-act="clear"]');
  t.eq("cleared", await until(p, async () => (await cards(p)) === 2 && 2), 2);
  await p.close();

  // touch: a phone-size page
  const m = await L.newPage(t, cfg, { touch: true, label: "touch" });
  await m.waitForTimeout(300);
  await m.tap("#filterBtn");
  await m.tap('#filterPop [data-act="add"]');
  await pick(m, "#filterPop .flt-row .flt-f", "Name", true);
  await pick(m, "#filterPop .flt-row .flt-o", "contains", true);
  t.ok("touch: open after the picks", await isOpen(m));
  await m.fill("#filterPop .flt-row .flt-v", "blue");
  t.eq("touch: filtered", await until(m, async () => (await cards(m)) === 1 && 1), 1);
  const box = await m.$eval('#filterPop [data-path="0"] .flt-onl', (e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); });
  t.ok("touch: the box is finger-sized", box >= 38, box, ">= 38");
  await m.tap('#filterPop [data-path="0"] .flt-onl');
  t.eq("touch: off shows both", await until(m, async () => (await cards(m)) === 2 && 2), 2);
  t.ok("touch: still open", await isOpen(m));
  await m.tap('#filterPop [data-act="clear"]');
  await m.waitForTimeout(600);
});
