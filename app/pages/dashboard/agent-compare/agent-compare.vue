<template>
	<div class="ev-shell">
		<PageBar :breadcrumbs="breadcrumbs" />
		<main class="ev-page ag-page ag-stack">
			<div class="ev-hero">
				<div class="ev-tagline">{{ t('agent.compareTitle') }}</div>
				<h1 class="ev-title">
					{{ data ? `${data.base.variant.label} → ${data.candidate.variant.label}` : t('agent.compareTitle') }}
				</h1>
				<p class="ev-sub">{{ t('agent.compareSub') }}</p>
			</div>

			<AgentState
				:loading="loading"
				:error="incomparable ? '' : error"
				:empty="baseId && candidateId ? '' : t('agent.missingPair')"
				:retry="Boolean(baseId && candidateId)"
				@retry="load"
			>
				<button type="button" class="ag-btn" @click="go('agent-tasks')">{{ t('agent.tasks') }}</button>
			</AgentState>

			<!-- Different project, suite or rules: explain why and keep both reports reachable. -->
			<section v-if="incomparable && !loading" class="ev-card ag-stack" role="alert">
				<h2 class="ag-h2">{{ t('agent.incomparable') }}</h2>
				<p class="ag-note ag-note--warn">{{ error }}</p>
				<p class="ag-muted">{{ t('agent.incomparableHelp') }}</p>
				<div class="ag-row-actions">
					<button type="button" class="ag-btn" @click="openReport(baseId)">
						{{ t('agent.base') }} · {{ t('agent.viewReport') }}
					</button>
					<button type="button" class="ag-btn" @click="openReport(candidateId)">
						{{ t('agent.candidate') }} · {{ t('agent.viewReport') }}
					</button>
				</div>
			</section>

			<template v-if="data && !loading">
				<div class="ag-versus">
					<section v-for="side in sides" :key="side.key" class="ev-card ac-side">
						<div class="ac-side-head">
							<div class="ag-item-main">
								<div class="ag-item-title">
									<span class="ag-badge ag-tone-info">{{ side.name }}</span>
									<span>{{ side.run.variant.label }}</span>
									<span v-if="side.run.synthetic" class="ag-badge ag-tone-synthetic" :title="t('agent.syntheticHelp')">
										{{ t('agent.synthetic') }}
									</span>
								</div>
								<p class="ag-muted">
									{{ t('agent.overall') }}
									<span class="ag-item-score">{{ agentFraction(side.run.summary) }}</span>
									<template v-if="side.run.summary.valid"> · {{ agentRate(side.run.summary.passRate) }}</template>
								</p>
							</div>
							<button type="button" class="ag-btn" @click="openReport(side.run.runId)">{{ t('agent.viewReport') }}</button>
						</div>
						<!-- Project metadata repeats on both sides, so it stays folded until asked for. -->
						<details class="ac-details">
							<summary>{{ t('agent.runDetails') }} · {{ formatTime(side.run.createdAt) }}</summary>
							<AgentRunMeta :run="side.run" />
						</details>
					</section>
				</div>

				<section class="ev-card ag-stack" aria-labelledby="ac-common">
					<div class="ag-head">
						<div>
							<h2 id="ac-common" class="ag-h2">{{ t('agent.common') }}</h2>
							<p class="ag-muted">{{ t('agent.commonHelp') }}</p>
						</div>
						<div class="ag-row-actions">
							<button type="button" class="ag-btn" @click="go('agent-compare', { base: candidateId, candidate: baseId })">
								{{ t('agent.swap') }}
							</button>
							<button type="button" class="ag-btn" @click="go('agent-tasks', { projectId: data.candidate.projectId })">
								{{ t('agent.toHistory') }}
							</button>
						</div>
					</div>
					<p v-if="data.common.valid === 0" class="ag-note ag-note--warn">{{ t('agent.commonEmpty') }}</p>
					<dl v-else class="ag-stats">
						<div class="ag-stat">
							<dt>{{ t('agent.commonValid') }}</dt>
							<dd>{{ data.common.valid }}</dd>
						</div>
						<div class="ag-stat">
							<dt>{{ t('agent.base') }}</dt>
							<dd>{{ agentRate(data.common.baseRate) }}</dd>
							<small>{{ data.common.basePassed }} / {{ data.common.valid }}</small>
						</div>
						<div class="ag-stat">
							<dt>{{ t('agent.candidate') }}</dt>
							<dd>{{ agentRate(data.common.candidateRate) }}</dd>
							<small>{{ data.common.candidatePassed }} / {{ data.common.valid }}</small>
						</div>
						<div class="ag-stat">
							<dt>{{ t('agent.delta') }}</dt>
							<dd :class="{ 'ag-stat-text': data.common.deltaPp === null }">{{ agentDelta(data.common.deltaPp) }}</dd>
						</div>
					</dl>
				</section>

				<section class="ev-card" aria-labelledby="ac-changes">
					<div class="ag-head">
						<h2 id="ac-changes" class="ag-h2">{{ t('agent.changes') }}</h2>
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
							:key="item.caseId"
							class="ag-case"
							:open="item.change === 'regression' || item.change === 'fixed'"
						>
							<summary>
								<span class="ev-mono">{{ item.caseId }}</span>
								<span class="ag-badge" :class="`ag-tone-${item.change}`">{{ changeText(item.change) }}</span>
								<span class="ag-muted">{{ verdictText(item.base.status) }} → {{ verdictText(item.candidate.status) }}</span>
							</summary>
							<div class="ag-case-body ag-sides">
								<div v-for="side in sides" :key="side.key" class="ag-side">
									<div class="ag-side-head">
										<strong>{{ side.name }} · {{ side.run.variant.label }}</strong>
										<span class="ag-badge" :class="`ag-tone-${item[side.key].status}`">
											{{ verdictText(item[side.key].status) }}
										</span>
									</div>
									<AgentRuleList :result="item[side.key]" :other="item[side.other]" />
									<div class="ag-row-actions">
										<button type="button" class="ag-btn" @click="openReport(side.run.runId, item.caseId)">
											{{ t('agent.openInReport', { side: side.name }) }}
										</button>
									</div>
								</div>
							</div>
						</details>
					</div>
				</section>
			</template>
		</main>
	</div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import '../styles/agent.css';
import { compareAgentRuns } from '../common/api.js';
import { agentDelta, agentFraction, agentRate, formatTime } from '../common/format.js';
import { t } from '../common/i18n.js';
import { AGENT_CHANGES, agentErrorText, changeText, isIncomparable, verdictText } from '../common/labels.js';
import { useNav } from '../common/nav.js';
import AgentRuleList from '../components/agent-rule-list.vue';
import AgentRunMeta from '../components/agent-run-meta.vue';
import AgentState from '../components/agent-state.vue';
import PageBar from '../components/page-bar.vue';

const route = useRoute();
const go = useNav();

const baseId = computed(() => String(route.query.base ?? ''));
const candidateId = computed(() => String(route.query.candidate ?? ''));
const data = ref(null);
const loading = ref(false);
const failure = ref(null);
const filter = ref('all');

const error = computed(() => (failure.value ? agentErrorText(failure.value) : ''));
const incomparable = computed(() => Boolean(failure.value) && isIncomparable(failure.value));

const breadcrumbs = computed(() => [
	{ label: t('agent.tasks'), path: 'agent-tasks', query: data.value ? { projectId: data.value.candidate.projectId } : {} },
	...(data.value ? [{ label: data.value.candidate.projectName }] : []),
	{ label: t('agent.compareTitle') },
]);

const sides = computed(() => (data.value ? [
	{ key: 'base', other: 'candidate', name: t('agent.base'), run: data.value.base },
	{ key: 'candidate', other: 'base', name: t('agent.candidate'), run: data.value.candidate },
] : []));

// Regressions and fixes lead; counts come from the server and are never recomputed here.
const filters = computed(() => [
	{ value: 'all', label: t('agent.filterAll'), count: data.value?.cases.length ?? 0 },
	...AGENT_CHANGES.map((value) => ({ value, label: changeText(value), count: data.value?.counts[value] ?? 0 })),
]);

const cases = computed(() => {
	const all = data.value?.cases ?? [];
	const picked = filter.value === 'all' ? all : all.filter((item) => item.change === filter.value);
	return [...picked].sort((a, b) => AGENT_CHANGES.indexOf(a.change) - AGENT_CHANGES.indexOf(b.change));
});

function openReport(runId, caseId) {
	return go('agent-report', caseId ? { runId, case: caseId } : { runId });
}

let ticket = 0;
async function load() {
	const mine = ++ticket;
	data.value = null;
	failure.value = null;
	filter.value = 'all';
	if (!baseId.value || !candidateId.value) return;
	loading.value = true;
	try {
		const result = (await compareAgentRuns(baseId.value, candidateId.value)).data;
		if (mine === ticket) data.value = result;
	} catch (e) {
		if (mine === ticket) failure.value = e;
	} finally {
		if (mine === ticket) loading.value = false;
	}
}

watch([baseId, candidateId], load, { immediate: true });
</script>

<style scoped>
.ac-side.ev-card {
	gap: 8px;
	padding: 14px 18px;
}
.ac-side-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px 12px;
	flex-wrap: wrap;
}
.ac-side-head .ag-item-main {
	flex: 1 1 180px;
}
.ac-side-head .ag-item-title {
	margin-bottom: 2px;
}
.ac-details > summary {
	width: fit-content;
	max-width: 100%;
	padding: 2px 4px;
	border-radius: 4px;
	font-size: 13px;
	color: var(--ev-text-2);
	cursor: pointer;
}
.ac-details > summary:hover {
	color: var(--ev-primary);
}
.ac-details > summary:focus-visible {
	outline: 2px solid var(--ev-primary);
	outline-offset: 2px;
}
.ac-details[open] > summary {
	margin-bottom: 10px;
}
</style>
