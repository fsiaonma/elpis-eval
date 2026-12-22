<template>
	<div class="ev-shell">
		<PageBar :breadcrumbs="breadcrumbs" />
		<main class="ev-page ag-page ag-stack">
			<div class="ev-hero">
				<div class="ev-tagline">{{ t('agent.reportTitle') }}</div>
				<h1 class="ev-title">
					{{ report ? `${report.suite} · ${report.variant.label}` : t('agent.reportTitle') }}
				</h1>
				<p v-if="report" class="ev-hero-meta">
					<span v-if="report.synthetic" class="ag-badge ag-tone-synthetic">{{ t('agent.synthetic') }}</span>
					<span v-if="report.synthetic">{{ t('agent.syntheticHelp') }}</span>
				</p>
			</div>

			<AgentState
				:loading="loading"
				:error="error"
				:empty="runId ? '' : t('agent.missingRunId')"
				:retry="Boolean(runId)"
				@retry="load"
			>
				<button type="button" class="ag-btn" @click="go('agent-tasks')">{{ t('agent.tasks') }}</button>
			</AgentState>

			<template v-if="report && !loading">
				<p class="ag-note">{{ t(demo ? 'agent.readonlyDemo' : 'agent.readonlyReport') }}</p>

				<section class="ev-card ag-stack">
					<AgentRunMeta :run="report" detailed />
					<dl class="ag-stats">
						<div class="ag-stat">
							<dt>{{ t('agent.passRate') }}</dt>
							<dd :class="{ 'ag-stat-text': report.summary.passRate === null }">{{ agentRate(report.summary.passRate) }}</dd>
							<small>{{ t('agent.passRateHelp') }}</small>
						</div>
						<div class="ag-stat ag-tone-passed">
							<dt>{{ t('agent.passed') }}</dt>
							<dd>{{ report.summary.passed }}</dd>
							<small>{{ t('agent.valid') }} {{ report.summary.valid }}</small>
						</div>
						<div class="ag-stat ag-tone-failed">
							<dt>{{ t('agent.failed') }}</dt>
							<dd>{{ report.summary.failed }}</dd>
						</div>
						<div class="ag-stat ag-tone-insufficient_data">
							<dt>{{ t('agent.insufficient') }}</dt>
							<dd>{{ report.summary.insufficient }}</dd>
						</div>
						<div class="ag-stat">
							<dt>{{ t('agent.coverage') }}</dt>
							<dd>{{ agentRate(report.summary.coverage) }}</dd>
							<small>{{ report.summary.valid }} / {{ report.summary.total }} · {{ t('agent.coverageHelp') }}</small>
						</div>
					</dl>
					<p v-if="report.summary.valid === 0" class="ag-note ag-note--warn">{{ t('agent.emptyDenominator') }}</p>
				</section>

				<section class="ev-card" aria-labelledby="ar-compare">
					<div class="ag-head">
						<div class="ag-field">
							<label id="ar-compare" for="ar-base">{{ t('agent.compareAgainst') }}</label>
							<select v-if="others.length" id="ar-base" v-model="baseId">
								<option v-for="run in others" :key="run.runId" :value="run.runId">
									{{ run.variant.label }} · {{ agentFraction(run.summary) }} · {{ formatTime(run.createdAt) }}
								</option>
							</select>
							<p v-else class="ag-muted">{{ t('agent.compareNoOther') }}</p>
						</div>
						<div class="ag-row-actions">
							<button
								v-if="others.length"
								type="button"
								class="ag-btn ag-btn--main"
								:disabled="!baseId"
								@click="go('agent-compare', { base: baseId, candidate: report.runId })"
							>{{ t('agent.compare') }}</button>
							<button type="button" class="ag-btn" @click="go('agent-tasks', { projectId: report.projectId })">
								{{ t('agent.toHistory') }}
							</button>
						</div>
					</div>
				</section>

				<section class="ev-card" aria-labelledby="ar-cases">
					<div class="ag-head">
						<h2 id="ar-cases" class="ag-h2">{{ t('agent.casesTitle') }}</h2>
						<div class="ag-chips" role="group" :aria-label="t('agent.filter')">
							<button
								v-for="item in filters"
								:key="item.value"
								type="button"
								class="ag-chip"
								:class="`ag-tone-${item.value}`"
								:aria-pressed="filter === item.value"
								@click="filter = item.value"
							>{{ item.label }} <b>{{ item.count }}</b></button>
						</div>
					</div>
					<p v-if="!cases.length" class="ag-state">{{ t('agent.casesEmpty') }}</p>
					<div class="ag-cases">
						<details
							v-for="item in cases"
							:id="`case-${item.caseId}`"
							:key="item.caseId"
							class="ag-case"
							:class="{ 'ag-case--target': item.caseId === targetCase }"
							:open="item.status !== 'passed' || item.caseId === targetCase"
						>
							<summary>
								<span class="ev-mono">{{ item.caseId }}</span>
								<span class="ag-badge" :class="`ag-tone-${item.status}`">{{ verdictText(item.status) }}</span>
							</summary>
							<div class="ag-case-body">
								<AgentRuleList :result="item" />
							</div>
						</details>
					</div>
				</section>
			</template>
		</main>
	</div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import '../styles/agent.css';
import { getAgentRun, listAgentRuns } from '../common/api.js';
import { agentFraction, agentRate, formatTime, pickBase } from '../common/format.js';
import { t } from '../common/i18n.js';
import { AGENT_VERDICTS, agentErrorText, verdictText } from '../common/labels.js';
import { useNav } from '../common/nav.js';
import { isDemoMode } from '../common/site-home.js';
import AgentRuleList from '../components/agent-rule-list.vue';
import AgentRunMeta from '../components/agent-run-meta.vue';
import AgentState from '../components/agent-state.vue';
import PageBar from '../components/page-bar.vue';

const route = useRoute();
const go = useNav();
const demo = isDemoMode();

const runId = computed(() => String(route.query.runId ?? ''));
// Deep link from the comparison page: ?case=<caseId> opens and scrolls to that case.
const targetCase = computed(() => String(route.query.case ?? ''));
const report = ref(null);
const others = ref([]);
const baseId = ref('');
const loading = ref(false);
const failure = ref(null);
const error = computed(() => (failure.value ? agentErrorText(failure.value) : ''));
const filter = ref('all');

const breadcrumbs = computed(() => [
	{ label: t('agent.tasks'), path: 'agent-tasks', query: report.value ? { projectId: report.value.projectId } : {} },
	...(report.value ? [{ label: report.value.projectName }] : []),
	{ label: t('agent.reportTitle') },
]);

const filters = computed(() => {
	const all = report.value?.cases ?? [];
	return [
		{ value: 'all', label: t('agent.filterAll'), count: all.length },
		...AGENT_VERDICTS.map((value) => ({
			value,
			label: verdictText(value),
			count: all.filter((item) => item.status === value).length,
		})),
	];
});

// Failures first, then insufficient evidence, then passes; order within a group is kept.
const cases = computed(() => {
	const all = report.value?.cases ?? [];
	const picked = filter.value === 'all' ? all : all.filter((item) => item.status === filter.value);
	return [...picked].sort((a, b) => AGENT_VERDICTS.indexOf(a.status) - AGENT_VERDICTS.indexOf(b.status));
});

let ticket = 0;
async function load() {
	const id = runId.value;
	const mine = ++ticket;
	report.value = null;
	others.value = [];
	baseId.value = '';
	failure.value = null;
	filter.value = 'all';
	if (!id) return;
	loading.value = true;
	try {
		const data = (await getAgentRun(id)).data;
		if (mine !== ticket) return;
		report.value = data;
		loading.value = false;
		scrollToTarget();
		// The baseline picker is optional; the report stays readable if this fails.
		const runs = (await listAgentRuns(data.projectId).catch(() => ({ data: [] }))).data ?? [];
		if (mine !== ticket) return;
		others.value = runs.filter((run) => run.runId !== data.runId);
		baseId.value = (pickBase(runs, data) ?? others.value[0])?.runId ?? '';
	} catch (e) {
		if (mine !== ticket) return;
		failure.value = e;
		loading.value = false;
	}
}

async function scrollToTarget() {
	if (!targetCase.value) return;
	await nextTick();
	document.getElementById(`case-${targetCase.value}`)?.scrollIntoView({ block: 'center' });
}

watch(runId, load, { immediate: true });
</script>
