import { expect, test } from '@playwright/test';

// Live-data smoke test. Asserts structure and truth rules, not specific statuses.
test('status board renders every corridor from the live snapshot', async ({ page }, info) => {
	const snap = await (await page.request.get('/api/snapshot')).json();
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1, name: 'Ogden Valley', exact: true })).toBeVisible();
	const words: Record<string, string> = {
		CLOSED: 'Closed',
		RESTRICTED: 'Restricted',
		DELAYS: 'Delays',
		CAUTION: 'Caution',
		OPEN: 'Open',
		UNKNOWN: 'No UDOT report'
	};
	const VALLEY = [
		'ogden-canyon',
		'trappers-loop',
		'weber-canyon',
		'snowbasin',
		'powder-mountain',
		'north-ogden-divide',
		'monte-cristo'
	];
	for (const c of snap.corridors.filter((x: { id: string }) => VALLEY.includes(x.id))) {
		const row = page.locator('li', { has: page.locator(`a[href="/corridor/${c.id}"]`) }).first();
		await expect(row).toContainText(words[c.status]);
	}
	// Status explainer opens on tap/click.
	await page.waitForLoadState('networkidle');
	await page.locator('li button[aria-controls]').first().click();
	await expect(page.getByRole('dialog').first()).toContainText('Why:');
	await page.keyboard.press('Escape');
	await page.screenshot({ path: `test-results/screens/home-${info.project.name}.png`, fullPage: true });
});

test('corridor detail shows sources', async ({ page }, info) => {
	await page.goto('/corridor/ogden-canyon');
	await expect(page.getByRole('heading', { level: 1, name: 'Ogden Canyon' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Why this status' })).toBeVisible();
	await page.screenshot({
		path: `test-results/screens/ogden-canyon-${info.project.name}.png`,
		fullPage: true
	});
});

test('cameras page lists UDOT cameras by corridor', async ({ page }, info) => {
	const snap = await (await page.request.get('/api/snapshot')).json();
	await page.goto('/cameras');
	await expect(page.getByRole('heading', { level: 1, name: 'Cameras' })).toBeVisible();
	await expect(page.locator('figure')).toHaveCount(snap.cameras.length);
	if (snap.cameras.length === 0) await expect(page.getByText('Camera list not loaded yet')).toBeVisible();
	await page.waitForTimeout(1500);
	await page.screenshot({ path: `test-results/screens/cameras-${info.project.name}.png`, fullPage: true });
});

test('mountain page shows route hint, parking rules and notices', async ({ page }, info) => {
	await page.goto('/mountain'); // redirects to the combined home page
	await expect(page.getByRole('heading', { name: 'Heading to' })).toBeVisible();
	await expect(page.getByRole('button', { name: /Snowbasin/ }).first()).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Backcountry' })).toBeVisible();
	await page.screenshot({ path: `test-results/screens/mountain-${info.project.name}.png`, fullPage: true });
});

test('map loads and draws corridor lines', async ({ page }, info) => {
	await page.goto('/map');
	await expect(page.getByRole('region', { name: 'Map of Ogden Valley roads' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Locate me' })).toBeVisible();
	await page.waitForTimeout(4000); // tiles
	await page.screenshot({ path: `test-results/screens/map-${info.project.name}.png` });
});
