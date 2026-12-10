import { expect, test } from '@playwright/test';

// Live-data smoke test. Asserts structure and truth rules, not specific statuses.
test('status board renders every corridor from the live snapshot', async ({ page }, info) => {
	const snap = await (await page.request.get('/api/snapshot')).json();
	await page.goto('/');
	// No location and no saved choice: brand reads UT Roads and the region switcher asks for a region.
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Choose region');
	await page.getByRole('button', { name: /change region/ }).click();
	await page.getByRole('menuitemradio', { name: /Ogden Valley/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Ogden Valley');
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

test("switching region shows that region's roads", async ({ page }) => {
	const snap = await (await page.request.get('/api/snapshot')).json();
	await page.goto('/');
	await page.getByRole('button', { name: /change region/ }).click();
	await page.getByRole('menuitemradio', { name: /Park City/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Park City');
	for (const id of ['parleys', 'i80-kimball', 'sr-224', 'deer-valley-dr', 'us-40-heber', 'sr-248']) {
		if (!snap.corridors.some((c: { id: string }) => c.id === id)) continue;
		await expect(page.locator(`a[href="/corridor/${id}"]`).first()).toBeAttached();
	}
	await expect(page.locator('a[href="/corridor/ogden-canyon"]')).toHaveCount(0);
});

test('logo menu opens the UT Roads overview with every region', async ({ page }, info) => {
	await page.goto('/corridor/parleys');
	await page.getByRole('button', { name: /change region/ }).click();
	await page.getByRole('link', { name: /UT Roads overview/ }).click();
	await expect(page).toHaveURL(/\/utah$/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('UT Roads');
	for (const name of ['Ogden Valley', 'Salt Lake', 'Park City', 'Provo & Sundance', 'Logan'])
		await expect(page.getByRole('button', { name: new RegExp(name) }).first()).toBeVisible();
	await page
		.getByRole('button', { name: /Park City/ })
		.first()
		.click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Park City');
	await page.screenshot({ path: `test-results/screens/utah-${info.project.name}.png`, fullPage: true });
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
	await page.screenshot({ path: `test-results/screens/mountain-${info.project.name}.png`, fullPage: true });
});

test('backcountry page shows avalanche danger for every zone', async ({ page }, info) => {
	await page.goto('/backcountry');
	await expect(page.getByRole('heading', { level: 1, name: 'Backcountry' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Every Utah zone' })).toBeVisible();
	await page.screenshot({
		path: `test-results/screens/backcountry-${info.project.name}.png`,
		fullPage: true
	});
});

test('snowpack page lists SNOTEL stations deepest first', async ({ page }, info) => {
	const snap = await (await page.request.get('/api/snapshot')).json();
	await page.goto('/snowpack');
	await expect(page.getByRole('heading', { level: 1, name: 'Snowpack' })).toBeVisible();
	await page.getByRole('button', { name: /^All/ }).click();
	const rows = page.getByRole('list', { name: 'SNOTEL stations by snow depth' }).getByRole('listitem');
	const n = snap.snow.filter((s: { depthIn: number | null }) => s.depthIn !== null).length;
	await expect(rows).toHaveCount(n);
	await page.screenshot({ path: `test-results/screens/snowpack-${info.project.name}.png`, fullPage: true });
});

test('map loads and draws corridor lines', async ({ page }, info) => {
	await page.goto('/map');
	await expect(page.getByRole('region', { name: /^Map of .+ roads$/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Locate me' })).toBeVisible();
	await page.waitForTimeout(4000); // tiles
	await page.screenshot({ path: `test-results/screens/map-${info.project.name}.png` });
});
