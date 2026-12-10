// A one-hole flyover video exported on this Windows PC (a real graphics card, headed off), with its
// progress every few seconds: does it get stuck, and where. Also what the browser's encoder offers.
// Usage: node videoprobe.mjs http://localhost:4353   (env FPS=30|60, RES=1080p|720p|4k, GROUND=ground|painted|photo)
import { chromium } from "@playwright/test";
const base = process.argv[2];
const b = await chromium.launch({ headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
// STALL=avc: the H.264 encoder takes frames and never gives them back (a hung graphics card encoder);
// STALL=all: every encoder does
// RECLAIM=once: the first encoder is taken back after 20 frames, as Chrome does to an idle graphics
// card encoder in a background tab; RECLAIM=all: every encoder is
if (process.env.RECLAIM) await ctx.addInitScript(all => {
  const Real = window.VideoEncoder;
  let made = 0;
  window.VideoEncoder = class extends Real {
    constructor(init) { super(init); this._err = init.error; this._doom = all || made++ === 0; this._n = 0; }
    encode(f, o) {
      if (this._doom && ++this._n === 20) { super.close(); this._err(new DOMException("Codec reclaimed due to inactivity.", "QuotaExceededError")); return; }
      return super.encode(f, o);
    }
  };
  window.VideoEncoder.isConfigSupported = c => Real.isConfigSupported(c);
}, process.env.RECLAIM === "all");
// HIDDEN=1: the page says its tab is in the background
if (process.env.HIDDEN) await ctx.addInitScript(() => { Object.defineProperty(document, "hidden", { get: () => true }); });
if (process.env.STALL) await ctx.addInitScript(all => {
  const Real = window.VideoEncoder;
  if (!Real) return;
  window.VideoEncoder = class extends Real {
    configure(c) { this._stuck = all || c.codec.startsWith("avc1"); this._q = 0; return super.configure(c); }
    encode(f, o) { if (this._stuck) { this._q++; return; } return super.encode(f, o); }
    get encodeQueueSize() { return this._stuck ? this._q : super.encodeQueueSize; }
    flush() { return this._stuck ? new Promise(() => {}) : super.flush(); }
  };
  window.VideoEncoder.isConfigSupported = c => Real.isConfigSupported(c);
}, process.env.STALL === "all");
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", e => errors.push(e.message.slice(0, 160)));
p.on("console", m => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 160)}`); });
await p.goto(base);
await p.waitForFunction(() => window.__dgView && window.__dgCourse && window.__dgCourse().items.length > 5, null, { timeout: 180000 });
await p.keyboard.press("Escape");
// what the encoder can do here
console.log("encoder:", JSON.stringify(await p.evaluate(async () => {
  const out = {};
  for (const [name, codec] of [["avc high", "avc1.640033"], ["avc main", "avc1.4d0033"], ["vp9", "vp09.00.41.08"]]) {
    for (const hw of ["prefer-hardware", "prefer-software"]) {
      try { out[`${name} ${hw}`] = (await VideoEncoder.isConfigSupported({ codec, width: 1920, height: 1080, bitrate: 12e6, framerate: 30, hardwareAcceleration: hw })).supported; } catch (e) { out[`${name} ${hw}`] = String(e).slice(0, 60); }
    }
  }
  return out;
})));
await p.evaluate(([res, fps, ground]) => { window.__dgVideo().set({ resolution: res, fps: Number(fps) }); window.__dgEditor().set({ flyGround: ground }); }, [process.env.RES || "1080p", process.env.FPS || "30", process.env.GROUND || "ground"]);
await p.evaluate(() => window.__dgEditor().set({ step: "export" }));
await p.waitForTimeout(2000);
const thing = p.getByTestId("export-thing-video");
if (!(await thing.getAttribute("data-open"))) await thing.getByRole("button").first().click();
await thing.getByTestId("video-holes").getByRole("radio", { name: "1", exact: true }).click().catch(async () => { await thing.getByTestId("video-holes").getByRole("radio").nth(1).click(); });
const dl = p.waitForEvent("download", { timeout: 600000 }).catch(() => null);
const t0 = Date.now();
await p.getByTestId("video-record").click();
let last = "", same = 0, done = false;
dl.then(d => { done = !!d; });
while (!done && Date.now() - t0 < 600000) {
  await p.waitForTimeout(3000);
  const now = await p.evaluate(() => (document.querySelector('[data-testid="export-progress-pill"]') ?? document.querySelector('[data-testid="export-busy"]'))?.textContent?.trim().slice(0, 90) ?? "(no progress shown)");
  if (now !== last) { console.log(`${Math.round((Date.now() - t0) / 1000)} s: ${now}`); last = now; same = 0; } else if (++same === 10) console.log(`${Math.round((Date.now() - t0) / 1000)} s: still "${now}" for 30 s`);
  if (same > 40 || await p.getByText("couldn't be made", { exact: false }).first().isVisible().catch(() => false)) break;
}
const d = done ? await dl : null;
const toasts = await p.evaluate(() => [...document.querySelectorAll('[role="status"], [role="alert"]')].map(e => e.textContent.trim()).filter(Boolean).slice(0, 4));
console.log("messages:", JSON.stringify(toasts));
const copy = p.getByRole("button", { name: "Copy details" }).first();
if (await copy.isVisible().catch(() => false)) { await copy.click(); await p.waitForTimeout(1500); console.log("copied: " + await p.evaluate(() => navigator.clipboard.readText())); }
console.log(d ? `saved ${d.suggestedFilename()} after ${Math.round((Date.now() - t0) / 1000)} s` : "no download", "| errors:", [...new Set(errors)].join(" | ") || "none");
await b.close();
