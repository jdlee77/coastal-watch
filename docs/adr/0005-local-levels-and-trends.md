# Viewers can set Local levels; Trends come from each feed's own recent record

Until now Coastal Watch used only the operators' published flood levels, and a Station with none (every wave buoy, many river gauges) showed "no threshold". Watch officers asked to set their own levels for those Stations, and to change published ones when a local level is better known. A viewer can now set **Local levels** for any Station. They are kept in that browser, can be saved to and loaded from a settings file, and replace the published levels for that Station's Threshold level. We chose this because a level the watch floor already works from is more useful on screen than "no threshold", and the alternative of asking agencies to publish levels is outside our control.

Three safeguards keep Local levels from passing as official:
- every Reading judged by them says so (`LOCAL` on its chip, "levels changed here" or "levels set here" on the Station), and a banner lists the Stations using them;
- changing published levels shows a warning and needs a second confirmation; the published levels stay listed as "not used";
- they live in one browser, not in the shared site: nobody else's screen changes unless they load the settings file.

**Trends** (rising, falling, steady) and the **Trend graph** use each feed's own recent record: CO-OPS for tide gauges (the last 3 hours at each refresh, 3 days for the graph), USGS's continuous record for USGS-measured river gauges (one request per refresh for all of them), CDIP's 3-day file for CDIP buoys, and NWS's month-long gauge record only when a river's graph is opened, because at about 0.5 MB a gauge it is too large to read every 5 minutes.

**Rapid rise.** A Trend that is climbing unusually fast gets a different mark. No agency publishes a feet-per-hour threshold (the NWS defines a flash flood only as a rapid rise beginning within six hours of its cause), so the limits are ours, set from 30 days of Oregon gauges (Nov 11 to Dec 11 2026): rivers normally move about 0.1 ft an hour and the top 1% reach 0.25 to 0.45 (fastest 0.9); tide gauges' water level rises over 1.5 ft an hour on every tide, so a tide gauge is judged on its Surge, whose top 1% is 0.3 to 0.5 ft an hour. Rivers: 0.5 ft in an hour. Tidal streams, which USGS lists as site type ST-TS (the Coquille moves 1.3 ft an hour with the tide), need 1.5 ft. Tide gauges: Surge up 0.4 ft in an hour. The mark only applies at, or within 3 ft of, a Station's lowest flood level, so a fast rise far below any level adds no noise. The month was quiet (the Wilson River peaked at 8 ft against 12 ft minor flood), so the river limit is a first guess to revisit after a real storm.

**Stations of concern.** NOAA's Inundation Dashboard blinks the pins of stations that may be flooding and lists them in a banner. Coastal Watch does the same, with our levels: "at flood level" is the minor level or higher (the action level is a prompt to watch, not flooding), and "may flood" is a next high tide or river crest that reaches minor. Only "at flood level" blinks, so a blinking ring always means water at flood level now. The banner is collapsed by default, so it does not take the Split screen. NOAA's other layers (coastal flood advisories and warnings, the minor-flood inundation map, cloud cover) are not built.

**NWS flood alerts.** The dashboard's other layer worth having for a watch floor is the NWS's own coastal flood alerts, so the page now reads them from the NWS watch/warning/advisory ArcGIS service (`mapservices.weather.noaa.gov`, the nowCOAST source the dashboard uses; it allows browser requests and needs no key). `api.weather.gov` would also serve them but is not reachable from the build environment, so it could not be tested. Alerts are kept apart from our own marks: they shade the Map and appear in the banner, but they do not change a Station's color or an Area status, so the agency's judgement and ours are never blended. The test recording is made up (the NWS had no Oregon flood alert to record), with properties shaped like the service's real answer. The dashboard's cloud cover is still not built.

**Partial loading and Demo mode.** On 11 and 12 December CDIP's server answered with a 504 after 60 seconds, and because no feed had a time limit and the page painted only when every Station had answered, the whole page sat on "Refreshing…". Every feed now has a 25-second limit (a Station list 8), each Station is painted as it answers (a short delay batches the repaints), and a failed read at a later refresh keeps the Station's last Reading, whose age shows it is old. Demo mode (`demo.js`) fills the Oregon Area definition with made-up Readings, given their own Station IDs, so a Local level set in a demo cannot land on a real Station; its Trends and rapid rises are worked out by the same rules as real ones, so a demo cannot show something the page cannot do.

**Tsunami inundation instead of a minor-flood map.** The dashboard's minor-flood inundation map could not be built: NWS flood inundation maps cover 210 gauges, none in Oregon (Wilson River TLMO3 says it has one but its map service does not exist), no CO-OPS tide gauge has one, and DOGAMI publishes no storm-surge or high-tide flood map. What DOGAMI does publish is tsunami inundation for the whole coast (`gis.dogami.oregon.gov`, service `Public/OTGC1`, layers 73-78 by scenario), so that is a Map switch, off by default, drawn as picture tiles from the service's export call (it allows browser requests and needs no key). It is a what-if planning map and is kept apart from our marks. FEMA's flood zones (`hazards.fema.gov`) are a possible later layer; that host is not yet allowed in the build environment.

## Considered options

- **Local levels in the link**, like the Area of responsibility: rejected, because a video-wall link copied around would spread someone's levels to screens that never chose them.
- **Local levels shared through the site** (a file in the repository): rejected for now; it would make them look official and needs someone to own them. The settings file covers moving levels between screens.
- **River Trends from NWS's own record at every refresh**: rejected for size (above).
- **NDBC Trends from a history kept by the scheduled job**: left for later. The schedule does not run reliably yet, so the history would be full of gaps; NDBC buoys show no Trend and no graph, and say why.
- **A two-step watch mark** (0.25 ft an hour) before rising fast: left out to keep one mark that means something.

## Consequences

- CONTEXT.md's Threshold definition changes: Coastal Watch still invents no levels, but a viewer may set their own.
- A river gauge that USGS does not measure has no Trend, though its graph still opens from NWS's record.
- A tide gauge's Trend mostly follows the tide (rising for about six hours, then falling); Surge shows the departure from the tide.
- The page now reads one more host, `api.waterdata.usgs.gov` (river records and which streams are tidal), without a key. Its anonymous rate limit is far above one request per 5 minutes per screen.

## Addendum: heavy-rain outlook and Sitrep

- The Map's atmospheric river layer draws the NWS Excessive Rainfall Outlook (an NWS map service, as polygons) and reads CW3E's AR Outlook from its public WordPress feed. No allowed public service draws water vapor transport (IVT) as data, so those maps are linked, not drawn. The page now reads two more hosts without a key: `mapservices.weather.noaa.gov` (already read for alerts) and `cw3e.ucsd.edu`.
- The Sitrep builds its PDF in the browser with jsPDF (MIT), vendored in `vendor/jspdf/` and loaded only when a report is made, so the page itself stays a single light page. Rejected: a server that makes PDFs (needs hosting and would see the viewer's choices), and the browser's print-to-PDF (cannot make the per-Station detail, charts or link annotations reliably).
