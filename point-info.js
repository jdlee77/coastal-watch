// What is under a point on the Map (CONTEXT.md: "Map", "NWS flood alert", "Heavy-rain outlook", "Tsunami inundation layer").
//
//   layersAt(lat, lon, state, fmt) -> [{ kind, color, title, lines: [text], url?, urlLabel? }]
//   tsunamiItem(inside, scenario)  -> the same shape, for DOGAMI's picture layer (the page asks the service, then calls this)
//
// In:  a point, and `state`, what the Map is showing now:
//        { alerts: [NwsAlerts alert] | null,                 // null when the alerts layer is off
//          rain: { days: [ArOutlook day], day: 1..5 } | null, // null when the heavy-rain layer is off
//          counties: [CountyArea county] | null }             // null when the area is not chosen by county
//      and fmt(date), which words a date and time for the viewer.
// Out: one entry for each shaded area that covers the point, worst first. Only layers that are switched on appear, because the
//      point is to name what the viewer can see. A Station can sit inside several at once; the page shows them all.
//
// Works in the page (as a global) and in Node (require).
(function (root) {
  "use strict";
  const node = typeof module === "object" && module.exports;
  const Alerts = node ? require("./nws-alerts.js") : root.NwsAlerts;
  const Ar = node ? require("./ar.js") : root.ArOutlook;
  const Counties = node ? require("./county-area.js") : root.CountyArea;

  function layersAt(lat, lon, state, fmt) {
    const out = [], st = state || {};
    for (const a of st.alerts || []) {
      if (!Alerts.covers(a, lat, lon)) continue;
      out.push({ kind: "alert", color: Alerts.colorOf(a.type), title: `NWS ${a.type}`, url: /^[A-Z]{3}$/.test(a.wfo) ? `https://www.weather.gov/${a.wfo.toLowerCase()}/` : "https://www.weather.gov/", urlLabel: "Forecast office page",
        lines: [`Issued by NWS ${a.wfo}${a.issued ? " " + fmt(a.issued) : ""}.`, a.expires ? `In effect until ${fmt(a.expires)}.` : "No end time given.", Alerts.MEANING[a.kind]].filter(Boolean) });
    }
    if (st.rain) {
      const level = d => { let n = 0; for (const f of (d && d.features) || []) if (Alerts.covers({ geometry: f.geometry }, lat, lon)) n = Math.max(n, +f.properties.dn); return n; };
      const here = st.rain.days.map((d, i) => ({ day: i + 1, n: d ? level(d) : -1, d }));
      const sel = here[st.rain.day - 1];
      if (sel && sel.n > 0) {
        const c = Ar.CATEGORIES[sel.n];
        out.push({ kind: "rain", color: c.fill, title: `Heavy-rain outlook, day ${sel.day}: ${c.name}`, url: "https://www.wpc.ncep.noaa.gov/qpf/excessive_rainfall_outlook_ero.php", urlLabel: "NWS Weather Prediction Center",
          lines: [`${c.name} risk: at least a ${c.chance} chance of rain heavy enough to cause flash flooding.`, sel.d.valid ? `Valid ${sel.d.valid}.` : "",
            (() => { const o = here.filter(h => h.day !== sel.day && h.n > 0).map(h => `day ${h.day} ${Ar.CATEGORIES[h.n].name}`); return o.length ? "Other days at this point: " + o.join(", ") + "." : ""; })(),
            "A forecast of rain, not of flooding at a Station."].filter(Boolean) });
      } else if (sel && sel.n === -1) out.push({ kind: "rain", color: "#999999", title: `Heavy-rain outlook, day ${sel.day}: could not be read`, lines: ["The outlook for this day could not be loaded."] });
    }
    for (const c of st.counties || []) {
      if (Counties.milesTo(c, lat, lon) > 0) continue;
      out.push({ kind: "county", color: "#5b4b8a", title: `${c.name} (${c.state}): part of the chosen area`,
        lines: [c.coastal ? `On the ocean coast, so wave buoys up to ${Counties.OFFSHORE_NM} nautical miles offshore are included.` : "Not on the ocean coast: only Stations in the county are included."] });
    }
    return out;
  }

  function tsunamiItem(inside, scenario) {
    const url = "https://www.oregongeology.org/tsunami/";
    if (inside === null) return { kind: "tsunami", color: "#999999", title: "Tsunami inundation: could not be checked", lines: ["DOGAMI's map service did not answer."], url, urlLabel: "DOGAMI tsunami maps" };
    return { kind: "tsunami", color: "#1f6fb2", title: inside ? `Tsunami inundation: inside the modeled flooded area (${scenario})` : `Tsunami inundation: outside the modeled flooded area (${scenario})`, url, urlLabel: "DOGAMI tsunami maps",
      lines: ["A planning map of what could happen in a large event, not a forecast. It says nothing about whether a tsunami is coming."] };
  }

  const api = { layersAt, tsunamiItem };
  if (node) module.exports = api; else root.PointInfo = api;
})(this);
