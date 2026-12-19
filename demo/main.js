import { computed, createApp, defineComponent, h, watchEffect } from 'vue';
import { createRouter, createWebHashHistory, RouterView } from 'vue-router';
import ElementPlus, { ElConfigProvider } from 'element-plus';
import 'element-plus/theme-chalk/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import en from 'element-plus/es/locale/lang/en';

import '../app/pages/dashboard/styles/theme.css';
import { lang, setLang } from '../app/pages/dashboard/common/i18n.js';

window.__ELPIS_DEMO__ = true;

// Match browser language on first visit when no saved preference exists.
try {
	if (!window.localStorage.getItem('elpis-eval.language')) {
		if (navigator.language && navigator.language.toLowerCase().startsWith('zh')) {
			setLang('zh');
		}
	}
} catch {
	// Ignore restricted storage.
}

const DEFAULT_ROUTE = {
	path: '/view/dashboard/knowledge-bases',
	query: { proj_key: 'workspace', key: 'knowledgeBases' },
};

const routes = [
	{
		path: '/view/dashboard/knowledge-bases',
		component: () => import('../app/pages/dashboard/knowledge-bases/knowledge-bases.vue'),
	},
	{
		path: '/view/dashboard/kb-bank',
		component: () => import('../app/pages/dashboard/kb-bank/kb-bank.vue'),
	},
	{
		path: '/view/dashboard/kb-runs',
		component: () => import('../app/pages/dashboard/kb-runs/kb-runs.vue'),
	},
	{
		path: '/view/dashboard/run-report',
		component: () => import('../app/pages/dashboard/run-report/run-report.vue'),
	},
	{ path: '/', redirect: DEFAULT_ROUTE },
	{ path: '/:pathMatch(.*)*', redirect: DEFAULT_ROUTE },
];

const App = defineComponent({
	name: 'DemoApp',
	setup() {
		const locale = computed(() => (lang.value === 'zh' ? zhCn : en));
		watchEffect(() => {
			document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en';
		});
		return () =>
			h(ElConfigProvider, { locale: locale.value }, {
				default: () => h(RouterView),
			});
	},
});

const style = document.createElement('style');
style.textContent = `
html, body, #root { height: 100%; margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; }
`;
document.head.appendChild(style);

const router = createRouter({
	history: createWebHashHistory(),
	routes,
	scrollBehavior: () => ({ top: 0 }),
});

const app = createApp(App);
app.use(ElementPlus);
app.use(router);
router.isReady().then(() => {
	app.mount('#root');
});
