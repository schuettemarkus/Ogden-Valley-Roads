// Resort destinations and the road points that force each approach.
// Via points are UDOT camera locations, so they sit on the road itself.
import type { ResortId } from './shared/routes';

export type LatLonPt = { lat: number; lon: number };

export const VIA: Record<'weber' | 'trappers' | 'ogdenCanyon' | 'divide', LatLonPt> = {
	weber: { lat: 41.13787, lon: -111.88626 }, // I-84 Weber Canyon @ Power Plant (cam 178208)
	trappers: { lat: 41.207, lon: -111.8163 }, // SR-167 @ SR-226 (cam 178027)
	ogdenCanyon: { lat: 41.25391, lon: -111.85203 }, // SR-39 Ogden Canyon MP 13.24 (cam 179479)
	divide: { lat: 41.32069, lon: -111.89926 } // North Ogden Canyon Rd @ Ben Lomond TH (cam 178351)
};

export interface Resort {
	id: ResortId;
	name: string;
	/** Drive destination (resort access road). */
	dest: LatLonPt;
	nws: string;
	snotel: string | null;
	snotelNote?: string;
	parking: 'snowbasin' | 'powder-mountain' | null;
	cameraIds: number[];
	site: string;
	/** Via points per approach id (see RESORT_APPROACHES). */
	via: Record<string, (keyof typeof VIA)[]>;
}

export const RESORTS: Resort[] = [
	{
		id: 'snowbasin',
		name: 'Snowbasin',
		dest: { lat: 41.2161, lon: -111.8569 },
		nws: 'snowbasin',
		snotel: null,
		parking: 'snowbasin',
		cameraIds: [179250, 178027],
		site: 'https://www.snowbasin.com',
		via: {
			valley: [],
			trappers: ['weber', 'trappers'],
			'ogden-canyon': ['ogdenCanyon', 'trappers'],
			divide: ['divide', 'trappers']
		}
	},
	{
		id: 'powder-mountain',
		name: 'Powder Mountain',
		dest: { lat: 41.37888, lon: -111.78401 },
		nws: 'powder-mountain',
		snotel: '1300:UT:SNTL',
		parking: 'powder-mountain',
		cameraIds: [179677, 179759],
		site: 'https://www.powdermountain.com',
		via: {
			valley: [],
			'ogden-canyon': ['ogdenCanyon'],
			divide: ['divide'],
			trappers: ['weber', 'trappers']
		}
	},
	{
		id: 'nordic-valley',
		name: 'Nordic Valley',
		dest: { lat: 41.3108, lon: -111.8595 },
		nws: 'nordic-valley',
		snotel: '332:UT:SNTL',
		snotelNote: 'nearest station, on Ben Lomond Peak',
		parking: null,
		cameraIds: [178351],
		site: 'https://www.nordicvalley.ski',
		via: {
			valley: [],
			divide: ['divide'],
			'ogden-canyon': ['ogdenCanyon'],
			trappers: ['weber', 'trappers']
		}
	}
];

export const RESORT_BY_ID = Object.fromEntries(RESORTS.map((r) => [r.id, r])) as Record<ResortId, Resort>;

/** Round to ~1 km before a location leaves the device. */
export const roundCoord = (v: number) => Math.round(v * 100) / 100;
