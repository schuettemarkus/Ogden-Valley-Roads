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
	cameraIds: number[];
	site: string;
	/** Via points per approach id (valley resorts only). */
	via: Record<string, (keyof typeof VIA)[]>;
}

const r = (x: Omit<Resort, 'parking' | 'cameraIds' | 'via' | 'valley'> & Partial<Resort>): Resort => ({
	valley: false,
	parking: null,
	cameraIds: [],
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
		cameraIds: [179250, 178027],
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
		cameraIds: [179677, 179759],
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
		cameraIds: [180079],
		site: 'https://www.nordicvalley.ski',
		via: { valley: [], divide: ['divide'], 'ogden-canyon': ['ogdenCanyon'], trappers: ['weber', 'trappers'] }
	}),
	r({
		id: 'alta',
		name: 'Alta',
		area: 'Little Cottonwood',
		dest: { lat: 40.5884, lon: -111.6386 },
		cameraIds: [178136, 178421, 178493],
		nws: 'alta',
		snotel: '1308:UT:SNTL',
		site: 'https://www.alta.com'
	}),
	r({
		id: 'snowbird',
		name: 'Snowbird',
		area: 'Little Cottonwood',
		dest: { lat: 40.581, lon: -111.6566 },
		cameraIds: [170413, 178421, 179317],
		nws: 'snowbird',
		snotel: '766:UT:SNTL',
		site: 'https://www.snowbird.com'
	}),
	r({
		id: 'brighton',
		name: 'Brighton',
		area: 'Big Cottonwood',
		dest: { lat: 40.598, lon: -111.5832 },
		cameraIds: [177322, 179390, 179316],
		nws: 'brighton',
		snotel: '366:UT:SNTL',
		site: 'https://brightonresort.com'
	}),
	r({
		id: 'solitude',
		name: 'Solitude',
		area: 'Big Cottonwood',
		dest: { lat: 40.6199, lon: -111.5919 },
		cameraIds: [179390, 179316, 177824],
		nws: 'solitude',
		snotel: '366:UT:SNTL',
		site: 'https://www.solitudemountain.com'
	}),
	r({
		id: 'park-city',
		name: 'Park City',
		area: 'Park City',
		dest: { lat: 40.6514, lon: -111.508 },
		cameraIds: [172460, 179937, 177337],
		nws: 'park-city',
		snotel: '814:UT:SNTL',
		site: 'https://www.parkcitymountain.com'
	}),
	r({
		id: 'deer-valley',
		name: 'Deer Valley',
		area: 'Park City',
		dest: { lat: 40.6374, lon: -111.4783 },
		cameraIds: [179685, 177340, 178272],
		nws: 'deer-valley',
		snotel: '814:UT:SNTL',
		site: 'https://www.deervalley.com'
	}),
	r({
		id: 'woodward',
		name: 'Woodward Park City',
		area: 'Park City',
		dest: { lat: 40.7517, lon: -111.5713 },
		cameraIds: [180326, 180193],
		nws: 'woodward',
		snotel: '684:UT:SNTL',
		site: 'https://www.woodwardparkcity.com'
	}),
	r({
		id: 'sundance',
		name: 'Sundance',
		area: 'Provo Canyon',
		dest: { lat: 40.392, lon: -111.579 },
		cameraIds: [178717, 178280, 177604],
		nws: 'sundance',
		snotel: '820:UT:SNTL',
		site: 'https://www.sundanceresort.com'
	}),
	r({
		id: 'beaver-mountain',
		name: 'Beaver Mountain',
		area: 'Logan Canyon',
		dest: { lat: 41.9682, lon: -111.5441 },
		cameraIds: [179561, 177497],
		nws: 'beaver-mountain',
		snotel: '1115:UT:SNTL',
		site: 'https://www.skithebeav.com'
	}),
	r({
		id: 'cherry-peak',
		name: 'Cherry Peak',
		area: 'Cache Valley',
		dest: { lat: 41.927, lon: -111.756 },
		cameraIds: [178375, 171628],
		nws: 'cherry-peak',
		snotel: '823:UT:SNTL',
		site: 'https://www.skicherrypeak.com'
	}),
	r({
		id: 'brian-head',
		name: 'Brian Head',
		area: 'Southern Utah',
		dest: { lat: 37.702, lon: -112.85 },
		cameraIds: [180236, 178742],
		nws: 'brian-head',
		snotel: '1154:UT:SNTL',
		site: 'https://www.brianhead.com'
	}),
	r({
		id: 'eagle-point',
		name: 'Eagle Point',
		area: 'Southern Utah',
		dest: { lat: 38.32, lon: -112.384 },
		cameraIds: [180221],
		nws: 'eagle-point',
		snotel: '339:UT:SNTL',
		site: 'https://www.eaglepointresort.com'
	})
];

export const RESORT_BY_ID = Object.fromEntries(RESORTS.map((x) => [x.id, x])) as Record<ResortId, Resort>;

/** Round to ~100 m before a location leaves the device: precise enough for drive times. */
export const roundCoord = (v: number) => Math.round(v * 1000) / 1000;
