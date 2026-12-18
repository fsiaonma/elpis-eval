import { computed, createApp, defineComponent, h, watchEffect } from 'vue';
import { createRouter, createWebHashHistory, RouterView } from 'vue-router';
import ElementPlus, { ElConfigProvider } from 'element-plus';
import 'element-plus/theme-chalk/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import en from 'element-plus/es/locale/lang/en';

import '../app/pages/dashboard/styles/theme.css';
import { lang, setLang } from '../app/pages/dashboard/common/i18n.js';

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

const DemoBanner = defineComponent({
	name: 'DemoBanner',
	setup() {
		const text = computed(() =>
			lang.value === 'zh'
				? '静态演示模式 · 只读样例数据'
				: 'Static Demo · Read-only sample data',
		);
		const backLabel = computed(() => (lang.value === 'zh' ? '返回官网' : 'Website'));
		return () =>
			h(
				'div',
				{
					role: 'status',
					style: {
						position: 'fixed',
						right: '18px',
						bottom: '16px',
						zIndex: 2000,
						display: 'inline-flex',
						alignItems: 'center',
						gap: '10px',
						padding: '7px 14px',
						borderRadius: '999px',
						border: '1px solid rgba(46, 196, 182, 0.35)',
						background: 'rgba(12, 16, 20, 0.9)',
						backdropFilter: 'blur(10px)',
						WebkitBackdropFilter: 'blur(10px)',
						color: '#cbd5e1',
						fontSize: '12px',
						lineHeight: '1.3',
						boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
					},
				},
				[
					h('span', {
						'aria-hidden': 'true',
						style: {
							width: '7px',
							height: '7px',
							borderRadius: '50%',
							background: '#2ec4b6',
							boxShadow: '0 0 8px rgba(46, 196, 182, 0.85)',
							flex: 'none',
						},
					}),
					h('span', text.value),
					h('span', {
						'aria-hidden': 'true',
						style: { width: '1px', height: '12px', background: 'rgba(168, 198, 202, 0.25)' },
					}),
					h(
						'a',
						{
							href: '../',
							style: {
								color: '#2ec4b6',
								textDecoration: 'none',
								fontWeight: '500',
								whiteSpace: 'nowrap',
							},
						},
						`← ${backLabel.value}`,
					),
				],
			);
	},
});

const App = defineComponent({
	name: 'DemoApp',
	setup() {
		const locale = computed(() => (lang.value === 'zh' ? zhCn : en));
		watchEffect(() => {
			document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en';
		});
		return () =>
			h(ElConfigProvider, { locale: locale.value }, {
				default: () => [h(RouterView), h(DemoBanner)],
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
