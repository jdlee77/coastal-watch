// Sitrep (sitrep.js): the PDF's pages, words and links, from made-up report data. No browser, no recordings.
// Run: node --test tests/sitrep.unit.js  (part of npm test).
const test = require("node:test");
const assert = require("node:assert");
const { jsPDF } = require("../vendor/jspdf/jspdf.umd.min.js");
const Sitrep = require("../sitrep.js");

const now = Date.UTC(2026, 11, 12, 18, 0), H = 3600e3;
const pts = f => Array.from({ length: 145 }, (_, i) => { const t = now - 72 * H + i * 30 * 60e3; return { t, v: f((t - now) / H) }; });
const chart = { t0: now - 72 * H, t1: now + 24 * H, now, lo: 2, hi: 13, step: 2, yTicks: [2, 4, 6, 8, 10, 12], xTicks: [{ t: now, label: "Sat 10 AM" }],
  lines: [{ k: "minor", v: 9.5, tag: "NWS" }], observed: pts(t => 7 + 3 * Math.sin(0.5 * t)), expected: [], expectedLabel: "" };
const station = (name, over) => ({ name, kind: "tide_gauge", kindLabel: "Tide gauge", area: "Columbia River mouth", concern: "flooding", value: "10.4 ft", level: "minor", levelLabel: "minor",
  forecastLevel: "minor", stale: false, rapid: false, local: false, age: "4 min ago", time: "Sat, 10:04 AM PST", trend: "rising 0.3 ft in 1 h", surge: "Surge +1.6 ft vs predicted tide",
  forecast: "Next high tide: 9.9 ft", office: "NWS Portland", detail: "",
  sets: [{ tag: "NWS", who: "Portland office flood levels", levels: [["minor", 9.5]], result: "minor" }],
  links: [{ label: "NOAA CO-OPS station page", url: "https://tidesandcurrents.noaa.gov/stationhome.html?id=9439040" }], chart, ...over });
const data = (over) => ({ title: "Coastal Watch situation report", area: "Oregon coast", generated: "Sat Dec 12, 10:30 AM PST", dataAsOf: "10:28 AM PST", demo: false, note: "",
  colors: { action: "#ffeb00", minor: "#ff9f1a", moderate: "#e60000", major: "#b829e8", normal: "#2e7d32", nothr: "#808080", nodata: "#9aa0a6" },
  summary: { total: 2, atFlood: 1, mayFlood: 1, byLevel: { minor: 1 }, rapid: 0, stale: 0, silent: 0 },
  areas: [{ name: "Columbia River mouth", level: "minor", label: "minor", atFlood: 1, mayFlood: 1 }],
  alerts: [{ type: "Coastal Flood Advisory", color: "#7cfc00", office: "NWS KPQR", expires: "Sat 4 AM", covers: "Tillamook Bay", url: "https://www.weather.gov/pqr/" }], alertsOk: true,
  stations: [station("Astoria"), station("Garibaldi", { concern: "possible", level: "normal", levelLabel: "below flood" })],
  sources: [{ label: "NOAA CO-OPS", url: "https://tidesandcurrents.noaa.gov/" }], notes: ["Not an official warning product."], ar: null, ...over });
const pdf = (d, o) => { const doc = Sitrep.build(jsPDF, d, o); return { doc, text: Buffer.from(doc.output("arraybuffer")).toString("latin1") }; };

test("the three levels of detail give a one-page overview, an overview with a table, and a block for each Station", () => {
  const a = pdf(data(), { detail: "overview" }), b = pdf(data(), { detail: "table" }), c = pdf(data(), { detail: "full" });
  assert.strictEqual(a.doc.getNumberOfPages(), 1);
  assert.ok(!a.text.includes("Astoria"), "the overview names no Station");
  assert.ok(b.text.includes("(1. Astoria)") && !b.text.includes("Station detail"));
  assert.ok(c.text.includes("Station detail") && c.text.includes("Reading time: Sat, 10:04 AM PST"));
  assert.ok(c.doc.getNumberOfPages() > b.doc.getNumberOfPages());
});

test("every source is a clickable link in the PDF", () => {
  const { text } = pdf(data(), { detail: "full" });
  for (const u of ["https://tidesandcurrents.noaa.gov/stationhome.html?id=9439040", "https://www.weather.gov/pqr/", "https://tidesandcurrents.noaa.gov/"])
    assert.ok(text.includes(`/URI (${u})`), u);
});

test("parts left out of the choices are left out of the PDF", () => {
  const { text } = pdf(data(), { detail: "full", show: { alerts: false, areas: false, levels: false, trend: false, forecast: false, chart: false, links: false } });
  for (const gone of ["NWS flood alerts", "Coastal areas", "Portland office flood levels", "Trend: rising", "Next high tide: 9.9 ft", "Solid: Readings", "Sources:"]) assert.ok(!text.includes(gone), gone);
  assert.ok(!text.includes("/URI (https://www.weather.gov/pqr/)"));
});

test("a demo report says so on every page and has no link to a real station", () => {
  const d = data({ demo: true }); for (const s of d.stations) s.links = [];
  const { doc, text } = pdf(d, { detail: "full" });
  assert.ok(text.includes("every Reading and alert in this report is made up"));
  assert.strictEqual((text.match(/DEMO - MADE-UP DATA/g) || []).length, doc.getNumberOfPages());
  assert.ok(!text.includes("stationhome"));
});

test("with no Station of concern the report says so", () => {
  const { text } = pdf(data({ stations: [], summary: { total: 0, byLevel: {} }, alerts: [] }), { detail: "table" });
  assert.ok(text.includes("No Station is at, or forecast to reach, its minor flood level."));
  assert.ok(text.includes("No NWS flood alert is in effect"));
});

test("an alert service that could not be read is not reported as no alerts", () => {
  const { text } = pdf(data({ alerts: [], alertsOk: false }), { detail: "overview" });
  assert.ok(text.includes("could not be read"));
});

test("signs the built-in PDF font cannot draw are swapped for plain ones", () => {
  assert.strictEqual(Sitrep.clean("a \u2212 b \u25B2 \u2192 \u2265"), "a - b ^ -> >=");
});

test("the notes and page numbers are printed", () => {
  const { text } = pdf(data({ note: "For the 6 PM briefing" }), { detail: "table" });
  assert.ok(text.includes("For the 6 PM briefing") && text.includes("Page 1 of 1"));
});

// ---- Contents and the map overview ----
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAQACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD0Siiiuw5AooooA//Z";
const map = over => ({ image: JPEG, w: 1064, h: 540, markers: [{ n: 1, fx: 0.3, fy: 0.4, color: "#ff9f1a" }, { n: 2, fx: 0.6, fy: 0.5, color: "#2e7d32" }],
  others: [{ fx: 0.2, fy: 0.2 }], outlines: [[[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9], [0.1, 0.1]]], key: [{ label: "minor", color: "#ff9f1a" }],
  credit: "Base map: USGS The National Map.", ...over });
const many = n => Array.from({ length: n }, (_, i) => station("Station number " + (i + 1)));
const linkPages = text => [...text.matchAll(/\/Subtype \/Link [^>]*\/Dest \[/g)].length; // jumps inside the report (not the bookmarks, not web links)

test("the contents list each part of the report, with its page, and each line is a jump to that page", () => {
  const { doc, text } = pdf(data({ map: map() }), { detail: "full" });
  assert.ok(text.includes("(Contents)"));
  for (const t of ["Summary", "Map overview", "Coastal areas", "NWS flood alerts", "Stations of concern", "Station detail", "Sources and notes"]) assert.ok(text.includes(`(${t})`), t);
  assert.ok(linkPages(text) >= 7, "a jump for each line");
  assert.ok(doc.getNumberOfPages() > 2);
  // The last page is the one the contents give for Sources and notes.
  const n = doc.getNumberOfPages();
  doc.setPage(1);
  assert.ok(text.includes(`(${n})`), "the page number of Sources and notes is printed");
});

test("full detail lists each Station in the contents, numbered, and the PDF has bookmarks for the parts and the Stations", () => {
  const { text } = pdf(data({ map: map() }), { detail: "full" });
  assert.ok(text.includes("(1. Astoria)") && text.includes("(2. Garibaldi)"));
  assert.ok(text.includes("/Type /Outlines"));
  assert.ok((text.match(/\/Title \(/g) || []).length >= 9, "bookmarks for parts and Stations");
});

test("a long list of Stations is cut off in the contents at 40, and says the bookmarks have the rest", () => {
  const { text } = pdf(data({ stations: many(55), summary: { total: 55, byLevel: {} }, map: null }), { detail: "full" });
  assert.ok(text.includes("(40. Station number 40)"));
  assert.ok(text.includes("and 15 more: see the bookmarks"));
  assert.ok(text.includes("(55. Station number 55)"), "the bookmarks and the block still have number 55");
});

test("the contents can be left out", () => {
  const { text } = pdf(data({ map: map() }), { detail: "full", show: { toc: false } });
  assert.ok(!text.includes("(Contents)"));
});

test("the overview map prints the picture, a marker for each Station of concern and the credit", () => {
  const { text } = pdf(data({ map: map() }), { detail: "table" });
  assert.ok(text.includes("/Subtype /Image"));
  assert.ok(text.includes("(Base map: USGS The National Map.)"));
  assert.ok(text.includes("(1)") && text.includes("(2)"));
});

test("in full detail each marker jumps to its Station's block, and in the table it does not", () => {
  const full = pdf(data({ map: map() }), { detail: "full" }).text, table = pdf(data({ map: map() }), { detail: "table" }).text;
  // Full: 7 lines of contents + 2 Stations in the contents + 2 markers. Table: 6 lines of contents, no Station blocks to jump to.
  assert.strictEqual(linkPages(full), 11);
  assert.strictEqual(linkPages(table), 6);
});

test("when the base map could not be loaded the report says so and still places the Stations", () => {
  const { text } = pdf(data({ map: map({ image: null }) }), { detail: "table" });
  assert.ok(!text.includes("/Subtype /Image"));
  assert.ok(text.includes("The base map could not be loaded"));
  assert.ok(text.includes("(1)"));
});

test("the map can be left out, and a report with no map leaves it out", () => {
  assert.ok(!pdf(data({ map: map() }), { detail: "table", show: { map: false } }).text.includes("(Map overview)"));
  assert.ok(!pdf(data({ map: null }), { detail: "table" }).text.includes("(Map overview)"));
});

test("the pages in the contents are the pages the headings are on: in order, within the report, and the Stations after Station detail", () => {
  const { doc } = pdf(data({ stations: many(30), summary: { total: 30, byLevel: {} }, map: map() }), { detail: "full" });
  const m = doc.cwMarks, pages = doc.getNumberOfPages();
  assert.ok(m.length >= 33);
  for (let i = 1; i < m.length; i++) assert.ok(m[i].page >= m[i - 1].page, m[i].title + " is not before the heading above it");
  assert.ok(m.every(x => x.page >= 1 && x.page <= pages));
  assert.ok(m.find(x => x.id === "st29").page > m.find(x => x.id === "detail").page);
  assert.strictEqual(m.find(x => x.id === "sources").page, pages);
  // Printing the page numbers moves nothing: building again gives the same pages.
  assert.deepStrictEqual(pdf(data({ stations: many(30), summary: { total: 30, byLevel: {} }, map: map() }), { detail: "full" }).doc.cwMarks, m);
});

test("a county outline that runs far past the map is cut at the map's edge, in the lines themselves", () => {
  // Segments: inside, crossing out, wholly outside, and passing right through.
  assert.deepStrictEqual(Sitrep.clipSegment(0.2, 0.2, 0.4, 0.4), [0.2, 0.2, 0.4, 0.4]);
  const out = Sitrep.clipSegment(0.5, 0.5, 3, 0.5); assert.deepStrictEqual(out, [0.5, 0.5, 1, 0.5]);
  assert.strictEqual(Sitrep.clipSegment(2, 2, 3, 3), null);
  assert.deepStrictEqual(Sitrep.clipSegment(-1, 0.5, 2, 0.5), [0, 0.5, 1, 0.5]);
  assert.strictEqual(Sitrep.clipSegment(-1, -1, -0.5, 2), null);
});

test("the map's pictures and lines stay inside the map even when the outline is huge, and the PDF does not depend on a clipping path", () => {
  const big = map({ outlines: [[[-40, -40], [50, -30], [60, 70], [-30, 80], [-40, -40]]], markers: [], others: [] });
  const { text } = pdf(data({ map: big }), { detail: "table" });
  assert.ok(!/ W n\b/.test(text), "no clipping path");
  // Every dashed line is drawn between two points inside the map's rectangle (the page is 612 x 792 points, map 532 wide).
  const content = text.slice(text.indexOf("stream"));
  const nums = [...content.matchAll(/(-?[\d.]+) (-?[\d.]+) m\n(-?[\d.]+) (-?[\d.]+) l\nS/g)];
  assert.ok(nums.length > 0, "the test finds the drawn lines");
  for (const m of nums) for (const v of [m[1], m[3]]) assert.ok(+v >= 39 && +v <= 573, "x " + v + " is inside the page margins");
});
