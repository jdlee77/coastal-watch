# Coastal Watch

A live, shared picture of coastal flooding conditions, built from public real-time sensors. It was built first for the Oregon coast's ESF-2 group, the OEC3 watch floor and OR-Alert decision makers, and it works for any US coast.

**Open it:** <https://jdlee77.github.io/coastal-watch/>

## Why

No single feed covers coastal flooding. The dangerous events are **compound**: high river flow, high tide, storm surge and big waves arriving together, as in Tillamook and Coquille. Each piece is measured by a different agency on a different website. Coastal Watch puts them side by side, grouped by stretch of coast, and colored by each agency's own published flood levels.

It is **not an official warning product**. For tsunami, follow the [National Tsunami Warning Center](https://www.tsunami.gov/).

## Using it

### Three Layouts
- **Board**: each Coastal area as a card, along the coast (north to south, or west to east on a coast that runs that way). Inside a card, the most urgent Station comes first. **Compact** shows one line per area, worst area first.
- **Map**: every Station at its real location. Shape shows the kind (circle = tide gauge, triangle = river, diamond = wave buoy); color shows the flood level. Click a marker for its Reading.
- **Split**: Map and Board side by side, built for the watch-floor video wall. Clicking an area on the Board points to its markers on the Map, and clicking a marker points to its area on the Board.

### Reading the colors
- **Flood levels** follow the NWS steps: action (yellow), minor (orange), moderate (red), major (purple). Green is below flood; an outlined grey tag means the Station has no published flood level.
- **NWS and NOAA levels** are shown side by side on tide gauges. NWS levels come from the local forecast office; NOAA levels come from one national formula. When the two disagree, the Station is marked **sources differ** and shows the higher one. The "Flood level sources" panel on the Board explains both and names the NWS offices for the area.
- **Data age** is on every Reading. **Stale** means late by more than twice the usual reporting interval (a dashed outline on the Map). **Offline** means over 24 hours old.
- **Trends**: a small mark beside each Map marker shows whether its Readings are rising (orange triangle up), falling (blue triangle down) or steady (grey bar), and the Board says by how much ("▲ rising 0.8 ft in 1 h"). Tide and river gauges look back 1 hour; wave buoys 3 hours. A tide gauge's Trend mostly follows the tide. NDBC buoys have no Trend. A Station climbing unusually fast near its flood level gets a larger, pulsing dark-red triangle and "rising fast" (a river up 0.5 ft in an hour, or a tide gauge's Surge up 0.4 ft); these limits are Coastal Watch's own, not an agency's.
- **Silent Stations** (no Reading in the last 24 hours) are hidden, so they don't clutter the view. The **Silent (N)** button in the header shows how many are hidden, and shows them when pressed. An area whose Stations are all silent keeps its card and says "no current data", because a blind spot is not the same as calm water.

### Stations of concern
A Station at or above its minor flood level **blinks** on the Map (a ring in its flood-level color), and a banner at the top lists every one, worst first, with buttons to show it on the Map or the Board. The same banner lists Stations that are below minor flood level now but whose next high tide or NWS forecast crest reaches it ("may flood"). A Stale Station keeps the ring still and dashed. Press the banner to open or close it. This follows NOAA's [Inundation Dashboard](https://tidesandcurrents.noaa.gov/inundationdb/), which blinks the pins of stations that may be flooding. With reduced motion set on the device, the ring does not blink.

### Loading, and when a server is down
Each feed is read on its own and every Station is shown as soon as its server answers, so a slow or dead server leaves only its own Stations missing and the rest of the page loads. A feed that has not answered in 25 seconds is given up on (a Station list in 8), and a Station whose read fails at a later refresh keeps its last Reading, whose age shows it is old. A **Refreshing** notice sits in the middle of the screen while the page loads or refreshes.

### Demo mode
**Demo mode** (the button in **Settings**, or `#demo` added to the web address) fills the Oregon coast with made-up Readings and flood alerts that show every feature: flood levels, rising, falling and steady Trends, rapid rises, blinking Stations of concern, a Stale and a Silent Station, a Station with no flood level, Trend graphs, Local levels and NWS flood alert shading. Every screen carries a purple DEMO tag, the Board a DEMO MODE banner, and the page asks no real feed for anything. Demo Stations have their own IDs, so a Local level set in a demo never lands on a real Station. **Exit** returns to the real page.

### Tsunami inundation
The **Tsunami inundation** switch on the Map (off until you turn it on) shades the area DOGAMI's planning maps show would be flooded by a chosen earthquake scenario: Cascadia XL1 (the default), XXL1, L1, M1 or SM1, or the Alaska distant quake. The maps come from Oregon DOGAMI's statewide tsunami map service. They show what *could* happen in a large event; they are not a forecast and do not change any Station's color. The choice is remembered on that device.

### Atmospheric river and heavy rain
The **Atmospheric river · heavy rain** switch on the Map (off until you turn it on) shades where the NWS Weather Prediction Center's **Excessive Rainfall Outlook** says rain heavy enough to cause flash flooding is forecast, for today and the next four days (pick the day): green Marginal, yellow Slight, red Moderate, pink High. **AR outlook and links** opens CW3E's (Scripps) newest AR Outlook, the plain-language forecast of atmospheric rivers heading for the West Coast, with links to CW3E's AR Landfall Tool, AR Scale forecasts and water vapor transport maps and to NOAA's Atmospheric River Portal. Those maps are published only as pictures, so Coastal Watch links to them rather than drawing them. None of this changes a Station's color or an Area's status. If the outlook cannot be loaded the page says so; it never reads as "no heavy rain".

### Sitrep (PDF report)
**Map view.** The first view fits the tide gauges and rivers, so wave buoys far offshore do not zoom it out; a **Zoom to** list on the Map jumps to one Coastal area or back to the whole area. The Map key starts closed on a tablet.

**Click a shaded area.** Click the Map where there is no Station and a popup lists every shaded area at that point: NWS flood alerts (type, issuing office, issued and until, what a Warning, Watch or Advisory means, a link to the office), the heavy-rain outlook for the day on the Map (category, chance, a note that it forecasts rain, not flooding at a Station), the tsunami inundation scenario (asked of DOGAMI's map service: inside or outside the modeled flooded area, or "could not be checked"), and the counties of a county area. Stations sit above the shaded areas, so clicking a Station opens the Station's popup, with an **Also here** section listing the shaded areas it sits in. Only layers that are switched on are described.

The **Sitrep** button makes a PDF of the Stations of concern as they are on screen now, to save, print or send. You choose which Stations (at or above minor flood level now; forecast to reach it), how much detail (**High level**: counts, Coastal area status, NWS alerts and the heavy-rain outlook; **Overview and a table**; **Full detail**: a block for each Station with its flood levels and where they come from, Trend, forecast, a 3-day chart and its sources), a note printed at the top, and whether to include the table of contents, the map overview, the area status, alerts and atmospheric river section. The report opens with a **table of contents** (each line jumps to its page; the same list is in the PDF reader's bookmarks, with every Station) and a **map overview**: a USGS topographic map with each Station of concern as a numbered marker colored by its flood level, the other Stations as small dots, and the chosen counties outlined. The numbers match the Station list; in full detail each number on the map jumps to that Station's block. If the base map cannot be loaded the report says so and still places the Stations. Every source in the report is a clickable link. The choices are remembered on that device. A report made in Demo mode is marked DEMO on every page and carries no real links. The PDF maker (jsPDF, MIT licence, in `vendor/jspdf/`) loads only when a report is made.

### NWS flood alerts
Active NWS flood alerts (coastal flood, flood, flash flood, storm surge and high surf Warnings, Watches and Advisories) are **shaded on the Map** in the NWS's own colors, with Advisories dashed. The banner under the header lists each one with its office, when it ends and which Coastal areas it covers, and the Board names the alert on each Coastal area inside it. The **NWS flood alerts** switch on the Map hides the shading (the list stays). Alerts come from the NWS watch/warning/advisory map service, as on NOAA's Inundation Dashboard. They are the NWS's alerts and do not change a Station's color or an area's status. If the service cannot be read, the page says so rather than showing none.

### Trend graphs
**Trend graph** on any Station (on the Board, or in a Map marker's popup) shows its last 3 days of Readings, with the predicted tide or the NWS river forecast ahead and the flood levels in use. Point at the line to read a value; **Readings as a table** lists one per hour.

### Choosing an area by state and county
On the Map, **State / county** (also in **Settings**) opens a list of states, then that state's counties (or the whole state). Tick as many counties as you like, or press **Coast only** to tick just the counties on the ocean coast (for example "Oregon coast" or "California coast"), which keeps the view to the coastal Stations instead of the whole state. The page then watches the tide gauges, river gauges and wave buoys in those counties, outlines the counties on the Map, and keeps the choice in the link, so it can be shared. A county on the **ocean coast** also takes in the **wave buoys up to 100 nautical miles out to sea**, measured from the county; that reach is for wave buoys only, and the Great Lakes are not the ocean, so a Great Lakes county has none. A county counts as coastal when it touches an NWS ocean coastal-waters forecast zone, so a county on a bay or a tidal river can count. County borders and zones come from the NWS reference map service. If the zone list cannot be loaded, the page says the offshore buoys are missing rather than showing none. The rules are in `county-area.js`.

### The first-visit tour
A short five-step tour opens the first time someone uses the page on a device: how to read a Station, Stations of concern and Trends, Board, Map and Split and the Map layers, choosing an area, and Sitrep, Settings and Demo mode. **Skip tour** or Escape closes it for good; **Settings → Show the quick tour** brings it back. It is never shown over a demo.

### Setting your own flood levels
**Levels** on any Station sets **Local levels** (action, minor, moderate, major, in feet on the Station's own scale). Use it for Stations with no published levels, such as wave buoys. You can also change a Station's published levels: Coastal Watch warns you and asks you to confirm, and keeps the published levels listed as "not used". Wherever Local levels are used they are marked **LOCAL**, and a banner names the Stations. **Reset to published levels** undoes them.

Local levels are kept in your browser only; other screens do not change. **Settings** in the header lists them, resets them all, and saves them (with your Layout, text size, Compact and Silent choices) to a file you can load on another screen, such as the video wall.

### Saving a view in a link
Everything about the view lives in the address, so a bookmark or a video-wall screen always reopens the same thing:

| Link | Opens |
|---|---|
| `…/coastal-watch/` | The Oregon coast, Layout chosen by screen width |
| `…/coastal-watch/#split&text=xl` | Oregon in Split, extra-large text (video wall) |
| `…/coastal-watch/#board&area=-82.9,27.5,-82.35,28.05&name=Tampa%20Bay` | Any other coast: a rectangle (west, south, east, north) and a name |

### Watching another coast
On the Map, press **Choose area**, drag a rectangle over the coast (mouse or finger), give it a name if you like, and press **Use this area**. The link updates, so you can bookmark it or share it.

Coastal Watch then finds every Station in that rectangle from each agency's own public list:
- Each NOAA tide gauge anchors a Coastal area named after it.
- Each river gauge joins the area of its closest tide gauge, or gets its own area if every tide gauge is more than 40 miles away.
- Each buoy joins its closest tide gauge's area. An area with no buoy of its own shows the closest one within 100 miles, marked "nearby".

Oregon is different: its eight Coastal areas ("Columbia River mouth" to "Port Orford / Gold Beach") are hand-named in an **Area definition** ([`data/areas/oregon.json`](data/areas/oregon.json) with [`data/sensors.csv`](data/sensors.csv)), so they match how OR-Alert talks about the coast. Another state can add its own the same way.

### Data for your own map
For GIS staff, [**Data for your own map**](https://jdlee77.github.io/coastal-watch/feeds.html) (linked in the Board's footer) gives:
- the Oregon **Station layer** as GeoJSON and CSV at fixed addresses, with steps for adding it to ArcGIS Online: every Station with its location, Coastal area, and links to its agency page and live data;
- links to NOAA's own ArcGIS services for river gauges, tide gauges and NDBC buoys.

For any other area, **Download these Stations** in the Board's footer saves the Stations on screen as GeoJSON or CSV.

## Where the data comes from

| What | Network | Agency | How Coastal Watch reads it |
|---|---|---|---|
| Water level, Surge, next high tide | Tide gauges (CO-OPS) | NOAA | Directly from the browser |
| River stage, flood levels, forecast crests | River gauges | NWS (National Water Prediction Service); most measured by USGS | Directly from the browser |
| Nearshore and offshore waves | Waverider buoys (CDIP) | Scripps | Directly from the browser |
| River Trends | River gauges measured by USGS | USGS | Directly from the browser |
| Flood alerts | NWS Warnings, Watches and Advisories | NWS | Directly from the browser |
| Offshore waves | Moored buoys (NDBC) | NOAA | Collected about every 10 minutes by a scheduled job, because NDBC does not let web pages read its files directly |

**Surge** is how far the measured water level is above or below the predicted tide at that moment.

## What it does not cover
- **Wave flood levels:** waves have no published flood levels, so buoys show heights without a color unless you set Local levels.
- **NDBC Trends and graphs:** only the latest NDBC Reading is collected.
- **Great Lakes, and tide gauges with no tidal datum:** they have no tide prediction or MLLW reading, so they are left out, with a note saying how many. River gauges and buoys there still show.
- **River gauges that only USGS tracks:** they have no published flood levels, so they are not shown.
- **Small Oregon estuaries** (Nehalem, Siletz, Coquille) have no live water-level gauge, only tide predictions.
- **Other hazards** (earthquake, tsunami sensors, currents) are out of scope; see [ADR 0001](docs/adr/0001-v1-scope-compound-flooding.md). The wider research list of Oregon sensors is in [`docs/sensor-inventory.md`](docs/sensor-inventory.md).

## How it is built

For whoever maintains it:

- **One page, no server.** [`index.html`](index.html) is the page; [`feeds.html`](feeds.html) is the data page and [`guide.html`](guide.html) the guide to Levels, Trends and Settings. [`coastal-areas.js`](coastal-areas.js) groups an area's Stations into Coastal areas (the 40-mile and 100-mile rules, coast order, or an Area definition's own grouping); [`trend.js`](trend.js) holds the Trend rules; [`local-levels.js`](local-levels.js) checks Local levels and reads and writes the settings file. The page loads all three. The only library is [Leaflet](https://leafletjs.com/) for the Map, stored in `vendor/`.
- **Publishing.** [`.github/workflows/publish.yml`](.github/workflows/publish.yml) publishes the site to GitHub Pages on every change to `main`, and on a schedule about every 10 minutes to refresh buoy data ([ADR 0002](docs/adr/0002-github-pages-with-scheduled-buoy-collection.md)). Each run:
  - collects NDBC wave data with [`scripts/fetch_waves.py`](scripts/fetch_waves.py), keeping each buoy's last wave Reading between its wave reports;
  - builds the Oregon Station layer with [`scripts/build_station_layer.py`](scripts/build_station_layer.py).

  GitHub sometimes delays or skips scheduled runs. When that happens, buoy Readings turn Stale and then Offline on the page instead of passing old data off as current.
- **Tests.** GitHub runs them on every change. Locally, `npm test` runs:
  - fast tests of the Coastal area grouping rules, the Trend rules and the settings file (`tests/*.unit.js`), with made-up data and no browser;
  - then opens the page in a headless browser and checks what a watch officer would see: the Layouts, the Map, the links between them, the flood-level rules, data age, finding Stations for other coasts, and the data page. Every outside request is answered from saved real responses in [`tests/fixtures/`](tests/fixtures/), with the clock frozen at the moment they were recorded, so results never depend on live conditions. To record new ones, see [`tests/record-fixtures.js`](tests/record-fixtures.js).
  - `python3 -m unittest discover -s tests -p "test_*.py"` checks the two Python scripts.

### Further reading
- [`CONTEXT.md`](CONTEXT.md): the words used on the page and in the code (Station, Reading, Threshold, Coastal area, Silent Station…), each with one meaning.
- [`docs/adr/`](docs/adr/): the decisions behind the design and why they were made.
- [`docs/research/nationwide-discovery.md`](docs/research/nationwide-discovery.md): how each agency's feed can be searched by area, and its gaps outside Oregon.
- [NANOOS Visualization System](https://nvs.nanoos.org): the regional ocean-observing portal for the Pacific Northwest, a broader view of many of the same sensors.
