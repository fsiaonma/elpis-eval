<template>
	<div class="ev-shell">
		<PageBar :home="false" :breadcrumbs="[{ label: t('wb.title') }]" />
		<main class="ev-page ag-page ag-stack">
			<div class="ev-hero">
				<div class="ev-tagline">{{ t('wb.tagline') }}</div>
				<h1 class="ev-title">{{ t('wb.title') }}</h1>
				<p class="ev-sub">{{ t('wb.sub') }}</p>
			</div>

			<p v-if="demo" class="ag-note ag-note--warn">{{ t('agent.readonlyDemo') }}</p>

			<div class="ag-scenarios">
				<button type="button" class="ev-card ag-scenario" @click="go('agent-tasks')">
					<h2>{{ t('wb.agentTitle') }}</h2>
					<p class="ag-muted">{{ t('wb.agentDesc') }}</p>
					<b>{{ t('wb.agentOpen') }} →</b>
				</button>
				<button type="button" class="ev-card ag-scenario" @click="go('knowledge-bases')">
					<h2>{{ t('wb.ragTitle') }}</h2>
					<p class="ag-muted">{{ t('wb.ragDesc') }}</p>
					<b>{{ t('wb.ragOpen') }} →</b>
				</button>
			</div>

			<section class="ev-card" aria-labelledby="wb-projects">
				<div class="ag-head">
					<div>
						<h2 id="wb-projects" class="ag-h2">{{ t('wb.projects') }}</h2>
						<p class="ag-muted">{{ t('wb.projectsSub') }}</p>
					</div>
					<button type="button" class="ag-btn" :disabled="loading" @click="load">{{ t('agent.refresh') }}</button>
				</div>

				<AgentState
					:loading="loading"
					:error="error"
					:empty="projects.length ? '' : t(demo ? 'wb.noProjectsDemo' : 'wb.noProjects')"
					@retry="load"
				>
					<button v-if="!demo" type="button" class="ag-btn ag-btn--main" @click="go('agent-tasks')">
						{{ t('wb.start') }}
					</button>
				</AgentState>

				<ul v-if="!loading && !error && projects.length" class="ag-list">
					<li v-for="project in projects" :key="project.projectId" class="ag-item">
						<div class="ag-item-main">
							<h3 class="ag-item-title">
								<span>{{ project.projectName }}</span>
								<span v-if="project.latest?.synthetic" class="ag-badge ag-tone-synthetic" :title="t('agent.syntheticHelp')">
									{{ t('agent.synthetic') }}
								</span>
							</h3>
							<p v-if="project.failed" class="ag-muted" role="alert">{{ t('wb.runsFailed') }}</p>
							<p v-else-if="!project.latest" class="ag-muted">{{ t('wb.noRuns') }}</p>
							<p v-else class="ag-muted">
								{{ t('wb.runCount', { count: project.runs.length }) }} · {{ t('wb.latest') }}
								“{{ project.latest.variant.label }}” ·
								<span class="ag-item-score">{{ agentFraction(project.latest.summary) }}</span> ·
								{{ formatTime(project.latest.createdAt) }}
							</p>
						</div>
						<div class="ag-row-actions">
							<button
								v-if="project.base"
								type="button"
								class="ag-btn ag-btn--main"
								@click="go('agent-compare', { base: project.base.runId, candidate: project.latest.runId })"
							>{{ t('wb.compareLatest') }}</button>
							<button
								v-if="project.latest"
								type="button"
								class="ag-btn"
								@click="go('agent-report', { runId: project.latest.runId })"
							>{{ t('wb.latestReport') }}</button>
							<button type="button" class="ag-btn" @click="go('agent-tasks', { projectId: project.projectId })">
								{{ t('wb.openProject') }}
							</button>
						</div>
					</li>
				</ul>
			</section>
		</main>
	</div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import '../styles/agent.css';
import { listAgentProjects, listAgentRuns } from '../common/api.js';
import { agentFraction, formatTime, pickBase } from '../common/format.js';
import { t } from '../common/i18n.js';
import { agentErrorText } from '../common/labels.js';
import { useNav } from '../common/nav.js';
import { isDemoMode } from '../common/site-home.js';
import AgentState from '../components/agent-state.vue';
import PageBar from '../components/page-bar.vue';

const go = useNav();
const demo = isDemoMode();
const projects = ref([]);
const loading = ref(true);
const failure = ref(null);
const error = computed(() => (failure.value ? agentErrorText(failure.value) : ''));

async function load() {
	loading.value = true;
	failure.value = null;
	try {
		const list = (await listAgentProjects()).data ?? [];
		projects.value = await Promise.all(list.map(async (project) => {
			try {
				const runs = (await listAgentRuns(project.projectId)).data ?? [];
				return { ...project, runs, latest: runs[0] ?? null, base: pickBase(runs, runs[0]) };
			} catch {
				return { ...project, runs: [], latest: null, base: null, failed: true };
			}
		}));
	} catch (e) {
		failure.value = e;
	} finally {
		loading.value = false;
	}
}

onMounted(load);
</script>
