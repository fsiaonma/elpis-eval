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

// Agent evaluation: rates are 0–1 or null when nothing could be scored.
export function agentRate(rate) {
	return rate === null || rate === undefined ? t('agent.noData') : `${(rate * 100).toFixed(1)}%`;
}

export function agentDelta(pp) {
	if (pp === null || pp === undefined) return t('agent.noData');
	const value = Math.abs(pp) < 0.05 ? 0 : pp;
	return `${value > 0 ? '+' : ''}${value.toFixed(1)} pp`;
}

export function agentFraction(summary) {
	return summary?.valid ? `${summary.passed} / ${summary.valid}` : t('agent.noData');
}

/**
 * Picks the newest earlier report that can be compared with `run`.
 * `runs` is ordered newest first; comparability itself is decided by the server.
 */
export function pickBase(runs, run) {
	if (!run) return null;
	const earlier = runs.filter((item) => item.runId !== run.runId && item.createdAt <= run.createdAt);
	return earlier.find((item) => item.suite === run.suite && item.snapshot === run.snapshot) ?? null;
}
