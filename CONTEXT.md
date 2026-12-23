# Coastal Watch

A shared, real-time picture of coastal flooding conditions for any US coast, built first for the Oregon coast's ESF-2, OEC3 watch floor and OR-Alert decision makers.

## Hazards

**Compound flooding**:
Flooding driven by several factors arriving together: high river flow, high tide, storm surge and large waves. This is the hazard Coastal Watch exists to show.
_Avoid_: Coastal flooding (too broad), inundation (used loosely for any high water)

**Surge**:
How far a tide gauge's observed water level is above or below the predicted tide at that moment.
_Avoid_: Storm tide (that is the total water level, not the difference), anomaly, residual

## Places

**Area of responsibility**:
The whole stretch of coast one viewer has chosen to watch, such as one state's coast or one NWS office's coast. Every Station inside it is shown; the Coastal areas divide it up.
_Avoid_: Area of concern, region, coverage, extent

**Coastal area**:
A stretch of coast within an Area of responsibility that groups the Stations relevant to one community's flood risk. Unless an Area definition names them, each tide gauge anchors one Coastal area, named after it, and every other Station joins the area of its closest tide gauge; a river gauge more than 40 miles from any tide gauge anchors its own Coastal area instead. Coastal areas are ordered along the coast: north to south, or west to east on a coast that runs east to west. A Station may serve neighbouring Coastal areas.
_Avoid_: Basin, zone, region, sector

**Area definition**:
A saved, hand-made grouping of an Area of responsibility's Stations into named Coastal areas, used instead of the automatic grouping (for example the Oregon coast's eight areas).
_Avoid_: Preset, profile, configuration

**Nearby Station**:
A Station shown in a Coastal area it does not sit in, because that area has none of its own of that kind (for example a buoy off Newport shown for Florence). Automatically, the closest buoy within 100 miles.
_Avoid_: Shared station, borrowed station

**Area status**:
The overall condition of a Coastal area: the worst Threshold level reached by its own Fresh or Stale Readings (Nearby Stations do not count), marked stale when only Stale Readings reached it. An area with no Fresh Reading that has a Threshold, and nothing above Threshold, has the status "no current data", never "normal".
_Avoid_: Area color, area alert, area level

## Measurement

**Station**:
One fixed measuring site, identified by the operator that does the measuring, such as the Garibaldi tide gauge or NDBC buoy 46050. An agency that only publishes Thresholds or Forecasts for a site (for example NWS for a USGS river gage) does not make it a second Station.
_Avoid_: Sensor, gauge, gage, buoy, site (as the general term; "buoy" and "tide gauge" are kinds of Station)

**Reading**:
One measured value from a Station at one point in time, such as "water level 9.2 ft at 14:06".
_Avoid_: Observation, measurement, data point

**Forecast**:
A predicted value for a Station at a future time, such as the next high tide or an NWS river crest. Always kept distinct from a Reading.
_Avoid_: Prediction, outlook, projection

**Threshold**:
A level that, when a Reading passes it, marks a condition worth attention (for example an NWS flood stage). Coastal Watch uses the operators' published levels and does not invent its own; a Station with no published level and no Local level has no Threshold.
_Avoid_: Limit, alarm level, trigger

**Threshold source**:
The agency whose published level a Threshold is. **NWS** levels are set by the local NWS forecast office and drive its advisories and warnings; **NOAA** levels are derived by NOAA's National Ocean Service from one national formula. A tide gauge can have both; a Reading is shown against every source it has. **LOCAL** marks Local levels.
_Avoid_: Flood level type, threshold provider

**Sources differ**:
A Reading that two Threshold sources put at different Threshold levels. The higher level is shown, named with its source, so the analyst can confirm with the forecast office which one it is working from.
_Avoid_: Conflict, mismatch, disagreement

**Local level**:
A Threshold set by a viewer for one Station, kept in that viewer's browser. It replaces any published levels for that Station's Threshold level; the published levels stay listed as not used. Always marked LOCAL, and changing published levels needs a confirmation.
_Avoid_: Custom threshold, override, user threshold

**Threshold level**:
One of the four NWS steps a Threshold can mark, in rising order: action, minor, moderate, major.
_Avoid_: Severity, alert level, warning level

## Data age

**Fresh**:
A Reading no older than twice its network's usual reporting interval.

**Stale**:
A Reading older than twice its network's usual reporting interval but no more than 24 hours old.
_Avoid_: Late, delayed

**Offline**:
A Station whose latest Reading is more than 24 hours old.
_Avoid_: Down, dead, out of service

**Silent Station**:
A Station with no Reading from the last 24 hours: it is Offline, or no Reading could be got from it at all. Silent Stations are hidden from the Board and the Map unless the viewer chooses to show them; a Stale Station is not silent.
_Avoid_: No data (too close to the Area status "no current data"), dead, missing

**Trend**:
Whether a Station's Readings are rising, falling or steady: the latest Reading against the one closest to a look-back period earlier. Tide and river gauges look back 1 hour and are steady within 0.1 ft; wave buoys look back 3 hours and are steady within 1 ft. No Trend when there is no Reading between half and one and a half look-back periods earlier, and none for a Silent Station. A tide gauge's Trend mostly follows the tide.
_Avoid_: Tendency, direction, rate

**Station of concern**:
A Fresh or Stale Station at or above its minor flood level now ("at flood level"), or below it but with a next high tide or NWS forecast crest that reaches it ("may flood"). At flood level blinks on the Map (still and dashed when Stale) and every Station of concern is listed, worst first, in the banner at the top. Uses the levels in use, LOCAL ones included; a Silent Station is never listed. After NOAA's Inundation Dashboard, which blinks the pins of stations that may be flooding.
_Avoid_: Area of concern (that is the Area of responsibility), alert, alarm

**Demo mode**:
A way of opening the page with made-up Readings and flood alerts, to show what it does (training, briefings). Entered with the button in Settings or `#demo` in the web address. Every screen is marked DEMO, the page reads no real feed, and Demo Stations carry their own IDs so nothing set in a demo touches a real Station. Not for use as a stand-in for real conditions.
_Avoid_: simulation, test mode, exercise (an exercise is a real drill with real feeds)

**Heavy-rain outlook**:
The NWS Weather Prediction Center's Excessive Rainfall Outlook for days 1 to 5: shaded areas where rain heavy enough to cause flash flooding is forecast, in four categories (Marginal, Slight, Moderate, High). Part of the Map's Atmospheric river layer. A forecast of rain, not of flooding at a Station; it does not change a Station's color or Area status.
_Avoid_: flood outlook (the NWS has a separate Flood Hazard Outlook), flood forecast

**AR outlook**:
CW3E's (Scripps) text forecast of atmospheric rivers heading for the U.S. West Coast, read from its public feed and shown in a dialog and in the Sitrep, with links to CW3E's maps (which are pictures only, so not drawn here).

**Sitrep**:
A PDF report on the Stations of concern as they are on screen when it is made, at a chosen level of detail, with every source a clickable link. Opens with a table of contents and a map overview (numbered markers, the same numbers as the Station list). A snapshot, not a live product; it carries the time it was made and the data's age, and says it is not an official warning product.
_Avoid_: briefing (the watch floor's own product), export (it is a report, not the data)

**Offshore reach**:
For a county chosen as an Area of responsibility that is on the ocean coast: wave buoys up to 100 nautical miles from the county are part of the area. Wave buoys only; tide and river gauges must be in the county (a tide gauge within 3 miles, for piers and bays). A county is "on the ocean coast" when it touches an NWS ocean coastal-waters zone; the Great Lakes are not the ocean.
_Avoid_: buffer, marine zone (the NWS zones are only how a coastal county is recognised)

**Tour**:
The short first-visit walk-through of the page, once on each device, and again from Settings.

**Tsunami inundation layer**:
DOGAMI's planning map of the ground a modeled tsunami would flood, one earthquake scenario at a time (Cascadia XL1 by default). A Map switch, off by default, read as a picture from DOGAMI's statewide tsunami map service. It is a what-if map, not a forecast or a Reading, and it does not change a Station's color or Area status.
_Avoid_: Flood map (no storm-surge or high-tide flood map exists for Oregon), evacuation zone (DOGAMI's separate product)

**NWS flood alert**:
An active NWS Warning, Watch or Advisory for coastal flood, flood, flash flood, storm surge or high surf, with the area it covers. Shaded on the Map in the NWS's own colors (Advisories dashed), listed in the banner with its office and expiry, and named on each Coastal area whose own Stations lie inside it. Read from the NWS watch/warning/advisory map service, the same source NOAA's Inundation Dashboard draws from. It is the agency's alert, kept apart from Coastal Watch's own marks: it does not change a Station's color or Area status. If the service cannot be read, the page says so.
_Avoid_: Warning (an NWS product level; use "alert" for any of the three), advisory (likewise)

**Rapid rise**:
A Fresh Station whose Trend is climbing unusually fast and which is at, or within 3 ft of, its lowest flood level in use: a river gauge up 0.5 ft or more in an hour (1.5 ft for a tidal stream, as USGS lists it), or a tide gauge whose Surge is up 0.4 ft or more in an hour. Shown with a larger, solid dark-red triangle on the Map and "rising fast" on the Board. These limits are Coastal Watch's own, set from a month of Oregon readings; no agency publishes a rate-of-rise threshold. A Station with no flood level is never marked, and wave buoys have no Rapid rise.
_Avoid_: Alarm, surge alert, flash flood (an NWS warning)

**Trend graph**:
A Station's Readings over the last 3 days, with the predicted tide or NWS forecast ahead and the Thresholds in use.
_Avoid_: Hydrograph (an NWS product), chart

## Views

**Layout**:
How the watch picture is arranged on a screen: Board, Map or Split. A screen shows one Layout at a time.
_Avoid_: Mode (Compact is a mode of the Board), view type, page

**Board**:
The Layout that lists Coastal areas along the coast, each with its Stations, Readings, Thresholds and Forecasts. Within a Coastal area, its own Stations are listed most urgent first: by Threshold level, then Fresh before Stale.
_Avoid_: Chart (means a nautical chart or a hydrograph), dashboard, list, table

**Map**:
The Layout that places every Station once at its real location, shaped by kind and colored by Threshold level. Coastal areas named in an Area definition are labeled along the coast; Coastal areas named automatically are not, because their name is already a Station's name. A Station's name shows when it is selected, not on the Map itself.
_Avoid_: Chart, GIS view

**Split**:
The Layout that shows the Map and the Board side by side on one screen, built for the watch-floor video wall; selecting a Station in one half points to it in the other.
_Avoid_: Wall mode, dual view

**Compact**:
A mode of the Board that shows one line per Coastal area, worst Area status first, with only its most urgent Reading.
_Avoid_: Mobile mode, summary view

## Sharing

**Station layer**:
A published file listing an Area of responsibility's Stations, with each Station's location, Coastal area and links to its operator's page and live data, for adding to another mapping platform. It holds no Readings.
_Avoid_: Data feed (the operators' sources are the feeds), export, dataset

**Settings file**:
A file a viewer saves from Settings holding their Local levels and view choices (Layout, text size, Compact, Silent Stations), to keep a copy or load them on another screen.
_Avoid_: Profile, preset, configuration

**Shaded area popup**:
What a click on the Map shows when it lands on shaded layers (NWS flood alerts, heavy-rain outlook, tsunami inundation, chosen counties): every layer that covers the point, only for layers switched on. A Station's popup carries the same list as "Also here", because the Station sits above the shaded areas and takes the click.
_Avoid_: tooltip, identify
