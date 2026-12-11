// Local levels and the settings file (local-levels.js), tested with made-up settings.
// Run: node --test tests/local-levels.unit.js  (part of npm test). No browser, no recordings.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { checkLevels, settingsFile, readSettingsFile } = require("../local-levels.js");

test("levels need at least one value, rising from action to major", () => {
  assert.equal(checkLevels({ minor: 10 }), null);
  assert.equal(checkLevels({ action: 9, minor: 10, moderate: 11, major: 12 }), null);
  assert.equal(checkLevels({ action: 9, major: 12 }), null, "steps may be skipped");
  assert.match(checkLevels({}), /at least one/);
  assert.match(checkLevels({ action: null, minor: null }), /at least one/);
  assert.match(checkLevels({ minor: 11, moderate: 10 }), /moderate level must be higher than the minor/);
  assert.match(checkLevels({ action: 10, major: 10 }), /major level must be higher than the action/);
  assert.match(checkLevels({ minor: "10" }), /not a number/);
  assert.match(checkLevels({ minor: Infinity }), /not a number/);
  assert.match(checkLevels({ minor: 5000 }), /out of range/);
});

test("a saved settings file reads back the same", () => {
  const settings = { levels: { "NWPS:TLMO3": { name: "Wilson River", action: 10, minor: 12.345, moderate: null, major: 18 } },
                     view: { layout: "split", text: "xl", compact: true, silent: false } };
  const text = settingsFile(settings, new Date("2026-12-11T20:00:00Z"));
  const back = readSettingsFile(text);
  assert.deepEqual(back.levels, { "NWPS:TLMO3": { name: "Wilson River", action: 10, minor: 12.35, moderate: null, major: 18 } });
  assert.deepEqual(back.view, settings.view);
  assert.equal(JSON.parse(text).saved, "2026-12-11T20:00:00.000Z");
});

test("a file that is not a settings file is refused with a plain reason", () => {
  assert.throws(() => readSettingsFile("not json"), /not a Coastal Watch settings file/);
  assert.throws(() => readSettingsFile('{"type":"FeatureCollection"}'), /not a Coastal Watch settings file/);
  assert.throws(() => readSettingsFile('{"kind":"coastal-watch-settings","version":2}'), /newer version/);
});

test("a file with unusable levels is refused, naming the Station", () => {
  const file = levels => JSON.stringify({ kind: "coastal-watch-settings", version: 1, levels });
  assert.throws(() => readSettingsFile(file({ "CO-OPS:9437540": { name: "Garibaldi", minor: 12, moderate: 11 } })), /^Error: Garibaldi: The moderate/);
  assert.throws(() => readSettingsFile(file({ "<script>": { minor: 1 } })), /does not know/);
});

test("unknown view choices are dropped, not applied", () => {
  const d = readSettingsFile(JSON.stringify({ kind: "coastal-watch-settings", version: 1, levels: {},
    view: { layout: "poster", text: "xl", compact: "yes" } }));
  assert.deepEqual(d.view, { text: "xl" });
});
