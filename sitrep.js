// Sitrep (CONTEXT.md: "Sitrep"): a PDF situation report on the Stations of concern.
//
//   build(jsPDF, data, options) -> a jsPDF document (the caller saves it or reads it as a blob)
//
// In:  jsPDF, the jsPDF constructor (vendor/jspdf);
//      data, everything the report says, already worked out and worded by the page (see index.html: sitrepData),
//        so this file holds only layout: times and levels arrive as text, colors as "#rrggbb", links as URLs;
//      options.detail, how much to print:
//        "overview"  one summary page: counts, status of each Coastal area, NWS flood alerts, atmospheric river
//        "table"     the overview, plus one row for each Station of concern
//        "full"      the table, plus a block for each Station (levels, Trend, forecast, 3-day chart, links)
//      options.show, which parts to print: alerts, areas, ar, levels, trend, forecast, chart, links (each true or false).
// Out: letter-size pages, each marked with the area, the time and the page number; every source is a clickable link.
//
// A report made from demo data says so on every page and carries no links to real stations.
// Works in the page (as a global) and in Node (require), so its tests need no browser.
(function (root) {
  "use strict";
  const PAGE = { w: 612, h: 792, m: 40 };
  const FULL = { alerts: true, areas: true, ar: true, levels: true, trend: true, forecast: true, chart: true, links: true };
  const BLUE = "#1a5fb4", GREY = "#555555", LINE = "#cccccc";

  // The built-in PDF fonts hold Western European letters only: swap the few signs the page uses for plain ones.
  const clean = t => String(t == null ? "" : t).replace(/[\u2212\u2012\u2013]/g, "-").replace(/[\u2014]/g, " - ")
    .replace(/[\u25B2]/g, "^").replace(/[\u25BC]/g, "v").replace(/[\u25AC]/g, "=").replace(/\u2192/g, "->")
    .replace(/[\u2265]/g, ">=").replace(/[\u2022\u00B7]/g, "-").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "");
  const rgb = hex => { const h = String(hex || "#808080").replace("#", ""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
  const readable = hex => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#000000" : "#ffffff"; };

  function build(jsPDF, data, options) {
    const o = { detail: "table", ...(options || {}) };
    const show = { ...FULL, ...((options && options.show) || {}) };
    const doc = new jsPDF({ unit: "pt", format: "letter", compress: false });
    const C = data.colors || {};
    const lvlColor = k => C[k] || "#808080";
    let y = PAGE.m;
    const W = PAGE.w - 2 * PAGE.m;

    const font = (style, size, color) => { doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...rgb(color || "#000000")); };
    const lines = (text, width, size, style) => { font(style || "normal", size); return doc.splitTextToSize(clean(text), width); };
    const room = need => { if (y + need > PAGE.h - PAGE.m - 18) { doc.addPage(); y = PAGE.m + 14; } };
    // Wrapped text; returns the y below it.
    const para = (text, x, width, size, style, color, gap) => {
      const ls = lines(text, width, size, style);
      font(style || "normal", size, color);
      for (const l of ls) { room(size + 3); doc.text(l, x, y + size); y += size + 3; }
      y += gap == null ? 3 : gap;
      return y;
    };
    // Text that is a link: blue and underlined, clickable over its whole width.
    const link = (text, url, x, size, style) => {
      const t = clean(text); font(style || "normal", size, BLUE);
      doc.text(t, x, y + size);
      const w = doc.getTextWidth(t);
      doc.setDrawColor(...rgb(BLUE)); doc.setLineWidth(0.5); doc.line(x, y + size + 1.5, x + w, y + size + 1.5);
      if (url) doc.link(x, y, w, size + 3, { url });
      return w;
    };
    const chip = (text, hex, x, size) => {
      const t = clean(text).toUpperCase(); font("bold", size, readable(hex));
      const w = doc.getTextWidth(t) + 8;
      doc.setFillColor(...rgb(hex)); doc.roundedRect(x, y, w, size + 5, 3, 3, "F");
      doc.setTextColor(...rgb(readable(hex))); doc.text(t, x + 4, y + size + 1);
      return w;
    };
    const rule = () => { doc.setDrawColor(...rgb(LINE)); doc.setLineWidth(0.5); doc.line(PAGE.m, y, PAGE.w - PAGE.m, y); y += 6; };
    const h2 = text => { room(40); y += 6; font("bold", 13); doc.text(clean(text), PAGE.m, y + 13); y += 18; rule(); };

    // ---- Overview -----------------------------------------------------------
    font("bold", 20); doc.text(clean(data.title || "Coastal Watch situation report"), PAGE.m, y + 20); y += 26;
    font("normal", 11, GREY); doc.text(clean(data.area), PAGE.m, y + 11); y += 15;
    doc.text(clean("Generated " + data.generated + (data.dataAsOf ? " - data as of the last refresh at " + data.dataAsOf : "")), PAGE.m, y + 11); y += 16;
    if (data.demo) {
      doc.setFillColor(...rgb("#8a2be2")); doc.rect(PAGE.m, y, W, 22, "F");
      font("bold", 11, "#ffffff"); doc.text("DEMO - every Reading and alert in this report is made up. Nothing here is real.", PAGE.m + 8, y + 15); y += 30;
    }
    if (data.note) { y = para("Notes: " + data.note, PAGE.m, W, 10.5, "italic", "#000000", 6); }

    const s = data.summary || {};
    h2("Summary");
    const parts = [];
    parts.push(`${s.total || 0} Station${s.total === 1 ? "" : "s"} of concern: ${s.atFlood || 0} at or above minor flood level now, ${s.mayFlood || 0} forecast to reach it.`);
    const lv = ["major", "moderate", "minor"].filter(k => s.byLevel && s.byLevel[k]).map(k => `${s.byLevel[k]} ${k}`);
    if (lv.length) parts.push("At flood level now: " + lv.join(", ") + ".");
    if (s.rapid) parts.push(`${s.rapid} Station${s.rapid === 1 ? " is" : "s are"} rising fast (a rapid rise, Coastal Watch's own rule).`);
    if (s.stale) parts.push(`${s.stale} of these Readings ${s.stale === 1 ? "is" : "are"} stale (late by more than twice the usual reporting interval).`);
    if (s.silent) parts.push(`${s.silent} Silent Station${s.silent === 1 ? "" : "s"} (no Reading in 24 hours) ${s.silent === 1 ? "is" : "are"} not counted: silence is not calm.`);
    if (!s.total) parts.push("No Station is at, or forecast to reach, its minor flood level.");
    for (const p of parts) y = para(p, PAGE.m, W, 11, "normal", "#000000", 4);

    if (show.areas && (data.areas || []).length) {
      h2("Coastal areas");
      // Columns: area, status, at flood, may flood.
      const cx = [PAGE.m, PAGE.m + 230, PAGE.m + 360, PAGE.m + 440];
      font("bold", 9, GREY); ["Coastal area", "Status", "At flood level", "May flood"].forEach((t, i) => doc.text(t, cx[i], y + 9)); y += 15;
      for (const a of data.areas) {
        room(20);
        font("normal", 10.5); doc.text(clean(a.name), cx[0], y + 12);
        chip(a.label + (a.stale ? " (stale)" : ""), lvlColor(a.level), cx[1], 8.5);
        font("normal", 10.5); doc.text(String(a.atFlood || 0), cx[2], y + 12); doc.text(String(a.mayFlood || 0), cx[3], y + 12);
        y += 20;
      }
    }

    if (show.alerts) {
      h2("NWS flood alerts");
      if (!(data.alerts || []).length) y = para(data.alertsOk === false ? "The NWS alert service could not be read, so no alerts are shown. That does not mean none are in effect: check weather.gov." : "No NWS flood alert is in effect for this area.", PAGE.m, W, 10.5);
      for (const a of data.alerts || []) {
        room(34);
        let x = PAGE.m + chip(a.type, a.color, PAGE.m, 8.5) + 8;
        font("normal", 10.5, "#000000"); const head = `${a.office}${a.expires ? " - until " + a.expires : ""}`;
        doc.text(clean(head), x, y + 11);
        if (a.url) link("Forecast office page", a.url, x + doc.getTextWidth(clean(head)) + 10, 10);
        y += 18;
        y = para(a.covers ? "Covers " + a.covers : "No Station of this report is inside the alert area.", PAGE.m + 8, W - 8, 10, "normal", GREY, 5);
      }
    }

    if (show.ar && data.ar) {
      h2("Atmospheric river");
      for (const p of data.ar.lines || []) y = para(p, PAGE.m, W, 10.5, "normal", "#000000", 4);
      for (const l of data.ar.links || []) { room(16); link(l.label, l.url, PAGE.m, 10); y += 16; }
    }

    // ---- Table of Stations ----------------------------------------------------
    const st = data.stations || [];
    if (o.detail !== "overview") {
      h2("Stations of concern");
      if (!st.length) y = para("None.", PAGE.m, W, 10.5);
      else {
        const cx = [PAGE.m, PAGE.m + 175, PAGE.m + 290, PAGE.m + 345, PAGE.m + 420];
        font("bold", 9, GREY); ["Station", "Coastal area", "Reading", "Level", "Trend and age"].forEach((t, i) => doc.text(t, cx[i], y + 9)); y += 14;
        for (const e of st) {
          const nm = lines(e.name + (e.stale ? " (stale)" : ""), 168, 10, "normal"), tr = lines([e.trend, e.age].filter(Boolean).join(" - "), PAGE.w - PAGE.m - cx[4] - 10, 9, "bold");
          const rows = Math.max(nm.length, tr.length, 1), h = rows * 12 + 6;
          room(h);
          const first = (e.links || [])[0];
          if (first && show.links) { const keep = y; nm.forEach((l, i) => { y = keep + i * 12; link(l, first.url, cx[0], 10); }); y = keep; }
          else { font("normal", 10); nm.forEach((l, i) => doc.text(l, cx[0], y + 10 + i * 12)); }
          font("normal", 9.5, GREY); doc.text(clean(e.area), cx[1], y + 10, { maxWidth: 110 });
          font("bold", 10.5); doc.text(clean(e.value), cx[2], y + 10);
          if (e.concern === "possible") { font("normal", 8.5, GREY); doc.text("may reach", cx[3], y + 9); font("bold", 8.5, lvlColor(e.forecastLevel)); doc.text(clean(e.forecastLevel), cx[3], y + 19); }
          else chip(e.levelLabel, lvlColor(e.level), cx[3], 8.5);
          font(e.rapid ? "bold" : "normal", 9, e.rapid ? "#b00020" : "#000000");
          tr.forEach((l, i) => doc.text(l, cx[4], y + 10 + i * 12));
          y += h; doc.setDrawColor(...rgb(LINE)); doc.setLineWidth(0.3); doc.line(PAGE.m, y - 2, PAGE.w - PAGE.m, y - 2);
        }
      }
    }

    // ---- Station detail -------------------------------------------------------
    if (o.detail === "full") {
      doc.addPage(); y = PAGE.m + 14;
      font("bold", 15); doc.text("Station detail", PAGE.m, y + 15); y += 24;
      for (const e of st) detail(e);
    }
    function detail(e) {
      const chartH = show.chart && e.chart ? 165 : 0;
      room(70 + chartH);
      doc.setDrawColor(...rgb(lvlColor(e.concern === "possible" ? e.forecastLevel : e.level))); doc.setLineWidth(3); doc.line(PAGE.m, y, PAGE.m, y + 40);
      font("bold", 13); doc.text(clean(e.name), PAGE.m + 10, y + 13);
      font("normal", 9.5, GREY); doc.text(clean(`${e.kindLabel} - ${e.area}${e.office ? " - " + e.office : ""}`), PAGE.m + 10, y + 26);
      let x = PAGE.m + 10; y += 32;
      font("bold", 12); doc.text(clean(e.value), x, y + 12); x += doc.getTextWidth(clean(e.value)) + 8;
      x += chip(e.concern === "possible" ? "below flood now" : e.levelLabel, e.concern === "possible" ? lvlColor("normal") : lvlColor(e.level), x, 8.5) + 6;
      if (e.stale) x += chip("stale", "#6b7280", x, 8.5) + 6;
      if (e.rapid) x += chip("rising fast", "#b00020", x, 8.5) + 6;
      if (e.local) x += chip("local levels", "#8a2be2", x, 8.5) + 6;
      y += 22;
      y = para(`Reading time: ${e.time} (${e.age})`, PAGE.m + 10, W - 10, 10, "normal", "#000000", 2);
      if (e.surge) y = para(e.surge, PAGE.m + 10, W - 10, 10, "normal", "#000000", 2);
      if (e.detail) y = para(e.detail, PAGE.m + 10, W - 10, 10, "normal", "#000000", 2);
      if (show.trend && e.trend) y = para("Trend: " + e.trend + (e.rapid ? " (rapid rise: Coastal Watch's own rule, not an agency's)" : ""), PAGE.m + 10, W - 10, 10, "normal", e.rapid ? "#b00020" : "#000000", 2);
      if (show.forecast && e.forecast) y = para(e.forecast, PAGE.m + 10, W - 10, 10, "normal", "#000000", 2);
      if (show.levels) {
        for (const t of e.sets || []) {
          const txt = t.none ? `${t.tag}: ${t.who} - none published for this gauge` : `${t.tag}: ${t.who} - ${t.levels.map(([k, v]) => k + " " + v).join(", ")} ft` +
            (t.replaced ? " (not used: replaced by levels set here)" : t.result ? " -> " + t.result : "");
          y = para(txt, PAGE.m + 10, W - 10, 9.5, "normal", GREY, 1);
        }
        y += 2;
      }
      if (show.chart && e.chart) { room(chartH); chart(e.chart, PAGE.m + 10, y, W - 10, chartH - 18); y += chartH; }
      if (show.links && (e.links || []).length) {
        font("bold", 9, GREY); room(16); doc.text("Sources:", PAGE.m + 10, y + 9); let lx = PAGE.m + 10 + doc.getTextWidth("Sources:") + 6;
        for (const l of e.links) {
          const tw = (font("normal", 9.5), doc.getTextWidth(clean(l.label)));
          if (lx + tw > PAGE.w - PAGE.m) { y += 14; room(16); lx = PAGE.m + 10; }
          link(l.label, l.url, lx, 9.5); lx += tw + 12;
        }
        y += 16;
      }
      y += 10; rule();
    }

    // The 3-day chart: the Reading line, the expected line (dashed), the flood levels in use, and now.
    function chart(c, x0, top, w, h) {
      const m = { l: 40, r: 78, t: 4, b: 16 }, px0 = x0 + m.l, px1 = x0 + w - m.r, py0 = top + m.t, py1 = top + h - m.b;
      const X = t => px0 + (t - c.t0) / (c.t1 - c.t0) * (px1 - px0), Y = v => py0 + (c.hi - v) / (c.hi - c.lo) * (py1 - py0);
      doc.setDrawColor(...rgb("#e5e5e5")); doc.setLineWidth(0.4);
      font("normal", 7.5, GREY);
      for (const v of c.yTicks) { doc.line(px0, Y(v), px1, Y(v)); doc.text(clean(v.toFixed(c.step < 1 ? 1 : 0) + " ft"), px0 - 4, Y(v) + 2.5, { align: "right" }); }
      for (const t of c.xTicks) doc.text(clean(t.label), X(t.t), py1 + 11, { align: "center" });
      for (const l of c.lines) {
        doc.setDrawColor(...rgb(lvlColor(l.k))); doc.setLineWidth(1.6); doc.line(px0, Y(l.v), px1, Y(l.v));
        font("normal", 7.5, "#000000"); doc.text(clean(`${l.k} ${l.v} - ${l.tag}`), px1 + 3, Y(l.v) + 2.5);
      }
      doc.setDrawColor(...rgb("#000000")); doc.setLineWidth(0.5); doc.setLineDash([3, 2], 0);
      doc.line(X(c.now), py0, X(c.now), py1); doc.setLineDash([], 0);
      font("normal", 7.5, "#000000"); doc.text("now", X(c.now) + 2, py0 + 7);
      const poly = (pts, dash, width, color) => {
        doc.setDrawColor(...rgb(color)); doc.setLineWidth(width); doc.setLineDash(dash || [], 0);
        for (let i = 1; i < pts.length; i++) if (pts[i].t - pts[i - 1].t <= 3 * 3600e3) doc.line(X(pts[i - 1].t), Y(pts[i - 1].v), X(pts[i].t), Y(pts[i].v));
        doc.setLineDash([], 0);
      };
      if (c.expected.length) poly(thin(c.expected), [4, 3], 1, "#777777");
      poly(thin(c.observed), null, 1.2, "#000000");
      font("italic", 7.5, GREY); doc.text(clean("Solid: Readings, last 3 days." + (c.expectedLabel ? " Dashed: " + c.expectedLabel + "." : "")), px0, top + h + 9);
    }
    // At most about 300 points a line keeps the file small.
    function thin(pts) { const n = Math.ceil(pts.length / 300); return n > 1 ? pts.filter((p, i) => i % n === 0 || i === pts.length - 1) : pts; }

    // ---- Sources and notes ----------------------------------------------------
    h2("Sources and notes");
    for (const src of data.sources || []) {
      room(28);
      const w = link(src.label, src.url, PAGE.m, 10);
      if (src.note) { font("normal", 9.5, GREY); doc.text(clean(" - " + src.note), PAGE.m + w, y + 10, { maxWidth: W - w }); }
      y += 15;
    }
    y += 4;
    for (const n of data.notes || []) y = para(n, PAGE.m, W, 9, "normal", GREY, 3);

    // ---- On every page: area, time, page number, demo mark -------------------
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      font("normal", 8, GREY);
      doc.text(clean(`${data.title || "Coastal Watch situation report"} - ${data.area} - ${data.generated}`), PAGE.m, PAGE.h - 24);
      doc.text(`Page ${i} of ${pages}`, PAGE.w - PAGE.m, PAGE.h - 24, { align: "right" });
      doc.text("Not an official warning product. Follow the NWS and your emergency management guidance.", PAGE.m, PAGE.h - 14);
      if (data.demo) { font("bold", 9, "#8a2be2"); doc.text("DEMO - MADE-UP DATA", PAGE.w - PAGE.m, PAGE.h - 14, { align: "right" }); }
    }
    doc.setProperties({ title: clean((data.title || "Coastal Watch situation report") + " - " + data.area), subject: "Stations of concern", creator: "Coastal Watch" });
    return doc;
  }

  const api = { build, clean };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Sitrep = api;
})(this);
