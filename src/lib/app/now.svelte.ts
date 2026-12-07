// A shared clock so every "3 min ago" label updates together.
class Clock {
	now = $state(Date.now());
	#timer: ReturnType<typeof setInterval> | null = null;
	start() {
		if (this.#timer) return;
		this.#timer = setInterval(() => (this.now = Date.now()), 15_000);
	}
}
export const clockStore = new Clock();
