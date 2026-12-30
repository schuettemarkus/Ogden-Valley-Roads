# New regions: Lake Tahoe and BC North Shore

Researched 2026-12-29. Every source below was fetched live from this machine on that date.
Decisions (user, 2026-12-29): the Tahoe region covers **both the California and Nevada sides**; reading lift/run status from resort websites is OK **when no other credible source exists**;
the **BC region uses metric** (km, cm, °C), Utah and Tahoe stay imperial.

## Lake Tahoe (CA + NV)

| Data | Source | Access | Notes |
|---|---|---|---|
| Chain controls (R-0 … R-3, closed) | Caltrans CWWP2 `https://cwwp2.dot.ca.gov/data/d3/cc/ccStatusD03.json` (+ `d10/…D10.json` for SR-88 Kirkwood) | Open JSON, no key | Per location: route, direction, lat/lon, status code + text, timestamp. Status `MAX` / `TTA` are truck-only. Live 12-29: SR-89 Emerald Bay `RC` (closed), SR-88 Carson Spur `ROAD CLOSED`, I-80 Donner `R-2`. |
| Lane / full closures | Caltrans `…/lcs/lcsStatusD03.json` (+ D10) | Open JSON | begin/end lat/lon + route, `typeOfClosure` Full/Lane, start/end epochs, `code1097` = closure actually in place. |
| Cameras | Caltrans `…/cctv/cctvStatusD03.json` (+ D10) | Open JSON | 39 in-service cameras around Tahoe in D3; still image `currentImageURL`. |
| Nevada roads (SR-431 Mt Rose Hwy, SR-28 east shore, US-50 Spooner, SR-207 Kingsbury) | NDOT 511 API `https://www.nvroads.com/api/v2/get/...` | **Key required, and NDOT isn't issuing keys** ("APIs currently under review", user 2026-12-29) | nvroads.com robots.txt disallows the map's data endpoints (`/list/getdata/`, `/map/map*/`), so we don't read them, even though the user OK'd scraping. NDOT's public GIS server (gis.dot.nv.gov) has only static inventory; USDOT's WZDx registry has no Nevada feed. Nevada-only roads show "No NDOT feed, check nvroads.com" with a link. Recheck the API each month. |
| Weather, snow forecast, alerts | NWS `api.weather.gov` | Open | Same pipeline as Utah. |
| Snow depth | NRCS SNOTEL (CA / NV stations) | Open | Same pipeline as Utah. |
| Avalanche danger | Sierra Avalanche Center via `api.avalanche.org/v2/public/products/map-layer` | Open | Same feed as UAC. |

### Resort lift / run reports

No California or Nevada equivalent of Ski Utah's feed. Ski California (skicalifornia.com) did not respond from here. Liftie (liftie.info) sits behind a bot challenge, so it's off-limits; its open-source code was used only to find where each resort publishes its own status.

| Resort | Source | Status |
|---|---|---|
| Heavenly, Northstar, Kirkwood (Vail) | `FR.TerrainStatusFeed` JSON embedded in each resort's `/the-mountain/mountain-conditions/terrain-and-lift-status.aspx` | Verified: every lift and trail with `IsOpen`; robots.txt allows. |
| Boreal (Powdr; likely Woodward Tahoe too) | `https://api.rideboreal.com/api/v1/dor/drupal/lifts` | Verified: public JSON, lift `status`. |
| Sugar Bowl | `sugarbowl.com/conditions` HTML ("Lifts Open", "Runs Open") | Parse the page. |
| Sierra-at-Tahoe | `sierraattahoe.com/lifts-trails-grooming/` HTML ("Lifts Open", "Trails Open") | Parse the page. |
| Palisades Tahoe (Alterra) | Rendered by JavaScript; data endpoint not found yet | Open item. Don't lift a private token from their bundle. |
| Mt Rose, Diamond Peak | No counts in the HTML (JavaScript-rendered or not published) | Open item. |
| Homewood | Old snow-report URL is gone (404) | Find the current page. |

**Risk:** these are resort websites, not published APIs. Poll gently (every 30 min, identified User-Agent), respect robots.txt, never get around a bot block, and check each operator's terms of use (or ask the resort) before launch. Where nothing works, show "No resort report", never a guess.

## BC North Shore (Cypress, Seymour, Grouse)

| Data | Source | Access | Notes |
|---|---|---|---|
| Road events | DriveBC Open511 `https://api.open511.gov.bc.ca/events?format=json&bbox=…` | Open | Hwy 1 Upper Levels, Hwy 99, Cypress Bowl Rd. Grouse's access (Capilano Rd / Nancy Greene Way) and Mt Seymour Rd are municipal / park roads with no DriveBC report. |
| Cameras | DriveBC `https://www.drivebc.ca/api/webcams/` | Open | Image `https://images.drivebc.ca/bchighwaycam/pub/cameras/<id>.jpg`. |
| Avalanche danger | Avalanche Canada `https://api.avalanche.ca/forecasts/en/products/point?lat=49.4&long=-123.2` (South Coast) | Open | Different schema from avalanche.org. |
| Weather | Environment Canada MSC GeoMet `https://api.weather.gc.ca/collections/citypageweather-realtime/items` | Open | NWS doesn't cover Canada. |
| Snow depth | No SNOTEL. BC River Forecast Centre automated snow pillows (e.g. Dog Mountain) | To verify | |
| Lift / run reports | Cypress: lift and trail status embedded in `cypressmountain.com/downhill-conditions-and-cams`. Seymour: "Runs Open" on mtseymour.ca (find the current URL). Grouse: nothing in the HTML. | Partly verified | Same risk note as Tahoe. |

## Build plan

1. Model: regions grouped by area (Utah, Lake Tahoe, BC) with a timezone and units each; corridors tagged by agency (`udot`, `caltrans`, `ndot`, `drivebc`); "No UDOT report" becomes the agency's name.
2. Tahoe: Caltrans chain controls → road conditions, lane closures → events, Caltrans cameras; NWS, SNOTEL and Sierra Avalanche Center reuse the Utah pipeline. Resort reports: Vail feed + Boreal API first.
3. BC: DriveBC events and cameras, Avalanche Canada, Environment Canada, metric display.
4. Timezone: about 24 places assume America/Denver; make them follow the region.
