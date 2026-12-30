import type { Status } from '#lib/shared/types.ts';

export const STATUS_META: Record<
	Status,
	{ word: string; color: string; bg: string; icon: string; label: string; means: string }
> = {
	CLOSED: {
		word: 'Closed',
		label: 'Closed',
		color: 'var(--closed)',
		bg: 'var(--closed-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM7 12h10',
		means: 'UDOT reports a full closure, or a UDOT closure notice is in effect. Plan another way.'
	},
	RESTRICTED: {
		word: 'Restricted',
		label: 'Restricted — traction law or chains',
		color: 'var(--restricted)',
		bg: 'var(--restricted-bg)',
		icon: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5',
		means: 'Traction law or chain requirement reported. You need 4WD/AWD with proper tires, or chains.'
	},
	DELAYS: {
		word: 'Delays',
		label: 'Delays',
		color: 'var(--delays)',
		bg: 'var(--delays-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2',
		means: 'A crash or incident, or roadwork that closes lanes or alternates traffic. Expect to stop.'
	},
	CAUTION: {
		word: 'Caution',
		label: 'Caution — slick conditions',
		color: 'var(--caution)',
		bg: 'var(--caution-bg)',
		icon: 'M12 3.5 2.5 20h19L12 3.5ZM12 10v4.5M12 17.2v.3',
		means: 'Open, but UDOT reports wet, icy or snowy pavement or bad weather. Slow down.'
	},
	OPEN: {
		word: 'Open',
		label: 'Open',
		color: 'var(--open)',
		bg: 'var(--open-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12.5l2.7 2.7L16.5 9.5',
		means: 'UDOT reports dry pavement with no restrictions, closures or incidents.'
	},
	UNKNOWN: {
		word: 'No report',
		label: 'No UDOT report',
		color: 'var(--unknown)',
		bg: 'var(--unknown-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.3',
		means:
			'UDOT publishes no current report for this road. That does not mean it is open — check before you go.'
	}
};

/**
 * A status reason without the words the status pill already says: "Closed: …" and
 * "Restriction in effect: …" next to a "Closed" / "Restricted" label read twice.
 */
export const shortReason = (reason: string) => {
	const t = reason.replace(/^(closed|restriction in effect):\s*/i, '');
	return t ? t[0].toUpperCase() + t.slice(1) : t;
};
