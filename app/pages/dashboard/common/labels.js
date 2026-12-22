import { t, tOr } from './i18n.js';

function joinMapped(text, prefix) {
	if (!text || text === '-') return '—';
	return String(text)
		.split(/\s*[,+]\s*/)
		.map((key) => tOr(`${prefix}.${key}`, key))
		.join(t('common.listSep'));
}

export const capabilitiesText = (text) => joinMapped(text, 'cap');
export const modesText = (text) => joinMapped(text, 'mode');
export const statusText = (status) => tOr(`status.${status}`, status ?? '');
export const dimensionName = (key) => tOr(`dim.${key}.name`, key);
export const dimensionHelp = (key) => tOr(`dim.${key}.help`, '');

// Agent evaluation (contract v1). Unknown values fall back to the raw code.
export const AGENT_CHANGES = ['regression', 'fixed', 'still_failed', 'incomparable', 'still_passed'];
export const AGENT_VERDICTS = ['failed', 'insufficient_data', 'passed'];
const AGENT_ERRORS = ['INVALID', 'TOO_LARGE', 'NOT_FOUND', 'PROJECT', 'SUITE', 'SNAPSHOT', 'INCOMPLETE', 'ENGINE', 'STORAGE'];
const INCOMPARABLE = ['PROJECT', 'SUITE', 'SNAPSHOT', 'INCOMPLETE'];

export const verdictText = (status) => tOr(`agent.verdict.${status}`, status ?? '');
export const changeText = (change) => tOr(`agent.change.${change}`, change ?? '');
export const ruleText = (rule) => tOr(`agent.rule.${rule}`, rule ?? '');
export const reasonText = (reason) => (reason ? tOr(`agent.reason.${reason}`, reason) : '');

/** Splits the frozen `CODE[:path[:reason]]` failure message. */
export function agentErrorCode(error) {
	const code = String(error?.message ?? '').split(':')[0];
	return AGENT_ERRORS.includes(code) ? code : '';
}

export const isIncomparable = (error) => INCOMPARABLE.includes(agentErrorCode(error));

export function agentErrorText(error) {
	const code = agentErrorCode(error);
	if (!code) return error?.message || t('common.requestFailed');
	const [, path, reason] = String(error.message).split(':');
	return [
		t(`agent.error.${code}`),
		path && path !== 'batch' ? t('agent.error.at', { path }) : '',
		reason ? tOr(`agent.errorReason.${reason}`, reason) : '',
	].filter(Boolean).join(' · ');
}

/** Preflight lists `caseId` for a missing record and `caseId.field` for a missing field. */
export function missingText(path) {
	const match = /^(.*)\.(steps|output)$/.exec(path);
	return match
		? t('agent.missingField', { id: match[1], field: match[2] })
		: t('agent.missingRecord', { id: path });
}
