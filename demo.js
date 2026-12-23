// Demo mode (CONTEXT.md: "Demo mode"): made-up Readings that show off what the page does.
//
//   scenario(stations, now, Trend) -> { readings, history, alerts }
//
// In:  the Stations of an Area definition (each with a kind), the current time in milliseconds, and the
//      Trend module (trend.js), so Trends and rapid rises are worked out by the same rules as real ones.
// Out: readings: Map(station -> Reading) in the shape the page's own feeds give (without `display`);
//      history: Map(station -> { observed, expected, expectedLabel }) for the Trend graph;
//      alerts: GeoJSON shaped like the NWS map service's answer, with made-up flood alerts.
//
// Nothing here is real. The page marks every screen in Demo mode as such, and Demo Stations get their own
// IDs, so a Local level set in a demo never lands on a real Station.
//
// Works in the page (as a global) and in Node (require), so its tests need no browser.
(function (root) {
  "use strict";
  const H = 3600e3;
  const NWS = { action: 10, minor: 12, moderate: 15.5, major: 19 };
  const TIDE_NWS = { action: 8.5, minor: 9.5, moderate: 11, major: 12.5 };
  const TIDE_NOS = { action: null, minor: 9.8, moderate: 11.3, major: 13 };

  // Every curve is a function of tau, the hours from now (negative = past), in feet.
  // A river or wave height: `base` long ago, reaching `value` now, moving `rate` feet an hour at this moment.
  const approach = (value, base, rate) => {
    if (!rate || value === base) return () => value;
    const T = (value - base) / rate;
    return tau => value - (value - base) * (1 - Math.exp(tau / T));
  };
  // A tide gauge: a tide of 3.5 ft either side of its middle (period 12.42 h), plus a Surge that built over `surgeHours`.
  const A = 3.5, W = 2 * Math.PI / 12.42;
  const tideAt = (value, phase, surge) => {
    const mid = value - surge - A * Math.sin(phase);
    return tau => mid + A * Math.sin(W * tau + phase);
  };
  const surgeAt = (surge, hours) => tau => surge * Math.max(0, 1 + tau / hours);

  const sample = (now, ageMin, from, to, f) => {
    const pts = [], t0 = now - ageMin * 60e3;
    for (let m = from * 60; m <= to * 60; m += 6) pts.push({ t: Math.round(t0 + m * 60e3), v: +f(m / 60).toFixed(2) });
    return pts;
  };

  // [name, what it shows]. Assigned to Stations of each kind in order, then repeated.
  const TIDES = [
    { value: 10.4, phase: 1.2, surge: 1.6, surgeHours: 3, age: 4 },                    // at minor flood, Surge climbing fast: rapid rise
    { value: 8.0, phase: 0.6, surge: 0.3, surgeHours: 6, age: 5, high: 9.9 },          // below flood, but the next high tide reaches minor
    { value: 3.8, phase: 2.6, surge: 0.1, surgeHours: 6, age: 3 },                     // ordinary, falling
    { value: 9.7, phase: 1.4, surge: 0.6, surgeHours: 6, age: 90 },                    // minor flood, but Stale
    { value: 6.3, phase: 0.5, surge: 0.2, surgeHours: 6, age: 4, noLevels: true },     // no published flood level
  ];
  const RIVERS = [
    { value: 19.6, base: 12, rate: 0.3, age: 20, crest: 21 },                          // major flood, still rising
    { value: 16.2, base: 20, rate: -0.35, age: 25 },                                   // moderate flood, falling
    { value: 9.1, base: 3, rate: 0.8, age: 15, crest: 13.5 },                          // rising fast toward flood: rapid rise
    { value: 12.2, base: 12.2, rate: 0, age: 30 },                                     // minor flood, steady
    { value: 4.8, base: 4.8, rate: 0, age: 20 },                                       // ordinary
    { value: 5.5, base: 5.5, rate: 0, age: 30 * 60 },                                  // Silent: nothing for 30 hours
    { value: 6.1, base: 5, rate: 0.2, age: 35 },                                       // ordinary, rising slowly
    { value: 3.3, base: 4, rate: -0.15, age: 10 },                                     // ordinary, falling
    { value: 10.6, base: 8, rate: 0.2, age: 40 },                                      // action level, rising
    { value: 7.0, base: 7, rate: 0, age: 20, noLevels: true },                         // no published flood level
    { value: 4.2, base: 4.2, rate: 0, age: 25 },
    { value: 8.2, base: 9, rate: -0.1, age: 15 },
  ];
  const WAVES = [
    { value: 18.5, base: 9, rate: 1.0, age: 25, detail: "15 s, from NW (310°)" },      // big and building
    { value: 9.0, base: 14, rate: -0.8, age: 30, detail: "12 s, from W (270°)" },      // easing
    { value: 4.2, base: 4.2, rate: 0, age: 30, detail: "9 s, from WNW (290°)" },       // calm
    { error: "no wave data" },                                                         // a buoy with nothing to report
  ];

  function scenario(stations, now, Trend) {
    const readings = new Map(), history = new Map();
    const next = { tide_gauge: 0, river_gage: 0, wave_buoy: 0 };
    for (const s of stations) {
      const list = s.kind === "tide_gauge" ? TIDES : s.kind === "river_gage" ? RIVERS : WAVES;
      const c = list[next[s.kind]++ % list.length];
      if (c.error) { readings.set(s, { t: null, level: null, error: c.error }); continue; }
      const office = s.office || "the NWS forecast office";
      const t = new Date(now - c.age * 60e3);
      if (s.kind === "tide_gauge") {
        const tide = tideAt(c.value, c.phase, c.surge), sg = surgeAt(c.surge, c.surgeHours);
        const f = tau => tide(tau) + sg(tau);
        const obs = sample(now, c.age, -72, 0, f), surgeSeries = sample(now, c.age, -3, 0, sg);
        const last3 = obs.filter(p => p.t >= obs[obs.length - 1].t - 3 * H);
        // The tide as predicted (without the Surge), for the Trend graph.
        const expected = sample(now, 0, -72, 24, tau => tide(tau) + 0);
        readings.set(s, { t, value: c.value, surge: c.surge, office,
          published: c.noLevels ? [] : [{ key: "nws", thr: TIDE_NWS }, { key: "nos", thr: TIDE_NOS }],
          forecast: c.high ? { t: new Date(now + 3 * H), v: c.high, label: "Next high tide (predicted)" } : null,
          trend: Trend.trendOf(last3, "tide_gauge", { surge: surgeSeries }) });
        history.set(s, { observed: obs, expected, expectedLabel: "Predicted tide" });
      } else if (s.kind === "river_gage") {
        const f = approach(c.value, c.base, c.rate);
        const obs = sample(now, c.age, -72, 0, f);
        readings.set(s, { t, value: c.value, office, usgsId: null,
          published: [{ key: "nws", thr: c.noLevels ? null : NWS }],
          forecast: c.crest ? { t: new Date(now + 9 * H), v: c.crest, label: "Forecast crest (NWS)" } : null,
          trend: Trend.trendOf(obs.filter(p => p.t >= obs[obs.length - 1].t - 3 * H), "river_gage", { tidal: false }) });
        history.set(s, { observed: obs, expectedLabel: "NWS forecast",
          expected: c.crest ? sample(now, 0, 0, 72, tau => c.value + (c.crest - c.value) * Math.min(1, tau / 9)) : [] });
      } else {
        const f = approach(c.value, c.base, c.rate);
        const obs = sample(now, c.age, -72, 0, f);
        readings.set(s, { t, value: c.value, detail: c.detail, published: [], forecast: null,
          trend: Trend.trendOf(obs.filter(p => p.t >= obs[obs.length - 1].t - 4 * H), "wave_buoy") });
        history.set(s, { observed: obs, expected: [], expectedLabel: "" });
      }
    }
    return { readings, history, alerts: alertsAt(now) };
  }

  // Two made-up flood alerts over the north and south coast, shaped like the NWS map service's answer.
  function alertsAt(now) {
    const box = (w, s, e, n) => ({ type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] });
    const feat = (prod_type, sig, wfo, hours, geometry) => ({ type: "Feature", geometry,
      properties: { prod_type, msg_type: "FLS", sig, wfo, expiration: new Date(now + hours * H).toISOString(), issuance: new Date(now - H).toISOString() } });
    return { type: "FeatureCollection", features: [
      feat("Coastal Flood Warning", "W", "KPQR", 8, box(-124.3, 45.0, -123.8, 46.0)),
      feat("Coastal Flood Advisory", "Y", "KMFR", 12, box(-124.8, 42.2, -124.2, 43.4)),
    ] };
  }

  // Made-up heavy-rain outlooks for days 1 to 5 over the north coast (GeoJSON shaped like the NWS map service's answer).
  function eroDays(now) {
    const box = (w, s, e, n) => ({ type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] });
    const f = (dn, valid, geometry) => ({ type: "Feature", geometry, properties: { dn, valid_time: valid, issue_time: new Date(now).toISOString() } });
    return [
      { features: [f(2, "DEMO day 1", box(-124.6, 44.6, -123.4, 46.2)), f(3, "DEMO day 1", box(-124.3, 45.0, -123.7, 45.9))] },
      { features: [f(2, "DEMO day 2", box(-124.8, 43.2, -123.6, 45.4))] },
      { features: [f(1, "DEMO day 3", box(-124.8, 42.2, -123.8, 44.0))] },
      { features: [] }, { features: [] },
    ];
  }
  // A made-up AR Outlook, marked as such in its title.
  function arPost(now) {
    return { title: "DEMO: made-up AR Outlook", date: new Date(now).toISOString(), link: "",
      text: "This outlook is made up for Demo mode. An atmospheric river is imagined to reach the north Oregon coast tomorrow and move south, ranking AR 3 (strong) at its peak, with 3 to 5 inches of rain on the coast range." };
  }

  const api = { scenario, alertsAt, eroDays, arPost };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Demo = api;
})(this);
