import { tz } from '#lib/tz.ts';

export function timeAgo(ms: number | null, now: number): string {
	if (ms === null) return 'time not reported';
	const s = Math.max(0, Math.round((now - ms) / 1000));
	if (s < 45) return 'just now';
	const m = Math.round(s / 60);
	if (m < 60) return `${m} min ago`;
	const h = Math.floor(m / 60);
	if (h < 48) return `${h} h ago`;
	return `${Math.floor(h / 24)} days ago`;
}

export function clock(ms: number | null): string {
	if (ms === null) return '—';
	return new Date(ms).toLocaleString('en-US', {
		timeZone: tz(),
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		timeZoneName: 'short'
	});
}

export function dateOnly(ms: number | null): string {
	if (ms === null) return '—';
	return new Date(ms).toLocaleDateString('en-US', {
		timeZone: tz(),
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});
}

export function eventTypeLabel(t: string): string {
	return { roadwork: 'Roadwork', closures: 'Closure', accidentsAndIncidents: 'Incident' }[t] ?? t;
}
