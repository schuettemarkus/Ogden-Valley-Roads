// Record real SNOTEL responses for tests: npx tsx scripts/record-snotel.ts
import { writeFileSync } from 'node:fs';
import { snotelUrls } from '../worker/src/snotel';
import { USER_AGENT } from '../worker/src/poll';

const now = Date.now();
const u = snotelUrls(now);
const H = { 'User-Agent': USER_AGENT };
const [d, h] = await Promise.all([
	fetch(u.daily, { headers: H }).then((r) => r.json()),
	fetch(u.hourly, { headers: H }).then((r) => r.json())
]);
const capturedAt = new Date(now).toISOString();
writeFileSync('test/recorded/snotel-daily.json', JSON.stringify({ capturedAt, endpoint: u.daily, data: d }));
writeFileSync(
	'test/recorded/snotel-hourly.json',
	JSON.stringify({ capturedAt, endpoint: u.hourly, data: h })
);
console.log('saved', capturedAt);
