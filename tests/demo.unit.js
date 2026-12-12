// Demo mode (demo.js): the made-up Readings show each feature by the same rules the real ones use.
// Run: node --test tests/demo.unit.js  (part of npm test). No browser, no recordings.
const test = require("node:test");
const assert = require("node:assert");
const Trend = require("../trend.js");
const { scenario } = require("../demo.js");

const NOW = Date.UTC(2026, 11, 12, 18, 0);
const mk = (kind, n) => Array.from({ length: n }, (_, i) => ({ kind, station_id: kind + i, office: "NWS Portland" }));
const stations = [...mk("tide_gauge", 5), ...mk("river_gage", 12), ...mk("wave_buoy", 7)];
const run = () => scenario(stations, NOW, Trend);
const lowest = r => Math.min(...r.published.flatMap(p => Object.values(p.thr || {})).filter(v => v != null));

test("every Station gets a Reading or an error, and a history when it has a Reading", () => {
  const d = run();
  assert.strictEqual(d.readings.size, stations.length);
  for (const [s, r] of d.readings) if (!r.error) assert.ok(d.history.get(s).observed.length > 100, s.station_id);
});

test("a tide gauge in minor flood with the Surge climbing fast is a rapid rise worth marking", () => {
  const r = run().readings.get(stations[0]);
  assert.ok(r.trend.fast && r.trend.fast.what === "surge");
  assert.ok(Trend.alarmOf(r.trend, r.value, lowest(r)));
});

test("a river rising fast toward its flood level is a rapid rise worth marking, and its forecast crest reaches minor flood", () => {
  const r = run().readings.get(stations[5 + 2]);
  assert.ok(r.trend.fast && r.trend.fast.what === "river");
  assert.ok(Trend.alarmOf(r.trend, r.value, lowest(r)));
  assert.ok(r.forecast.v >= 12);
});

test("the demo has rising, falling and steady Trends", () => {
  const dirs = new Set([...run().readings.values()].filter(r => r.trend).map(r => r.trend.dir));
  assert.deepStrictEqual([...dirs].sort(), ["down", "steady", "up"]);
});

test("the demo has a Stale Station, a Silent Station and a Station with no flood level", () => {
  const rs = [...run().readings.values()].filter(r => !r.error);
  const age = r => (NOW - r.t.getTime()) / 60e3;
  assert.ok(stations.slice(0, 5).some((s, i) => age(run().readings.get(s)) > 12));
  assert.ok(rs.some(r => age(r) > 24 * 60));
  assert.ok(rs.some(r => r.published && r.published.length === 0 || (r.published[0] && !r.published[0].thr)));
});

test("the demo has two made-up flood alerts, a Warning and an Advisory", () => {
  const types = run().alerts.features.map(f => f.properties.prod_type);
  assert.deepStrictEqual(types, ["Coastal Flood Warning", "Coastal Flood Advisory"]);
});
