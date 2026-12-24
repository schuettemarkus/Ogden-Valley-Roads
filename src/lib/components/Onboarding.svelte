<script lang="ts">
	// First-visit onboarding: location first (so every step after it shows your own
	// roads, ski areas and snow), then the app's four parts, then notifications and
	// "add to home screen". Every preview uses live data; nothing is a mock-up.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onboarding } from '#lib/app/onboarding.svelte.ts';
	import { location } from '#lib/app/location.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { etas } from '#lib/app/trip.svelte.ts';
	import { push, type Topic } from '#lib/app/push.svelte.ts';
	import { install } from '#lib/app/install.svelte.ts';
	import { RESORTS } from '#lib/resorts.ts';
	import { reportFor, statusWord } from '#lib/resort-report.ts';
	import { roadAlerts } from '#lib/shared/alerts.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';

	const STEPS = ['Location', 'Resorts', 'Backcountry', 'Roads', 'Cameras', 'Stay in the loop'];
	let step = $state(0);
	const snap = $derived(snapshot.data);
	const R = $derived(region.current);

	$effect(() => etas.ensure(location.point));
	const eta = $derived(etas.get(location.point));
	const nearest = $derived(
		RESORTS.map((r) => ({ r, t: eta?.resorts?.[r.id] ?? null }))
			.filter((x) => x.t)
			.sort((a, b) => a.t!.minutes - b.t!.minutes)
			.slice(0, 3)
	);
	const avy = $derived(snap?.avalanche?.find((z) => z.name === R.avalanche) ?? null);
	const alerts = $derived(snap ? roadAlerts(snap, R) : []);
	const roadCount = $derived(R.corridorIds.length);
	const cam = $derived(
		snap?.cameras.find(
			(c) => R.corridorIds.includes(c.corridorId) && c.views[0] && /enabled/i.test(c.views[0].status)
		) ?? null
	);
	const camCount = $derived(snap?.cameras.filter((c) => R.corridorIds.includes(c.corridorId)).length ?? 0);

	const hm = (m: number) =>
		m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`;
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
	let dialog = $state<HTMLElement | null>(null);
	$effect(() => {
		void step;
		dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
	});
</script>

<svelte:window onkeydown={key} />

<div
	class="fixed inset-0 z-[60] flex items-end justify-center bg-[#030712]/55 backdrop-blur-sm sm:items-center sm:p-6"
>
	<div
		bind:this={dialog}
		role="dialog"
		aria-modal="true"
		aria-labelledby="ob-title"
		class="sheet relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-gradient-to-b from-[#0b1c3d] to-[#071226] px-6 pt-5 pb-[calc(24px+env(safe-area-inset-bottom))] text-white shadow-[0_-20px_60px_-10px_rgb(0_0_0_/_0.6)] sm:rounded-[32px] sm:pb-6"
	>
		<!-- Progress -->
		<div class="flex items-center justify-between">
			<div class="flex gap-1.5" aria-label="Step {step + 1} of {STEPS.length}: {STEPS[step]}">
				{#each STEPS as s, i (s)}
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
			<div class="step mt-6 min-h-[360px]">
				{#if step === 0}
					<img src="/icons/icon-192.png" alt="" class="size-16 rounded-[18px] shadow-lg" />
					<h2 id="ob-title" class="tight mt-5 text-[30px] leading-[34px] font-extrabold">
						Your mountains,<br /><span class="text-[#9cc4ff]">live.</span>
					</h2>
					<p class="mt-3 text-[16px] leading-[23px] text-white/75">
						Canyon roads, ski areas, backcountry and cameras for where you are. Share your location and every
						drive time, road and snow total is yours.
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
				{:else if step === 1}
					<p class="eyebrow">Resorts</p>
					<h2 id="ob-title" class="tight mt-2 text-[28px] leading-[32px] font-extrabold">
						Heading to the hill?
					</h2>
					<p class="mt-2 text-[15px] leading-[22px] text-white/70">
						Every Utah ski area ranked by drive time from you, with the resort's lifts and runs and the road
						to get there. Tap the time to start navigation.
					</p>
					<ul class="mt-5 space-y-2">
						{#each nearest as { r, t } (r.id)}
							{@const rep = snap ? reportFor(snap, r.id) : null}
							<li
								class="flex items-center justify-between rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10"
							>
								<span class="min-w-0">
									<span class="block truncate font-bold">{r.name}</span>
									<span class="block text-[13px] text-white/60">{statusWord(rep)}</span>
								</span>
								<span class="nums shrink-0 text-[20px] font-extrabold">{hm(t!.minutes)}</span>
							</li>
						{:else}
							<li
								class="rounded-2xl bg-white/[0.07] px-4 py-3 text-[14px] text-white/60 ring-1 ring-white/10"
							>
								{location.point ? 'Working out drive times…' : 'Share your location to see drive times.'}
							</li>
						{/each}
					</ul>
				{:else if step === 2}
					<p class="eyebrow">Backcountry</p>
					<h2 id="ob-title" class="tight mt-2 text-[28px] leading-[32px] font-extrabold">
						The morning report
					</h2>
					<p class="mt-2 text-[15px] leading-[22px] text-white/70">
						Today's avalanche danger from the Utah Avalanche Center, what the snow stations saw overnight,
						mountain weather and first light — before you skin up.
					</p>
					{#if avy && avy.level >= 1}
						<div class="mt-5 flex items-center gap-4 rounded-3xl bg-white/[0.07] p-4 ring-1 ring-white/10">
							<span
								class="nums flex size-16 shrink-0 items-center justify-center rounded-[20px] text-[32px] font-extrabold"
								style="background:{DANGER[avy.level - 1]};color:{avy.level >= 4 ? '#fff' : '#111'}"
							>
								{avy.level}
							</span>
							<span>
								<span class="block text-[22px] font-extrabold capitalize">{avy.danger}</span>
								<span class="block text-[13px] text-white/60">Avalanche danger · {avy.name} mountains</span>
							</span>
						</div>
					{/if}
				{:else if step === 3}
					<p class="eyebrow">Roads</p>
					<h2 id="ob-title" class="tight mt-2 text-[28px] leading-[32px] font-extrabold">
						Know before you drive
					</h2>
					<p class="mt-2 text-[15px] leading-[22px] text-white/70">
						Closures, chain laws, delays and road conditions from UDOT for the {roadCount} canyon and access roads
						near you — on a live map, refreshed every 2 minutes.
					</p>
					<div class="mt-5 space-y-2">
						{#each alerts.slice(0, 2) as a (a.key)}
							{@const m = STATUS_META[a.status]}
							<p class="flex items-start gap-3 rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10">
								<span class="mt-1 size-2.5 shrink-0 rounded-full" style="background:{m.color}"></span>
								<span class="min-w-0">
									<b>{a.name}: {m.word}</b><span class="line-clamp-1 block text-[13px] text-white/60">
										{a.reason}
									</span>
								</span>
							</p>
						{:else}
							<p class="rounded-2xl bg-white/[0.07] px-4 py-3 text-[15px] ring-1 ring-white/10">
								No closures, chain laws or delays reported near you right now.
							</p>
						{/each}
					</div>
				{:else if step === 4}
					<p class="eyebrow">Cameras</p>
					<h2 id="ob-title" class="tight mt-2 text-[28px] leading-[32px] font-extrabold">
						See it for yourself
					</h2>
					<p class="mt-2 text-[15px] leading-[22px] text-white/70">
						{camCount || 'Every'} UDOT traffic camera{camCount === 1 ? '' : 's'} on your roads, refreshed every
						minute.
					</p>
					{#if cam}
						<figure class="mt-5 overflow-hidden rounded-3xl ring-1 ring-white/10">
							<img
								src={cam.views[0].url.replace(/^http:/, 'https:')}
								alt="Live UDOT camera: {cam.name}"
								class="aspect-video w-full bg-white/5 object-cover"
							/>
							<figcaption class="bg-white/[0.07] px-4 py-2.5 text-[13px] text-white/70">
								{cam.name}
							</figcaption>
						</figure>
					{/if}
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
								<span><b class="block">{label}</b><span class="text-[13px] text-white/60">{sub}</span></span>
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
								Use your browser's menu → <b>Install</b> or <b>Add to Home screen</b> to use UT Roads like an app.
							</p>
						{/if}
					</div>
				{/if}
			</div>
		{/key}

		<div class="mt-6 flex items-center gap-3">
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

<style>
	.sheet {
		animation: rise 380ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.step {
		animation: fade 260ms ease;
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
		.step {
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
