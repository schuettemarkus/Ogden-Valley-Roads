// The region shown on the home screen: picked by hand, or the region of the
// nearest town to the viewer's location. Stored on this device only.
import { DEFAULT_REGION, REGION_BY_ID, type Region, type RegionId } from '#lib/regions.ts';
import { location, nearestPlace } from './location.svelte.ts';

const KEY = 'ovroads:region:v1';
/** A region picked by hand counts for this visit; a new visit follows your location again. */
const SESSION_KEY = 'ovroads:region:session:v1';
/** Beyond this distance from any listed town, a location doesn't pick a region. */
const MAX_KM = 60;

const valid = (v: string | null) => (v && v in REGION_BY_ID ? (v as RegionId) : null);

class RegionStore {
	/** Picked by hand this visit. */
	manual = $state<RegionId | null>(null);
	/** Last region picked on an earlier visit: used only while there's no location. */
	fallback = $state<RegionId | null>(null);

	constructor() {
		try {
			this.manual = valid(sessionStorage.getItem(SESSION_KEY));
			this.fallback = valid(localStorage.getItem(KEY));
		} catch {
			/* ignore */
		}
	}

	/** Region of the nearest town to the viewer, if close enough. */
	get detected(): RegionId | null {
		const p = location.point;
		if (!p) return null;
		const n = nearestPlace(p);
		return n.km <= MAX_KM ? n.place.region : null;
	}
	/** True once a region is chosen or detected; until then the brand reads "UT Roads". */
	get known(): boolean {
		return !!(this.manual ?? this.detected ?? this.fallback);
	}
	get id(): RegionId {
		return this.manual ?? this.detected ?? this.fallback ?? DEFAULT_REGION;
	}
	get current(): Region {
		return REGION_BY_ID[this.id];
	}
	/** Pick a region by hand, or `null` to follow your location again. */
	choose(id: RegionId | null) {
		this.manual = id;
		try {
			if (id) {
				sessionStorage.setItem(SESSION_KEY, id);
				localStorage.setItem(KEY, id);
				this.fallback = id;
			} else sessionStorage.removeItem(SESSION_KEY);
		} catch {
			/* ignore */
		}
	}
}

export const region = new RegionStore();
