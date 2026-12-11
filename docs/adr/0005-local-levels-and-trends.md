# Viewers can set Local levels; Trends come from each feed's own recent record

Until now Coastal Watch used only the operators' published flood levels, and a Station with none (every wave buoy, many river gauges) showed "no threshold". Watch officers asked to set their own levels for those Stations, and to change published ones when a local level is better known. A viewer can now set **Local levels** for any Station. They are kept in that browser, can be saved to and loaded from a settings file, and replace the published levels for that Station's Threshold level. We chose this because a level the watch floor already works from is more useful on screen than "no threshold", and the alternative of asking agencies to publish levels is outside our control.

Three safeguards keep Local levels from passing as official:
- every Reading judged by them says so (`LOCAL` on its chip, "levels changed here" or "levels set here" on the Station), and a banner lists the Stations using them;
- changing published levels shows a warning and needs a second confirmation; the published levels stay listed as "not used";
- they live in one browser, not in the shared site: nobody else's screen changes unless they load the settings file.

**Trends** (rising, falling, steady) and the **Trend graph** use each feed's own recent record: CO-OPS for tide gauges (the last 3 hours at each refresh, 3 days for the graph), USGS's continuous record for USGS-measured river gauges (one request per refresh for all of them), CDIP's 3-day file for CDIP buoys, and NWS's month-long gauge record only when a river's graph is opened, because at about 0.5 MB a gauge it is too large to read every 5 minutes.

## Considered options

- **Local levels in the link**, like the Area of responsibility: rejected, because a video-wall link copied around would spread someone's levels to screens that never chose them.
- **Local levels shared through the site** (a file in the repository): rejected for now; it would make them look official and needs someone to own them. The settings file covers moving levels between screens.
- **River Trends from NWS's own record at every refresh**: rejected for size (above).
- **NDBC Trends from a history kept by the scheduled job**: left for later. The schedule does not run reliably yet, so the history would be full of gaps; NDBC buoys show no Trend and no graph, and say why.

## Consequences

- CONTEXT.md's Threshold definition changes: Coastal Watch still invents no levels, but a viewer may set their own.
- A river gauge that USGS does not measure has no Trend, though its graph still opens from NWS's record.
- A tide gauge's Trend mostly follows the tide (rising for about six hours, then falling); Surge shows the departure from the tide.
- The page now reads one more host, `api.waterdata.usgs.gov`, without a key. Its anonymous rate limit is far above one request per 5 minutes per screen.
