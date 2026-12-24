<script lang="ts">
	// Statewide snow report table: resort-reported base, lifts and runs (Ski Utah)
	// and the NWS 3-day snow forecast. Open resorts first, then upcoming / closed.
	import { RESORTS } from '#lib/resorts.ts';
	import { reportFor, snow3d } from '#lib/resort-report.ts';
	import type { Snapshot } from '#lib/shared/types.ts';

	let { snap }: { snap: Snapshot } = $props();

	type Key = 'name' | 'base' | 'lifts' | 'runs' | 'new48' | 'f3';
	let key = $state<Key>('name');
	let desc = $state(false);
	function sortBy(k: Key) {
		if (key === k) desc = !desc;
		else {
			key = k;
			desc = k !== 'name';
		}
	}
	const rows = $derived(
		RESORTS.map((r) => ({ r, rep: reportFor(snap, r.id), f3: snow3d(snap, r.id) })).filter((x) => x.rep)
	);
	const val = (x: (typeof rows)[number], k: Key): number | string =>
		k === 'name'
			? x.r.name
			: k === 'base'
				? (x.rep!.baseIn ?? -1)
				: k === 'lifts'
					? (x.rep!.lifts?.open ?? -1)
					: k === 'runs'
						? (x.rep!.runs?.open ?? -1)
						: k === 'new48'
							? (x.rep!.new48In ?? -1)
							: (x.f3 ?? -1);
	const sorted = (xs: typeof rows) =>
		[...xs].sort((a, b) => {
			const va = val(a, key),
				vb = val(b, key);
			const c = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number);
			return desc ? -c : c;
		});
	const open = $derived(sorted(rows.filter((x) => x.rep!.status === 'open')));
	const closed = $derived(rows.filter((x) => x.rep!.status !== 'open'));
	const inch = (n: number | null | undefined) => (n == null ? '–' : `${n}″`);
	const COLS: [Key, string, string][] = [
		['base', 'Base', ''],
		['lifts', 'Lifts', ''],
		['runs', 'Runs', ''],
		['new48', '48 h', 'max-sm:hidden'],
		['f3', '3-day ❄', '']
	];
</script>

{#if rows.length}
	<section class="mt-7" aria-labelledby="snow-report">
		<div class="flex items-baseline justify-between gap-3">
			<h2 id="snow-report" class="tight text-[22px] font-bold">Snow report</h2>
			<p class="text-[13px] text-ink-3">{open.length} open</p>
		</div>
		{#if open.length}
			<div class="card mt-3 overflow-hidden rounded-3xl">
				<table class="w-full text-[14px]">
					<thead class="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
						<tr>
							<th
								class="py-3 pr-1 pl-4 text-left"
								aria-sort={key === 'name' ? (desc ? 'descending' : 'ascending') : 'none'}
							>
								<button onclick={() => sortBy('name')}>
									Resort{key === 'name' ? (desc ? ' ↓' : ' ↑') : ''}
								</button>
							</th>
							{#each COLS as [k, label, cls] (k)}
								<th
									class="px-1.5 py-3 text-right last:pr-4 {cls}"
									aria-sort={key === k ? (desc ? 'descending' : 'ascending') : 'none'}
								>
									<button onclick={() => sortBy(k)}>{label}{key === k ? (desc ? ' ↓' : ' ↑') : ''}</button>
								</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each open as x (x.r.id)}
							<tr>
								<td class="max-w-0 truncate py-2.5 pr-1 pl-4 font-semibold sm:max-w-none">
									<a href={x.rep!.link} target="_blank" rel="noopener" style="color:var(--brand)">
										{x.r.name}
									</a>
								</td>
								<td class="nums px-1.5 py-2.5 text-right font-semibold">{inch(x.rep!.baseIn)}</td>
								<td class="nums px-1.5 py-2.5 text-right whitespace-nowrap">
									{#if x.rep!.lifts}<b>{x.rep!.lifts.open}</b>{#if x.rep!.lifts.total !== null}<span
												class="text-ink-3"
											>
												/ {x.rep!.lifts.total}
											</span>{/if}{:else}–{/if}
								</td>
								<td class="nums px-1.5 py-2.5 text-right whitespace-nowrap">
									{#if x.rep!.runs}<b>{x.rep!.runs.open}</b>{#if x.rep!.runs.total !== null}<span
												class="text-ink-3"
											>
												/ {x.rep!.runs.total}
											</span>{/if}{:else}–{/if}
								</td>
								<td class="nums px-1.5 py-2.5 text-right max-sm:hidden">{inch(x.rep!.new48In)}</td>
								<td
									class="nums py-2.5 pr-4 pl-1.5 text-right font-semibold"
									style={x.f3 ? 'color:var(--brand)' : ''}
								>
									{inch(x.f3)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}

		{#if closed.length}
			<h3 class="tight mt-5 text-[17px] font-bold">Not open yet</h3>
			<div class="card mt-2 overflow-hidden rounded-3xl">
				<table class="w-full text-[14px]">
					<thead class="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
						<tr>
							<th class="py-3 pl-4 text-left">Resort</th>
							<th class="px-2 py-3 text-right">Projected opening</th>
							<th class="py-3 pr-4 text-right">3-day ❄</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-line">
						{#each closed as x (x.r.id)}
							<tr>
								<td class="py-2.5 pl-4 font-semibold">
									<a href={x.rep!.link} target="_blank" rel="noopener" style="color:var(--brand)">
										{x.r.name}
									</a>
								</td>
								<td class="px-2 py-2.5 text-right">
									{x.rep!.opening ?? (x.rep!.status === 'closed' ? 'Closed this season' : 'TBA')}
								</td>
								<td
									class="nums py-2.5 pr-4 text-right font-semibold"
									style={x.f3 ? 'color:var(--brand)' : ''}
								>
									{inch(x.f3)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
		<p class="mt-2 text-[12px] leading-[16px] text-ink-3">
			Base, lifts, runs and 48 h are reported by each resort through the
			<a class="underline" href="https://www.skiutah.com/snowreport" target="_blank" rel="noopener">
				Ski Utah snow report
			</a>; 3-day ❄ is the National Weather Service snowfall forecast for today and the next two days.
		</p>
	</section>
{/if}
