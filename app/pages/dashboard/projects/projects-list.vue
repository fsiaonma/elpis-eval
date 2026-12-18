<template>
	<div class="ev-page">
		<h1 class="ev-title">评测项目</h1>
		<p class="ev-sub">所有分析过和评测过的项目。评测完成后可以打开报告。</p>

		<div class="ev-card">
			<el-table v-loading="loading" :data="rows" style="width: 100%">
				<el-table-column prop="name" label="项目" min-width="140" />
				<el-table-column label="状态" width="120">
					<template #default="{ row }">{{ statusText(row.status) }}</template>
				</el-table-column>
				<el-table-column label="识别类型" min-width="200" show-overflow-tooltip>
					<template #default="{ row }">{{ capabilitiesText(row.capabilities) }}</template>
				</el-table-column>
				<el-table-column prop="updatedAt" label="更新时间" width="200" />
				<el-table-column label="操作" width="200" fixed="right">
					<template #default="{ row }">
						<el-button
							v-if="row.status === 'completed'"
							type="primary"
							link
							@click="openReport(row.id)"
						>
							查看报告
						</el-button>
						<el-button
							v-else-if="row.status === 'ready'"
							type="success"
							link
							:loading="row._running"
							@click="runEval(row)"
						>
							开始评测
						</el-button>
						<span v-else class="ev-muted">—</span>
					</template>
				</el-table-column>
			</el-table>
		</div>
	</div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { listProjects, startEvaluation } from '../common/api.js';
import { capabilitiesText, statusText } from '../common/labels.js';

const router = useRouter();
const loading = ref(false);
const rows = ref([]);

async function load() {
	loading.value = true;
	try {
		const res = await listProjects();
		rows.value = (res.data || []).map((r) => ({ ...r, _running: false }));
	} catch (e) {
		ElMessage.error(e?.message || '项目列表加载失败');
	} finally {
		loading.value = false;
	}
}

function openReport(projectId) {
	router.push({
		path: '/view/dashboard/sider/evaluation-report',
		query: {
			proj_key: 'workspace',
			key: 'main',
			sider_key: 'evalReport',
			projectId,
		},
	});
}

async function runEval(row) {
	row._running = true;
	try {
		await startEvaluation(row.id);
		ElMessage.success('评测已开始，稍后刷新查看结果。');
		setTimeout(load, 2500);
	} catch (e) {
		ElMessage.error(e?.message || '评测启动失败');
	} finally {
		row._running = false;
	}
}

onMounted(load);
</script>

<style scoped>
.ev-muted {
	color: var(--ev-text-2);
	font-size: 13px;
}
</style>
