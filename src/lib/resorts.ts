// Utah ski areas: destinations, data sources and the road points that force
// each Ogden Valley approach. Coordinates are approximate base areas (OSM);
// via points are UDOT camera locations, so they sit on the road itself.
import type { ResortId } from './shared/routes';

export type LatLonPt = { lat: number; lon: number };

export const VIA: Record<'weber' | 'trappers' | 'ogdenCanyon' | 'divide', LatLonPt> = {
	weber: { lat: 41.13787, lon: -111.88626 }, // I-84 Weber Canyon @ Power Plant (cam 178208)
	trappers: { lat: 41.207, lon: -111.8163 }, // SR-167 @ SR-226 (cam 178027)
	ogdenCanyon: { lat: 41.25391, lon: -111.85203 }, // SR-39 Ogden Canyon MP 13.24 (cam 179479)
	divide: { lat: 41.32069, lon: -111.89926 } // North Ogden Canyon Rd @ Ben Lomond TH (cam 180079, renumbered from 178351)
};

export interface Resort {
	id: ResortId;
	name: string;
	area: string;
	/** Ogden Valley resorts get approach-by-approach routing and the full tile. */
	valley: boolean;
	dest: LatLonPt;
	/** Key into NWS_POINTS. */
	nws: string;
	/** Nearest SNOTEL station within ~11 km, if any. */
	snotel: string | null;
	snotelNote?: string;
	parking: 'snowbasin' | 'powder-mountain' | null;
	/**
	 * UDOT cameras as "Source:SourceId" (e.g. "ADX:3376"). UDOT renumbers camera Ids
	 * now and then (Dec 20 and Dec 28, 2026); Source + SourceId has stayed the same.
	 */
	cameraKeys: string[];
	site: string;
	/** Via points per approach id (valley resorts only). */
	via: Record<string, (keyof typeof VIA)[]>;
}

const r = (x: Omit<Resort, 'parking' | 'cameraKeys' | 'via' | 'valley'> & Partial<Resort>): Resort => ({
	valley: false,
	parking: null,
	cameraKeys: [],
	via: { direct: [] },
	...x
});

export const RESORTS: Resort[] = [
	r({
		id: 'snowbasin',
		name: 'Snowbasin',
		area: 'Ogden Valley',
		valley: true,
		dest: { lat: 41.2161, lon: -111.8569 },
		nws: 'snowbasin',
		snotel: null,
		parking: 'snowbasin',
		cameraKeys: ['ADX:2955', 'ADX:2929'],
		site: 'https://www.snowbasin.com',
		via: {
			valley: [],
			trappers: ['weber', 'trappers'],
			'ogden-canyon': ['ogdenCanyon', 'trappers'],
			divide: ['divide', 'trappers']
		}
	}),
	r({
		id: 'powder-mountain',
		name: 'Powder Mountain',
		area: 'Ogden Valley',
		valley: true,
		dest: { lat: 41.37888, lon: -111.78401 },
		nws: 'powder-mountain',
		snotel: '1300:UT:SNTL',
		parking: 'powder-mountain',
		cameraKeys: ['ADX:3009', 'ADX:4669'],
		site: 'https://www.powdermountain.com',
		via: { valley: [], 'ogden-canyon': ['ogdenCanyon'], divide: ['divide'], trappers: ['weber', 'trappers'] }
	}),
	r({
		id: 'nordic-valley',
		name: 'Nordic Valley',
		area: 'Ogden Valley',
		valley: true,
		dest: { lat: 41.3108, lon: -111.8595 },
		nws: 'nordic-valley',
		snotel: '333:UT:SNTL',
		snotelNote: 'nearest station, Ben Lomond Trail',
		cameraKeys: ['ADX:4102'],
		site: 'https://www.nordicvalley.ski',
		via: { valley: [], divide: ['divide'], 'ogden-canyon': ['ogdenCanyon'], trappers: ['weber', 'trappers'] }
	}),
	r({
		id: 'alta',
		name: 'Alta',
		area: 'Little Cottonwood',
		dest: { lat: 40.5884, lon: -111.6386 },
		cameraKeys: ['ADX:3592', 'ADX:3594', 'ADX:3197'],
		nws: 'alta',
		snotel: '1308:UT:SNTL',
		site: 'https://www.alta.com'
	}),
	r({
		id: 'snowbird',
		name: 'Snowbird',
		area: 'Little Cottonwood',
		dest: { lat: 40.581, lon: -111.6566 },
		cameraKeys: ['ADX:4613', 'ADX:3594', 'ADX:3195'],
		nws: 'snowbird',
		snotel: '766:UT:SNTL',
		site: 'https://www.snowbird.com'
	}),
	r({
		id: 'brighton',
		name: 'Brighton',
		area: 'Big Cottonwood',
		dest: { lat: 40.598, lon: -111.5832 },
		cameraKeys: ['ADX:3915', 'ADX:3896', 'ADX:3176'],
		nws: 'brighton',
		snotel: '366:UT:SNTL',
		site: 'https://brightonresort.com'
	}),
	r({
		id: 'solitude',
		name: 'Solitude',
		area: 'Big Cottonwood',
		dest: { lat: 40.6199, lon: -111.5919 },
		cameraKeys: ['ADX:3896', 'ADX:3176', 'ADX:3175'],
		nws: 'solitude',
		snotel: '366:UT:SNTL',
		site: 'https://www.solitudemountain.com'
	}),
	r({
		id: 'park-city',
		name: 'Park City',
		area: 'Park City',
		dest: { lat: 40.6514, lon: -111.508 },
		cameraKeys: ['ADX:3087', 'ADX:3622', 'ADX:2478'],
		nws: 'park-city',
		snotel: '814:UT:SNTL',
		site: 'https://www.parkcitymountain.com'
	}),
	r({
		id: 'deer-valley',
		name: 'Deer Valley',
		area: 'Park City',
		dest: { lat: 40.6374, lon: -111.4783 },
		cameraKeys: ['ADX:3099', 'ADX:3926', 'ADX:3377'],
		nws: 'deer-valley',
		snotel: '814:UT:SNTL',
		site: 'https://www.deervalley.com'
	}),
	r({
		id: 'woodward',
		name: 'Woodward Park City',
		area: 'Park City',
		dest: { lat: 40.7517, lon: -111.5713 },
		cameraKeys: ['ADX:2374', 'ADX:2375'],
		nws: 'woodward',
		snotel: '684:UT:SNTL',
		site: 'https://www.woodwardparkcity.com'
	}),
	r({
		id: 'sundance',
		name: 'Sundance',
		area: 'Provo Canyon',
		dest: { lat: 40.392, lon: -111.579 },
		cameraKeys: ['ADX:4692', 'ADX:4645', 'ADX:2791'],
		nws: 'sundance',
		snotel: '820:UT:SNTL',
		site: 'https://www.sundanceresort.com'
	}),
	r({
		id: 'beaver-mountain',
		name: 'Beaver Mountain',
		area: 'Logan Canyon',
		dest: { lat: 41.9682, lon: -111.5441 },
		cameraKeys: ['ADX:2986', 'ADX:4651'],
		nws: 'beaver-mountain',
		snotel: '1115:UT:SNTL',
		site: 'https://www.skithebeav.com'
	}),
	r({
		id: 'cherry-peak',
		name: 'Cherry Peak',
		area: 'Cache Valley',
		dest: { lat: 41.927, lon: -111.756 },
		cameraKeys: ['ADX:3635', 'ADX:3312'],
		nws: 'cherry-peak',
		snotel: '823:UT:SNTL',
		site: 'https://www.skicherrypeak.com'
	}),
	r({
		id: 'brian-head',
		name: 'Brian Head',
		area: 'Southern Utah',
		dest: { lat: 37.702, lon: -112.85 },
		cameraKeys: ['ADX:3282', 'ADX:2942'],
		nws: 'brian-head',
		snotel: '1154:UT:SNTL',
		site: 'https://www.brianhead.com'
	}),
	r({
		id: 'eagle-point',
		name: 'Eagle Point',
		area: 'Southern Utah',
		dest: { lat: 38.32, lon: -112.384 },
		cameraKeys: ['ADX:3246'],
		nws: 'eagle-point',
		snotel: '339:UT:SNTL',
		site: 'https://www.eaglepointresort.com'
	})
];

export const RESORT_BY_ID = Object.fromEntries(RESORTS.map((x) => [x.id, x])) as Record<ResortId, Resort>;

/** Round to ~100 m before a location leaves the device: precise enough for drive times. */
export const roundCoord = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Multi-resort passes valid at Utah ski areas, 2026–27 season (checked 2026-12-29
 * against epicpass.com / ikonpass.com summaries by Ski Utah guides). Ikon days and
 * blackouts differ by resort and pass tier; we only say "on the pass". Recheck each
 * spring when next season's line-up is announced.
 */
export type Pass = 'epic' | 'ikon';
export const PASSES: Record<Pass, { name: string; resortIds: string[] }> = {
	epic: { name: 'Epic', resortIds: ['park-city'] },
	ikon: { name: 'Ikon', resortIds: ['alta', 'snowbird', 'brighton', 'solitude', 'deer-valley', 'snowbasin'] }
};
export const passesFor = (id: string) =>
	(Object.keys(PASSES) as Pass[]).filter((p) => PASSES[p].resortIds.includes(id));
