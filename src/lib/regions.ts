// UT Roads regions. Config only: which roads, resorts, weather point,
// avalanche zone and snow stations belong to each region. Never a status.

export type RegionId = 'ogden-valley' | 'salt-lake' | 'park-city' | 'provo' | 'logan';

/** Regions group into areas (a state or a ski region); each has its timezone and units. */
export type AreaId = 'utah' | 'tahoe' | 'bc';
export interface Area {
	id: AreaId;
	name: string;
	tz: string;
	/** Metric shows km, cm and °C (Canada); imperial shows mi, inches and °F. */
	units: 'imperial' | 'metric';
}
export const AREAS: Record<AreaId, Area> = {
	utah: { id: 'utah', name: 'Utah', tz: 'America/Denver', units: 'imperial' },
	tahoe: { id: 'tahoe', name: 'Lake Tahoe', tz: 'America/Los_Angeles', units: 'imperial' },
	bc: { id: 'bc', name: 'British Columbia', tz: 'America/Vancouver', units: 'metric' }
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
	}
];

export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;
export const DEFAULT_REGION: RegionId = 'ogden-valley';
