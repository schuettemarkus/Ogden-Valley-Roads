<script lang="ts">
	import Wordmark from '#lib/components/Wordmark.svelte';
	import AppSettings from '#lib/components/AppSettings.svelte';
	import LocationSettings from '#lib/components/LocationSettings.svelte';
</script>

<svelte:head>
	<title>About UT Roads — sources, notifications & the app</title>
	<meta
		name="description"
		content="How UT Roads works, where every number comes from, notification settings and how to install it."
	/>
</svelte:head>

<article class="max-w-2xl space-y-5 text-[17px] leading-[26px]">
	<h1 class="pt-2"><Wordmark size={36} /></h1>
	<p>
		UT Roads shows the current status of Utah's canyon and ski-area roads on one screen, by region: Ogden
		Valley (OV Roads), Salt Lake (SLC Roads), Park City (PC Roads), Provo &amp; Sundance and Logan. The app
		picks the region nearest to you; tap your location at the top right to switch.
	</p>
	<p class="card rounded-3xl p-5 font-semibold">
		UT Roads is an independent app and is not affiliated with or endorsed by the Utah Department of
		Transportation. Data from UDOT Traffic and the National Weather Service. Always obey posted signs.
	</p>
	<LocationSettings />
	<AppSettings />
	<h2 id="sources" class="tight scroll-mt-20 pt-2 text-[24px] font-semibold">Where the data comes from</h2>
	<ul class="list-disc space-y-2 pl-5">
		<li>
			<a class="underline" href="https://udottraffic.utah.gov" rel="noopener" target="_blank">UDOT Traffic</a> —
			events, road conditions, cameras, overhead signs, weather stations, mountain passes, snow plows and forecast
			driving conditions.
		</li>
		<li>
			<a
				class="underline"
				href="https://ogdenvalley.udot.utah.gov/road-information/"
				rel="noopener"
				target="_blank"
			>
				UDOT Ogden Valley
			</a> — closure notices (e.g. the Monte Cristo winter closure) and resort parking status.
		</li>
		<li>
			<a class="underline" href="https://www.weather.gov" rel="noopener" target="_blank">
				National Weather Service
			</a> — forecasts, alerts and 7-day snowfall.
		</li>
		<li>
			<a
				class="underline"
				href="https://www.nrcs.usda.gov/wps/portal/wcc/home/"
				rel="noopener"
				target="_blank"
			>
				NRCS SNOTEL
			</a> — snow depth and new snow at the stations near each region's ski areas (the new-snow figure in the top
			bar).
		</li>
		<li>
			<a class="underline" href="https://utahavalanchecenter.org" rel="noopener" target="_blank">
				Utah Avalanche Center
			</a> (via avalanche.org) — avalanche danger by zone.
		</li>
		<li>
			<a class="underline" href="https://open-meteo.com" rel="noopener" target="_blank">Open-Meteo</a> — weather-model
			outlook for days 8–15 of the snow chart, clearly marked as low confidence (NWS covers days 1–7), and the BC
			ski-area forecasts, where the NWS doesn't reach.
		</li>
		<li>
			<a class="underline" href="https://www.skiutah.com/snowreport" rel="noopener" target="_blank">
				Ski Utah snow report
			</a> — open / opening status, hours, lifts, runs, base and 24 / 48 h snow as each resort reports them. Read
			every 30 minutes; a resort's own update time is shown with its numbers.
		</li>
		<li>
			<a class="underline" href="https://quickmap.dot.ca.gov" rel="noopener" target="_blank">Caltrans</a> — chain
			controls, lane closures and cameras around Lake Tahoe.
		</li>
		<li>
			<a class="underline" href="https://www.drivebc.ca" rel="noopener" target="_blank">DriveBC</a> — road events
			and webcams on the North Shore.
		</li>
		<li>
			<a class="underline" href="https://weather.gc.ca" rel="noopener" target="_blank">Environment Canada</a> —
			official weather warnings for the North Shore.
		</li>
		<li>
			<a class="underline" href="https://avalanche.ca" rel="noopener" target="_blank">Avalanche Canada</a> — avalanche
			danger for the North Shore; Lake Tahoe's comes from the Sierra Avalanche Center via avalanche.org.
		</li>
		<li>
			Resort websites — lifts and runs for Heavenly, Northstar, Kirkwood, Boreal, Cypress and Mt Seymour,
			where no snow-report association publishes them. Each card names the site it came from.
		</li>
	</ul>
	<h2 class="tight pt-2 text-[24px] font-semibold">Your location &amp; privacy</h2>
	<p>
		Your location is rounded to about 100 m and used only for drive times; your region is worked out on your
		device. Drive times are typical no-traffic estimates from OpenStreetMap routing — they don't account for
		traffic, closures, weather or chain laws. The full details are in the <a
			class="underline"
			href="/privacy"
		>
			privacy policy
		</a>.
	</p>
	<p>
		Our server checks these sources every 2 minutes. Every status shows the source and time it came from. When
		a source has nothing for a road, the app says <b>No UDOT report</b> — it never assumes a road is open.
	</p>
</article>
