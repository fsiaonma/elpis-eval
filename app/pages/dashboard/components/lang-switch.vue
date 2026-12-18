<template>
	<div class="lang-switch" role="group" :aria-label="t('common.langAria')">
		<button
			v-for="option in LANGUAGES"
			:key="option.value"
			type="button"
			class="option"
			:class="{ active: lang === option.value }"
			:aria-pressed="lang === option.value"
			:data-lang="option.value"
			:title="option.label"
			@click="setLang(option.value)"
		>{{ option.value === 'zh' ? '中文' : 'EN' }}</button>
	</div>
</template>

<script setup>
import { LANGUAGES, lang, setLang, t } from '../common/i18n.js';
</script>

<style scoped>
.lang-switch {
	display: inline-flex;
	flex: none;
	height: 30px;
	border: 1px solid var(--ev-border, #2a3238);
	border-radius: 8px;
	overflow: hidden;
}

.option {
	padding: 0 11px;
	border: 0;
	background: transparent;
	color: var(--ev-text-2, #aab4bc);
	font: inherit;
	font-size: 12px;
	white-space: nowrap;
	cursor: pointer;
	transition: color 0.15s, background 0.15s;
}

.option + .option {
	border-left: 1px solid var(--ev-border, #2a3238);
}

.option:hover {
	color: var(--ev-text, #eef3f6);
	background: rgba(238, 243, 246, 0.08);
}

.option.active {
	color: var(--ev-bg, #0c0e10);
	background: var(--ev-text, #eef3f6);
}

.option:focus-visible {
	outline: 2px solid var(--ev-primary, #2ec4b6);
	outline-offset: -2px;
}
</style>
