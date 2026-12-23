// What is under a point (point-info.js): the shaded areas that cover it, from made-up alerts and recorded outlooks and counties.
// Run: node --test tests/point-info.unit.js  (part of npm test). No browser.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const PI = require("../point-info.js");
const Alerts = require("../nws-alerts.js"), Ar = require("../ar.js"), CA = require("../county-area.js");
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", f), "utf8"));
const fmt = d => d.toISOString().slice(0, 16).replace("T", " ");
const box = (w, s, e, n) => ({ type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] });
const NOW = new Date("2026-12-01T12:00:00-08:00");
const alertsAt = (...specs) => Alerts.floodAlerts({ features: specs.map(([type, g, wfo]) => ({ properties: { prod_type: type, wfo: wfo || "KPQR", issuance: "2026-12-01T06:00:00-08:00", expiration: "2026-12-02T04:00:00-08:00" }, geometry: g })) }, NOW);
const titles = items => items.map(i => i.title);

test("an alert's area names the alert, who issued it and when, until when, what it means, and the office page", () => {
  const [it] = PI.layersAt(44.5, -124, { alerts: alertsAt(["Coastal Flood Warning", box(-125, 44, -123, 45)]) }, fmt);
  assert.equal(it.title, "NWS Coastal Flood Warning");
  assert.match(it.lines.join(" "), /Issued by NWS PQR 2026-12-01 14:00/);
  assert.match(it.lines.join(" "), /until 2026-12-02 12:00/);
  assert.match(it.lines.join(" "), /occurring or imminent/);
  assert.equal(it.url, "https://www.weather.gov/pqr/");
  assert.equal(it.color, Alerts.colorOf("Coastal Flood Warning"));
});

test("a point outside every area has nothing; a point in two alert areas has both", () => {
  const al = alertsAt(["Coastal Flood Advisory", box(-125, 44, -123, 45)], ["High Surf Advisory", box(-124.5, 44.2, -123.5, 44.8)]);
  assert.deepEqual(PI.layersAt(40, -120, { alerts: al }, fmt), []);
  assert.deepEqual(titles(PI.layersAt(44.5, -124, { alerts: al }, fmt)).sort(), ["NWS Coastal Flood Advisory", "NWS High Surf Advisory"]);
  assert.deepEqual(titles(PI.layersAt(44.1, -124.9, { alerts: al }, fmt)), ["NWS Coastal Flood Advisory"]);
});

test("a layer that is switched off is not described", () => {
  const al = alertsAt(["Coastal Flood Warning", box(-125, 44, -123, 45)]);
  assert.deepEqual(PI.layersAt(44.5, -124, { alerts: null }, fmt), []);
  assert.equal(PI.layersAt(44.5, -124, { alerts: al }, fmt).length, 1);
});

const days = [1, 2, 3, 4, 5].map(n => Ar.outlookDay(n, read(`wpc-ero-day${n}.json`)));
const inside = f => { const ring = f.geometry.type === "Polygon" ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]; return [ring.reduce((t, p) => t + p[1], 0) / ring.length, ring.reduce((t, p) => t + p[0], 0) / ring.length]; };

test("a heavy-rain area gives its category, the chance, when it is valid, and the other days that cover the point", () => {
  const f = days[0].features[0], [lat, lon] = inside(f);
  assert.ok(Alerts.covers({ geometry: f.geometry }, lat, lon), "the test point is inside the polygon");
  const items = PI.layersAt(lat, lon, { rain: { days, day: 1 } }, fmt);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Heavy-rain outlook, day 1: Marginal");
  assert.match(items[0].lines.join(" "), /at least a 5% chance/);
  assert.match(items[0].lines.join(" "), /Valid 16Z 12\/23\/26/);
  assert.match(items[0].lines.join(" "), /not of flooding at a Station/);
  assert.equal(items[0].color, Ar.CATEGORIES[1].fill);
});

test("heavy rain: a day with no polygon at the point has none; a day that could not be read says so", () => {
  const [lat, lon] = inside(days[0].features[0]);
  assert.deepEqual(PI.layersAt(lat, lon, { rain: { days, day: 3 } }, fmt), []);
  const unread = PI.layersAt(lat, lon, { rain: { days: [null, ...days.slice(1)], day: 1 } }, fmt);
  assert.match(unread[0].title, /day 1: could not be read/);
});

test("a county in the chosen area is named, and says whether the offshore reach applies", () => {
  const all = read("nws-county-geometry-OR.json").features.map(CA.prepare); CA.markCoastal(all, read("nws-coastal-zones-OR.json").features);
  const lincoln = all.find(c => c.name === "Lincoln"), baker = all.find(c => c.name === "Baker");
  const a = PI.layersAt(44.64, -123.9, { counties: [lincoln, baker] }, fmt);
  assert.deepEqual(titles(a), ["Lincoln (OR): part of the chosen area"]);
  assert.match(a[0].lines[0], /100 nautical miles/);
  const b = PI.layersAt(44.8, -117.7, { counties: [lincoln, baker] }, fmt);
  assert.match(b[0].lines[0], /Not on the ocean coast/);
});

test("the tsunami layer: inside, outside, and could not be checked", () => {
  assert.match(PI.tsunamiItem(true, "Cascadia XL1").title, /inside the modeled flooded area \(Cascadia XL1\)/);
  assert.match(PI.tsunamiItem(false, "Cascadia XL1").title, /outside the modeled flooded area/);
  assert.match(PI.tsunamiItem(null, "x").title, /could not be checked/);
  assert.match(PI.tsunamiItem(true, "x").lines[0], /not a forecast/);
});

test("everything at one point is listed together, the way a Station inside several areas needs", () => {
  const [lat, lon] = inside(days[0].features[0]);
  const al = alertsAt(["Coastal Flood Warning", box(lon - 1, lat - 1, lon + 1, lat + 1)]);
  const items = PI.layersAt(lat, lon, { alerts: al, rain: { days, day: 1 } }, fmt);
  assert.deepEqual(items.map(i => i.kind), ["alert", "rain"]);
});
