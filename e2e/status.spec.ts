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
