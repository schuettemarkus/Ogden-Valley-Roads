// Which road agency reports a corridor. Every status names its source, so
// "No report" always says whose report is missing.

export type Agency = 'udot' | 'caltrans' | 'ndot' | 'drivebc';

export const AGENCY_NAME: Record<Agency, string> = {
	udot: 'UDOT',
	caltrans: 'Caltrans',
	ndot: 'NDOT',
	drivebc: 'DriveBC'
};

/** "UDOT", "Caltrans"… for a corridor config (UDOT when unset). */
export const agencyName = (c: { agency?: Agency }) => AGENCY_NAME[c.agency ?? 'udot'];

/** Camera owner from its key: Caltrans cameras are "CT:…", the rest are UDOT's. */
export const cameraAgency = (key: string) =>
	key.startsWith('CT:') ? 'Caltrans' : key.startsWith('BC:') ? 'DriveBC' : 'UDOT';
