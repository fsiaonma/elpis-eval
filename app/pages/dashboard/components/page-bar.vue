<template>
	<header class="page-bar">
		<a
			v-if="demoMode"
			class="brand-link"
			:href="siteHome"
			:title="t('common.siteHome')"
			:aria-label="t('common.siteHome')"
		>
			<BrandMark :label="t('common.brand')" />
		</a>
		<button
			v-else
			type="button"
			class="brand-link"
			:title="t('wb.title')"
			@click="go('workbench')"
		>
			<BrandMark :label="t('common.brand')" />
		</button>
		<nav v-if="crumbs.length" class="breadcrumb" :aria-label="t('common.breadcrumb')">
			<ol class="crumb-list">
				<li v-for="(item, index) in crumbs" :key="`${index}-${item.label}`" class="crumb-item">
					<span v-if="index > 0" class="crumb-sep" aria-hidden="true">/</span>
					<button
						v-if="item.path && (item.home || index < crumbs.length - 1)"
						type="button"
						class="crumb-link"
						@click="go(item.path, item.query)"
					>{{ item.label }}</button>
					<span
						v-else-if="index === crumbs.length - 1"
						class="crumb-current"
						aria-current="page"
					>{{ item.label }}</span>
					<span v-else class="crumb-text">{{ item.label }}</span>
				</li>
			</ol>
		</nav>
		<span class="spacer" />
		<slot />
		<LangSwitch />
	</header>
</template>

<script setup>
import { computed } from 'vue';
import { t } from '../common/i18n.js';
import { useNav } from '../common/nav.js';
import { isDemoMode, resolveSiteHome } from '../common/site-home.js';
import BrandMark from './brand-mark.vue';
import LangSwitch from './lang-switch.vue';

const props = defineProps({
	breadcrumbs: { type: Array, default: () => [] },
	// Leading link back to the workbench, so every scenario page can switch scenarios.
	home: { type: Boolean, default: true },
});

const crumbs = computed(() => [
	...(props.home ? [{ label: t('wb.title'), path: 'workbench', home: props.breadcrumbs.length === 0 }] : []),
	...props.breadcrumbs,
]);

const go = useNav();
const demoMode = isDemoMode();
const siteHome = demoMode ? resolveSiteHome() : '';
</script>

<style scoped>
.page-bar {
	position: sticky;
	top: 0;
	z-index: 30;
	display: flex;
	align-items: center;
	gap: 14px;
	height: 52px;
	padding: 0 28px;
	background: rgba(12, 14, 16, 0.84);
	backdrop-filter: saturate(160%) blur(14px);
	-webkit-backdrop-filter: saturate(160%) blur(14px);
	border-bottom: 1px solid var(--ev-border, #2a3238);
	font-size: 13px;
	color: var(--ev-text, #eef3f6);
	box-sizing: border-box;
	width: 100%;
}

.brand-link {
	display: inline-flex;
	flex: none;
	align-items: center;
	padding: 0;
	border: 0;
	background: none;
	font: inherit;
	color: inherit;
	text-decoration: none;
	cursor: pointer;
	transition: opacity 0.15s;
}

.brand-link:hover {
	opacity: 0.82;
}

.brand-link:focus-visible {
	outline: 2px solid var(--ev-primary, #2ec4b6);
	outline-offset: 4px;
	border-radius: 6px;
}

.breadcrumb {
	min-width: 0;
	padding-left: 14px;
	border-left: 1px solid var(--ev-border, #2a3238);
	overflow: hidden;
}

.crumb-list {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
	min-width: 0;
}

.crumb-item {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.crumb-item:not(:last-child) {
	flex: none;
}

.crumb-sep {
	color: var(--ev-border, #2a3238);
	user-select: none;
}

.crumb-link {
	padding: 0;
	border: 0;
	background: none;
	font: inherit;
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
	cursor: pointer;
	transition: color 0.15s;
}

.crumb-link:hover {
	color: var(--ev-primary, #2ec4b6);
}

.crumb-link:focus-visible {
	outline: 1px solid var(--ev-primary, #2ec4b6);
	outline-offset: 3px;
	border-radius: 4px;
}

.crumb-text {
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
}

.crumb-current {
	color: var(--ev-text, #eef3f6);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.spacer {
	flex: 1;
}

@media (max-width: 640px) {
	.page-bar {
		padding: 0 18px;
		gap: 10px;
	}

	.breadcrumb {
		padding-left: 10px;
	}
}
</style>
