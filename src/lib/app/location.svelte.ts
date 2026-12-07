// The viewer's location, kept on this device only (never sent anywhere).
// Auto-detected via the browser/OS, or picked manually from nearby towns.

import type { RegionId } from '#lib/regions.ts';

export interface Place {
	id: string;
	name: string;
	lat: number;
	lon: number;
	region: RegionId;
}

const P = (id: string, name: string, lat: number, lon: number, region: RegionId): Place => ({
	id,
	name,
	lat,
	lon,
	region
});

/** Town centres (OpenStreetMap). Used to label a location, pick its region, and as manual choices. */
export const PLACES: Place[] = [
	P('ogden', 'Ogden', 41.223, -111.9738, 'ogden-valley'),
	P('north-ogden', 'North Ogden', 41.3072, -111.9602, 'ogden-valley'),
	P('huntsville', 'Huntsville', 41.2602, -111.7697, 'ogden-valley'),
	P('eden', 'Eden', 41.3016, -111.8233, 'ogden-valley'),
	P('liberty', 'Liberty', 41.3327, -111.8644, 'ogden-valley'),
	P('mountain-green', 'Mountain Green', 41.143, -111.7911, 'ogden-valley'),
	P('morgan', 'Morgan', 41.036, -111.6766, 'ogden-valley'),
	P('layton', 'Layton', 41.0602, -111.9711, 'ogden-valley'),
	P('salt-lake-city', 'Salt Lake City', 40.7608, -111.891, 'salt-lake'),
	P('bountiful', 'Bountiful', 40.8894, -111.8808, 'salt-lake'),
	P('holladay', 'Holladay', 40.6688, -111.8247, 'salt-lake'),
	P('cottonwood-heights', 'Cottonwood Heights', 40.6197, -111.8102, 'salt-lake'),
	P('sandy', 'Sandy', 40.5649, -111.8389, 'salt-lake'),
	P('draper', 'Draper', 40.5247, -111.8638, 'salt-lake'),
	P('park-city', 'Park City', 40.6461, -111.498, 'park-city'),
	P('kimball-junction', 'Kimball Junction', 40.723, -111.543, 'park-city'),
	P('heber-city', 'Heber City', 40.5069, -111.4133, 'park-city'),
	P('kamas', 'Kamas', 40.643, -111.2805, 'park-city'),
	P('lehi', 'Lehi', 40.3916, -111.8508, 'provo'),
	P('american-fork', 'American Fork', 40.3769, -111.7958, 'provo'),
	P('orem', 'Orem', 40.2969, -111.6946, 'provo'),
	P('provo', 'Provo', 40.2338, -111.6585, 'provo'),
	P('brigham-city', 'Brigham City', 41.5102, -112.0155, 'logan'),
	P('logan', 'Logan', 41.737, -111.8338, 'logan'),
	P('smithfield', 'Smithfield', 41.8383, -111.8327, 'logan')
];

export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
	const R = 6371;
	const dLat = ((b.lat - a.lat) * Math.PI) / 180;
	const dLon = ((b.lon - a.lon) * Math.PI) / 180;
	const s =
		Math.sin(dLat / 2) ** 2 +
		Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
	return 2 * R * Math.asin(Math.sqrt(s));
}

export function nearestPlace(p: { lat: number; lon: number }): { place: Place; km: number } {
	return PLACES.map((place) => ({ place, km: km(p, place) })).sort((a, b) => a.km - b.km)[0];
}

const KEY = 'ovroads:location:v1';
type Stored = { mode: 'auto' } | { mode: 'manual'; placeId: string };

class LocationStore {
	coords = $state<{ lat: number; lon: number; accuracy: number } | null>(null);
	manual = $state<Place | null>(null);
	state = $state<'idle' | 'locating' | 'ok' | 'denied' | 'unavailable'>('idle');
	#started = false;

	/** Where we are, whichever way it was set. */
	get point(): { lat: number; lon: number } | null {
		return this.manual ?? this.coords;
	}
	get label(): string | null {
		if (this.manual) return this.manual.name;
		if (!this.coords) return null;
		const n = nearestPlace(this.coords);
		return n.km < 6 ? n.place.name : `${Math.round(n.km * 0.621)} mi from ${n.place.name}`;
	}

	start() {
		if (this.#started) return;
		this.#started = true;
		let saved: Stored | null = null;
		try {
			saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		} catch {
			/* ignore */
		}
		if (saved?.mode === 'manual') {
			this.manual = PLACES.find((p) => p.id === saved.placeId) ?? null;
		}
		if (!this.manual) this.detect();
		// Following your location: refresh it when the app comes back to the foreground
		// and every 5 minutes, so drive times update as you move. Moves under ~100 m
		// round to the same point and don't trigger a new routing request.
		const refresh = () => {
			if (!this.manual && this.state === 'ok' && document.visibilityState === 'visible') this.detect(true);
		};
		document.addEventListener('visibilitychange', refresh);
		setInterval(refresh, 5 * 60_000);
	}

	/** `quiet`: a background refresh — keep showing the last position while it runs. */
	detect(quiet = false) {
		if (!('geolocation' in navigator)) {
			this.state = 'unavailable';
			return;
		}
		if (!quiet) this.state = 'locating';
		navigator.geolocation.getCurrentPosition(
			(p) => {
				this.coords = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy };
				this.manual = null;
				this.state = 'ok';
				this.#save({ mode: 'auto' });
			},
			(e) => {
				if (!quiet) this.state = e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable';
			},
			{ enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 }
		);
	}

	choose(placeId: string) {
		this.manual = PLACES.find((p) => p.id === placeId) ?? null;
		if (this.manual) this.#save({ mode: 'manual', placeId });
	}

	#save(v: Stored) {
		try {
			localStorage.setItem(KEY, JSON.stringify(v));
		} catch {
			/* ignore */
		}
	}
}

export const location = new LocationStore();
