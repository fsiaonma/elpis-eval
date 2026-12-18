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
