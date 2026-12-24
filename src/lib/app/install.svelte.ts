// "Add to home screen". Chrome, Edge and Android fire `beforeinstallprompt`, which
// lets one tap install the app. iOS Safari has no such API: we show the two taps
// (Share → Add to Home Screen) instead.

interface InstallPrompt extends Event {
	prompt(): Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

class Install {
	#prompt: InstallPrompt | null = null;
	canPrompt = $state(false);
	installed = $state(false);

	get ios() {
		return (
			typeof navigator !== 'undefined' &&
			(/iPhone|iPad|iPod/.test(navigator.userAgent) ||
				(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
		);
	}
	get standalone() {
		return (
			typeof window !== 'undefined' &&
			(matchMedia('(display-mode: standalone)').matches ||
				(navigator as Navigator & { standalone?: boolean }).standalone === true)
		);
	}

	start() {
		this.installed = this.standalone;
		addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault(); // we show our own button
			this.#prompt = e as InstallPrompt;
			this.canPrompt = true;
		});
		addEventListener('appinstalled', () => {
			this.installed = true;
			this.canPrompt = false;
		});
	}

	/** Must run from a tap. Returns true when the user accepted. */
	async prompt() {
		if (!this.#prompt) return false;
		await this.#prompt.prompt();
		const { outcome } = await this.#prompt.userChoice;
		this.#prompt = null;
		this.canPrompt = false;
		if (outcome === 'accepted') this.installed = true;
		return outcome === 'accepted';
	}
}
export const install = new Install();
