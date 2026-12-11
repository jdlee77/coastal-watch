// Local levels and the settings file (CONTEXT.md: "Local level", "Settings file").
//
//   checkLevels(levels)        -> a plain-language problem, or null when the levels can be used
//   settingsFile(settings, at) -> the text of a settings file
//   readSettingsFile(text)     -> { levels, view }, or throws an Error saying what is wrong
//
// Local levels for one Station: { action, minor, moderate, major }, each in feet or null,
// in the Station's own unit (tide gauges: water level above MLLW; river gauges: stage;
// wave buoys: wave height). At least one must be set, and those set must rise in that order.
// Settings: { levels: { "<network>:<station_id>": { name, action, minor, moderate, major } },
//             view: { layout, text, compact, silent } }.
//
// Works in the page (as a global) and in Node (require), so its tests need no browser.
(function (root) {
  "use strict";
  const STEPS = ["action", "minor", "moderate", "major"];
  const VIEW = { layout: ["board", "map", "split"], text: ["normal", "l", "xl"], compact: [true, false], silent: [true, false] };
  const FILE_KIND = "coastal-watch-settings";
  const MAX_FT = 1000;

  function checkLevels(levels) {
    const set = STEPS.filter(k => levels && levels[k] != null);
    if (!set.length) return "Enter at least one level.";
    for (const k of set) {
      const v = levels[k];
      if (typeof v !== "number" || !Number.isFinite(v)) return `The ${k} level is not a number.`;
      if (Math.abs(v) > MAX_FT) return `The ${k} level (${v} ft) is out of range.`;
    }
    for (let i = 1; i < set.length; i++) {
      const lo = set[i - 1], hi = set[i];
      if (!(levels[hi] > levels[lo])) return `The ${hi} level must be higher than the ${lo} level.`;
    }
    return null;
  }

  // Only the four levels are kept, rounded to 0.01 ft; empty steps are null.
  function clean(levels) {
    const out = {};
    for (const k of STEPS) out[k] = levels && levels[k] != null ? Math.round(levels[k] * 100) / 100 : null;
    return out;
  }

  function settingsFile(settings, at) {
    const levels = {};
    for (const [key, l] of Object.entries((settings && settings.levels) || {}))
      levels[key] = { name: l.name || "", ...clean(l) };
    return JSON.stringify({ kind: FILE_KIND, version: 1, saved: (at || new Date()).toISOString(),
                            levels, view: (settings && settings.view) || {} }, null, 1) + "\n";
  }

  function readSettingsFile(text) {
    let d;
    try { d = JSON.parse(text); } catch (e) { throw new Error("This is not a Coastal Watch settings file (it could not be read)."); }
    if (!d || d.kind !== FILE_KIND) throw new Error("This is not a Coastal Watch settings file.");
    if (d.version !== 1) throw new Error("This settings file is from a newer version of Coastal Watch.");
    const levels = {};
    for (const [key, l] of Object.entries(d.levels || {})) {
      if (!/^[A-Z-]+:[\w-]+$/.test(key)) throw new Error(`The file names a Station this page does not know ("${key}").`);
      const problem = checkLevels(l);
      if (problem) throw new Error(`${l && l.name ? l.name : key}: ${problem}`);
      levels[key] = { name: typeof l.name === "string" ? l.name.slice(0, 120) : "", ...clean(l) };
    }
    const view = {};
    for (const [k, allowed] of Object.entries(VIEW))
      if (d.view && allowed.includes(d.view[k])) view[k] = d.view[k];
    return { levels, view };
  }

  const api = { checkLevels, settingsFile, readSettingsFile, STEPS };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LocalLevels = api;
})(this);
