// One shared 60 s refresh tick for camera images, paused while hidden.
class CamTick {
	value = $state(Date.now());
	#timer: ReturnType<typeof setInterval> | null = null;
	#users = 0;
	acquire() {
		if (this.#users++ === 0) {
			this.value = Date.now();
			this.#timer = setInterval(() => {
				if (document.visibilityState === 'visible') this.value = Date.now();
			}, 60_000);
		}
		return () => {
			if (--this.#users === 0 && this.#timer) clearInterval(this.#timer);
		};
	}
}
export const camTick = new CamTick();

/** Cache-busting URL for a UDOT camera image. */
export const camUrl = (url: string, t: number) => `${url}${url.includes('?') ? '&' : '?'}t=${t}`;
