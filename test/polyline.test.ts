import { describe, expect, it } from 'vitest';
import { decodePolyline } from '../src/lib/shared/polyline';
import { rec } from './recorded';

describe('decodePolyline', () => {
	it('decodes the reference example', () => {
		const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
		expect(pts).toEqual([
			[38.5, -120.2],
			[40.7, -120.95],
			[43.252, -126.453]
		]);
	});
	it('returns [] for empty input and stops cleanly on truncated input', () => {
		expect(decodePolyline('')).toEqual([]);
		expect(decodePolyline('_p~iF~ps|U_ulL')).toEqual([[38.5, -120.2]]);
	});
	it('decodes recorded SR-39 road-condition geometry inside Ogden Canyon', () => {
		const seg = rec('roadconditions').data.find((r: any) =>
			r.RoadwayName.startsWith('SR-39 (SR-203 Harrison Blvd to SR-167 Trappers Loop)')
		);
		const pts = seg.EncodedPolyline.flatMap((p: string) => decodePolyline(p));
		expect(pts.length).toBeGreaterThan(10);
		for (const [lat, lon] of pts) {
			expect(lat).toBeGreaterThan(41.2);
			expect(lat).toBeLessThan(41.3);
			expect(lon).toBeGreaterThan(-112.0);
			expect(lon).toBeLessThan(-111.7);
		}
	});
});
