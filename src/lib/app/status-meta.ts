import type { Status } from '#lib/shared/types.ts';

export const STATUS_META: Record<
	Status,
	{ word: string; color: string; bg: string; icon: string; label: string }
> = {
	CLOSED: {
		word: 'Closed',
		label: 'Closed',
		color: 'var(--closed)',
		bg: 'var(--closed-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM7 12h10'
	},
	RESTRICTED: {
		word: 'Restricted',
		label: 'Restricted — traction law or chains',
		color: 'var(--restricted)',
		bg: 'var(--restricted-bg)',
		icon: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5'
	},
	DELAYS: {
		word: 'Delays',
		label: 'Delays',
		color: 'var(--delays)',
		bg: 'var(--delays-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2'
	},
	CAUTION: {
		word: 'Caution',
		label: 'Caution — slick conditions',
		color: 'var(--caution)',
		bg: 'var(--caution-bg)',
		icon: 'M12 3.5 2.5 20h19L12 3.5ZM12 10v4.5M12 17.2v.3'
	},
	OPEN: {
		word: 'Open',
		label: 'Open',
		color: 'var(--open)',
		bg: 'var(--open-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12.5l2.7 2.7L16.5 9.5'
	},
	UNKNOWN: {
		word: 'No UDOT report',
		label: 'No UDOT report',
		color: 'var(--unknown)',
		bg: 'var(--unknown-bg)',
		icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.3'
	}
};
