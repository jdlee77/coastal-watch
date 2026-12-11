// Trend rules (trend.js), tested through trendOf with made-up Readings.
// Run: node --test tests/trend.unit.js  (part of npm test). No browser, no recordings.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { trendOf, alarmOf } = require("../trend.js");
// Look-back periods and steady bands come from CONTEXT.md ("Trend"), not from the module.
const H = 3600e3, T0 = Date.parse("2026-12-01T12:00:00Z");
const at = (hoursAgo, v) => ({ t: T0 - hoursAgo * H, v });

test("a tide gauge compares with the Reading an hour earlier", () => {
  assert.deepEqual(trendOf([at(1, 5.0), at(0.5, 5.4), at(0, 5.8)], "tide_gauge"), { dir: "up", change: 0.8, hours: 1, fast: null });
  assert.equal(trendOf([at(1, 6.0), at(0, 5.2)], "tide_gauge").dir, "down");
});

test("a move smaller than 0.1 ft in an hour is steady for tide and river gauges", () => {
  assert.equal(trendOf([at(1, 5.0), at(0, 5.09)], "tide_gauge").dir, "steady");
  assert.equal(trendOf([at(1, 5.0), at(0, 4.91)], "river_gage").dir, "steady");
  assert.equal(trendOf([at(1, 5.0), at(0, 5.1)], "river_gage").dir, "up");
});

test("a wave buoy looks back 3 hours and is steady within 1 ft", () => {
  assert.equal(trendOf([at(1, 8), at(0, 12)], "wave_buoy"), null, "an hour is too short a look-back for waves");
  assert.equal(trendOf([at(3, 8), at(0, 8.9)], "wave_buoy").dir, "steady");
  assert.deepEqual(trendOf([at(3, 8), at(0, 10)], "wave_buoy"), { dir: "up", change: 2, hours: 3, fast: null });
});

test("the Reading closest to the look-back time is used, in any order", () => {
  assert.equal(trendOf([at(0, 5.0), at(0.6, 9.0), at(1, 4.0), at(1.4, 9.0)], "tide_gauge").change, 1);
});

test("no trend without a Reading within half to one and a half look-back periods", () => {
  assert.equal(trendOf([at(0.4, 5), at(0, 6)], "tide_gauge"), null);
  assert.equal(trendOf([at(1.6, 5), at(0, 6)], "tide_gauge"), null);
  assert.equal(trendOf([at(0, 6)], "tide_gauge"), null);
  assert.equal(trendOf([], "river_gage"), null);
  assert.equal(trendOf(null, "river_gage"), null);
});

test("missing values are skipped", () => {
  assert.equal(trendOf([at(1, NaN), at(0, 5)], "tide_gauge"), null);
  assert.equal(trendOf([at(1, 4), at(0.1, 5), { t: T0, v: NaN }], "tide_gauge").change, 1);
});

// The rapid-rise limits come from CONTEXT.md ("Rapid rise"), not from the module.
test("a river rising 0.5 ft in an hour is a rapid rise; 0.49 is not", () => {
  assert.deepEqual(trendOf([at(1, 5), at(0, 5.5)], "river_gage").fast, { what: "river", change: 0.5 });
  assert.equal(trendOf([at(1, 5), at(0, 5.49)], "river_gage").fast, null);
  assert.equal(trendOf([at(1, 5.5), at(0, 5)], "river_gage").fast, null, "falling is not a rapid rise");
});

test("a river in a tidal reach needs 1.5 ft in an hour", () => {
  assert.equal(trendOf([at(1, 5), at(0, 6.4)], "river_gage", { tidal: true }).fast, null);
  assert.deepEqual(trendOf([at(1, 5), at(0, 6.5)], "river_gage", { tidal: true }).fast, { what: "river", change: 1.5 });
});

test("a tide gauge's rapid rise is its Surge rising 0.4 ft in an hour, whatever the water level does", () => {
  const tide = [at(1, 8), at(0, 5)]; // the tide is falling fast
  assert.deepEqual(trendOf(tide, "tide_gauge", { surge: [at(1, 0.5), at(0, 0.9)] }).fast, { what: "surge", change: 0.4 });
  assert.equal(trendOf(tide, "tide_gauge", { surge: [at(1, 0.5), at(0, 0.89)] }).fast, null);
  assert.equal(trendOf([at(1, 5), at(0, 7)], "tide_gauge").fast, null, "a fast rising tide with no Surge series is only a Trend");
  assert.equal(trendOf(tide, "tide_gauge", { surge: [at(0, 0.9)] }).fast, null);
});

test("a wave buoy has no rapid rise", () => {
  assert.equal(trendOf([at(3, 3), at(0, 20)], "wave_buoy").fast, null);
});

test("a rapid rise is marked only at, or within 3 ft of, the lowest flood level", () => {
  const t = trendOf([at(1, 5), at(0, 6)], "river_gage");
  assert.deepEqual(alarmOf(t, 7.5, 10.5), { what: "river", change: 1 });
  assert.equal(alarmOf(t, 7.49, 10.5), null);
  assert.deepEqual(alarmOf(t, 14, 10.5), { what: "river", change: 1 }, "above the level counts too");
  assert.equal(alarmOf(t, 14, null), null, "no flood level, no mark");
  assert.equal(alarmOf(trendOf([at(1, 5), at(0, 5.1)], "river_gage"), 14, 10.5), null, "no rapid rise");
  assert.equal(alarmOf(null, 14, 10.5), null);
});
