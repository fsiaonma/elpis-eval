<template>
	<div class="ev-shell">
		<PageBar :breadcrumbs="breadcrumbs" />
		<main class="ev-page ag-page ag-stack">
			<div class="ev-hero">
				<div class="ev-tagline">{{ t('wb.title') }}</div>
				<h1 class="ev-title">{{ project?.projectName || t('agent.tasks') }}</h1>
				<p class="ev-sub">{{ t('agent.tasksSub') }}</p>
			</div>

			<p v-if="demo" class="ag-note ag-note--warn">{{ t('agent.readonlyDemo') }}</p>

			<!-- Demo: the project switcher is the only control; nothing here writes. -->
			<section v-if="demo" class="ev-card">
				<AgentState :loading="projectsLoading" :error="projectsError" @retry="loadProjects" />
				<div v-if="!projectsLoading && !projectsError" class="ag-field">
					<label for="at-project-demo">{{ t('agent.projectSelect') }}</label>
					<select id="at-project-demo" :value="projectId" @change="selectProject($event.target.value)">
						<option v-if="!projectId" value="">{{ t('agent.projectAll') }}</option>
						<option v-for="item in projects" :key="item.projectId" :value="item.projectId">{{ item.projectName }}</option>
					</select>
				</div>
			</section>

			<div v-else class="ev-steps">
				<section class="ev-card" aria-labelledby="at-import">
					<div class="ev-step-head">
						<span class="ev-step-num" aria-hidden="true">1</span>
						<div class="ev-step-text">
							<h2 id="at-import" class="ev-step-title">{{ t('agent.step.import') }}</h2>
							<p class="ev-step-desc">{{ t('agent.step.importDesc') }}</p>
						</div>
					</div>
					<div class="ev-step-body ag-stack">
						<div>
							<p class="ag-label">
								{{ t('agent.samples') }}
								<span class="ag-badge ag-tone-synthetic" :title="t('agent.syntheticHelp')">{{ t('agent.synthetic') }}</span>
							</p>
							<div class="ag-row-actions" style="margin-top: 8px">
								<button
									v-for="(sample, index) in agentSamples"
									:key="index"
									type="button"
									class="ag-btn"
									:aria-pressed="sampleIndex === index"
									@click="loadSample(index)"
								>{{ t('agent.sampleLoad', { suite: sample.suite, label: sample.variant.label }) }}</button>
							</div>
						</div>
						<div class="ag-row-actions">
							<input id="at-file" class="ag-file" type="file" accept=".json,application/json" @change="onFile">
							<label for="at-file" class="ag-btn">{{ t('agent.file') }}</label>
							<button type="button" class="ag-btn" @click="downloadTemplate">{{ t('agent.template') }}</button>
							<button type="button" class="ag-btn" @click="setText(templateText)">{{ t('agent.templateUse') }}</button>
							<button v-if="text" type="button" class="ag-btn" @click="setText('')">{{ t('agent.clear') }}</button>
						</div>
						<p v-if="fileNote" class="ag-muted" role="status">{{ fileNote }}</p>
						<div class="ag-field">
							<label for="at-json">{{ t('agent.paste') }}</label>
							<textarea
								id="at-json"
								v-model="text"
								spellcheck="false"
								autocomplete="off"
								aria-describedby="at-privacy"
								:placeholder="t('agent.pastePlaceholder')"
							/>
						</div>
						<p id="at-privacy" class="ag-note">{{ t('agent.privacy') }}<br>{{ t('agent.limits') }}</p>
					</div>
				</section>

				<section class="ev-card" :class="{ 'ev-step--locked': !text.trim() }" aria-labelledby="at-preflight">
					<div class="ev-step-head">
						<span class="ev-step-num" aria-hidden="true">2</span>
						<div class="ev-step-text">
							<h2 id="at-preflight" class="ev-step-title">{{ t('agent.step.preflight') }}</h2>
							<p class="ev-step-desc">{{ t('agent.step.preflightDesc') }}</p>
						</div>
					</div>
					<div class="ev-step-body ag-stack" aria-live="polite">
						<div class="ag-row-actions">
							<button type="button" class="ag-btn ag-btn--main" :disabled="!text.trim()" @click="runPreflight">
								{{ t('agent.preflightRun') }}
							</button>
							<span v-if="stale" class="ag-muted">{{ t('agent.preflightStale') }}</span>
						</div>
						<p v-if="preflightError" class="ag-note ag-note--error" role="alert">{{ preflightError }}</p>
						<template v-if="checked">
							<p class="ag-note ag-note--ok">
								{{ t('agent.preflightOk') }}
								<span v-if="checked.batch.synthetic" class="ag-badge ag-tone-synthetic" :title="t('agent.syntheticHelp')">
									{{ t('agent.synthetic') }}
								</span>
							</p>
							<dl class="ag-meta">
								<div v-for="item in preflightMeta" :key="item.label">
									<dt>{{ item.label }}</dt>
									<dd>{{ item.value }}</dd>
								</div>
							</dl>
							<div>
								<p class="ag-label">{{ t('agent.missing') }} ({{ checked.missing.length }})</p>
								<p v-if="!checked.missing.length" class="ag-muted">{{ t('agent.missingNone') }}</p>
								<template v-else>
									<ul class="ag-evidence">
										<li v-for="path in checked.missing" :key="path" class="ev-mono">{{ missingText(path) }}</li>
									</ul>
									<p class="ag-note ag-note--warn" style="margin-top: 8px">{{ t('agent.missingHelp') }}</p>
								</template>
							</div>
						</template>
					</div>
				</section>

				<section class="ev-card" :class="{ 'ev-step--locked': !checked }" aria-labelledby="at-run">
					<div class="ev-step-head">
						<span class="ev-step-num" aria-hidden="true">3</span>
						<div class="ev-step-text">
							<h2 id="at-run" class="ev-step-title">{{ t('agent.step.run') }}</h2>
							<p class="ev-step-desc">{{ t('agent.step.runDesc') }}</p>
						</div>
					</div>
					<div class="ev-step-body ag-stack">
						<fieldset class="ag-radio-row">
							<legend class="ag-label" style="padding: 0; margin-bottom: 6px">{{ t('agent.project') }}</legend>
							<label><input v-model="mode" type="radio" name="at-mode" value="new"> {{ t('agent.projectNew') }}</label>
							<label>
								<input v-model="mode" type="radio" name="at-mode" value="existing" :disabled="!projects.length">
								{{ t('agent.projectExisting') }}
							</label>
						</fieldset>
						<div v-if="mode === 'new'" class="ag-field">
							<label for="at-name">{{ t('agent.projectName') }}</label>
							<input
								id="at-name"
								v-model="projectName"
								type="text"
								maxlength="80"
								autocomplete="off"
								:placeholder="t('agent.projectNamePlaceholder')"
							>
						</div>
						<div v-else class="ag-field">
							<label for="at-project">{{ t('agent.projectSelect') }}</label>
							<select id="at-project" :value="projectId" @change="selectProject($event.target.value)">
								<option value="">{{ t('agent.projectAll') }}</option>
								<option v-for="item in projects" :key="item.projectId" :value="item.projectId">{{ item.projectName }}</option>
							</select>
						</div>
						<p v-if="projectsError" class="ag-note ag-note--error" role="alert">
							{{ t('agent.projectsFailed') }} {{ projectsError }}
						</p>
						<div class="ag-row-actions">
							<button type="button" class="ag-btn ag-btn--main" :disabled="!canRun" @click="submit">
								{{ running ? t('agent.running') : t('agent.run') }}
							</button>
							<span v-if="!checked" class="ag-muted">{{ t('agent.preflightNeeded') }}</span>
						</div>
						<div aria-live="polite">
							<p v-if="runError" class="ag-note ag-note--error" role="alert">{{ runError }}</p>
							<div v-if="created" class="ag-note ag-note--ok">
								{{ created.summary.valid
									? t('agent.runDone', { label: created.variant.label, passed: created.summary.passed, valid: created.summary.valid })
									: t('agent.runDoneEmpty', { label: created.variant.label }) }}
								<div class="ag-row-actions">
									<button
										v-if="createdBase"
										type="button"
										class="ag-btn ag-btn--main"
										@click="go('agent-compare', { base: createdBase.runId, candidate: created.runId })"
									>{{ t('agent.compareWith', { label: createdBase.variant.label }) }}</button>
									<button
										v-if="nextSample >= 0"
										type="button"
										class="ag-btn"
										:class="{ 'ag-btn--main': !createdBase }"
										@click="loadSample(nextSample)"
									>{{ t('agent.loadNext', { label: agentSamples[nextSample].variant.label }) }}</button>
									<button type="button" class="ag-btn" @click="go('agent-report', { runId: created.runId })">
										{{ t('agent.viewReport') }}
									</button>
								</div>
							</div>
						</div>
					</div>
				</section>
			</div>

			<section class="ev-card" aria-labelledby="at-history">
				<div class="ag-head">
					<div>
						<h2 id="at-history" class="ag-h2">{{ t('agent.history') }}</h2>
						<p class="ag-muted">{{ t('agent.historySub') }}</p>
					</div>
					<div v-if="projectId" class="ag-row-actions">
						<button type="button" class="ag-btn" :disabled="runsLoading" @click="loadRuns">{{ t('agent.refresh') }}</button>
						<button
							v-if="runs.length > 1"
							type="button"
							class="ag-btn ag-btn--main"
							:disabled="!canCompare"
							:title="canCompare ? '' : t('agent.compareHint')"
							@click="go('agent-compare', { base: baseSel, candidate: candidateSel })"
						>{{ t('agent.compare') }}</button>
					</div>
				</div>

				<AgentState
					:loading="runsLoading"
					:error="runsError"
					:empty="projectId ? (runs.length ? '' : t('agent.historyEmpty')) : t('agent.historyPick')"
					:retry="Boolean(projectId)"
					@retry="loadRuns"
				/>

				<div v-if="!runsLoading && !runsError && runs.length">
					<div v-for="run in runs" :key="run.runId" class="ag-run">
						<div class="ag-item-main">
							<p class="ag-item-title">
								<span>{{ run.variant.label }}</span>
								<span v-if="run.synthetic" class="ag-badge ag-tone-synthetic" :title="t('agent.syntheticHelp')">
									{{ t('agent.synthetic') }}
								</span>
							</p>
							<p class="ag-muted">
								{{ run.suite }} · <span class="ag-item-score">{{ agentFraction(run.summary) }}</span>
								<template v-if="run.summary.valid"> · {{ agentRate(run.summary.passRate) }}</template>
								· {{ t('agent.coverage') }} {{ agentRate(run.summary.coverage) }} · {{ formatTime(run.createdAt) }}
							</p>
						</div>
						<div v-if="runs.length > 1" class="ag-pick">
							<label>
								<input
									v-model="baseSel"
									type="radio"
									name="at-base"
									:value="run.runId"
									:aria-label="t('agent.asBase', { label: run.variant.label, time: formatTime(run.createdAt) })"
								>
								{{ t('agent.base') }}
							</label>
							<label>
								<input
									v-model="candidateSel"
									type="radio"
									name="at-candidate"
									:value="run.runId"
									:aria-label="t('agent.asCandidate', { label: run.variant.label, time: formatTime(run.createdAt) })"
								>
								{{ t('agent.candidate') }}
							</label>
						</div>
						<button type="button" class="ag-btn" @click="go('agent-report', { runId: run.runId })">
							{{ t('agent.report') }}
						</button>
					</div>
				</div>
			</section>
		</main>
	</div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import '../styles/agent.css';
import { LIMITS } from '../../../domain/agent-eval.ts';
import { agentSamples, createAgentRun, listAgentProjects, listAgentRuns, preflightAgent } from '../common/api.js';
import { agentFraction, agentRate, formatTime, pickBase } from '../common/format.js';
import { t } from '../common/i18n.js';
import { agentErrorText, missingText } from '../common/labels.js';
import { useNav } from '../common/nav.js';
import { isDemoMode } from '../common/site-home.js';
import AgentState from '../components/agent-state.vue';
import PageBar from '../components/page-bar.vue';

// Same shape as the built-in samples, without the `synthetic` declaration.
const TEMPLATE = {
	schemaVersion: 1,
	suite: 'my-suite',
	variant: { label: 'baseline', model: 'example-model', promptVersion: 'p1', agentVersion: 'a1' },
	cases: [{
		caseId: 'case-01',
		input: 'Task input shown to the agent',
		assert: { stepsCalled: ['tool_name'], stepsSucceeded: ['tool_name'], outputContainsAny: ['keyword'] },
	}],
	observations: [{
		caseId: 'case-01',
		output: 'Redacted final answer with keyword',
		steps: [
			{ type: 'plan' },
			{ type: 'tool', name: 'tool_name' },
			{ type: 'delegation', steps: [{ type: 'skill', name: 'skill_name', error: { code: 'SKILL_ERROR' } }] },
		],
	}],
};
const templateText = JSON.stringify(TEMPLATE, null, 2);

const route = useRoute();
const go = useNav();
const demo = isDemoMode();
const projectId = computed(() => String(route.query.projectId ?? ''));

const projects = ref([]);
const projectsLoading = ref(false);
const projectsFailure = ref(null);
const runs = ref([]);
const runsLoading = ref(false);
const runsFailure = ref(null);
const baseSel = ref('');
const candidateSel = ref('');

const text = ref('');
const sampleIndex = ref(-1);
const fileNote = ref('');
const checked = ref(null);
const preflightFailure = ref(null);
const stale = ref(false);
const mode = ref(projectId.value ? 'existing' : 'new');
const projectName = ref('');
const running = ref(false);
const runFailure = ref(null);
const created = ref(null);
const createdSample = ref(-1);

const errorOf = (failure) => computed(() => (failure.value ? agentErrorText(failure.value) : ''));
const projectsError = errorOf(projectsFailure);
const runsError = errorOf(runsFailure);
const preflightError = errorOf(preflightFailure);
const runError = errorOf(runFailure);

const project = computed(() => projects.value.find((item) => item.projectId === projectId.value) ?? null);
const breadcrumbs = computed(() => [
	...(project.value ? [{ label: t('agent.tasks'), path: 'agent-tasks' }, { label: project.value.projectName }] : [{ label: t('agent.tasks') }]),
]);

const preflightMeta = computed(() => {
	const { batch } = checked.value;
	const given = (value) => value || t('agent.notProvided');
	return [
		{ label: t('agent.suite'), value: batch.suite },
		{ label: t('agent.variant'), value: batch.variant.label },
		{ label: t('agent.model'), value: given(batch.variant.model) },
		{ label: t('agent.promptVersion'), value: given(batch.variant.promptVersion) },
		{ label: t('agent.agentVersion'), value: given(batch.variant.agentVersion) },
		{ label: t('agent.cases'), value: batch.cases.length },
		{ label: t('agent.observations'), value: batch.observations.length },
	];
});

const canRun = computed(() => Boolean(checked.value) && !running.value
	&& (mode.value === 'new' ? Boolean(projectName.value.trim()) : Boolean(projectId.value)));
const canCompare = computed(() => Boolean(baseSel.value && candidateSel.value) && baseSel.value !== candidateSel.value);

// After a report is created: offer the earlier comparable report, and the sibling sample version.
const createdBase = computed(() => pickBase(runs.value, created.value));
const nextSample = computed(() => {
	const current = agentSamples[createdSample.value];
	return current ? agentSamples.findIndex((item, index) => index > createdSample.value && item.suite === current.suite) : -1;
});

// Any edit invalidates the previous preflight; runs synchronously so setText can re-check right after.
watch(text, () => {
	stale.value = Boolean(checked.value);
	checked.value = null;
	preflightFailure.value = null;
	sampleIndex.value = -1;
	fileNote.value = '';
}, { flush: 'sync' });

function setText(value) {
	text.value = value;
	if (value.trim()) runPreflight();
}

function runPreflight() {
	stale.value = false;
	preflightFailure.value = null;
	try {
		checked.value = preflightAgent(text.value);
		if (mode.value === 'new' && !projectName.value.trim()) projectName.value = checked.value.batch.suite;
	} catch (e) {
		checked.value = null;
		preflightFailure.value = e;
	}
}

function loadSample(index) {
	setText(JSON.stringify(agentSamples[index], null, 2));
	sampleIndex.value = index;
}

async function onFile(event) {
	const file = event.target.files?.[0];
	event.target.value = '';
	if (!file) return;
	if (file.size > LIMITS.bytes) {
		text.value = '';
		preflightFailure.value = new Error('TOO_LARGE');
		return;
	}
	try {
		setText(await file.text());
		fileNote.value = t('agent.fileLoaded', { name: file.name });
	} catch {
		// Drop the previous batch too, so a failed read can never submit an older preflight.
		text.value = '';
		checked.value = null;
		fileNote.value = t('agent.fileFailed');
	}
}

function downloadTemplate() {
	const url = URL.createObjectURL(new Blob([templateText], { type: 'application/json' }));
	const link = document.createElement('a');
	link.href = url;
	link.download = 'elpis-eval-agent-batch.template.json';
	link.click();
	URL.revokeObjectURL(url);
}

function selectProject(id) {
	return go('agent-tasks', id ? { projectId: id } : {});
}

async function submit() {
	if (!canRun.value) return;
	running.value = true;
	runFailure.value = null;
	created.value = null;
	const ranSample = sampleIndex.value;
	const { batch } = checked.value;
	try {
		const body = mode.value === 'new' ? { projectName: projectName.value.trim(), batch } : { projectId: projectId.value, batch };
		const report = (await createAgentRun(body)).data;
		created.value = report;
		createdSample.value = ranSample;
		mode.value = 'existing';
		projectName.value = '';
		if (report.projectId === projectId.value) {
			await loadRuns();
		} else {
			// The route watcher reloads the history of the new project.
			await Promise.all([loadProjects(), selectProject(report.projectId)]);
		}
	} catch (e) {
		runFailure.value = e;
	} finally {
		running.value = false;
	}
}

async function loadProjects() {
	projectsLoading.value = true;
	projectsFailure.value = null;
	try {
		projects.value = (await listAgentProjects()).data ?? [];
		// The demo has nothing to import, so open the first project's history directly.
		if (demo && !projectId.value && projects.value.length) await selectProject(projects.value[0].projectId);
	} catch (e) {
		projectsFailure.value = e;
	} finally {
		projectsLoading.value = false;
	}
}

let ticket = 0;
async function loadRuns() {
	const id = projectId.value;
	const mine = ++ticket;
	runsFailure.value = null;
	if (!id) {
		runs.value = [];
		runsLoading.value = false;
		return;
	}
	runsLoading.value = true;
	try {
		const list = (await listAgentRuns(id)).data ?? [];
		if (mine !== ticket) return;
		runs.value = list;
		candidateSel.value = list[0]?.runId ?? '';
		baseSel.value = (pickBase(list, list[0]) ?? list[1])?.runId ?? '';
	} catch (e) {
		if (mine !== ticket) return;
		runs.value = [];
		runsFailure.value = e;
	} finally {
		if (mine === ticket) runsLoading.value = false;
	}
}

watch(projectId, (id, previous) => {
	mode.value = id ? 'existing' : 'new';
	// A report banner belongs to the project it was created in.
	if (created.value && created.value.projectId !== id) created.value = null;
	if (id !== previous) runs.value = [];
	loadRuns();
}, { immediate: true });

onMounted(loadProjects);
</script>
