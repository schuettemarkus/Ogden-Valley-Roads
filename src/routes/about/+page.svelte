<script lang="ts">
	import Wordmark from '#lib/components/Wordmark.svelte';
</script>

<svelte:head><title>About — UT Roads</title></svelte:head>

<article class="max-w-2xl space-y-5 text-[17px] leading-[26px]">
	<h1 class="pt-2"><Wordmark size={36} /></h1>
	<p>
		UT Roads shows the current status of Utah's canyon and ski-area roads on one screen, by region: Ogden
		Valley (OV Roads), Salt Lake (SLC Roads), Park City (PC Roads), Provo &amp; Sundance and Logan. The app
		picks the region nearest to you; tap the region name at the top to switch.
	</p>
	<p class="card rounded-3xl p-5 font-semibold">
		UT Roads is an independent app and is not affiliated with or endorsed by the Utah Department of
		Transportation. Data from UDOT Traffic and the National Weather Service. Always obey posted signs.
	</p>
	<h2 class="tight pt-2 text-[24px] font-semibold">Where the data comes from</h2>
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
			</a> — snow depth, new snow, snow water vs. the NRCS median, and this day last year at the station nearest
			each ski area.
		</li>
		<li>
			<a class="underline" href="https://utahavalanchecenter.org" rel="noopener" target="_blank">
				Utah Avalanche Center
			</a> (via avalanche.org) — avalanche danger by zone.
		</li>
		<li>
			<a class="underline" href="https://open-meteo.com" rel="noopener" target="_blank">Open-Meteo</a> — weather-model
			outlook for days 8–15 of the snow chart, clearly marked as low confidence (NWS covers days 1–7).
		</li>
		<li>
			<a class="underline" href="https://www.skiutah.com/snowreport" rel="noopener" target="_blank">
				Ski Utah snow report
			</a> — open / opening status, hours, lifts, runs, base and 24 / 48 h snow as each resort reports them. Read
			every 30 minutes; a resort's own update time is shown with its numbers.
		</li>
	</ul>
	<h2 class="tight pt-2 text-[24px] font-semibold">Your location</h2>
	<p>
		Your region (Ogden Valley, Salt Lake, Park City, Provo &amp; Sundance or Logan) is worked out on your
		device from the nearest town; that never leaves your phone.
	</p>
	<p>
		If you share your location (or pick a town), the app rounds it to about 100 m and sends it to our server
		only to estimate drive times; for longer drives our server snaps it to a ~2 km grid. Our server asks the
		Valhalla routing service (OpenStreetMap data, run by FOSSGIS) and keeps the result for up to 6 hours. We
		don't store your location or link it to you. Your phone keeps your last rounded position and recent drive
		times for a day so the app opens with times already filled in. Drive times are typical no-traffic
		estimates — they don't account for closures, weather or chain laws.
	</p>
	<p>
		Our server checks these sources every 2 minutes. Every status shows the source and time it came from. When
		a source has nothing for a road, the app says <b>No UDOT report</b> — it never assumes a road is open.
	</p>
</article>
