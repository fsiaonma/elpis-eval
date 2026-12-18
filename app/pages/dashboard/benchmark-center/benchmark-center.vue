<template>
	<div class="ev-page">
		<h1 class="ev-title">基准中心</h1>
		<p class="ev-sub">一组标准样本，用来验证评测逻辑本身是否可靠，并长期跟踪 Elpis 生态的质量。</p>

		<el-table v-loading="loading" :data="rows" style="width: 100%; margin-top: 20px">
			<el-table-column prop="benchmarkId" label="基准" min-width="200" />
			<el-table-column label="类型" width="120">
				<template #default="{ row }">{{ modesText(row.evaluationType) }}</template>
			</el-table-column>
			<el-table-column prop="version" label="版本" width="100" />
			<el-table-column prop="caseCount" label="用例数" width="90" />
			<el-table-column label="操作" width="140">
				<template #default="{ row }">
					<el-button type="primary" link :loading="row._running" @click="run(row)">运行</el-button>
				</template>
			</el-table-column>
		</el-table>
	</div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { listBenchmarks, runBenchmark } from '../common/api.js';
import { modesText } from '../common/labels.js';

const loading = ref(false);
const rows = ref([]);

async function load() {
	loading.value = true;
	try {
		const res = await listBenchmarks();
		rows.value = (res.data || []).map((r) => ({ ...r, _running: false }));
	} finally {
		loading.value = false;
	}
}

async function run(row) {
	row._running = true;
	try {
		const res = await runBenchmark(row.benchmarkId);
		ElMessage.success(`运行 ${res.data.runId}：通过 ${res.data.overview.passed}/${res.data.overview.testCases}`);
	} catch (e) {
		ElMessage.error(e?.message || '基准运行失败');
	} finally {
		row._running = false;
	}
}

onMounted(load);
</script>