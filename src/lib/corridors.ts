// Corridor configuration. This file is config, not data: it says *where* to
// look in each live feed. It never states a road status.
//
// Every ID and name below was confirmed against the live UDOT API on
// 2026-12-07 with scripts/inspect-udot.ts (see test/recorded/).

/** [minLat, minLon, maxLat, maxLon] */
export type BBox = [number, number, number, number];

export interface CorridorConfig {
	id: string;
	/** 'valley' roads make up the Ogden Valley road list; 'statewide' are resort access roads elsewhere. */
	region?: 'valley' | 'statewide';
	name: string;
	/** Short route label shown on cards. */
	route: string;
	/** From → to, for the detail header. */
	extent: string;
	/** Normalized route numbers (see normalizeRoadway). Empty for non-state roads. */
	routes: string[];
	/** Text patterns for roads with no state route number (case-insensitive). */
	roadwayPatterns?: string[];
	/** Events/signs must fall inside this box to belong to the corridor. */
	bbox: BBox;
	/** Optional wider box for approach signs (e.g. the canyon-mouth sign in Ogden). */
	signBbox?: BBox;
	/** UDOT v3 road-condition segments. Matched by id or exact name. */
	roadConditionSegments: { id: number; name: string }[];
	/** UDOT forecast driving-condition segments (by Roadway name). */
	forecastSegments: string[];
	/** Camera IDs (from the official Ogden Valley page, reconciled with the API). */
	cameraIds: number[];
	/** UDOT weather station IDs. */
	stationIds: number[];
	/** UDOT mountain-pass IDs. */
	passIds: number[];
	/** Patterns that tie an Ogden Valley closure notice to this corridor. */
	noticePatterns: string[];
	/** Key into NWS_POINTS. */
	nwsPoint: string;
	/** Seasonal corridors can be closed by a notice until a reopening notice. */
	seasonal: boolean;
	/**
	 * Map geometry for roads UDOT publishes no polyline for. Shape only — it
	 * never implies a status. Encoded polyline (precision 5).
	 */
	geometry?: { polyline: string; source: string };
}

/** Valley-wide filter box. Tuned against the 2026-12-07 recordings. */
export const VALLEY_BBOX: BBox = [41.08, -112.0, 41.6, -111.1];

export const CORRIDORS: CorridorConfig[] = [
	{
		id: 'ogden-canyon',
		name: 'Ogden Canyon',
		route: 'SR-39',
		extent: 'Ogden to Pineview & Huntsville',
		routes: ['SR-39'],
		// West edge at the canyon mouth: SR-39 events in Ogden city (12th St) fall outside.
		bbox: [41.22, -111.925, 41.29, -111.774],
		signBbox: [41.22, -111.945, 41.29, -111.774],
		roadConditionSegments: [{ id: 333, name: 'SR-39 Ogden to Jct. SR-167 Trappers Loop' }],
		forecastSegments: [],
		cameraIds: [179479, 178954, 178920],
		stationIds: [1650126, 1650186],
		passIds: [6],
		noticePatterns: ['ogden canyon'],
		nwsPoint: 'ogden-canyon',
		seasonal: false
	},
	{
		id: 'trappers-loop',
		name: 'Trappers Loop',
		route: 'SR-167',
		extent: 'Mountain Green to Huntsville',
		routes: ['SR-167'],
		bbox: [41.13, -111.84, 41.27, -111.74],
		roadConditionSegments: [{ id: 335, name: 'SR-167 Trappers Loop I-84 to Huntsville' }],
		forecastSegments: [],
		cameraIds: [178027],
		stationIds: [1650142],
		passIds: [71],
		noticePatterns: ['trappers loop', 'sr-167', 'sr 167'],
		nwsPoint: 'huntsville',
		seasonal: false
	},
	{
		id: 'weber-canyon',
		name: 'Weber Canyon',
		route: 'I-84',
		extent: 'Uintah to Mountain Green',
		routes: ['I-84'],
		bbox: [41.1, -111.945, 41.17, -111.78],
		roadConditionSegments: [{ id: 338, name: 'I-84 Uintah Jct to Jct SR-167 at Mountain Green' }],
		forecastSegments: ['I-84 Uintah Jct to Jct SR-167 at Mountain Green'],
		cameraIds: [177383, 180009, 178208, 178378, 178367, 179622],
		stationIds: [1650062, 1650252],
		passIds: [],
		noticePatterns: ['weber canyon', 'i-84', 'i 84'],
		nwsPoint: 'weber-canyon',
		seasonal: false
	},
	{
		id: 'snowbasin',
		name: 'Snowbasin Road',
		route: 'SR-226',
		extent: 'Trappers Loop to Snowbasin',
		routes: ['SR-226'],
		bbox: [41.19, -111.88, 41.235, -111.8],
		roadConditionSegments: [{ id: 336, name: 'SR-226 to Snowbasin' }],
		forecastSegments: [],
		cameraIds: [179250],
		stationIds: [],
		passIds: [8],
		noticePatterns: ['snowbasin road', 'sr-226', 'sr 226'],
		nwsPoint: 'snowbasin',
		seasonal: false
	},
	{
		id: 'powder-mountain',
		name: 'Powder Mountain Road',
		route: 'SR-158',
		extent: 'Eden to Powder Mountain',
		routes: ['SR-158'],
		bbox: [41.25, -111.87, 41.4, -111.76],
		roadConditionSegments: [{ id: 334, name: 'SR-158 to Powder Mountain' }],
		forecastSegments: [],
		cameraIds: [179759, 179677],
		stationIds: [1650271],
		passIds: [7],
		noticePatterns: ['powder mountain road', 'sr-158', 'sr 158'],
		nwsPoint: 'powder-mountain',
		seasonal: false
	},
	{
		id: 'north-ogden-divide',
		name: 'North Ogden Divide',
		route: 'County road',
		extent: 'North Ogden to Liberty',
		routes: [],
		roadwayPatterns: ['north ogden canyon', 'north ogden divide'],
		bbox: [41.3, -111.94, 41.35, -111.85],
		// UDOT publishes no road-condition segment for this county road (confirmed 2026-12-07).
		roadConditionSegments: [],
		forecastSegments: [],
		cameraIds: [178351],
		stationIds: [1650192],
		passIds: [],
		noticePatterns: ['north ogden divide', 'north ogden canyon'],
		nwsPoint: 'nordic-valley',
		seasonal: false,
		geometry: {
			// North Ogden Canyon Road, OSM ways 10208852, 768562812, 768562813, 710760898, 10208848
			// (North Ogden → 4100 N, Liberty). Fetched 2026-12-07 from api.openstreetmap.org.
			polyline:
				'i_e{FntejTPm@R_@\\o@R]Vm@l@_CZgBVuAb@_B\\q@Xi@tEqEv@{@`AcBZe@Z[\\U|As@r@o@jAsAbCcEVi@Lk@\\gDPaAf@}BDo@?c@K_CBs@ReB@g@C]KYm@iAMi@C[Dc@H]JQdB}ARYPa@Jg@Da@@c@G[M]]s@I_@A_@B_@F[R{@Hk@@m@CiABk@JkADmCCm@Q{@Ck@C}@]sCO{@]gAMyAKk@]mAKg@E_@OqCIk@{@aDk@qAQk@O_AW{@[q@qEmGw@mA{@yAUSa@Ug@Qi@Ke@Eg@B}B`@g@A]GYOUQUSOYK_@Ic@Aa@@k@Fy@N}A?g@Ce@Ie@Oa@Sa@yAgBg@u@oBsDgAuAU[O[o@eDGg@Cq@@s@PcC@o@Aq@m@uGo@iD_@}BMiAEmAKcEKaAWgAYgASoA_@aE]aCw@}CY_AKq@QoAYgCKq@K]OYQUWQo@_@WSSYw@iA[_@e@_@kBu@mAm@YI]E[Bo@L_@P}@v@_@VYNa@DWAWEYIoAw@YK]EoCPYHWPs@z@UPULk@PKFsAx@m@Rw@`@u@d@UNYPuB~@cBp@i@VoCfBoDlCg@d@YTQHUB[EMKOMKSMY}AsGKq@Ce@Cs@@s@F{ECsBAkA@g@Bg@HaALw@TyABi@?{@SoGGi@Kc@M_@s@_BGUE_@Ag@LiA`@cDReAN]Vc@f@o@|C_ER]Ni@',
			source: '© OpenStreetMap contributors (ODbL)'
		}
	},
	{
		id: 'monte-cristo',
		name: 'Monte Cristo',
		route: 'SR-39',
		extent: 'Huntsville to Woodruff',
		routes: ['SR-39'],
		bbox: [41.24, -111.774, 41.6, -111.1],
		roadConditionSegments: [{ id: 331, name: 'SR-39 Jct. SR-167 Trappers Loop to Monte Cristo Gate' }],
		forecastSegments: [],
		cameraIds: [179675, 178262],
		stationIds: [1650260],
		passIds: [5],
		noticePatterns: ['monte cristo'],
		nwsPoint: 'huntsville',
		seasonal: true
	}
];

/**
 * Roads outside Ogden Valley: the other regions' canyon and access roads plus
 * resort access roads elsewhere. Same UDOT feeds and status rules. Segment,
 * camera, station and pass IDs confirmed against the live UDOT API on
 * 2026-12-07 (cameras/stations within 300 m of the segment polyline).
 */
const statewide = (
	c: Omit<
		CorridorConfig,
		'region' | 'forecastSegments' | 'cameraIds' | 'stationIds' | 'passIds' | 'noticePatterns' | 'seasonal'
	> &
		Partial<Pick<CorridorConfig, 'cameraIds' | 'stationIds' | 'passIds' | 'seasonal'>>
): CorridorConfig => ({
	region: 'statewide',
	forecastSegments: [],
	cameraIds: [],
	stationIds: [],
	passIds: [],
	noticePatterns: [],
	seasonal: false,
	...c
});

export const STATEWIDE_CORRIDORS: CorridorConfig[] = [
	// — Salt Lake: Cottonwood canyons and Parleys
	statewide({
		id: 'little-cottonwood',
		name: 'Little Cottonwood Canyon',
		route: 'SR-210',
		extent: 'Wasatch Blvd to Alta',
		routes: ['SR-210'],
		bbox: [40.55, -111.82, 40.63, -111.6],
		roadConditionSegments: [
			{ id: 398, name: 'SR-210 Mouth of Little Cottonwood to SR-190' },
			{ id: 295, name: 'SR-210 Upper Little Cottonwood Canyon' }
		],
		cameraIds: [178182, 179317, 178493, 178421],
		stationIds: [1650226, 1844865],
		nwsPoint: 'alta'
	}),
	statewide({
		id: 'big-cottonwood',
		name: 'Big Cottonwood Canyon',
		route: 'SR-190',
		extent: 'Canyon mouth to Brighton',
		routes: ['SR-190'],
		bbox: [40.594, -111.8, 40.662, -111.57],
		roadConditionSegments: [
			{ id: 396, name: 'SR-190 Big Cottonwood Canyon Mouth to Spruces' },
			{ id: 397, name: 'SR-190 Spruces and above' }
		],
		cameraIds: [177806, 177824, 179390, 177322],
		stationIds: [1650085, 1650206],
		nwsPoint: 'brighton'
	}),
	statewide({
		id: 'parleys',
		name: 'Parleys Canyon',
		route: 'I-80',
		extent: 'Salt Lake City to Jeremy Ranch',
		routes: ['I-80'],
		bbox: [40.7, -111.818, 40.766, -111.572],
		roadConditionSegments: [
			{ id: 390, name: 'I-80 Parleys Canyon' },
			{ id: 391, name: 'I-80 Parleys Summit' }
		],
		cameraIds: [179920, 179588, 179532, 179189],
		stationIds: [1650059, 1650136],
		passIds: [9],
		nwsPoint: 'park-city'
	}),
	// — Park City
	statewide({
		id: 'i80-kimball',
		name: 'I-80 Kimball Junction',
		route: 'I-80',
		extent: 'Jeremy Ranch to Silver Creek Junction',
		routes: ['I-80'],
		bbox: [40.712, -111.572, 40.764, -111.488],
		roadConditionSegments: [{ id: 392, name: 'I-80 Jeremy Ranch to US 40 at Silver Ck Jct' }],
		cameraIds: [179988, 179197, 179989],
		stationIds: [1650060, 1650138],
		nwsPoint: 'park-city'
	}),
	statewide({
		id: 'sr-224',
		name: 'Kimball Junction to Park City',
		route: 'SR-224',
		extent: 'Kimball Junction to Park City',
		routes: ['SR-224'],
		bbox: [40.666, -111.557, 40.738, -111.512],
		roadConditionSegments: [{ id: 360, name: 'SR-224 Kimball Jct to Park City' }],
		cameraIds: [177721, 178084, 178479],
		stationIds: [1650052, 1650236],
		nwsPoint: 'park-city'
	}),
	statewide({
		id: 'deer-valley-dr',
		name: 'Deer Valley Dr & Marsac Ave',
		route: 'SR-224',
		extent: 'Park City to Empire Pass',
		routes: ['SR-224'],
		bbox: [40.596, -111.534, 40.666, -111.484],
		roadConditionSegments: [{ id: 361, name: 'SR-224 Park City to Empire Pass' }],
		cameraIds: [179685, 178272, 177340],
		stationIds: [1650114],
		passIds: [74],
		nwsPoint: 'deer-valley'
	}),
	statewide({
		id: 'us-40-heber',
		name: 'US-40 to Heber',
		route: 'US-40',
		extent: 'Silver Creek Junction to Mayflower Summit',
		routes: ['US-40'],
		bbox: [40.615, -111.509, 40.743, -111.431],
		roadConditionSegments: [{ id: 359, name: 'US-40 Silver Ck Jct to Mayflower Summit' }],
		cameraIds: [179612, 179815, 178964],
		stationIds: [1650066],
		passIds: [11],
		nwsPoint: 'park-city'
	}),
	statewide({
		id: 'sr-248',
		name: 'SR-248 to Kamas',
		route: 'SR-248',
		extent: 'Quinns Junction to Kamas',
		routes: ['SR-248'],
		bbox: [40.624, -111.472, 40.694, -111.271],
		roadConditionSegments: [{ id: 364, name: 'SR-248 Quinns Jct to Kamas' }],
		cameraIds: [178042, 178744],
		stationIds: [1650145],
		passIds: [75],
		nwsPoint: 'park-city'
	}),
	// — Provo / Sundance
	statewide({
		id: 'provo-canyon',
		name: 'Provo Canyon',
		route: 'US-189',
		extent: 'Orem to Deer Creek Dam',
		routes: ['US-189'],
		bbox: [40.303, -111.666, 40.466, -111.462],
		roadConditionSegments: [{ id: 373, name: 'US-189 Provo Canyon' }],
		cameraIds: [178579, 177938, 177604, 177619],
		stationIds: [1650162, 1650069, 1650163],
		passIds: [17],
		nwsPoint: 'sundance'
	}),
	statewide({
		id: 'sr-92-sundance',
		name: 'SR-92 to Sundance',
		route: 'SR-92',
		extent: 'Provo Canyon to Sundance',
		routes: ['SR-92'],
		bbox: [40.355, -111.592, 40.403, -111.546],
		roadConditionSegments: [{ id: 389, name: 'SR-92 to Sundance' }],
		cameraIds: [178717],
		nwsPoint: 'sundance'
	}),
	statewide({
		id: 'american-fork-canyon',
		name: 'American Fork Canyon',
		route: 'SR-92',
		extent: 'Highland to Tibble Fork (Alpine Loop)',
		routes: ['SR-92'],
		bbox: [40.422, -111.762, 40.464, -111.631],
		roadConditionSegments: [{ id: 371, name: 'SR-92 American Fork Canyon' }],
		cameraIds: [179928, 178254, 178770],
		stationIds: [1650253],
		passIds: [15],
		nwsPoint: 'sundance'
	}),
	// — Logan / Cache Valley
	statewide({
		id: 'sardine-canyon',
		name: 'Sardine Canyon',
		route: 'US-89/91',
		extent: 'Brigham City to Logan',
		routes: ['US-89', 'US-91'],
		bbox: [41.476, -112.064, 41.735, -111.825],
		roadConditionSegments: [
			{ id: 352, name: 'US-89/91 I-15 to Wellsville via Sardine Summit' },
			{ id: 346, name: 'US-89/91 Wellsville to Logan' }
		],
		cameraIds: [177522, 178697, 178715],
		stationIds: [1650064, 1650100],
		passIds: [3],
		nwsPoint: 'beaver-mountain'
	}),
	statewide({
		id: 'logan-canyon',
		name: 'Logan Canyon',
		route: 'US-89',
		extent: 'Logan to Beaver Mountain & Bear Lake',
		routes: ['US-89'],
		bbox: [41.735, -111.82, 41.98, -111.4],
		roadConditionSegments: [
			{ id: 347, name: 'US-89 Lower Logan Canyon' },
			{ id: 351, name: 'US-89 Upper Logan Canyon and Logan Summit' }
		],
		cameraIds: [178219, 177497],
		passIds: [4],
		nwsPoint: 'beaver-mountain'
	}),
	// — Southern Utah resort access
	statewide({
		id: 'sr-143',
		name: 'Parowan to Brian Head',
		route: 'SR-143',
		extent: 'Parowan to Brian Head',
		routes: ['SR-143'],
		bbox: [37.65, -112.9, 37.88, -112.78],
		roadConditionSegments: [{ id: 314, name: 'SR-143 Parowan to Brian Head' }],
		nwsPoint: 'brian-head'
	}),
	statewide({
		id: 'sr-153',
		name: 'Beaver to Eagle Point',
		route: 'SR-153',
		extent: 'Beaver to Elk Meadows',
		routes: ['SR-153'],
		bbox: [38.25, -112.66, 38.36, -112.35],
		roadConditionSegments: [{ id: 405, name: 'SR-153 Beaver to Elk Meadows' }],
		nwsPoint: 'eagle-point'
	})
];

/** Every corridor the poller resolves: the valley roads plus statewide access roads. */
export const ALL_CORRIDORS: CorridorConfig[] = [...CORRIDORS, ...STATEWIDE_CORRIDORS];

export const CORRIDOR_BY_ID: Record<string, CorridorConfig> = Object.fromEntries(
	ALL_CORRIDORS.map((c) => [c.id, c])
);

/** NWS points used by the official Ogden Valley page. */
/**
 * NWS points. `periods`: fetch the text forecast (valley points). `grid`: fetch
 * the quantitative snowfall forecast (resort points, for the 7-day storm watch).
 */
export const NWS_POINTS: {
	key: string;
	name: string;
	lat: number;
	lon: number;
	periods?: boolean;
	grid?: boolean;
}[] = [
	{ key: 'ogden-canyon', name: 'Ogden Canyon', lat: 41.247, lon: -111.886 },
	{ key: 'huntsville', name: 'Huntsville', lat: 41.258, lon: -111.762 },
	{ key: 'powder-mountain', name: 'Powder Mountain', lat: 41.3805, lon: -111.7838, grid: true },
	{ key: 'snowbasin', name: 'Snowbasin', lat: 41.221, lon: -111.85, grid: true },
	{ key: 'weber-canyon', name: 'Weber Canyon', lat: 41.141, lon: -111.864 },
	{ key: 'mountain-green', name: 'Mountain Green', lat: 41.149, lon: -111.796 },
	// Nordic Valley Road at the resort (OSM / Nominatim, 2026-12-07).
	{ key: 'nordic-valley', name: 'Nordic Valley', lat: 41.3108, lon: -111.8595, grid: true },
	// Statewide ski areas (approximate base areas): quantitative snowfall only.
	{ key: 'alta', name: 'Alta', lat: 40.5884, lon: -111.6386, grid: true },
	{ key: 'snowbird', name: 'Snowbird', lat: 40.581, lon: -111.6566, grid: true },
	{ key: 'brighton', name: 'Brighton', lat: 40.598, lon: -111.5832, grid: true },
	{ key: 'solitude', name: 'Solitude', lat: 40.6199, lon: -111.5919, grid: true },
	{ key: 'park-city', name: 'Park City', lat: 40.6514, lon: -111.508, grid: true },
	{ key: 'deer-valley', name: 'Deer Valley', lat: 40.6374, lon: -111.4783, grid: true },
	{ key: 'woodward', name: 'Woodward Park City', lat: 40.7517, lon: -111.5713, grid: true },
	{ key: 'sundance', name: 'Sundance', lat: 40.392, lon: -111.579, grid: true },
	{
		key: 'beaver-mountain',
		name: 'Beaver Mountain',
		lat: 41.9682,
		lon: -111.5441,
		grid: true
	},
	{ key: 'cherry-peak', name: 'Cherry Peak', lat: 41.927, lon: -111.756, grid: true },
	{ key: 'brian-head', name: 'Brian Head', lat: 37.702, lon: -112.85, grid: true },
	{ key: 'eagle-point', name: 'Eagle Point', lat: 38.32, lon: -112.384, grid: true }
];

/** NRCS SNOTEL stations (confirmed in the AWDB station list 2026-12-07): the valley plus the nearest station to each Utah ski area. */
export const SNOTEL_STATIONS: {
	triplet: string;
	name: string;
	elevationFt: number;
	lat: number;
	lon: number;
}[] = [
	{ triplet: '1300:UT:SNTL', name: 'Powder Mountain', elevationFt: 8490, lat: 41.37428, lon: -111.76673 },
	{ triplet: '332:UT:SNTL', name: 'Ben Lomond Peak', elevationFt: 7690, lat: 41.37603, lon: -111.94405 },
	{ triplet: '582:UT:SNTL', name: 'Little Bear', elevationFt: 6540, lat: 41.40562, lon: -111.82607 },
	{ triplet: '634:UT:SNTL', name: 'Monte Cristo', elevationFt: 8930, lat: 41.46547, lon: -111.49688 },
	{ triplet: '533:UT:SNTL', name: 'Horse Ridge', elevationFt: 8210, lat: 41.31372, lon: -111.44624 },
	{ triplet: '333:UT:SNTL', name: 'Ben Lomond Trail', elevationFt: 5970, lat: 41.38291, lon: -111.92103 },
	{ triplet: '1308:UT:SNTL', name: 'Atwater', elevationFt: 8750, lat: 40.59124, lon: -111.63775 },
	{ triplet: '766:UT:SNTL', name: 'Snowbird', elevationFt: 9170, lat: 40.56914, lon: -111.65852 },
	{ triplet: '366:UT:SNTL', name: 'Brighton', elevationFt: 8790, lat: 40.59936, lon: -111.58167 },
	{ triplet: '814:UT:SNTL', name: 'Thaynes Canyon', elevationFt: 9260, lat: 40.6235, lon: -111.53322 },
	{ triplet: '684:UT:SNTL', name: 'Parleys Summit', elevationFt: 7590, lat: 40.76184, lon: -111.62917 },
	{ triplet: '1115:UT:SNTL', name: 'Klondike Narrows', elevationFt: 7280, lat: 41.96769, lon: -111.59713 },
	{ triplet: '823:UT:SNTL', name: 'Tony Grove Lake', elevationFt: 8450, lat: 41.89833, lon: -111.62957 },
	{ triplet: '820:UT:SNTL', name: 'Timpanogos Divide', elevationFt: 8180, lat: 40.42817, lon: -111.61633 },
	{ triplet: '1154:UT:SNTL', name: 'Brian Head', elevationFt: 10040, lat: 37.67994, lon: -112.85674 },
	{ triplet: '339:UT:SNTL', name: 'Big Flat', elevationFt: 10320, lat: 38.30183, lon: -112.35672 }
];

/** Valley / backcountry stations shown in the Ogden-area snowpack list. */
export const VALLEY_SNOTEL = ['1300:UT:SNTL', '332:UT:SNTL', '582:UT:SNTL', '634:UT:SNTL', '533:UT:SNTL'];

/**
 * Utah ski areas → nearest SNOTEL station (straight-line distance computed
 * 2026-12-07 from approximate base-area coordinates). Snowbasin is omitted:
 * no station within 15 km.
 */
export const UTAH_RESORT_SNOW: { resort: string; region: string; triplet: string; km: number }[] = [
	{ resort: 'Powder Mountain', region: 'Ogden Valley', triplet: '1300:UT:SNTL', km: 1.3 },
	{ resort: 'Nordic Valley', region: 'Ogden Valley', triplet: '333:UT:SNTL', km: 9.5 },
	{ resort: 'Alta', region: 'Little Cottonwood', triplet: '1308:UT:SNTL', km: 0.3 },
	{ resort: 'Snowbird', region: 'Little Cottonwood', triplet: '766:UT:SNTL', km: 1.3 },
	{ resort: 'Brighton', region: 'Big Cottonwood', triplet: '366:UT:SNTL', km: 0.2 },
	{ resort: 'Solitude', region: 'Big Cottonwood', triplet: '366:UT:SNTL', km: 2.4 },
	{ resort: 'Park City', region: 'Park City', triplet: '814:UT:SNTL', km: 3.8 },
	{ resort: 'Deer Valley', region: 'Park City', triplet: '814:UT:SNTL', km: 4.9 },
	{ resort: 'Woodward Park City', region: 'Park City', triplet: '684:UT:SNTL', km: 5.0 },
	{ resort: 'Sundance', region: 'Provo Canyon', triplet: '820:UT:SNTL', km: 5.1 },
	{ resort: 'Beaver Mountain', region: 'Logan Canyon', triplet: '1115:UT:SNTL', km: 4.4 },
	{ resort: 'Cherry Peak', region: 'Cache Valley', triplet: '823:UT:SNTL', km: 10.9 },
	{ resort: 'Brian Head', region: 'Southern Utah', triplet: '1154:UT:SNTL', km: 2.5 },
	{ resort: 'Eagle Point', region: 'Southern Utah', triplet: '339:UT:SNTL', km: 3.1 }
];
