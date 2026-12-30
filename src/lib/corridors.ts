// Corridor configuration. This file is config, not data: it says *where* to
// look in each live feed. It never states a road status.
//
// Every ID and name below was confirmed against the live UDOT API on
// 2026-12-07 with scripts/inspect-udot.ts (see test/recorded/). Road-condition
// segment names and the renumbered cameras were re-confirmed on 2026-12-24.

/** [minLat, minLon, maxLat, maxLon] */
export type BBox = [number, number, number, number];

import type { Agency } from './shared/agency';

export interface CorridorConfig {
	id: string;
	/** Who reports this road (UDOT when unset). */
	agency?: Agency;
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
	/**
	 * UDOT v3 road-condition segments, by RoadwayName without the trailing direction
	 * ("(NB)", "(EB)"…). UDOT renumbered and renamed every segment on ~2026-12-20 and
	 * now splits each road by direction, so names, not ids, are the stable key.
	 */
	roadConditionSegments: string[];
	/** UDOT forecast driving-condition segments (by Roadway name). */
	forecastSegments: string[];
	/** Camera IDs (from the official Ogden Valley page, reconciled with the API). */
	/**
	 * UDOT cameras as "Source:SourceId" (e.g. "ADX:3376"). UDOT renumbers camera Ids
	 * now and then (Dec 20 and Dec 28, 2026); Source + SourceId has stayed the same.
	 */
	cameraKeys: string[];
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
	/** Why UDOT has no report here (shown instead of "No UDOT report"). Must quote a fact, not a status. */
	noReport?: string;
	/** Where to check this road yourself when we have no feed (shown as a link). */
	infoUrl?: string;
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
		roadConditionSegments: ['SR-39 (SR-203 Harrison Blvd to SR-167 Trappers Loop)'],
		forecastSegments: [],
		cameraKeys: ['ADX:3947', 'ADX:2954', 'ADX:4068'],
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
		roadConditionSegments: ['SR-167 Trappers Loop (I-84 Mountain Green to SR-39)'],
		forecastSegments: [],
		cameraKeys: ['ADX:2929'],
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
		roadConditionSegments: ['I-84 (US-89 Uintah Junction to SR-167 Mountain Green)'],
		forecastSegments: ['I-84 Uintah Jct to Jct SR-167 at Mountain Green'],
		cameraKeys: ['ADX:4581', 'ADX:3740', 'ADX:2878', 'ADX:3582', 'ADX:3741', 'ADX:3216'],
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
		roadConditionSegments: ['SR-226 (SR-167 Trappers Loop to Snowbasin)'],
		forecastSegments: [],
		cameraKeys: ['ADX:2955'],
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
		roadConditionSegments: ['SR-158 (SR-39 Pineview Dam to Powder Mountain)'],
		forecastSegments: [],
		cameraKeys: ['ADX:4669', 'ADX:3009'],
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
		// UDOT's Ogden Valley road page (2026-12-24): "this county road is a more difficult route
		// than Ogden Canyon"; UDOT publishes no condition segment for it.
		noReport: "Weber County road — UDOT doesn't report its conditions. Check the camera.",
		roadConditionSegments: [],
		forecastSegments: [],
		cameraKeys: ['ADX:4102'],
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
		roadConditionSegments: ['SR-39 (SR-167 Trappers Loop to Monte Cristo Closure Gate)'],
		forecastSegments: [],
		cameraKeys: ['ADX:2983', 'ADX:3671'],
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
		'region' | 'forecastSegments' | 'cameraKeys' | 'stationIds' | 'passIds' | 'noticePatterns' | 'seasonal'
	> &
		Partial<Pick<CorridorConfig, 'cameraKeys' | 'stationIds' | 'passIds' | 'seasonal'>>
): CorridorConfig => ({
	region: 'statewide',
	forecastSegments: [],
	cameraKeys: [],
	stationIds: [],
	passIds: [],
	noticePatterns: [],
	seasonal: false,
	...c
});

const STATEWIDE_CORRIDORS: CorridorConfig[] = [
	// — Salt Lake: Cottonwood canyons and Parleys
	statewide({
		id: 'little-cottonwood',
		name: 'Little Cottonwood Canyon',
		route: 'SR-210',
		extent: 'Wasatch Blvd to Alta',
		routes: ['SR-210'],
		bbox: [40.55, -111.82, 40.63, -111.6],
		roadConditionSegments: [
			'SR-210 (SR-209 Mouth of Little Cottonwood to White Pine)',
			'SR-210 (White Pine to Alta)'
		],
		cameraKeys: ['ADX:2649', 'ADX:3195', 'ADX:3197', 'ADX:3594', 'ADX:3592', 'ADX:4613'],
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
			'SR-190 (SR-210 Mouth of Big Cottonwood to Cardiff Fork)',
			'SR-190 (Cardiff Fork to Brighton)'
		],
		cameraKeys: ['ADX:3173', 'ADX:3175', 'ADX:3896', 'ADX:3915', 'ADX:3176'],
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
		roadConditionSegments: ["I-80 over Parley's Summit (I-215 Mouth of Parley's to SR-224 Kimball Junction)"],
		cameraKeys: ['ADX:2297', 'ADX:2365', 'ADX:4413', 'ADX:4064'],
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
		roadConditionSegments: [
			"I-80 over Parley's Summit (I-215 Mouth of Parley's to SR-224 Kimball Junction)",
			'I-80 (SR-224 Kimball Junction to SR-32 Wanship)'
		],
		cameraKeys: ['ADX:2374', 'ADX:2377', 'ADX:2379', 'ADX:2375'],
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
		roadConditionSegments: ['SR-224 (I-80 Kimball Junction to Swede Alley Park City)'],
		cameraKeys: ['ADX:3623', 'ADX:2479', 'ADX:3625', 'ADX:3087', 'ADX:2478', 'ADX:3622'],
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
		roadConditionSegments: ['SR-224 (Swede Alley Park City to Empire Pass)'],
		cameraKeys: ['ADX:3099', 'ADX:3377', 'ADX:3926'],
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
		roadConditionSegments: ['US-40 (I-80 Silver Creek Junction to US-40 Heber)'],
		cameraKeys: ['ADX:2399', 'ADX:2394', 'ADX:2936'],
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
		roadConditionSegments: ["SR-248 (US-40 Quinn's Junction to SR-32 Kamas)"],
		cameraKeys: ['ADX:3782', 'ADX:2937'],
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
		roadConditionSegments: ['US-189 Provo Canyon (SR-52 Orem to SR-113 Charleston)'],
		cameraKeys: ['ADX:3321', 'ADX:2788', 'ADX:2791', 'ADX:2813'],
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
		roadConditionSegments: ['SR-92 (US-191 Provo Canyon to Aspen Grove)'],
		cameraKeys: ['ADX:4692', 'ADX:4645'],
		nwsPoint: 'sundance'
	}),
	statewide({
		id: 'american-fork-canyon',
		name: 'American Fork Canyon',
		route: 'SR-92',
		extent: 'Highland to Tibble Fork (Alpine Loop)',
		routes: ['SR-92'],
		bbox: [40.422, -111.762, 40.464, -111.631],
		roadConditionSegments: ['SR-92 (Canyon Road Highland to Alpine Loop Closure Gate)'],
		cameraKeys: ['ADX:3763', 'ADX:3762', 'ADX:3759'],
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
			'US-89/91 over Sardine Summit (I-15 Brigham City to SR-23 Wellsville)',
			'US-89/91 (SR-23 Wellsville to SR-30 Logan)'
		],
		cameraKeys: ['ADX:4255', 'ADX:4252', 'ADX:4263'],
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
		roadConditionSegments: ['US-89 (US-91 Logan to SR-30 Garden City)'],
		cameraKeys: ['ADX:4589', 'ADX:4651', 'ADX:2986'],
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
		roadConditionSegments: ['SR-143 (SR-274 Parowan to Brian Head)'],
		cameraKeys: ['ADX:3282', 'ADX:2942'],
		nwsPoint: 'brian-head'
	}),
	statewide({
		id: 'sr-153',
		name: 'Beaver to Eagle Point',
		route: 'SR-153',
		extent: 'Beaver to Elk Meadows',
		routes: ['SR-153'],
		bbox: [38.25, -112.66, 38.36, -112.35],
		roadConditionSegments: [],
		cameraKeys: ['ADX:3246'],
		nwsPoint: 'eagle-point'
	})
];

/**
 * Lake Tahoe roads (California + Nevada). California roads come from Caltrans CWWP2
 * (chain controls, lane closures, cameras), matched by route + box; boxes were drawn
 * around the live chain-control points on 2026-12-29 so each point lands on one road.
 * Cameras are "CT:<Caltrans image name>" (the name in the image URL is stable).
 * Nevada roads have no feed we may use (NDOT isn't issuing API keys; nvroads.com's
 * robots.txt disallows its data endpoints), so they say so and link to nvroads.com.
 */
type TahoeInput = Omit<Parameters<typeof statewide>[0], 'roadConditionSegments'>;
const caltrans = (c: TahoeInput): CorridorConfig =>
	statewide({ agency: 'caltrans', roadConditionSegments: [], ...c });
const NDOT_NO_FEED = "NDOT isn't sharing live road data with apps right now. Check nvroads.com.";
const ndot = (c: Omit<TahoeInput, 'bbox'>): CorridorConfig =>
	statewide({
		agency: 'ndot',
		roadConditionSegments: [],
		bbox: [0, 0, 0, 0],
		noReport: NDOT_NO_FEED,
		infoUrl: 'https://www.nvroads.com',
		...c
	});

const TAHOE_CORRIDORS: CorridorConfig[] = [
	caltrans({
		id: 'i80-donner',
		name: 'I-80 Donner Summit',
		route: 'I-80',
		extent: 'Baxter to Truckee',
		routes: ['I-80'],
		bbox: [39.19, -120.8, 39.36, -120.175],
		cameraKeys: [
			'CT:hwy80atwhitmoregrade',
			'CT:hwy80atkingvalewb',
			'CT:hwy80atsodaspringseb',
			'CT:hwy80atcastlepeak',
			'CT:hwy80atdonnersummit',
			'CT:hwy80atdonnerlake'
		],
		nwsPoint: 'sugar-bowl'
	}),
	caltrans({
		id: 'i80-truckee-reno',
		name: 'I-80 Truckee to Reno',
		route: 'I-80',
		extent: 'Truckee to the Nevada line',
		routes: ['I-80'],
		bbox: [39.31, -120.175, 39.53, -119.9],
		cameraKeys: [
			'CT:hwy80atoldagsta',
			'CT:hwy80athwy89',
			'CT:hwy80at267',
			'CT:hwy80attruckeescales',
			'CT:hwy80atfloriston'
		],
		nwsPoint: 'truckee'
	}),
	caltrans({
		id: 'sr-89-north',
		name: 'SR-89 Truckee to Tahoe City',
		route: 'SR-89',
		extent: 'Truckee to Tahoe City',
		routes: ['SR-89'],
		// North edge below Prosser Dam Rd (SR-89 north to Sierraville is another road).
		bbox: [39.16, -120.215, 39.33, -120.14],
		cameraKeys: [
			'CT:hwy89atwestriver',
			'CT:hwy89atolympicvalley',
			'CT:hwy89atalpinemeadows',
			'CT:hwy89atrampart',
			'CT:hwy89athwy28'
		],
		nwsPoint: 'palisades'
	}),
	caltrans({
		id: 'sr-267',
		name: 'SR-267 Brockway Summit',
		route: 'SR-267',
		extent: 'Truckee to Kings Beach',
		routes: ['SR-267'],
		bbox: [39.24, -120.18, 39.345, -120.03],
		cameraKeys: ['CT:hwy267attruckeebypass', 'CT:hwy267atnorthstar', 'CT:hwy267atbrockwaysummit'],
		nwsPoint: 'northstar'
	}),
	caltrans({
		id: 'sr-28-north',
		name: 'SR-28 North Shore',
		route: 'SR-28',
		extent: 'Tahoe City to the Nevada line',
		routes: ['SR-28'],
		bbox: [39.16, -120.15, 39.245, -120.0],
		cameraKeys: ['CT:hwy28atdollar', 'CT:hwy28athwy267kingsbeach'],
		nwsPoint: 'truckee'
	}),
	caltrans({
		id: 'sr-89-west',
		name: 'SR-89 West Shore',
		route: 'SR-89',
		extent: 'Tahoe City to South Lake Tahoe via Emerald Bay',
		routes: ['SR-89'],
		// South of Tahoe City's chain-control points (39.166), which belong to SR-89 north.
		bbox: [38.92, -120.16, 39.164, -120.06],
		cameraKeys: ['CT:hwy89atfairwaydr', 'CT:hwy89atgranlibakken'],
		nwsPoint: 'homewood'
	}),
	caltrans({
		id: 'us-50-echo',
		name: 'US-50 Echo Summit',
		route: 'US-50',
		extent: 'Placerville to Meyers',
		routes: ['US-50'],
		bbox: [38.72, -120.8, 38.86, -120.0],
		cameraKeys: [
			'CT:hwy50atwrightslake1',
			'CT:hwy50attwinbridges',
			'CT:hwy50atsierraeb',
			'CT:hwy50atechosummit',
			'CT:hwy50atmeyers'
		],
		nwsPoint: 'sierra-at-tahoe'
	}),
	caltrans({
		id: 'sr-89-luther',
		name: 'SR-89 Luther Pass',
		route: 'SR-89',
		extent: 'Meyers to Picketts Junction',
		routes: ['SR-89'],
		// Stops at Picketts Junction: Woodfords, Markleeville and Monitor Pass are further south.
		bbox: [38.775, -120.03, 38.83, -119.915],
		nwsPoint: 'kirkwood'
	}),
	caltrans({
		id: 'sr-88-carson',
		name: 'SR-88 Carson Pass',
		route: 'SR-88',
		extent: 'Picketts Junction to Kirkwood',
		routes: ['SR-88'],
		bbox: [38.69, -120.085, 38.78, -119.92],
		nwsPoint: 'kirkwood'
	}),
	caltrans({
		id: 'sr-88-west',
		name: 'SR-88 Carson Spur',
		route: 'SR-88',
		extent: 'Jackson side to Kirkwood',
		routes: ['SR-88'],
		bbox: [38.5, -120.5, 38.71, -120.085],
		nwsPoint: 'kirkwood'
	}),
	ndot({
		id: 'nv-431',
		name: 'Mt Rose Highway',
		route: 'SR-431',
		extent: 'Reno to Incline Village',
		routes: [],
		nwsPoint: 'mt-rose'
	}),
	ndot({
		id: 'nv-28',
		name: 'SR-28 Incline Village',
		route: 'SR-28',
		extent: 'Crystal Bay to Incline Village',
		routes: [],
		nwsPoint: 'diamond-peak'
	}),
	ndot({
		id: 'nv-207',
		name: 'Kingsbury Grade',
		route: 'SR-207',
		extent: 'Stateline to Heavenly (Stagecoach, Boulder)',
		routes: [],
		nwsPoint: 'heavenly'
	}),
	ndot({
		id: 'nv-50',
		name: 'US-50 Spooner Summit',
		route: 'US-50',
		extent: 'Carson City to Stateline',
		routes: [],
		nwsPoint: 'heavenly'
	})
];

/** Every corridor the poller resolves: valley roads, Utah statewide access roads, Lake Tahoe. */
// BC North Shore: DriveBC (Open511 events and webcams). Events match by box and by
// road name, since North Shore roads off the highways carry no route number.
const drivebc = (c: Omit<TahoeInput, 'routes'> & { roadwayPatterns: string[] }): CorridorConfig =>
	statewide({ agency: 'drivebc', roadConditionSegments: [], routes: [], ...c });

const BC_CORRIDORS: CorridorConfig[] = [
	drivebc({
		id: 'bc-hwy1-north-shore',
		name: 'Upper Levels Highway',
		route: 'Hwy 1',
		extent: 'Horseshoe Bay to Ironworkers Bridge',
		roadwayPatterns: ['^Highway 1\\b'],
		bbox: [49.285, -123.29, 49.37, -123.0],
		cameraKeys: ['BC:1070', 'BC:1162', 'BC:618', 'BC:614', 'BC:854', 'BC:763'],
		nwsPoint: 'grouse'
	}),
	drivebc({
		id: 'bc-lions-gate',
		name: 'Lions Gate Bridge & Taylor Way',
		route: 'Hwy 99',
		extent: 'Stanley Park to Hwy 1',
		roadwayPatterns: ['^Highway 99\\b', 'Lions Gate', 'Taylor Way', 'Stanley Park Causeway'],
		bbox: [49.29, -123.145, 49.345, -123.12],
		cameraKeys: ['BC:18', 'BC:20', 'BC:21', 'BC:17'],
		nwsPoint: 'grouse'
	}),
	drivebc({
		id: 'bc-cypress-bowl-rd',
		name: 'Cypress Bowl Road',
		route: 'Cypress Bowl Rd',
		extent: 'Hwy 1 to Cypress Mountain',
		roadwayPatterns: ['Cypress Bowl'],
		bbox: [49.34, -123.25, 49.41, -123.18],
		cameraKeys: ['BC:1162'],
		nwsPoint: 'cypress'
	}),
	drivebc({
		id: 'bc-capilano-rd',
		name: 'Capilano Road & Nancy Greene Way',
		route: 'Capilano Rd',
		extent: 'Hwy 1 to Grouse Mountain',
		roadwayPatterns: ['Capilano Road', 'Nancy Greene'],
		bbox: [49.32, -123.13, 49.375, -123.09],
		cameraKeys: ['BC:624'],
		nwsPoint: 'grouse'
	}),
	drivebc({
		id: 'bc-mt-seymour-rd',
		name: 'Mt Seymour Parkway & Road',
		route: 'Mt Seymour Rd',
		extent: 'Hwy 1 to Mt Seymour',
		roadwayPatterns: ['Seymour'],
		bbox: [49.3, -123.0, 49.38, -122.92],
		cameraKeys: ['BC:1068'],
		nwsPoint: 'seymour'
	})
];

export const ALL_CORRIDORS: CorridorConfig[] = [
	...CORRIDORS,
	...STATEWIDE_CORRIDORS,
	...TAHOE_CORRIDORS,
	...BC_CORRIDORS
];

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
	{ key: 'eagle-point', name: 'Eagle Point', lat: 38.32, lon: -112.384, grid: true },
	// Lake Tahoe: towns for the region forecast, resorts at their base (OpenStreetMap, 2026-12-29).
	{ key: 'truckee', name: 'Truckee', lat: 39.328, lon: -120.183 },
	{ key: 'south-lake-tahoe', name: 'South Lake Tahoe', lat: 38.933, lon: -119.984 },
	{ key: 'palisades', name: 'Palisades Tahoe', lat: 39.1966, lon: -120.2345, grid: true },
	{ key: 'northstar', name: 'Northstar', lat: 39.2749, lon: -120.1197, grid: true },
	{ key: 'heavenly', name: 'Heavenly', lat: 38.9362, lon: -119.939, grid: true },
	{ key: 'kirkwood', name: 'Kirkwood', lat: 38.6758, lon: -120.0616, grid: true },
	{ key: 'sierra-at-tahoe', name: 'Sierra-at-Tahoe', lat: 38.8004, lon: -120.0808, grid: true },
	{ key: 'sugar-bowl', name: 'Sugar Bowl', lat: 39.3006, lon: -120.3355, grid: true },
	{ key: 'boreal', name: 'Boreal', lat: 39.3361, lon: -120.3502, grid: true },
	{ key: 'donner-ski-ranch', name: 'Donner Ski Ranch', lat: 39.3189, lon: -120.3311, grid: true },
	{ key: 'tahoe-donner', name: 'Tahoe Donner', lat: 39.3508, lon: -120.2636, grid: true },
	{ key: 'homewood', name: 'Homewood', lat: 39.0856, lon: -120.1613, grid: true },
	{ key: 'mt-rose', name: 'Mt Rose', lat: 39.3192, lon: -119.8837, grid: true },
	{ key: 'diamond-peak', name: 'Diamond Peak', lat: 39.2547, lon: -119.9141, grid: true }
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
	{ triplet: '339:UT:SNTL', name: 'Big Flat', elevationFt: 10320, lat: 38.30183, lon: -112.35672 },
	// Lake Tahoe (AWDB station list, 2026-12-29): the nearest active SNOTEL to each resort.
	{ triplet: '784:CA:SNTL', name: 'Palisades Tahoe', elevationFt: 8010, lat: 39.18986, lon: -120.26576 },
	{ triplet: '834:CA:SNTL', name: 'Truckee #2', elevationFt: 6500, lat: 39.30087, lon: -120.18407 },
	{ triplet: '518:CA:SNTL', name: 'Heavenly Valley', elevationFt: 8540, lat: 38.92431, lon: -119.91641 },
	{ triplet: '1067:CA:SNTL', name: 'Carson Pass', elevationFt: 8360, lat: 38.6927, lon: -120.0022 },
	{ triplet: '463:CA:SNTL', name: 'Echo Peak', elevationFt: 7650, lat: 38.849, lon: -120.0795 },
	{ triplet: '428:CA:SNTL', name: 'CSS Lab', elevationFt: 6890, lat: 39.32565, lon: -120.36807 },
	{ triplet: '848:CA:SNTL', name: 'Ward Creek #3', elevationFt: 6750, lat: 39.13545, lon: -120.21865 },
	{ triplet: '652:NV:SNTL', name: 'Mt Rose Ski Area', elevationFt: 8810, lat: 39.31573, lon: -119.89473 },
	{ triplet: '1242:NV:SNTL', name: 'Little Valley', elevationFt: 6500, lat: 39.25259, lon: -119.8771 },
	{ triplet: '809:CA:SNTL', name: 'Tahoe City Cross', elevationFt: 6760, lat: 39.17162, lon: -120.15362 }
];
