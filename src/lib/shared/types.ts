// Snapshot types shared by the Worker (producer) and the app (consumer).
// All timestamps are epoch milliseconds. `null` means the source did not
// provide a usable timestamp — never substitute a guess.

export const SNAPSHOT_VERSION = 1 as const;

export type Status = 'CLOSED' | 'RESTRICTED' | 'DELAYS' | 'CAUTION' | 'OPEN' | 'UNKNOWN';

export type SourceName =
	| 'udot-events'
	| 'udot-roadconditions'
	| 'udot-cameras'
	| 'udot-messagesigns'
	| 'udot-mountainpasses'
	| 'udot-alerts'
	| 'udot-servicevehicles'
	| 'udot-futuredrivingconditions'
	| 'udot-weatherstations'
	| 'ov-notices'
	| 'ov-parking'
	| 'nws-forecast'
	| 'nws-alerts'
	| 'nrcs-snotel'
	| 'nac-avalanche'
	| 'nws-snowfall'
	| 'open-meteo'
	| 'ski-utah'
	| 'nrcs-season'
	| 'caltrans-cc'
	| 'caltrans-lcs'
	| 'caltrans-cctv'
	| 'resort-sites'
	| 'drivebc-events'
	| 'drivebc-webcams'
	| 'avcan'
	| 'bc-forecast'
	| 'ec-warnings';

export const SOURCE_LABELS: Record<SourceName, string> = {
	'udot-events': 'UDOT Traffic — events',
	'udot-roadconditions': 'UDOT Traffic — road conditions',
	'udot-cameras': 'UDOT Traffic — cameras',
	'udot-messagesigns': 'UDOT Traffic — message signs',
	'udot-mountainpasses': 'UDOT Traffic — mountain passes',
	'udot-alerts': 'UDOT Traffic — alerts',
	'udot-servicevehicles': 'UDOT Traffic — snow plows',
	'udot-futuredrivingconditions': 'UDOT Traffic — forecast driving conditions',
	'udot-weatherstations': 'UDOT Traffic — weather stations',
	'ov-notices': 'UDOT Ogden Valley — closure notices',
	'ov-parking': 'UDOT Ogden Valley — resort parking',
	'nws-forecast': 'National Weather Service — forecast',
	'nws-alerts': 'National Weather Service — alerts',
	'nrcs-snotel': 'NRCS SNOTEL — snow stations',
	'nrcs-season': 'NRCS SNOTEL — season snow depth (this and last season)',
	'nac-avalanche': 'Utah Avalanche Center via avalanche.org',
	'nws-snowfall': 'National Weather Service — snowfall forecast',
	'open-meteo': 'Open-Meteo — 16-day model outlook',
	'ski-utah': 'Ski Utah — resort snow report (lifts, runs, base)',
	'caltrans-cc': 'Caltrans — chain controls (Lake Tahoe)',
	'caltrans-lcs': 'Caltrans — lane closures (Lake Tahoe)',
	'caltrans-cctv': 'Caltrans — cameras (Lake Tahoe)',
	'resort-sites':
		'Resort websites — lifts and runs (Heavenly, Northstar, Kirkwood, Boreal, Cypress, Mt Seymour)',
	'drivebc-events': 'DriveBC — road events (North Shore)',
	'drivebc-webcams': 'DriveBC — webcams (North Shore)',
	avcan: 'Avalanche Canada — North Shore forecast',
	'bc-forecast': 'Open-Meteo — North Shore ski-area forecasts',
	'ec-warnings': 'Environment Canada — North Shore warnings'
};

export interface SourceHealth {
	ok: boolean;
	/** Last time this source was fetched successfully (our clock). */
	fetchedAt: number | null;
	/** Last time we attempted a fetch. */
	attemptedAt: number | null;
	error?: string;
	/** Records kept after filtering, for /api/health. */
	count?: number;
}

/** A pointer to the raw record a displayed value came from. */
export interface SourceRef {
	source: SourceName;
	id: string;
	label: string;
	/** Timestamp published by the source itself, if any. */
	timestamp: number | null;
	url?: string;
}

export interface RoadCondition {
	id: number;
	name: string;
	corridorId: string | null;
	roadCondition: string;
	weatherCondition: string;
	restriction: string;
	lastUpdated: number | null;
	polylines: string[];
}

export interface RoadEvent {
	id: number;
	corridorId: string;
	roadway: string;
	direction: string | null;
	type: string;
	subType: string | null;
	category: string | null;
	isFullClosure: boolean;
	severity: string | null;
	description: string;
	comment: string | null;
	location: string | null;
	mpStart: number | null;
	mpEnd: number | null;
	reported: number | null;
	lastUpdated: number | null;
	startDate: number | null;
	plannedEndDate: number | null;
	detourInstructions: string | null;
	polyline: string | null;
	detourPolyline: string | null;
	lat: number | null;
	lon: number | null;
	trafficRestrictions: string[];
}

interface CameraView {
	id: number;
	url: string;
	status: string;
	description: string | null;
}

export interface Camera {
	/** UDOT's camera Id: used for the image URL, but UDOT renumbers it. */
	id: number;
	/** Stable "Source:SourceId" key (e.g. "ADX:3376"): config, stars and lists use this. */
	key: string;
	/** '' for a resort camera that isn't on one of our corridors. */
	corridorId: string;
	name: string;
	roadway: string | null;
	direction: string | null;
	lat: number;
	lon: number;
	views: CameraView[];
}

export interface MessageSign {
	id: string;
	corridorId: string;
	name: string;
	roadway: string | null;
	direction: string | null;
	lat: number;
	lon: number;
	messages: string[];
	lastUpdated: number | null;
}

export interface Plow {
	id: string;
	lat: number;
	lon: number;
	heading: number | null;
	lastUpdated: number | null;
	/** Recent track from UDOT's EncodedPolyline, if any. */
	polyline: string | null;
}

export interface WeatherStation {
	id: number;
	corridorId: string;
	name: string;
	lat: number;
	lon: number;
	airTemp: number | null;
	surfaceTemp: number | null;
	surfaceStatus: string | null;
	windSpeed: number | null;
	windGust: number | null;
	windDirection: string | null;
	/** null when UDOT's timestamp was missing or implausible (e.g. in the future). */
	lastUpdated: number | null;
}

export interface MountainPass {
	id: number;
	corridorId: string;
	name: string;
	roadway: string;
	elevationFt: number | null;
	stationName: string | null;
	airTemp: number | null;
	surfaceTemp: number | null;
	surfaceStatus: string | null;
	windSpeed: number | null;
	windGust: number | null;
	windDirection: string | null;
	visibilityMi: number | null;
}

export interface DrivingForecast {
	id: number;
	corridorId: string;
	roadway: string;
	lastUpdated: number | null;
	periods: { timeframe: string; condition: string; reason: string }[];
}

export interface Notice {
	id: number;
	title: string;
	text: string;
	link: string;
	published: number | null;
	modified: number | null;
	corridorIds: string[];
	/** Derived only from the notice's own wording. */
	kind: 'closure' | 'reopening' | 'info';
}

export interface NwsPeriod {
	name: string;
	startTime: string;
	isDaytime: boolean;
	temperature: number | null;
	temperatureUnit: string;
	windSpeed: string | null;
	shortForecast: string;
	detailedForecast: string;
	precipChance: number | null;
}

export interface NwsAlert {
	id: string;
	event: string;
	headline: string | null;
	severity: string | null;
	onset: string | null;
	ends: string | null;
	sent: string | null;
	description: string;
	instruction: string | null;
}

export interface NwsPoint {
	key: string;
	name: string;
	lat: number;
	lon: number;
	forecastUrl: string | null;
	/** NWS zone URLs for this point (forecast zone + county), used to match alerts. */
	zones: string[];
	forecast: { updated: number | null; fetchedAt: number; periods: NwsPeriod[] } | null;
	alerts: NwsAlert[];
	alertsFetchedAt: number | null;
	/** Who issued the forecast / alerts when not the NWS (BC). */
	provider?: { forecast: string; alerts: string };
	/** Gridpoint data URL (quantitative forecast). */
	gridUrl?: string | null;
	/** NWS quantitative snowfall forecast summed over the next 7 days, inches. */
	snow7d?: {
		inches: number;
		updated: number | null;
		fetchedAt: number;
		/** Forecast snowfall per local (America/Denver) day, inches. */
		days?: { date: string; inches: number }[];
	} | null;
}

interface ParkingLot {
	name: string;
	status: string;
}

export interface ResortParking {
	resort: 'powder-mountain' | 'snowbasin';
	/** The "updated" text exactly as published. */
	updatedText: string;
	updatedAt: number;
	lots: ParkingLot[];
	/** Snowbasin publishes a single fill gauge rather than named lots. */
	fillPercent: number | null;
	fillLabel: string | null;
}

export interface SnowStation {
	triplet: string;
	name: string;
	elevationFt: number;
	lat: number;
	lon: number;
	/** Latest hourly reading (station time converted to UTC). */
	depthIn: number | null;
	tempF: number | null;
	readingAt: number | null;
	/** Change in measured snow depth vs. the daily values 1 and 7 days earlier (not snowfall). */
	depthChange24h: number | null;
	depthChange7d: number | null;
	/** Snow water equivalent, latest daily value. */
	sweIn: number | null;
	/**
	 * Overnight figures for the backcountry report. Depth change is latest hourly vs the
	 * hourly reading 24 h earlier (sensor noise is about ±1″); SWE change is the last two
	 * daily values; the low is the coldest hourly reading in the last 12 h.
	 */
	overnight?: {
		depthChange24hIn: number | null;
		lowF: number | null;
		lowAt: number | null;
		temp24hAgoF: number | null;
		sweChange24hIn: number | null;
	};
}

/** Resort-reported conditions: the Ski Utah snow report, or the resort's own website (`via`). */
export interface ResortReport {
	resort: string;
	status: 'open' | 'opening' | 'closed' | 'unknown';
	/** Verbatim status line, e.g. "Open 9:15 AM - 4:30 PM", "Opening Dec 18". */
	statusText: string | null;
	/** Projected opening as published ("Dec 18"). */
	opening: string | null;
	hours: string | null;
	new24In: number | null;
	baseIn: number | null;
	/** When the resort last updated its report. */
	reportedAt: number | null;
	/** `total` is null when the source's total was below its open count (inconsistent). */
	lifts: { open: number; total: number | null } | null;
	runs: { open: number; total: number | null } | null;
	new48In: number | null;
	seasonIn: number | null;
	/** When we last read the resort's own page (lifts / runs). */
	detailAt: number | null;
	link: string;
	/** Where it was read when not Ski Utah, e.g. "skiheavenly.com". */
	via?: string;
}

export interface AvalancheZone {
	name: string;
	/** avalanche.org center id ("UAC", "SAC"); missing on snapshots from before Tahoe = UAC. */
	center?: string;
	/** "low" | "moderate" | "considerable" | "high" | "extreme" | "no rating" — as published. */
	danger: string;
	level: number;
	/** Official danger-scale colour from the feed. */
	color: string | null;
	travelAdvice: string;
	validFrom: number | null;
	validUntil: number | null;
	link: string;
	warning: string | null;
	/**
	 * Danger by aspect and elevation ("N-upper" … "NW-lower" → 1–5), when the forecast
	 * publishes it. avalanche.org's map layer doesn't; UAC's own API (token pending) does.
	 */
	rose?: Record<string, number> | null;
}

export interface CorridorStatus {
	id: string;
	status: Status;
	/** Plain-English reason, derived from the source items below. */
	reason: string;
	condition: {
		road: string;
		weather: string;
		restriction: string;
		segment: string;
		lastUpdated: number | null;
	} | null;
	eventIds: number[];
	noticeIds: number[];
	/** A delay estimate quoted from UDOT's own text (e.g. "delays up to 15 minutes"), if any. */
	delayNote: string | null;
	sources: SourceRef[];
	/** Newest source timestamp contributing to this status. */
	lastUpdated: number | null;
}

export interface ResortOutlook {
	resort: string;
	fetchedAt: number;
	/** date = YYYY-MM-DD (America/Denver); code = WMO weather code. */
	days: { date: string; snowIn: number | null; highF: number | null; code: number | null }[];
}

export interface Snapshot {
	version: typeof SNAPSHOT_VERSION;
	generatedAt: number;
	sources: Partial<Record<SourceName, SourceHealth>>;
	corridors: CorridorStatus[];
	events: RoadEvent[];
	roadConditions: RoadCondition[];
	cameras: Camera[];
	signs: MessageSign[];
	plows: Plow[];
	stations: WeatherStation[];
	passes: MountainPass[];
	drivingForecasts: DrivingForecast[];
	udotAlerts: { id: string; message: string; lastUpdated: number | null }[];
	weather: Record<string, NwsPoint>;
	parking: ResortParking[];
	notices: Notice[];
	snow: SnowStation[];
	avalanche: AvalancheZone[];
	/** Days 1–16 model outlook per ski area (Open-Meteo); the app shows days 8–15. */
	outlook?: ResortOutlook[];
	/** Resort-reported snow report (Ski Utah). */
	resortReports?: ResortReport[];
	/** Diagnostics for /api/health. */
	run?: { udotCalls: number; durationMs: number };
}
