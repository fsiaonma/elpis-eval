import { t, tOr } from './i18n.js';

const two = (n) => String(n).padStart(2, '0');

export const RUN_TAG = { running: 'warning', completed: 'success', failed: 'danger' };

export function runStatus(status) {
	return tOr(`status.${status}`, status ?? '');
}

export function pct(value) {
	return value === null || value === undefined ? '—' : `${(value * 100).toFixed(0)}%`;
}

export function formatTime(iso) {
	if (!iso) return '—';
	const d = new Date(iso);
	return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export function formatDuration(startIso, endIso) {
	if (!endIso) return '—';
	const seconds = Math.max(0, Math.round((new Date(endIso) - new Date(startIso)) / 1000));
	return seconds < 60
		? t('duration.seconds', { seconds })
		: t('duration.minutes', { minutes: Math.floor(seconds / 60), seconds: seconds % 60 });
}
