// Saved courses drawn by the old build and the new one: the course map, a tee sign and a hole page,
// their drawings compared character for character (nothing new is set, so nothing may change).
// Usage: node samesvg.mjs http://localhost:OLD http://localhost:NEW course.json...
import { chromium } from "@playwright/test";
import fs from "fs";
import crypto from "crypto";
const [oldBase, newBase, ...files] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const hash = s => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);
const draw = async (base, doc) => {
  doc = doc ? JSON.parse(JSON.stringify(doc)) : null;
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message.slice(0, 120)));
  await p.goto(base);
  await p.waitForFunction(() => window.__dgView && window.__dgCourse && window.__dgCourse().items.length > 5, null, { timeout: 300000 });
  await p.keyboard.press("Escape");
  if (doc) {
    await p.locator('input[type="file"][aria-label^="Open"]').first().setInputFiles({ name: "c.dgcourse.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc)) });
    await p.waitForFunction(n => window.__dgCourse().items.length === n, doc.items.length, { timeout: 120000 });
  }
  doc = await p.evaluate(() => window.__dgCourse());
  const out = {};
  const hole = doc.holes.find(h => h.number === 1)?.id ?? doc.holes[0]?.id;
  for (const tab of ["map", "sign", "page"]) {
    await p.evaluate(([t, h]) => window.__dgEditor().set({ step: "map", designTab: t, designHole: h }), [tab, hole]);
    // (until the drawing stops changing)
    let last = "", same = 0;
    for (let i = 0; i < 60 && same < 3; i++) {
      await p.waitForTimeout(1000);
      const now = (await p.evaluate(() => document.querySelector('[data-testid="design-page"]')?.innerHTML ?? "")).replace(/<image [^>]*><\/image>/g, "").replace(/<rect data-hit="1"[^>]*>/g, "");
      same = now === last && now ? same + 1 : 0;
      last = now;
    }
    out[tab] = last;
  }
  await p.context().close();
  return { out, errors };
};
for (const f of [...(process.env.NOEX ? [] : ["(example)"]), ...files]) {
  const doc = f === "(example)" ? null : JSON.parse(fs.readFileSync(f, "utf8"));
  const [a, c] = [await draw(oldBase, doc), await draw(newBase, doc)];
  for (const tab of ["map", "sign", "page"]) {
    const same = a.out[tab] === c.out[tab];
    console.log(f.split(/[\\/]/).pop(), tab, same ? "same" : "DIFFERENT", hash(a.out[tab]), hash(c.out[tab]), a.out[tab].length, c.out[tab].length);
    if (!same) { fs.writeFileSync(`mockups/tees/diff-${tab}-old.html`, a.out[tab]); fs.writeFileSync(`mockups/tees/diff-${tab}-new.html`, c.out[tab]); }
  }
  console.log("errors:", [...a.errors, ...c.errors].join(" | ") || "none");
}
await b.close();
