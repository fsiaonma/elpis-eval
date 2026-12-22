<template>
	<div class="ev-shell">
		<PageBar :breadcrumbs="breadcrumbs" />
		<main class="ev-page">
			<div class="ev-hero">
				<div class="ev-tagline">{{ t(bankTitle) }}</div>
				<h1 class="ev-title">{{ kb?.name || t('bank.fallbackTitle') }}</h1>
				<p v-if="kb" class="ev-sub">
					{{ t('bank.kbIdLine') }}<span class="ev-mono">{{ kb.knowledgeBaseId }}</span>
				</p>
				<p class="ev-sub">{{ t(demo ? 'bank.subDemo' : 'bank.sub') }}</p>
			</div>

			<p v-if="loadError" class="ev-error">{{ loadError }}</p>
			<section v-if="kb" class="ev-card">
				<QuestionBank :kb-id="kbId" />
			</section>
		</main>
	</div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { getKnowledgeBase } from '../common/api.js';
import { t } from '../common/i18n.js';
import { isDemoMode } from '../common/site-home.js';
import PageBar from '../components/page-bar.vue';
import QuestionBank from '../components/question-bank.vue';

const kbId = String(useRoute().query.kbId ?? '');
const kb = ref(null);
// Static demo: the bank is browsed, not built, so the copy drops the write guidance.
const demo = isDemoMode();
const bankTitle = demo ? 'bank.taglineDemo' : 'bank.tagline';
const loadError = ref('');

const breadcrumbs = computed(() => [
	{ label: t('kb.title'), path: 'knowledge-bases' },
	...(kb.value?.name ? [{ label: kb.value.name }] : []),
	{ label: t(bankTitle) },
]);

onMounted(async () => {
	try {
		kb.value = (await getKnowledgeBase(kbId)).data;
	} catch (e) {
		loadError.value = e?.message || t('common.kbLoadFailed');
	}
});
</script>
