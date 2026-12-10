// Other tees on a real UDisc file (Tomahawk: three tees a hole): the course brought in, then the
// course map, a tee sign and a hole page with the other tees shown, faded and hidden, and the panels
// on a computer and a phone. Usage: node teesprobe.mjs http://localhost:4353
import { chromium } from "@playwright/test";
import fs from "fs";
const base = process.argv[2];
const csv = fs.readFileSync("C:/Users/dizqu/src/hyzerlab-layouts/public/zz-tomahawk.csv", "utf8");
const rows = csv.split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split(",").map(v => v.replace(/^"|"$/g, "")));
const lat = rows.map(r => +r[5]), lon = rows.map(r => +r[6]);
const bounds = { north: Math.max(...lat) + 0.001, south: Math.min(...lat) - 0.001, west: Math.min(...lon) - 0.0015, east: Math.max(...lon) + 0.0015 };
const out = "mockups/tees/";
const b = await chromium.launch({ headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const LAYOUTS = { computer: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 412, height: 892 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const only = process.env.ONLY;
for (const [name, opts] of Object.entries(LAYOUTS).filter(([k]) => !only || k === only)) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message.slice(0, 160)));
  await p.goto(base);
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("hyzerlab-start-blank", "1"); });
  await p.reload();
  await p.getByTestId("welcome-blank").click();
  await p.waitForFunction(() => window.__dgCourse);
  await p.keyboard.press("Escape");
  await p.evaluate(bd => window.__dgActions.site({ location: { lat: (bd.north + bd.south) / 2, lon: (bd.west + bd.east) / 2, label: "Tomahawk" }, bounds: bd }), bounds);
  await p.waitForFunction(() => !!window.__dgCourse().site.bounds);
  if (name === "phone") {
    // (the phone has no file picker out: the course brought in on a computer, then put in as it is)
    const c2 = await b.newContext(LAYOUTS.computer), q = await c2.newPage();
    await q.goto(base);
    await q.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("hyzerlab-start-blank", "1"); });
    await q.reload();
    await q.getByTestId("welcome-blank").click();
    await q.waitForFunction(() => window.__dgCourse);
    await q.keyboard.press("Escape");
    await q.evaluate(bd => window.__dgActions.site({ location: { lat: (bd.north + bd.south) / 2, lon: (bd.west + bd.east) / 2, label: "Tomahawk" }, bounds: bd }), bounds);
    await q.getByTestId("course-file-input").first().setInputFiles({ name: "tomahawk.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await q.getByTestId("course-file-bring").click();
    await q.waitForFunction(() => window.__dgCourse().holes.length > 5, null, { timeout: 60000 });
    const doc = await q.evaluate(() => window.__dgCourse());
    await c2.close();
    await p.evaluate(d => window.__dgStore.setState({ doc: d }), doc);
  } else {
    await p.getByTestId("course-file-input").first().setInputFiles({ name: "tomahawk.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await p.getByTestId("course-file-bring").click();
  }
  await p.waitForFunction(() => window.__dgCourse().holes.length > 5, null, { timeout: 60000 });
  const facts = await p.evaluate(() => { const c = window.__dgCourse(); const per = c.holes.map(h => c.items.filter(i => i.type === "tee" && i.holeId === h.id).length); return { holes: c.holes.length, teesPerHole: [...new Set(per)], layouts: c.layouts.map(l => `${l.name}:${l.tee}`) }; });
  console.log(name, "course:", JSON.stringify(facts));
  const say = (...a) => console.log(name, ...a);
  const shot = async (f) => { await p.waitForTimeout(2500); await p.screenshot({ path: `${out}${name}-${f}.png` }); };
  const set = patch => p.evaluate(pt => window.__dgEditor().set(pt), patch);
  // the tee sign, every tee shown (as before), then hidden
  await set({ step: "map", designTab: "sign" });
  await p.waitForTimeout(3000);
  const holeId = await p.evaluate(() => window.__dgCourse().holes.find(h => h.number === 3)?.id ?? window.__dgCourse().holes[2].id);
  await set({ designHole: holeId });
  if (name === "phone") {
    // (the phone: the sign's settings out of its tab)
    const tool = p.getByRole("button", { name: /^(Sign|Settings|Style)$/ }).first();
    if (await tool.isVisible().catch(() => false)) await tool.click();
  }
  const teesBox = p.getByTestId("sign-tees");
  say("sign tees control visible:", await teesBox.isVisible().catch(() => false));
  await shot("sign-shown");
  const pads = () => p.evaluate(() => document.querySelectorAll('[data-testid="plan"] ~ * svg polygon, svg polygon').length);
  say("polygons, shown:", await pads());
  if (await teesBox.isVisible().catch(() => false)) {
    await teesBox.getByRole("radio", { name: "Long tee only" }).click();
    await shot("sign-hidden");
    say("polygons, hidden:", await pads(), "| setting:", await p.evaluate(() => window.__dgCourse().style.sign?.otherTees));
    await teesBox.getByRole("radio", { name: "Alternates faded" }).click();
    await shot("sign-faded");
    await teesBox.getByRole("radio", { name: "No tees" }).click();
    await shot("sign-nopads");
    say("sign tee pads:", await p.evaluate(() => window.__dgCourse().style.sign?.teePads));
    await teesBox.getByRole("radio", { name: "Long tee only" }).click();
    await p.waitForFunction(() => !document.querySelector('[data-testid="painting-progress"]'), null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(8000);
    await shot("sign-long-settled");
    // Choose tees: the layout's own tee locked on, Jr. left out; then the Short layout: its tee locked on
    await teesBox.getByRole("radio", { name: "Choose tees" }).click();
    const chips = teesBox.getByTestId("sign-tees-colors");
    say("choose: Long locked:", await chips.getByRole("button", { name: /Long tee/ }).isDisabled());
    await chips.getByRole("button", { name: /Jr/ }).click();
    say("choose: saved:", JSON.stringify(await p.evaluate(() => window.__dgCourse().style.sign?.teeColors)));
    await shot("sign-pick");
    await teesBox.getByTestId("sign-tees-layout").getByRole("radio", { name: "Short" }).click();
    await p.waitForTimeout(1500);
    say("after Short layout: Short locked:", await chips.getByRole("button", { name: /Short tee/ }).isDisabled(), "| on:", await chips.locator('[aria-pressed="true"]').allInnerTexts());
    await shot("sign-pick-short");
    await teesBox.getByTestId("sign-tees-layout").getByRole("radio", { name: "Long" }).click();
    // Long only, every tee's length kept
    await teesBox.getByRole("radio", { name: "Long tee only" }).click();
    await teesBox.getByRole("switch", { name: "Lengths for every tee" }).or(teesBox.getByRole("checkbox", { name: "Lengths for every tee" })).first().click();
    say("every length:", await p.evaluate(() => window.__dgCourse().style.sign?.allLengths));
    await shot("sign-lengths");
    // the signs' own lines: Trail for every sign, the course map's untouched
    const box = p.getByTestId("sign-settings");
    await box.getByTestId("line-look").getByText("Trail").click();
    say("sign lines look:", await p.evaluate(() => window.__dgCourse().style.sign?.lines?.lineLook), "| map's:", await p.evaluate(() => window.__dgCourse().style.lineLook ?? "(unset)"));
    // one hole: its own arrowheads
    await box.getByRole("radio", { name: /Hole 3 only/ }).or(box.getByRole("button", { name: /Hole 3 only/ })).first().click();
    const html = () => p.evaluate(() => (document.querySelector('[data-testid="design-page"]')?.innerHTML ?? "").replace(/<image [^>]*><\/image>/g, ""));
    await p.waitForTimeout(3000);
    const before = await html();
    await box.getByRole("radiogroup", { name: "Arrowheads" }).getByRole("radio", { name: "Open" }).click();
    await p.waitForTimeout(3000);
    say("sign drawing changed with its arrowheads:", before !== (await html()));
    say("hole 3 arrowheads:", await p.evaluate(h => window.__dgCourse().holes.find(x => x.id === h)?.sign?.lines?.arrowLook, holeId), "| every sign's:", await p.evaluate(() => window.__dgCourse().style.sign?.lines?.arrowLook ?? "(unset)"));
    await shot("sign-lines");
  }
  // the course map: hidden
  await set({ designTab: "map" });
  await p.waitForTimeout(2000);
  const mapTees = p.getByTestId("map-tees");
  if (!(await mapTees.isVisible().catch(() => false))) { const t = p.getByRole("button", { name: "Lines" }).first(); if (await t.isVisible().catch(() => false)) await t.click(); }
  say("map tees control visible:", await mapTees.isVisible().catch(() => false));
  await shot("map-panel");
  if (await mapTees.isVisible().catch(() => false)) { await mapTees.getByRole("radio", { name: "Long tees only" }).click(); await shot("map-hidden"); }
  // the hole page
  await set({ designTab: "page" });
  await p.waitForTimeout(2000);
  say("page tees control visible:", await p.getByTestId("page-tees").isVisible().catch(() => false));
  await shot("page");
  // Export: the course map for each layout
  await set({ step: "export" });
  await p.waitForTimeout(2000);
  say("map export layout pick:", await p.getByTestId("map-export-layout").count());
  await shot("export");
  if (name === "computer") {
    const signs = p.getByTestId("export-thing-signs");
    if (!(await signs.getAttribute("data-open"))) await signs.getByRole("button").first().click();
    await signs.getByTestId("sign-layout").getByRole("button", { name: "Short" }).click();
    say("signs layouts after Short:", await signs.getByTestId("sign-layout").locator('[aria-pressed="true"]').allInnerTexts());
    await shot("export-signs");
  }
  say("errors:", [...new Set(errors)].join(" | ") || "none");
  await ctx.close();
}
await b.close();
