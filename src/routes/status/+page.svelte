<script lang="ts">
	// Live status of everything UT Roads depends on: our own API endpoints (checked from
	// your browser right now), the 2-minute poller, every data source it reads (with a
	// 30-day uptime history), and the snapshot's integrity checks.
	import { onMount } from 'svelte';
	import { SOURCE_LABELS, type SourceName } from '#lib/shared/types.ts';
	import { SOURCE_EVERY_MIN, sourceState, type SourceState } from '#lib/shared/sources.ts';
	import { clockStore } from '#lib/app/now.svelte.ts';

	type SourceRow = {
		ok: boolean;
		fetchedAt: number | null;
		attemptedAt: number | null;
		error?: string;
		count?: number;
		ageSeconds: number | null;
	};
	type Health = {
		ok: boolean;
		generatedAt: number;
		snapshotAgeSeconds: number;
		udotCallsLastRun: number | null;
		udotBudgetPerRun: number;
		cronIntervalMinutes: number;
		lastRunMs: number | null;
		staleCoreSources: string[];
		integrity: { ok: boolean; problems: string[] };
		sources: Record<string, SourceRow>;
	};
	type Uptime = { sources: Record<string, [number, number, number][]>; polls: [number, number][] };
	type Probe = {
		path: string;
		label: string;
		state: 'checking' | SourceState;
		code: number | null;
		ms: number | null;
	};

	let health = $state<Health | null>(null);
	let healthCode = $state<number | null>(null);
	let uptime = $state<Uptime | null>(null);
	let checkedAt = $state<number | null>(null);
	let busy = $state(false);

	const ENDPOINTS: [string, string][] = [
		['/api/snapshot', 'Live snapshot (roads, snow, cameras)'],
		['/api/health', 'Health check'],
		['/api/season', 'Season snow history'],
		['/api/eta?from=40.7608,-111.8910&scope=near', 'Drive times (OpenStreetMap routing)'],
		['/api/push/key', 'Notifications'],
		['/api/stats', 'Analytics'],
		['/api/uptime', 'Uptime history'],
		['/', 'Web app']
	];
	let probes = $state<Probe[]>(
		ENDPOINTS.map(([path, label]) => ({ path, label, state: 'checking', code: null, ms: null }))
	);

	async function probe(p: Probe) {
		const t0 = performance.now();
		try {
			const r = await fetch(p.path, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
			p.ms = Math.round(performance.now() - t0);
			p.code = r.status;
			// /api/health answers 503 when something's wrong, but the endpoint itself works.
			p.state =
				r.ok || (p.path === '/api/health' && r.status === 503) ? (p.ms > 4000 ? 'late' : 'up') : 'down';
		} catch {
			p.ms = null;
			p.code = null;
			p.state = 'down';
		}
	}

	async function check() {
		busy = true;
		for (const p of probes) p.state = 'checking';
		const h = fetch('/api/health', { cache: 'no-store' }).then(async (r) => {
			healthCode = r.status;
			health = await r.json();
		});
		const u = fetch('/api/uptime')
			.then((r) => (r.ok ? r.json() : null))
			.then((d) => (uptime = d));
		await Promise.allSettled([h, u, ...probes.map(probe)]);
		checkedAt = Date.now();
		busy = false;
	}
	onMount(() => {
		check();
		const t = setInterval(check, 60_000);
		return () => clearInterval(t);
	});

	const now = $derived(clockStore.now);
	const META: Record<SourceState | 'checking', { word: string; color: string; icon: string }> = {
		up: { word: 'Operational', color: 'var(--open)', icon: 'M5 12.5l4.5 4.5L19 7.5' },
		late: { word: 'Delayed', color: 'var(--delays)', icon: 'M12 7v5l3 2' },
		down: { word: 'Down', color: 'var(--closed)', icon: 'M7 7l10 10M17 7 7 17' },
		idle: { word: 'Not polled yet', color: 'var(--unknown)', icon: 'M8 12h8' },
		checking: { word: 'Checking', color: 'var(--unknown)', icon: 'M8 12h8' }
	};

	const sources = $derived(
		(Object.keys(SOURCE_LABELS) as SourceName[]).map((k) => {
			const h = health?.sources[k];
			const every = SOURCE_EVERY_MIN[k];
			const state = health ? sourceState(h, every, now) : 'idle';
			// 30 daily buckets of poll attempts.
			const hist = uptime?.sources[k] ?? [];
			const days = Array.from({ length: 30 }, (_, i) => {
				const end = Math.floor(now / 3_600_000) - (29 - i) * 24;
				let ok = 0;
				let fail = 0;
				for (const [hour, o, f] of hist)
					if (hour > end - 24 && hour <= end) {
						ok += o;
						fail += f;
					}
				return { ok, fail, end };
			});
			const tot = days.reduce((a, d) => [a[0] + d.ok, a[1] + d.fail], [0, 0]);
			return {
				k,
				label: SOURCE_LABELS[k],
				h,
				every,
				state,
				days,
				uptime: tot[0] + tot[1] ? (tot[0] / (tot[0] + tot[1])) * 100 : null
			};
		})
	);

	const pollAge = $derived(health ? Math.round((now - health.generatedAt) / 1000) : null);
	const pollState = $derived<SourceState>(
		pollAge === null ? 'idle' : pollAge < 6 * 60 ? 'up' : pollAge < 20 * 60 ? 'late' : 'down'
	);
	const pollsDay = $derived.by(() => {
		if (!uptime) return null;
		const from = Math.floor(now / 3_600_000) - 24;
		return uptime.polls.filter(([h]) => h > from).reduce((a, [, n]) => a + n, 0);
	});
	const overall = $derived.by((): SourceState | 'checking' => {
		if (!health && busy) return 'checking';
		const all = [pollState, ...probes.map((p) => p.state), ...sources.map((s) => s.state)];
		if (all.includes('down') || (health && !health.integrity.ok))
			return probes.some((p) => p.state === 'down') || pollState === 'down' ? 'down' : 'late';
		if (all.includes('late')) return 'late';
		return 'up';
	});
	const counts = $derived({
		up: sources.filter((s) => s.state === 'up').length,
		late: sources.filter((s) => s.state === 'late').length,
		down: sources.filter((s) => s.state === 'down').length
	});

	const ago = (s: number | null) =>
		s === null
			? 'never'
			: s < 90
				? `${s} s ago`
				: s < 5400
					? `${Math.round(s / 60)} min ago`
					: s < 172_800
						? `${Math.round(s / 3600)} h ago`
						: `${Math.round(s / 86400)} days ago`;
	const every = (m: number) => (m < 60 ? `every ${m} min` : `every ${m / 60} h`);
	const dayColor = (d: { ok: number; fail: number }) => {
		const n = d.ok + d.fail;
		if (!n) return 'var(--unknown-bg)';
		const r = d.ok / n;
		return r >= 0.97 ? 'var(--open)' : r >= 0.8 ? 'var(--delays)' : 'var(--closed)';
	};
	const dayTitle = (d: { ok: number; fail: number; end: number }) => {
		const day = new Date(d.end * 3_600_000).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			timeZone: 'America/Denver'
		});
		const n = d.ok + d.fail;
		return n ? `${day}: ${d.ok} of ${n} checks worked` : `${day}: no checks recorded`;
	};
</script>

<svelte:head>
	<title>Status — UT Roads</title>
	<meta
		name="description"
		content="Live status of UT Roads: API endpoints, the 2-minute data poller, every data source (UDOT, NWS, NRCS SNOTEL, Utah Avalanche Center, Ski Utah) and 30-day uptime."
	/>
</svelte:head>

{#snippet badge(state: SourceState | 'checking', small = false)}
	{@const m = META[state]}
	<span class="flex shrink-0 items-center gap-1.5 font-semibold {small ? 'text-[13px]' : 'text-[14px]'}">
		<span
			class="flex {small ? 'size-5' : 'size-6'} items-center justify-center rounded-full"
			style="background:{m.color}"
		>
			<svg
				viewBox="0 0 24 24"
				class="size-3.5"
				fill="none"
				stroke="#fff"
				stroke-width="3"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d={m.icon} />
			</svg>
		</span>
		{m.word}
	</span>
{/snippet}

<div class="max-w-4xl">
	<h1 class="tight pt-2 text-[32px] leading-[36px] font-bold">Status</h1>

	<!-- Overall -->
	<section
		class="mt-4 flex items-center gap-4 rounded-3xl p-5"
		style="background:color-mix(in srgb, {META[overall]
			.color} 14%, var(--surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, {META[overall]
			.color} 40%, transparent)"
		aria-live="polite"
	>
		<span
			class="flex size-12 shrink-0 items-center justify-center rounded-full"
			style="background:{META[overall].color}"
		>
			<svg
				viewBox="0 0 24 24"
				class="size-7"
				fill="none"
				stroke="#fff"
				stroke-width="3"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d={META[overall].icon} />
			</svg>
		</span>
		<div class="min-w-0">
			<p class="tight text-[22px] leading-[26px] font-bold">
				{overall === 'up'
					? 'All systems operational'
					: overall === 'late'
						? 'Some data is running late'
						: overall === 'down'
							? 'Something is down'
							: 'Checking…'}
			</p>
			<p class="mt-0.5 text-[14px] text-ink-2">
				{#if health}{counts.up} of {sources.length} sources fresh{counts.late
						? `, ${counts.late} delayed`
						: ''}{counts.down ? `, ${counts.down} down` : ''} ·
				{/if}{checkedAt
					? `checked ${new Date(checkedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}`
					: 'checking'}
			</p>
		</div>
		<button
			class="chip ml-auto h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold disabled:opacity-60"
			onclick={check}
			disabled={busy}
		>
			{busy ? 'Checking…' : 'Check again'}
		</button>
	</section>

	<div class="mt-4 grid gap-4 lg:grid-cols-2">
		<!-- Endpoints -->
		<section class="card rounded-3xl p-4 sm:p-5" aria-labelledby="ep">
			<h2 id="ep" class="tight text-[19px] font-bold">API endpoints</h2>
			<p class="text-[12px] text-ink-3">Checked from your browser just now</p>
			<ul class="mt-2 divide-y divide-line">
				{#each probes as p (p.path)}
					<li class="flex items-center justify-between gap-3 py-2.5">
						<span class="min-w-0">
							<span class="block truncate text-[14px] font-semibold">{p.label}</span>
							<code class="block truncate text-[12px] text-ink-3">{p.path.split('?')[0]}</code>
						</span>
						<span class="flex shrink-0 items-center gap-3">
							{#if p.ms !== null}<span class="nums text-[12px] text-ink-3">{p.code} · {p.ms} ms</span>{/if}
							{@render badge(p.state, true)}
						</span>
					</li>
				{/each}
			</ul>
		</section>

		<div class="grid content-start gap-4">
			<!-- Poller -->
			<section class="card rounded-3xl p-4 sm:p-5" aria-labelledby="poller">
				<div class="flex items-center justify-between gap-3">
					<h2 id="poller" class="tight text-[19px] font-bold">Data poller</h2>
					{@render badge(pollState, true)}
				</div>
				<p class="text-[12px] text-ink-3">
					Cloudflare cron, every {health?.cronIntervalMinutes ?? 2} minutes
				</p>
				{#if health}
					<dl class="nums mt-3 grid grid-cols-2 gap-3 text-[14px]">
						<div>
							<dt class="text-[12px] text-ink-3">Last run</dt>
							<dd class="font-semibold">{ago(pollAge)}</dd>
						</div>
						<div>
							<dt class="text-[12px] text-ink-3">Run time</dt>
							<dd class="font-semibold">
								{health.lastRunMs !== null ? `${(health.lastRunMs / 1000).toFixed(1)} s` : '—'}
							</dd>
						</div>
						<div>
							<dt class="text-[12px] text-ink-3">UDOT calls last run</dt>
							<dd class="font-semibold">{health.udotCallsLastRun ?? '—'} of {health.udotBudgetPerRun}</dd>
						</div>
						<div>
							<dt class="text-[12px] text-ink-3">Runs, last 24 h</dt>
							<dd class="font-semibold">
								{pollsDay === null
									? '—'
									: `${pollsDay} of ${Math.round((24 * 60) / (health.cronIntervalMinutes || 2))}`}
							</dd>
						</div>
					</dl>
				{/if}
			</section>

			<!-- Integrity -->
			<section class="card rounded-3xl p-4 sm:p-5" aria-labelledby="integrity">
				<div class="flex items-center justify-between gap-3">
					<h2 id="integrity" class="tight text-[19px] font-bold">Data checks</h2>
					{#if health}{@render badge(health.integrity.ok ? 'up' : 'late', true)}{/if}
				</div>
				<p class="text-[12px] text-ink-3">
					Every snapshot is checked before it's shown (e.g. no road "Open" without a fresh UDOT report)
				</p>
				{#if health && !health.integrity.ok}
					<ul class="mt-2 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
						{#each health.integrity.problems.slice(0, 8) as p, i (i)}<li>{p}</li>{/each}
					</ul>
				{:else if health}
					<p class="mt-2 text-[14px] text-ink-2">All checks pass.</p>
				{/if}
			</section>
		</div>
	</div>

	<!-- Sources -->
	<section class="card mt-4 rounded-3xl p-4 sm:p-5" aria-labelledby="src">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 id="src" class="tight text-[19px] font-bold">Data sources</h2>
			<p class="text-[12px] text-ink-3">Bars: last 30 days, share of fetches that worked</p>
		</div>
		<ul class="mt-2 divide-y divide-line">
			{#each sources as s (s.k)}
				<li class="py-3">
					<div class="flex items-start justify-between gap-3">
						<span class="min-w-0">
							<span class="block text-[14px] font-semibold">{s.label}</span>
							<span class="block text-[12px] text-ink-3">
								Updated {ago(s.h?.fetchedAt ? Math.round((now - s.h.fetchedAt) / 1000) : null)} · {every(
									s.every
								)}{s.h?.count !== undefined ? ` · ${s.h.count.toLocaleString('en-US')} records` : ''}
							</span>
							{#if s.h && !s.h.ok && s.h.error}
								<span class="mt-0.5 block text-[12px] leading-[16px]" style="color:var(--closed)">
									Last try failed: {s.h.error.slice(0, 140)}
								</span>
							{/if}
						</span>
						{@render badge(s.state, true)}
					</div>
					<div class="mt-2 flex items-center gap-2">
						<div
							class="flex h-5 flex-1 gap-[2px]"
							role="img"
							aria-label="{s.label}: {s.uptime === null
								? 'no history yet'
								: `${s.uptime.toFixed(1)}% of fetches worked in 30 days`}"
						>
							{#each s.days as d (d.end)}
								<span class="flex-1 rounded-[3px]" style="background:{dayColor(d)}" title={dayTitle(d)}
								></span>
							{/each}
						</div>
						<span class="nums w-14 shrink-0 text-right text-[12px] font-semibold text-ink-2">
							{s.uptime === null ? '—' : `${s.uptime >= 99.95 ? '100' : s.uptime.toFixed(1)}%`}
						</span>
					</div>
				</li>
			{/each}
		</ul>
		<p class="mt-2 text-[12px] text-ink-3">
			History started December 24, 2026. A grey bar means no fetch was recorded that day. "Delayed" usually
			means the source is slow to answer or UDOT's per-minute call budget pushed it to a later run; the app
			keeps showing the last good data, labelled with its age.
		</p>
	</section>

	<p class="mt-4 text-[12px] text-ink-3">
		Rechecks every minute while open. Machine-readable: <a href="/api/health" data-plain class="underline">
			/api/health
		</a>
		·
		<a href="/api/uptime" data-plain class="underline">/api/uptime</a>
	</p>
</div>
