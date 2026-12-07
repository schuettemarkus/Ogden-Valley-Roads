// Starred cameras, stored on this device only.
const KEY = 'ovroads:favcams:v1';

class Favorites {
	ids = $state<number[]>([]);
	constructor() {
		try {
			const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
			if (Array.isArray(v)) this.ids = v.filter((x) => typeof x === 'number');
		} catch {
			/* private mode */
		}
	}
	has(id: number) {
		return this.ids.includes(id);
	}
	toggle(id: number) {
		this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
		try {
			localStorage.setItem(KEY, JSON.stringify(this.ids));
		} catch {
			/* ignore */
		}
	}
}
export const favorites = new Favorites();
