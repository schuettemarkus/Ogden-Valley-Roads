// The viewer's location, kept on this device only (never sent anywhere).
// Auto-detected via the browser/OS, or picked manually from nearby towns.

export interface Place {
	id: string;
	name: string;
	lat: number;
	lon: number;
}

/** Town centres (OpenStreetMap). Used only to label a location and as manual choices. */
export const PLACES: Place[] = [
	{ id: 'ogden', name: 'Ogden', lat: 41.223, lon: -111.9738 },
	{ id: 'north-ogden', name: 'North Ogden', lat: 41.3072, lon: -111.9602 },
	{ id: 'huntsville', name: 'Huntsville', lat: 41.2602, lon: -111.7697 },
	{ id: 'eden', name: 'Eden', lat: 41.3016, lon: -111.8233 },
	{ id: 'liberty', name: 'Liberty', lat: 41.3327, lon: -111.8644 },
	{ id: 'mountain-green', name: 'Mountain Green', lat: 41.143, lon: -111.7911 },
	{ id: 'morgan', name: 'Morgan', lat: 41.036, lon: -111.6766 },
	{ id: 'layton', name: 'Layton', lat: 41.0602, lon: -111.9711 },
	{ id: 'salt-lake-city', name: 'Salt Lake City', lat: 40.7608, lon: -111.891 }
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
			if (this.manual) return;
		}
		this.detect();
	}

	detect() {
		if (!('geolocation' in navigator)) {
			this.state = 'unavailable';
			return;
		}
		this.state = 'locating';
		navigator.geolocation.getCurrentPosition(
			(p) => {
				this.coords = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy };
				this.manual = null;
				this.state = 'ok';
				this.#save({ mode: 'auto' });
			},
			(e) => (this.state = e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable'),
			{ enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 }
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
