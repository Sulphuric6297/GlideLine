// Denmark: the ground and the trees from Danmarks Højdemodel (Datafordeler, with an API key), the
// key row in the import, the spring photo's address, and the Danish kinds of trees. The place
// is made up and lies off the coast; the height model is stubbed.
import { deflateSync } from "zlib";
import { type Page } from "@playwright/test";
import { test, expect, course, importSite } from "./fixtures";
import { DK_ORTO_WMS, dhmCoverages, dkTokenLike, inDenmark, ortoLayerIn, toUtm32 } from "../../src/lib/geo/denmark";
import { serviceImageUrl } from "../../src/lib/geo/photoSources";
import { LOOK_VARIANTS, regionAt } from "../../src/lib/treeMix";
import { findStateOrtho } from "../../src/lib/geo/imagery";
import { requiredCredit } from "../../src/lib/mapSvg";
import { createEmptyCourse } from "../../src/lib/course";

const DK = { lat: 55.0, lon: 10.95, label: "Springfield Park, Springfield" };

/** A one-band float TIFF (what the height model's GetCoverage sends), `w` by `h`. */
const floatTiff = (w: number, h: number, v: (i: number, j: number) => number) => {
  const tags: [number, number, number][] = [[256, 4, w], [257, 4, h], [258, 3, 32], [259, 3, 1], [262, 3, 1], [273, 4, 0], [277, 3, 1], [278, 4, h], [279, 4, w * h * 4], [339, 3, 3]];
  const ifd = 8, data = ifd + 2 + tags.length * 12 + 4;
  const buf = Buffer.alloc(data + w * h * 4);
  buf.write("II", 0, "latin1"); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(ifd, 4); buf.writeUInt16LE(tags.length, ifd);
  tags.forEach(([tag, type, val], k) => {
    const o = ifd + 2 + k * 12;
    buf.writeUInt16LE(tag, o); buf.writeUInt16LE(type, o + 2); buf.writeUInt32LE(1, o + 4);
    if (type === 3) buf.writeUInt16LE(val, o + 8);
    else buf.writeUInt32LE(tag === 273 ? data : val, o + 8);
  });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) buf.writeFloatLE(v(i, j), data + (j * w + i) * 4);
  return buf;
};

/** One plain green map tile, 256 px a side, made once: the made-up spot has no map of its own, and
 * a tile drawn for every square of it slows the page past the tests' waits on a slow machine. */
const TILE = (() => {
  const crc = (b: Buffer) => { let n = ~0; for (const x of b) { let c = (n ^ x) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; n = (n >>> 8) ^ c; } return ~n >>> 0; };
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, "latin1"), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const size = 256, row = Buffer.alloc(1 + size * 3);
  for (let i = 0; i < size; i++) row.set([86, 132, 62], 1 + i * 3);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: size }, () => row)))), chunk("IEND", Buffer.alloc(0))]);
})();

/** Five trees round the site's middle (UTM 32, m), each 14 m tall and 4 m round. */
const mid = toUtm32(DK.lat, DK.lon);
const TREES = [[0, 0], [40, 30], [-40, 30], [40, -30], [-40, -30]].map(([e, n]) => ({ x: mid.x + e, y: mid.y + n }));
const groundAt = (x: number) => 20 + 0.02 * (x - mid.x);
/** And a tower's roof no map has an outline for, 65 m up (not a tree). */
const TOWER = { x: mid.x + 80, y: mid.y - 60 };
const treeAt = (x: number, y: number) => Math.abs(x - TOWER.x) < 8 && Math.abs(y - TOWER.y) < 8 ? 65 : Math.max(0, ...TREES.map(t => { const d = Math.hypot(x - t.x, y - t.y); return d < 5 ? 14 * Math.cos((d / 5) * (Math.PI / 2)) : 0; }));

/** The place found, the key saved, and the height model answering (`asked`: what it was asked for).
 * Asked whether it takes a key: "wrong-token" refused, any other taken (its capabilities naming the
 * ground and the surface "terrain" and "surface"); `check.now` "offline": not reached. */
/** A WCS's capabilities naming its layers otherwise than the height model always has. */
const CAPS = `<WCS_Capabilities><Service><name>WCS</name></Service><ContentMetadata><CoverageOfferingBrief><name>terrain</name></CoverageOfferingBrief><CoverageOfferingBrief><name>surface</name></CoverageOfferingBrief></ContentMetadata></WCS_Capabilities>`;

const inDenmarkHere = async (page: Page, opts: { token?: boolean; busyFirst?: boolean; check?: { now: "answer" | "offline" } } = {}) => {
  const asked: string[] = [];
  let busy = !!opts.busyFirst;
  await page.route(/arcgisonline\.com\/.*\/tile\/\d+\/\d+\/\d+|tile\.openstreetmap\.org\/\d+\/\d+\/\d+/, route => route.fulfill({ contentType: "image/png", body: TILE }));
  await page.route(/GeocodeServer\/suggest/, route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ suggestions: [{ text: `${DK.label}, Denmark`, magicKey: "k1", isCollection: false }] }) }));
  await page.route(/GeocodeServer\/findAddressCandidates/, route => route.fulfill({ contentType: "application/json", body: JSON.stringify({ candidates: [{ address: DK.label, score: 100, location: { x: DK.lon, y: DK.lat } }] }) }));
  await page.route(/wcs\.datafordeler\.dk\/DHMNedboer\/dhm_wcs\/1\.0\.0\/WCS/, route => {
    const q = new URL(route.request().url()).searchParams;
    if (q.get("request") === "GetCapabilities") {
      if (opts.check?.now === "offline") return route.abort();
      // (as Datafordeler: no key, refused and readable; a key refused, its answer unreadable to the page)
      if (!q.get("apikey")) return route.fulfill({ status: 401, headers: { "access-control-allow-origin": "*" }, body: "" });
      return q.get("apikey") === "wrong-token" ? route.abort("failed") : route.fulfill({ status: 200, contentType: "text/xml", body: CAPS });
    }
    // (a busy moment: the first piece asked for times out at the gateway)
    if (busy) { busy = false; return route.fulfill({ status: 504, body: "Gateway Time-out" }); }
    asked.push(`${q.get("coverage")} ${q.get("crs")} ${q.get("apikey")}`);
    const [x0, y0, x1, y1] = q.get("bbox")!.split(",").map(Number), w = +q.get("width")!, h = +q.get("height")!;
    expect(Math.max(w, h)).toBeLessThanOrEqual(800);
    const px = (x1 - x0) / w;
    const top = q.get("coverage") === "surface";
    const body = floatTiff(w, h, (i, j) => { const x = x0 + (i + 0.5) * px, y = y1 - (j + 0.5) * px; return groundAt(x) + (top ? treeAt(x, y) : 0); });
    return route.fulfill({ status: 200, contentType: "image/tiff", body });
  });
  if (opts.token !== false) await page.evaluate(() => localStorage.setItem("glideline-dk-apikey", "test-token"));
  return asked;
};

test("Denmark: where it is, UTM 32, the spring photo's WMS and the Danish kinds of trees (pure logic)", async () => {
  expect(inDenmark({ north: 55.7, south: 55.6, west: 12.5, east: 12.6 })).toBe(true);
  expect(inDenmark({ north: 39.8, south: 39.7, west: -89.7, east: -89.6 })).toBe(false);
  // (by its outline, not a box: the towns just over each border are outside it)
  const at = (lat: number, lon: number) => inDenmark({ north: lat + 0.004, south: lat - 0.004, west: lon - 0.007, east: lon + 0.007 });
  const danish: [string, number, number][] = [["Aarhus", 56.16, 10.2], ["Skagen", 57.72, 10.59], ["Helsingør", 56.03, 12.61], ["Gedser", 54.57, 11.93], ["Tønder", 54.93, 8.86], ["Rømø", 55.09, 8.57], ["Sønderborg", 54.91, 9.79], ["Ærø", 54.85, 10.52], ["Læsø", 57.27, 11.0], ["Anholt", 56.7, 11.57], ["Rønne, Bornholm", 55.1, 14.7], ["Blåvand", 55.56, 8.1]];
  const abroad: [string, number, number][] = [["Gothenburg", 57.7, 11.97], ["Varberg", 57.1, 12.25], ["Helsingborg", 56.05, 12.69], ["Malmö", 55.6, 13.0], ["Flensburg", 54.78, 9.43], ["Sylt", 55.02, 8.43], ["Fehmarn", 54.5, 11.1], ["Kiel", 54.32, 10.14], ["Ystad", 55.43, 13.82]];
  for (const [name, lat, lon] of danish) expect(at(lat, lon), name).toBe(true);
  for (const [name, lat, lon] of abroad) expect(at(lat, lon), name).toBe(false);
  // (what could be a token, and what's typed or pasted by mistake)
  for (const t of ["test-token", "0123456789abcdef0123456789abcdef", " abcd1234EFGH "]) expect(dkTokenLike(t), t).toBe(true);
  for (const t of ["", "short", "my password is hunter2", "https://datafordeler.dk/", "a b c d e f g h"]) expect(dkTokenLike(t), t).toBe(false);
  // (on the zone's middle meridian: 500 km east; either side of it, mirrored)
  expect(toUtm32(56, 9).x).toBeCloseTo(500000, 3);
  const e = toUtm32(56, 10).x - 500000, w = 500000 - toUtm32(56, 8).x;
  expect(e).toBeGreaterThan(62000);
  expect(e).toBeCloseTo(w, 3);
  // (a degree of latitude: about 111 km)
  expect(toUtm32(57, 9).y - toUtm32(56, 9).y).toBeGreaterThan(111000);
  expect(toUtm32(57, 9).y - toUtm32(56, 9).y).toBeLessThan(111500);
  const url = new URL(serviceImageUrl(DK_ORTO_WMS, { wms: { layer: "orto_foraar" } }, "1,2,3,4", 64, 32));
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ service: "WMS", request: "GetMap", layers: "orto_foraar", crs: "EPSG:3857", bbox: "1,2,3,4", width: "64", height: "32", format: "image/jpeg" });
  // (Datafordeler's photo asked for with the key as apikey, on the layer its capabilities name)
  const dk = new URL(serviceImageUrl(DK_ORTO_WMS, { wms: { layer: "ignored", dkToken: true } }, "1,2,3,4", 64, 32));
  expect(dk.searchParams.has("apikey")).toBe(true);
  expect(dk.searchParams.has("token")).toBe(false);
  expect(dk.searchParams.get("layers")).toBe("orto_foraar");
  expect(DK_ORTO_WMS).toBe("https://wms.datafordeler.dk/GeoDanmarkOrto/orto_foraar/1.0.0/WMS");
  // (the height model's and the photo's layers read off their capabilities: the hillshades and the
  // old survey never taken for them)
  const wcs = `<WCS_Capabilities><Service><name>WCS</name></Service><CoverageOfferingBrief><name>dhm_terraen_skyggekort</name></CoverageOfferingBrief><CoverageOfferingBrief><name>dhm_historik_terraen</name></CoverageOfferingBrief><CoverageOfferingBrief><name>dhm_terraen_04</name></CoverageOfferingBrief><CoverageOfferingBrief><wcs:name>dhm_overflade_04</wcs:name></CoverageOfferingBrief></WCS_Capabilities>`;
  expect(dhmCoverages(wcs)).toEqual({ dhm_terraen: "dhm_terraen_04", dhm_overflade: "dhm_overflade_04" });
  expect(dhmCoverages("<x><name>dhm_overflade</name><name>dhm_terraen</name></x>")).toEqual({ dhm_terraen: "dhm_terraen", dhm_overflade: "dhm_overflade" });
  expect(dhmCoverages("")).toEqual({});
  expect(ortoLayerIn("<Layer><Name>GeoDanmarkOrto</Name><Layer><Name>orto_foraar_2025</Name></Layer><Layer><Name>orto_foraar</Name></Layer></Layer>")).toBe("orto_foraar");
  expect(ortoLayerIn("<Layer><Name>orto_foraar_12_5</Name></Layer>")).toBe("orto_foraar_12_5");
  expect(ortoLayerIn("")).toBeUndefined();
  expect(LOOK_VARIANTS.beech.shape).toBe("broadleaf");
  // (the spring photo in the site picker over Bornholm too, not only Jutland and the islands)
  expect(findStateOrtho(55.1, 14.7)?.id).toBe("dk");
  expect(findStateOrtho(56.16, 10.2)?.id).toBe("dk");
  // (the height model credited on a map whose ground or trees came from it, and not otherwise)
  const doc = createEmptyCourse();
  expect(requiredCredit(doc)).not.toContain("Højdemodel");
  expect(requiredCredit({ ...doc, site: { ...doc.site, elevationSource: "Danmarks Højdemodel (0.4 m)" } })).toContain("Danmarks Højdemodel © Klimadatastyrelsen");
  expect(requiredCredit({ ...doc, lidar: { source: "DHM", trees: [] } } as typeof doc)).toContain("Danmarks Højdemodel");
  const r = await regionAt(55.4, 10.4);
  expect(r?.name).toBe("Denmark");
  expect(r?.recommended).toEqual(["spruce", "beech", "oak"]);
});

test("in Denmark the import asks for a Datafordeler API key (a Dataforsyningen token saved before isn't sent); saved and accepted, it shows Works · Change and the height model is the ground and the measured trees", async ({ page }) => {
  await inDenmarkHere(page, { token: false });
  await page.evaluate(() => localStorage.setItem("glideline-dk-token", "old-dataforsyningen-token"));
  await page.getByTestId("welcome-find").click();
  await page.getByLabel("Search address").fill("Springfield Park");
  await page.getByRole("button", { name: /Springfield Park/ }).first().click();
  await expect(page.locator('[data-testid=import-what][data-here=ready]')).toBeVisible({ timeout: 90_000 });
  const row = page.getByTestId("dk-token");
  await expect(row.getByRole("link", { name: "Get a free API key" })).toBeVisible();
  // (no token: the ground as anywhere, no measured trees)
  await expect(page.getByTestId("bring-ground")).not.toContainText("DHM");
  await expect(page.getByTestId("bring-lidar")).toHaveCount(0);
  // (a sentence pasted by mistake is no token: nothing saved, and it says so)
  await row.getByPlaceholder("API key").fill("not a token, a sentence");
  await row.getByPlaceholder("API key").press("Enter");
  await expect(row.getByTestId("dk-token-bad")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("glideline-dk-apikey"))).toBeNull();
  await row.getByPlaceholder("API key").fill("test-token");
  await expect(row.getByTestId("dk-token-bad")).toHaveCount(0);
  await row.getByPlaceholder("API key").press("Enter");
  // (Datafordeler asked whether it takes it: it does)
  await expect(row.getByTestId("dk-token-state")).toHaveAttribute("data-state", "works");
  await expect(row).toContainText("Works");
  expect(await page.evaluate(() => localStorage.getItem("glideline-dk-apikey"))).toBe("test-token");
  // (what the spot has is looked up again with the token: up to 7 s by itself)
  await expect(page.getByTestId("bring-ground")).toContainText("DHM 0.4 m", { timeout: 30_000 });
  await expect(page.getByTestId("bring-lidar")).toContainText("DHM");
  // Change: the field again, the token kept until a new one is saved
  await row.getByTestId("dk-token-change").click();
  await expect(row.getByPlaceholder("API key")).toBeVisible();
  await row.getByPlaceholder("API key").press("Escape");
  await expect(row).toContainText("Works");
  // Remove: the token gone from the browser, the field back, the ground as anywhere again
  await row.getByTestId("dk-token-remove").click();
  await expect(row.getByPlaceholder("API key")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("glideline-dk-apikey"))).toBeNull();
  await expect(page.getByTestId("bring-ground")).not.toContainText("DHM", { timeout: 30_000 });
  await expect(page.getByTestId("bring-lidar")).toHaveCount(0);
});

test("the key is checked with Datafordeler: Works, Not accepted (used nowhere then: no DHM), or not reached (Try again)", async ({ page }) => {
  const check = { now: "answer" as "answer" | "offline" };
  await inDenmarkHere(page, { token: false, check });
  const asked: string[] = [];
  page.on("request", r => { if (r.url().includes("GetCapabilities")) asked.push(r.url()); });
  await page.getByTestId("welcome-find").click();
  await page.getByLabel("Search address").fill("Springfield Park");
  await page.getByRole("button", { name: /Springfield Park/ }).first().click();
  await expect(page.locator('[data-testid=import-what][data-here=ready]')).toBeVisible({ timeout: 90_000 });
  const row = page.getByTestId("dk-token");
  // A key Datafordeler refuses: said so, and the ground and trees as without one
  await row.getByPlaceholder("API key").fill("wrong-token");
  await row.getByPlaceholder("API key").press("Enter");
  await expect(row.getByTestId("dk-token-refused")).toHaveText("Not accepted by Datafordeler");
  await expect(row.getByTestId("dk-token-state")).toHaveAttribute("data-state", "refused");
  await expect(page.getByTestId("bring-ground")).not.toContainText("DHM", { timeout: 30_000 });
  await expect(page.getByTestId("bring-lidar")).toHaveCount(0);
  // (only the token went: the height model's capabilities, nothing of the site)
  expect(asked.length).toBeGreaterThan(0);
  const q = new URL(asked[0]).searchParams;
  expect([...q.keys()].sort()).toEqual(["apikey", "request", "service", "version"]);
  expect(asked.every(u => !u.includes("dataforsyningen"))).toBe(true);
  // Another, with Datafordeler out of reach: kept and used, Try again
  check.now = "offline";
  await row.getByTestId("dk-token-change").click();
  await row.getByPlaceholder("API key").fill("test-token");
  await row.getByPlaceholder("API key").press("Enter");
  await expect(row.getByTestId("dk-token-offline")).toContainText("Couldn't reach Datafordeler");
  await expect(row).toContainText("Saved");
  await expect(page.getByTestId("bring-ground")).toContainText("DHM 0.4 m", { timeout: 30_000 });
  // Reached again: it works
  check.now = "answer";
  await row.getByTestId("dk-token-again").click();
  await expect(row.getByTestId("dk-token-state")).toHaveAttribute("data-state", "works");
  await expect(row.getByTestId("dk-token-offline")).toHaveCount(0);
  await expect(row).toContainText("Works");
});

test("a site in Denmark comes in on Danmarks Højdemodel: its ground, and the trees standing on it (asked for in pieces, a timed-out one asked again)", async ({ page }) => {
  const asked = await inDenmarkHere(page, { busyFirst: true });
  await importSite(page);
  const doc = await course(page);
  // (each layer by the name the capabilities gave it)
  expect(asked.some(a => a === "terrain EPSG:25832 test-token")).toBe(true);
  expect(asked.some(a => a === "surface EPSG:25832 test-token")).toBe(true);
  // (no piece bigger than Datafordeler answers in time: the surface in more than one)
  expect(asked.filter(a => a.startsWith("surface")).length).toBeGreaterThan(1);
  expect(doc.site.elevationSource).toBe("DHM");
  expect(doc.lidar?.source).toBe("DHM");
  // (the five trees, each where it stands and about as tall)
  const trees = doc.lidar.trees as [number, number, number][];
  expect(trees.length).toBeGreaterThanOrEqual(4);
  expect(trees.length).toBeLessThanOrEqual(6);
  for (const t of trees) { expect(t[2]).toBeGreaterThan(35); expect(t[2]).toBeLessThan(60); }
  // (the ground rises to the east: 2 m in 100 m)
  const rise = await page.evaluate(() => {
    const d = (window as any).__dgCourse(), w = d.canvas.width, h = d.canvas.height;
    const at = (x: number) => { let s = 0, n = 0; for (const [k, v] of Object.entries(d.terrainHeights as Record<string, number>)) { const [kx, ky] = k.split(",").map(Number); if (Math.abs(kx - x) <= d.gridSize && Math.abs(ky - h / 2) <= h * 0.3) { s += v; n++; } } return n ? s / n : 0; };
    return { ft: at(w * 0.9) - at(w * 0.1), across: w * 0.8 };
  });
  expect(rise.ft / rise.across).toBeGreaterThan(0.015);
  expect(rise.ft / rise.across).toBeLessThan(0.025);
});
