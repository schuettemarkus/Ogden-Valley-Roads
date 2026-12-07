// Snapshot → GeoJSON for the map. Geometry comes only from UDOT polylines/points.
import { CORRIDORS, CORRIDOR_BY_ID } from '#lib/corridors.ts';
import { decodePolyline } from '#lib/shared/polyline.ts';
import type { Snapshot } from '#lib/shared/types.ts';

type FC = { type: 'FeatureCollection'; features: any[] };
const fc = (features: any[]): FC => ({ type: 'FeatureCollection', features });
const line = (enc: string) => ({
	type: 'LineString',
	coordinates: decodePolyline(enc).map(([la, lo]) => [lo, la])
});
const pt = (lat: number, lon: number) => ({ type: 'Point', coordinates: [lon, lat] });

export function toGeo(s: Snapshot) {
	const status = new Map(s.corridors.map((c) => [c.id, c.status]));
	return {
		corridors: fc(
			s.roadConditions
				.filter((r) => r.corridorId)
				.flatMap((r) =>
					r.polylines.map((p) => ({
						type: 'Feature',
						geometry: line(p),
						properties: {
							kind: 'corridor',
							id: r.corridorId,
							name: CORRIDOR_BY_ID[r.corridorId!]?.name,
							status: status.get(r.corridorId!) ?? 'UNKNOWN',
							segment: r.name
						}
					}))
				)
				.filter((f) => f.geometry.coordinates.length > 1)
				.concat(
					CORRIDORS.filter((c) => c.geometry && !s.roadConditions.some((r) => r.corridorId === c.id)).map(
						(c) => ({
							type: 'Feature',
							geometry: line(c.geometry!.polyline),
							properties: {
								kind: 'corridor',
								id: c.id,
								name: c.name,
								status: status.get(c.id) ?? 'UNKNOWN',
								segment: c.geometry!.source
							}
						})
					)
				)
		),
		events: fc(
			s.events.flatMap((e) => {
				const props = { kind: 'event', id: e.id, closure: e.isFullClosure };
				const out: any[] = [];
				if (e.polyline && decodePolyline(e.polyline).length > 1)
					out.push({ type: 'Feature', geometry: line(e.polyline), properties: props });
				else if (e.lat !== null && e.lon !== null)
					out.push({ type: 'Feature', geometry: pt(e.lat, e.lon), properties: props });
				if (e.detourPolyline)
					out.push({
						type: 'Feature',
						geometry: line(e.detourPolyline),
						properties: { kind: 'detour', id: e.id }
					});
				return out;
			})
		),
		cameras: fc(
			s.cameras.map((c) => ({
				type: 'Feature',
				geometry: pt(c.lat, c.lon),
				properties: { kind: 'camera', id: c.id }
			}))
		),
		signs: fc(
			s.signs.map((g) => ({
				type: 'Feature',
				geometry: pt(g.lat, g.lon),
				properties: { kind: 'sign', id: g.id, active: g.messages.length > 0 }
			}))
		),
		stations: fc(
			s.stations.map((w) => ({
				type: 'Feature',
				geometry: pt(w.lat, w.lon),
				properties: {
					kind: 'station',
					id: w.id,
					label: w.airTemp === null ? '' : `${Math.round(w.airTemp)}°`
				}
			}))
		),
		plows: fc(
			s.plows.map((p) => ({
				type: 'Feature',
				geometry: pt(p.lat, p.lon),
				properties: { kind: 'plow', id: p.id, heading: p.heading ?? 0, hasHeading: p.heading !== null }
			}))
		)
	};
}
