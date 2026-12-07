<script lang="ts">
	import Wordmark from '#lib/components/Wordmark.svelte';
</script>

<svelte:head><title>About — OV Roads</title></svelte:head>

<article class="max-w-2xl space-y-5 text-[17px] leading-[26px]">
	<h1 class="pt-2"><Wordmark size={36} /></h1>
	<p>
		OV Roads shows the current status of the roads into and around Utah's Ogden Valley — Ogden Canyon,
		Trappers Loop, Weber Canyon, Snowbasin Road, Powder Mountain Road, the North Ogden Divide and Monte Cristo
		— on one screen.
	</p>
	<p class="card rounded-3xl p-5 font-semibold">
		OV Roads is an independent app and is not affiliated with or endorsed by the Utah Department of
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
			</a> — forecasts and alerts.
		</li>
	</ul>
	<h2 class="tight pt-2 text-[24px] font-semibold">Your location</h2>
	<p>
		If you share your location (or pick a town), the app rounds it to about 1 km and sends it to our server
		only to estimate drive times. Our server asks the OSRM routing service (OpenStreetMap data) and keeps the
		result for up to 6 hours. We don't store your location or link it to you. Drive times are typical
		no-traffic estimates — they don't account for closures, weather or chain laws.
	</p>
	<p>
		Our server checks these sources every 2 minutes. Every status shows the source and time it came from. When
		a source has nothing for a road, the app says <b>No UDOT report</b> — it never assumes a road is open.
	</p>
</article>
