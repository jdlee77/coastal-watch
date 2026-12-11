// Trend rules (trend.js), tested through trendOf with made-up Readings.
// Run: node --test tests/trend.unit.js  (part of npm test). No browser, no recordings.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { trendOf } = require("../trend.js");
// Look-back periods and steady bands come from CONTEXT.md ("Trend"), not from the module.
const H = 3600e3, T0 = Date.parse("2026-12-01T12:00:00Z");
const at = (hoursAgo, v) => ({ t: T0 - hoursAgo * H, v });

test("a tide gauge compares with the Reading an hour earlier", () => {
  assert.deepEqual(trendOf([at(1, 5.0), at(0.5, 5.4), at(0, 5.8)], "tide_gauge"), { dir: "up", change: 0.8, hours: 1 });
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
  assert.deepEqual(trendOf([at(3, 8), at(0, 10)], "wave_buoy"), { dir: "up", change: 2, hours: 3 });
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
