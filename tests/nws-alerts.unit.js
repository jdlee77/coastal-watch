// NWS flood alerts (nws-alerts.js), tested with made-up alerts shaped like the NWS map service's answer.
// Run: node --test tests/nws-alerts.unit.js  (part of npm test). No browser, no recordings.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { floodAlerts, covers, colorOf } = require("../nws-alerts.js");
const NOW = new Date("2026-12-01T12:00:00-08:00");
const box = (w, s, e, n) => ({ type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] });
const alert = (prod_type, extra = {}, geometry = box(-125, 44, -124, 45)) => ({ type: "Feature", properties: { prod_type, wfo: "KPQR", expiration: "2026-12-02T04:00:00-08:00", ...extra }, geometry });
const fc = (...features) => ({ type: "FeatureCollection", features });
const types = list => list.map(a => a.type);

test("only flood alerts are kept: coastal flood, flood, flash flood, storm surge and high surf", () => {
  const kept = floodAlerts(fc(alert("Coastal Flood Advisory"), alert("Flood Warning"), alert("Flash Flood Watch"), alert("Storm Surge Warning"),
    alert("High Surf Advisory"), alert("Small Craft Advisory"), alert("Freeze Warning"), alert("Flood Statement"), alert("Winter Weather Advisory")), NOW);
  assert.deepEqual(types(kept).sort(), ["Coastal Flood Advisory", "Flash Flood Watch", "Flood Warning", "High Surf Advisory", "Storm Surge Warning"]);
});

test("an alert past its expiry is dropped; one with no expiry is kept", () => {
  const kept = floodAlerts(fc(alert("Flood Warning", { expiration: "2026-12-01T11:59:00-08:00" }), alert("Flood Watch", { expiration: " " }),
    alert("Flood Advisory", { expiration: "2026-12-01T12:00:01-08:00" })), NOW);
  assert.deepEqual(types(kept).sort(), ["Flood Advisory", "Flood Watch"]);
  assert.equal(kept.find(a => a.type === "Flood Watch").expires, null);
});

test("warnings come first, then watches, then advisories; the office loses its K", () => {
  const kept = floodAlerts(fc(alert("Coastal Flood Advisory"), alert("Flood Watch"), alert("Coastal Flood Warning")), NOW);
  assert.deepEqual(kept.map(a => a.kind), ["warning", "watch", "advisory"]);
  assert.equal(kept[0].wfo, "PQR");
});

test("an alert with no area, or a missing answer, gives nothing", () => {
  assert.deepEqual(floodAlerts(fc({ type: "Feature", properties: { prod_type: "Flood Warning" }, geometry: null }), NOW), []);
  assert.deepEqual(floodAlerts(null, NOW), []);
  assert.deepEqual(floodAlerts({}, NOW), []);
});

test("covers: a point inside the polygon, not outside, not in a hole", () => {
  const [a] = floodAlerts(fc(alert("Flood Warning")), NOW);
  assert.equal(covers(a, 44.5, -124.5), true);
  assert.equal(covers(a, 44.5, -123.5), false);
  assert.equal(covers(a, 45.5, -124.5), false);
  const holed = { type: "Polygon", coordinates: [box(-125, 44, -124, 45).coordinates[0], [[-124.6, 44.4], [-124.4, 44.4], [-124.4, 44.6], [-124.6, 44.6], [-124.6, 44.4]]] };
  const [h] = floodAlerts(fc(alert("Flood Warning", {}, holed)), NOW);
  assert.equal(covers(h, 44.5, -124.5), false);
  assert.equal(covers(h, 44.1, -124.9), true);
});

test("covers works for a MultiPolygon", () => {
  const multi = { type: "MultiPolygon", coordinates: [box(-125, 44, -124, 45).coordinates, box(-120, 40, -119, 41).coordinates] };
  const [a] = floodAlerts(fc(alert("Flood Warning", {}, multi)), NOW);
  assert.equal(covers(a, 40.5, -119.5), true);
  assert.equal(covers(a, 42, -122), false);
});

test("the NWS colors: a Coastal Flood Advisory is lawn green, an unknown type is grey", () => {
  assert.equal(colorOf("Coastal Flood Advisory"), "#7cfc00");
  assert.equal(colorOf("Flash Flood Warning"), "#8b0000");
  assert.equal(colorOf("Something New"), "#808080");
});
