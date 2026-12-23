// Atmospheric river and heavy rain (ar.js): the heavy-rain outlook and the CW3E AR Outlook, from recorded answers.
// Run: node --test tests/ar.unit.js  (part of npm test). No browser.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const Ar = require("../ar.js");
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", f), "utf8"));

test("the worst category among a day's polygons is the day's category", () => {
  const d = Ar.outlookDay(2, { features: [{ geometry: {}, properties: { dn: 1 } }, { geometry: {}, properties: { dn: 3, valid_time: "12Z 12/24/26 - 12Z 12/25/26" } }] });
  assert.strictEqual(d.level, 3); assert.strictEqual(d.name, "Moderate");
});

test("a day with no polygon has no risk", () => {
  const d = Ar.outlookDay(3, read("wpc-ero-day3.json"));
  assert.strictEqual(d.level, 0); assert.strictEqual(d.name, "none"); assert.deepStrictEqual(d.features, []);
});

test("the recorded Day 1 and Day 2 outlooks are Marginal, and read back in plain words", () => {
  const days = [1, 2, 3].map(n => Ar.outlookDay(n, read(`wpc-ero-day${n}.json`)));
  assert.deepStrictEqual(days.map(d => d.name), ["Marginal", "Marginal", "none"]);
  const s = Ar.summarize(days);
  assert.match(s[0], /^Day 1: Marginal risk \(at least 5% chance of rain heavy enough to cause flash flooding\)/);
  assert.strictEqual(s[2], "Day 3: no excessive rainfall risk over this area");
});

test("a polygon with a category the service does not define is ignored", () => {
  assert.strictEqual(Ar.outlookDay(1, { features: [{ geometry: {}, properties: { dn: 9 } }] }).level, 0);
});

test("the newest CW3E AR Outlook is picked from a feed that also holds other posts, and its text starts at the discussion", () => {
  const o = Ar.latestArOutlook(read("cw3e-ar-outlook.json"));
  assert.strictEqual(o.title, "CW3E AR Outlook: 21 December 2026");
  assert.match(o.link, /^https:\/\/cw3e\.ucsd\.edu\//);
  assert.match(o.text, /atmospheric river/i);
  assert.ok(o.text.length <= 703 && !/[<>]/.test(o.text));
});

test("a feed with no AR Outlook gives none, and HTML entities are decoded", () => {
  assert.strictEqual(Ar.latestArOutlook([{ title: { rendered: "Event Summary" }, link: "https://x/", date: "2026-12-01" }]), null);
  assert.strictEqual(Ar.latestArOutlook(null), null);
  assert.strictEqual(Ar.plain("<p>Ridge &amp; trough&#8217;s 3&nbsp;in</p>"), "Ridge & trough\u2019s 3 in");
});
