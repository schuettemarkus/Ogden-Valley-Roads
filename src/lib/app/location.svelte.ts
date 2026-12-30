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
	P('smithfield', 'Smithfield', 41.8383, -111.8327, 'logan'),
	P('truckee', 'Truckee', 39.328, -120.183, 'tahoe-north'),
	P('tahoe-city', 'Tahoe City', 39.1677, -120.1452, 'tahoe-north'),
	P('olympic-valley', 'Olympic Valley', 39.1971, -120.2357, 'tahoe-north'),
	P('kings-beach', 'Kings Beach', 39.2377, -120.0266, 'tahoe-north'),
	P('incline-village', 'Incline Village', 39.2513, -119.973, 'tahoe-north'),
	P('reno', 'Reno', 39.5296, -119.8138, 'tahoe-north'),
	P('south-lake-tahoe', 'South Lake Tahoe', 38.9332, -119.9844, 'tahoe-south'),
	P('stateline', 'Stateline', 38.9599, -119.9407, 'tahoe-south'),
	P('meyers', 'Meyers', 38.8566, -120.0135, 'tahoe-south'),
	P('carson-city', 'Carson City', 39.1638, -119.7674, 'tahoe-south'),
	P('vancouver', 'Vancouver', 49.2827, -123.1207, 'north-shore'),
	P('north-vancouver', 'North Vancouver', 49.32, -123.0724, 'north-shore'),
	P('west-vancouver', 'West Vancouver', 49.3286, -123.1602, 'north-shore'),
	P('burnaby', 'Burnaby', 49.2488, -122.9805, 'north-shore'),
	P('richmond-bc', 'Richmond', 49.1666, -123.1336, 'north-shore')
];

function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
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
/** A town picked by hand counts for this visit only; each new visit starts from GPS. */
const SESSION_KEY = 'ovroads:location:session:v1';
/** Last GPS fix, rounded to ~100 m, so the next open can show drive times before GPS answers. */
const FIX_KEY = 'ovroads:fix:v1';
const FIX_MAX_AGE = 12 * 3600_000;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
type Stored = { mode: 'auto' } | { mode: 'manual'; placeId: string };

const read = (store: Storage, key: string): Stored | null => {
	try {
		return JSON.parse(store.getItem(key) ?? 'null');
	} catch {
		return null;
	}
};
const placeOf = (v: Stored | null) =>
	v?.mode === 'manual' ? (PLACES.find((p) => p.id === v.placeId) ?? null) : null;

class LocationStore {
	coords = $state<{ lat: number; lon: number; accuracy: number } | null>(null);
	/** Town picked by hand this visit. */
	manual = $state<Place | null>(null);
	/** Last town picked on an earlier visit: used only while GPS gives no fix. */
	fallback = $state<Place | null>(null);
	state = $state<'idle' | 'locating' | 'ok' | 'denied' | 'unavailable'>('idle');
	#started = false;

	/** Where we are: a town picked this visit, else your exact position, else your last town. */
	get point(): { lat: number; lon: number } | null {
		return this.manual ?? this.coords ?? this.fallback;
	}
	/** True when drive times come from your device's position rather than a town centre. */
	get exact(): boolean {
		return !this.manual && !!this.coords;
	}
	get label(): string | null {
		if (this.manual) return this.manual.name;
		if (!this.coords) return this.fallback?.name ?? null;
		const n = nearestPlace(this.coords);
		return n.km < 6 ? `Near ${n.place.name}` : `${Math.round(n.km * 0.621)} mi from ${n.place.name}`;
	}

	/** Just the town name, for tight spaces. */
	get short(): string | null {
		if (this.manual) return this.manual.name;
		if (!this.coords) return this.fallback?.name ?? null;
		return nearestPlace(this.coords).place.name;
	}

	/** `deferPrompt`: don't trigger the browser's location prompt unless permission is already granted. */
	start(deferPrompt = false) {
		if (this.#started) return;
		this.#started = true;
		try {
			this.manual = placeOf(read(sessionStorage, SESSION_KEY));
		} catch {
			/* ignore */
		}
		try {
			this.fallback = placeOf(read(localStorage, KEY));
		} catch {
			/* ignore */
		}
		// Start from the last fix (if recent) so drive times show at once; GPS refines it.
		if (!this.manual) {
			try {
				const f = JSON.parse(localStorage.getItem(FIX_KEY) ?? 'null');
				if (f && Date.now() - f.at < FIX_MAX_AGE) this.coords = { lat: f.lat, lon: f.lon, accuracy: 100 };
			} catch {
				/* ignore */
			}
		}
		// Look for your exact position on open (unless you picked a town this visit). A
		// first-time visitor gets the permission prompt from onboarding instead, so it
		// arrives with an explanation rather than out of nowhere on page load.
		if (!this.manual) {
			if (deferPrompt) {
				navigator.permissions
					?.query({ name: 'geolocation' })
					.then((p) => p.state === 'granted' && this.detect())
					.catch(() => {});
			} else this.detect();
		}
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
		if (!quiet && !this.coords) this.state = 'locating';
		const geo = navigator.geolocation;
		let precise = false;
		const ok = (p: GeolocationPosition, isPrecise: boolean) => {
			if (precise && !isPrecise) return; // a late rough fix never overrides a precise one
			if (isPrecise) precise = true;
			this.coords = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy };
			this.manual = null;
			this.state = 'ok';
			this.#save(sessionStorage, SESSION_KEY, null);
			try {
				localStorage.setItem(
					FIX_KEY,
					JSON.stringify({ lat: r3(p.coords.latitude), lon: r3(p.coords.longitude), at: Date.now() })
				);
			} catch {
				/* ignore */
			}
		};
		// A quick rough fix (cached / network) first, then the precise GPS one.
		if (!quiet)
			geo.getCurrentPosition(
				(p) => ok(p, false),
				() => {},
				{ enableHighAccuracy: false, timeout: 4_000, maximumAge: 10 * 60_000 }
			);
		geo.getCurrentPosition(
			(p) => ok(p, true),
			(e) => {
				if (!quiet && !this.coords) this.state = e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable';
				if (e.code === e.PERMISSION_DENIED) {
					this.coords = null;
					this.state = 'denied';
					try {
						localStorage.removeItem(FIX_KEY);
					} catch {
						/* ignore */
					}
				}
			},
			{ enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
		);
	}

	choose(placeId: string) {
		this.manual = PLACES.find((p) => p.id === placeId) ?? null;
		if (!this.manual) return;
		this.fallback = this.manual;
		const v: Stored = { mode: 'manual', placeId };
		this.#save(sessionStorage, SESSION_KEY, v);
		this.#save(localStorage, KEY, v);
	}

	#save(store: Storage, key: string, v: Stored | null) {
		try {
			if (v) store.setItem(key, JSON.stringify(v));
			else store.removeItem(key);
		} catch {
			/* ignore */
		}
	}
}

export const location = new LocationStore();
