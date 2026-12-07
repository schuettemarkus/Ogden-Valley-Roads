import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			// Static SPA: served by the Worker's assets binding (and wrapped by Capacitor).
			adapter: adapter({ fallback: 'index.html', precompress: false, strict: true })
		})
	],
	server: {
		// `npm run dev:worker` serves the API on :8787 against the live UDOT feeds.
		proxy: { '/api': 'http://127.0.0.1:8787' }
	}
});
