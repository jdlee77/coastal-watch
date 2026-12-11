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

  function trendOf(series, kind) {
    const rule = RULES[kind];
    const pts = (series || []).filter(p => p && Number.isFinite(p.t) && Number.isFinite(p.v));
    if (!rule || pts.length < 2) return null;
    const last = pts.reduce((a, p) => (p.t > a.t ? p : a));
    const back = rule.hours * 3600e3, want = last.t - back;
    let then = null;
    for (const p of pts) {
      const gap = last.t - p.t;
      if (gap < back / 2 || gap > back * 1.5) continue;
      if (!then || Math.abs(p.t - want) < Math.abs(then.t - want)) then = p;
    }
    if (!then) return null;
    const change = +(last.v - then.v).toFixed(2);
    const dir = Math.abs(change) < rule.steady ? "steady" : change > 0 ? "up" : "down";
    return { dir, change, hours: rule.hours };
  }

  const api = { trendOf };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Trend = api;
})(this);
