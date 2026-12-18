<template>
	<div v-if="report" class="ev-report">
		<div class="ev-report-head">
			<div>
				<p class="ev-report-meta">
					{{ report.overview.projectName }} · {{ capabilitiesText(report.overview.projectType) }}
				</p>
				<p class="ev-report-meta">
					知识库 ID：
					<template v-if="report.target">
						{{ report.target.knowledgeBaseId }}
						<template v-if="report.target.knowledgeBaseName">（{{ report.target.knowledgeBaseName }}）</template>
						· {{ report.target.baseUrl }}
					</template>
					<template v-else>未记录</template>
				</p>
			</div>
			<div class="ev-report-tags">
				<el-tag :type="tierTag">{{ tierLabel }}</el-tag>
				<el-tag :type="overviewTag">{{ RUN_STATUS[report.overview.status] ?? report.overview.status }}</el-tag>
			</div>
		</div>

		<div class="ev-report-stats">
			<div class="ev-stat">
				<span class="ev-stat-val">{{ pct(report.overview.structuralScore) }}</span>
				<span class="ev-stat-lbl">结构检查</span>
			</div>
			<div class="ev-stat">
				<span class="ev-stat-val">{{ pct(report.overview.ragQualityScore) }}</span>
				<span class="ev-stat-lbl">RAG 质量</span>
			</div>
			<div class="ev-stat ev-stat--ok">
				<span class="ev-stat-val">{{ report.overview.passed }}</span>
				<span class="ev-stat-lbl">通过</span>
			</div>
			<div class="ev-stat ev-stat--bad">
				<span class="ev-stat-val">{{ report.overview.failed }}</span>
				<span class="ev-stat-lbl">未通过</span>
			</div>
		</div>

		<template v-if="report.sections">
			<div v-for="sec in sections" :key="sec.key" class="ev-section-block">
				<h4 class="ev-section-title">
					{{ sec.title }}
					<el-tag size="small" :type="sec.data.status === 'ok' ? 'success' : sec.data.status === 'skipped' ? 'info' : 'warning'">
						{{ SECTION_STATUS[sec.data.status] ?? sec.data.status }}
					</el-tag>
				</h4>
				<p class="ev-section-rule">{{ sec.rule }}</p>
				<p v-if="sec.data.status === 'skipped'" class="ev-notes">
					未运行：请先配置 RAG 目标并在题库里准备题目，再重新评测。
				</p>
				<el-table v-else :data="sec.data.dimensions" size="small" class="ev-table">
					<el-table-column label="指标" width="200">
						<template #default="{ row }">{{ dimensionName(row.dimension) }}</template>
					</el-table-column>
					<el-table-column label="含义" min-width="260">
						<template #default="{ row }">{{ dimensionHelp(row.dimension) }}</template>
					</el-table-column>
					<el-table-column label="得分" width="90" align="right">
						<template #default="{ row }">{{ pct(row.score) }}</template>
					</el-table-column>
					<el-table-column prop="sampleCount" label="样本数" width="90" align="right" />
				</el-table>
			</div>
		</template>

		<template v-else>
			<h4 class="ev-section-title">指标</h4>
			<el-table :data="report.dimensionBreakdown" size="small" class="ev-table">
				<el-table-column label="指标" min-width="140">
					<template #default="{ row }">{{ dimensionName(row.dimension) }}</template>
				</el-table-column>
				<el-table-column label="得分" width="100" align="right">
					<template #default="{ row }">{{ pct(row.score) }}</template>
				</el-table-column>
			</el-table>
		</template>

		<template v-if="report.failures?.length">
			<h4 class="ev-section-title">未通过的用例</h4>
			<div v-for="f in report.failures" :key="f.caseId" class="ev-failure">
				<strong>{{ f.evidence?.question || `用例 ${f.caseId.slice(0, 8)}` }}</strong>
				<p v-if="f.evidence?.answerExcerpt">回答：{{ f.evidence.answerExcerpt }}</p>
				<p>{{ f.analysis }}</p>
			</div>
		</template>
		<p v-else-if="report.overview.failed === 0" class="ev-all-pass">已运行的用例全部通过。</p>

		<ul v-if="report.confidenceNotes?.length" class="ev-notes-list">
			<li v-for="(n, i) in report.confidenceNotes" :key="i">{{ n }}</li>
		</ul>
		<p class="ev-report-foot">运行 {{ report.runId.slice(0, 8) }}… · {{ report.generatedAt }}</p>
	</div>
	<div v-else-if="loading" class="ev-report-empty">正在加载报告…</div>
	<div v-else-if="hint" class="ev-report-empty">{{ hint }}</div>
</template>

<script setup>
import { computed } from 'vue';
import { capabilitiesText, dimensionHelp, dimensionName } from '../common/labels.js';

const props = defineProps({
	report: { type: Object, default: null },
	loading: { type: Boolean, default: false },
	hint: { type: String, default: '' },
});

const RUN_STATUS = { completed: '已完成', failed: '失败', running: '运行中' };
const SECTION_STATUS = { ok: '正常', skipped: '已跳过', partial: '部分未通过', failed: '失败' };

// Titles and rules are rendered here by section key, so reports saved before the
// Chinese UI (which carry English labels) read the same as new ones.
const sections = computed(() => [
	{
		key: 'structural',
		title: '结构检查',
		rule: '对项目静态分析结果做断言，得分为通过率',
		data: props.report.sections.structural,
	},
	{
		key: 'ragQuality',
		title: 'RAG 质量（实时调用）',
		rule: '上下文指标、关键词命中与模型裁判（忠实度、正确性）的平均值',
		data: props.report.sections.ragQuality,
	},
]);

const overviewTag = computed(() => {
	const s = props.report?.overview?.status;
	if (s === 'completed') return 'success';
	if (s === 'failed') return 'danger';
	return 'info';
});

const tierLabel = computed(() => {
	const t = props.report?.reportTier;
	if (t === 'live_quality') return '仅 RAG 质量';
	if (t === 'mixed') return '结构检查 + RAG 质量';
	return '仅结构检查';
});

const tierTag = computed(() => {
	const t = props.report?.reportTier;
	if (t === 'structural_only') return 'info';
	if (t === 'live_quality') return 'success';
	return 'warning';
});

function pct(v) {
	if (v === null || v === undefined) return '—';
	return `${(v * 100).toFixed(0)}%`;
}
</script>
