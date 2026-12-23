// Atmospheric river and heavy rain (CONTEXT.md: "Heavy-rain outlook", "AR outlook").
//
//   outlookDay(day, geojson)  -> { day, level, name, valid, issued, features } for one forecast day
//   summarize(days)           -> the days as short lines for a list or a report
//   latestArOutlook(posts)    -> { title, date, link, text } or null
//
// Two sources, both public and kept apart from Coastal Watch's own marks:
//   - the NWS Weather Prediction Center's Excessive Rainfall Outlook, days 1 to 5 (an NWS map service, as polygons):
//     where rain is forecast to be heavy enough to cause flash flooding, in four categories (Marginal, Slight, Moderate, High);
//   - the CW3E (Scripps) AR Outlook, a text discussion of the atmospheric rivers heading for the U.S. West Coast, read from its public
//     WordPress feed. CW3E publishes its water vapor transport maps only as pictures, so Coastal Watch links to them rather than drawing them.
//
// In:  the GeoJSON the map service gives for each day inside the area, and the posts the CW3E feed gives.
// Out: plain objects; the page draws them, and the Sitrep prints them.
//
// Works in the page (as a global) and in Node (require), so its tests need no browser.
(function (root) {
  "use strict";
  // The WPC's own colors for the four categories.
  const CATEGORIES = [null,
    { n: 1, name: "Marginal", chance: "5%", fill: "#38a800", edge: "#00734c" },
    { n: 2, name: "Slight", chance: "15%", fill: "#fffe00", edge: "#e69800" },
    { n: 3, name: "Moderate", chance: "40%", fill: "#f50000", edge: "#8a0000" },
    { n: 4, name: "High", chance: "70%", fill: "#ff69c5", edge: "#ff00ff" },
  ];
  const DAYS = 5;

  // The worst category among a day's polygons (the service's dn field: 1 to 4).
  function outlookDay(day, geojson) {
    const features = ((geojson && geojson.features) || []).filter(f => f && f.geometry && CATEGORIES[+(f.properties || {}).dn]);
    let level = 0;
    for (const f of features) level = Math.max(level, +f.properties.dn);
    const p = (features[0] && features[0].properties) || {};
    return { day, level, name: level ? CATEGORIES[level].name : "none", valid: p.valid_time || "", issued: p.issue_time || "", features };
  }

  function summarize(days) {
    return (days || []).map(d => !d ? null : d.level
      ? `Day ${d.day}: ${d.name} risk (at least ${CATEGORIES[d.level].chance} chance of rain heavy enough to cause flash flooding) over part of this area${d.valid ? ", valid " + d.valid : ""}`
      : `Day ${d.day}: no excessive rainfall risk over this area`).filter(Boolean);
  }

  const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: "-", mdash: " - ", hellip: "..." };
  const decode = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] != null ? ENTITIES[n.toLowerCase()] : m);
  const plain = html => decode(String(html || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

  // The newest post titled "CW3E AR Outlook" (the feed is searched, so other posts can come back), with its start as plain text.
  function latestArOutlook(posts, maxChars) {
    const max = maxChars || 700;
    const list = (Array.isArray(posts) ? posts : []).filter(p => p && p.title && p.link);
    const p = list.filter(x => /^CW3E AR Outlook/i.test(plain(x.title.rendered))).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
    if (!p) return null;
    let text = plain((p.content && p.content.rendered) || (p.excerpt && p.excerpt.rendered) || "");
    if (text.length > max) { const cut = text.slice(0, max), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? ")); text = (end > max * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "...") ; }
    return { title: plain(p.title.rendered), date: p.date, link: p.link, text };
  }

  const api = { CATEGORIES, DAYS, outlookDay, summarize, latestArOutlook, plain };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ArOutlook = api;
})(this);
