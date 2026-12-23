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
  assert.ok(!a.text.includes("(Astoria)"), "the overview names no Station");
  assert.ok(b.text.includes("(Astoria)") && !b.text.includes("Station detail"));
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
