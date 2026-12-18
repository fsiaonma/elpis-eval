<template>
	<div class="ev-shell rp-shell">
		<div class="rp-backdrop" aria-hidden="true">
			<div class="rp-orb rp-orb--teal" />
			<div class="rp-orb rp-orb--cyan" />
			<div class="rp-grid-tex" />
		</div>

		<PageBar :breadcrumbs="breadcrumbs" />

		<main class="ev-page rp-page">
			<p v-if="loadError" class="ev-error rp-error">{{ loadError }}</p>

			<template v-if="run">
				<header class="rp-hero">
					<div class="rp-hero-copy">
						<div class="rp-pill">
							<span class="rp-pill-dot" aria-hidden="true" />
							<span>{{ t('report.tagline') }}</span>
						</div>
						<h1 class="rp-title">{{ run.name }}</h1>
						<div class="rp-meta-row">
							<span v-if="run.target.knowledgeBaseName" class="rp-chip rp-chip--strong">
								{{ run.target.knowledgeBaseName }}
							</span>
							<button
								type="button"
								class="rp-chip rp-chip--copy"
								:title="`${t('kb.copyId')}: ${run.target.knowledgeBaseId}`"
								@click="copyId(run.target.knowledgeBaseId)"
							>
								<span class="rp-chip-tag">ID</span>
								<span class="rp-chip-mono">{{ run.target.knowledgeBaseId }}</span>
								<svg v-if="copied" class="rp-ico-xs rp-ico-ok" viewBox="0 0 16 16" fill="none" aria-hidden="true">
									<path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
								</svg>
								<svg v-else class="rp-ico-xs rp-ico-copy" viewBox="0 0 16 16" fill="none" aria-hidden="true">
									<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" stroke-width="1.3" />
									<path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" stroke="currentColor" stroke-width="1.3" />
								</svg>
							</button>
							<span class="rp-chip rp-chip-mono">{{ formatHost(run.target.baseUrl) }}</span>
							<span class="rp-chip rp-chip-mono">{{ t('kb.topKBadge', { topK: run.target.topK }) }}</span>
							<span class="rp-chip">
								<svg class="rp-ico-xs" viewBox="0 0 16 16" fill="none" aria-hidden="true">
									<circle cx="8" cy="8" r="5.75" stroke="currentColor" stroke-width="1.3" />
									<path d="M8 4.8V8l2.2 1.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
								</svg>
								<span class="rp-chip-num">{{ formatTime(run.startedAt) }}</span>
								<template v-if="run.endedAt">
									<span class="rp-sep">·</span>
									<span class="rp-chip-num">{{ formatDuration(run.startedAt, run.endedAt) }}</span>
								</template>
							</span>
						</div>
					</div>

					<div class="rp-hero-side">
						<span class="rp-status-pill" :class="`rp-status-pill--${run.status}`">
							<span class="rp-status-dot" aria-hidden="true" />
							<span>{{ runStatus(run.status) }}</span>
						</span>
					</div>
				</header>

				<!-- Running / Missing state -->
				<section v-if="!report" class="rp-panel rp-state-panel">
					<template v-if="run.status === 'running'">
						<div class="rp-state-head">
							<span class="rp-spinner" aria-hidden="true" />
							<span>{{ t('report.running', { done: run.done, total: run.total }) }}</span>
						</div>
						<div v-if="run.total" class="rp-state-track">
							<span class="rp-state-fill" :style="{ width: `${Math.round((run.done / run.total) * 100)}%` }" />
						</div>
					</template>
					<p v-else class="ev-error rp-state-err">{{ run.error || t('report.missing') }}</p>
				</section>

				<template v-else>
					<!-- Overview Bento -->
					<section class="rp-bento">
						<div class="rp-gauge-card" :class="`rp-tone--${scoreTone(report.score)}`">
							<span class="rp-card-accent" aria-hidden="true" />
							<div class="rp-gauge-wrap">
								<svg class="rp-gauge" viewBox="0 0 132 132" aria-hidden="true">
									<defs>
										<linearGradient id="rpGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
											<stop offset="0%" stop-color="var(--tone-a)" />
											<stop offset="100%" stop-color="var(--tone)" />
										</linearGradient>
									</defs>
									<circle class="rp-gauge-track" cx="66" cy="66" :r="GAUGE_R" />
									<circle
										class="rp-gauge-fill"
										cx="66"
										cy="66"
										:r="GAUGE_R"
										stroke="url(#rpGaugeGrad)"
										:stroke-dasharray="GAUGE_C"
										:stroke-dashoffset="gaugeOffset(report.score)"
									/>
								</svg>
								<div class="rp-gauge-center">
									<span class="rp-gauge-val">{{ pct(report.score) }}</span>
									<span class="rp-gauge-lbl">{{ t('report.statQuality') }}</span>
								</div>
							</div>
							<div class="rp-gauge-meta">
								<span class="rp-thresh-chip">
									{{ t('report.passThreshold', { threshold: pct(report.passThreshold) }) }}
								</span>
							</div>
						</div>

						<div class="rp-stats-wrap">
							<div class="rp-stats-grid">
								<div class="rp-stat-card rp-tone--good">
									<span class="rp-card-accent" aria-hidden="true" />
									<span class="rp-stat-lbl">{{ t('report.statTotal') }}</span>
									<span class="rp-stat-val">{{ report.total }}</span>
									<span class="rp-stat-sub">{{ t('report.topKMeta', { topK: run.target.topK }) }}</span>
								</div>
								<div class="rp-stat-card rp-tone--great">
									<span class="rp-card-accent" aria-hidden="true" />
									<span class="rp-stat-lbl">{{ t('report.statPassed') }}</span>
									<span class="rp-stat-val rp-stat-val--tone">{{ report.passed }}</span>
									<span class="rp-stat-sub">{{ passRate }}% {{ t('report.passRate') }}</span>
								</div>
								<div class="rp-stat-card rp-tone--danger">
									<span class="rp-card-accent" aria-hidden="true" />
									<span class="rp-stat-lbl">{{ t('report.statFailed') }}</span>
									<span class="rp-stat-val rp-stat-val--tone">{{ report.failed }}</span>
									<span class="rp-stat-sub">{{ failRate }}%</span>
								</div>
							</div>

							<div class="rp-ratio-card">
								<div class="rp-ratio-head">
									<span class="rp-ratio-lbl">{{ t('report.passRate') }}</span>
									<span class="rp-ratio-val">
										<strong>{{ report.passed }}</strong> / {{ report.total }}
										<span class="rp-ratio-pct">({{ passRate }}%)</span>
									</span>
								</div>
								<div class="rp-ratio-track" role="img" :aria-label="`${report.passed}/${report.total}`">
									<span class="rp-ratio-pass" :style="{ width: `${passRate}%` }" />
									<span v-if="report.failed > 0" class="rp-ratio-fail" :style="{ width: `${failRate}%` }" />
								</div>
							</div>
						</div>
					</section>

					<!-- Metrics Breakdown + Radar -->
					<section class="rp-panel">
						<div class="rp-panel-head">
							<div>
								<h2 class="rp-panel-title">{{ t('report.metricsTitle') }}</h2>
								<p class="rp-panel-sub">{{ t('report.metricsRule', { threshold: pct(report.passThreshold) }) }}</p>
							</div>
						</div>

						<div class="rp-metrics-layout" :class="{ 'has-radar': radar.vertices.length >= 3 }">
							<!-- Radar Chart -->
							<div v-if="radar.vertices.length >= 3" class="rp-radar-box">
								<div class="rp-radar-title">{{ t('report.radarTitle') }}</div>
								<svg class="rp-radar" viewBox="0 0 320 270" aria-hidden="true">
									<defs>
										<radialGradient id="rpRadarFill" cx="50%" cy="50%" r="50%">
											<stop offset="0%" stop-color="#2ec4b6" stop-opacity="0.34" />
											<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.12" />
										</radialGradient>
									</defs>

									<!-- Concentric grid polygons -->
									<polygon
										v-for="(ring, i) in radar.rings"
										:key="i"
										:points="ring"
										class="rp-radar-ring"
									/>

									<!-- Spokes -->
									<line
										v-for="v in radar.vertices"
										:key="`spoke-${v.dim}`"
										:x1="RADAR_CX"
										:y1="RADAR_CY"
										:x2="v.ox"
										:y2="v.oy"
										class="rp-radar-spoke"
									/>

									<!-- Data polygon -->
									<polygon :points="radar.dataPoints" fill="url(#rpRadarFill)" stroke="#2ec4b6" stroke-width="2" stroke-linejoin="round" />

									<!-- Data vertex dots -->
									<circle
										v-for="v in radar.vertices"
										:key="`dot-${v.dim}`"
										:cx="v.x"
										:cy="v.y"
										r="3.8"
										fill="#5eead4"
										stroke="#0d1115"
										stroke-width="1.6"
									/>

									<!-- Labels -->
									<g v-for="v in radar.vertices" :key="`lbl-${v.dim}`">
										<text
											:x="v.lx"
											:y="v.ly"
											:text-anchor="v.anchor"
											class="rp-radar-lbl"
										>{{ v.name }}</text>
										<text
											:x="v.lx"
											:y="v.ly + 14"
											:text-anchor="v.anchor"
											class="rp-radar-pct"
										>{{ v.pctText }}</text>
									</g>
								</svg>
							</div>

							<!-- Dimension Bars -->
							<div class="rp-dim-list">
								<div
									v-for="d in report.dimensions"
									:key="d.dimension"
									class="rp-dim-item"
									:class="`rp-tone--${scoreTone(d.score)}`"
								>
									<div class="rp-dim-head">
										<div class="rp-dim-name-wrap">
											<span class="rp-dim-name">{{ dimensionName(d.dimension) }}</span>
											<span class="rp-dim-samples">{{ t('report.samplesUnit', { count: d.sampleCount }) }}</span>
										</div>
										<span class="rp-dim-score">{{ pct(d.score) }}</span>
									</div>
									<p class="rp-dim-help">{{ dimensionHelp(d.dimension) }}</p>
									<div class="rp-bar-track">
										<span class="rp-bar-fill" :style="{ width: `${clampPct(d.score)}%` }" />
										<span
											class="rp-bar-thresh"
											:style="{ left: `${clampPct(report.passThreshold)}%` }"
											:title="t('report.passThreshold', { threshold: pct(report.passThreshold) })"
										/>
									</div>
								</div>
							</div>
						</div>
					</section>

					<!-- Per-Question Results -->
					<section class="rp-panel">
						<div class="rp-cases-head">
							<div class="rp-panel-title-wrap">
								<h2 class="rp-panel-title">{{ t('report.casesTitle') }}</h2>
								<span class="rp-panel-badge">{{ visibleCases.length }} / {{ report.cases.length }}</span>
							</div>

							<div class="rp-cases-controls">
								<div class="rp-search">
									<svg class="rp-ico-xs rp-search-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<circle cx="7.2" cy="7.2" r="4.6" stroke="currentColor" stroke-width="1.4" />
										<path d="M10.7 10.7L13.6 13.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
									</svg>
									<input
										v-model="searchQuery"
										type="text"
										class="rp-search-input"
										:placeholder="t('report.searchPlaceholder')"
									/>
								</div>

								<div class="rp-filter-group" role="tablist">
									<button
										type="button"
										class="rp-filter-btn"
										:class="{ 'is-active': filter === 'all' }"
										@click="filter = 'all'"
									>
										<span>{{ t('report.filterAll') }}</span>
										<span class="rp-filter-cnt">{{ report.total }}</span>
									</button>
									<button
										type="button"
										class="rp-filter-btn rp-filter-btn--pass"
										:class="{ 'is-active': filter === 'pass' }"
										@click="filter = 'pass'"
									>
										<span>{{ t('report.filterPass') }}</span>
										<span class="rp-filter-cnt">{{ report.passed }}</span>
									</button>
									<button
										type="button"
										class="rp-filter-btn rp-filter-btn--fail"
										:class="{ 'is-active': filter === 'fail' }"
										:disabled="report.failed === 0"
										@click="filter = 'fail'"
									>
										<span>{{ t('report.filterFail') }}</span>
										<span class="rp-filter-cnt">{{ report.failed }}</span>
									</button>
								</div>

								<button
									v-if="visibleCases.length"
									type="button"
									class="rp-toggle-all"
									@click="toggleAll"
								>
									{{ allExpanded ? t('report.collapseAll') : t('report.expandAll') }}
								</button>
							</div>
						</div>

						<div v-if="visibleCases.length" class="rp-case-list">
							<article
								v-for="item in visibleCases"
								:key="item.questionId"
								class="rp-case"
								:class="[item.passed ? 'rp-case--pass' : 'rp-case--fail', { 'is-open': expandedIds.has(item.questionId) }]"
							>
								<button
									type="button"
									class="rp-case-trigger"
									:aria-expanded="expandedIds.has(item.questionId)"
									@click="toggleCase(item.questionId)"
								>
									<span class="rp-case-stripe" aria-hidden="true" />
									<span class="rp-case-idx">{{ String(item._idx).padStart(2, '0') }}</span>
									<span class="rp-case-q">{{ item.question }}</span>
									<span class="rp-case-tag" :class="item.passed ? 'rp-case-tag--pass' : 'rp-case-tag--fail'">
										{{ item.passed ? t('report.resultPass') : item.score === null ? t('report.resultError') : t('report.resultFail') }}
									</span>
									<div class="rp-case-score-wrap" :class="`rp-tone--${scoreTone(item.score)}`">
										<div class="rp-mini-bar">
											<span class="rp-mini-fill" :style="{ width: `${clampPct(item.score)}%` }" />
										</div>
										<span class="rp-case-score">{{ pct(item.score) }}</span>
									</div>
									<svg class="rp-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<path d="M4.5 6.25L8 9.75l3.5-3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
									</svg>
								</button>

								<div v-if="expandedIds.has(item.questionId)" class="rp-case-body">
									<div v-if="item.error" class="rp-case-err">
										<strong>{{ t('report.detailError') }}:</strong> {{ item.error }}
									</div>

									<div class="rp-compare">
										<div class="rp-ans-box">
											<div class="rp-ans-head">
												<span class="rp-ans-dot rp-ans-dot--ref" aria-hidden="true" />
												<span>{{ t('report.detailExpected') }}</span>
											</div>
											<div class="rp-ans-text">{{ item.expectedAnswer || '—' }}</div>
										</div>
										<div class="rp-ans-box">
											<div class="rp-ans-head">
												<span class="rp-ans-dot rp-ans-dot--rag" aria-hidden="true" />
												<span>{{ t('report.detailAnswer') }}</span>
												<span v-if="item.sourceCount !== undefined" class="rp-src-chip">
													{{ t('report.detailSources') }} · {{ t('report.sourceCount', { count: item.sourceCount }) }}
												</span>
											</div>
											<div class="rp-ans-text">{{ item.answer || '—' }}</div>
										</div>
									</div>

									<div v-if="!item.error && item.scores" class="rp-case-metrics">
										<span class="rp-cm-lbl">{{ t('report.detailScores') }}</span>
										<div class="rp-cm-pills">
											<div
												v-for="d in report.dimensions"
												:key="d.dimension"
												class="rp-cm-pill"
												:class="`rp-tone--${scoreTone(item.scores[d.dimension])}`"
											>
												<div class="rp-cm-top">
													<span class="rp-cm-name">{{ dimensionName(d.dimension) }}</span>
													<span class="rp-cm-val">{{ pct(item.scores[d.dimension]) }}</span>
												</div>
												<div class="rp-cm-bar">
													<span class="rp-cm-fill" :style="{ width: `${clampPct(item.scores[d.dimension])}%` }" />
												</div>
											</div>
										</div>
									</div>

									<div v-if="item.keywords?.length" class="rp-case-kws">
										<span class="rp-cm-lbl">{{ t('bank.colKeywords') }}</span>
										<div class="rp-kw-list">
											<span v-for="kw in item.keywords" :key="kw" class="rp-kw-tag">{{ kw }}</span>
										</div>
									</div>
								</div>
							</article>
						</div>

						<p v-else class="rp-no-match">{{ t('report.noMatchingCases') }}</p>
					</section>

					<section v-if="report.notes?.length" class="rp-notes-box">
						<ul class="rp-notes-list">
							<li v-for="(note, i) in report.notes" :key="i">{{ note }}</li>
						</ul>
					</section>
				</template>
			</template>
		</main>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { getKbRunReport } from '../common/api.js';
import { formatDuration, formatTime, pct, runStatus } from '../common/format.js';
import { t } from '../common/i18n.js';
import { dimensionHelp, dimensionName } from '../common/labels.js';
import PageBar from '../components/page-bar.vue';

const GAUGE_R = 54;
const GAUGE_C = 2 * Math.PI * GAUGE_R;
const RADAR_CX = 160;
const RADAR_CY = 138;
const RADAR_R = 82;

const route = useRoute();
const kbId = String(route.query.kbId ?? '');
const runId = String(route.query.runId ?? '');

const run = ref(null);
const report = ref(null);
const loadError = ref('');
const filter = ref('all');
const searchQuery = ref('');
const expandedIds = ref(new Set());
const copied = ref(false);
let copyTimer = null;

const breadcrumbs = computed(() => {
	const items = [{ label: t('kb.title'), path: 'knowledge-bases' }];
	const kbName = run.value?.target?.knowledgeBaseName;
	if (kbName) items.push({ label: kbName });
	items.push({ label: t('runs.tagline'), path: 'kb-runs', query: { kbId } });
	if (run.value?.name) items.push({ label: run.value.name });
	return items;
});

const passRate = computed(() => {
	if (!report.value?.total) return 0;
	return Math.round((report.value.passed / report.value.total) * 100);
});

const failRate = computed(() => {
	if (!report.value?.total) return 0;
	return Math.max(0, 100 - passRate.value);
});

const indexedCases = computed(() =>
	(report.value?.cases || []).map((c, i) => ({ ...c, _idx: i + 1 })),
);

const visibleCases = computed(() => {
	const q = searchQuery.value.trim().toLowerCase();
	return indexedCases.value.filter((c) => {
		if (filter.value === 'pass' && !c.passed) return false;
		if (filter.value === 'fail' && c.passed) return false;
		if (q && !String(c.question || '').toLowerCase().includes(q)) return false;
		return true;
	});
});

const allExpanded = computed(() =>
	visibleCases.value.length > 0 && visibleCases.value.every((c) => expandedIds.value.has(c.questionId)),
);

const radar = computed(() => {
	const dims = report.value?.dimensions || [];
	const n = dims.length;
	if (n < 3) return { rings: [], vertices: [], dataPoints: '' };

	const angleAt = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;
	const rings = [0.25, 0.5, 0.75, 1].map((scale) =>
		dims
			.map((_, i) => {
				const a = angleAt(i);
				return `${(RADAR_CX + Math.cos(a) * RADAR_R * scale).toFixed(1)},${(RADAR_CY + Math.sin(a) * RADAR_R * scale).toFixed(1)}`;
			})
			.join(' '),
	);

	const vertices = dims.map((d, i) => {
		const a = angleAt(i);
		const cos = Math.cos(a);
		const sin = Math.sin(a);
		const val = Math.max(0, Math.min(1, Number(d.score) || 0));
		const x = RADAR_CX + cos * RADAR_R * val;
		const y = RADAR_CY + sin * RADAR_R * val;
		const ox = RADAR_CX + cos * RADAR_R;
		const oy = RADAR_CY + sin * RADAR_R;
		const lx = RADAR_CX + cos * (RADAR_R + 24);
		const ly = RADAR_CY + sin * (RADAR_R + 22) + (sin > 0.35 ? 4 : sin < -0.35 ? -8 : -2);
		const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
		return {
			dim: d.dimension,
			name: dimensionName(d.dimension),
			pctText: pct(d.score),
			x,
			y,
			ox,
			oy,
			lx,
			ly,
			anchor,
		};
	});

	const dataPoints = vertices.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`).join(' ');
	return { rings, vertices, dataPoints };
});

function scoreTone(score) {
	if (score === null || score === undefined) return 'danger';
	if (score >= 0.8) return 'great';
	if (score >= 0.65) return 'good';
	return 'warn';
}

function clampPct(score) {
	if (score === null || score === undefined) return 0;
	return Math.max(0, Math.min(100, Math.round(Number(score) * 100)));
}

function gaugeOffset(score) {
	const clamped = Math.max(0, Math.min(1, Number(score) || 0));
	return GAUGE_C * (1 - clamped);
}

function formatHost(url) {
	if (!url) return '';
	return String(url).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

function toggleCase(id) {
	const next = new Set(expandedIds.value);
	if (next.has(id)) next.delete(id);
	else next.add(id);
	expandedIds.value = next;
}

function toggleAll() {
	if (allExpanded.value) {
		expandedIds.value = new Set();
	} else {
		expandedIds.value = new Set(visibleCases.value.map((c) => c.questionId));
	}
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

onMounted(async () => {
	try {
		const data = (await getKbRunReport(runId)).data;
		run.value = data.run;
		report.value = data.report;
	} catch (e) {
		loadError.value = e?.message || t('report.loadFailed');
	}
});

onBeforeUnmount(() => clearTimeout(copyTimer));
</script>

<style scoped>
.rp-shell {
	position: relative;
	min-height: 100vh;
	overflow-x: clip;
	isolation: isolate;
}

.rp-backdrop {
	position: fixed;
	inset: 0;
	z-index: -1;
	pointer-events: none;
	overflow: hidden;
}

.rp-orb {
	position: absolute;
	border-radius: 50%;
	filter: blur(120px);
	opacity: 0.24;
}

.rp-orb--teal {
	width: 540px;
	height: 340px;
	top: -130px;
	left: -60px;
	background: radial-gradient(circle, rgba(46, 196, 182, 0.34) 0%, transparent 72%);
}

.rp-orb--cyan {
	width: 460px;
	height: 300px;
	top: -70px;
	right: 8%;
	background: radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, transparent 72%);
}

.rp-grid-tex {
	position: absolute;
	inset: 0;
	background-image: radial-gradient(rgba(238, 243, 246, 0.07) 1px, transparent 1px);
	background-size: 28px 28px;
	mask-image: radial-gradient(ellipse 80% 55% at 50% 0%, #000 10%, transparent 78%);
	-webkit-mask-image: radial-gradient(ellipse 80% 55% at 50% 0%, #000 10%, transparent 78%);
}

.rp-page {
	max-width: 1320px;
	margin: 0 auto;
	padding: 34px 28px 64px;
}

/* Tone tokens */
.rp-tone--great { --tone: #2ec4b6; --tone-a: #5eead4; --tone-soft: rgba(46, 196, 182, 0.14); --tone-glow: rgba(46, 196, 182, 0.32); }
.rp-tone--good { --tone: #38bdf8; --tone-a: #7dd3fc; --tone-soft: rgba(56, 189, 248, 0.14); --tone-glow: rgba(56, 189, 248, 0.3); }
.rp-tone--warn { --tone: #f59e0b; --tone-a: #fcd34d; --tone-soft: rgba(245, 158, 11, 0.14); --tone-glow: rgba(245, 158, 11, 0.3); }
.rp-tone--danger { --tone: #f0616d; --tone-a: #fda4af; --tone-soft: rgba(240, 97, 109, 0.14); --tone-glow: rgba(240, 97, 109, 0.3); }

/* Hero */
.rp-hero {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	gap: 20px;
	flex-wrap: wrap;
	margin-bottom: 26px;
}

.rp-hero-copy { min-width: 0; flex: 1; }

.rp-pill {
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

.rp-pill-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: #2ec4b6;
	box-shadow: 0 0 8px rgba(46, 196, 182, 0.85);
}

.rp-title {
	margin: 0 0 12px;
	font-size: 30px;
	font-weight: 700;
	letter-spacing: -0.025em;
	line-height: 1.18;
	background: linear-gradient(180deg, #ffffff 15%, #b8c7d1 100%);
	-webkit-background-clip: text;
	background-clip: text;
	color: transparent;
}

.rp-meta-row {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.rp-chip {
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
}

.rp-chip--strong {
	color: var(--ev-text, #eef3f6);
	font-weight: 500;
	border-color: rgba(255, 255, 255, 0.11);
}

.rp-chip--copy {
	cursor: pointer;
	transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.rp-chip--copy:hover {
	border-color: rgba(46, 196, 182, 0.3);
	background: rgba(46, 196, 182, 0.06);
	color: var(--ev-text, #eef3f6);
}

.rp-chip-tag {
	font-size: 10px;
	font-weight: 700;
	letter-spacing: 0.06em;
	padding: 1px 5px;
	border-radius: 4px;
	background: rgba(255, 255, 255, 0.07);
}

.rp-chip-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.rp-chip-num { font-variant-numeric: tabular-nums; }
.rp-sep { opacity: 0.4; }
.rp-ico-copy { opacity: 0.55; }
.rp-chip--copy:hover .rp-ico-copy { opacity: 1; color: #5eead4; }
.rp-ico-ok { color: #3fc48f; }

.rp-status-pill {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	height: 32px;
	padding: 0 14px;
	border-radius: 999px;
	font-size: 13px;
	font-weight: 600;
	border: 1px solid rgba(255, 255, 255, 0.09);
	background: rgba(255, 255, 255, 0.04);
	color: var(--ev-text-2, #aab4bc);
}

.rp-status-pill--completed {
	border-color: rgba(46, 196, 182, 0.28);
	background: rgba(46, 196, 182, 0.1);
	color: #5eead4;
}

.rp-status-pill--running {
	border-color: rgba(251, 191, 36, 0.28);
	background: rgba(251, 191, 36, 0.1);
	color: #fcd34d;
}

.rp-status-pill--failed {
	border-color: rgba(240, 97, 109, 0.28);
	background: rgba(240, 97, 109, 0.1);
	color: #fda4af;
}

.rp-status-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: currentColor;
}

.rp-status-pill--running .rp-status-dot {
	animation: rpPulse 1.4s ease-in-out infinite;
}

.rp-error { margin-bottom: 18px; }

/* Running / missing state */
.rp-state-panel {
	display: flex;
	flex-direction: column;
	gap: 14px;
}

.rp-state-head {
	display: flex;
	align-items: center;
	gap: 10px;
	font-size: 14px;
	color: var(--ev-text, #eef3f6);
}

.rp-spinner {
	width: 16px;
	height: 16px;
	border-radius: 50%;
	border: 2px solid rgba(251, 191, 36, 0.25);
	border-top-color: #fbbf24;
	animation: rpSpin 0.8s linear infinite;
}

.rp-state-track {
	height: 6px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.07);
	overflow: hidden;
}

.rp-state-fill {
	display: block;
	height: 100%;
	border-radius: 999px;
	background: linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%);
	transition: width 0.4s ease;
}

.rp-state-err { margin: 0; }

/* Overview Bento */
.rp-bento {
	display: grid;
	grid-template-columns: 260px minmax(0, 1fr);
	gap: 18px;
	margin-bottom: 20px;
}

.rp-gauge-card {
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 14px;
	padding: 24px 20px;
	border-radius: 16px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: linear-gradient(160deg, rgba(24, 30, 36, 0.9) 0%, rgba(13, 17, 21, 0.96) 100%);
	box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset, 0 16px 36px -22px rgba(0, 0, 0, 0.78);
	overflow: hidden;
}

.rp-card-accent {
	position: absolute;
	top: 0;
	left: 20px;
	right: 20px;
	height: 2px;
	border-radius: 0 0 4px 4px;
	background: linear-gradient(90deg, transparent 0%, var(--tone) 50%, transparent 100%);
	opacity: 0.58;
}

.rp-gauge-wrap {
	position: relative;
	width: 132px;
	height: 132px;
}

.rp-gauge {
	width: 100%;
	height: 100%;
	transform: rotate(-90deg);
	overflow: visible;
}

.rp-gauge-track {
	fill: none;
	stroke: rgba(255, 255, 255, 0.075);
	stroke-width: 9;
}

.rp-gauge-fill {
	fill: none;
	stroke-width: 9;
	stroke-linecap: round;
	filter: drop-shadow(0 0 6px var(--tone-glow));
	transition: stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1);
}

.rp-gauge-center {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 2px;
}

.rp-gauge-val {
	font-size: 32px;
	font-weight: 750;
	letter-spacing: -0.03em;
	font-variant-numeric: tabular-nums;
	line-height: 1;
	color: var(--ev-text, #eef3f6);
}

.rp-gauge-lbl {
	font-size: 11px;
	font-weight: 500;
	color: var(--ev-text-2, #aab4bc);
}

.rp-thresh-chip {
	font-size: 11px;
	font-variant-numeric: tabular-nums;
	padding: 3px 10px;
	border-radius: 999px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: rgba(255, 255, 255, 0.03);
	color: var(--ev-text-2, #aab4bc);
}

.rp-stats-wrap {
	display: flex;
	flex-direction: column;
	gap: 14px;
	min-width: 0;
}

.rp-stats-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 14px;
	flex: 1;
}

.rp-stat-card {
	position: relative;
	display: flex;
	flex-direction: column;
	justify-content: center;
	padding: 20px 22px;
	border-radius: 16px;
	border: 1px solid rgba(255, 255, 255, 0.075);
	background: linear-gradient(160deg, rgba(24, 30, 36, 0.86) 0%, rgba(14, 18, 22, 0.94) 100%);
	box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset;
	overflow: hidden;
}

.rp-stat-lbl {
	font-size: 12px;
	font-weight: 500;
	color: var(--ev-text-2, #aab4bc);
	margin-bottom: 8px;
}

.rp-stat-val {
	font-size: 32px;
	font-weight: 700;
	letter-spacing: -0.025em;
	font-variant-numeric: tabular-nums;
	line-height: 1.1;
	color: var(--ev-text, #eef3f6);
}

.rp-stat-val--tone { color: var(--tone); }

.rp-stat-sub {
	margin-top: 8px;
	font-size: 12px;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.78;
}

.rp-ratio-card {
	padding: 16px 20px;
	border-radius: 14px;
	border: 1px solid rgba(255, 255, 255, 0.075);
	background: linear-gradient(160deg, rgba(22, 27, 33, 0.84) 0%, rgba(13, 17, 21, 0.94) 100%);
}

.rp-ratio-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-bottom: 10px;
	font-size: 12px;
}

.rp-ratio-lbl { color: var(--ev-text-2, #aab4bc); font-weight: 500; }
.rp-ratio-val { color: var(--ev-text-2, #aab4bc); font-variant-numeric: tabular-nums; }
.rp-ratio-val strong { color: var(--ev-text, #eef3f6); font-size: 13px; }
.rp-ratio-pct { color: #5eead4; font-weight: 600; margin-left: 4px; }

.rp-ratio-track {
	display: flex;
	gap: 3px;
	height: 8px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.05);
	overflow: hidden;
}

.rp-ratio-pass {
	height: 100%;
	border-radius: 999px;
	background: linear-gradient(90deg, #38bdf8 0%, #2ec4b6 100%);
	transition: width 0.6s ease;
}

.rp-ratio-fail {
	height: 100%;
	border-radius: 999px;
	background: rgba(240, 97, 109, 0.8);
	transition: width 0.6s ease;
}

/* Panels */
.rp-panel {
	border-radius: 16px;
	border: 1px solid rgba(255, 255, 255, 0.075);
	background: linear-gradient(160deg, rgba(22, 27, 33, 0.88) 0%, rgba(13, 17, 21, 0.95) 100%);
	box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset, 0 16px 36px -22px rgba(0, 0, 0, 0.78);
	padding: 22px 24px;
	margin-bottom: 20px;
}

.rp-panel-head {
	margin-bottom: 18px;
}

.rp-panel-title-wrap {
	display: flex;
	align-items: center;
	gap: 10px;
}

.rp-panel-title {
	margin: 0;
	font-size: 16px;
	font-weight: 650;
	color: var(--ev-text, #eef3f6);
}

.rp-panel-sub {
	margin: 5px 0 0;
	font-size: 13px;
	color: var(--ev-text-2, #aab4bc);
}

.rp-panel-badge {
	font-size: 11px;
	font-variant-numeric: tabular-nums;
	padding: 2px 8px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.06);
	color: var(--ev-text-2, #aab4bc);
}

/* Metrics Layout */
.rp-metrics-layout {
	display: grid;
	grid-template-columns: 1fr;
	gap: 24px;
	align-items: center;
}

.rp-metrics-layout.has-radar {
	grid-template-columns: 320px minmax(0, 1fr);
}

.rp-radar-box {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 14px 10px 8px;
	border-radius: 14px;
	border: 1px solid rgba(255, 255, 255, 0.055);
	background: rgba(7, 10, 13, 0.48);
}

.rp-radar-title {
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.8;
	margin-bottom: 2px;
}

.rp-radar {
	width: 100%;
	max-width: 310px;
	height: auto;
	overflow: visible;
}

.rp-radar-ring {
	fill: none;
	stroke: rgba(255, 255, 255, 0.07);
	stroke-width: 1;
}

.rp-radar-spoke {
	stroke: rgba(255, 255, 255, 0.07);
	stroke-width: 1;
}

.rp-radar-lbl {
	fill: #aab4bc;
	font-size: 10.5px;
	font-weight: 500;
}

.rp-radar-pct {
	fill: #eef3f6;
	font-size: 11px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
}

.rp-dim-list {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.rp-dim-item {
	display: flex;
	flex-direction: column;
	gap: 5px;
}

.rp-dim-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 12px;
}

.rp-dim-name-wrap {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.rp-dim-name {
	font-size: 14px;
	font-weight: 600;
	color: var(--ev-text, #eef3f6);
}

.rp-dim-samples {
	font-size: 11px;
	font-variant-numeric: tabular-nums;
	padding: 1px 7px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.055);
	color: var(--ev-text-2, #aab4bc);
}

.rp-dim-score {
	font-size: 15px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	color: var(--tone);
}

.rp-dim-help {
	margin: 0;
	font-size: 12px;
	line-height: 1.45;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.85;
}

.rp-bar-track {
	position: relative;
	height: 7px;
	margin-top: 3px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.065);
}

.rp-bar-fill {
	display: block;
	height: 100%;
	border-radius: 999px;
	background: linear-gradient(90deg, var(--tone-a) 0%, var(--tone) 100%);
	transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.rp-bar-thresh {
	position: absolute;
	top: -3px;
	bottom: -3px;
	width: 1.5px;
	background: rgba(245, 158, 11, 0.65);
	border-radius: 2px;
	pointer-events: none;
}

/* Cases Header & Controls */
.rp-cases-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 14px;
	flex-wrap: wrap;
	margin-bottom: 16px;
}

.rp-cases-controls {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.rp-search {
	position: relative;
	display: flex;
	align-items: center;
}

.rp-search-ico {
	position: absolute;
	left: 10px;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.7;
	pointer-events: none;
}

.rp-search-input {
	width: 210px;
	height: 32px;
	padding: 0 12px 0 30px;
	border-radius: 9px;
	border: 1px solid rgba(255, 255, 255, 0.09);
	background: rgba(8, 11, 14, 0.65);
	color: var(--ev-text, #eef3f6);
	font: inherit;
	font-size: 12px;
	outline: none;
	transition: border-color 0.16s ease, width 0.2s ease;
}

.rp-search-input::placeholder { color: var(--ev-text-2, #aab4bc); opacity: 0.6; }
.rp-search-input:focus { border-color: rgba(46, 196, 182, 0.45); width: 250px; }

.rp-filter-group {
	display: inline-flex;
	padding: 2px;
	border-radius: 9px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: rgba(8, 11, 14, 0.65);
}

.rp-filter-btn {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	height: 26px;
	padding: 0 10px;
	border: 0;
	border-radius: 7px;
	background: transparent;
	color: var(--ev-text-2, #aab4bc);
	font: inherit;
	font-size: 12px;
	font-weight: 500;
	cursor: pointer;
	transition: background 0.15s ease, color 0.15s ease;
}

.rp-filter-btn:hover:not(:disabled) { color: var(--ev-text, #eef3f6); }
.rp-filter-btn:disabled { opacity: 0.35; cursor: not-allowed; }

.rp-filter-btn.is-active {
	background: rgba(255, 255, 255, 0.1);
	color: var(--ev-text, #eef3f6);
}

.rp-filter-btn--pass.is-active {
	background: rgba(46, 196, 182, 0.16);
	color: #5eead4;
}

.rp-filter-btn--fail.is-active {
	background: rgba(240, 97, 109, 0.16);
	color: #fda4af;
}

.rp-filter-cnt {
	font-size: 10px;
	font-variant-numeric: tabular-nums;
	opacity: 0.8;
}

.rp-toggle-all {
	height: 32px;
	padding: 0 11px;
	border-radius: 9px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: rgba(255, 255, 255, 0.03);
	color: var(--ev-text-2, #aab4bc);
	font: inherit;
	font-size: 12px;
	cursor: pointer;
	transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.rp-toggle-all:hover {
	color: var(--ev-text, #eef3f6);
	border-color: rgba(255, 255, 255, 0.18);
	background: rgba(255, 255, 255, 0.06);
}

/* Case Accordion */
.rp-case-list {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.rp-case {
	position: relative;
	border-radius: 12px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(10, 14, 18, 0.56);
	overflow: hidden;
	transition: border-color 0.16s ease, background 0.16s ease;
}

.rp-case:hover {
	border-color: rgba(255, 255, 255, 0.12);
}

.rp-case.is-open {
	border-color: rgba(255, 255, 255, 0.14);
	background: rgba(15, 20, 26, 0.82);
}

.rp-case-trigger {
	position: relative;
	width: 100%;
	display: grid;
	grid-template-columns: 30px minmax(0, 1fr) auto 108px 18px;
	align-items: center;
	gap: 14px;
	padding: 13px 16px 13px 18px;
	border: 0;
	background: transparent;
	color: inherit;
	font: inherit;
	text-align: left;
	cursor: pointer;
}

.rp-case-stripe {
	position: absolute;
	left: 0;
	top: 8px;
	bottom: 8px;
	width: 3px;
	border-radius: 0 3px 3px 0;
}

.rp-case--pass .rp-case-stripe { background: #2ec4b6; opacity: 0.65; }
.rp-case--fail .rp-case-stripe { background: #f0616d; opacity: 0.85; }

.rp-case-idx {
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11px;
	font-weight: 600;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.65;
}

.rp-case-q {
	font-size: 13.5px;
	font-weight: 500;
	line-height: 1.45;
	color: var(--ev-text, #eef3f6);
	min-width: 0;
}

.rp-case-tag {
	font-size: 11px;
	font-weight: 600;
	padding: 3px 9px;
	border-radius: 999px;
	white-space: nowrap;
}

.rp-case-tag--pass {
	background: rgba(46, 196, 182, 0.12);
	color: #5eead4;
	border: 1px solid rgba(46, 196, 182, 0.24);
}

.rp-case-tag--fail {
	background: rgba(240, 97, 109, 0.12);
	color: #fda4af;
	border: 1px solid rgba(240, 97, 109, 0.26);
}

.rp-case-score-wrap {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 8px;
}

.rp-mini-bar {
	width: 48px;
	height: 5px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.08);
	overflow: hidden;
}

.rp-mini-fill {
	display: block;
	height: 100%;
	border-radius: 999px;
	background: var(--tone);
}

.rp-case-score {
	width: 38px;
	text-align: right;
	font-size: 13px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	color: var(--tone);
}

.rp-chevron {
	width: 16px;
	height: 16px;
	color: var(--ev-text-2, #aab4bc);
	transition: transform 0.18s ease, color 0.18s ease;
}

.rp-case.is-open .rp-chevron {
	transform: rotate(180deg);
	color: var(--ev-text, #eef3f6);
}

/* Case Expanded Body */
.rp-case-body {
	padding: 4px 18px 18px 18px;
	border-top: 1px solid rgba(255, 255, 255, 0.06);
	display: flex;
	flex-direction: column;
	gap: 14px;
}

.rp-case-err {
	margin-top: 12px;
	padding: 10px 14px;
	border-radius: 10px;
	border: 1px solid rgba(240, 97, 109, 0.28);
	background: rgba(240, 97, 109, 0.08);
	color: #fda4af;
	font-size: 13px;
}

.rp-compare {
	margin-top: 12px;
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 12px;
}

.rp-ans-box {
	padding: 14px 16px;
	border-radius: 10px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(7, 10, 13, 0.62);
	min-width: 0;
}

.rp-ans-head {
	display: flex;
	align-items: center;
	gap: 7px;
	margin-bottom: 8px;
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--ev-text-2, #aab4bc);
}

.rp-ans-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
}

.rp-ans-dot--ref { background: #38bdf8; }
.rp-ans-dot--rag { background: #2ec4b6; }

.rp-src-chip {
	margin-left: auto;
	text-transform: none;
	letter-spacing: 0;
	font-weight: 500;
	font-variant-numeric: tabular-nums;
	padding: 1px 7px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.06);
	color: var(--ev-text-2, #aab4bc);
}

.rp-ans-text {
	font-size: 13px;
	line-height: 1.65;
	color: var(--ev-text, #eef3f6);
	white-space: pre-wrap;
	overflow-wrap: anywhere;
	max-height: 300px;
	overflow-y: auto;
}

.rp-case-metrics,
.rp-case-kws {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.rp-cm-lbl {
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: var(--ev-text-2, #aab4bc);
}

.rp-cm-pills {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
	gap: 8px;
}

.rp-cm-pill {
	padding: 8px 11px;
	border-radius: 9px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(7, 10, 13, 0.55);
}

.rp-cm-top {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 6px;
	margin-bottom: 5px;
	font-size: 11.5px;
}

.rp-cm-name {
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.rp-cm-val {
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	color: var(--tone);
}

.rp-cm-bar {
	height: 4px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.07);
	overflow: hidden;
}

.rp-cm-fill {
	display: block;
	height: 100%;
	border-radius: 999px;
	background: var(--tone);
}

.rp-kw-list {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.rp-kw-tag {
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11px;
	padding: 2px 8px;
	border-radius: 6px;
	border: 1px solid rgba(56, 189, 248, 0.22);
	background: rgba(56, 189, 248, 0.08);
	color: #7dd3fc;
}

.rp-no-match {
	margin: 0;
	padding: 36px 16px;
	text-align: center;
	font-size: 13px;
	color: var(--ev-text-2, #aab4bc);
}

/* Notes */
.rp-notes-box {
	padding: 14px 20px;
	border-radius: 12px;
	border: 1px solid rgba(245, 158, 11, 0.2);
	background: rgba(245, 158, 11, 0.05);
}

.rp-notes-list {
	margin: 0;
	padding-left: 18px;
	font-size: 13px;
	line-height: 1.6;
	color: var(--ev-text-2, #aab4bc);
}

.rp-ico-xs { width: 13px; height: 13px; flex: none; }

@keyframes rpSpin {
	to { transform: rotate(360deg); }
}

@keyframes rpPulse {
	0%, 100% { opacity: 1; transform: scale(1); }
	50% { opacity: 0.45; transform: scale(0.84); }
}

@media (max-width: 960px) {
	.rp-bento { grid-template-columns: 1fr; }
	.rp-metrics-layout.has-radar { grid-template-columns: 1fr; }
	.rp-compare { grid-template-columns: 1fr; }
}

@media (max-width: 640px) {
	.rp-page { padding: 24px 18px 48px; }
	.rp-title { font-size: 24px; }
	.rp-stats-grid { grid-template-columns: 1fr; }
	.rp-case-trigger {
		grid-template-columns: 24px minmax(0, 1fr) auto 16px;
	}
	.rp-case-score-wrap { display: none; }
	.rp-search-input, .rp-search-input:focus { width: 100%; }
	.rp-search { width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
	.rp-spinner, .rp-status-dot { animation: none; }
	.rp-gauge-fill, .rp-bar-fill, .rp-ratio-pass, .rp-ratio-fail, .rp-chevron { transition: none; }
}
</style>
