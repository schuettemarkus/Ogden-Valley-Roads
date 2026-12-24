<script lang="ts">
	// Public analytics: aggregate counts only, straight from /api/stats (no cookies, no
	// IPs kept, visitors counted with a hash whose salt changes every day).
	import { onMount } from 'svelte';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { ALL_CORRIDORS } from '#lib/corridors.ts';
	import { RESORTS } from '#lib/resorts.ts';

	type Day = { day: string; views: number; visitors: number; signups: number; pushes: number };
	type Stats = {
		updatedAt: number;
		days: Day[];
		pages: { path: string; n: number }[];
		refs: { host: string; n: number }[];
		devices: { mobile: number; desktop: number; app: number };
		signups: number;
		subscribers: number;
	};
	let stats = $state<Stats | null>(null);
	let failed = $state(false);
	onMount(() => {
		fetch('/api/stats')
			.then((r) => (r.ok ? r.json() : Promise.reject()))
			.then((d) => (stats = d))
			.catch(() => (failed = true));
	});

	const fmt = (n: number) => n.toLocaleString('en-US');
	const sum = (k: keyof Omit<Day, 'day'>) => stats?.days.reduce((a, d) => a + d[k], 0) ?? 0;
	const today = $derived(stats?.days.at(-1) ?? null);
	const dev = $derived(stats ? stats.devices.mobile + stats.devices.desktop + stats.devices.app : 0);
	const tiles = $derived(
		stats
			? [
					{
						label: 'Visitors today',
						value: fmt(today?.visitors ?? 0),
						sub: `${fmt(today?.views ?? 0)} page views`
					},
					{ label: 'Visits, 30 days', value: fmt(sum('visitors')), sub: 'one per person per day' },
					{
						label: 'Page views, 30 days',
						value: fmt(sum('views')),
						sub: `${(sum('views') / Math.max(1, sum('visitors'))).toFixed(1)} per visit`
					},
					{ label: 'App waitlist', value: fmt(stats.signups), sub: `${fmt(sum('signups'))} in 30 days` },
					{
						label: 'Notification subscribers',
						value: fmt(stats.subscribers),
						sub: `${fmt(sum('pushes'))} alerts sent, 30 days`
					},
					{
						label: 'Opened as an app',
						value: dev ? `${Math.round((stats.devices.app / dev) * 100)}%` : '—',
						sub: 'of visits, from the home screen'
					}
				]
			: []
	);

	// ---- Daily chart: one measure at a time ----
	const MEASURES = [
		['visitors', 'Visitors'],
		['views', 'Page views'],
		['signups', 'Waitlist sign-ups']
	] as const;
	let measure = $state<(typeof MEASURES)[number][0]>('visitors');
	const label = $derived(MEASURES.find((m) => m[0] === measure)![1]);
	let cw = $state(0);
	const H = 170;
	const PAD = { l: 34, r: 6, t: 10, b: 22 };
	const series = $derived(stats?.days.map((d) => d[measure]) ?? []);
	const max = $derived(Math.max(1, ...series));
	const nice = $derived.by(() => {
		const raw = max / 3;
		const mag = 10 ** Math.floor(Math.log10(raw || 1));
		// Whole numbers only: counts never need a 0.5 gridline.
		const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
		return { step, top: Math.max(step * 3, Math.ceil(max / step) * step) };
	});
	const plotW = $derived(Math.max(0, cw - PAD.l - PAD.r));
	const bw = $derived(series.length ? plotW / series.length : 0);
	const y = (v: number) => PAD.t + (H - PAD.t - PAD.b) * (1 - v / nice.top);
	function bar(i: number, v: number) {
		const x = PAD.l + i * bw + 1;
		const w = Math.max(1, bw - 2);
		const top = y(v);
		const base = y(0);
		const r = Math.min(4, w / 2, base - top);
		if (v <= 0) return '';
		return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`;
	}
	let hover = $state<number | null>(null);
	function move(e: PointerEvent) {
		const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
		const i = Math.floor((e.clientX - rect.left - PAD.l) / bw);
		hover = i >= 0 && i < series.length ? i : null;
	}
	const dayLabel = (d: string, o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
		new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });

	const PAGE_NAMES: Record<string, string> = {
		'/': 'Welcome',
		'/resorts': 'Resorts',
		'/backcountry': 'Backcountry',
		'/roads': 'Roads',
		'/cameras': 'Cameras',
		'/corridor/*': 'Road detail pages',
		'/about': 'About',
		'/privacy': 'Privacy',
		'/terms': 'Terms',
		'/analytics': 'Analytics',
		'/status': 'Status',
		other: 'Other'
	};
	const DEVICES = [
		['mobile', 'Phone browser', 'var(--dv-1)'],
		['desktop', 'Computer', 'var(--dv-2)'],
		['app', 'Home-screen app', 'var(--dv-3)']
	] as const;
	const snap = $derived(snapshot.data);
	const facts = $derived([
		['Roads tracked', fmt(ALL_CORRIDORS.length)],
		['Ski areas', fmt(RESORTS.length)],
		['Live cameras', snap ? fmt(snap.cameras.length) : '—'],
		['Data sources', snap ? fmt(Object.keys(snap.sources).length) : '—']
	]);
</script>

<svelte:head>
	<title>Analytics — UT Roads</title>
	<meta
		name="description"
		content="UT Roads public analytics: visitors, page views, app waitlist sign-ups and notification subscribers. No cookies, no tracking."
	/>
</svelte:head>

<div class="dv max-w-4xl">
	<h1 class="tight pt-2 text-[32px] leading-[36px] font-bold">Analytics</h1>
	<p class="mt-2 max-w-2xl text-[15px] leading-[22px] text-ink-2">
		Open numbers for UT Roads, counted without cookies. <a
			href="#how"
			class="font-semibold"
			style="color:var(--brand)"
		>
			How we count
		</a>
	</p>

	{#if failed}
		<p class="card mt-6 rounded-3xl p-5">Analytics couldn't load. Try again in a minute.</p>
	{:else if !stats}
		<div class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" aria-busy="true">
			{#each Array(6) as _, i (i)}<div class="skeleton h-28 rounded-3xl"></div>{/each}
		</div>
	{:else}
		<ul class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
			{#each tiles as t (t.label)}
				<li class="card rounded-3xl p-4">
					<p class="text-[13px] font-semibold text-ink-2">{t.label}</p>
					<p class="nums tight mt-1 text-[32px] leading-[36px] font-extrabold">{t.value}</p>
					<p class="mt-0.5 text-[12px] leading-[16px] text-ink-3">{t.sub}</p>
				</li>
			{/each}
		</ul>

		<!-- Daily chart -->
		<section class="card mt-4 rounded-3xl p-4 sm:p-5" aria-labelledby="daily">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2 id="daily" class="tight text-[19px] font-bold">{label} per day</h2>
				<div class="flex gap-1.5" role="group" aria-label="Measure">
					{#each MEASURES as [k, l] (k)}
						<button
							class="h-8 rounded-full px-3 text-[13px] font-semibold {measure === k
								? 'bg-ink text-bg'
								: 'chip text-ink-2'}"
							aria-pressed={measure === k}
							onclick={() => (measure = k)}
						>
							{l}
						</button>
					{/each}
				</div>
			</div>
			<div class="relative mt-3" bind:clientWidth={cw}>
				{#if cw}
					<svg
						width={cw}
						height={H}
						role="img"
						aria-label="{label} per day, last 30 days. Total {fmt(series.reduce((a, b) => a + b, 0))}."
						onpointermove={move}
						onpointerleave={() => (hover = null)}
					>
						{#each [0, 1, 2, 3] as g (g)}
							{@const v = (nice.top / 3) * g}
							<line x1={PAD.l} x2={cw - PAD.r} y1={y(v)} y2={y(v)} class="gl" />
							<text x={PAD.l - 6} y={y(v) + 4} text-anchor="end" class="axis">{fmt(Math.round(v))}</text>
						{/each}
						{#each series as v, i (i)}
							<path d={bar(i, v)} fill="var(--brand)" opacity={hover === null || hover === i ? 1 : 0.45} />
						{/each}
						{#each [0, 10, 20, 29] as i (i)}
							{#if stats.days[i]}
								<text
									x={PAD.l + i * bw + bw / 2}
									y={H - 6}
									text-anchor={i === 0 ? 'start' : i === 29 ? 'end' : 'middle'}
									class="axis"
								>
									{dayLabel(stats.days[i].day)}
								</text>
							{/if}
						{/each}
					</svg>
					{#if hover !== null}
						{@const d = stats.days[hover]}
						<div
							class="tip pointer-events-none absolute top-0 z-10 rounded-xl px-3 py-2 text-[13px]"
							style="left:{Math.min(Math.max(PAD.l + hover * bw + bw / 2 - 70, 0), cw - 140)}px"
						>
							<p class="font-semibold">
								{dayLabel(d.day, { weekday: 'short', month: 'short', day: 'numeric' })}
							</p>
							<p class="nums text-ink-2">{fmt(d[measure])} {label.toLowerCase()}</p>
						</div>
					{/if}
				{/if}
			</div>
			<details class="mt-2 text-[13px]">
				<summary class="cursor-pointer text-ink-2">Show as a table</summary>
				<div class="mt-2 max-h-64 overflow-y-auto">
					<table class="w-full">
						<thead class="text-left text-[11px] tracking-wide text-ink-3 uppercase">
							<tr>
								<th class="py-1">Day</th><th class="text-right">Visitors</th><th class="text-right">
									Views
								</th><th class="text-right">Sign-ups</th>
							</tr>
						</thead>
						<tbody class="nums divide-y divide-line">
							{#each [...stats.days].reverse() as d (d.day)}
								<tr>
									<td class="py-1">
										{dayLabel(d.day, { weekday: 'short', month: 'short', day: 'numeric' })}
									</td>
									<td class="text-right">{fmt(d.visitors)}</td>
									<td class="text-right">{fmt(d.views)}</td>
									<td class="text-right">{fmt(d.signups)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		</section>

		<div class="mt-4 grid gap-4 lg:grid-cols-2">
			<!-- Top pages -->
			<section class="card rounded-3xl p-4 sm:p-5" aria-labelledby="pages">
				<h2 id="pages" class="tight text-[19px] font-bold">Top pages</h2>
				<p class="text-[12px] text-ink-3">Page views, 30 days</p>
				{#if stats.pages.length}
					{@const top = stats.pages[0].n}
					<ul class="mt-3 space-y-2">
						{#each stats.pages as p (p.path)}
							<li>
								<div class="flex justify-between gap-3 text-[14px]">
									<span class="truncate">{PAGE_NAMES[p.path] ?? p.path}</span>
									<span class="nums font-semibold">{fmt(p.n)}</span>
								</div>
								<div class="mt-1 h-1.5 rounded-full bg-[var(--unknown-bg)]">
									<div
										class="h-full rounded-full"
										style="width:{(p.n / top) * 100}%;background:var(--brand)"
									></div>
								</div>
							</li>
						{/each}
					</ul>
				{:else}<p class="mt-3 text-[14px] text-ink-2">No page views counted yet.</p>{/if}
			</section>

			<div class="grid gap-4">
				<!-- Devices -->
				<section class="card rounded-3xl p-4 sm:p-5" aria-labelledby="devices">
					<h2 id="devices" class="tight text-[19px] font-bold">How people open it</h2>
					<p class="text-[12px] text-ink-3">Visits, 30 days</p>
					{#if dev}
						<div class="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
							{#each DEVICES as [k, , c] (k)}
								{#if stats.devices[k]}<div style="flex:{stats.devices[k]};background:{c}"></div>{/if}
							{/each}
						</div>
						<ul class="mt-3 space-y-1.5 text-[14px]">
							{#each DEVICES as [k, l, c] (k)}
								<li class="flex items-center justify-between gap-3">
									<span class="flex items-center gap-2">
										<span class="size-2.5 rounded-full" style="background:{c}"></span>{l}
									</span>
									<span class="nums font-semibold">
										{Math.round((stats.devices[k] / dev) * 100)}%
										<span class="font-normal text-ink-3">· {fmt(stats.devices[k])}</span>
									</span>
								</li>
							{/each}
						</ul>
					{:else}<p class="mt-3 text-[14px] text-ink-2">No visits counted yet.</p>{/if}
				</section>

				<!-- Referrers -->
				<section class="card rounded-3xl p-4 sm:p-5" aria-labelledby="refs">
					<h2 id="refs" class="tight text-[19px] font-bold">Where visitors come from</h2>
					<p class="text-[12px] text-ink-3">Other sites that linked here, 30 days</p>
					{#if stats.refs.length}
						<ul class="mt-3 divide-y divide-line text-[14px]">
							{#each stats.refs as r (r.host)}
								<li class="flex justify-between gap-3 py-1.5">
									<span class="truncate">{r.host}</span><span class="nums font-semibold">{fmt(r.n)}</span>
								</li>
							{/each}
						</ul>
					{:else}<p class="mt-3 text-[14px] text-ink-2">Mostly direct visits so far.</p>{/if}
				</section>
			</div>
		</div>

		<!-- What the app covers -->
		<section class="mt-4" aria-labelledby="coverage">
			<h2 id="coverage" class="tight text-[19px] font-bold">What UT Roads covers</h2>
			<ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
				{#each facts as [l, v] (l)}
					<li class="card rounded-3xl p-4">
						<p class="nums tight text-[26px] font-extrabold">{v}</p>
						<p class="text-[13px] text-ink-2">{l}</p>
					</li>
				{/each}
			</ul>
			<p class="mt-3 text-[13px] text-ink-2">
				Is everything running? See the <a href="/status" class="font-semibold" style="color:var(--brand)">
					status page
				</a>.
			</p>
		</section>

		<p class="mt-4 text-[12px] text-ink-3">
			Updated {new Date(stats.updatedAt).toLocaleTimeString('en-US', {
				hour: 'numeric',
				minute: '2-digit',
				timeZone: 'America/Denver'
			})}
			(refreshes every 5 minutes) · Days run midnight to midnight, Utah time ·
			<a href="/api/stats" data-plain class="underline">raw JSON</a>
		</p>
	{/if}

	<section id="how" class="card mt-6 rounded-3xl p-5 text-[14px] leading-[21px]" aria-labelledby="how-title">
		<h2 id="how-title" class="tight text-[17px] font-bold">How we count</h2>
		<ul class="mt-2 list-disc space-y-1 pl-5 text-ink-2">
			<li>No cookies, no fingerprinting scripts, no third-party analytics.</li>
			<li>
				Each page view sends only the page's path, whether it was opened from the home screen, and, on the
				first page, the name of the site that linked here.
			</li>
			<li>
				A visitor is one person per day: a one-way hash of your IP address and browser with a random salt that
				is replaced every day, so nobody can be followed from day to day. The IP is never stored, and the
				day's hashes are deleted.
			</li>
			<li>
				Browsers with Global Privacy Control or Do Not Track turned on aren't counted, and neither are bots.
			</li>
		</ul>
	</section>
</div>

<style>
	.dv {
		--dv-1: #2f6fed;
		--dv-2: #0f8f7e;
		--dv-3: #c2610c;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .dv {
			--dv-1: #7db2ff;
			--dv-2: #3fd0b8;
			--dv-3: #f5a524;
		}
	}
	:global(:root[data-theme='dark']) .dv {
		--dv-1: #7db2ff;
		--dv-2: #3fd0b8;
		--dv-3: #f5a524;
	}
	.gl {
		stroke: var(--color-line);
		stroke-width: 1;
	}
	.axis {
		fill: var(--color-ink-3);
		font-size: 11px;
	}
	.tip {
		background: var(--surface);
		box-shadow:
			0 0 0 1px var(--color-line),
			0 8px 24px -8px rgb(0 0 0 / 0.3);
		width: 140px;
	}
</style>
