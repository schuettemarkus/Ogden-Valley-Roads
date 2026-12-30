// UT Roads regions. Config only: which roads, resorts, weather point,
// avalanche zone and snow stations belong to each region. Never a status.

export type RegionId =
	| 'ogden-valley'
	| 'salt-lake'
	| 'park-city'
	| 'provo'
	| 'logan'
	| 'tahoe-north'
	| 'tahoe-south'
	| 'north-shore';

/** Regions group into areas (a state or a ski region); each has its timezone and units. */
export type AreaId = 'utah' | 'tahoe' | 'bc';
export interface Area {
	id: AreaId;
	name: string;
	tz: string;
	/** Metric shows km, cm and °C (Canada); imperial shows mi, inches and °F. */
	units: 'imperial' | 'metric';
	/** Who reports most roads here, for "from UDOT" style copy. */
	roads: string;
	/** Avalanche forecast center (avalanche.org center id), and its home page. */
	avalancheCenterId: string;
	avalancheCenter: string;
	avalancheSite: string;
}
export const AREAS: Record<AreaId, Area> = {
	utah: {
		id: 'utah',
		name: 'Utah',
		tz: 'America/Denver',
		units: 'imperial',
		roads: 'UDOT',
		avalancheCenterId: 'UAC',
		avalancheCenter: 'Utah Avalanche Center',
		avalancheSite: 'https://utahavalanchecenter.org'
	},
	tahoe: {
		id: 'tahoe',
		name: 'Lake Tahoe',
		tz: 'America/Los_Angeles',
		units: 'imperial',
		roads: 'Caltrans',
		avalancheCenterId: 'SAC',
		avalancheCenter: 'Sierra Avalanche Center',
		avalancheSite: 'https://www.sierraavalanchecenter.org'
	},
	bc: {
		id: 'bc',
		name: 'British Columbia',
		tz: 'America/Vancouver',
		units: 'metric',
		roads: 'DriveBC',
		avalancheCenterId: 'AVCAN',
		avalancheCenter: 'Avalanche Canada',
		avalancheSite: 'https://avalanche.ca'
	}
};

export interface Region {
	id: RegionId;
	area: AreaId;
	name: string;
	/** Wordmark prefix: "OV" → "OV Roads". */
	short: string;
	/** Corridor IDs listed under Roads, in display order. */
	corridorIds: string[];
	/** Ski areas in the region (resort IDs). */
	resortIds: string[];
	/** NWS point with a text forecast, for the weather tile. */
	weather: string;
	weatherName: string;
	/** NWS points (with `grid`) used for the storm watch. */
	storm: string[];
	/** Utah Avalanche Center zone name (avalanche.org map layer). */
	avalanche: string;
	avalancheUrl: string;
	/** SNOTEL stations for the new-snow chip in the top bar. */
	snotel: string[];
	/** Backcountry access roads: label + corridor id. */
	access: { area: string; id: string }[];
	/** Map view: [[west, south], [east, north]]. */
	bounds: [[number, number], [number, number]];
}

export const REGIONS: Region[] = [
	{
		id: 'ogden-valley',
		area: 'utah',
		name: 'Ogden Valley',
		short: 'OV',
		corridorIds: [
			'ogden-canyon',
			'trappers-loop',
			'weber-canyon',
			'snowbasin',
			'powder-mountain',
			'north-ogden-divide',
			'monte-cristo'
		],
		resortIds: ['snowbasin', 'powder-mountain', 'nordic-valley'],
		weather: 'huntsville',
		weatherName: 'Huntsville',
		storm: ['powder-mountain', 'snowbasin', 'nordic-valley'],
		avalanche: 'Ogden',
		avalancheUrl: 'https://utahavalanchecenter.org/forecast/ogden',
		snotel: ['1300:UT:SNTL', '332:UT:SNTL', '582:UT:SNTL', '634:UT:SNTL', '533:UT:SNTL'],
		access: [
			{ area: 'Ben Lomond & Divide trailheads', id: 'north-ogden-divide' },
			{ area: 'Powder Mountain backcountry', id: 'powder-mountain' },
			{ area: 'Snowbasin / Trappers backcountry', id: 'snowbasin' },
			{ area: 'Monte Cristo backcountry', id: 'monte-cristo' }
		],
		bounds: [
			[-112.0, 41.1],
			[-111.45, 41.46]
		]
	},
	{
		id: 'salt-lake',
		area: 'utah',
		name: 'Salt Lake',
		short: 'SLC',
		corridorIds: ['little-cottonwood', 'big-cottonwood', 'parleys'],
		resortIds: ['alta', 'snowbird', 'brighton', 'solitude'],
		weather: 'alta',
		weatherName: 'Alta',
		storm: ['alta', 'snowbird', 'brighton', 'solitude'],
		avalanche: 'Salt Lake',
		avalancheUrl: 'https://utahavalanchecenter.org/forecast/salt-lake',
		snotel: ['1308:UT:SNTL', '766:UT:SNTL', '366:UT:SNTL'],
		access: [
			{ area: 'Little Cottonwood trailheads', id: 'little-cottonwood' },
			{ area: 'Big Cottonwood trailheads', id: 'big-cottonwood' },
			{ area: 'Lambs & Mill Creek side', id: 'parleys' }
		],
		bounds: [
			[-111.95, 40.53],
			[-111.55, 40.78]
		]
	},
	{
		id: 'park-city',
		area: 'utah',
		name: 'Park City',
		short: 'PC',
		corridorIds: ['parleys', 'i80-kimball', 'sr-224', 'deer-valley-dr', 'us-40-heber', 'sr-248'],
		resortIds: ['park-city', 'deer-valley', 'woodward'],
		weather: 'park-city',
		weatherName: 'Park City',
		storm: ['park-city', 'deer-valley', 'woodward'],
		avalanche: 'Salt Lake',
		avalancheUrl: 'https://utahavalanchecenter.org/forecast/salt-lake',
		snotel: ['814:UT:SNTL', '684:UT:SNTL'],
		access: [
			{ area: 'Empire Pass & Guardsman', id: 'deer-valley-dr' },
			{ area: 'Park City ridgeline', id: 'sr-224' },
			{ area: 'Uintas side (Kamas)', id: 'sr-248' }
		],
		bounds: [
			[-111.7, 40.58],
			[-111.27, 40.78]
		]
	},
	{
		id: 'provo',
		area: 'utah',
		name: 'Provo & Sundance',
		short: 'Provo',
		corridorIds: ['provo-canyon', 'sr-92-sundance', 'american-fork-canyon'],
		resortIds: ['sundance'],
		weather: 'sundance',
		weatherName: 'Sundance',
		storm: ['sundance'],
		avalanche: 'Provo',
		avalancheUrl: 'https://utahavalanchecenter.org/forecast/provo',
		snotel: ['820:UT:SNTL'],
		access: [
			{ area: 'Aspen Grove & Timpanogos', id: 'sr-92-sundance' },
			{ area: 'American Fork Canyon', id: 'american-fork-canyon' },
			{ area: 'Provo Canyon side drainages', id: 'provo-canyon' }
		],
		bounds: [
			[-111.85, 40.28],
			[-111.45, 40.5]
		]
	},
	{
		id: 'logan',
		area: 'utah',
		name: 'Logan',
		short: 'Logan',
		corridorIds: ['sardine-canyon', 'logan-canyon'],
		resortIds: ['beaver-mountain', 'cherry-peak'],
		weather: 'beaver-mountain',
		weatherName: 'Beaver Mountain',
		storm: ['beaver-mountain', 'cherry-peak'],
		avalanche: 'Logan',
		avalancheUrl: 'https://utahavalanchecenter.org/forecast/logan',
		snotel: ['1115:UT:SNTL', '823:UT:SNTL'],
		access: [
			{ area: 'Logan Canyon & Tony Grove', id: 'logan-canyon' },
			{ area: 'Wellsville Mountains', id: 'sardine-canyon' }
		],
		bounds: [
			[-112.08, 41.47],
			[-111.38, 41.99]
		]
	},
	// Lake Tahoe (California + Nevada). Avalanche: Sierra Avalanche Center's one zone.
	{
		id: 'tahoe-north',
		area: 'tahoe',
		name: 'North Lake Tahoe & Truckee',
		short: 'North Tahoe',
		corridorIds: [
			'i80-donner',
			'i80-truckee-reno',
			'sr-89-north',
			'sr-267',
			'sr-28-north',
			'sr-89-west',
			'nv-431',
			'nv-28'
		],
		resortIds: [
			'palisades',
			'northstar',
			'sugar-bowl',
			'boreal',
			'donner-ski-ranch',
			'tahoe-donner',
			'homewood',
			'mt-rose',
			'diamond-peak'
		],
		weather: 'truckee',
		weatherName: 'Truckee',
		storm: ['palisades', 'northstar', 'sugar-bowl', 'mt-rose', 'homewood'],
		avalanche: 'Central Sierra Nevada',
		avalancheUrl: 'https://www.sierraavalanchecenter.org/forecasts/avalanche/central-sierra-nevada',
		snotel: ['784:CA:SNTL', '834:CA:SNTL', '428:CA:SNTL', '652:NV:SNTL'],
		access: [
			{ area: 'Donner Summit', id: 'i80-donner' },
			{ area: 'Mt Rose & Tamarack Peak', id: 'nv-431' },
			{ area: 'West Shore peaks', id: 'sr-89-west' },
			{ area: 'Brockway Summit', id: 'sr-267' }
		],
		bounds: [
			[-120.45, 39.05],
			[-119.8, 39.45]
		]
	},
	{
		id: 'tahoe-south',
		area: 'tahoe',
		name: 'South Lake Tahoe',
		short: 'South Tahoe',
		corridorIds: [
			'us-50-echo',
			'sr-89-luther',
			'sr-88-carson',
			'sr-88-west',
			'sr-89-west',
			'nv-207',
			'nv-50'
		],
		resortIds: ['heavenly', 'kirkwood', 'sierra-at-tahoe'],
		weather: 'south-lake-tahoe',
		weatherName: 'South Lake Tahoe',
		storm: ['heavenly', 'kirkwood', 'sierra-at-tahoe'],
		avalanche: 'Central Sierra Nevada',
		avalancheUrl: 'https://www.sierraavalanchecenter.org/forecasts/avalanche/central-sierra-nevada',
		snotel: ['518:CA:SNTL', '463:CA:SNTL', '1067:CA:SNTL'],
		access: [
			{ area: 'Echo Summit', id: 'us-50-echo' },
			{ area: 'Carson Pass', id: 'sr-88-carson' },
			{ area: 'Luther Pass', id: 'sr-89-luther' },
			{ area: 'Emerald Bay & Desolation', id: 'sr-89-west' }
		],
		bounds: [
			[-120.25, 38.62],
			[-119.85, 39.0]
		]
	},
	{
		id: 'north-shore',
		area: 'bc',
		name: 'North Shore & Vancouver',
		short: 'North Shore',
		corridorIds: [
			'bc-hwy1-north-shore',
			'bc-lions-gate',
			'bc-cypress-bowl-rd',
			'bc-capilano-rd',
			'bc-mt-seymour-rd'
		],
		resortIds: ['cypress', 'grouse', 'seymour'],
		// No NWS in Canada: ski-area forecasts from Open-Meteo, warnings from Environment Canada.
		weather: 'cypress',
		weatherName: 'Cypress Mountain',
		storm: ['cypress', 'grouse', 'seymour'],
		avalanche: 'North Shore',
		avalancheUrl: 'https://avalanche.ca/forecasts',
		snotel: [],
		access: [
			{ area: 'Cypress Bowl & Hollyburn', id: 'bc-cypress-bowl-rd' },
			{ area: 'Mt Seymour & Brockton', id: 'bc-mt-seymour-rd' }
		],
		bounds: [
			[-123.32, 49.26],
			[-122.88, 49.44]
		]
	}
];

export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;
export const DEFAULT_REGION: RegionId = 'ogden-valley';

/** Ski areas in an area's regions (resort lists show the area you're in, not every state). */
export const areaResortIds = (area: AreaId): Set<string> =>
	new Set(REGIONS.filter((r) => r.area === area).flatMap((r) => r.resortIds));

/** Corridors in an area's regions. */
export const areaCorridorIds = (area: AreaId): Set<string> =>
	new Set(REGIONS.filter((r) => r.area === area).flatMap((r) => r.corridorIds));
