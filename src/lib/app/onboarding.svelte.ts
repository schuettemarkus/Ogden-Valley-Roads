// First-visit onboarding: shown once, then never again on this device.
const KEY = 'ovroads:onboarded:v1';

class Onboarding {
	open = $state(false);
	/** True when this device has finished or skipped onboarding before. */
	done = $state(true);

	start() {
		try {
			this.done = localStorage.getItem(KEY) === '1';
		} catch {
			this.done = true; // storage blocked: don't nag every visit
		}
	}
	show() {
		this.open = true;
	}
	finish() {
		this.open = false;
		this.done = true;
		try {
			localStorage.setItem(KEY, '1');
		} catch {
			/* ignore */
		}
	}
}
export const onboarding = new Onboarding();
