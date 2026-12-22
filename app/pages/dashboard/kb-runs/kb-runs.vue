<template>
	<div class="ev-shell rn-shell">
		<div class="rn-backdrop" aria-hidden="true">
			<div class="rn-orb rn-orb--teal" />
			<div class="rn-orb rn-orb--cyan" />
			<div class="rn-grid-tex" />
		</div>

		<PageBar :breadcrumbs="breadcrumbs" />

		<main class="ev-page rn-page">
			<header class="rn-hero">
				<div class="rn-hero-copy">
					<div class="rn-pill">
						<span class="rn-pill-dot" aria-hidden="true" />
						<span>{{ t('runs.tagline') }}</span>
					</div>
					<h1 class="rn-title">{{ kb?.name || t('runs.fallbackTitle') }}</h1>
					<div v-if="kb" class="rn-meta-row">
						<button
							type="button"
							class="rn-chip rn-chip--copy"
							:title="`${t('kb.copyId')}: ${kb.knowledgeBaseId}`"
							@click="copyId(kb.knowledgeBaseId)"
						>
							<span class="rn-chip-tag">ID</span>
							<span class="rn-chip-mono">{{ kb.knowledgeBaseId }}</span>
							<svg v-if="copied" class="rn-ico-xs rn-ico-ok" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
							<svg v-else class="rn-ico-xs rn-ico-copy" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" stroke-width="1.3" />
								<path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" stroke="currentColor" stroke-width="1.3" />
							</svg>
						</button>
						<span class="rn-chip" :title="kb.baseUrl">
							<svg class="rn-ico-xs" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<circle cx="8" cy="8" r="5.75" stroke="currentColor" stroke-width="1.35" />
								<path d="M2.6 8h10.8M8 2.25c1.7 1.65 1.7 9.85 0 11.5M8 2.25c-1.7 1.65-1.7 9.85 0 11.5" stroke="currentColor" stroke-width="1.2" />
							</svg>
							<span class="rn-chip-mono">{{ formatHost(kb.baseUrl) }}</span>
						</span>
						<span v-if="kb.topK" class="rn-chip rn-chip-mono">{{ t('kb.topKBadge', { topK: kb.topK }) }}</span>
					</div>
				</div>

				<div v-if="kb" class="rn-hero-actions">
					<button type="button" class="rn-btn-ghost" @click="go('kb-bank', { kbId })">
						<svg class="rn-ico-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M3 4.2L8 2l5 2.2L8 6.4 3 4.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" />
							<path d="M3 8l5 2.2L13 8M3 11.8L8 14l5-2.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
						<span>{{ t('runs.manageBank') }}</span>
						<span v-if="kb.questionCount" class="rn-count-dot">{{ kb.questionCount }}</span>
					</button>
					<el-tag v-if="demo" type="warning" size="small" effect="dark" round :title="t('common.readonlyNote')">
						{{ t('common.readonlySample') }}
					</el-tag>
					<button v-else type="button" class="rn-btn-primary" :disabled="isRunning" @click="openDialog">
						<span v-if="isRunning" class="rn-spinner" aria-hidden="true" />
						<svg v-else class="rn-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
						</svg>
						<span>{{ isRunning ? runStatus('running') : t('runs.new') }}</span>
					</button>
				</div>
			</header>

			<p v-if="loadError" class="ev-error rn-error">{{ loadError }}</p>

			<template v-if="kb">
				<!-- KPI Summary Strip -->
				<section v-if="runs.length" class="rn-kpi-grid">
					<div class="rn-kpi" :class="latestCompleted ? `rn-tone--${scoreTone(latestCompleted.score)}` : 'rn-tone--idle'">
						<span class="rn-kpi-accent" aria-hidden="true" />
						<div class="rn-kpi-top">
							<span class="rn-kpi-lbl">{{ t('runs.statLatest') }}</span>
							<span v-if="scoreDelta !== null" class="rn-delta" :class="scoreDelta > 0 ? 'rn-delta--up' : scoreDelta < 0 ? 'rn-delta--down' : 'rn-delta--flat'">
								{{ scoreDelta > 0 ? '+' : '' }}{{ scoreDelta }}%
							</span>
						</div>
						<div class="rn-kpi-val rn-kpi-val--accent">{{ latestCompleted ? pct(latestCompleted.score) : '—' }}</div>
						<div class="rn-kpi-sub">{{ latestCompleted ? latestCompleted.name : '—' }}</div>
					</div>

					<div class="rn-kpi" :class="bestCompleted ? `rn-tone--${scoreTone(bestCompleted.score)}` : 'rn-tone--idle'">
						<span class="rn-kpi-accent" aria-hidden="true" />
						<div class="rn-kpi-top">
							<span class="rn-kpi-lbl">{{ t('runs.statBest') }}</span>
						</div>
						<div class="rn-kpi-val">{{ bestCompleted ? pct(bestCompleted.score) : '—' }}</div>
						<div class="rn-kpi-sub">{{ bestCompleted ? formatTime(bestCompleted.startedAt) : '—' }}</div>
					</div>

					<div class="rn-kpi rn-tone--good">
						<span class="rn-kpi-accent" aria-hidden="true" />
						<div class="rn-kpi-top">
							<span class="rn-kpi-lbl">{{ t('runs.statPassRate') }}</span>
						</div>
						<div class="rn-kpi-val">{{ avgPassRate !== null ? `${avgPassRate}%` : '—' }}</div>
						<div class="rn-kpi-sub">
							<template v-if="completedRuns.length">{{ totalPassed }} / {{ totalQuestions }}</template>
							<template v-else>—</template>
						</div>
					</div>

					<div class="rn-kpi rn-tone--idle">
						<span class="rn-kpi-accent" aria-hidden="true" />
						<div class="rn-kpi-top">
							<span class="rn-kpi-lbl">{{ t('runs.statTotal') }}</span>
						</div>
						<div class="rn-kpi-val">{{ runs.length }}</div>
						<div class="rn-kpi-sub">{{ completedRuns.length }} {{ runStatus('completed') }}</div>
					</div>
				</section>

				<!-- Score Trend Sparkline -->
				<section v-if="trend.points.length >= 2" class="rn-panel rn-trend-panel">
					<div class="rn-panel-head">
						<div class="rn-panel-title-wrap">
							<h2 class="rn-panel-title">{{ t('runs.trendTitle') }}</h2>
							<span class="rn-panel-badge">{{ t('runs.countBadge', { count: trend.points.length }) }}</span>
						</div>
						<div v-if="hoveredPoint" class="rn-trend-readout">
							<span class="rn-trend-name">{{ hoveredPoint.run.name }}</span>
							<span class="rn-trend-score" :class="`rn-text--${scoreTone(hoveredPoint.run.score)}`">{{ pct(hoveredPoint.run.score) }}</span>
							<span class="rn-trend-time">{{ formatTime(hoveredPoint.run.startedAt) }}</span>
						</div>
						<div v-else class="rn-trend-legend">
							<span class="rn-legend-line" aria-hidden="true" />
							<span>{{ t('report.passThreshold', { threshold: '65%' }) }}</span>
						</div>
					</div>

					<div class="rn-chart-wrap">
						<svg class="rn-chart" :viewBox="`0 0 ${CHART_W} ${CHART_H}`" preserveAspectRatio="none" aria-hidden="true">
							<defs>
								<linearGradient id="rnAreaGrad" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stop-color="#2ec4b6" stop-opacity="0.22" />
									<stop offset="100%" stop-color="#2ec4b6" stop-opacity="0" />
								</linearGradient>
								<linearGradient id="rnLineGrad" x1="0" y1="0" x2="1" y2="0">
									<stop offset="0%" stop-color="#38bdf8" />
									<stop offset="100%" stop-color="#2ec4b6" />
								</linearGradient>
							</defs>

							<!-- Horizontal guide lines -->
							<line
								v-for="tick in trend.guides"
								:key="tick.label"
								:x1="CHART_PAD_X"
								:x2="CHART_W - CHART_PAD_X"
								:y1="tick.y"
								:y2="tick.y"
								:class="tick.isThreshold ? 'rn-guide--threshold' : 'rn-guide'"
							/>

							<!-- Area + Line -->
							<path :d="trend.areaPath" fill="url(#rnAreaGrad)" />
							<path :d="trend.linePath" fill="none" stroke="url(#rnLineGrad)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
						</svg>

						<!-- Interactive crisp HTML dots & labels overlay so circles never stretch -->
						<button
							v-for="pt in trend.points"
							:key="pt.run.id"
							type="button"
							class="rn-pt"
							:class="[`rn-tone--${scoreTone(pt.run.score)}`, { 'is-active': hoveredPoint?.run.id === pt.run.id }]"
							:style="{ left: `${pt.xp}%`, top: `${pt.yp}%` }"
							:title="`${pt.run.name}: ${pct(pt.run.score)}`"
							@mouseenter="hoveredPoint = pt"
							@mouseleave="hoveredPoint = null"
							@focus="hoveredPoint = pt"
							@blur="hoveredPoint = null"
							@click="go('run-report', { kbId, runId: pt.run.id })"
						>
							<span class="rn-pt-dot" />
							<span class="rn-pt-label">{{ pct(pt.run.score) }}</span>
						</button>
					</div>
				</section>

				<!-- Run History List -->
				<section v-if="runs.length" class="rn-panel">
					<div class="rn-panel-head">
						<div class="rn-panel-title-wrap">
							<h2 class="rn-panel-title">{{ t('runs.listTitle') }}</h2>
							<span class="rn-panel-badge">{{ t('runs.countBadge', { count: runs.length }) }}</span>
						</div>
					</div>

					<div class="rn-list">
						<div
							v-for="(row, idx) in runs"
							:key="row.id"
							class="rn-row"
							:class="[`rn-tone--${rowTone(row)}`, { 'is-clickable': row.status === 'completed' }]"
							:style="{ '--i': idx }"
							@click="row.status === 'completed' && go('run-report', { kbId, runId: row.id })"
						>
							<span class="rn-row-bar" aria-hidden="true" />

							<!-- Mini Score Ring -->
							<div class="rn-ring-wrap">
								<svg class="rn-ring" viewBox="0 0 48 48" aria-hidden="true">
									<circle class="rn-ring-track" cx="24" cy="24" :r="RING_R" />
									<circle
										v-if="row.status === 'running'"
										class="rn-ring-fill rn-ring-fill--spin"
										cx="24"
										cy="24"
										:r="RING_R"
										:stroke-dasharray="RING_C"
										:stroke-dashoffset="RING_C * 0.68"
									/>
									<circle
										v-else-if="row.status === 'completed' && row.score !== null && row.score !== undefined"
										class="rn-ring-fill"
										cx="24"
										cy="24"
										:r="RING_R"
										:stroke-dasharray="RING_C"
										:stroke-dashoffset="ringOffset(row.score)"
									/>
									<circle
										v-else-if="row.status === 'failed'"
										class="rn-ring-fill"
										cx="24"
										cy="24"
										:r="RING_R"
										:stroke-dasharray="RING_C"
										:stroke-dashoffset="RING_C * 0.78"
									/>
								</svg>
								<div class="rn-ring-center">
									<span v-if="row.status === 'completed'" class="rn-ring-val">{{ pct(row.score) }}</span>
									<span v-else-if="row.status === 'running'" class="rn-ring-pulse" />
									<span v-else-if="row.status === 'failed'" class="rn-ring-val rn-ring-val--err">!</span>
									<span v-else class="rn-ring-val rn-ring-val--idle">—</span>
								</div>
							</div>

							<!-- Name & Time -->
							<div class="rn-row-main">
								<div class="rn-row-name">{{ row.name }}</div>
								<div class="rn-row-meta">
									<span class="rn-row-time">{{ formatTime(row.startedAt) }}</span>
									<span v-if="row.target?.topK" class="rn-row-sep" aria-hidden="true">·</span>
									<span v-if="row.target?.topK" class="rn-row-mono">{{ t('kb.topKBadge', { topK: row.target.topK }) }}</span>
								</div>
								<div v-if="row.status === 'failed' && row.error" class="rn-row-error">{{ row.error }}</div>
							</div>

							<!-- Status Pill -->
							<div class="rn-row-status">
								<span class="rn-status-pill" :class="`rn-status-pill--${row.status}`">
									<span class="rn-status-dot" aria-hidden="true" />
									<span>{{ runStatus(row.status) }}</span>
									<span v-if="row.status === 'running'" class="rn-status-prog">{{ row.done }}/{{ row.total }}</span>
								</span>
							</div>

							<!-- Passed Ratio Bar -->
							<div class="rn-row-passed">
								<template v-if="row.status === 'completed' && row.total">
									<div class="rn-pass-text">
										<span class="rn-pass-num">{{ row.passed }}</span>
										<span class="rn-pass-den">/ {{ row.total }}</span>
									</div>
									<div class="rn-pass-track">
										<span class="rn-pass-fill" :style="{ width: `${Math.round((row.passed / row.total) * 100)}%` }" />
									</div>
								</template>
								<template v-else-if="row.status === 'running' && row.total">
									<div class="rn-pass-text">
										<span class="rn-pass-num">{{ row.done }}</span>
										<span class="rn-pass-den">/ {{ row.total }}</span>
									</div>
									<div class="rn-pass-track">
										<span class="rn-pass-fill rn-pass-fill--run" :style="{ width: `${Math.round((row.done / row.total) * 100)}%` }" />
									</div>
								</template>
								<span v-else class="rn-muted">—</span>
							</div>

							<!-- Duration -->
							<div class="rn-row-dur">
								<svg class="rn-ico-xs" viewBox="0 0 16 16" fill="none" aria-hidden="true">
									<circle cx="8" cy="8" r="5.75" stroke="currentColor" stroke-width="1.3" />
									<path d="M8 4.8V8l2.2 1.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
								</svg>
								<span>{{ formatDuration(row.startedAt, row.endedAt) }}</span>
							</div>

							<!-- Action -->
							<div class="rn-row-act">
								<button
									type="button"
									class="rn-btn-report"
									:disabled="row.status !== 'completed'"
									@click.stop="go('run-report', { kbId, runId: row.id })"
								>
									<span>{{ t('runs.viewReport') }}</span>
									<svg class="rn-ico-xs rn-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<path d="M3.5 8h9M8.75 4.25L12.5 8l-3.75 3.75" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
									</svg>
								</button>
							</div>
						</div>
					</div>
				</section>

				<!-- Empty state -->
				<section v-else-if="loaded && !loadError" class="rn-empty">
					<div class="rn-empty-icon" aria-hidden="true">
						<svg viewBox="0 0 28 28" fill="none">
							<path d="M6 20l5-6 4 4 7-10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
							<circle cx="22" cy="8" r="2" fill="currentColor" />
						</svg>
					</div>
					<p class="rn-empty-text">{{ demo ? t('common.readonlyNote') : t('runs.empty') }}</p>
					<button v-if="!demo" type="button" class="rn-btn-primary" :disabled="isRunning" @click="openDialog">
						<svg class="rn-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
						</svg>
						<span>{{ t('runs.new') }}</span>
					</button>
				</section>
			</template>

			<el-dialog v-if="!demo" v-model="dialogOpen" :title="t('runs.dialogTitle')" width="480px">
				<p v-if="!kb?.questionCount" class="ev-notes">
					{{ t('runs.noEnabled') }}
					<el-button link type="primary" @click="go('kb-bank', { kbId })">{{ t('runs.goBank') }}</el-button>
				</p>
				<el-form v-else label-position="top" @submit.prevent>
					<el-form-item :label="t('runs.fieldName')">
						<el-input v-model="form.name" :placeholder="t('runs.fieldNamePlaceholder')" maxlength="40" />
					</el-form-item>
					<el-form-item :label="t('runs.fieldCount', { max: kb.questionCount })">
						<el-input-number v-model="form.questionCount" :min="1" :max="kb.questionCount" />
					</el-form-item>
					<el-form-item :label="t('common.topK')">
						<el-input-number v-model="form.topK" :min="1" :max="20" />
					</el-form-item>
					<p class="ev-bank-muted">{{ t('runs.hint') }}</p>
				</el-form>
				<template #footer>
					<el-button @click="dialogOpen = false">{{ t('common.cancel') }}</el-button>
					<el-button type="primary" :disabled="!kb?.questionCount" :loading="starting" @click="start">
						{{ t('runs.start') }}
					</el-button>
				</template>
			</el-dialog>
		</main>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { getKnowledgeBase, listKbRuns, startKbRun } from '../common/api.js';
import { formatDuration, formatTime, pct, runStatus } from '../common/format.js';
import { t } from '../common/i18n.js';
import { useNav } from '../common/nav.js';
import { isDemoMode } from '../common/site-home.js';
import PageBar from '../components/page-bar.vue';

const POLL_MS = 2000;
const RING_R = 19;
const RING_C = 2 * Math.PI * RING_R;
const CHART_W = 800;
const CHART_H = 112;
const CHART_PAD_X = 28;
const CHART_PAD_Y = 18;

const go = useNav();
// Static demo: read-only sample, so starting an evaluation is not offered.
const demo = isDemoMode();
const kbId = String(useRoute().query.kbId ?? '');
const kb = ref(null);
const runs = ref([]);
const loaded = ref(false);
const loadError = ref('');
const dialogOpen = ref(false);
const starting = ref(false);
const copied = ref(false);
const hoveredPoint = ref(null);
const form = reactive({ name: '', questionCount: 1, topK: 5 });
let pollTimer = null;
let copyTimer = null;

const isRunning = computed(() => runs.value.some((run) => run.status === 'running'));
const breadcrumbs = computed(() => [
	{ label: t('kb.title'), path: 'knowledge-bases' },
	...(kb.value?.name ? [{ label: kb.value.name }] : []),
	{ label: t('runs.tagline') },
]);

const completedRuns = computed(() =>
	runs.value.filter((r) => r.status === 'completed' && r.score !== null && r.score !== undefined),
);

const latestCompleted = computed(() => completedRuns.value[0] ?? null);
const prevCompleted = computed(() => completedRuns.value[1] ?? null);

const scoreDelta = computed(() => {
	if (!latestCompleted.value || !prevCompleted.value) return null;
	return Math.round((latestCompleted.value.score - prevCompleted.value.score) * 100);
});

const bestCompleted = computed(() => {
	if (!completedRuns.value.length) return null;
	return completedRuns.value.reduce((best, r) => (r.score > best.score ? r : best), completedRuns.value[0]);
});

const totalPassed = computed(() => completedRuns.value.reduce((s, r) => s + (r.passed || 0), 0));
const totalQuestions = computed(() => completedRuns.value.reduce((s, r) => s + (r.total || 0), 0));
const avgPassRate = computed(() =>
	totalQuestions.value ? Math.round((totalPassed.value / totalQuestions.value) * 100) : null,
);

const trend = computed(() => {
	const chrono = [...completedRuns.value].reverse().slice(-14);
	if (chrono.length < 2) return { points: [], linePath: '', areaPath: '', guides: [] };

	const scores = chrono.map((r) => Math.max(0, Math.min(1, Number(r.score) || 0)));
	const minRaw = Math.min(...scores, 0.5);
	const minV = Math.max(0, Math.floor(minRaw * 10) / 10 - 0.1);
	const maxV = 1;
	const span = Math.max(0.2, maxV - minV);
	const innerW = CHART_W - CHART_PAD_X * 2;
	const innerH = CHART_H - CHART_PAD_Y * 2;
	const toY = (v) => CHART_PAD_Y + innerH * (1 - (v - minV) / span);

	const points = chrono.map((run, i) => {
		const v = scores[i];
		const x = CHART_PAD_X + (innerW * i) / (chrono.length - 1);
		const y = toY(v);
		return {
			run,
			x,
			y,
			xp: (x / CHART_W) * 100,
			yp: (y / CHART_H) * 100,
		};
	});

	const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
	const baseY = CHART_H - CHART_PAD_Y;
	const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)},${baseY} L${points[0].x.toFixed(1)},${baseY} Z`;

	const guides = [
		{ label: '100%', y: toY(1), isThreshold: false },
		{ label: '65%', y: toY(0.65), isThreshold: true },
		{ label: `${Math.round(minV * 100)}%`, y: toY(minV), isThreshold: false },
	].filter((g) => g.y >= CHART_PAD_Y - 1 && g.y <= baseY + 1);

	return { points, linePath, areaPath, guides };
});

function scoreTone(score) {
	if (score === null || score === undefined) return 'idle';
	if (score >= 0.8) return 'great';
	if (score >= 0.65) return 'good';
	return 'warn';
}

function rowTone(row) {
	if (row.status === 'running') return 'running';
	if (row.status === 'failed') return 'danger';
	return scoreTone(row.score);
}

function ringOffset(score) {
	const clamped = Math.max(0, Math.min(1, Number(score) || 0));
	return RING_C * (1 - clamped);
}

function formatHost(url) {
	if (!url) return '';
	return String(url).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

async function copyId(value) {
	if (!value) return;
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(value);
		} else {
			const input = document.createElement('textarea');
			input.value = value;
			input.style.position = 'fixed';
			input.style.opacity = '0';
			document.body.appendChild(input);
			input.select();
			document.execCommand('copy');
			document.body.removeChild(input);
		}
		copied.value = true;
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => { copied.value = false; }, 1600);
		ElMessage.success(t('kb.copied'));
	} catch {
		ElMessage.error(t('common.requestFailed'));
	}
}

async function loadRuns() {
	clearTimeout(pollTimer);
	try {
		runs.value = (await listKbRuns(kbId)).data || [];
		loadError.value = '';
	} catch (e) {
		loadError.value = e?.message || t('runs.loadFailed');
	} finally {
		loaded.value = true;
	}
	if (isRunning.value) pollTimer = setTimeout(loadRuns, POLL_MS);
}

function openDialog() {
	Object.assign(form, { name: '', questionCount: kb.value.questionCount || 1, topK: kb.value.topK });
	dialogOpen.value = true;
}

async function start() {
	starting.value = true;
	try {
		await startKbRun(kbId, form);
		dialogOpen.value = false;
		await loadRuns();
	} catch (e) {
		ElMessage.error(e?.message || t('runs.startFailed'));
	} finally {
		starting.value = false;
	}
}

onMounted(async () => {
	try {
		kb.value = (await getKnowledgeBase(kbId)).data;
	} catch (e) {
		loadError.value = e?.message || t('common.kbLoadFailed');
		loaded.value = true;
		return;
	}
	await loadRuns();
});

onBeforeUnmount(() => {
	clearTimeout(pollTimer);
	clearTimeout(copyTimer);
});
</script>

<style scoped>
.rn-shell {
	position: relative;
	min-height: 100vh;
	overflow-x: clip;
	isolation: isolate;
}

.rn-backdrop {
	position: fixed;
	inset: 0;
	z-index: -1;
	pointer-events: none;
	overflow: hidden;
}

.rn-orb {
	position: absolute;
	border-radius: 50%;
	filter: blur(120px);
	opacity: 0.24;
}

.rn-orb--teal {
	width: 540px;
	height: 340px;
	top: -130px;
	left: -60px;
	background: radial-gradient(circle, rgba(46, 196, 182, 0.34) 0%, transparent 72%);
}

.rn-orb--cyan {
	width: 460px;
	height: 300px;
	top: -70px;
	right: 8%;
	background: radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, transparent 72%);
}

.rn-grid-tex {
	position: absolute;
	inset: 0;
	background-image: radial-gradient(rgba(238, 243, 246, 0.07) 1px, transparent 1px);
	background-size: 28px 28px;
	mask-image: radial-gradient(ellipse 80% 55% at 50% 0%, #000 10%, transparent 78%);
	-webkit-mask-image: radial-gradient(ellipse 80% 55% at 50% 0%, #000 10%, transparent 78%);
}

.rn-page {
	max-width: 1320px;
	margin: 0 auto;
	padding: 34px 28px 64px;
}

/* Tone tokens */
.rn-tone--great { --tone: #2ec4b6; --tone-soft: rgba(46, 196, 182, 0.14); --tone-glow: rgba(46, 196, 182, 0.36); }
.rn-tone--good { --tone: #38bdf8; --tone-soft: rgba(56, 189, 248, 0.14); --tone-glow: rgba(56, 189, 248, 0.34); }
.rn-tone--warn { --tone: #f59e0b; --tone-soft: rgba(245, 158, 11, 0.14); --tone-glow: rgba(245, 158, 11, 0.34); }
.rn-tone--running { --tone: #fbbf24; --tone-soft: rgba(251, 191, 36, 0.14); --tone-glow: rgba(251, 191, 36, 0.34); }
.rn-tone--danger { --tone: #f0616d; --tone-soft: rgba(240, 97, 109, 0.14); --tone-glow: rgba(240, 97, 109, 0.34); }
.rn-tone--idle { --tone: #64748b; --tone-soft: rgba(100, 116, 139, 0.12); --tone-glow: rgba(100, 116, 139, 0.24); }

.rn-text--great { color: #2ec4b6; }
.rn-text--good { color: #38bdf8; }
.rn-text--warn { color: #f59e0b; }

/* Hero */
.rn-hero {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	gap: 24px;
	flex-wrap: wrap;
	margin-bottom: 28px;
}

.rn-hero-copy {
	min-width: 0;
	flex: 1;
}

.rn-pill {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 4px 12px 4px 9px;
	margin-bottom: 12px;
	border-radius: 999px;
	border: 1px solid rgba(46, 196, 182, 0.26);
	background: rgba(46, 196, 182, 0.08);
	color: #5eead4;
	font-size: 12px;
	font-weight: 500;
	letter-spacing: 0.05em;
	text-transform: uppercase;
}

.rn-pill-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: #2ec4b6;
	box-shadow: 0 0 8px rgba(46, 196, 182, 0.85);
}

.rn-title {
	margin: 0 0 12px;
	font-size: 32px;
	font-weight: 700;
	letter-spacing: -0.025em;
	line-height: 1.15;
	background: linear-gradient(180deg, #ffffff 15%, #b8c7d1 100%);
	-webkit-background-clip: text;
	background-clip: text;
	color: transparent;
}

.rn-meta-row {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.rn-chip {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	height: 28px;
	padding: 0 10px;
	border-radius: 8px;
	border: 1px solid rgba(255, 255, 255, 0.07);
	background: rgba(255, 255, 255, 0.03);
	color: var(--ev-text-2, #aab4bc);
	font: inherit;
	font-size: 12px;
	max-width: 100%;
}

.rn-chip--copy {
	cursor: pointer;
	transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.rn-chip--copy:hover {
	border-color: rgba(46, 196, 182, 0.3);
	background: rgba(46, 196, 182, 0.06);
	color: var(--ev-text, #eef3f6);
}

.rn-chip-tag {
	font-size: 10px;
	font-weight: 700;
	letter-spacing: 0.06em;
	padding: 1px 5px;
	border-radius: 4px;
	background: rgba(255, 255, 255, 0.07);
}

.rn-chip-mono {
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.rn-ico-copy { opacity: 0.55; }
.rn-chip--copy:hover .rn-ico-copy { opacity: 1; color: #5eead4; }
.rn-ico-ok { color: #3fc48f; }

.rn-hero-actions {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.rn-btn-ghost {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	height: 42px;
	padding: 0 16px;
	border-radius: 11px;
	border: 1px solid rgba(255, 255, 255, 0.11);
	background: rgba(20, 25, 30, 0.72);
	color: var(--ev-text, #eef3f6);
	font: inherit;
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	transition: border-color 0.16s ease, background 0.16s ease;
}

.rn-btn-ghost:hover {
	border-color: rgba(255, 255, 255, 0.24);
	background: rgba(255, 255, 255, 0.07);
}

.rn-count-dot {
	font-size: 11px;
	font-variant-numeric: tabular-nums;
	padding: 1px 6px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.08);
	color: var(--ev-text-2, #aab4bc);
}

.rn-btn-primary {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	height: 42px;
	padding: 0 20px;
	border: 1px solid rgba(114, 240, 226, 0.34);
	border-radius: 11px;
	background: linear-gradient(135deg, #34d6c7 0%, #20afa2 100%);
	color: #051614;
	font: inherit;
	font-size: 14px;
	font-weight: 650;
	cursor: pointer;
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.35) inset,
		0 8px 22px -6px rgba(46, 196, 182, 0.45);
	transition: transform 0.16s ease, box-shadow 0.2s ease, filter 0.16s ease, opacity 0.16s ease;
}

.rn-btn-primary:hover:not(:disabled) {
	transform: translateY(-1px);
	filter: brightness(1.05);
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.42) inset,
		0 10px 26px -6px rgba(46, 196, 182, 0.58);
}

.rn-btn-primary:disabled {
	opacity: 0.6;
	cursor: not-allowed;
}

.rn-spinner {
	width: 14px;
	height: 14px;
	border-radius: 50%;
	border: 2px solid rgba(5, 22, 20, 0.25);
	border-top-color: #051614;
	animation: rnSpin 0.8s linear infinite;
}

.rn-error { margin-bottom: 18px; }

/* KPI Grid */
.rn-kpi-grid {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 16px;
	margin-bottom: 20px;
}

.rn-kpi {
	position: relative;
	padding: 18px 20px;
	border-radius: 14px;
	border: 1px solid rgba(255, 255, 255, 0.075);
	background: linear-gradient(160deg, rgba(24, 30, 36, 0.86) 0%, rgba(14, 18, 22, 0.94) 100%);
	box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset;
	overflow: hidden;
	min-width: 0;
}

.rn-kpi-accent {
	position: absolute;
	top: 0;
	left: 18px;
	right: 18px;
	height: 2px;
	border-radius: 0 0 4px 4px;
	background: linear-gradient(90deg, transparent 0%, var(--tone) 50%, transparent 100%);
	opacity: 0.55;
}

.rn-kpi-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	margin-bottom: 8px;
}

.rn-kpi-lbl {
	font-size: 12px;
	font-weight: 500;
	color: var(--ev-text-2, #aab4bc);
}

.rn-delta {
	font-size: 11px;
	font-weight: 650;
	font-variant-numeric: tabular-nums;
	padding: 2px 7px;
	border-radius: 999px;
}

.rn-delta--up { background: rgba(63, 196, 143, 0.14); color: #3fc48f; }
.rn-delta--down { background: rgba(240, 97, 109, 0.14); color: #f0616d; }
.rn-delta--flat { background: rgba(255, 255, 255, 0.07); color: var(--ev-text-2, #aab4bc); }

.rn-kpi-val {
	font-size: 28px;
	font-weight: 700;
	letter-spacing: -0.025em;
	font-variant-numeric: tabular-nums;
	line-height: 1.15;
	color: var(--ev-text, #eef3f6);
}

.rn-kpi-val--accent {
	color: var(--tone);
}

.rn-kpi-sub {
	margin-top: 6px;
	font-size: 12px;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.8;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

/* Panels */
.rn-panel {
	border-radius: 16px;
	border: 1px solid rgba(255, 255, 255, 0.075);
	background: linear-gradient(160deg, rgba(22, 27, 33, 0.88) 0%, rgba(13, 17, 21, 0.95) 100%);
	box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset, 0 16px 36px -22px rgba(0, 0, 0, 0.78);
	padding: 20px 22px;
	margin-bottom: 20px;
}

.rn-panel-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	flex-wrap: wrap;
	margin-bottom: 16px;
}

.rn-panel-title-wrap {
	display: flex;
	align-items: center;
	gap: 10px;
}

.rn-panel-title {
	margin: 0;
	font-size: 15px;
	font-weight: 650;
	color: var(--ev-text, #eef3f6);
}

.rn-panel-badge {
	font-size: 11px;
	font-variant-numeric: tabular-nums;
	padding: 2px 8px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.06);
	color: var(--ev-text-2, #aab4bc);
}

/* Trend Sparkline */
.rn-trend-panel {
	padding-bottom: 16px;
}

.rn-trend-legend {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	font-size: 12px;
	color: var(--ev-text-2, #aab4bc);
}

.rn-legend-line {
	width: 18px;
	border-top: 1px dashed rgba(245, 158, 11, 0.6);
}

.rn-trend-readout {
	display: inline-flex;
	align-items: center;
	gap: 10px;
	font-size: 12px;
}

.rn-trend-name { color: var(--ev-text, #eef3f6); font-weight: 500; }
.rn-trend-score { font-weight: 700; font-variant-numeric: tabular-nums; }
.rn-trend-time { color: var(--ev-text-2, #aab4bc); font-variant-numeric: tabular-nums; }

.rn-chart-wrap {
	position: relative;
	height: 112px;
	width: 100%;
	border-radius: 10px;
	background: rgba(7, 10, 13, 0.45);
	border: 1px solid rgba(255, 255, 255, 0.045);
}

.rn-chart {
	width: 100%;
	height: 100%;
	display: block;
}

.rn-guide {
	stroke: rgba(255, 255, 255, 0.05);
	stroke-width: 1;
}

.rn-guide--threshold {
	stroke: rgba(245, 158, 11, 0.35);
	stroke-width: 1;
	stroke-dasharray: 4 4;
}

.rn-pt {
	position: absolute;
	transform: translate(-50%, -50%);
	width: 24px;
	height: 24px;
	padding: 0;
	border: 0;
	background: transparent;
	display: flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
}

.rn-pt-dot {
	width: 8px;
	height: 8px;
	border-radius: 50%;
	background: var(--tone);
	border: 2px solid #0d1115;
	box-shadow: 0 0 0 2px var(--tone-soft);
	transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.rn-pt:hover .rn-pt-dot,
.rn-pt.is-active .rn-pt-dot {
	transform: scale(1.4);
	box-shadow: 0 0 0 4px var(--tone-soft);
}

.rn-pt-label {
	position: absolute;
	bottom: calc(100% + 2px);
	left: 50%;
	transform: translateX(-50%);
	font-size: 10px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
	pointer-events: none;
	opacity: 0.72;
	transition: opacity 0.15s ease, color 0.15s ease;
}

.rn-pt:hover .rn-pt-label,
.rn-pt.is-active .rn-pt-label {
	opacity: 1;
	color: var(--ev-text, #eef3f6);
}

/* Run History Rows */
.rn-list {
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.rn-row {
	position: relative;
	display: grid;
	grid-template-columns: 48px minmax(0, 1.8fr) 132px 136px 112px 104px;
	align-items: center;
	gap: 16px;
	padding: 13px 16px 13px 18px;
	border-radius: 12px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(10, 14, 18, 0.56);
	overflow: hidden;
	transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
	animation: rnFadeUp 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
	animation-delay: calc(var(--i, 0) * 35ms);
}

.rn-row.is-clickable {
	cursor: pointer;
}

.rn-row.is-clickable:hover {
	border-color: rgba(46, 196, 182, 0.24);
	background: rgba(20, 27, 33, 0.78);
	transform: translateY(-1px);
}

.rn-row-bar {
	position: absolute;
	left: 0;
	top: 10px;
	bottom: 10px;
	width: 3px;
	border-radius: 0 3px 3px 0;
	background: var(--tone);
	opacity: 0.65;
}

.rn-row:hover .rn-row-bar {
	opacity: 1;
}

.rn-ring-wrap {
	position: relative;
	width: 44px;
	height: 44px;
	flex: none;
}

.rn-ring {
	width: 100%;
	height: 100%;
	transform: rotate(-90deg);
}

.rn-ring-track {
	fill: none;
	stroke: rgba(255, 255, 255, 0.08);
	stroke-width: 4;
}

.rn-ring-fill {
	fill: none;
	stroke: var(--tone);
	stroke-width: 4;
	stroke-linecap: round;
}

.rn-ring-fill--spin {
	transform-origin: 24px 24px;
	animation: rnSpin 1.2s linear infinite;
}

.rn-ring-center {
	position: absolute;
	inset: 0;
	display: flex;
	align-items: center;
	justify-content: center;
}

.rn-ring-val {
	font-size: 11px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	color: var(--ev-text, #eef3f6);
}

.rn-ring-val--err { color: var(--tone); font-size: 14px; }
.rn-ring-val--idle { color: var(--ev-text-2, #aab4bc); opacity: 0.6; }

.rn-ring-pulse {
	width: 8px;
	height: 8px;
	border-radius: 50%;
	background: var(--tone);
	animation: rnPulse 1.4s ease-in-out infinite;
}

.rn-row-main {
	min-width: 0;
}

.rn-row-name {
	font-size: 14px;
	font-weight: 600;
	color: var(--ev-text, #eef3f6);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.rn-row-meta {
	display: flex;
	align-items: center;
	gap: 6px;
	margin-top: 3px;
	font-size: 12px;
	color: var(--ev-text-2, #aab4bc);
	font-variant-numeric: tabular-nums;
}

.rn-row-sep { opacity: 0.4; }
.rn-row-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }

.rn-row-error {
	margin-top: 4px;
	font-size: 12px;
	color: #f0616d;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.rn-status-pill {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	height: 26px;
	padding: 0 10px;
	border-radius: 999px;
	font-size: 12px;
	font-weight: 500;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: rgba(255, 255, 255, 0.04);
	color: var(--ev-text-2, #aab4bc);
}

.rn-status-pill--completed {
	border-color: rgba(46, 196, 182, 0.25);
	background: rgba(46, 196, 182, 0.1);
	color: #5eead4;
}

.rn-status-pill--running {
	border-color: rgba(251, 191, 36, 0.28);
	background: rgba(251, 191, 36, 0.1);
	color: #fcd34d;
}

.rn-status-pill--failed {
	border-color: rgba(240, 97, 109, 0.28);
	background: rgba(240, 97, 109, 0.1);
	color: #fda4af;
}

.rn-status-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: currentColor;
}

.rn-status-pill--running .rn-status-dot {
	animation: rnPulse 1.4s ease-in-out infinite;
}

.rn-status-prog {
	font-variant-numeric: tabular-nums;
	opacity: 0.85;
}

.rn-row-passed {
	display: flex;
	flex-direction: column;
	gap: 5px;
}

.rn-pass-text {
	display: flex;
	align-items: baseline;
	gap: 4px;
	font-variant-numeric: tabular-nums;
}

.rn-pass-num { font-size: 13px; font-weight: 650; color: var(--ev-text, #eef3f6); }
.rn-pass-den { font-size: 11px; color: var(--ev-text-2, #aab4bc); }

.rn-pass-track {
	height: 5px;
	width: 100%;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.07);
	overflow: hidden;
}

.rn-pass-fill {
	display: block;
	height: 100%;
	border-radius: 999px;
	background: linear-gradient(90deg, #38bdf8 0%, #2ec4b6 100%);
	transition: width 0.5s ease;
}

.rn-pass-fill--run {
	background: linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%);
}

.rn-row-dur {
	display: inline-flex;
	align-items: center;
	justify-content: flex-end;
	gap: 5px;
	font-size: 12px;
	font-variant-numeric: tabular-nums;
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
}

.rn-row-act {
	display: flex;
	justify-content: flex-end;
}

.rn-btn-report {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	height: 32px;
	padding: 0 12px;
	border-radius: 8px;
	border: 1px solid rgba(46, 196, 182, 0.25);
	background: rgba(46, 196, 182, 0.08);
	color: #5eead4;
	font: inherit;
	font-size: 12px;
	font-weight: 600;
	cursor: pointer;
	white-space: nowrap;
	transition: background 0.16s ease, border-color 0.16s ease, opacity 0.16s ease;
}

.rn-btn-report:hover:not(:disabled) {
	background: rgba(46, 196, 182, 0.16);
	border-color: rgba(46, 196, 182, 0.45);
}

.rn-btn-report:disabled {
	opacity: 0.35;
	cursor: not-allowed;
	border-color: rgba(255, 255, 255, 0.08);
	background: transparent;
	color: var(--ev-text-2, #aab4bc);
}

.rn-arrow { transition: transform 0.16s ease; }
.rn-row.is-clickable:hover .rn-arrow { transform: translateX(2px); }

.rn-muted { font-size: 12px; color: var(--ev-text-2, #aab4bc); opacity: 0.6; }

/* Empty state */
.rn-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	padding: 64px 24px;
	border-radius: 18px;
	border: 1px dashed rgba(46, 196, 182, 0.24);
	background: linear-gradient(180deg, rgba(20, 26, 32, 0.6) 0%, rgba(12, 16, 20, 0.72) 100%);
}

.rn-empty-icon {
	width: 56px;
	height: 56px;
	border-radius: 16px;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-bottom: 18px;
	color: #2ec4b6;
	background: rgba(46, 196, 182, 0.1);
	border: 1px solid rgba(46, 196, 182, 0.25);
}

.rn-empty-icon svg { width: 28px; height: 28px; }

.rn-empty-text {
	max-width: 420px;
	margin: 0 0 22px;
	font-size: 14px;
	line-height: 1.65;
	color: var(--ev-text-2, #aab4bc);
}

.rn-ico { width: 16px; height: 16px; flex: none; }
.rn-ico-sm { width: 14px; height: 14px; flex: none; }
.rn-ico-xs { width: 13px; height: 13px; flex: none; }

@keyframes rnFadeUp {
	from { opacity: 0; transform: translateY(8px); }
	to { opacity: 1; transform: translateY(0); }
}

@keyframes rnSpin {
	to { transform: rotate(360deg); }
}

@keyframes rnPulse {
	0%, 100% { opacity: 1; transform: scale(1); }
	50% { opacity: 0.45; transform: scale(0.84); }
}

@media (max-width: 960px) {
	.rn-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.rn-row {
		grid-template-columns: 44px minmax(0, 1fr) auto;
		grid-template-rows: auto auto;
		row-gap: 10px;
	}
	.rn-row-status { grid-column: 3; grid-row: 1; justify-self: end; }
	.rn-row-passed { grid-column: 2; grid-row: 2; max-width: 200px; }
	.rn-row-dur { display: none; }
	.rn-row-act { grid-column: 3; grid-row: 2; }
}

@media (max-width: 640px) {
	.rn-page { padding: 24px 18px 48px; }
	.rn-title { font-size: 26px; }
	.rn-hero-actions { width: 100%; }
	.rn-btn-ghost, .rn-btn-primary { flex: 1; justify-content: center; }
	.rn-kpi-grid { gap: 10px; }
	.rn-kpi { padding: 14px 16px; }
	.rn-kpi-val { font-size: 22px; }
}

@media (prefers-reduced-motion: reduce) {
	.rn-row, .rn-ring-fill--spin, .rn-ring-pulse, .rn-spinner, .rn-status-dot { animation: none; }
	.rn-row, .rn-btn-primary, .rn-btn-ghost, .rn-btn-report, .rn-pt-dot { transition: none; }
}
</style>
