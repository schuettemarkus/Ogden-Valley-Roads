import { describe, expect, it } from 'vitest';
import { degText, distText, snowText, tempText } from '../src/lib/units';

describe('display units', () => {
	it('keeps Utah and Tahoe in inches, °F and miles', () => {
		expect(snowText(11, 'imperial')).toBe('11″');
		expect(snowText(0, 'imperial')).toBe('0″');
		expect(tempText(28, 'imperial')).toBe('28°F');
		expect(distText(12.4, 'imperial')).toBe('12 mi');
	});
	it('shows BC in cm, °C and km', () => {
		expect(snowText(11, 'metric')).toBe('28 cm');
		expect(snowText(76, 'metric')).toBe('193 cm');
		expect(degText(32, 'metric')).toBe('0°');
		expect(tempText(28, 'metric')).toBe('-2°C');
		expect(distText(12.4, 'metric')).toBe('20 km');
	});
	it('shows a dash for missing values', () => {
		expect(snowText(null, 'metric')).toBe('—');
		expect(degText(undefined, 'imperial')).toBe('—');
	});
});
