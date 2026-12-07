// Corridor configuration. This file is config, not data: it says *where* to
// look in each live feed. It never states a road status.
//
// Every ID and name below was confirmed against the live UDOT API on
// 2026-12-07 with scripts/inspect-udot.ts (see test/recorded/).

/** [minLat, minLon, maxLat, maxLon] */
export type BBox = [number, number, number, number];

export interface CorridorConfig {
	id: string;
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

export const CORRIDOR_BY_ID: Record<string, CorridorConfig> = Object.fromEntries(
	CORRIDORS.map((c) => [c.id, c])
);

/** NWS points used by the official Ogden Valley page. */
export const NWS_POINTS: { key: string; name: string; lat: number; lon: number }[] = [
	{ key: 'ogden-canyon', name: 'Ogden Canyon', lat: 41.247, lon: -111.886 },
	{ key: 'huntsville', name: 'Huntsville', lat: 41.258, lon: -111.762 },
	{ key: 'powder-mountain', name: 'Powder Mountain', lat: 41.3805, lon: -111.7838 },
	{ key: 'snowbasin', name: 'Snowbasin', lat: 41.221, lon: -111.85 },
	{ key: 'weber-canyon', name: 'Weber Canyon', lat: 41.141, lon: -111.864 },
	{ key: 'mountain-green', name: 'Mountain Green', lat: 41.149, lon: -111.796 },
	// Nordic Valley Road at the resort (OSM / Nominatim, 2026-12-07).
	{ key: 'nordic-valley', name: 'Nordic Valley', lat: 41.3108, lon: -111.8595 }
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
