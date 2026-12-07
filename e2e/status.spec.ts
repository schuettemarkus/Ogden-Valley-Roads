import { expect, test } from '@playwright/test';

// Live-data smoke test. Asserts structure and truth rules, not specific statuses.
test('status board renders every corridor from the live snapshot', async ({ page }, info) => {
	const snap = await (await page.request.get('/api/snapshot')).json();
	await page.goto('/');
	for (const name of [
		'Ogden Canyon',
		'Trappers Loop',
		'Weber Canyon',
		'Snowbasin Road',
		'Powder Mountain Road',
		'North Ogden Divide',
		'Monte Cristo'
	]) {
		await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
	}
	// Every card's status word matches the snapshot.
	const words: Record<string, string> = {
		CLOSED: 'Closed',
		RESTRICTED: 'Restricted',
		DELAYS: 'Delays',
		CAUTION: 'Caution',
		OPEN: 'Open',
		UNKNOWN: 'No UDOT report'
	};
	for (const c of snap.corridors) {
		await expect(page.locator(`a[href="/corridor/${c.id}"]`)).toContainText(words[c.status]);
	}
	await expect(page.getByRole('link', { name: 'About' }).last()).toBeVisible();
	await page.screenshot({ path: `test-results/screens/home-${info.project.name}.png`, fullPage: true });
});

test('corridor detail shows sources', async ({ page }, info) => {
	await page.goto('/corridor/ogden-canyon');
	await expect(page.getByRole('heading', { level: 1, name: 'Ogden Canyon' })).toBeVisible();
	await expect(page.getByText('Why this status')).toBeVisible();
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
	await page.waitForTimeout(1500);
	await page.screenshot({ path: `test-results/screens/cameras-${info.project.name}.png`, fullPage: true });
});

test('mountain page shows route hint, parking rules and notices', async ({ page }, info) => {
	await page.goto('/mountain');
	await expect(page.getByText('Best route to the resort')).toBeVisible();
	await expect(page.getByText('Traction law', { exact: true })).toBeVisible();
	await page.screenshot({ path: `test-results/screens/mountain-${info.project.name}.png`, fullPage: true });
});

test('map loads and draws corridor lines', async ({ page }, info) => {
	await page.goto('/map');
	await expect(page.getByRole('region', { name: 'Map of Ogden Valley roads' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Locate me' })).toBeVisible();
	await page.waitForTimeout(4000); // tiles
	await page.screenshot({ path: `test-results/screens/map-${info.project.name}.png` });
});
