// Areas chosen by state and county (CONTEXT.md: "Area of responsibility", "Offshore reach").
//
//   prepare(feature)                      -> a county: { fips, name, state, polys, bbox }
//   markCoastal(counties, zones)          -> sets county.coastal for each (true when it touches the sea)
//   searchBox(counties)                   -> [west, south, east, north] covering the counties and their offshore reach
//   selector(counties)                    -> keep({ kind, lat, lon }) -> true when the Station belongs to the area
//   areaName(counties, stateNames)        -> a short name for the area
//
// In:  GeoJSON features of the counties (NWS County Borders) and of the NWS ocean coastal-waters zones.
// Out: plain objects and a yes/no test. Nothing is fetched here, so the rules are tested without a browser.
//
// The rules:
//   - a river gauge belongs when it is inside a chosen county (within 1 mile, because the boundaries are drawn simply);
//   - a tide gauge belongs when it is inside, or within 3 miles of, a chosen county (gauges sit on piers and in bays);
//   - a wave buoy belongs when it is inside a chosen county, or, if that county is on the coast, within 100 nautical
//     miles of it. That reach is measured from the county, not from the shore, and counts only wave buoys.
//   - a county is on the coast when it touches an NWS ocean coastal-waters zone (bays and tidal estuaries included;
//     the Great Lakes are not the ocean, so a Great Lakes county has no offshore reach).
//
// Works in the page (as a global) and in Node (require).
(function (root) {
  "use strict";
  const OFFSHORE_NM = 100, NM_MI = 1.150779;
  const OFFSHORE_MI = OFFSHORE_NM * NM_MI, TIDE_NEAR_MI = 3, RIVER_NEAR_MI = 1, SHORE_TOUCH_MI = 2;
  const MI_LAT = 69.0; // miles in a degree of latitude

  const polysOf = g => !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  function boxOf(polys) {
    let w = 180, s = 90, e = -180, n = -90;
    for (const p of polys) for (const [x, y] of p[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
    return [w, s, e, n];
  }
  function prepare(f) {
    const p = f.properties || {}, polys = polysOf(f.geometry);
    return { fips: String(p.fips || ""), name: p.countyname || p.name || "", state: p.state || "", polys, bbox: boxOf(polys), coastal: false };
  }

  // Flat-earth distances around a point are good to a few percent over 100 miles, which is all this needs.
  function segMiles(lat, lon, [x1, y1], [x2, y2]) {
    const kx = Math.cos(lat * Math.PI / 180) * MI_LAT;
    const ax = (x1 - lon) * kx, ay = (y1 - lat) * MI_LAT, bx = (x2 - lon) * kx, by = (y2 - lat) * MI_LAT;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy);
  }
  function inRing(lat, lon, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  const inPoly = (lat, lon, poly) => inRing(lat, lon, poly[0]) && !poly.slice(1).some(h => inRing(lat, lon, h));
  // Miles from a point to a county: 0 inside, otherwise to the nearest edge.
  function milesTo(county, lat, lon) {
    let best = Infinity;
    for (const poly of county.polys) {
      if (inPoly(lat, lon, poly)) return 0;
      for (const ring of poly) for (let i = 1; i < ring.length; i++) { const d = segMiles(lat, lon, ring[i - 1], ring[i]); if (d < best) best = d; }
    }
    return best;
  }

  // The same, for the shape of a coastal-waters zone, from a county's own edge points.
  function touchesZone(county, zone) {
    const zb = boxOf(zone.polys), pad = 0.1;
    const [w, s, e, n] = county.bbox;
    if (zb[0] > e + pad || zb[2] < w - pad || zb[1] > n + pad || zb[3] < s - pad) return false;
    for (const poly of county.polys) for (const [x, y] of poly[0]) {
      if (x < zb[0] - pad || x > zb[2] + pad || y < zb[1] - pad || y > zb[3] + pad) continue;
      if (milesTo(zone, y, x) <= SHORE_TOUCH_MI) return true;
    }
    return false;
  }
  function markCoastal(counties, zones) {
    const zs = (zones || []).map(f => ({ polys: polysOf(f.geometry) })).filter(z => z.polys.length);
    for (const c of counties) c.coastal = zs.some(z => touchesZone(c, z));
    return counties;
  }

  function expand(b, miles) {
    const dLat = miles / MI_LAT, midLat = Math.min(89, Math.max(Math.abs(b[1]), Math.abs(b[3])));
    const dLon = miles / (MI_LAT * Math.cos(midLat * Math.PI / 180));
    return [b[0] - dLon, b[1] - dLat, b[2] + dLon, b[3] + dLat];
  }
  function searchBox(counties) {
    const boxes = counties.map(c => expand(c.bbox, c.coastal ? OFFSHORE_MI : Math.max(TIDE_NEAR_MI, RIVER_NEAR_MI)));
    return [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])), Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))]
      .map(v => +v.toFixed(4));
  }

  function selector(counties) {
    return st => {
      const near = st.kind === "river_gage" ? RIVER_NEAR_MI : st.kind === "tide_gauge" ? TIDE_NEAR_MI : 0;
      for (const c of counties) {
        const [w, s, e, n] = expand(c.bbox, c.coastal && st.kind === "wave_buoy" ? OFFSHORE_MI : Math.max(near, 0.5));
        if (st.lon < w || st.lon > e || st.lat < s || st.lat > n) continue;
        const d = milesTo(c, st.lat, st.lon);
        if (d <= near || (st.kind === "wave_buoy" && c.coastal && d <= OFFSHORE_MI)) return true;
      }
      return false;
    };
  }

  // "Lincoln (OR)", "Lincoln, Lane (OR)", "5 counties (OR)", "Oregon" for a whole state.
  function areaName(counties, stateNames, wholeState) {
    const states = [...new Set(counties.map(c => c.state))];
    if (wholeState && states.length === 1) return (stateNames && stateNames[states[0]]) || states[0];
    const names = counties.map(c => c.name);
    const where = states.length === 1 ? ` (${states[0]})` : "";
    return (names.length <= 3 ? names.join(", ") : `${names.length} counties`) + where;
  }

  const api = { OFFSHORE_NM, TIDE_NEAR_MI, RIVER_NEAR_MI, prepare, markCoastal, searchBox, selector, areaName, milesTo, polysOf };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CountyArea = api;
})(this);
