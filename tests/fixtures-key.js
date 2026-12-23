// Maps each outside request the page makes to a saved-response file name.
const path = require("path");
const DIR = path.join(__dirname, "fixtures");

const dashed = d => d ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : NaN;

// One file name per outside request the page makes.
function fixtureKey(url) {
  const u = new URL(url);
  const q = u.searchParams;
  if (u.hostname === "api.tidesandcurrents.noaa.gov" && u.pathname.endsWith("/datagetter")) {
    const interval = q.get("interval") ? "-" + q.get("interval") : "";
    // The Trend graph asks for 3 days; the Board for the last hours or about a day.
    const days = q.get("range") ? +q.get("range") / 24
      : (Date.parse(dashed(q.get("end_date"))) - Date.parse(dashed(q.get("begin_date")))) / 864e5;
    const hist = days > 2 ? "-hist" : "";
    return `coops-${q.get("product")}${interval}${hist}-${q.get("station")}.json`;
  }
  let m;
  if (u.pathname.endsWith("/mdapi/prod/webapi/stations.json")) return `mdapi-stations-${q.get("type")}.json`;
  if ((m = u.pathname.match(/\/mdapi\/prod\/webapi\/stations\/(\w+)\/(floodlevels|datums)\.json$/))) return `mdapi-${m[1]}-${m[2]}.json`;
  // The NWS gauge search by rectangle: one file per rectangle.
  if (u.pathname.endsWith("/nwps/v1/gauges")) return `nwps-gauges-${["xmin", "ymin", "xmax", "ymax"].map(k => q.get("bbox." + k)).join("_")}.json`;
  if ((m = u.pathname.match(/\/nwps\/v1\/gauges\/(\w+)\/stageflow\/forecast$/))) return `nwps-${m[1]}-forecast.json`;
  if ((m = u.pathname.match(/\/nwps\/v1\/gauges\/(\w+)\/stageflow$/))) return `nwps-${m[1]}-stageflow.json`;
  // USGS's record of the last hours for the area's river gauges, in one request.
  if (u.hostname === "api.waterdata.usgs.gov") return u.pathname.includes("/monitoring-locations/") ? "usgs-monitoring-locations.json" : "usgs-continuous.json";
  if ((m = u.pathname.match(/\/nwps\/v1\/gauges\/(\w+)$/))) return `nwps-${m[1]}.json`;
  if (u.pathname.endsWith("/data/waves.json")) return "waves.json";
  // NWS watch/warning/advisory map service: flood alerts for the area.
  if (u.hostname === "mapservices.weather.noaa.gov" && u.pathname.endsWith("/WWA/watch_warn_adv/MapServer/1/query")) return "nws-alerts.json";
  // NWS Weather Prediction Center Excessive Rainfall Outlook: one file for each forecast day (service layers 0 to 4).
  if ((m = u.pathname.match(/\/wpc_precip_hazards\/MapServer\/(\d)\/query$/))) return `wpc-ero-day${+m[1] + 1}.json`;
  // CW3E's AR Outlook posts, from its public WordPress feed.
  if (u.hostname === "cw3e.ucsd.edu" && u.pathname.endsWith("/wp-json/wp/v2/posts")) return "cw3e-ar-outlook.json";
  // CDIP's data server answers in text and XML; these fixtures are kept as text.
  if (u.hostname === "thredds.cdip.ucsd.edu") {
    if (u.pathname.endsWith("/catalog/cdip/realtime/catalog.xml")) return "cdip-catalog.xml";
    if (u.pathname.endsWith("/latest_3day.nc.ascii")) return "cdip-latest_3day.txt";
    if ((m = u.pathname.match(/\/(\w+)_rt\.nc\.das$/))) return `cdip-${m[1]}.das.txt`;
  }
  return null;
}

module.exports = { fixtureKey, DIR };
