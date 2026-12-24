<script lang="ts">
	// Privacy policy. Plain words; every statement matches what the code does.
	let email = $state('');
	let removed = $state<'idle' | 'working' | 'done' | 'error'>('idle');
	async function remove(e: SubmitEvent) {
		e.preventDefault();
		removed = 'working';
		const r = await fetch('/api/signup/remove', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email })
		}).catch(() => null);
		removed = r?.ok ? 'done' : 'error';
	}
</script>

<svelte:head>
	<title>Privacy — UT Roads</title>
	<meta name="description" content="What UT Roads collects (very little), why, and how to delete it." />
</svelte:head>

<article class="prose-page max-w-2xl space-y-4 text-[16px] leading-[25px]">
	<h1 class="tight pt-2 text-[34px] leading-[38px] font-bold">Privacy</h1>
	<p class="text-ink-2">Last updated December 24, 2026</p>
	<p class="card rounded-3xl p-5 font-semibold">
		UT Roads has no accounts, no ads, no cookies and no third-party analytics or trackers. It works without
		giving us anything.
	</p>

	<h2>Your location</h2>
	<p>
		If you allow it, your device's location is rounded to about 100 m before it leaves your phone, and is sent
		to our server only to estimate drive times. For longer drives our server rounds it further, to a ~2 km
		grid. Our server asks the Valhalla routing service (OpenStreetMap data, run by FOSSGIS) for the drive time
		and keeps the result — not who asked — for up to 6 hours. We don't store your location or link it to you.
		Your region is worked out on your device.
	</p>

	<h2>Page counts</h2>
	<p>
		To publish our <a href="/analytics">open analytics</a>, each page you open sends the page's path, whether the
		app was opened from your home screen, and, on the first page, the name of the site that linked you here.
		To count visitors once a day, our server makes a one-way hash of your IP address and browser with a random
		salt that is replaced every day; the IP isn't stored, and that day's hashes and salt are deleted the next
		day, so visits can't be linked across days or to you. Only daily totals are kept. If your browser sends
		Global Privacy Control or Do Not Track, nothing is counted.
	</p>

	<h2>Saved on your device</h2>
	<p>
		The app keeps a few things in your browser's local storage so it opens the way you left it: your last
		rounded position and recent drive times (for a day), starred roads and ski areas, the region you picked,
		dismissed alerts, and whether you've seen the welcome tour. Clearing site data removes all of it.
	</p>

	<h2>App waitlist email</h2>
	<p>
		If you ask to hear when UT Roads is in the app stores, we keep your email address and the date, and
		forward it to the developer by email. We use it only to tell you about the app's launch — never for
		anything else, and we never sell or share it. You can remove it here at any time:
	</p>
	<form class="flex flex-wrap gap-2" onsubmit={remove}>
		<label class="sr-only" for="rm-email">Email to remove</label>
		<input
			id="rm-email"
			type="email"
			required
			bind:value={email}
			placeholder="you@example.com"
			class="h-11 min-w-0 flex-1 rounded-full bg-surface px-4 text-[15px] ring-1 ring-line"
		/>
		<button
			class="h-11 rounded-full px-5 text-[15px] font-semibold ring-1 ring-line hover:bg-ink/5"
			disabled={removed === 'working'}
		>
			Remove my email
		</button>
	</form>
	{#if removed === 'done'}<p class="text-[14px] font-semibold" style="color:var(--open)">
			Done — if it was on the list, it's gone.
		</p>{/if}
	{#if removed === 'error'}<p class="text-[14px]" style="color:var(--closed)">
			That didn't work. Please try again.
		</p>{/if}

	<h2>Notifications</h2>
	<p>
		If you turn on notifications, your browser gives us a push address (a URL at Google, Apple, Mozilla or
		Microsoft's push service). We store it with your region and the topics you chose, and nothing else.
		Notifications carry no content through the push service: your device fetches the message from us when it
		arrives. Turn notifications off in About, or in your browser or phone settings, and the address is
		deleted.
	</p>

	<h2>Other services your browser talks to</h2>
	<ul>
		<li>Traffic camera images load directly from UDOT (udottraffic.utah.gov).</li>
		<li>Map tiles load from OpenFreeMap (tiles.openfreemap.org).</li>
		<li>
			Links you tap (resorts, Ski Utah, UAC, maps apps) open those sites under their own privacy policies.
		</li>
	</ul>
	<p>
		Those services see your IP address the way any website you visit does. We send them nothing about you.
	</p>

	<h2>Our server</h2>
	<p>
		UT Roads runs on Cloudflare. Cloudflare processes requests (including your IP address) to deliver the site
		and keeps short-lived operational logs. To limit abuse, sign-up and notification requests are rate-limited
		by a one-way hash of your IP address; the address itself is not stored.
	</p>

	<h2>Children</h2>
	<p>UT Roads is a general-audience service and doesn't knowingly collect anything from children under 13.</p>

	<h2>Changes</h2>
	<p>If this policy changes, the date at the top changes with it.</p>
</article>

<style>
	.prose-page :global(h2) {
		padding-top: 0.5rem;
		font-size: 21px;
		font-weight: 700;
		letter-spacing: -0.01em;
	}
	.prose-page :global(ul) {
		list-style: disc;
		padding-left: 1.25rem;
	}
</style>
