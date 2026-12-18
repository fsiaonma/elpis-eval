import './styles/theme.css';
import { lang } from './common/i18n.js';

const FAVICON =
	"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232ec4b6'/%3E%3Cg fill='none' stroke='%230c0e10' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M24 16a8 8 0 1 1-4.62-7.25'/%3E%3Cpath d='M12 15.8l2.8 2.8L23.6 9.8'/%3E%3C/g%3E%3C/svg%3E";

if (typeof document !== 'undefined') {
	document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en';
	const icon = document.querySelector('link[rel~="icon"]');
	if (icon) {
		icon.href = FAVICON;
		icon.type = 'image/svg+xml';
	}
}

const MENU_KEY = 'knowledgeBases';
const PAGES = [
	{ path: 'knowledge-bases', component: () => import('./knowledge-bases/knowledge-bases.vue') },
	{ path: 'kb-bank', component: () => import('./kb-bank/kb-bank.vue') },
	{ path: 'kb-runs', component: () => import('./kb-runs/kb-runs.vue') },
	{ path: 'run-report', component: () => import('./run-report/run-report.vue') },
];

export default ({ routes, siderRoutes }) => {
	for (const { path, component } of PAGES) {
		routes.push({ path: `/view/dashboard/${path}`, component });
		// Redirect legacy /sider/* URLs cleanly to the frameless route.
		siderRoutes.push({
			path,
			redirect: (to) => {
				const { sider_key: _unused, ...rest } = to.query;
				return {
					path: `/view/dashboard/${path}`,
					query: { ...rest, key: MENU_KEY },
				};
			},
		});
	}
};
