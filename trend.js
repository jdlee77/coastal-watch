// Trend of a Station (CONTEXT.md: "Trend").
//
//   trendOf(series, kind) -> { dir: "up" | "down" | "steady", change, hours } or null
//
// In:  a Station's recent Readings as [{ t: milliseconds, v: feet }] (any order), and its kind
//      (tide_gauge, river_gage or wave_buoy).
// Out: how far the latest Reading has moved since the Reading closest to one look-back
//      period earlier: "steady" when the move is smaller than the kind's steady band.
//      null when there is no Reading close enough to the look-back time to compare with.
//
// A Trend can also be a rapid rise (CONTEXT.md: "Rapid rise"), Coastal Watch's own rule, not an agency's:
//   - river gauge: up 0.5 ft or more in an hour (1.5 ft for a gauge in a tidal reach, where the tide moves it up to
//     about 1.3 ft an hour); this is far above the usual 0.1 ft, and about the top 0.5% of a month of Oregon gauges;
//   - tide gauge: its Surge (water level above the predicted tide) up 0.4 ft or more in an hour; the water level
//     itself rises over 1.5 ft an hour on every ordinary tide, so it cannot be used.
// alarmOf then says whether a rapid rise is worth a different mark: only for a Station at, or within 3 ft of,
// its lowest flood level; a Station with no flood level is never marked.
//
// Rules per kind (one look-back period and one steady band each):
//   - tide gauge:  1 hour,  steady within 0.1 ft (water level, so it follows the tide);
//   - river gauge: 1 hour,  steady within 0.1 ft;
//   - wave buoy:   3 hours, steady within 1 ft (wave height varies from one Reading to the next).
// The Reading compared with must lie between half and one and a half look-back periods
// before the latest, so a gap in the record gives no trend rather than a wrong one.
//
// Works in the page (as a global) and in Node (require), so its tests need no browser.
(function (root) {
  "use strict";
  const RULES = {
    tide_gauge: { hours: 1, steady: 0.1 },
    river_gage: { hours: 1, steady: 0.1 },
    wave_buoy: { hours: 3, steady: 1 },
  };

  const RAPID = { river: 0.5, riverTidal: 1.5, surge: 0.4 };
  const NEAR_LEVEL_FT = 3;

  // Change from the Reading closest to one look-back period earlier to the latest, or null.
  function changeOver(series, hours) {
    const pts = (series || []).filter(p => p && Number.isFinite(p.t) && Number.isFinite(p.v));
    if (pts.length < 2) return null;
    const last = pts.reduce((a, p) => (p.t > a.t ? p : a));
    const back = hours * 3600e3, want = last.t - back;
    let then = null;
    for (const p of pts) {
      const gap = last.t - p.t;
      if (gap < back / 2 || gap > back * 1.5) continue;
      if (!then || Math.abs(p.t - want) < Math.abs(then.t - want)) then = p;
    }
    return then ? +(last.v - then.v).toFixed(2) : null;
  }

  // opts.surge: a tide gauge's Surge series (same shape); opts.tidal: a river gauge in a tidal reach.
  function trendOf(series, kind, opts) {
    const rule = RULES[kind];
    if (!rule) return null;
    const change = changeOver(series, rule.hours);
    if (change == null) return null;
    const dir = Math.abs(change) < rule.steady ? "steady" : change > 0 ? "up" : "down";
    let fast = null;
    if (kind === "river_gage" && change >= (opts && opts.tidal ? RAPID.riverTidal : RAPID.river)) fast = { what: "river", change };
    if (kind === "tide_gauge") {
      const sc = changeOver(opts && opts.surge, 1);
      if (sc != null && sc >= RAPID.surge) fast = { what: "surge", change: sc };
    }
    return { dir, change, hours: rule.hours, fast };
  }

  // The rapid rise worth a different mark, or null. lowest: the Station's lowest flood level in use, in the Reading's feet.
  function alarmOf(trend, value, lowest) {
    if (!trend || !trend.fast || lowest == null || !Number.isFinite(value)) return null;
    return value >= lowest - NEAR_LEVEL_FT ? trend.fast : null;
  }

  const api = { trendOf, alarmOf };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Trend = api;
})(this);
