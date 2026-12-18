<template>
	<div class="ev-page">
		<h1 class="ev-title">评测报告</h1>
		<p class="ev-sub">所选项目最近一次评测的结果。</p>

		<div class="ev-card" style="margin-bottom: 16px">
			<el-form inline>
				<el-form-item label="项目">
					<el-select v-model="projectId" filterable placeholder="选择项目" style="min-width: 280px" @change="load">
						<el-option v-for="p in projects" :key="p.id" :label="`${p.name}（${statusText(p.status)}）`" :value="p.id" />
					</el-select>
				</el-form-item>
				<el-button :loading="loading" @click="load">刷新</el-button>
			</el-form>
		</div>

		<div class="ev-card">
			<EvaluationReportPanel :report="report" :loading="loading" :hint="hint" />
		</div>
	</div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { getProjectReport, listProjects } from '../common/api.js';
import { statusText } from '../common/labels.js';
import EvaluationReportPanel from '../components/evaluation-report-panel.vue';

const route = useRoute();
const projects = ref([]);
const projectId = ref('');
const report = ref(null);
const loading = ref(false);
const hint = ref('请选择一个已完成评测的项目。');

async function loadProjects() {
	const res = await listProjects();
	projects.value = res.data || [];
	if (!projectId.value && projects.value.length) {
		const completed = projects.value.find((p) => p.status === 'completed');
		projectId.value = completed?.id || projects.value[0].id;
	}
}

async function load() {
	if (!projectId.value) return;
	loading.value = true;
	report.value = null;
	hint.value = '';
	try {
		const res = await getProjectReport(projectId.value);
		report.value = res.data.report;
	} catch (e) {
		hint.value = e?.message || String(e);
	} finally {
		loading.value = false;
	}
}

onMounted(async () => {
	const q = route.query.projectId;
	if (typeof q === 'string') projectId.value = q;
	await loadProjects();
	if (projectId.value) await load();
});

watch(
	() => route.query.projectId,
	(id) => {
		if (typeof id === 'string' && id !== projectId.value) {
			projectId.value = id;
			load();
		}
	},
);
</script>