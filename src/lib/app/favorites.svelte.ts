// Starred cameras and roads, stored on this device only.
class FavoriteSet<T extends string | number> {
	ids = $state<T[]>([]);
	#key: string;
	constructor(key: string, valid: (x: unknown) => x is T) {
		this.#key = key;
		try {
			const v = JSON.parse(localStorage.getItem(key) ?? '[]');
			if (Array.isArray(v)) this.ids = v.filter(valid);
		} catch {
			/* private mode or blocked storage */
		}
	}
	has(id: T) {
		return this.ids.includes(id);
	}
	toggle(id: T) {
		this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
		try {
			localStorage.setItem(this.#key, JSON.stringify(this.ids));
		} catch {
			/* ignore */
		}
	}
}

export const favorites = new FavoriteSet<number>(
	'ovroads:favcams:v1',
	(x): x is number => typeof x === 'number'
);
export const favRoads = new FavoriteSet<string>(
	'ovroads:favroads:v1',
	(x): x is string => typeof x === 'string'
);
/** Starred ski areas: pinned to the top of "Heading to". */
export const favResorts = new FavoriteSet<string>(
	'ovroads:favresorts:v1',
	(x): x is string => typeof x === 'string'
);
