<script lang="ts">
	// First-visit tour, laid over the live app. It opens on Resorts, asks for location
	// (so every step after it shows your own roads, ski areas and snow), then walks
	// through the four tabs: each step switches to that tab and spotlights its main
	// feature and its tab button. Last: notifications and "add to home screen".
	// Every number shown is live data; nothing is a mock-up.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { onboarding } from '#lib/app/onboarding.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { etas } from '#lib/app/trip.svelte.ts';
	import { push, type Topic } from '#lib/app/push.svelte.ts';
	import { install } from '#lib/app/install.svelte.ts';
	import { RESORTS } from '#lib/resorts.ts';
	import { roadAlerts } from '#lib/shared/alerts.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';

	type Step = { name: string; path: string; target: string | null };
	const STEPS: Step[] = [
		{ name: 'Location', path: '/resorts', target: null },
		{ name: 'Resorts', path: '/resorts', target: 'resorts' },
		{ name: 'Backcountry', path: '/backcountry', target: 'backcountry' },
		{ name: 'Roads', path: '/roads', target: 'roads' },
		{ name: 'Cameras', path: '/cameras', target: 'cameras' },
		{ name: 'Stay in the loop', path: '/resorts', target: null }
	];
	let step = $state(0);
	const cur = $derived(STEPS[step]);
	const spot = $derived(cur.target !== null);
	const snap = $derived(snapshot.data);
	const R = $derived(region.current);

	$effect(() => etas.ensure(location.point));
	const eta = $derived(etas.get(location.point));
	const nearest = $derived(
		RESORTS.map((r) => ({ r, t: eta?.resorts?.[r.id] ?? null }))
			.filter((x) => x.t)
			.sort((a, b) => a.t!.minutes - b.t!.minutes)[0] ?? null
	);
	const avy = $derived(snap?.avalanche?.find((z) => z.name === R.avalanche) ?? null);
	const alerts = $derived(snap ? roadAlerts(snap, R) : []);
	const camCount = $derived(snap?.cameras.filter((c) => R.corridorIds.includes(c.corridorId)).length ?? 0);

	const hm = (m: number) =>
		m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
	const DANGER = ['#50B848', '#FFF200', '#F7941E', '#ED1C24', '#231F20'];

	let topics = $state<Topic[]>(['roads', 'storm']);
	const toggle = (t: Topic) => (topics = topics.includes(t) ? topics.filter((x) => x !== t) : [...topics, t]);

	function next() {
		if (step < STEPS.length - 1) step++;
		else done();
	}
	function done() {
		onboarding.finish();
		if (page.url.pathname === '/') goto('/resorts');
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') done();
		if (e.key === 'ArrowRight') next();
		if (e.key === 'ArrowLeft' && step > 0) step--;
	}

	// ---- Spotlight ----
	type Hole = { x: number; y: number; w: number; h: number; r: number };
	let holes = $state<Hole[]>([]);
	let card = $state<HTMLElement | null>(null);
	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function holeOf(el: HTMLElement, pad: number, clipTop: number, clipBottom: number): Hole | null {
		const b = el.getBoundingClientRect();
		const top = Math.max(b.top - pad, clipTop);
		const bottom = Math.min(b.bottom + pad, clipBottom);
		if (bottom - top < 24 || b.width === 0) return null;
		const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
		return { x: b.left - pad, y: top, w: b.width + pad * 2, h: bottom - top, r: r ? r + pad : 14 };
	}

	// Each step: go to its tab, wait for its feature to render, scroll it under the top
	// bar, then keep the holes on it every frame (it moves while the page scrolls or
	// data loads).
	$effect(() => {
		const s = cur;
		let alive = true;
		let raf = 0;
		holes = [];
		(async () => {
			if (untrack(() => page.url.pathname) !== s.path) {
				// Keep focus in the tour card; scroll is set below.
				await goto(s.path, { reset: false });
				scrollTo({ top: 0 });
			}
			if (!alive || !s.target) return;
			let target: HTMLElement | null = null;
			for (let i = 0; i < 50 && alive && !target; i++) {
				target = document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`);
				if (!target) await new Promise((r) => setTimeout(r, 100));
			}
			const headerBottom = () => document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
			if (target) {
				const y = target.getBoundingClientRect().top + scrollY - headerBottom() - 12;
				scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'auto' : 'smooth' });
			}
			const tab = [
				...document.querySelectorAll<HTMLElement>(`nav[aria-label="Main"] a[href="${s.path}"]`)
			].find((a) => a.getClientRects().length > 0);
			let last = '';
			const frame = () => {
				if (!alive) return;
				const c = card?.getBoundingClientRect();
				const out: Hole[] = [];
				if (target) {
					const t = target.getBoundingClientRect();
					// Stop the hole above the card when they'd overlap (phones), never under it.
					const overlaps = c && t.left < c.right && t.right > c.left;
					const h = holeOf(target, 6, headerBottom() + 4, overlaps ? c.top - 12 : innerHeight - 8);
					if (h) out.push(h);
				}
				if (tab) {
					const h = holeOf(tab, 3, 0, innerHeight);
					if (h) out.push(h);
				}
				const k = JSON.stringify(out.map((h) => [h.x, h.y, h.w, h.h].map(Math.round)));
				if (k !== last) {
					last = k;
					holes = out;
				}
				raf = requestAnimationFrame(frame);
			};
			frame();
		})();
		return () => {
			alive = false;
			cancelAnimationFrame(raf);
		};
	});

	$effect(() => {
		void step;
		card?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
	});

	// Copy for the four tab steps, each with one live fact.
	const copy = $derived(
		{
			resorts: {
				title: 'Heading to the hill?',
				text: 'Every Utah ski area by drive time from you, with lifts, runs, new snow and the road to get there. Tap a time to start navigation.'
			},
			backcountry: {
				title: 'The morning report',
				text: "Today's avalanche danger from the Utah Avalanche Center, what the snow stations saw overnight, mountain weather and first light."
			},
			roads: {
				title: 'Know before you drive',
				text: `Closures, chain laws and delays from UDOT for the ${R.corridorIds.length} canyon and access roads near you, on a live map. Refreshed every 2 minutes.`
			},
			cameras: {
				title: 'See it for yourself',
				text: `${camCount || 'Every'} UDOT camera${camCount === 1 ? '' : 's'} on your roads and at the resorts, refreshed every minute. Star the ones you check most.`
			}
		}[cur.target ?? 'resorts']!
	);
</script>

<svelte:window onkeydown={key} />

<!-- Dim layer with cut-outs over the live page. Clicks on it do nothing: the tour
     moves with its own buttons. -->
<svg class="fixed inset-0 z-[60] h-full w-full" aria-hidden="true">
	<defs>
		<mask id="ob-holes">
			<rect width="100%" height="100%" fill="white" />
			{#each holes as h, i (i)}<rect x={h.x} y={h.y} width={h.w} height={h.h} rx={h.r} fill="black" />{/each}
		</mask>
	</defs>
	<rect
		width="100%"
		height="100%"
		fill="rgb(3 7 18 / {spot ? 0.66 : 0.5})"
		mask="url(#ob-holes)"
		class="dim"
	/>
	{#each holes as h, i (i)}
		<rect
			x={h.x}
			y={h.y}
			width={h.w}
			height={h.h}
			rx={h.r}
			fill="none"
			stroke="#9cc4ff"
			stroke-width="2.5"
			class="ring"
		/>
	{/each}
</svg>

{#if spot}
	<!-- Compact card for the tab steps, so the spotlighted feature stays in view. -->
	<div
		bind:this={card}
		role="dialog"
		aria-modal="true"
		aria-labelledby="ob-title"
		aria-describedby="ob-text"
		class="card-in fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-[61] mx-auto max-w-md rounded-[28px] bg-gradient-to-b from-[#0b1c3d] to-[#071226] px-5 pt-4 pb-4 text-white shadow-[0_20px_60px_-10px_rgb(0_0_0_/_0.7)] ring-1 ring-white/10 lg:inset-x-auto lg:right-8 lg:bottom-8 lg:w-[400px]"
	>
		<div class="flex items-center justify-between">
			<div class="flex gap-1.5" aria-label="Step {step + 1} of {STEPS.length}: {cur.name}">
				{#each STEPS as s, i (s.name)}
					<span
						class="h-1.5 rounded-full transition-all duration-300 {i === step
							? 'w-6 bg-white'
							: i < step
								? 'w-1.5 bg-white/70'
								: 'w-1.5 bg-white/25'}"
					></span>
				{/each}
			</div>
			<button
				class="-mr-2 rounded-full px-3 py-1.5 text-[14px] font-semibold text-white/60 hover:text-white"
				onclick={done}
			>
				Skip
			</button>
		</div>
		{#key step}
			<div class="step mt-4">
				<p class="eyebrow">{cur.name} · {step} of 4</p>
				<h2 id="ob-title" class="tight mt-1.5 text-[24px] leading-[28px] font-extrabold">{copy.title}</h2>
				<p id="ob-text" class="mt-1.5 text-[15px] leading-[21px] text-white/75">{copy.text}</p>
				<div class="mt-3 text-[14px]">
					{#if cur.target === 'resorts'}
						{#if nearest}
							<p class="fact">
								<span>Closest: <b>{nearest.r.name}</b></span><b class="nums">{hm(nearest.t!.minutes)}</b>
							</p>
						{:else if location.point}<p class="fact text-white/60">Working out drive times…</p>{/if}
					{:else if cur.target === 'backcountry'}
						{#if avy && avy.level >= 1}
							<p class="fact">
								<span class="flex items-center gap-2.5">
									<span
										class="nums flex size-7 items-center justify-center rounded-lg text-[15px] font-extrabold"
										style="background:{DANGER[avy.level - 1]};color:{avy.level >= 4 ? '#fff' : '#111'}"
									>
										{avy.level}
									</span>
									<span><b class="capitalize">{avy.danger}</b> today · {avy.name}</span>
								</span>
							</p>
						{/if}
					{:else if cur.target === 'roads'}
						{#if alerts.length}
							{@const a = alerts[0]}
							<p class="fact">
								<span class="flex min-w-0 items-center gap-2.5">
									<span
										class="size-2.5 shrink-0 rounded-full"
										style="background:{STATUS_META[a.status].color}"
									></span>
									<span class="truncate"><b>{a.name}</b>: {STATUS_META[a.status].word}</span>
								</span>
								{#if alerts.length > 1}<span class="shrink-0 text-white/60">+{alerts.length - 1}</span>{/if}
							</p>
						{:else if snap}
							<p class="fact">No closures, chain laws or delays near you right now.</p>
						{/if}
					{/if}
				</div>
			</div>
		{/key}
		<div class="mt-5 flex items-center gap-3">
			{#if step > 0}
				<button
					class="h-12 rounded-full px-5 text-[16px] font-semibold text-white/70 hover:text-white"
					onclick={() => step--}
				>
					Back
				</button>
			{/if}
			<button
				class="ml-auto h-12 rounded-full bg-white px-7 text-[16px] font-bold text-[#0b1c3d] active:scale-[0.98]"
				data-autofocus={step > 0 && step < STEPS.length - 1 ? true : undefined}
				onclick={next}
			>
				{step === 0 && !location.point ? 'Not now' : step === STEPS.length - 1 ? 'Start exploring' : 'Next'}
			</button>
		</div>
	</div>
{:else}
	<div class="pointer-events-none fixed inset-0 z-[61] flex items-end justify-center sm:items-center sm:p-6">
		<div
			bind:this={card}
			role="dialog"
			aria-modal="true"
			aria-labelledby="ob-title"
			class="sheet pointer-events-auto relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-gradient-to-b from-[#0b1c3d] to-[#071226] px-6 pt-5 pb-[calc(24px+env(safe-area-inset-bottom))] text-white shadow-[0_-20px_60px_-10px_rgb(0_0_0_/_0.6)] sm:rounded-[32px] sm:pb-6"
		>
			<div class="flex items-center justify-between">
				<div class="flex gap-1.5" aria-label="Step {step + 1} of {STEPS.length}: {cur.name}">
					{#each STEPS as s, i (s.name)}
						<span
							class="h-1.5 rounded-full transition-all duration-300 {i === step
								? 'w-6 bg-white'
								: i < step
									? 'w-1.5 bg-white/70'
									: 'w-1.5 bg-white/25'}"
						></span>
					{/each}
				</div>
				<button
					class="-mr-2 rounded-full px-3 py-1.5 text-[14px] font-semibold text-white/60 hover:text-white"
					onclick={done}
				>
					Skip
				</button>
			</div>
			{#key step}
				<div class="step mt-6">
					{#if step === 0}
						<img src="/icons/icon-192.png" alt="" class="size-16 rounded-[18px] shadow-lg" />
						<h2 id="ob-title" class="tight mt-5 text-[30px] leading-[34px] font-extrabold">
							Your mountains,<br /><span class="text-[#9cc4ff]">live.</span>
						</h2>
						<p class="mt-3 text-[16px] leading-[23px] text-white/75">
							Canyon roads, ski areas, backcountry and cameras for where you are. Share your location and
							every drive time, road and snow total is yours.
						</p>
						<div class="mt-6 rounded-3xl bg-white/[0.07] p-4 ring-1 ring-white/10">
							{#if location.exact || location.manual}
								<p class="flex items-center gap-3 text-[16px] font-semibold">
									<span
										class="flex size-9 items-center justify-center rounded-full bg-[#34d399]/20 text-[#6ee7b7]"
									>
										✓
									</span>
									<span>
										{location.label}
										<span class="block text-[13px] font-normal text-white/60">{R.name} region</span>
									</span>
								</p>
							{:else if location.state === 'locating'}
								<p class="text-[15px] text-white/75">Finding you…</p>
							{:else if location.state === 'denied'}
								<p class="text-[15px] leading-[21px] text-white/75">
									Location is off for this site. You can pick a town from the location button at the top any
									time.
								</p>
							{:else}
								<button
									data-autofocus
									class="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[16px] font-bold text-[#0b1c3d] active:scale-[0.98]"
									onclick={() => location.detect()}
								>
									<svg viewBox="0 0 24 24" class="size-[18px]" fill="currentColor" aria-hidden="true">
										<path
											d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"
										/>
									</svg>
									Use my location
								</button>
								<p class="mt-2.5 text-center text-[12px] text-white/50">
									Rounded to about 100 m and only used for drive times. Never stored.
								</p>
							{/if}
						</div>
					{:else}
						<p class="eyebrow">Stay in the loop</p>
						<h2 id="ob-title" class="tight mt-2 text-[28px] leading-[32px] font-extrabold">
							We'll tell you first
						</h2>
						<p class="mt-2 text-[15px] leading-[22px] text-white/70">
							A heads-up when a road near you closes or gets chain laws, and when a big storm is on the way.
						</p>
						<div class="mt-5 space-y-2">
							{#each [['roads', 'Road updates', 'Closures, chain laws and delays near you'], ['storm', 'Storm watch', `12″+ of snow forecast for ${R.name}`]] as [t, label, sub] (t)}
								<label
									class="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10"
								>
									<span>
										<b class="block">{label}</b><span class="text-[13px] text-white/60">{sub}</span>
									</span>
									<input
										type="checkbox"
										class="switch"
										checked={topics.includes(t as Topic)}
										onchange={() => toggle(t as Topic)}
										disabled={push.state === 'on' || push.state === 'unsupported'}
									/>
								</label>
							{/each}
						</div>
						{#if push.state === 'on'}
							<p class="mt-3 text-center text-[14px] font-semibold text-[#6ee7b7]">✓ Notifications are on</p>
						{:else if push.state === 'unsupported'}
							<p class="mt-3 text-[13px] leading-[19px] text-white/60">
								{install.ios
									? 'On iPhone, notifications work once UT Roads is on your Home Screen — add it below, open it from there, and turn them on in About.'
									: "This browser doesn't support notifications."}
							</p>
						{:else if push.state === 'denied'}
							<p class="mt-3 text-[13px] text-white/60">
								Notifications are blocked for this site in your browser settings.
							</p>
						{:else}
							<button
								data-autofocus
								class="mt-3 h-12 w-full rounded-full bg-white/12 text-[16px] font-bold ring-1 ring-white/25 hover:bg-white/18 disabled:opacity-50"
								disabled={!topics.length || push.state === 'working'}
								onclick={() => push.enable(topics)}
							>
								{push.state === 'working' ? 'Turning on…' : 'Turn on notifications'}
							</button>
							{#if push.error}<p class="mt-2 text-center text-[13px] text-[#fca5a5]">{push.error}</p>{/if}
						{/if}

						<!-- Add to home screen -->
						<div class="mt-5 rounded-3xl bg-white/[0.07] p-4 ring-1 ring-white/10">
							{#if install.installed}
								<p class="text-[15px] font-semibold">✓ UT Roads is on your home screen</p>
							{:else if install.canPrompt}
								<p class="text-[15px] font-semibold">Use it like an app</p>
								<p class="mt-1 text-[13px] text-white/60">
									Full screen, one tap away, until it's in the app stores.
								</p>
								<button
									class="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[16px] font-bold text-[#0b1c3d] active:scale-[0.98]"
									onclick={() => install.prompt()}
								>
									<img src="/icons/icon-192.png" alt="" class="size-6 rounded-md" /> Add to Home Screen
								</button>
							{:else if install.ios}
								<p class="text-[15px] font-semibold">Use it like an app</p>
								<p class="mt-2 flex items-center gap-2 text-[14px] text-white/75">
									Tap
									<span
										class="inline-flex size-8 items-center justify-center rounded-lg bg-white/10"
										aria-label="Share"
									>
										<svg
											viewBox="0 0 24 24"
											class="size-[18px]"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
											aria-hidden="true"
										>
											<path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9" />
										</svg>
									</span>
									then <b>Add to Home Screen</b>.
								</p>
							{:else}
								<p class="text-[14px] text-white/70">
									Use your browser's menu → <b>Install</b> or <b>Add to Home screen</b> to use UT Roads like an
									app.
								</p>
							{/if}
						</div>
					{/if}
				</div>
			{/key}
			<div class="mt-5 flex items-center gap-3">
				{#if step > 0}
					<button
						class="h-12 rounded-full px-5 text-[16px] font-semibold text-white/70 hover:text-white"
						onclick={() => step--}
					>
						Back
					</button>
				{/if}
				<button
					class="ml-auto h-12 rounded-full bg-white px-7 text-[16px] font-bold text-[#0b1c3d] active:scale-[0.98]"
					data-autofocus={step > 0 && step < STEPS.length - 1 ? true : undefined}
					onclick={next}
				>
					{step === 0 && !location.point ? 'Not now' : step === STEPS.length - 1 ? 'Start exploring' : 'Next'}
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.sheet {
		animation: rise 380ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.step {
		animation: fade 260ms ease;
	}
	.card-in {
		animation: rise 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.dim {
		animation: dim 300ms ease;
	}
	.ring {
		animation: ring 1.8s ease-in-out infinite;
	}
	@keyframes dim {
		from {
			opacity: 0;
		}
	}
	@keyframes ring {
		50% {
			stroke-opacity: 0.35;
		}
	}
	.fact {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		border-radius: 16px;
		background: rgb(255 255 255 / 0.07);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.1);
		padding: 10px 14px;
	}
	.eyebrow {
		font-size: 13px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #9cc4ff;
	}
	@keyframes rise {
		from {
			transform: translateY(40px);
			opacity: 0;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
			transform: translateX(12px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet,
		.step,
		.card-in,
		.dim,
		.ring {
			animation: none;
		}
	}
	.switch {
		appearance: none;
		width: 46px;
		height: 28px;
		flex-shrink: 0;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.2);
		position: relative;
		transition: background 150ms;
		cursor: pointer;
	}
	.switch::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 22px;
		height: 22px;
		border-radius: 999px;
		background: #fff;
		transition: transform 150ms;
	}
	.switch:checked {
		background: #34d399;
	}
	.switch:checked::after {
		transform: translateX(18px);
	}
	.switch:focus-visible {
		outline: 2px solid #9cc4ff;
		outline-offset: 2px;
	}
	.switch:disabled {
		opacity: 0.6;
	}
</style>
