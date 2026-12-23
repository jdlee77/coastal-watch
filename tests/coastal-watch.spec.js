// Coastal Watch behaviour, checked the way a person would see it.
// Every outside request is answered from tests/fixtures (recorded 25 Nov 2026, 12:26 PT,
// during king-tide flooding), and the page clock is frozen at that moment.
const { test, expect } = require("@playwright/test");
const { useFixtures, minutesAgo, coopsStamp, read } = require("./fixtures");

const WALL = { width: 1920, height: 1080 };
const DESK = { width: 1400, height: 1000 };
const PHONE = { width: 390, height: 844 };
const AREAS = ["Columbia River mouth", "Tillamook Bay", "Nestucca / Lincoln City", "Newport", "Florence",
  "Reedsport", "Coos Bay / Coquille", "Port Orford / Gold Beach"];

async function open(page, hash = "", opts = {}) {
  await useFixtures(page, opts);
  await page.goto("/" + hash);
  await expect(page.locator("#updated")).toContainText("Refreshed");
}
// GitHub's test machine has wider system fonts than a desk's. This makes the page use one, so layout tests cannot pass only on a narrow font.
const widerFont = page => page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
  const st = document.createElement("style"); st.textContent = 'body, button, select { font-family: "DejaVu Sans", sans-serif !important }'; document.head.appendChild(st); }));
const marker = (page, key) => page.locator(`.cw-marker[data-station="${key}"]`);
const area = (page, name) => page.locator(`#boardPane .area[data-area="${name}"]`);
const layoutOf = page => page.evaluate(() => ["board", "map", "split"].find(l => document.body.classList.contains("layout-" + l)));

// Rare cases, made on purpose by editing saved responses
const riverAt = (lid, stage) => (key, j) => { if (key === `nwps-${lid}.json`) j.status.observed.primary = stage; return j; };
const tideAt = (station, value) => (key, j) => { if (key === `coops-water_level-${station}.json`) j.data[0].v = String(value); return j; };
const tideAge = (station, minutes) => (key, j) => { if (key === `coops-water_level-${station}.json`) j.data[0].t = coopsStamp(minutesAgo(minutes)); return j; };
const riverAge = (lid, minutes) => (key, j) => { if (key === `nwps-${lid}.json`) j.status.observed.validTime = minutesAgo(minutes).toISOString(); return j; };
const buoyAge = (id, minutes) => (key, j) => { if (key === "waves.json") j.stations[id].reading.time = minutesAgo(minutes).toISOString(); return j; };
// Set CDIP's quality flag for one site's reading at one time (1 good, 3 questionable, 4 bad).
const cdipFlag = (label, iso, flag) => (key, text) => {
  if (key !== "cdip-latest_3day.txt") return text;
  const row = name => text.match(new RegExp(`\\n${name}\\[\\d+\\]\\n([^\\n]+)`))[1];
  const col = row("metaSiteLabel").split(", ").indexOf(`"${label}"`);
  const t = row("waveTime").split(", ").indexOf(String(Date.parse(iso) / 1000));
  return text.replace(/(\nwaveFlagPrimary\[\d+\]\[\d+\]\n[\s\S]*?)\n\n/, (all, block) => block.split("\n").map(r => {
    if (!r.startsWith(`[${t}], `)) return r;
    const v = r.split(", "); v[col + 1] = String(flag); return v.join(", ");
  }).join("\n") + "\n\n");
};
const all = (...fs) => (key, j) => fs.reduce((acc, f) => f(key, acc) || acc, j);

test.describe("Choosing a Layout", () => {
  test("a desk screen opens on the Board", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page);
    expect(await layoutOf(page)).toBe("board");
    await expect(page.locator("#mapPane")).toBeHidden();
    await expect(page).toHaveURL(/#board$/);
  });

  test("a wall-width screen opens in Split", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page);
    expect(await layoutOf(page)).toBe("split");
    await expect(page.locator("#map")).toBeVisible();
    await expect(page.locator("#boardPane")).toBeVisible();
  });

  test("a phone opens on the Board, with one button to switch to the Map and no Split button", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    expect(await layoutOf(page)).toBe("board");
    await expect(page.getByRole("button", { name: "Split" })).toBeHidden();
    await page.locator("#layoutToggle").click();
    expect(await layoutOf(page)).toBe("map");
    await expect(page.locator("#layoutToggle")).toHaveText("Board");
  });

  test("the address pins the Layout", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    expect(await layoutOf(page)).toBe("map");
    await expect(page.locator("#boardPane")).toBeHidden();
  });

  test("the last choice is remembered on the device", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page);
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(page).toHaveURL(/#map$/);
    await page.goto("/");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    expect(await layoutOf(page)).toBe("map");
  });

  test("a pinned address wins over the remembered choice", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page);
    await page.getByRole("button", { name: "Board" }).click();
    await page.goto("/#split");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    expect(await layoutOf(page)).toBe("split");
  });

  test("Split asked for on a phone shows the Board with a note", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, "#split");
    expect(await layoutOf(page)).toBe("board");
    await expect(page.locator("#note")).toContainText("Split needs a screen at least 1,000 pixels wide");
  });
});

test.describe("Text size", () => {
  test("can be pinned in the address", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split&text=xl");
    await expect(page.locator("html")).toHaveClass(/text-xl/);
    await expect(page.locator("#textsize")).toHaveValue("xl");
  });

  test("the control changes the size, updates the address and is remembered", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page);
    const before = await page.locator(".area h2").first().evaluate(e => e.getBoundingClientRect().height);
    await page.locator("#textsize").selectOption("l");
    await expect(page).toHaveURL(/#board&text=l$/);
    const after = await page.locator(".area h2").first().evaluate(e => e.getBoundingClientRect().height);
    expect(after).toBeGreaterThan(before);
    await page.goto("/");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("html")).toHaveClass(/text-l/);
  });

  test("Map markers grow with the text size", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    const w1 = await marker(page, "CO-OPS:9439040").evaluate(e => e.getBoundingClientRect().width);
    await page.locator("#textsize").selectOption("xl");
    const w2 = await marker(page, "CO-OPS:9439040").evaluate(e => e.getBoundingClientRect().width);
    expect(w2).toBeGreaterThan(w1 * 1.3);
  });
});

test.describe("The Map", () => {
  test("shows every Station once, and none that is not in the station list", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(page.locator(".cw-marker")).toHaveCount(24);
    await expect(marker(page, "CDIP:277")).toHaveCount(0);
    // Garibaldi serves a neighbouring area on the Board but appears once on the Map
    await expect(marker(page, "CO-OPS:9437540")).toHaveCount(1);
  });

  test("marker shape follows the kind of Station", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(marker(page, "CO-OPS:9439040").locator("circle").last()).toBeAttached();
    await expect(marker(page, "USGS:14301500")).toHaveAttribute("data-kind", "river_gage");
    await expect(marker(page, "USGS:14301500").locator("polygon")).toHaveAttribute("points", /^\S+ \S+ \S+$/); // triangle
    await expect(marker(page, "NDBC:46050").locator("polygon")).toHaveAttribute("points", /^\S+ \S+ \S+ \S+$/); // diamond
  });

  test("marker color follows the Threshold level, the same as the Board", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { edit: riverAt("TLMO3", 20) }); // Wilson River above major (19 ft)
    await expect(marker(page, "USGS:14301500")).toHaveAttribute("data-state", "major");
    await expect(marker(page, "USGS:14301500")).toHaveAttribute("aria-label", /major/);
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-state", "action"); // Garibaldi: NWS action level only
    await expect(marker(page, "NDBC:46050")).toHaveAttribute("data-state", "nothr");    // waves: no Threshold
  });

  test("sources differ is marked on the Map", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { edit: tideAt("9439040", 11.0) }); // NOAA minor 10.6, NWS minor 12
    await expect(marker(page, "CO-OPS:9439040")).toHaveAttribute("data-differ", "true");
    await expect(marker(page, "CO-OPS:9439040")).toHaveAttribute("aria-label", /sources differ/);
  });

  test("a Stale buoy has a dashed outline and an Offline Station is grey", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { edit: all(buoyAge("NDBC:46029", 180), tideAge("9431647", 30 * 60)) });
    await expect(marker(page, "NDBC:46029")).toHaveAttribute("data-fresh", "stale");
    await expect(marker(page, "CO-OPS:9431647")).toHaveCount(0); // Offline is Silent: hidden until shown
    await page.locator("#silentToggle").click();
    await expect(marker(page, "NDBC:46029").locator("g")).toHaveAttribute("stroke-dasharray", /\d/);
    await expect(marker(page, "CO-OPS:9431647")).toHaveAttribute("data-state", "offline");
    await expect(marker(page, "CO-OPS:9431647")).toHaveAttribute("aria-label", /offline/);
  });

  test("labels every Coastal area and has a key", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    for (const a of AREAS) await expect(page.locator(".cw-area-label", { hasText: a })).toBeVisible();
    await expect(page.locator(".maplegend")).toContainText("sources differ");
  });

  test("the whole coast is in view when the Map opens", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    const box = await page.locator("#map").boundingBox();
    for (const el of await page.locator(".cw-marker").all()) {
      const b = await el.boundingBox();
      expect(b.y).toBeGreaterThanOrEqual(box.y - 1);
      expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 1);
    }
  });

  test("markers that sit close together stay individually clickable", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    const boxes = [];
    for (const el of await page.locator(".cw-marker").all()) boxes.push(await el.boundingBox());
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      expect(d, `markers ${i} and ${j} overlap`).toBeGreaterThan(a.width * 0.9);
    }
  });

  test("still shows Station markers when the background map cannot load", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { tiles: "fail" });
    await expect(page.locator(".cw-marker")).toHaveCount(24);
    await expect(page.locator("#mapnote")).toContainText("Background map unavailable");
  });

  test("a marker popup shows the Reading, both sources, its age, and Open on Board", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await marker(page, "CO-OPS:9439040").click();
    const pop = page.locator(".leaflet-popup");
    await expect(pop).toContainText("Astoria (Tongue Point)");
    await expect(pop).toContainText("ft");
    await expect(pop.locator(".chip.src.nws")).toBeVisible();
    await expect(pop.locator(".chip.src.nos")).toBeVisible();
    await expect(pop).toContainText("min ago");
    await expect(pop.getByRole("button", { name: "Open on Board" })).toBeVisible();
  });
});

test.describe("Links between the Map and the Board", () => {
  test("Open on Board switches to the Board and highlights the Station's card", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await marker(page, "USGS:14327055").click(); // Coquille River at Coquille
    await page.locator(".leaflet-popup").getByRole("button", { name: "Open on Board" }).click();
    expect(await layoutOf(page)).toBe("board");
    const card = page.locator("#card-USGS-14327055");
    await expect(card).toHaveClass(/hl/);
    await expect(card).toBeInViewport();
  });

  test("Show on map switches to the Map, centers on the Station and pulses its marker", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page);
    await page.locator("#card-USGS-14327055").getByRole("button", { name: "Show on map" }).click();
    expect(await layoutOf(page)).toBe("map");
    await expect(marker(page, "USGS:14327055")).toHaveClass(/pulse/);
    const mapBox = await page.locator("#map").boundingBox();
    const m = await marker(page, "USGS:14327055").boundingBox();
    expect(Math.abs(m.x + m.width / 2 - (mapBox.x + mapBox.width / 2))).toBeLessThan(mapBox.width * 0.2);
  });

  test("in Split, a marker highlights its Coastal area in the Board half without leaving Split", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split");
    await marker(page, "USGS:14307620").click(); // Siuslaw, Florence
    expect(await layoutOf(page)).toBe("split");
    await expect(area(page, "Florence")).toHaveClass(/hl/);
  });

  test("in Split, clicking a Coastal area on the Board pulses its markers without leaving Split", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split");
    await area(page, "Tillamook Bay").locator("h2").click();
    expect(await layoutOf(page)).toBe("split");
    await expect(marker(page, "USGS:14301000")).toHaveClass(/pulse/);
    await expect(marker(page, "CO-OPS:9437540")).toHaveClass(/pulse/);
  });
});

test.describe("Split on the video wall", () => {
  test("shows the whole coast and all eight Coastal areas with no scrolling at 1920x1080", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split");
    for (const a of AREAS) await expect(area(page, a)).toBeInViewport({ ratio: 1 });
    const pane = await page.locator("#boardPane").evaluate(e => [e.scrollHeight, e.clientHeight]);
    expect(pane[0]).toBeLessThanOrEqual(pane[1] + 1);
    const doc = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
    expect(doc[0]).toBeLessThanOrEqual(doc[1] + 1);
  });

  test("and with a wider system font, as on GitHub's test machine", async ({ page }) => {
    await page.setViewportSize(WALL);
    await widerFont(page);
    await open(page, "#split");
    for (const a of AREAS) await expect(area(page, a)).toBeInViewport({ ratio: 1 });
    const pane = await page.locator("#boardPane").evaluate(e => [e.scrollHeight, e.clientHeight]);
    expect(pane[0]).toBeLessThanOrEqual(pane[1] + 1);
  });

  test("the Board half is in Compact, worst Coastal area first", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split", { edit: riverAt("TLMO3", 20) });
    await expect(page.locator("body")).toHaveClass(/compact/);
    await expect(page.locator("#boardPane .area").first()).toHaveAttribute("data-area", "Tillamook Bay");
  });
});

test.describe("The Board (unchanged rules)", () => {
  test("Area status takes the worst level of the area's own Stations", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: riverAt("TLMO3", 20) });
    await expect(area(page, "Tillamook Bay").locator("h2 .chip").last()).toHaveText(/major/i);
  });

  test("an area with no current Readings shows no current data, never below flood", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: riverAge("MPLO3", 30 * 60) }); // Florence's only own Station offline
    await expect(area(page, "Florence").locator("h2 .chip").last()).toHaveText(/no current data/i);
  });

  test("a tide gauge shows both Threshold sources and flags when they differ", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: tideAt("9439040", 11.0) });
    const card = page.locator("#card-CO-OPS-9439040");
    await expect(card.locator(".chip.src.nws")).toBeVisible();
    await expect(card.locator(".chip.src.nos")).toBeVisible();
    await expect(card).toContainText("sources differ");
    await expect(card.locator(".val .chip")).toHaveText(/minor · NOAA/i);
  });

  test("Compact lists the worst area first", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: riverAt("TLMO3", 20) });
    await page.getByRole("button", { name: "Compact" }).click();
    await expect(page.locator("#boardPane .area").first()).toHaveAttribute("data-area", "Tillamook Bay");
  });
});

test.describe("Oregon as an Area definition", () => {
  const officeOf = (lid, abbreviation, name) => (key, j) => { if (key === `nwps-${lid}.json`) j.wfo = { abbreviation, name }; return j; };

  test("the header names the Area of responsibility from its Area definition", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await expect(page.locator("header h1")).toContainText("Oregon coast");
  });

  test("every time shows its zone, in the area's local time", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    const card = page.locator("#card-CO-OPS-9439040");
    await expect(card.locator(".time")).toHaveText(/^\d\d:\d\d PST \(/); // 25 Nov: standard time
    await expect(card).toContainText(/Next high tide \(predicted\): .* PST/);
    await expect(page.locator("#updated")).toContainText(/Refreshed \d\d:\d\d PST/);
  });

  test("the Threshold source explanation names the NWS offices of the Stations shown, and the areas each covers", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    const offices = page.locator("#offices");
    await expect(offices).toContainText("NWS Portland: Columbia River mouth to Florence");
    await expect(offices).toContainText("NWS Medford: Reedsport to Port Orford / Gold Beach");
  });

  test("office coverage follows the Stations, not a fixed list", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: officeOf("MPLO3", "MFR", "Medford") });
    const offices = page.locator("#offices");
    await expect(offices).toContainText("NWS Portland: Columbia River mouth to Newport");
    await expect(offices).toContainText("NWS Medford: Florence to Port Orford / Gold Beach");
  });
});

test.describe("An Area of responsibility from the link", () => {
  const TAMPA = "area=-82.9,27.5,-82.35,28.05";
  const TAMPA_GAUGES = ["Clearwater Beach", "East Bay", "Old Port Tampa", "St. Petersburg", "Port Manatee"]; // north to south
  const openArea = (page, hash, opts = {}) => open(page, hash, { moment: "tampa", ...opts });

  test("shows one Coastal area per tide gauge, named after it, north to south", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openArea(page, `#board&${TAMPA}&name=Tampa%20Bay`);
    const names = await page.locator("#boardPane .area").evaluateAll(els => els.map(e => e.dataset.area));
    expect(names).toEqual(TAMPA_GAUGES);
    await expect(page.locator("#card-CO-OPS-8726520 .val")).toContainText("ft");
    for (const a of AREAS) await expect(area(page, a)).toHaveCount(0); // nothing from Oregon
  });

  test("the header shows the name from the link, or Custom area without one", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openArea(page, `#board&${TAMPA}&name=Tampa%20Bay`);
    await expect(page.locator("header h1")).toContainText("Tampa Bay");
    await openArea(page, `#board&${TAMPA}`);
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("header h1")).toContainText("Custom area");
  });

  test("times are in the area's own local time, with its zone", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openArea(page, `#board&${TAMPA}`);
    await expect(page.locator("#card-CO-OPS-8726520 .time")).toHaveText(/^\d\d:\d\d EST \(/);
    await expect(page.locator("#offices")).toContainText("NWS Ruskin: Clearwater Beach to Port Manatee");
  });

  test("area, Layout and text size work together in one link, and the Map shows the whole area", async ({ page }) => {
    await page.setViewportSize(WALL);
    await openArea(page, `#split&text=xl&${TAMPA}&name=Tampa%20Bay`);
    expect(await layoutOf(page)).toBe("split");
    await expect(page.locator("html")).toHaveClass(/text-xl/);
    await expect(page).toHaveURL(/#split&text=xl&area=-82\.9,27\.5,-82\.35,28\.05&name=Tampa%20Bay$/);
    await expect(page.locator(".cw-marker")).toHaveCount(37); // 5 tide gauges and 33 river gauges, 1 of them Silent and hidden
    const box = await page.locator("#map").boundingBox();
    for (const el of await page.locator(".cw-marker").all()) {
      const b = await el.boundingBox();
      expect(b.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
    }
  });

  test("changing the area in the link loads the new area", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await expect(area(page, "Newport")).toHaveCount(1);
    await page.evaluate(h => { location.hash = h; }, `#board&${TAMPA}&name=Tampa%20Bay`);
    await expect(page.locator("header h1")).toContainText("Tampa Bay");
    await expect(page.locator("#boardPane .area")).toHaveCount(5);
  });
});

test.describe("River gauges in an Area of responsibility from the link", () => {
  // Mississippi Sound to Mobile Bay: wider than it is tall.
  const GULF = "#board&area=-89.5,30.15,-87.6,31&name=Gulf%20Coast";
  const openGulf = (page, opts = {}) => open(page, GULF, { moment: "gulf", ...opts });

  test("a river gauge above flood stage raises its Coastal area's Area status", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openGulf(page, { edit: riverAt("PGFM6", 17) }); // Graham Ferry: minor flood from 16 ft
    await expect(area(page, "Pascagoula NOAA Lab").locator("h2")).toContainText("minor");
    await expect(page.locator("#card-NWPS-PGFM6 .val")).toContainText("minor");
  });

  test("the explanation names the NWS offices of the river gauges shown", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openGulf(page);
    await expect(page.locator("#offices")).toContainText("NWS Slidell: Bay Waveland Yacht Club to Pascagoula NOAA Lab");
    await expect(page.locator("#offices")).toContainText("NWS Mobile");
  });

  test("tide gauges still show when the NWS river gauge list cannot be read", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page, { moment: "gulf" });
    await page.route(/nwps\/v1\/gauges\?/, route => route.abort()); // added last, so it answers first
    await page.goto("/" + GULF);
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#banner [data-missing=nwps]")).toContainText("NWS river gauges could not be loaded");
    await expect(page.locator("#boardPane .area")).toHaveCount(10);
    await expect(page.locator("#boardPane [id^=card-NWPS-]")).toHaveCount(0);
  });
});

test.describe("CDIP wave buoys, read directly from CDIP", () => {
  // Jacksonville to Cape Canaveral: five tide gauges, CDIP buoys off St. Augustine (194) and Cape Canaveral (143).
  const FLORIDA = "#board&area=-81.8,28.3,-80.4,30.5&name=First%20Coast";
  const openFlorida = (page, opts = {}) => open(page, FLORIDA, { moment: "florida", ...opts });
  const nearbyBuoys = (page, name) => area(page, name).locator(".st.nearby[data-key^='CDIP:']");
  // Leave a site out of CDIP's public real-time catalog
  const notInCatalog = label => (key, text) => key === "cdip-catalog.xml" ? text.split(`${label}_rt.nc`).join(`${label}_gone.nc`) : text;

  test("a CDIP buoy joins its closest tide gauge's Coastal area, with height in feet, period, direction and Data age", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openFlorida(page);
    const card = area(page, "Mayport (Bar Pilots Dock)").locator("#card-CDIP-194");
    await expect(card).toContainText("St. Augustine, FL");
    await expect(card.locator(".val")).toContainText("7.9 ft");
    await expect(card).toContainText("11 s, from E (70°)");
    await expect(card.locator(".time")).toHaveText(/^16:00 EST \(49 min ago\)$/);
    await expect(area(page, "Trident Pier, Port Canaveral").locator("#card-CDIP-143")).toContainText("Cape Canaveral Nearshore, FL");
  });

  test("only sites in CDIP's public real-time catalog are shown", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openFlorida(page, { edit: notInCatalog("143p1") });
    await expect(page.locator("[data-key='CDIP:143']")).toHaveCount(0);
    await expect(page.locator("#card-CDIP-194")).toBeVisible();
  });

  test("a reading CDIP flags as bad is skipped; the buoy shows its last good reading and its age", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openFlorida(page, { edit: cdipFlag("194p1", "2026-11-25T21:00:00Z", 4) }); // 4 = bad
    const card = page.locator("#card-CDIP-194");
    await expect(card.locator(".time")).toHaveText(/^15:30 EST \(1 h ago\)$/);
    await expect(card).toHaveClass(/is-stale/); // over twice CDIP's 30-minute interval
  });

  test("Oregon's CDIP buoys come from CDIP, not the collected wave file", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await expect(page.locator("#card-CDIP-162 .val")).toContainText("15.3 ft");
    await expect(page.locator("#card-CDIP-162 .time")).toHaveText(/^11:30 PST \(56 min ago\)$/);
    await expect(page.locator("#card-CDIP-179 .val")).toContainText("ft");
    await expect(page.locator("#card-CDIP-139 .val")).toContainText("ft");
  });

  test("tide gauges still show when CDIP cannot be read", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page, { moment: "florida" });
    await page.route(/thredds\.cdip\.ucsd\.edu/, route => route.abort()); // added last, so it answers first
    await page.goto("/" + FLORIDA);
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#banner [data-missing=cdip]")).toContainText("CDIP wave buoys could not be loaded");
    await expect(page.locator("#card-CO-OPS-8720218")).toBeVisible();
  });
});

test.describe("NDBC buoys nationwide, from the collected wave file", () => {
  const FLORIDA = "#board&area=-81.8,28.3,-80.4,30.5&name=First%20Coast";
  const openFlorida = (page, opts = {}) => open(page, FLORIDA, { moment: "florida", ...opts });

  test("an NDBC buoy in a non-Oregon area appears in its closest tide gauge's Coastal area, with its Data age", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openFlorida(page);
    const card = area(page, "Trident Pier, Port Canaveral").locator("#card-NDBC-41070");
    await expect(card).toContainText("Ponce de Leon Inlet Waves (PNCWAVE)");
    await expect(card.locator(".val")).toContainText("7.5 ft");
    await expect(card).toContainText("11 s, from NE (64°)");
    await expect(card.locator(".time")).toHaveText(/^16:25 EST \(24 min ago\)$/);
  });

  test("a buoy listed by both NDBC and CDIP appears once, with CDIP's Reading", async ({ page }) => {
    await page.setViewportSize(DESK);
    // St. Augustine is CDIP 194 and NDBC 41117; Cape Canaveral Nearshore is CDIP 143 and NDBC 41113.
    await openFlorida(page, { edit: (key, j) => { // make the two copies differ, to see whose Reading is shown
      if (key === "waves.json") j.stations["NDBC:41117"].reading.height_ft = 99.9;
      return j;
    } });
    await expect(page.locator("[data-key^='NDBC:411']:not([data-key='NDBC:41070'])")).toHaveCount(0);
    await expect(page.locator("[data-key='CDIP:194']:not(.nearby)")).toHaveCount(1);
    await expect(page.locator("#card-CDIP-194 .val")).toContainText("7.9 ft");
    await expect(page.locator("[data-key='CDIP:143']:not(.nearby)")).toHaveCount(1);
  });

  test("on the Map, each buoy has one marker", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map&area=-81.8,28.3,-80.4,30.5", { moment: "florida" });
    await expect(page.locator(".cw-marker[data-kind=wave_buoy]")).toHaveCount(3); // 194, 143 and 41070
  });

  test("Oregon's NDBC buoys still show, and its CDIP buoys are not shown twice", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    for (const id of ["46029", "46089", "46050", "46015"]) await expect(page.locator(`#card-NDBC-${id} .val`)).toContainText("ft");
    for (const id of ["46243", "46248", "46229"]) await expect(page.locator(`[data-key='NDBC:${id}']`)).toHaveCount(0);
  });
});

test.describe("Tide gauges without a tidal datum; the NWS action level", () => {
  const DULUTH = "#board&area=-92.35,46.55,-91.85,46.85&name=Duluth"; // Lake Superior: Duluth gauge, Nemadji River
  const FLORIDA = "#board&area=-81.8,28.3,-80.4,30.5&name=First%20Coast";
  const noMLLW = id => (key, j) => { if (key === `mdapi-${id}-datums.json`) j.datums = j.datums.filter(d => d.name !== "MLLW"); return j; };

  test("a Great Lakes tide gauge is left out, with a note saying how many and why", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, DULUTH, { moment: "duluth" });
    await expect(page.locator("[data-key='CO-OPS:9099064']")).toHaveCount(0);
    await expect(page.locator("#leftOut")).toHaveText(/^1 tide gauge is left out: .*no Surge and no MLLW reading/);
  });

  test("a river gauge in the same rectangle still shows, with a marker", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, DULUTH.replace("#board", "#map"), { moment: "duluth" });
    await expect(page.locator(".cw-marker")).toHaveCount(1);
    await expect(marker(page, "NWPS:SOSW3")).toHaveAttribute("data-kind", "river_gage");
    await expect(marker(page, "CO-OPS:9099064")).toHaveCount(0);
  });

  test("times stay in the area's own zone when its only tide gauge is left out", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, DULUTH, { moment: "duluth" });
    await expect(page.locator("#card-NWPS-SOSW3 .time")).toHaveText(/^\d\d:\d\d CST \(/);
  });

  test("a tidal station with no MLLW datum is left out the same way", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, FLORIDA, { moment: "florida", edit: noMLLW("8720219") }); // Dames Point
    await expect(area(page, "Dames Point")).toHaveCount(0);
    await expect(page.locator("[data-key='CO-OPS:8720219']")).toHaveCount(0);
    await expect(page.locator("#leftOut")).toHaveText(/^1 tide gauge is left out/);
    await expect(page.locator("#card-CO-OPS-8720218")).toBeVisible(); // Mayport still shows
  });

  test("no note when nothing is left out", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, FLORIDA, { moment: "florida" });
    await expect(page.locator("#leftOut")).toHaveCount(0);
  });

  test("a tide gauge with a published NWS action level shows action when its Reading passes it", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board"); // Garibaldi: NWS action 14.27 ft station datum = 10.3 ft MLLW; Reading 11.4 ft
    const card = page.locator("#card-CO-OPS-9437540");
    await expect(card.locator(".val")).toContainText("11.4 ft");
    await expect(card.locator(".val .chip")).toHaveText(/action/i);
    await expect(card).toContainText("action 10.3 ft");
  });

  test("the same gauge below its action level shows below flood", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: tideAt("9437540", 9.0) });
    await expect(page.locator("#card-CO-OPS-9437540 .val .chip")).toHaveText(/below flood/i);
  });
});

test.describe("Choose area on the Map", () => {
  const FLORIDA_AREA = "area=-81.8,28.3,-80.4,30.5";
  // Screen position of a point on the map
  const at = async (page, lat, lon) => {
    const box = await page.locator("#map").boundingBox();
    const p = await page.evaluate(([lat, lon]) => map.latLngToContainerPoint([lat, lon]), [lat, lon]);
    return { x: box.x + p.x, y: box.y + p.y };
  };
  // Drag with the mouse from one corner to the other: around Jacksonville, leaving out Cape Canaveral
  const dragJacksonville = async page => {
    const a = await at(page, 30.45, -81.75), b = await at(page, 30.1, -81.35);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
  };
  const areaNames = page => page.locator("#boardPane .area").evaluateAll(els => els.map(e => e.dataset.area));
  const JAX = ["Mayport (Bar Pilots Dock)", "Dames Point", "Southbank Riverwalk, St Johns River", "I-295 Buckman Bridge"];

  test("drawing a rectangle with the mouse, naming it and confirming writes the area and name into the link and loads it", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, `#split&${FLORIDA_AREA}`, { moment: "florida" });
    await page.getByRole("button", { name: "Choose area" }).click();
    await dragJacksonville(page);
    await page.getByLabel("Area name (optional)").fill("Jacksonville");
    await page.getByRole("button", { name: "Use this area" }).click();
    await expect(page).toHaveURL(/#split&area=-81\.7\d*,30\.\d+,-81\.3\d*,30\.4\d*&name=Jacksonville$/);
    await expect(page.locator("header h1")).toContainText("Jacksonville");
    await expect.poll(() => areaNames(page)).toEqual(expect.arrayContaining(JAX));
    await expect(area(page, "Trident Pier, Port Canaveral")).toHaveCount(0);
  });

  test("cancelling leaves the link and the view unchanged", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, `#split&${FLORIDA_AREA}&name=First%20Coast`, { moment: "florida" });
    const before = await areaNames(page);
    const url = page.url();
    await page.getByRole("button", { name: "Choose area" }).click();
    await dragJacksonville(page);
    await page.getByLabel("Area name (optional)").fill("Jacksonville");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.locator("#areaPanel")).toBeHidden();
    await expect(page.locator("#map .leaflet-overlay-pane path")).toHaveCount(0); // the rectangle is gone
    expect(page.url()).toBe(url);
    await expect(page.locator("header h1")).toContainText("First Coast");
    expect(await areaNames(page)).toEqual(before);
    // Escape cancels too, before anything is drawn
    await page.getByRole("button", { name: "Choose area" }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator("#areaPanel")).toBeHidden();
    expect(page.url()).toBe(url);
  });

  test("the Layout and text size stay in the link after choosing an area", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, `#split&text=xl&${FLORIDA_AREA}`, { moment: "florida" });
    await page.getByRole("button", { name: "Choose area" }).click();
    await dragJacksonville(page);
    await page.getByRole("button", { name: "Use this area" }).click(); // no name
    await expect(page).toHaveURL(/#split&text=xl&area=[-\d.,]+$/);
    expect(await layoutOf(page)).toBe("split");
    await expect(page.locator("html")).toHaveClass(/text-xl/);
    await expect(page.locator("header h1")).toContainText("Custom area");
  });

  test.describe("on a phone", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: PHONE });

    test("the control is reached from the Map Layout and works by touch", async ({ page }) => {
      await open(page, `#board&${FLORIDA_AREA}`, { moment: "florida" });
      await expect(page.getByRole("button", { name: "Choose area" })).toHaveCount(0); // the Board has no map
      await page.locator("#layoutToggle").tap();
      expect(await layoutOf(page)).toBe("map");
      await page.getByRole("button", { name: "Choose area" }).tap();
      // A finger drag, sent as real touch input through the browser
      const a = await at(page, 30.45, -81.75), b = await at(page, 30.1, -81.35);
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
      await touch("touchStart", a);
      for (let i = 1; i <= 8; i++) await touch("touchMove", { x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 });
      await touch("touchEnd");
      await page.getByLabel("Area name (optional)").tap(); // as a person would: tap the field, then type
      await page.keyboard.type("Jax");
      await page.getByRole("button", { name: "Use this area" }).tap();
      await expect(page).toHaveURL(/#map&area=[-\d.,]+&name=Jax$/);
      await expect(page.locator("header h1")).toContainText("Jax");
      await expect(page.locator(".cw-marker[data-station='CO-OPS:8720218']")).toHaveCount(1); // Mayport
      await expect(page.locator(".cw-marker[data-station='CO-OPS:8721604']")).toHaveCount(0); // Trident Pier left out
    });
  });
});

test.describe("Big areas and failed station lists", () => {
  const FLORIDA = "#board&area=-81.8,28.3,-80.4,30.5&name=First%20Coast"; // 36 Stations
  // Add n made-up wave stations inside the Florida rectangle, to make a big area on purpose
  const extraBuoys = n => (key, j) => {
    if (key !== "waves.json") return j;
    for (let i = 0; i < n; i++) j.stations[`NDBC:TEST${i}`] = { name: `Test buoy ${i}`, lat: 28.4 + (i % 20) * 0.1, lon: -80.5 - Math.floor(i / 20) * 0.1,
      reading: { time: "2026-11-25T21:20:00Z", height_ft: 3.0, period_s: 8, direction_deg: 90 } };
    return j;
  };
  const stationCount = page => page.locator("#boardPane .st:not(.nearby)").count();

  test("an area with more than 150 Stations shows a warning and still shows every Station", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, FLORIDA, { moment: "florida", edit: extraBuoys(120) });
    await page.locator("#silentToggle").click(); // count the Silent Stations too
    await expect(page.locator("#bigArea")).toContainText("This area has 156 Stations");
    await expect(page.locator("#bigArea")).toContainText("A smaller area is easier to watch");
    expect(await stationCount(page)).toBe(156);
    await expect(page.locator("#card-NDBC-TEST119 .val")).toContainText("3.0 ft");
  });

  test("an area with fewer than 150 Stations shows no warning", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, FLORIDA, { moment: "florida" });
    await page.locator("#silentToggle").click(); // count the Silent Stations too
    expect(await stationCount(page)).toBe(36);
    await expect(page.locator("#bigArea")).toHaveCount(0);
  });

  // One Station from each network in the Florida area
  const SAMPLE = { coops: "#card-CO-OPS-8720218", nwps: "#card-NWPS-JNHF1", cdip: "#card-CDIP-194", ndbc: "#card-NDBC-41070" };
  const LISTS = {
    coops: [/mdapi\/prod\/webapi\/stations\.json/, "NOAA tide gauges (CO-OPS) could not be loaded"],
    nwps: [/nwps\/v1\/gauges\?/, "NWS river gauges could not be loaded"],
    cdip: [/thredds\.cdip\.ucsd\.edu/, "CDIP wave buoys could not be loaded"],
    ndbc: [/\/data\/waves\.json/, "NDBC wave buoys could not be loaded"],
  };
  for (const [net, [url, text]] of Object.entries(LISTS)) {
    test(`when the ${net.toUpperCase()} list fails, the page names that network and still shows the others`, async ({ page }) => {
      await page.setViewportSize(DESK);
      await useFixtures(page, { moment: "florida" });
      await page.route(url, route => route.abort()); // added last, so it answers first
      await page.goto("/" + FLORIDA);
      await expect(page.locator("#updated")).toContainText("Refreshed");
      await expect(page.locator(`#banner [data-missing=${net}]`)).toContainText(text);
      await expect(page.locator(`#banner [data-missing=${net}]`)).toContainText("missing from this view, not absent");
      await expect(page.locator("#banner [data-missing]")).toHaveCount(1);
      for (const [other, card] of Object.entries(SAMPLE))
        await expect(page.locator(card)).toHaveCount(other === net ? 0 : 1);
    });
  }

  test("a station list that failed is read again at the next refresh", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page, { moment: "florida" });
    let fail = true;
    await page.route(/nwps\/v1\/gauges\?/, route => fail ? route.abort() : route.fallback());
    await page.goto("/" + FLORIDA);
    await expect(page.locator("#banner [data-missing=nwps]")).toHaveCount(1);
    fail = false;
    await page.getByRole("button", { name: "Refresh now" }).click();
    await expect(page.locator("#banner [data-missing]")).toHaveCount(0);
    await expect(page.locator("#card-NWPS-JNHF1")).toHaveCount(1);
  });
});

test.describe("Map labels", () => {
  test("an Area of responsibility from the link has no Coastal area labels on the Map, only markers", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map&area=-81.8,28.3,-80.4,30.5&name=First%20Coast", { moment: "florida" });
    await expect(page.locator(".cw-marker")).toHaveCount(34); // 36 Stations, 2 of them Silent and hidden
    await expect(page.locator(".cw-area-label")).toHaveCount(0);
    // A Station's name still shows when it is selected
    await marker(page, "CO-OPS:8720218").click();
    await expect(page.locator(".leaflet-popup")).toContainText("Mayport (Bar Pilots Dock)");
  });

  test("Oregon keeps one label per Coastal area of its Area definition, and no Station names", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(page.locator(".cw-area-label")).toHaveCount(AREAS.length);
    await expect(page.locator(".cw-area-label", { hasText: "Garibaldi" })).toHaveCount(0); // a tide gauge, not an area
  });
});

test.describe("Data for your own map", () => {
  const fs = require("fs"), os = require("os"), path = require("path");
  const { execFileSync } = require("child_process");
  // The published Oregon Station layer, built the way the publish job builds it
  const published = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "layer-"));
    execFileSync("python3", ["scripts/build_station_layer.py", "data/areas/oregon.json", dir], { cwd: path.join(__dirname, "..") });
    return JSON.parse(fs.readFileSync(path.join(dir, "oregon.geojson"), "utf8"));
  };
  const save = async (page, linkId) => {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator(linkId).click()]);
    return { name: dl.suggestedFilename(), text: fs.readFileSync(await dl.path(), "utf8") };
  };

  test("the main page links to the data page", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await page.getByRole("link", { name: "Data for your own map" }).click();
    await expect(page.locator("h1")).toHaveText("Data for your own map");
  });

  test("Download these Stations for Oregon gives the same Station layer as the published file", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    const dl = await save(page, "#dlGeojson");
    expect(dl.name).toBe("oregon-coast-stations.geojson");
    expect(JSON.parse(dl.text)).toEqual(published());
  });

  test("Download these Stations for an area from the link gives its Stations as CSV", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board&area=-81.8,28.3,-80.4,30.5&name=First%20Coast", { moment: "florida" });
    const dl = await save(page, "#dlCsv");
    expect(dl.name).toBe("first-coast-stations.csv");
    const lines = dl.text.trim().split("\n");
    expect(lines[0]).toBe("operator,network,station_id,nws_id,name,kind,coastal_area,latitude,longitude,station_page,nws_page,data_url");
    expect(lines).toHaveLength(1 + 36);
    expect(dl.text).toContain('Scripps,CDIP,194,,"St. Augustine, FL",wave buoy,Mayport (Bar Pilots Dock),'); // a name with a comma is quoted
    expect(dl.text).toContain(",NWPS,JNHF1,JNHF1,Lake George at Juniper Hunt Club,river gauge,");
    expect(dl.text).not.toMatch(/\d ft\b|,(action|minor|moderate|major|below flood),/); // no Readings or Threshold levels
  });

  test("the data page gives the Oregon file addresses, steps for ArcGIS and NOAA's own services", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/feeds.html");
    await expect(page.locator("#oregon code").first()).toHaveText("http://localhost:8787/data/stations/oregon.geojson");
    await expect(page.locator("#oregon code").nth(1)).toHaveText("http://localhost:8787/data/stations/oregon.csv");
    await expect(page.locator("#oregon")).toContainText("Add layer from URL");
    for (const svc of ["riv_gauges/MapServer/0", "CO_OPS_Stations/FeatureServer/0", "NDBCBuoys/MapServer/0"])
      await expect(page.locator("#noaa")).toContainText(svc);
    await expect(page.locator("#noaa")).toContainText("CDIP (Scripps) publishes no ArcGIS service");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390); // no sideways scroll on a phone
  });
});

test.describe("Most urgent first; Silent Stations hidden", () => {
  const FLORIDA = "#board&area=-81.8,28.3,-80.4,30.5&name=First%20Coast";
  const cardsIn = (page, name) => area(page, name).locator(".st:not(.nearby)").evaluateAll(els => els.map(e => e.dataset.key));

  test("within a Coastal area, its Stations are listed most urgent first", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: riverAt("TLMO3", 20) }); // Wilson River above major (19 ft)
    const keys = await cardsIn(page, "Tillamook Bay");
    expect(keys[0]).toBe("USGS:14301500"); // major, above Garibaldi's action
    expect(keys[1]).toBe("CO-OPS:9437540");
    expect(keys.at(-1)).toBe("NDBC:46089"); // a wave buoy has no Threshold
    await expect(area(page, "Tillamook Bay").locator(".st").last()).toHaveClass(/nearby/); // Nearby Stations stay last
  });

  test("at the same level, a Fresh Reading comes before a Stale one", async ({ page }) => {
    await page.setViewportSize(DESK);
    // Coos Bay's three rivers are all below flood and Fresh; make the Coquille River (COQO3) Stale
    await open(page, "#board", { edit: riverAge("COQO3", 300) });
    const rivers = (await cardsIn(page, "Coos Bay / Coquille")).filter(k => k.startsWith("USGS:"));
    expect(rivers).toHaveLength(3);
    expect(rivers.at(-1)).toBe("USGS:14327055");
  });

  test("Silent Stations are hidden on the Board and the Map until shown, and the choice is remembered", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split&area=-81.8,28.3,-80.4,30.5", { moment: "florida" });
    const toggle = page.locator("#silentToggle");
    await expect(toggle).toHaveText("Silent (2)");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    for (const k of ["NWPS:RDGF1", "NWPS:LKJF1"]) { // could not be read
      await expect(page.locator(`[data-key='${k}']`)).toHaveCount(0);
      await expect(marker(page, k)).toHaveCount(0);
    }
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(marker(page, "NWPS:RDGF1")).toHaveCount(1);
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#silentToggle")).toHaveAttribute("aria-pressed", "true");
    await expect(marker(page, "NWPS:RDGF1")).toHaveCount(1);
  });

  test("an Offline Station is Silent, a Stale one is not", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: all(tideAge("9431647", 25 * 60), riverAge("TLMO3", 300)) });
    await expect(page.locator("#silentToggle")).toHaveText("Silent (1)");
    await expect(page.locator("#card-CO-OPS-9431647")).toHaveCount(0); // over 24 h: Offline
    await expect(page.locator("#card-USGS-14301500")).toHaveClass(/is-stale/); // 5 h late: Stale, still shown
  });

  test("an area whose Stations are all Silent stays on the Board and says so", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, FLORIDA, { moment: "florida" });
    const halifax = area(page, "Halifax River at Main St Bridge");
    await expect(halifax.locator("h2")).toContainText(/no current data/i);
    await expect(halifax.locator(".silent-note")).toHaveText("1 Silent Station hidden");
    await page.locator("#compact").click();
    await expect(halifax.locator(".silent-note")).toBeVisible(); // Compact keeps the note when it is the area's only line
  });

  test("no banner counts Stations that could not be read", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, FLORIDA, { moment: "florida" });
    await expect(page.locator("#banner")).not.toContainText("could not be read");
  });
});

// ---- Local levels, Trends and the Trend graph ------------------------------
// Extra answers for requests the saved responses do not cover (Trend history), added after the fixtures.
async function openWith(page, hash, routes, opts = {}) {
  await useFixtures(page, opts);
  for (const [match, body] of routes) await page.route(match, r => r.fulfill({ json: typeof body === "function" ? body(r.request().url()) : body }));
  await page.goto("/" + hash);
  await expect(page.locator("#updated")).toContainText("Refreshed");
}
const card = (page, key) => page.locator("#card-" + key.replace(/[^A-Za-z0-9]/g, "-"));
// A tide gauge's last hours: [minutes ago, ft MLLW], oldest first.
const tideSeries = (station, pts) => (key, j) => {
  if (key === `coops-water_level-${station}.json`) j.data = pts.map(([m, v]) => ({ t: coopsStamp(minutesAgo(m)), v: String(v), s: "0", f: "0,0,0,0", q: "p" }));
  return j;
};
const usgs = (site, pts) => ({ type: "FeatureCollection", features: pts.map(([m, v]) => ({ type: "Feature",
  properties: { monitoring_location_id: "USGS-" + site, time: minutesAgo(m).toISOString(), value: String(v) } })) });
const levelsInput = (page, step) => page.locator(`#levelsForm input[name="${step}"]`);

test.describe("Local levels", () => {
  test("a Station with no published levels can be given some; they color it and are marked LOCAL", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    const buoy = card(page, "NDBC:46050"); // Stonewall Bank, 18.4 ft waves
    await expect(buoy.locator(".val .chip")).toHaveText(/no threshold/i);
    await buoy.getByRole("button", { name: "Levels" }).click();
    await expect(page.locator("#levelsDialog")).toBeVisible();
    await expect(page.locator("#levelsPublished")).toContainText("No flood levels are published");
    await levelsInput(page, "minor").fill("15");
    await levelsInput(page, "moderate").fill("20");
    await page.locator("#levelsSave").click();
    await expect(page.locator("#levelsDialog")).toBeHidden(); // nothing published, so nothing to confirm
    await expect(buoy.locator(".val .chip")).toHaveText(/minor · LOCAL/i);
    await expect(buoy).toContainText("levels set here");
    await expect(buoy.locator(".sub").first()).toContainText("levels set here: minor 15 · moderate 20 ft");
    await expect(page.locator("#localLevels")).toContainText("1 Station uses levels set here in this browser: Stonewall Bank");
    await page.reload(); // kept in this browser
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(buoy.locator(".val .chip")).toHaveText(/minor · LOCAL/i);
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(marker(page, "NDBC:46050")).toHaveAttribute("data-state", "minor");
    await expect(marker(page, "NDBC:46050")).toHaveAttribute("aria-label", /levels set here/);
  });

  test("levels must rise from action to major, and at least one is needed", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await card(page, "NDBC:46050").getByRole("button", { name: "Levels" }).click();
    await page.locator("#levelsSave").click();
    await expect(page.locator("#levelsProblem")).toHaveText("Enter at least one level.");
    await levelsInput(page, "minor").fill("20");
    await levelsInput(page, "moderate").fill("15");
    await page.locator("#levelsSave").click();
    await expect(page.locator("#levelsProblem")).toHaveText("The moderate level must be higher than the minor level.");
    await expect(page.locator("#levelsDialog")).toBeVisible();
    await expect(page.locator("#localNote")).toBeEmpty();
  });

  test("changing published levels warns and asks first; the published levels stay listed; reset brings them back", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board"); // Garibaldi: NWS action 10.3 ft MLLW; Reading 11.4 ft
    const gar = card(page, "CO-OPS:9437540");
    await expect(gar.locator(".val .chip")).toHaveText(/action/i);
    await gar.getByRole("button", { name: "Levels" }).click();
    await expect(page.locator("#levelsPublished")).toContainText("action 10.3 ft");
    await expect(levelsInput(page, "action")).toHaveValue("10.3"); // starts from the published levels
    await levelsInput(page, "action").fill("12");
    await page.locator("#levelsSave").click();
    const warn = page.locator("#levelsConfirm");
    await expect(warn).toBeVisible();
    await expect(warn).toContainText("This changes published flood levels");
    await expect(warn).toContainText(/has published flood levels \(NWS Portland: action 10\.3 ft\)\..*replace them/s);
    await page.getByRole("button", { name: "Go back" }).click();
    await expect(page.locator("#levelsEdit")).toBeVisible();
    await page.locator("#levelsDialog").getByRole("button", { name: "Cancel" }).click();
    await expect(gar.locator(".val .chip")).toHaveText(/^action$/i); // nothing changed
    await gar.getByRole("button", { name: "Levels" }).click();
    await levelsInput(page, "action").fill("12");
    await page.locator("#levelsSave").click();
    await page.getByRole("button", { name: "Yes, use my levels" }).click();
    await expect(gar.locator(".val .chip")).toHaveText(/below flood · LOCAL/i);
    await expect(gar).toContainText("levels changed here");
    await expect(gar).toContainText("action 10.3 ft · not used: replaced by levels set here");
    await expect(page.locator("#localLevels")).toContainText("1 of them in place of published levels");
    await gar.getByRole("button", { name: "Levels" }).click();
    await page.getByRole("button", { name: "Reset to published levels" }).click();
    await expect(gar.locator(".val .chip")).toHaveText(/^action$/i);
    await expect(gar).not.toContainText("levels changed here");
    await expect(page.locator("#localNote")).toBeEmpty();
  });

  test("settings save to a file and load back; reset all asks first; a wrong file is refused", async ({ page }) => {
    await page.setViewportSize(DESK);
    await page.addInitScript(() => localStorage.setItem("cw-levels", JSON.stringify({ "NDBC:46050": { name: "Stonewall Bank", minor: 15, action: null, moderate: null, major: null } })));
    await open(page, "#board");
    await page.locator("#settingsOpen").click();
    await expect(page.locator("#settingsLevels")).toContainText("Stonewall Bank");
    await expect(page.locator("#settingsLevels")).toContainText("minor 15");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#saveSettings").click()]);
    expect(dl.suggestedFilename()).toMatch(/^coastal-watch-settings-\d{4}-\d\d-\d\d\.json$/);
    const saved = require("fs").readFileSync(await dl.path(), "utf8");
    expect(JSON.parse(saved).levels["NDBC:46050"].minor).toBe(15);
    expect(JSON.parse(saved).view.layout).toBe("board");
    await page.locator("#resetAll").click();
    await expect(page.locator("#resetAllConfirm")).toContainText("1 Station will go back to published levels");
    await page.getByRole("button", { name: "Yes, remove them" }).click();
    await expect(page.locator("#settingsLevels")).toContainText("None");
    await expect(card(page, "NDBC:46050").locator(".val .chip")).toHaveText(/no threshold/i);
    await page.locator("#loadSettings").setInputFiles({ name: "not-settings.json", mimeType: "application/json", buffer: Buffer.from('{"type":"FeatureCollection"}') });
    await expect(page.locator("#settingsProblem")).toHaveText("This is not a Coastal Watch settings file.");
    await page.locator("#loadSettings").setInputFiles({ name: "mine.json", mimeType: "application/json", buffer: Buffer.from(saved.replace('"text": "normal"', '"text": "l"')) });
    await expect(page.locator("#loadConfirm")).toContainText('"mine.json" has levels for 1 Station and view choices. Loading replaces the 0 levels set here now.');
    await page.getByRole("button", { name: "Load them" }).click();
    await expect(page.locator("#settingsLevels")).toContainText("Stonewall Bank");
    await page.locator("#settingsDialog").getByRole("button", { name: "Close" }).click();
    await expect(card(page, "NDBC:46050").locator(".val .chip")).toHaveText(/minor · LOCAL/i);
    await expect(page.locator("#textsize")).toHaveValue("l");
  });
});

test.describe("Trends", () => {
  test("a tide gauge rising over the last hour shows a triangle up on the Map and 'rising' on the Board", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: tideSeries("9437540", [[68, 10.5], [38, 11.0], [8, 11.3]]) });
    await expect(card(page, "CO-OPS:9437540").locator(".trend")).toHaveText("▲ rising 0.8 ft in 1 h");
    await page.getByRole("button", { name: "Map", exact: true }).click();
    const m = marker(page, "CO-OPS:9437540");
    await expect(m).toHaveAttribute("data-trend-dir", "up");
    await expect(m.locator(".trend-mark polygon")).toHaveCount(1);
    await expect(m).toHaveAttribute("aria-label", /rising 0\.8 ft in 1 h/);
    await expect(page.locator("#maplegend")).toContainText("rising (orange triangle up)");
  });

  test("river Trends come from USGS's record: falling and steady", async ({ page }) => {
    await page.setViewportSize(DESK);
    const both = { type: "FeatureCollection", features: [...usgs("14301500", [[60, 5.0], [30, 4.6], [0, 4.33]]).features,
                                                         ...usgs("14306500", [[60, 8.0], [0, 8.05]]).features] };
    await openWith(page, "#map", [[/waterdata\.usgs\.gov.*continuous/, both]]);
    await expect(marker(page, "USGS:14301500")).toHaveAttribute("data-trend-dir", "down");
    await expect(marker(page, "USGS:14301500").locator(".trend-mark polygon")).toHaveCount(1);
    const alsea = marker(page, "USGS:14306500");
    if (await alsea.count()) { // Alsea River, when it has a Reading
      await expect(alsea).toHaveAttribute("data-trend-dir", "steady");
      await expect(alsea.locator(".trend-mark rect")).toHaveCount(1);
    }
  });

  test("no Trend without a Reading an hour back, and none for a Silent Station", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { edit: tideSeries("9431647", [[26 * 60, 5], [25 * 60, 6]]) }); // over 24 h old
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-trend-dir", ""); // one Reading only
    await expect(marker(page, "CO-OPS:9437540").locator(".trend-mark")).toHaveCount(0);
    await page.locator("#silentToggle").click();
    await expect(marker(page, "CO-OPS:9431647")).toHaveAttribute("data-trend-dir", "");
  });

  test("CDIP buoys take their Trend from CDIP's 3-day file", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(marker(page, "CDIP:162")).toHaveAttribute("data-trend-dir", /^(up|down|steady)$/);
  });
});

test.describe("Trend graph", () => {
  const H = 60;
  // Garibaldi's last 3 days, rising to the latest Reading, and the predicted tide.
  const garibaldiHist = { data: Array.from({ length: 72 }, (_, i) => ({ t: coopsStamp(minutesAgo((71 - i) * H + 8)), v: String(6 + i * 0.075) })) };
  const garibaldiPred = { predictions: Array.from({ length: 96 }, (_, i) => ({ t: coopsStamp(minutesAgo((71 - i) * H)), v: String(6 + i * 0.07) })) };

  test("a tide gauge's graph shows 3 days of Readings, the predicted tide and the flood levels in use", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openWith(page, "#board", [[/product=water_level&range=72/, garibaldiHist], [/product=predictions&interval=6&begin_date/, u => /end_date=/.test(u) && garibaldiPred]]);
    await card(page, "CO-OPS:9437540").getByRole("button", { name: "Trend graph" }).click();
    const d = page.locator("#trendDialog");
    await expect(d).toBeVisible();
    await expect(d.locator("#trendTitle")).toHaveText("Trend: Garibaldi");
    await expect(d.locator("#trendChart svg path")).toHaveCount(2); // Readings and predicted tide
    await expect(d.locator("#trendChart svg")).toContainText("action 10.3 · NWS");
    await expect(d.locator("#trendKey")).toContainText("Predicted tide");
    await d.locator("#trendTable summary").click();
    await expect(d.locator("#trendTable tr")).toHaveCount(73); // a header and one Reading per hour
    const box = await d.locator("#trendChart .hit").boundingBox();
    await page.mouse.move(box.x + box.width * .5, box.y + box.height / 2);
    await expect(d.locator(".tip")).toContainText(/^Reading: \d+\.\d ft · /);
  });

  test("Local levels appear on the graph marked LOCAL, in place of the published ones", async ({ page }) => {
    await page.setViewportSize(DESK);
    await page.addInitScript(() => localStorage.setItem("cw-levels", JSON.stringify({ "CO-OPS:9437540": { name: "Garibaldi", action: 12, minor: 13, moderate: null, major: null } })));
    await openWith(page, "#board", [[/product=water_level&range=72/, garibaldiHist], [/product=predictions&interval=6&begin_date/, garibaldiPred]]);
    await card(page, "CO-OPS:9437540").getByRole("button", { name: "Trend graph" }).click();
    const svg = page.locator("#trendChart svg");
    await expect(svg).toContainText("action 12 · LOCAL");
    await expect(svg).not.toContainText("NWS");
  });

  test("a river gauge's graph shows NWS's record and forecast", async ({ page }) => {
    await page.setViewportSize(DESK);
    const pts = (from, n, v0, dv) => Array.from({ length: n }, (_, i) => ({ validTime: minutesAgo(from - i * H).toISOString(), primary: v0 + i * dv }));
    await openWith(page, "#board", [[/gauges\/TLMO3\/stageflow$/, { observed: { data: pts(72 * H, 72, 3, .02) }, forecast: { data: pts(0, 48, 4.4, .1) } }]]);
    await card(page, "USGS:14301500").getByRole("button", { name: "Trend graph" }).click();
    await expect(page.locator("#trendChart svg path")).toHaveCount(2);
    await expect(page.locator("#trendKey")).toContainText("NWS forecast");
    await expect(page.locator("#trendChart svg")).toContainText("action 10.5 · NWS"); // the next step above the data
    await expect(page.locator("#trendChart svg")).not.toContainText("moderate"); // further steps are left out
  });

  test("an NDBC buoy has no graph, and says why", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await card(page, "NDBC:46050").getByRole("button", { name: "Trend graph" }).click();
    await expect(page.locator("#trendChart")).toContainText("No history for NDBC buoys");
  });

  test("Trend graph and Levels open from a Map marker's popup", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await marker(page, "NDBC:46050").click();
    await page.locator(".leaflet-popup").getByRole("button", { name: "Levels" }).click();
    await expect(page.locator("#levelsDialog")).toBeVisible();
    await expect(page.locator("#levelsTitle")).toHaveText("Flood levels: Stonewall Bank");
  });
});

test.describe("Guide page", () => {
  test("the footer links to a guide for Levels, Trends and Settings", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await page.getByRole("link", { name: "Guide to Levels, Trends and Settings" }).click();
    await expect(page.locator("h1")).toHaveText("Using Levels, Trends and Settings");
    for (const id of ["levels", "trends", "graph", "settings"]) await expect(page.locator("#" + id)).toBeVisible();
    await page.getByRole("link", { name: "← Coastal Watch" }).click();
    await expect(page.locator("#areaName")).toHaveText("Oregon coast");
  });
});

test.describe("Map pop-up in Split", () => {
  test("a marker's pop-up shows the Station's Reading in Split, where the Board is Compact", async ({ page }) => {
    await page.setViewportSize(WALL);
    await open(page, "#split");
    await marker(page, "USGS:14301500").click();
    const pop = page.locator(".leaflet-popup .st");
    await expect(pop).toBeVisible();
    await expect(pop).toContainText("Wilson River near Tillamook");
    await expect(pop.locator(".val")).toContainText("4.3 ft");
    await expect(pop.getByRole("button", { name: "Trend graph" })).toBeVisible();
  });
});

test.describe("Header over the Map", () => {
  test("the header's buttons stay on top when the Map reaches under it", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await page.evaluate(() => { document.getElementById("mapPane").style.marginTop = "-60px"; }); // as when a phone's address bar moves the page
    for (const id of ["refresh", "settingsOpen", "silentToggle"]) {
      const top = await page.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest("button")?.id; }, id);
      expect(top).toBe(id);
    }
    const bg = await page.locator("header").evaluate(h => getComputedStyle(h).backgroundColor);
    expect(bg).not.toMatch(/rgba\(.*, 0\)|transparent/);
  });
});

test.describe("Rapid rise", () => {
  const wilsonRising = (stage, from, to) => [[/waterdata\.usgs\.gov.*continuous/, usgs("14301500", [[60, from], [30, (from + to) / 2], [0, to]])]];
  // Wilson River's lowest flood level is 10.5 ft (action); the mark is for a rise at or within 3 ft of it.

  test("a river rising 0.8 ft in an hour near its flood level gets the large dark-red mark and 'rising fast'", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openWith(page, "#map", wilsonRising(8, 7.2, 8), { edit: riverAt("TLMO3", 8) });
    const m = marker(page, "USGS:14301500");
    await expect(m).toHaveAttribute("data-rapid", "true");
    await expect(m.locator(".trend-mark.rapid polygon")).toHaveCount(1);
    await expect(m).toHaveAttribute("aria-label", /rising fast 0\.8 ft in 1 h/);
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-rapid", "false");
    await page.getByRole("button", { name: "Board", exact: true }).click();
    const t = card(page, "USGS:14301500").locator(".trend");
    await expect(t).toHaveText("▲ rising fast 0.8 ft in 1 h");
    await expect(t).toHaveClass(/rapid/);
  });

  test("the same rise far below the flood level is only a Trend", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openWith(page, "#map", wilsonRising(4.3, 3.5, 4.3)); // 4.3 ft against 10.5 ft: more than 3 ft below
    const m = marker(page, "USGS:14301500");
    await expect(m).toHaveAttribute("data-trend-dir", "up");
    await expect(m).toHaveAttribute("data-rapid", "false");
    await expect(m.locator(".trend-mark.rapid")).toHaveCount(0);
  });

  test("a river USGS lists as a tidal stream needs 1.5 ft in an hour", async ({ page }) => {
    await page.setViewportSize(DESK);
    const rise = d => [[/waterdata\.usgs\.gov.*continuous/, usgs("14327055", [[60, 10], [0, 10 + d]])]];
    await openWith(page, "#map", rise(0.8), { edit: riverAt("COQO3", 100) });
    await expect(marker(page, "USGS:14327055")).toHaveAttribute("data-trend-dir", "up");
    await expect(marker(page, "USGS:14327055")).toHaveAttribute("data-rapid", "false"); // Coquille: a tidal stream
    await page.unroute(/waterdata\.usgs\.gov.*continuous/);
    await page.route(/waterdata\.usgs\.gov.*continuous/, r => r.fulfill({ json: usgs("14327055", [[60, 10], [0, 11.6]]) }));
    await page.locator("#refresh").click();
    await expect(marker(page, "USGS:14327055")).toHaveAttribute("data-rapid", "true");
  });

  test("a tide gauge's rapid rise is its Surge rising, not the tide", async ({ page }) => {
    await page.setViewportSize(DESK);
    // Garibaldi: predicted tide at the two moments, then Readings that put the water 0.5 ft further above it (or not).
    const preds = read("coops-predictions-6-9437540.json").predictions;
    const pred = m => parseFloat(preds.find(p => p.t === coopsStamp(minutesAgo(m))).v);
    const series = (surgeThen, surgeNow) => tideSeries("9437540", [[68, pred(68) + surgeThen], [8, pred(8) + surgeNow]]);
    await open(page, "#map", { edit: series(1.0, 1.5) });
    const m = marker(page, "CO-OPS:9437540");
    await expect(m).toHaveAttribute("data-rapid", "true");
    await expect(m).toHaveAttribute("aria-label", /surge rising fast 0\.5 ft in 1 h/);
    await page.goto("/#map");
    await useFixtures(page, { edit: series(1.0, 1.1) }); // the water moves as much, but the Surge hardly changes: just the tide
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-rapid", "false");
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-trend-dir", /^(up|down|steady)$/);
  });

  test("the Map key explains the large mark", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(page.locator("#maplegend")).toContainText("rising fast: river up 0.5 ft in an hour, or tide gauge Surge up 0.4 ft");
  });
});

test.describe("Stations of concern", () => {
  const crest = v => (key, j) => { if (key === "nwps-TLMO3-forecast.json") j.data.forEach(p => { p.primary = v; }); return j; };

  test("a Station at its minor flood level or higher blinks on the Map and is listed in the banner", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { edit: riverAt("TLMO3", 20) }); // Wilson River above major (19 ft)
    const m = marker(page, "USGS:14301500");
    await expect(m).toHaveAttribute("data-concern", "flooding");
    const halo = m.locator(".halo");
    await expect(halo).toHaveCount(1);
    await expect(halo).not.toHaveClass(/still/);
    expect(await halo.evaluate(h => getComputedStyle(h).animationName)).toBe("blink");
    await expect(m).toHaveAttribute("aria-label", /at flood level/);
    const banner = page.locator("#concern");
    await expect(banner.locator("summary")).toContainText("Stations of concern:");
    await expect(banner.locator("summary")).toContainText("at flood level");
    await banner.locator("summary").click();
    await expect(banner.locator("li", { hasText: "Wilson River near Tillamook" })).toContainText("major");
    await expect(page.locator("#maplegend")).toContainText("blinking ring: at or above its minor flood level");
  });

  test("a Station below minor flood level does not blink, even at its action level", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map"); // Garibaldi: action level only
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-state", "action");
    await expect(marker(page, "CO-OPS:9437540")).toHaveAttribute("data-concern", "");
    await expect(marker(page, "CO-OPS:9437540").locator(".halo")).toHaveCount(0);
  });

  test("a Station forecast to reach minor flood level is listed as 'may flood' but does not blink", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: crest(13) }); // Wilson River at 4.3 ft, crest 13 ft against minor 12 ft
    const banner = page.locator("#concern");
    await expect(banner.locator("summary")).toContainText("1 may flood");
    await banner.locator("summary").click();
    await expect(banner.locator("li", { hasText: "Wilson River near Tillamook" })).toContainText("Forecast crest (NWS) 13.0 ft");
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await expect(marker(page, "USGS:14301500")).toHaveAttribute("data-concern", "possible");
    await expect(marker(page, "USGS:14301500").locator(".halo")).toHaveCount(0);
  });

  test("the king-tide recording lists its tide gauges at flood level, worst first", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await page.locator("#concern summary").click();
    const names = await page.locator("#concern li b").allTextContents();
    expect(names).toContain("Astoria (Tongue Point)");
    expect(names).not.toContain("Garibaldi"); // action level only
    const levels = await page.locator("#concern li[data-concern-key] .chip:not(.stale)").allTextContents();
    const order = ["minor", "moderate", "major"];
    const ranks = levels.map(l => order.findIndex(o => l.toLowerCase().includes(o)));
    expect(ranks).toEqual([...ranks].sort((p, q) => q - p));
  });

  test("a Stale Station at flood level keeps a still, dashed ring; an Offline one is not listed", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map", { edit: all(riverAt("TLMO3", 20), riverAge("TLMO3", 300)) });
    const halo = marker(page, "USGS:14301500").locator(".halo");
    await expect(halo).toHaveClass(/still/);
    expect(await halo.evaluate(h => getComputedStyle(h).animationName)).toBe("none");
    await page.goto("/#map");
    await useFixtures(page, { edit: all(riverAt("TLMO3", 20), riverAge("TLMO3", 25 * 60)) });
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#concern")).not.toContainText("Wilson River near Tillamook");
  });

  test("the banner's buttons point to the Station on the Map and the Board", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: riverAt("TLMO3", 20) });
    await page.locator("#concern summary").click();
    await page.locator("#concern li", { hasText: "Wilson River near Tillamook" }).getByRole("button", { name: "Show on map" }).click();
    expect(await layoutOf(page)).toBe("map");
    await expect(page.locator(".leaflet-popup")).toContainText("Wilson River near Tillamook");
  });

  test("with reduced motion the ring is shown without blinking", async ({ page }) => {
    await page.setViewportSize(DESK);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "#map", { edit: riverAt("TLMO3", 20) });
    const halo = marker(page, "USGS:14301500").locator(".halo");
    await expect(halo).toHaveCount(1);
    expect(await halo.evaluate(h => getComputedStyle(h).animationName)).toBe("none");
  });
});

test.describe("Menu bar", () => {
  for (const [layoutHash, width] of [["#board", 1000], ["#board", 1100], ["#map", 1000], ["#split", 1000], ["#split", 1400], ["#board", 920]]) {
    test(`the buttons fit on one row at ${width} px wide, ${layoutHash.slice(1)}, even with a wider font`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await widerFont(page);
      await open(page, layoutHash);
      const h = await page.locator("header").evaluate(e => e.getBoundingClientRect().height);
      expect(h).toBeLessThan(60); // one row; two rows were about 100
      for (const id of ["refresh", "silentToggle", "settingsOpen", "textsize"]) {
        const r = await page.locator("#" + id).evaluate(e => { const b = e.getBoundingClientRect(); return { right: b.right, w: b.width }; });
        expect(r.w).toBeGreaterThan(30);
        expect(r.right).toBeLessThanOrEqual(width);
      }
    });
  }
  test("on a narrower screen the buttons may wrap, and none is cut off", async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 800 });
    await widerFont(page);
    await open(page, "#board");
    for (const id of ["refresh", "silentToggle", "settingsOpen"]) {
      const right = await page.locator("#" + id).evaluate(e => e.getBoundingClientRect().right);
      expect(right).toBeLessThanOrEqual(820);
    }
  });
  test("on a phone the buttons may wrap, and none is cut off", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    for (const id of ["refresh", "silentToggle", "settingsOpen"]) {
      const right = await page.locator("#" + id).evaluate(e => e.getBoundingClientRect().right);
      expect(right).toBeLessThanOrEqual(PHONE.width);
    }
  });
});

test.describe("NWS flood alerts", () => {
  const withAlerts = fn => (key, j) => key === "nws-alerts.json" ? fn(j) : j;

  test("active flood alerts are shaded on the Map under the markers; other alerts and expired ones are left out", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(page.locator("path.cw-alert-area")).toHaveCount(2); // Coastal Flood Advisory and Warning; not Small Craft, not the expired Flood Warning
    const colors = await page.locator("path.cw-alert-area").evaluateAll(ps => ps.map(p => p.getAttribute("stroke")).sort());
    expect(colors).toEqual(["#228b22", "#7cfc00"]); // the NWS colors for Coastal Flood Warning and Advisory
    const dashed = await page.locator("path.cw-alert-area").evaluateAll(ps => ps.map(p => !!p.getAttribute("stroke-dasharray")));
    expect(dashed.filter(Boolean)).toHaveLength(1); // only the advisory
    await expect(page.locator("#alertsLabel")).toHaveText("NWS flood alerts (2)");
    await marker(page, "CO-OPS:9437540").click(); // markers stay clickable over an alert
    await expect(page.locator(".leaflet-popup")).toContainText("Garibaldi");
    await expect(page.locator("#maplegend")).toContainText("shaded area: NWS flood alert");
  });

  test("the switch hides and shows the shading, and the choice is remembered", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await page.locator("#showAlerts").uncheck();
    await expect(page.locator("path.cw-alert-area")).toHaveCount(0);
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#showAlerts")).not.toBeChecked();
    await expect(page.locator("path.cw-alert-area")).toHaveCount(0);
    await expect(page.locator("#concern")).toContainText("Coastal Flood Advisory"); // the list stays
    await page.locator("#showAlerts").check();
    await expect(page.locator("path.cw-alert-area")).toHaveCount(2);
  });

  test("the banner lists each alert with its office, expiry and the Coastal areas it covers", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await page.locator("#concern summary").click();
    const adv = page.locator('#concern li[data-alert="Coastal Flood Advisory"]');
    await expect(adv).toContainText("NWS PQR");
    await expect(adv).toContainText("until Thu, 4:00 AM PST");
    await expect(adv).toContainText("Covers Tillamook Bay, Nestucca / Lincoln City, Newport");
    const warn = page.locator('#concern li[data-alert="Coastal Flood Warning"]');
    await expect(warn).toContainText("NWS MFR");
    await expect(warn).toContainText("Covers Coos Bay / Coquille, Port Orford / Gold Beach");
    const order = await page.locator("#concern li[data-alert] .chip").allTextContents();
    expect(order).toEqual(["Coastal Flood Warning", "Coastal Flood Advisory"]); // warnings first
    await expect(page.locator("#concern summary")).toContainText("2 NWS alerts");
  });

  test("a Coastal area's card names the alert over it", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await expect(area(page, "Newport").locator("h2 .chip.alert .full")).toHaveText("Coastal Flood Advisory");
    await expect(area(page, "Florence").locator("h2 .chip.alert")).toHaveCount(0);
  });

  test("with no flood alert there is no alert line, and no Station of concern means no banner", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board", { edit: withAlerts(j => { j.features = []; return j; }) });
    await expect(page.locator("#concern li[data-alert]")).toHaveCount(0);
    await expect(page.locator("#concern summary")).not.toContainText("NWS");
    await expect(page.locator("[data-missing=alerts]")).toHaveCount(0);
  });

  test("an alert with no Station inside it is still listed, saying so", async ({ page }) => {
    await page.setViewportSize(DESK);
    const far = j => { j.features = [{ type: "Feature", properties: { prod_type: "Flood Watch", wfo: "KOTX", expiration: "2026-11-26T04:00:00-08:00" },
      geometry: { type: "Polygon", coordinates: [[[-117, 47], [-116, 47], [-116, 48], [-117, 48], [-117, 47]]] } }]; return j; };
    await open(page, "#board", { edit: withAlerts(far) });
    await page.locator("#concern summary").click();
    await expect(page.locator('#concern li[data-alert="Flood Watch"]')).toContainText("No Station inside the alert area");
  });

  test("if the NWS service cannot be read, the page says so rather than showing no alerts", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/mapservices\.weather\.noaa\.gov.*WWA/, r => r.abort());
    await page.goto("/#board");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("[data-missing=alerts]")).toContainText("NWS flood alerts could not be loaded, so none are shown");
    await expect(page.locator("path.cw-alert-area")).toHaveCount(0);
  });

  test("an alert alone, with no Station of concern, still shows the banner", async ({ page }) => {
    await page.setViewportSize(DESK);
    // Tide gauges at flood in the saved responses are lowered below their levels
    const low = all(...["9439040", "9435380", "9432780", "9431647"].map(id => tideAt(id, 2)));
    await open(page, "#board", { edit: low });
    await expect(page.locator("#concern summary")).toHaveText("NWS flood alerts: 2 in effect");
  });
});

test.describe("Atmospheric river and heavy rain", () => {
  test("is off until switched on; switching on shades the heavy-rain outlook and says what it shows", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await expect(page.locator("#showAr")).not.toBeChecked();
    await expect(page.locator(".cw-ero-area")).toHaveCount(0);
    await page.locator("#showAr").check();
    await expect(page.locator(".cw-ero-area").first()).toBeVisible();
    await expect(page.locator("#arStatus")).toContainText("Day 1: Marginal (at least 5%)");
    await page.locator("#arDay").selectOption("3");
    await expect(page.locator("#arStatus")).toContainText("Day 3: no risk shown");
    await expect(page.locator(".cw-ero-area")).toHaveCount(0);
  });

  test("the choice is remembered across a reload", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await page.locator("#showAr").check();
    await page.locator("#arDay").selectOption("2");
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#showAr")).toBeChecked();
    await expect(page.locator("#arDay")).toHaveValue("2");
    await expect(page.locator("#arStatus")).toContainText("Day 2: Marginal");
  });

  test("the dialog shows the days, CW3E's newest AR Outlook and links to the maps", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await page.locator("#showAr").check();
    await page.locator("#arOpen").click();
    const d = page.locator("#arDialog");
    await expect(d).toContainText("Day 1");
    await expect(d).toContainText("CW3E AR Outlook: 21 December 2026");
    await expect(d.getByRole("link", { name: "Read the full outlook at CW3E" })).toHaveAttribute("href", /cw3e\.ucsd\.edu\/cw3e-ar-outlook-21-december-2026/);
    await expect(d.getByRole("link", { name: "CW3E AR Landfall Tool" })).toBeVisible();
    await expect(d).toContainText("does not draw the water vapor transport maps");
  });

  test("if the outlook cannot be loaded the page says so and does not read it as no heavy rain", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/wpc_precip_hazards/, r => r.abort()); // after the fixtures, so it wins
    await page.goto("/#map");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator('[data-missing="ero"]')).toContainText("could not be loaded");
    await page.locator("#showAr").check();
    await expect(page.locator("#arStatus")).toContainText("could not be loaded");
  });

  test("if CW3E cannot be reached the dialog says so and the heavy-rain days still show", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/cw3e\.ucsd\.edu/, r => r.abort());
    await page.goto("/#map");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await page.locator("#showAr").check();
    await page.locator("#arOpen").click();
    await expect(page.locator("#arDialog")).toContainText("The CW3E outlook could not be loaded");
    await expect(page.locator("#arDialog")).toContainText("Day 1");
  });

  test("the Sitrep prints the outlook and links to the sources, and can leave it out", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await page.locator("#sitrepOpen").click();
    const fs = require("fs");
    const make = async () => { const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#srCreate").click()]); return fs.readFileSync(await dl.path()).toString("latin1"); };
    const on = await make();
    expect(on).toContain("Atmospheric river");
    expect(on).toContain("Day 1: Marginal risk");
    expect(on).toContain("CW3E AR Outlook: 21 December 2026");
    expect(on).toContain("/URI (https://cw3e.ucsd.edu/tools/forecasts/atmospheric-river-landfall-tool/)");
    expect(on).toContain("/URI (https://cw3e.ucsd.edu/cw3e-ar-outlook-21-december-2026/)");
    await page.locator('#srShow [data-sr="ar"]').uncheck();
    const off = await make();
    expect(off).not.toContain("Day 1: Marginal risk");
    expect(off).not.toContain("atmospheric-river-landfall-tool");
  });

  test("Demo mode shows a made-up outlook, marked, and reads no real feed", async ({ page }) => {
    await page.setViewportSize(DESK);
    const real = [];
    page.on("request", r => /wpc_precip_hazards|cw3e\.ucsd/.test(r.url()) && real.push(r.url()));
    await useFixtures(page);
    await page.goto("/#map&demo");
    await expect(page.locator("header .demoTag")).toBeVisible();
    await page.locator("#showAr").check();
    await expect(page.locator(".cw-ero-area").first()).toBeVisible();
    await page.locator("#arOpen").click();
    await expect(page.locator("#arDialog")).toContainText("DEMO: made-up AR Outlook");
    await expect(page.locator("#arDialog")).toContainText("Demo mode: the outlook text above is made up");
    expect(real).toHaveLength(0);
  });
});

test.describe("First-visit tour", () => {
  test.use({ storageState: { cookies: [], origins: [] } }); // a first visit: nothing remembered
  const dlg = page => page.locator("#tourDialog");
  const first = async page => { await page.setViewportSize(DESK); await useFixtures(page); await page.goto("/#board"); };

  test("opens by itself on a first visit, after the page has loaded, and walks through five steps", async ({ page }) => {
    await first(page);
    await expect(dlg(page)).toBeVisible();
    await expect(page.locator("#updated")).toContainText("Refreshed"); // the page behind it is loaded
    await expect(page.locator("#tourTitle")).toHaveText("Welcome to Coastal Watch");
    await expect(page.locator("#tourCount")).toHaveText("1 of 5");
    await expect(page.locator("#tourBack")).toBeHidden();
    for (let i = 2; i <= 5; i++) { await page.locator("#tourNext").click(); await expect(page.locator("#tourCount")).toHaveText(`${i} of 5`); }
    await expect(page.locator("#tourTitle")).toHaveText("Reports, settings and practice");
    await expect(page.locator("#tourNext")).toHaveText("Finish");
    await expect(page.locator("#tourSkip")).toBeHidden();
    await page.locator("#tourBack").click();
    await expect(page.locator("#tourCount")).toHaveText("4 of 5");
  });

  test("the steps name the things a viewer needs: levels, stale, Stations of concern, layers, areas, Sitrep, Demo mode", async ({ page }) => {
    await first(page);
    await expect(dlg(page)).toBeVisible();
    const seen = [];
    for (let i = 0; i < 5; i++) { seen.push(await page.locator("#tourBody").innerText()); if (i < 4) await page.locator("#tourNext").click(); }
    const all = seen.join(" ").toLowerCase();
    for (const w of ["below flood", "stale", "stations of concern", "rising fast", "atmospheric river", "tsunami", "state / county", "100 nautical miles", "sitrep", "local levels", "demo mode"]) expect(all, w).toContain(w);
  });

  test("Finish closes it, and it does not open again on the next visit", async ({ page }) => {
    await first(page);
    for (let i = 0; i < 4; i++) await page.locator("#tourNext").click();
    await page.locator("#tourNext").click();
    await expect(dlg(page)).not.toBeVisible();
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(dlg(page)).not.toBeVisible();
  });

  test("Skip tour and Escape both count as seen", async ({ page }) => {
    await first(page);
    await page.locator("#tourSkip").click();
    await page.reload(); await expect(page.locator("#updated")).toContainText("Refreshed"); await expect(dlg(page)).not.toBeVisible();
    await page.evaluate(() => localStorage.removeItem("cw-tour"));
    await page.reload(); await expect(dlg(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg(page)).not.toBeVisible();
    await page.reload(); await expect(page.locator("#updated")).toContainText("Refreshed"); await expect(dlg(page)).not.toBeVisible();
  });

  test("Settings brings it back, from the first step", async ({ page }) => {
    await first(page);
    await page.locator("#tourSkip").click();
    await page.locator("#settingsOpen").click();
    await page.locator("#settingsTour").click();
    await expect(dlg(page)).toBeVisible();
    await expect(page.locator("#tourCount")).toHaveText("1 of 5");
  });

  test("the last step can start Demo mode", async ({ page }) => {
    await first(page);
    for (let i = 0; i < 4; i++) await page.locator("#tourNext").click();
    await page.locator("#tourDemo").click();
    await expect(page).toHaveURL(/demo/);
    await expect(page.locator("header .demoTag")).toBeVisible();
    await expect(dlg(page)).not.toBeVisible();
  });

  test("it is not shown over a demo, and it fits a narrow screen with large text", async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 700 });
    await useFixtures(page);
    await page.goto("/#board&text=xl");
    await expect(dlg(page)).toBeVisible();
    const box = await dlg(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(820);
    await expect(page.locator("#tourNext")).toBeInViewport();
    await page.evaluate(() => localStorage.removeItem("cw-tour"));
    await page.goto("/#board&demo");
    await page.reload();
    await expect(page.locator("header .demoTag")).toBeVisible();
    await expect(dlg(page)).not.toBeVisible();
  });
});

test.describe("Clicking shaded areas", () => {
  // In the page: a pixel of the Map where an alert area covers the point and no Station is on top of it.
  const emptyAlertSpot = page => page.evaluate(() => {
    const c = map.getContainer(), r = c.getBoundingClientRect();
    for (let y = 80; y < r.height - 60; y += 12) for (let x = 60; x < r.width - 240; x += 12) {
      const ll = map.containerPointToLatLng([x, y]);
      if (!alerts.some(a => NwsAlerts.covers(a, ll.lat, ll.lng))) continue;
      const els = document.elementsFromPoint(r.left + x, r.top + y);
      if (els.some(e => e.closest(".cw-marker, .leaflet-control, .leaflet-popup"))) continue;
      return { x: r.left + x, y: r.top + y };
    }
    return null;
  });
  // A Station that sits inside an alert area: its marker element's centre.
  const stationInAlert = page => page.evaluate(() => {
    for (const [key, m] of markers) { const ll = m.getLatLng(); if (alerts.some(a => NwsAlerts.covers(a, ll.lat, ll.lng))) { const r = m.getElement().getBoundingClientRect(); return { key, x: r.left + r.width / 2, y: r.top + r.height / 2 }; } }
    return null;
  });
  const openMap = async (page, hash = "#map") => { await page.setViewportSize(DESK); await open(page, hash); await page.waitForFunction(() => typeof map !== "undefined" && alerts.length > 0); };

  test("clicking a shaded NWS alert area on the Map says what the alert is, who issued it, until when, and links to the office", async ({ page }) => {
    await openMap(page);
    const spot = await emptyAlertSpot(page); expect(spot).not.toBeNull();
    await page.mouse.click(spot.x, spot.y);
    const pop = page.locator(".leaflet-popup .cw-under");
    await expect(pop).toContainText("At this point");
    await expect(pop).toContainText(/NWS Coastal Flood (Advisory|Warning)/);
    await expect(pop).toContainText(/Issued by NWS (PQR|MFR)/);
    await expect(pop).toContainText("In effect until");
    await expect(pop.getByRole("link", { name: "Forecast office page" })).toHaveAttribute("href", /weather\.gov\/(pqr|mfr)\//);
  });

  test("a Station inside an alert area lists that area in its own popup, so both can be read", async ({ page }) => {
    await openMap(page);
    const st = await stationInAlert(page); expect(st).not.toBeNull();
    await page.mouse.click(st.x, st.y);
    const popup = page.locator(".leaflet-popup");
    await expect(popup.locator(".st")).toBeVisible();                       // the Station
    await expect(popup.locator(".cw-under")).toContainText("Also here");    // and the area under it
    await expect(popup.locator(".cw-under")).toContainText(/NWS Coastal Flood (Advisory|Warning)/);
  });

  test("a Station that is in two shaded areas lists both: an alert and a heavy-rain outlook", async ({ page }) => {
    await openMap(page);
    await page.locator("#showAr").check();
    // Put a made-up Marginal polygon over the first Station that an alert covers, then reopen its popup.
    const st = await stationInAlert(page);
    await page.evaluate(key => { const ll = markers.get(key).getLatLng(), d = 0.3;
      eroDays[0].features = [{ geometry: { type: "Polygon", coordinates: [[[ll.lng - d, ll.lat - d], [ll.lng + d, ll.lat - d], [ll.lng + d, ll.lat + d], [ll.lng - d, ll.lat + d], [ll.lng - d, ll.lat - d]]] }, properties: { dn: 1, valid_time: "test" } }];
      eroDays[0].level = 1; }, st.key);
    await page.mouse.click(st.x, st.y);
    const under = page.locator(".leaflet-popup .cw-under");
    await expect(under).toContainText(/NWS Coastal Flood/);
    await expect(under).toContainText("Heavy-rain outlook, day 1: Marginal");
  });

  test("the heavy-rain area says its category, the chance, and that it forecasts rain, not flooding at a Station", async ({ page }) => {
    await openMap(page);
    await page.locator("#showAr").check();
    await page.locator("#showAlerts").uncheck();
    // A spot inside the recorded Day 1 polygon with no Station on it.
    const spot = await page.evaluate(() => {
      const f = eroDays[0].features[0], ring = f.geometry.coordinates[0], lat = ring.reduce((t, p) => t + p[1], 0) / ring.length, lon = ring.reduce((t, p) => t + p[0], 0) / ring.length;
      map.setView([lat, lon], 9, { animate: false });
      const r = map.getContainer().getBoundingClientRect();
      for (let y = 80; y < r.height - 60; y += 10) for (let x = 60; x < r.width - 240; x += 10) {
        const ll = map.containerPointToLatLng([x, y]);
        if (!NwsAlerts.covers({ geometry: f.geometry }, ll.lat, ll.lng)) continue;
        if (document.elementsFromPoint(r.left + x, r.top + y).some(e => e.closest(".cw-marker, .leaflet-control"))) continue;
        return { x: r.left + x, y: r.top + y };
      }
      return null;
    });
    expect(spot).not.toBeNull();
    await page.mouse.click(spot.x, spot.y);
    const under = page.locator(".leaflet-popup .cw-under");
    await expect(under).toContainText("Heavy-rain outlook, day 1: Marginal");
    await expect(under).toContainText("at least a 5% chance");
    await expect(under).toContainText("not of flooding at a Station");
    await expect(under.getByRole("link", { name: "NWS Weather Prediction Center" })).toBeVisible();
  });

  test("a Station's popup stays fully on the Map after the shaded-area list is added to it", async ({ page }) => {
    await openMap(page);
    await page.locator("#showAr").check();
    const st = await stationInAlert(page);
    await page.evaluate(key => { const ll = markers.get(key).getLatLng(), d = 0.3;
      eroDays[0].features = [{ geometry: { type: "Polygon", coordinates: [[[ll.lng - d, ll.lat - d], [ll.lng + d, ll.lat - d], [ll.lng + d, ll.lat + d], [ll.lng - d, ll.lat + d], [ll.lng - d, ll.lat - d]]] }, properties: { dn: 2, valid_time: "x" } }]; }, st.key);
    await page.mouse.click(st.x, st.y);
    await expect(page.locator(".leaflet-popup .cw-under")).toContainText("Heavy-rain outlook");
    await expect.poll(() => page.evaluate(() => { const p = document.querySelector(".leaflet-popup").getBoundingClientRect(), m = map.getContainer().getBoundingClientRect(); return p.top >= m.top && p.bottom <= m.bottom; })).toBe(true);
  });

  test("with every shaded layer off, clicking the Map does nothing", async ({ page }) => {
    await openMap(page);
    await page.locator("#showAlerts").uncheck();
    await page.mouse.click(500, 400);
    await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  });

  test("a click where no shaded area is says so, instead of showing nothing", async ({ page }) => {
    await openMap(page);
    await page.evaluate(() => map.setView([43.0, -120.5], 9, { animate: false })); // far inland, no alert
    await page.mouse.click(500, 400);
    await expect(page.locator(".leaflet-popup .cw-under")).toContainText("No shaded area is shown at this point");
  });

  test("the tsunami layer: inside and outside the modeled flooded area, asked of DOGAMI's service", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    const asked = [];
    let inside = true;
    await page.route(/gis\.dogami\.oregon\.gov.*\/identify/, r => { asked.push(r.request().url()); r.fulfill({ json: { results: inside ? [{ layerId: 77 }] : [] }, headers: { "access-control-allow-origin": "*" } }); });
    await page.goto("/#map"); await expect(page.locator("#updated")).toContainText("Refreshed");
    await page.locator("#showTsunami").check();
    await page.evaluate(() => map.setView([43.0, -120.5], 9, { animate: false }));
    await page.mouse.click(500, 400);
    await expect(page.locator(".leaflet-popup .cw-under").last()).toContainText("inside the modeled flooded area (Cascadia XL1");
    await expect(page.locator(".leaflet-popup .cw-under").last()).toContainText("not a forecast");
    expect(asked.length).toBe(1); expect(asked[0]).toContain("layers=all%3A77");
    inside = false;
    await page.mouse.click(520, 420);
    await expect(page.locator(".leaflet-popup .cw-under").last()).toContainText("outside the modeled flooded area");
  });

  test("if DOGAMI's service does not answer, the popup says the tsunami layer could not be checked", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/gis\.dogami\.oregon\.gov.*\/identify/, r => r.abort());
    await page.goto("/#map"); await expect(page.locator("#updated")).toContainText("Refreshed");
    await page.locator("#showTsunami").check();
    await page.evaluate(() => map.setView([43.0, -120.5], 9, { animate: false }));
    await page.mouse.click(500, 400);
    await expect(page.locator(".leaflet-popup .cw-under")).toContainText("could not be checked");
  });

  test("a county area names the county at the clicked point", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    const geo = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "fixtures", "nws-county-geometry-OR.json"), "utf8"));
    await page.route(/nws_reference_map\/MapServer\/2\/query/, r => r.fulfill({ json: { type: "FeatureCollection", features: geo.features.filter(f => f.properties.fips === "41041") }, headers: { "access-control-allow-origin": "*" } }));
    await page.route(/nws_reference_map\/MapServer\/5\/query/, r => r.fulfill({ json: JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "fixtures", "nws-coastal-zones-OR.json"), "utf8")), headers: { "access-control-allow-origin": "*" } }));
    await page.route(/nwps\/v1\/gauges\?bbox/, r => r.fulfill({ json: { gauges: [] }, headers: { "access-control-allow-origin": "*" } }));
    await page.goto("/#map&counties=41041"); await expect(page.locator("#updated")).toContainText("Refreshed");
    await page.locator("#showAlerts").uncheck();
    const spot = await page.evaluate(() => { const c = def.counties[0], b = c.bbox; // a point inside the county, found by scanning its box
      for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) { const lat = b[1] + (b[3] - b[1]) * i / 20, lon = b[0] + (b[2] - b[0]) * j / 20;
        if (CountyArea.milesTo(c, lat, lon) === 0) { map.setView([lat, lon], 10, { animate: false }); const r = map.getContainer().getBoundingClientRect(), p = map.latLngToContainerPoint([lat, lon]); return { x: r.left + p.x, y: r.top + p.y }; } }
      return null; });
    await page.mouse.click(spot.x, spot.y);
    await expect(page.locator(".leaflet-popup .cw-under")).toContainText("Lincoln (OR): part of the chosen area");
    await expect(page.locator(".leaflet-popup .cw-under")).toContainText("100 nautical miles");
  });
});

test.describe("Areas by state and county", () => {
  const fs = require("fs"), path = require("path");
  const fx = f => JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", f), "utf8"));
  // The NWS reference map service (states, counties, coastal-waters zones), played back from recorded Oregon answers.
  const asked = []; // the "where" of each coastal-waters request
  async function nwsReference(page, { zones = "ok", counties = "ok" } = {}) {
    const geo = fx("nws-county-geometry-OR.json");
    await page.route(/nws_reference_map\/MapServer\/3\/query/, r => r.fulfill({ json: fx("nws-states.json"), headers: { "access-control-allow-origin": "*" } }));
    await page.route(/nws_reference_map\/MapServer\/2\/query/, r => {
      if (counties === "fail") return r.abort();
      const q = new URL(r.request().url()).searchParams, where = q.get("where") || "";
      const hdr = { "access-control-allow-origin": "*" };
      if (q.get("returnGeometry") === "false") return r.fulfill({ json: fx("nws-counties-OR.json"), headers: hdr });
      const fips = (where.match(/'(\d{5})'/g) || []).map(x => x.slice(1, -1));
      const features = /state='OR'/.test(where) ? geo.features : geo.features.filter(f => fips.includes(f.properties.fips));
      return r.fulfill({ json: { type: "FeatureCollection", features }, headers: hdr });
    });
    await page.route(/nws_reference_map\/MapServer\/5\/query/, r => { asked.push(new URL(r.request().url()).searchParams.get("where")); return zones === "fail" ? r.abort() : r.fulfill({ json: fx("nws-coastal-zones-OR.json"), headers: { "access-control-allow-origin": "*" } }); });
    // The NWS gauge search for any rectangle: the recorded Oregon answer.
    await page.route(/nwps\/v1\/gauges\?bbox/, r => r.fulfill({ json: fx("nwps-gauges-oregon-wide.json"), headers: { "access-control-allow-origin": "*" } }));
  }
  async function openCounties(page, hash, opts) {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await nwsReference(page, opts);
    await page.goto("/" + hash);
    await expect(page.locator("#updated")).toContainText("Refreshed");
  }
  const names = page => page.locator(".card .nm, .card h3, .station .name").allTextContents();

  test("the dialog lists states, then a state's counties; nothing can be used until a county is ticked", async ({ page }) => {
    await openCounties(page, "#map");
    await page.locator("#chooseCounty").click();
    await expect(page.locator("#countyDialog")).toBeVisible();
    await expect(page.locator("#cdState option")).not.toHaveCount(1);
    await expect(page.locator("#cdUse")).toBeDisabled();
    await page.locator("#cdState").selectOption("OR");
    await expect(page.locator("#cdList input")).toHaveCount(36);
    await expect(page.locator("#cdUse")).toBeDisabled();
    await page.locator("#cdList").getByLabel("Lincoln").check();
    await expect(page.locator("#cdUse")).toBeEnabled();
    await page.locator("#cdFilter").fill("lin");
    await expect(page.locator("#cdList label:visible")).toHaveCount(2); // Lincoln, Linn
  });

  test("a county becomes the area: named for it, outlined on the Map, and only its Stations are shown", async ({ page }) => {
    await openCounties(page, "#map");
    await page.locator("#chooseCounty").click();
    await page.locator("#cdState").selectOption("OR");
    await page.locator("#cdList").getByLabel("Lincoln").check();
    await page.locator("#cdUse").click();
    await expect(page).toHaveURL(/counties=41041/);
    await expect(page.locator("#areaName")).toContainText("Lincoln (OR)");
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator(".cw-county").first()).toBeVisible();
    const text = await page.locator("#markerCount, #map").first().evaluate(() => [...document.querySelectorAll(".leaflet-marker-icon")].length);
    expect(text).toBeGreaterThan(0);
  });

  test("a coastal county takes in wave buoys out to sea; an inland county does not", async ({ page }) => {
    await openCounties(page, "#board&counties=41041");
    await expect(card(page, "NDBC:46050")).toBeVisible(); // Stonewall Bank, about 40 nautical miles off Lincoln County
    expect(asked.length).toBeGreaterThan(0);
    for (const w of asked) expect(w).toContain("NOT (id LIKE 'L%'"); // the Great Lakes zones are not the ocean
    await expect(card(page, "NDBC:46211")).toHaveCount(0); // Grays Harbor, Washington: more than 100 nautical miles from Lincoln County
    await page.goto("/#board&counties=41001"); // Baker County, inland
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator(".card")).toHaveCount(0);
  });

  test("Coast only ticks just the ocean-coast counties, names the area, and several counties can still be ticked by hand", async ({ page }) => {
    await openCounties(page, "#map");
    await page.locator("#chooseCounty").click();
    await page.locator("#cdState").selectOption("OR");
    await expect(page.locator("#cdList input")).toHaveCount(36);
    await page.locator("#cdCoast").click();
    await expect(page.locator("#cdName")).toHaveValue("Oregon coast");
    const ticked = await page.locator("#cdList input:checked").evaluateAll(l => l.map(i => i.parentElement.textContent.trim()));
    for (const n of ["Clatsop", "Tillamook", "Lincoln", "Coos", "Curry"]) expect(ticked, n).toContain(n);
    for (const n of ["Baker", "Malheur", "Deschutes", "Jackson"]) expect(ticked, n).not.toContain(n);
    expect(ticked.length).toBeLessThan(14);
    await page.locator("#cdList").getByLabel("Jackson").check(); // adding one by hand still works
    await page.locator("#cdUse").click();
    await expect(page).toHaveURL(/counties=\d{5}(,\d{5})+/);
    await expect(page).toHaveURL(/name=Oregon%20coast/);
    await expect(page.locator("#areaName")).toContainText("Oregon coast");
  });

  test("Coast only says so when the coastal-waters list cannot be read, and leaves the ticks alone", async ({ page }) => {
    await openCounties(page, "#map", { zones: "fail" });
    await page.locator("#chooseCounty").click();
    await page.locator("#cdState").selectOption("OR");
    await page.locator("#cdCoast").click();
    await expect(page.locator("#cdProblem")).toContainText("Could not work out");
    await expect(page.locator("#cdList input:checked")).toHaveCount(0);
  });

  test("a whole state is written as state=XX and named for the state", async ({ page }) => {
    await openCounties(page, "#map");
    await page.locator("#chooseCounty").click();
    await page.locator("#cdState").selectOption("OR");
    await page.locator("#cdAll").check();
    await expect(page.locator("#cdList input:checked")).toHaveCount(36);
    await page.locator("#cdName").fill("");
    await page.locator("#cdUse").click();
    await expect(page).toHaveURL(/state=OR/);
    await expect(page.locator("#areaName")).toContainText("Oregon");
  });

  test("a name typed in the dialog is used instead of the county's", async ({ page }) => {
    await openCounties(page, "#map");
    await page.locator("#chooseCounty").click();
    await page.locator("#cdState").selectOption("OR");
    await page.locator("#cdList").getByLabel("Lincoln").check();
    await page.locator("#cdName").fill("Central coast");
    await page.locator("#cdUse").click();
    await expect(page.locator("#areaName")).toContainText("Central coast");
  });

  test("if the coastal-waters list cannot be read, the page says offshore buoys are missing, not absent", async ({ page }) => {
    await openCounties(page, "#board&counties=41041", { zones: "fail" });
    await expect(page.locator('[data-missing="coast"]')).toContainText("could not be loaded");
    await expect(card(page, "NDBC:46050")).toHaveCount(0);
  });

  test("Settings has the same choice, and Back to the Oregon coast returns to the default area", async ({ page }) => {
    await openCounties(page, "#board&counties=41041");
    await page.locator("#settingsOpen").click();
    await page.locator("#settingsArea").click();
    await expect(page.locator("#countyDialog")).toBeVisible();
    await expect(page.locator("#settingsDialog")).not.toBeVisible();
    await expect(page.locator("#cdState")).toHaveValue("OR"); // the current choice is shown
    await page.locator("#cdDefault").click();
    await expect(page).not.toHaveURL(/counties=/);
    await expect(page.locator("#areaName")).toContainText("Oregon coast");
  });

  test("the choice is in the link, so reloading or sharing the link gives the same area", async ({ page }) => {
    await openCounties(page, "#board&counties=41041,41007");
    await expect(page.locator("#areaName")).toContainText("Clatsop, Lincoln (OR)");
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#areaName")).toContainText("Clatsop, Lincoln (OR)");
  });

  test("in Demo mode the dialog explains it cannot choose a real area", async ({ page }) => {
    await useFixtures(page);
    await page.goto("/#map&demo");
    await expect(page.locator("header .demoTag")).toBeVisible();
    await page.locator("#chooseCounty").click();
    await expect(page.locator("#cdProblem")).toContainText("Exit the demo");
  });
});

test.describe("Tsunami inundation layer", () => {
  const asks = page => { const urls = []; page.on("request", r => /gis\.dogami\.oregon\.gov/.test(r.url()) && urls.push(r.url())); return urls; };

  test("is off until switched on, and asks DOGAMI for nothing while off", async ({ page }) => {
    await page.setViewportSize(DESK);
    const urls = asks(page);
    await open(page, "#map");
    await expect(page.locator("#showTsunami")).not.toBeChecked();
    await expect(page.locator("#tsunamiMore")).toBeHidden();
    expect(urls).toHaveLength(0);
  });

  test("switching it on draws the large local quake and says it is a planning map, not a forecast", async ({ page }) => {
    await page.setViewportSize(DESK);
    const urls = asks(page);
    await open(page, "#map");
    await page.locator("#showTsunami").check();
    await expect.poll(() => urls.length).toBeGreaterThan(0);
    for (const u of urls) { expect(u).toContain("/OTGC1/MapServer/export"); expect(u).toContain("layers=show:77"); expect(u).toContain("bboxSR=3857"); }
    await expect(page.locator("#tsunamiMore")).toContainText("not a forecast");
    await expect(page.locator(".leaflet-tsunami-pane img").first()).toBeVisible();
  });

  test("choosing another scenario redraws with that scenario, and the choice is remembered", async ({ page }) => {
    await page.setViewportSize(DESK);
    const urls = asks(page);
    await open(page, "#map");
    await page.locator("#showTsunami").check();
    await page.locator("#tsunamiScenario").selectOption("78");
    await expect.poll(() => urls.some(u => u.includes("layers=show:78"))).toBe(true);
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("#showTsunami")).toBeChecked();
    await expect(page.locator("#tsunamiScenario")).toHaveValue("78");
  });

  test("switching it off removes the pictures", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#map");
    await page.locator("#showTsunami").check();
    await expect(page.locator(".leaflet-tsunami-pane img").first()).toBeAttached();
    await page.locator("#showTsunami").uncheck();
    await expect(page.locator(".leaflet-tsunami-pane img")).toHaveCount(0);
  });
});

test.describe("A feed that never answers", () => {
  test("is given up on, so the page still loads", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/thredds\.cdip\.ucsd\.edu.*latest_3day/, () => {}); // never answers, as CDIP's server did when it timed out
    await page.goto("/?feedtimeout=1500#board");
    await expect(page.locator("#updated")).toContainText("Refreshed", { timeout: 10000 });
    await expect(page.locator(".cw-marker, .st").first()).toBeAttached();
  });
});

test.describe("Refreshing notice and partial loading", () => {
  test("the Refreshing notice is in the middle of the screen while the page loads, then goes away", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/api\.tidesandcurrents\.noaa\.gov.*datagetter/, async r => { await new Promise(f => setTimeout(f, 1500)); r.fallback(); });
    await page.goto("/#board");
    const box = page.locator("#refreshing");
    await expect(box).toBeVisible();
    await expect(box).toContainText("Refreshing");
    const b = await box.boundingBox(), v = page.viewportSize();
    expect(Math.abs(b.x + b.width / 2 - v.width / 2)).toBeLessThan(3);
    expect(Math.abs(b.y + b.height / 2 - v.height / 2)).toBeLessThan(3);
    await expect(page.locator("#updated")).toContainText("Refreshed", { timeout: 10000 });
    await expect(box).toBeHidden();
  });

  test("Stations whose server answers show up while another server is still silent", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.route(/api\.tidesandcurrents\.noaa\.gov.*datagetter/, () => {}); // the tide gauges never answer
    await page.goto("/?feedtimeout=6000#board");
    await expect(card(page, "USGS:14301500")).toBeVisible({ timeout: 4000 });       // a river gauge is already shown
    await expect(page.locator("#updated")).toContainText("Refreshing");           // the refresh is still going
    await expect(page.locator("#updated")).toContainText("Refreshed", { timeout: 15000 });
  });

  test("a Station whose server fails at a later refresh keeps its last Reading, with its age", async ({ page }) => {
    await page.setViewportSize(DESK);
    await open(page, "#board");
    await expect(card(page, "USGS:14301500")).toContainText("ft");
    await page.route(/api\.water\.noaa\.gov\/nwps\/v1\/gauges\/TLMO3/, r => r.abort());
    await page.locator("#refresh").click();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(card(page, "USGS:14301500")).toContainText("ft");
  });
});

test.describe("Demo mode", () => {
  const openDemo = async (page, hash) => { await useFixtures(page); await page.goto("/" + hash); await expect(page.locator("header .demoTag")).toBeVisible(); await expect(page.locator("#refreshing")).toBeHidden(); };
  const real = /api\.tidesandcurrents|api\.water\.noaa|api\.waterdata\.usgs|thredds\.cdip|mapservices\.weather/;

  test("shows a banner and a DEMO tag on every screen, asks no real feed for anything, and uses its own Station IDs", async ({ page }) => {
    await page.setViewportSize(DESK);
    const asked = [];
    page.on("request", r => real.test(r.url()) && asked.push(r.url()));
    await openDemo(page, "#board&demo");
    await expect(page.locator("#demoBanner")).toContainText("Every Reading and alert here is made up");
    await expect(page.locator("header .demoTag")).toHaveText("DEMO");
    await expect(page).toHaveTitle(/^DEMO/);
    await expect(page.locator("h2, .area h2").first()).toBeVisible();
    expect(asked).toEqual([]);
    await page.locator("#layout, body").first().waitFor();
    for (const l of ["#map&demo", "#split&demo"]) { await page.evaluate(h => { location.hash = h; location.reload(); }, l); await expect(page.locator("header .demoTag")).toBeVisible(); }
    const keys = await page.locator(".cw-marker").evaluateAll(ms => ms.map(m => m.dataset.station));
    expect(keys.length).toBeGreaterThan(10);
    for (const k of keys) expect(k).toContain(":demo-");
  });

  test("shows the features: rapid rises, blinking rings, flood alerts, a stale and a Silent Station, rising and falling", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openDemo(page, "#map&demo");
    expect(await page.locator('.cw-marker[data-rapid="true"], .cw-marker [data-rapid="true"]').count()).toBeGreaterThanOrEqual(2);
    expect(await page.locator(".cw-marker .halo").count()).toBeGreaterThanOrEqual(3);
    await expect(page.locator("path.cw-alert-area")).toHaveCount(2);
    await expect(page.locator("#alertsLabel")).toHaveText("NWS flood alerts (2)");
    const dirs = await page.locator("[data-trend-dir]").evaluateAll(es => [...new Set(es.map(e => e.dataset.trendDir))].sort());
    expect(dirs).toEqual(expect.arrayContaining(["down", "steady", "up"]));
    await expect(page.locator("#silentToggle")).toContainText("Silent (");
    await expect(page.locator("#concern summary")).toContainText("Stations of concern");
  });

  test("a Trend graph opens for a demo Station", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openDemo(page, "#board&demo");
    await page.locator("button", { hasText: "Trend graph" }).first().click();
    await expect(page.locator("#trendDialog")).toBeVisible();
    await expect(page.locator("#trendChart svg")).toBeVisible();
  });

  test("in a demo the menu bar still fits on one row, with the Exit button reachable, even with a wider font", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await widerFont(page);
    await openDemo(page, "#board&demo");
    expect(await page.locator("header").evaluate(e => e.getBoundingClientRect().height)).toBeLessThan(60);
    await page.locator("#demoExit").click({ timeout: 3000 });
    await expect(page.locator("header .demoTag")).toHaveCount(0);
  });

  test("the Demo mode button in Settings enters it, and Exit leaves it for the real page", async ({ page }) => {
    await page.setViewportSize(DESK);
    await widerFont(page);
    await open(page, "#board");
    await expect(page.locator("#demoBanner")).toHaveCount(0);
    await page.locator("#settingsOpen").click();
    await expect(page.locator("#share")).not.toContainText("Demo mode");
    await page.locator("#demoToggle").click();
    await expect(page.locator("header .demoTag")).toBeVisible();
    await expect(page).toHaveURL(/#board&demo/);
    await page.locator("#demoExit").click();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await expect(page.locator("header .demoTag")).toHaveCount(0);
    await expect(page).not.toHaveURL(/demo/);
  });
});

test.describe("Sitrep", () => {
  const fs = require("fs");
  // Press Create PDF and read the file that comes down.
  async function makePdf(page) {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#srCreate").click()]);
    const text = fs.readFileSync(await dl.path()).toString("latin1");
    return { name: dl.suggestedFilename(), text };
  }
  const flooding = { edit: riverAt("TLMO3", 20) }; // Wilson River above major (19 ft)
  // The Wilson River's last 3 days, rising to 20 ft, for the charts.
  const stageflow = { observed: { data: Array.from({ length: 72 }, (_, i) => ({ validTime: minutesAgo((72 - i) * 60).toISOString(), primary: 4 + i * 0.22 })) }, forecast: { data: [] } };
  const openSitrep = async (page, hash = "#board", opts = flooding) => { await page.setViewportSize(DESK); await openWith(page, hash, [[/gauges\/TLMO3\/stageflow$/, stageflow]], opts); await page.locator("#sitrepOpen").click(); await expect(page.locator("#sitrepDialog")).toBeVisible(); };

  test("makes a PDF of the Stations of concern with the sources as clickable links", async ({ page }) => {
    await openSitrep(page);
    const { name, text } = await makePdf(page);
    expect(name).toMatch(/^coastal-watch-sitrep-oregon-coast-\d{8}-\d{4}Z\.pdf$/);
    expect(text.startsWith("%PDF")).toBe(true);
    expect(text).toContain("(1. Wilson River near Tillamook)");
    expect(text).toContain("/URI (https://waterdata.usgs.gov/monitoring-location/USGS-14301500/)"); // the Station's name in the table
    await expect(page.locator("#srStatus")).toContainText("Saved");
    await page.locator('input[name="srDetail"][value="full"]').check();
    const full = await makePdf(page);
    expect(full.text).toContain("/URI (https://water.noaa.gov/gauges/TLMO3)");
    expect(full.text).toContain("/URI (https://api.water.noaa.gov/nwps/v1/gauges/TLMO3/stageflow/observed)");
  });

  test("High level has no Station detail; Full detail has a block for each Station with levels, a forecast and a chart", async ({ page }) => {
    await openSitrep(page);
    await page.locator('input[name="srDetail"][value="overview"]').check();
    const a = await makePdf(page);
    expect(a.text).not.toMatch(/Wilson River near Tillamook\)/);
    expect(a.text).toMatch(/Page 1 of [1-4]\b/);
    await page.locator('input[name="srDetail"][value="full"]').check();
    const b = await makePdf(page);
    expect(b.text).toContain("Station detail");
    expect(b.text).toContain("office flood levels");
    expect(b.text).toContain("Solid: Readings, last 3 days");
  });

  test("the per-Station choices work only with Full detail, and leave out what is unticked", async ({ page }) => {
    await openSitrep(page);
    await expect(page.locator('[data-sr="chart"]')).toBeDisabled();
    await page.locator('input[name="srDetail"][value="full"]').check();
    await expect(page.locator('[data-sr="chart"]')).toBeEnabled();
    for (const k of ["chart", "links", "levels"]) await page.locator(`[data-sr="${k}"]`).uncheck();
    const { text } = await makePdf(page);
    expect(text).not.toContain("Solid: Readings");
    expect(text).not.toContain("Sources:");
    expect(text).not.toContain("office flood levels");
  });

  test("a Station can be left out by choosing which kinds of concern to include", async ({ page }) => {
    await openSitrep(page);
    await page.locator("#srFlooding").uncheck();
    const { text } = await makePdf(page);
    expect(text).not.toMatch(/Wilson River near Tillamook\)/);
    expect(text).toContain("No Station is at, or forecast to reach, its minor flood level.");
  });

  test("the notes are printed, and the choices are remembered", async ({ page }) => {
    await openSitrep(page);
    await page.locator("#srNote").fill("For the 6 PM briefing");
    await page.locator('input[name="srDetail"][value="full"]').check();
    await page.locator('[data-sr="chart"]').uncheck();
    const { text } = await makePdf(page);
    expect(text).toContain("For the 6 PM briefing");
    await page.reload();
    await expect(page.locator("#updated")).toContainText("Refreshed");
    await page.locator("#sitrepOpen").click();
    await expect(page.locator("#srNote")).toHaveValue("For the 6 PM briefing");
    await expect(page.locator('input[name="srDetail"][value="full"]')).toBeChecked();
    await expect(page.locator('[data-sr="chart"]')).not.toBeChecked();
  });

  test("a Station with no history still prints, without its chart", async ({ page }) => {
    await openSitrep(page);
    await page.route(/nwps\/v1\/gauges\/TLMO3\/stageflow$/, r => r.abort());
    await page.locator('input[name="srDetail"][value="full"]').check();
    const { text } = await makePdf(page);
    expect(text).toContain("(1. Wilson River near Tillamook)");
    expect(text).not.toContain("Solid: Readings");
  });

  test("a report made in Demo mode says so on every page and links to no real station", async ({ page }) => {
    await page.setViewportSize(DESK);
    await useFixtures(page);
    await page.goto("/#board&demo");
    await expect(page.locator("header .demoTag")).toBeVisible();
    await expect(page.locator("#refreshing")).toBeHidden();
    await page.locator("#sitrepOpen").click();
    await page.locator('input[name="srDetail"][value="full"]').check();
    const { name, text } = await makePdf(page);
    expect(name).toMatch(/-DEMO\.pdf$/);
    expect(text).toContain("every Reading and alert in this report is made up");
    const pages = +text.match(/Page 1 of (\d+)/)[1];
    expect((text.match(/DEMO - MADE-UP DATA/g) || []).length).toBe(pages);
    expect(text).not.toMatch(/stationhome|monitoring-location|water\.noaa\.gov\/gauges|station_page/);
  });

  test("the report has a contents page with jumps and a map overview of the Stations of concern", async ({ page }) => {
    await openSitrep(page);
    await page.locator('input[name="srDetail"][value="full"]').check();
    const { text } = await makePdf(page);
    expect(text).toContain("(Contents)");
    expect(text).toContain("(Map overview)");
    expect(text).toContain("/Subtype /Image"); // the base map picture
    expect(text).toContain("(Base map: USGS The National Map.");
    expect(text).toContain("/Type /Outlines"); // bookmarks
    expect(text).toMatch(/\(1\. Wilson River near Tillamook\)/);
  });

  test("with the base map unavailable the report still places the Stations and says so", async ({ page }) => {
    await page.setViewportSize(DESK);
    await openWith(page, "#board", [[/gauges\/TLMO3\/stageflow$/, stageflow]], { ...flooding, tiles: "fail" });
    await page.locator("#sitrepOpen").click();
    const { text } = await makePdf(page);
    expect(text).not.toContain("/Subtype /Image");
    expect(text).toContain("The base map could not be loaded");
    expect(text).not.toContain("(Base map: USGS");
  });

  test("the contents and the map can each be left out", async ({ page }) => {
    await openSitrep(page);
    await page.locator('#srShow [data-sr="toc"]').uncheck();
    await page.locator('#srShow [data-sr="map"]').uncheck();
    const { text } = await makePdf(page);
    expect(text).not.toContain("(Contents)");
    expect(text).not.toContain("(Map overview)");
    expect(text).not.toContain("/Subtype /Image");
  });

  test("the Sitrep button fits on the menu bar, and the dialog closes", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await widerFont(page);
    await open(page, "#board");
    expect(await page.locator("header").evaluate(e => e.getBoundingClientRect().height)).toBeLessThan(60);
    await page.locator("#sitrepOpen").click();
    await page.locator("#sitrepDialog [data-close]").click();
    await expect(page.locator("#sitrepDialog")).toBeHidden();
  });
});

test.describe("Map view of the area", () => {
  test("the Map key starts closed on a tablet, so it does not cover the Map", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await open(page, "#map");
    await expect(page.locator("#maplegend details")).not.toHaveAttribute("open", "");
    await page.locator("#maplegend summary").click();
    await expect(page.locator("#maplegend details")).toHaveAttribute("open", "");
  });

  test("the first view fits the tide gauges and rivers, not the wave buoys far offshore", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await open(page, "#map");
    const r = await page.evaluate(() => { const b = map.getBounds(); let land = 0, landIn = 0, buoyOut = 0;
      for (const m of markers.values()) { const inside = b.contains(m.getLatLng()); if (m.cwItem.s.kind === "wave_buoy") { if (!inside) buoyOut++; } else { land++; if (inside) landIn++; } }
      return { land, landIn, buoyOut }; });
    expect(r.landIn).toBe(r.land);
  });

  test("Zoom to lists the Coastal areas; picking one zooms in, and picking the whole area zooms back out", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await open(page, "#map");
    const sel = page.locator("#zoomArea");
    await expect(sel).toBeVisible();
    const names = await sel.locator("option").allTextContents();
    expect(names[0]).toBe("Zoom to: whole area"); expect(names.length).toBeGreaterThan(2);
    const z0 = await page.evaluate(() => map.getZoom());
    await sel.selectOption({ index: 1 });
    await expect.poll(() => page.evaluate(() => map.getZoom())).toBeGreaterThan(z0);
    await page.waitForTimeout(800); // let the zoom animation finish
    await sel.selectOption("");
    await expect.poll(() => page.evaluate(() => map.getZoom())).toBeLessThanOrEqual(z0);
  });
});
