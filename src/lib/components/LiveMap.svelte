<script lang="ts">
	import 'maplibre-gl/dist/maplibre-gl.css';
	import * as maplibregl from 'maplibre-gl';
	// Bundle MapLibre's tile worker with the app (self-hosted, no CDN).
	import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
	maplibregl.setWorkerUrl(workerUrl);
	import { onMount } from 'svelte';
	import { snapshot } from '#lib/app/snapshot.svelte.ts';
	import { region } from '#lib/app/region.svelte.ts';
	import { toGeo } from '#lib/app/geo.ts';
	import { STATUS_META } from '#lib/app/status-meta.ts';
	import MapSheet from './MapSheet.svelte';
	import type { Status } from '#lib/shared/types.ts';

	let el: HTMLDivElement;
	let map: maplibregl.Map | null = null;
	let ready = $state(false);
	let selected = $state<{ kind: string; id: string | number } | null>(null);
	let locateError = $state<string | null>(null);
	const LAYERS = [
		{
			key: 'events',
			label: 'Closures & events',
			icon: 'M12 3 2.5 20h19L12 3ZM12 10v4.5M12 17.2v.3',
			ids: ['events-line', 'events-point', 'detours']
		},
		{
			key: 'corridors',
			label: 'Road conditions',
			icon: 'M8 3 5 21M16 3l3 18M12 4v2.5M12 10.5v3M12 17.5V20',
			ids: (['CLOSED', 'RESTRICTED', 'DELAYS', 'CAUTION', 'OPEN', 'UNKNOWN'] as Status[]).map(
				(s) => `corr-${s}`
			)
		},
		{
			key: 'cameras',
			label: 'Cameras',
			icon: 'M3 7h3l2-3h8l2 3h3v12H3V7ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
			ids: ['cameras']
		},
		{
			key: 'plows',
			label: 'Snow plows',
			icon: 'M3 15h10V8h4l3 4v3h1M6 18.5a1.5 1.5 0 1 0 0-.01M16 18.5a1.5 1.5 0 1 0 0-.01M3 15l-1 4h3',
			ids: ['plows']
		},
		{ key: 'signs', label: 'Message signs', icon: 'M4 5h16v9H4zM12 14v6M8 20h8', ids: ['signs'] },
		{
			key: 'stations',
			label: 'Weather stations',
			icon: 'M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0Z',
			ids: ['stations', 'stations-label']
		}
	];
	let visible = $state<Record<string, boolean>>({
		events: true,
		corridors: true,
		cameras: true,
		plows: true,
		signs: false,
		stations: false
	});

	// Colorblind-safe: each status also has its own dash pattern (see DESIGN.md).
	const DASH: Record<Status, number[] | null> = {
		CLOSED: null,
		RESTRICTED: [3, 1.2, 0.6, 1.2],
		DELAYS: [3, 1.5],
		CAUTION: [1.4, 1.2],
		OPEN: null,
		UNKNOWN: [1, 1.2]
	};
	const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
	const dark = () =>
		matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light';

	function addArrow(m: maplibregl.Map) {
		const c = document.createElement('canvas');
		c.width = c.height = 48;
		const g = c.getContext('2d')!;
		g.fillStyle = '#ffb547';
		g.strokeStyle = '#111';
		g.lineWidth = 3;
		g.beginPath();
		g.moveTo(24, 4);
		g.lineTo(42, 42);
		g.lineTo(24, 33);
		g.lineTo(6, 42);
		g.closePath();
		g.fill();
		g.stroke();
		m.addImage('plow-arrow', g.getImageData(0, 0, 48, 48), { pixelRatio: 2 });
	}

	function install(m: maplibregl.Map) {
		const s = snapshot.data;
		const geo = s ? toGeo(s) : null;
		const empty = { type: 'FeatureCollection', features: [] } as any;
		for (const k of ['corridors', 'events', 'cameras', 'signs', 'stations', 'plows'] as const) {
			m.addSource(k, { type: 'geojson', data: geo?.[k] ?? empty });
		}
		const surface = css('--surface');
		(Object.keys(DASH) as Status[]).forEach((st) => {
			m.addLayer({
				id: `corr-casing-${st}`,
				type: 'line',
				source: 'corridors',
				filter: ['==', ['get', 'status'], st],
				layout: { 'line-cap': 'round', 'line-join': 'round' },
				paint: { 'line-color': surface, 'line-width': 11 }
			});
		});
		(Object.keys(DASH) as Status[]).forEach((st) => {
			m.addLayer({
				id: `corr-${st}`,
				type: 'line',
				source: 'corridors',
				filter: ['==', ['get', 'status'], st],
				layout: { 'line-cap': DASH[st] ? 'butt' : 'round', 'line-join': 'round' },
				paint: {
					'line-color': css(`--${st.toLowerCase()}`),
					'line-width': st === 'CLOSED' ? 8 : 6,
					...(DASH[st] ? { 'line-dasharray': DASH[st]! } : {})
				}
			});
		});
		m.addLayer({
			id: 'detours',
			type: 'line',
			source: 'events',
			filter: ['==', ['get', 'kind'], 'detour'],
			paint: { 'line-color': css('--text'), 'line-width': 3, 'line-dasharray': [2, 2] }
		});
		m.addLayer({
			id: 'events-line',
			type: 'line',
			source: 'events',
			filter: ['all', ['==', ['get', 'kind'], 'event'], ['==', ['geometry-type'], 'LineString']],
			paint: {
				'line-color': ['case', ['get', 'closure'], css('--closed'), css('--text')],
				'line-width': 4,
				'line-opacity': 0.9
			}
		});
		m.addLayer({
			id: 'events-point',
			type: 'circle',
			source: 'events',
			filter: ['all', ['==', ['get', 'kind'], 'event'], ['==', ['geometry-type'], 'Point']],
			paint: {
				'circle-radius': 9,
				'circle-color': ['case', ['get', 'closure'], css('--closed'), css('--text')],
				'circle-stroke-color': surface,
				'circle-stroke-width': 3
			}
		});
		m.addLayer({
			id: 'cameras',
			type: 'circle',
			source: 'cameras',
			paint: {
				'circle-radius': 7,
				'circle-color': css('--text-2'),
				'circle-stroke-color': surface,
				'circle-stroke-width': 2.5
			}
		});
		m.addLayer({
			id: 'signs',
			type: 'circle',
			source: 'signs',
			paint: {
				'circle-radius': 6,
				'circle-color': ['case', ['get', 'active'], '#ffb547', css('--text-3')],
				'circle-stroke-color': '#111',
				'circle-stroke-width': 2
			}
		});
		m.addLayer({
			id: 'stations',
			type: 'circle',
			source: 'stations',
			paint: {
				'circle-radius': 5,
				'circle-color': surface,
				'circle-stroke-color': css('--text-2'),
				'circle-stroke-width': 2
			}
		});
		m.addLayer({
			id: 'stations-label',
			type: 'symbol',
			source: 'stations',
			layout: {
				'text-field': ['get', 'label'],
				'text-size': 12,
				'text-offset': [0, 1.2],
				'text-font': ['Noto Sans Regular']
			},
			paint: { 'text-color': css('--text'), 'text-halo-color': surface, 'text-halo-width': 1.5 }
		});
		addArrow(m);
		m.addLayer({
			id: 'plows',
			type: 'symbol',
			source: 'plows',
			layout: {
				'icon-image': 'plow-arrow',
				'icon-rotate': ['get', 'heading'],
				'icon-rotation-alignment': 'map',
				'icon-allow-overlap': true
			}
		});
		applyVisibility();
		ready = true;
	}

	function applyVisibility() {
		if (!map) return;
		for (const l of LAYERS) {
			for (const id of l.ids) {
				for (const lid of [id, id.replace('corr-', 'corr-casing-')]) {
					if (map.getLayer(lid))
						map.setLayoutProperty(lid, 'visibility', visible[l.key] ? 'visible' : 'none');
				}
			}
		}
	}

	// Push new snapshots into the map sources.
	$effect(() => {
		const s = snapshot.data;
		if (!ready || !map || !s) return;
		const geo = toGeo(s);
		for (const [k, v] of Object.entries(geo))
			(map.getSource(k) as maplibregl.GeoJSONSource | undefined)?.setData(v as any);
	});
	$effect(() => {
		void JSON.stringify(visible);
		applyVisibility();
	});

	// Re-frame the map whenever the region changes (switcher in the navbar).
	let framed: string | null = null;
	$effect(() => {
		const r = region.current;
		if (!map || framed === r.id) return;
		framed = r.id;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		selected = null;
		map.fitBounds(r.bounds, { padding: 24, duration: reduce ? 0 : 900 });
	});

	onMount(() => {
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		map = new maplibregl.Map({
			container: el,
			style: `https://tiles.openfreemap.org/styles/${dark() ? 'dark' : 'positron'}`,
			bounds: region.current.bounds,
			fitBoundsOptions: { padding: 24 },
			attributionControl: { compact: true },
			fadeDuration: reduce ? 0 : 300
		});
		map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
		// The compact attribution opens itself on load; keep it as the small ⓘ until tapped.
		map.once('load', () =>
			el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
		);
		framed = region.current.id; // the initial view already uses this region's bounds
		map.on('load', () => install(map!));
		const clickable = [
			'events-point',
			'events-line',
			'cameras',
			'signs',
			'stations',
			'plows',
			...(Object.keys(DASH) as Status[]).map((s) => `corr-${s}`)
		];
		map.on('click', (e: maplibregl.MapMouseEvent) => {
			const box: [maplibregl.PointLike, maplibregl.PointLike] = [
				[e.point.x - 10, e.point.y - 10],
				[e.point.x + 10, e.point.y + 10]
			];
			const f = map!.queryRenderedFeatures(box, { layers: clickable.filter((l) => map!.getLayer(l)) })[0];
			selected = f ? { kind: f.properties.kind, id: f.properties.id } : null;
		});
		for (const l of clickable) {
			map.on('mouseenter', l, () => (map!.getCanvas().style.cursor = 'pointer'));
			map.on('mouseleave', l, () => (map!.getCanvas().style.cursor = ''));
		}
		return () => map?.remove();
	});

	let me: maplibregl.Marker | null = null;
	function locate() {
		locateError = null;
		if (!navigator.geolocation) return (locateError = 'Location is not available on this device.');
		navigator.geolocation.getCurrentPosition(
			(p) => {
				const ll: [number, number] = [p.coords.longitude, p.coords.latitude];
				const dot = document.createElement('div');
				dot.className = 'size-4 rounded-full border-[3px] border-white shadow';
				dot.style.background = css('--brand');
				me?.remove();
				me = new maplibregl.Marker({ element: dot }).setLngLat(ll).addTo(map!);
				map!.easeTo({ center: ll, zoom: Math.max(map!.getZoom(), 12) });
			},
			() => (locateError = 'Couldn’t get your location.'),
			{ enableHighAccuracy: true, timeout: 10_000 }
		);
	}
</script>

<div class="relative h-full w-full">
	<div
		bind:this={el}
		class="h-full w-full"
		role="region"
		aria-label="Map of {region.current.name} roads"
	></div>

	<!-- Layer toggles: one compact row of icons, so the map stays the main thing. -->
	<div
		class="glass absolute top-3 left-3 flex gap-0.5 rounded-full p-1 shadow-[var(--shadow)]"
		role="group"
		aria-label="Map layers"
	>
		{#each LAYERS as l (l.key)}
			<button
				class="flex size-9 items-center justify-center rounded-full transition-colors {visible[l.key]
					? 'bg-[color-mix(in_srgb,var(--brand)_16%,transparent)] text-[var(--brand)]'
					: 'text-ink-3 hover:text-ink'}"
				aria-pressed={visible[l.key]}
				aria-label={l.label}
				title={l.label}
				onclick={() => (visible[l.key] = !visible[l.key])}
			>
				<svg
					viewBox="0 0 24 24"
					class="size-[19px]"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d={l.icon} />
				</svg>
			</button>
		{/each}
	</div>

	<button
		class="glass absolute top-[88px] right-[10px] flex size-[30px] items-center justify-center rounded-md shadow-[var(--shadow)]"
		onclick={locate}
		aria-label="Locate me"
		title="Locate me"
	>
		<svg
			viewBox="0 0 24 24"
			class="size-[18px]"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<path d="M12 2v3M12 19v3M2 12h3M19 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" />
		</svg>
	</button>
	{#if locateError}<p
			class="absolute top-[126px] right-3 rounded-xl bg-surface px-3 py-2 text-[13px] shadow"
			role="alert"
		>
			{locateError}
		</p>{/if}

	<details
		class="glass absolute bottom-3 left-3 rounded-2xl px-3 py-1.5 text-[13px] shadow-[var(--shadow-lg)]"
	>
		<summary class="cursor-pointer py-1 font-semibold">Legend</summary>
		<ul class="mt-2 space-y-1.5 pb-1">
			{#each Object.keys(DASH) as st (st)}
				{@const d = DASH[st as Status]}
				<li class="flex items-center gap-2">
					<svg width="36" height="8" aria-hidden="true">
						<line
							x1="2"
							y1="4"
							x2="34"
							y2="4"
							stroke={STATUS_META[st as Status].color}
							stroke-width="5"
							stroke-dasharray={d ? d.map((x) => x * 5).join(' ') : undefined}
						/>
					</svg>
					{STATUS_META[st as Status].word}
				</li>
			{/each}
			<li class="text-ink-3">
				Red marks: closures · dark marks: other UDOT events · grey dots: cameras · arrows: plows
			</li>
		</ul>
	</details>

	{#if selected}<MapSheet {selected} onclose={() => (selected = null)} />{/if}
</div>
