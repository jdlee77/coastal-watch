// Areas chosen by state and county (county-area.js), on recorded NWS county borders and coastal-waters zones for Oregon.
// Run: node --test tests/county-area.unit.js  (part of npm test). No browser.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const CA = require("../county-area.js");
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", f), "utf8"));
const all = read("nws-county-geometry-OR.json").features.map(CA.prepare);
const zones = read("nws-coastal-zones-OR.json").features;
CA.markCoastal(all, zones);
const county = n => all.find(c => c.name === n);
const keepFor = (...names) => CA.selector(names.map(county));

test("the coastal Oregon counties are found, and the inland ones are not", () => {
  const coastal = all.filter(c => c.coastal).map(c => c.name).sort();
  for (const n of ["Clatsop", "Tillamook", "Lincoln", "Lane", "Douglas", "Coos", "Curry"]) assert.ok(coastal.includes(n), n + " is on the coast");
  for (const n of ["Baker", "Malheur", "Harney", "Deschutes", "Jackson", "Josephine", "Marion", "Linn"]) assert.ok(!coastal.includes(n), n + " is inland");
});

test("a coastal county's search box reaches 100 nautical miles out; an inland county's does not", () => {
  const lincoln = county("Lincoln"), baker = county("Baker");
  const a = CA.searchBox([lincoln]), b = CA.searchBox([baker]);
  const west = (lincoln.bbox[0] - a[0]) * 69 * Math.cos(44.6 * Math.PI / 180);
  assert.ok(west > 114 && west < 118, "about 115 miles west of the coast, got " + west);
  assert.ok(lincoln.bbox[0] - a[0] > baker.bbox[0] - b[0] + 1.5);
  assert.ok(baker.bbox[0] - b[0] < 0.1, "an inland county's box is its own");
});

test("a wave buoy 90 nautical miles off Lincoln County is in; one 130 nautical miles off is out; both are out for an inland county", () => {
  const keep = keepFor("Lincoln");
  const coastLon = -124.07; // Lincoln County's coast at its middle, about
  const off = nm => ({ kind: "wave_buoy", lat: 44.6, lon: coastLon - nm * 1.150779 / (69 * Math.cos(44.6 * Math.PI / 180)) });
  assert.strictEqual(keep(off(90)), true);
  assert.strictEqual(keep(off(130)), false);
  assert.strictEqual(keepFor("Baker")(off(90)), false);
});

test("the offshore reach is for wave buoys only: a river gauge or tide gauge out at sea is not taken in", () => {
  const keep = keepFor("Lincoln");
  assert.strictEqual(keep({ kind: "river_gage", lat: 44.6, lon: -125.5 }), false);
  assert.strictEqual(keep({ kind: "tide_gauge", lat: 44.6, lon: -125.5 }), false);
});

test("a river gauge is in only inside the chosen county", () => {
  const keep = keepFor("Lincoln");
  assert.strictEqual(keep({ kind: "river_gage", lat: 44.64, lon: -123.6 }), true);   // inside Lincoln
  assert.strictEqual(keep({ kind: "river_gage", lat: 45.2, lon: -123.2 }), false);   // well inland, Polk or Marion
  assert.strictEqual(keep({ kind: "river_gage", lat: 46.0, lon: -123.7 }), false);   // Clatsop
});

test("a tide gauge on a pier a mile off the shore is in; one in the next county is out", () => {
  const keep = keepFor("Lincoln");
  assert.strictEqual(keep({ kind: "tide_gauge", lat: 44.625, lon: -124.1 }), true);
  assert.strictEqual(keep({ kind: "tide_gauge", lat: 46.2, lon: -123.8 }), false);
});

test("several counties together take in each one's Stations", () => {
  const keep = keepFor("Lincoln", "Clatsop");
  assert.strictEqual(keep({ kind: "river_gage", lat: 46.0, lon: -123.7 }), true);
  assert.strictEqual(keep({ kind: "river_gage", lat: 44.64, lon: -123.6 }), true);
});

test("names: one, a few, many, and a whole state", () => {
  assert.strictEqual(CA.areaName([county("Lincoln")]), "Lincoln (OR)");
  assert.strictEqual(CA.areaName(["Lincoln", "Lane"].map(county)), "Lincoln, Lane (OR)");
  assert.strictEqual(CA.areaName(all.slice(0, 5)), "5 counties (OR)");
  assert.strictEqual(CA.areaName(all, { OR: "Oregon" }, true), "Oregon");
});

test("a county with no coastal zones near it is not coastal, and a missing zone list leaves every county inland", () => {
  const copy = all.map(c => ({ ...c }));
  CA.markCoastal(copy, []);
  assert.ok(copy.every(c => !c.coastal));
});

test("an inland county near the coast does not take in offshore buoys, even ones closer than 100 nautical miles", () => {
  assert.strictEqual(county("Polk").coastal, false);
  const stonewall = { kind: "wave_buoy", lat: 44.679, lon: -124.535 }; // 20 nautical miles off Newport
  assert.strictEqual(keepFor("Polk")(stonewall), false);
  assert.strictEqual(keepFor("Lincoln")(stonewall), true);
});
