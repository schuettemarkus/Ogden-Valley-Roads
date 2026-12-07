// Google encoded-polyline decoder (precision 5), used for UDOT EncodedPolyline fields.

export type LatLon = [number, number];

export function decodePolyline(encoded: string, precision = 5): LatLon[] {
	const factor = 10 ** precision;
	const points: LatLon[] = [];
	let index = 0;
	let lat = 0;
	let lon = 0;
	while (index < encoded.length) {
		let result = 0;
		let shift = 0;
		let byte: number;
		do {
			if (index >= encoded.length) return points; // truncated input: keep what decoded cleanly
			byte = encoded.charCodeAt(index++) - 63;
			result |= (byte & 0x1f) << shift;
			shift += 5;
		} while (byte >= 0x20);
		const dLat = result & 1 ? ~(result >> 1) : result >> 1;
		result = 0;
		shift = 0;
		do {
			if (index >= encoded.length) return points;
			byte = encoded.charCodeAt(index++) - 63;
			result |= (byte & 0x1f) << shift;
			shift += 5;
		} while (byte >= 0x20);
		const dLon = result & 1 ? ~(result >> 1) : result >> 1;
		lat += dLat;
		lon += dLon;
		points.push([lat / factor, lon / factor]);
	}
	return points;
}
