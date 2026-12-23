// NWS flood alerts (CONTEXT.md: "NWS flood alert").
//
//   floodAlerts(geojson, now) -> [{ type, kind, wfo, issued, expires, geometry }], worst first
//   covers(alert, lat, lon)   -> true when the point is inside the alert's area
//   colorOf(type)             -> the NWS map color for that alert type
//
// In:  the GeoJSON the NWS Watch/Warning/Advisory map service gives for an area (one polygon per
//      alert zone), and the current time.
// Out: the active flood alerts only, one per polygon: coastal flood, flood, flash flood, storm surge and
//      high surf Warnings, Watches and Advisories. Anything else (Small Craft, Freeze, Winter Weather,
//      statements) is left out, and so is an alert whose expiry has passed. kind is "warning", "watch"
//      or "advisory"; expires is a Date or null. Worst first: warning, watch, advisory.
//
// Works in the page (as a global) and in Node (require), so its tests need no browser.
(function (root) {
  "use strict";
  const WANTED = /^(Coastal Flood|Lakeshore Flood|Flash Flood|Flood|Storm Surge|High Surf) (Warning|Watch|Advisory)$/;
  const KIND_RANK = { warning: 0, watch: 1, advisory: 2 };
  // The NWS's own colors for these products (weather.gov/help-map), so the map reads like theirs.
  const COLORS = {
    "Coastal Flood Warning": "#228b22", "Coastal Flood Watch": "#66cdaa", "Coastal Flood Advisory": "#7cfc00",
    "Lakeshore Flood Warning": "#228b22", "Lakeshore Flood Watch": "#66cdaa", "Lakeshore Flood Advisory": "#7cfc00",
    "Flood Warning": "#00ff00", "Flood Watch": "#2e8b57", "Flood Advisory": "#00ff7f",
    "Flash Flood Warning": "#8b0000", "Flash Flood Watch": "#2e8b57",
    "Storm Surge Warning": "#b524f2", "Storm Surge Watch": "#db7ff7",
    "High Surf Warning": "#228b22", "High Surf Advisory": "#ba55d3",
  };
  const colorOf = type => COLORS[type] || "#808080";

  function floodAlerts(geojson, now) {
    const t = (now || new Date()).getTime(), out = [];
    for (const f of (geojson && geojson.features) || []) {
      const p = f && f.properties, type = p && (p.prod_type || "").trim();
      if (!type || !WANTED.test(type) || !f.geometry) continue;
      const expires = p.expiration && !isNaN(Date.parse(p.expiration)) ? new Date(p.expiration) : null;
      if (expires && expires.getTime() <= t) continue;
      const issued = p.issuance && !isNaN(Date.parse(p.issuance)) ? new Date(p.issuance) : null;
      out.push({ type, kind: type.split(" ").pop().toLowerCase(), wfo: (p.wfo || "").replace(/^K/, ""), issued, expires, geometry: f.geometry });
    }
    return out.sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.type.localeCompare(b.type));
  }

  // Ray casting; a polygon's first ring is its outside and any others are holes.
  const inRing = (ring, lon, lat) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const inPolygon = (rings, lon, lat) => inRing(rings[0], lon, lat) && !rings.slice(1).some(r => inRing(r, lon, lat));
  function covers(alert, lat, lon) {
    const g = alert.geometry;
    if (g.type === "Polygon") return inPolygon(g.coordinates, lon, lat);
    if (g.type === "MultiPolygon") return g.coordinates.some(rings => inPolygon(rings, lon, lat));
    return false;
  }

  // What each kind of NWS product means, in the NWS's own terms.
  const MEANING = {
    warning: "Warning: the hazardous flooding is occurring or imminent. Take action.",
    watch: "Watch: conditions are favorable for the flooding. Be prepared.",
    advisory: "Advisory: flooding that may be an inconvenience or become more serious. Be aware.",
  };
  const api = { floodAlerts, covers, colorOf, MEANING };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NwsAlerts = api;
})(this);
