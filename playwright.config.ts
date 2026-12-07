import { defineConfig, devices } from '@playwright/test';

// Smoke tests run against a Worker serving live data:
//   local:  npm run build && npm run dev:worker && npm run poll:local
//   deployed: OVROADS_URL=https://ovroads.com npx playwright test
export default defineConfig({
	testDir: 'e2e',
	outputDir: 'test-results',
	use: { baseURL: process.env.OVROADS_URL ?? 'http://127.0.0.1:8787' },
	projects: [
		{
			name: 'mobile-light',
			use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', colorScheme: 'light' }
		},
		{
			name: 'mobile-dark',
			use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', colorScheme: 'dark' }
		},
		{
			name: 'desktop-light',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, colorScheme: 'light' }
		},
		{
			name: 'desktop-dark',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }
		}
	]
});
