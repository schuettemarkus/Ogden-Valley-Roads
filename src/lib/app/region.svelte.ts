// The region shown on the home screen: picked by hand, or the region of the
// nearest town to the viewer's location. Stored on this device only.
import { DEFAULT_REGION, REGION_BY_ID, type Region, type RegionId } from '#lib/regions.ts';
import { location, nearestPlace } from './location.svelte.ts';

const KEY = 'ovroads:region:v1';
/** Beyond this distance from any listed town, a location doesn't pick a region. */
const MAX_KM = 60;

class RegionStore {
	manual = $state<RegionId | null>(null);

	constructor() {
		try {
			const v = localStorage.getItem(KEY);
			if (v && v in REGION_BY_ID) this.manual = v as RegionId;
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
		return !!(this.manual ?? this.detected);
	}
	get id(): RegionId {
		return this.manual ?? this.detected ?? DEFAULT_REGION;
	}
	get current(): Region {
		return REGION_BY_ID[this.id];
	}
	/** Pick a region by hand, or `null` to follow your location again. */
	choose(id: RegionId | null) {
		this.manual = id;
		try {
			if (id) localStorage.setItem(KEY, id);
			else localStorage.removeItem(KEY);
		} catch {
			/* ignore */
		}
	}
}

export const region = new RegionStore();
