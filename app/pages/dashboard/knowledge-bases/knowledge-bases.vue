<template>
	<div class="ev-shell kb-shell">
		<div class="kb-backdrop" aria-hidden="true">
			<div class="kb-orb kb-orb--teal" />
			<div class="kb-orb kb-orb--cyan" />
			<div class="kb-grid-tex" />
		</div>

		<PageBar />

		<main class="ev-page kb-page">
			<header class="kb-hero">
				<div class="kb-hero-copy">
					<div class="kb-pill">
						<span class="kb-pill-dot" aria-hidden="true" />
						<span>{{ t('kb.tagline') }}</span>
					</div>
					<h1 class="kb-title">{{ t('kb.title') }}</h1>
					<p class="kb-sub">{{ t(demo ? 'kb.subDemo' : 'kb.sub') }}</p>
					<p v-if="demo" class="ev-hero-meta">
						<el-tag type="warning" size="small" effect="dark" round>{{ t('common.readonlySample') }}</el-tag>
						<span>{{ t('common.readonlyNote') }}</span>
					</p>
					<p v-else-if="loaded && !judgeReady" class="ev-hero-meta">
						<el-tag type="warning" size="small" effect="dark" round>{{ t('kb.mockJudge') }}</el-tag>
					</p>
				</div>

				<div class="kb-hero-actions">
					<div v-if="list.length" class="kb-overview">
						<div class="kb-ov-item">
							<span class="kb-ov-val">{{ list.length }}</span>
							<span class="kb-ov-lbl">{{ t('kb.statTotalKbs') }}</span>
						</div>
						<span class="kb-ov-sep" aria-hidden="true" />
						<div class="kb-ov-item">
							<span class="kb-ov-val">{{ totals.questions }}</span>
							<span class="kb-ov-lbl">{{ t('kb.statTotalQuestions') }}</span>
						</div>
						<span class="kb-ov-sep" aria-hidden="true" />
						<div class="kb-ov-item">
							<span class="kb-ov-val">{{ totals.runs }}</span>
							<span class="kb-ov-lbl">{{ t('kb.statTotalRuns') }}</span>
						</div>
					</div>

					<button v-if="!demo" type="button" class="kb-btn-create" @click="openEditor(null)">
						<svg class="kb-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
						</svg>
						<span>{{ t('kb.create') }}</span>
					</button>
				</div>
			</header>

			<p v-if="loadError" class="ev-error kb-error">{{ loadError }}</p>

			<div v-if="list.length" class="kb-cards">
				<article
					v-for="(kb, idx) in list"
					:key="kb.id"
					class="kb-card"
					:class="`kb-card--${scoreTone(kb)}`"
					:style="{ '--i': idx }"
					@mousemove="onCardMove"
				>
					<span class="kb-card-accent" aria-hidden="true" />
					<span class="kb-card-glow" aria-hidden="true" />

					<div class="kb-card-head">
						<div class="kb-card-identity">
							<div class="kb-avatar" aria-hidden="true">
								<svg viewBox="0 0 24 24" fill="none">
									<ellipse cx="12" cy="6.5" rx="7.5" ry="3" stroke="currentColor" stroke-width="1.6" />
									<path d="M4.5 6.5v5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-5" stroke="currentColor" stroke-width="1.6" />
									<path d="M4.5 11.5v5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-5" stroke="currentColor" stroke-width="1.6" />
								</svg>
							</div>
							<div class="kb-title-wrap">
								<h3 class="kb-name" :title="kb.name">{{ kb.name }}</h3>
								<div class="kb-endpoint" :title="kb.baseUrl">
									<svg class="kb-ico-xs" viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<circle cx="8" cy="8" r="5.75" stroke="currentColor" stroke-width="1.35" />
										<path d="M2.6 8h10.8M8 2.25c1.7 1.65 1.7 9.85 0 11.5M8 2.25c-1.7 1.65-1.7 9.85 0 11.5" stroke="currentColor" stroke-width="1.2" />
									</svg>
									<span>{{ formatHost(kb.baseUrl) }}</span>
								</div>
							</div>
						</div>

						<button
							v-if="!demo"
							type="button"
							class="kb-config-btn"
							:title="t('kb.config')"
							@click="openEditor(kb)"
						>
							<svg class="kb-ico-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<circle cx="8" cy="8" r="2.2" stroke="currentColor" stroke-width="1.4" />
								<path
									d="M6.7 2.4h2.6l.35 1.55a4.6 4.6 0 0 1 1.13.65l1.52-.48 1.3 2.25-1.17 1.08c.08.36.08.74 0 1.1l1.17 1.08-1.3 2.25-1.52-.48a4.6 4.6 0 0 1-1.13.65l-.35 1.55H6.7l-.35-1.55a4.6 4.6 0 0 1-1.13-.65l-1.52.48-1.3-2.25 1.17-1.08a3.6 3.6 0 0 1 0-1.1L2.4 6.37l1.3-2.25 1.52.48a4.6 4.6 0 0 1 1.13-.65L6.7 2.4Z"
									stroke="currentColor"
									stroke-width="1.25"
									stroke-linejoin="round"
								/>
							</svg>
							<span>{{ t('kb.config') }}</span>
						</button>
					</div>

					<div class="kb-telemetry">
						<div class="kb-ring-wrap" :aria-label="t('kb.latestScore')">
							<svg class="kb-ring" viewBox="0 0 68 68" aria-hidden="true">
								<circle class="kb-ring-track" cx="34" cy="34" :r="RING_R" />
								<circle
									v-if="kb.lastRun && kb.lastRun.status === 'running'"
									class="kb-ring-fill kb-ring-fill--spin"
									cx="34"
									cy="34"
									:r="RING_R"
									:stroke-dasharray="RING_C"
									:stroke-dashoffset="RING_C * 0.68"
								/>
								<circle
									v-else-if="kb.lastRun && kb.lastRun.status === 'completed' && kb.lastRun.score !== null && kb.lastRun.score !== undefined"
									class="kb-ring-fill"
									cx="34"
									cy="34"
									:r="RING_R"
									:stroke-dasharray="RING_C"
									:stroke-dashoffset="ringOffset(kb.lastRun.score)"
								/>
								<circle
									v-else-if="kb.lastRun && kb.lastRun.status === 'failed'"
									class="kb-ring-fill"
									cx="34"
									cy="34"
									:r="RING_R"
									:stroke-dasharray="RING_C"
									:stroke-dashoffset="RING_C * 0.78"
								/>
							</svg>
							<div class="kb-ring-center">
								<span v-if="kb.lastRun?.status === 'completed'" class="kb-ring-val">{{ pct(kb.lastRun.score) }}</span>
								<span v-else-if="kb.lastRun?.status === 'running'" class="kb-ring-pulse" />
								<span v-else-if="kb.lastRun?.status === 'failed'" class="kb-ring-val kb-ring-val--err">!</span>
								<span v-else class="kb-ring-val kb-ring-val--idle">—</span>
							</div>
						</div>

						<div class="kb-metrics">
							<div class="kb-status-row">
								<span class="kb-status-dot" aria-hidden="true" />
								<span class="kb-status-text">
									<template v-if="kb.lastRun">
										{{ kb.lastRun.status === 'completed' ? t('kb.latestScore') : runStatus(kb.lastRun.status) }}
									</template>
									<template v-else>{{ t('kb.noEvals') }}</template>
								</span>
							</div>

							<div class="kb-stat-pair">
								<div class="kb-stat">
									<span class="kb-stat-num">{{ kb.questionCount || 0 }}</span>
									<span class="kb-stat-lbl">{{ t('kb.metricQuestions') }}</span>
								</div>
								<span class="kb-stat-div" aria-hidden="true" />
								<div class="kb-stat">
									<span class="kb-stat-num">{{ kb.runCount || 0 }}</span>
									<span class="kb-stat-lbl">{{ t('kb.metricRuns') }}</span>
								</div>
							</div>
						</div>
					</div>

					<div class="kb-meta-bar">
						<button
							type="button"
							class="kb-id-chip"
							:title="`${t('kb.copyId')}: ${kb.knowledgeBaseId}`"
							@click="copyId(kb.knowledgeBaseId)"
						>
							<span class="kb-id-tag">ID</span>
							<span class="kb-id-val">{{ kb.knowledgeBaseId }}</span>
							<svg v-if="copiedId === kb.knowledgeBaseId" class="kb-ico-xs kb-ico-ok" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
							<svg v-else class="kb-ico-xs kb-ico-copy" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" stroke-width="1.3" />
								<path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" stroke="currentColor" stroke-width="1.3" />
							</svg>
						</button>
						<span v-if="kb.topK" class="kb-topk-chip">{{ t('kb.topKBadge', { topK: kb.topK }) }}</span>
					</div>

					<div class="kb-card-foot">
						<button type="button" class="kb-btn kb-btn--ghost" @click="go('kb-bank', { kbId: kb.id })">
							<svg class="kb-ico-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M3 4.2L8 2l5 2.2L8 6.4 3 4.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" />
								<path d="M3 8l5 2.2L13 8M3 11.8L8 14l5-2.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
							<span>{{ t(demo ? 'kb.viewBank' : 'kb.editBank') }}</span>
						</button>
						<button type="button" class="kb-btn kb-btn--primary" @click="go('kb-runs', { kbId: kb.id })">
							<span>{{ t('kb.enter') }}</span>
							<svg class="kb-ico-sm kb-ico-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M3.5 8h9M8.75 4.25L12.5 8l-3.75 3.75" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
					</div>
				</article>
			</div>

			<section v-else-if="loaded && !loadError" class="kb-empty">
				<div class="kb-empty-icon" aria-hidden="true">
					<svg viewBox="0 0 28 28" fill="none">
						<ellipse cx="14" cy="7.5" rx="8.5" ry="3.5" stroke="currentColor" stroke-width="1.6" />
						<path d="M5.5 7.5v6c0 1.93 3.8 3.5 8.5 3.5s8.5-1.57 8.5-3.5v-6" stroke="currentColor" stroke-width="1.6" />
						<path d="M5.5 13.5v6c0 1.93 3.8 3.5 8.5 3.5s8.5-1.57 8.5-3.5v-6" stroke="currentColor" stroke-width="1.6" />
					</svg>
				</div>
				<p class="kb-empty-text">{{ demo ? t('common.readonlyNote') : t('kb.empty') }}</p>
				<button v-if="!demo" type="button" class="kb-btn-create" @click="openEditor(null)">
					<svg class="kb-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</svg>
					<span>{{ t('kb.create') }}</span>
				</button>
			</section>

			<el-dialog v-if="!demo" v-model="editorOpen" :title="editingId ? t('kb.dialogEdit') : t('kb.dialogCreate')" width="520px" class="kb-dialog">
				<el-form label-position="top" @submit.prevent>
					<el-form-item :label="t('kb.fieldName')">
						<el-input v-model="form.name" :placeholder="t('kb.fieldNamePlaceholder')" />
					</el-form-item>
					<el-form-item :label="t('common.baseUrl')">
						<el-input v-model="form.baseUrl" :placeholder="t('kb.fieldBaseUrlPlaceholder')" />
					</el-form-item>
					<el-form-item :label="t('common.kbId')">
						<el-input v-model="form.knowledgeBaseId" :placeholder="t('kb.fieldKbIdPlaceholder')" />
					</el-form-item>
					<el-form-item :label="t('kb.fieldApiKey')">
						<el-input
							v-model="form.apiKey"
							type="password"
							show-password
							:placeholder="editingId ? t('kb.fieldApiKeyKeep', { hint: apiKeyHint }) : t('kb.fieldApiKeyPlaceholder')"
						/>
					</el-form-item>
					<el-form-item :label="t('common.topK')">
						<el-input-number v-model="form.topK" :min="1" :max="20" />
					</el-form-item>
				</el-form>
				<template #footer>
					<div class="ev-dialog-foot">
						<el-popconfirm
							v-if="editingId"
							:title="t('kb.deleteConfirm')"
							:confirm-button-text="t('common.delete')"
							:cancel-button-text="t('common.cancel')"
							width="260"
							@confirm="remove"
						>
							<template #reference>
								<el-button type="danger" plain :loading="removing">{{ t('kb.deleteBtn') }}</el-button>
							</template>
						</el-popconfirm>
						<span class="ev-spacer"></span>
						<el-button @click="editorOpen = false">{{ t('common.cancel') }}</el-button>
						<el-button type="primary" :loading="saving" @click="save">{{ t('common.save') }}</el-button>
					</div>
				</template>
			</el-dialog>
		</main>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
	createKnowledgeBase,
	deleteKnowledgeBase,
	listKnowledgeBases,
	updateKnowledgeBase,
} from '../common/api.js';
import { pct, runStatus } from '../common/format.js';
import { t } from '../common/i18n.js';
import { useNav } from '../common/nav.js';
import { isDemoMode } from '../common/site-home.js';
import PageBar from '../components/page-bar.vue';

const RING_R = 27;
const RING_C = 2 * Math.PI * RING_R;

const go = useNav();
// Static demo: read-only sample, so create / configure / delete are not rendered.
const demo = isDemoMode();

const list = ref([]);
const loaded = ref(false);
const loadError = ref('');
const judgeReady = ref(true);
const editorOpen = ref(false);
const editingId = ref('');
const apiKeyHint = ref('');
const saving = ref(false);
const removing = ref(false);
const copiedId = ref('');
let copyTimer = null;

const form = reactive({ name: '', baseUrl: '', knowledgeBaseId: '', apiKey: '', topK: 5 });

const totals = computed(() =>
	list.value.reduce(
		(acc, kb) => {
			acc.questions += kb.questionCount || 0;
			acc.runs += kb.runCount || 0;
			return acc;
		},
		{ questions: 0, runs: 0 },
	),
);

function scoreTone(kb) {
	const last = kb.lastRun;
	if (!last) return 'idle';
	if (last.status === 'running') return 'running';
	if (last.status === 'failed') return 'danger';
	if (last.score === null || last.score === undefined) return 'idle';
	if (last.score >= 0.8) return 'great';
	if (last.score >= 0.65) return 'good';
	return 'warn';
}

function ringOffset(score) {
	const clamped = Math.max(0, Math.min(1, Number(score) || 0));
	return RING_C * (1 - clamped);
}

function formatHost(url) {
	if (!url) return '';
	return String(url).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

function onCardMove(event) {
	const el = event.currentTarget;
	const rect = el.getBoundingClientRect();
	el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
	el.style.setProperty('--my', `${event.clientY - rect.top}px`);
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
		copiedId.value = value;
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => {
			copiedId.value = '';
		}, 1600);
		ElMessage.success(t('kb.copied'));
	} catch {
		ElMessage.error(t('common.requestFailed'));
	}
}

async function load() {
	try {
		const res = await listKnowledgeBases();
		list.value = res.data || [];
		judgeReady.value = res.metadata?.judgeReady !== false;
		loadError.value = '';
	} catch (e) {
		loadError.value = e?.message || t('common.kbLoadFailed');
	} finally {
		loaded.value = true;
	}
}

function openEditor(kb) {
	editingId.value = kb?.id ?? '';
	apiKeyHint.value = kb?.apiKeyHint ?? '';
	Object.assign(form, {
		name: kb?.name ?? '',
		baseUrl: kb?.baseUrl ?? '',
		knowledgeBaseId: kb?.knowledgeBaseId ?? '',
		apiKey: '',
		topK: kb?.topK ?? 5,
	});
	editorOpen.value = true;
}

async function save() {
	saving.value = true;
	try {
		const saved = (
			await (editingId.value ? updateKnowledgeBase(editingId.value, form) : createKnowledgeBase(form))
		).data;
		editorOpen.value = false;
		if (saved.reachable) {
			ElMessage.success(t('kb.savedOk'));
		} else {
			ElMessage.warning(t('kb.savedUnreachable'));
		}
		await load();
	} catch (e) {
		ElMessage.error(e?.message || t('common.saveFailed'));
	} finally {
		saving.value = false;
	}
}

async function remove() {
	removing.value = true;
	try {
		await deleteKnowledgeBase(editingId.value);
		editorOpen.value = false;
		await load();
	} catch (e) {
		ElMessage.error(e?.message || t('common.deleteFailed'));
	} finally {
		removing.value = false;
	}
}

onMounted(load);
onBeforeUnmount(() => clearTimeout(copyTimer));
</script>

<style scoped>
.kb-shell {
	position: relative;
	min-height: 100vh;
	overflow-x: clip;
	isolation: isolate;
}

/* Ambient backdrop: subtle dual aura + masked architectural dot grid. */
.kb-backdrop {
	position: fixed;
	inset: 0;
	z-index: -1;
	pointer-events: none;
	overflow: hidden;
}

.kb-orb {
	position: absolute;
	border-radius: 50%;
	filter: blur(110px);
	opacity: 0.26;
}

.kb-orb--teal {
	width: 560px;
	height: 360px;
	top: -120px;
	left: -80px;
	background: radial-gradient(circle, rgba(46, 196, 182, 0.36) 0%, transparent 72%);
}

.kb-orb--cyan {
	width: 480px;
	height: 320px;
	top: -60px;
	right: 6%;
	background: radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, transparent 72%);
}

.kb-grid-tex {
	position: absolute;
	inset: 0;
	background-image: radial-gradient(rgba(238, 243, 246, 0.08) 1px, transparent 1px);
	background-size: 28px 28px;
	mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, #000 10%, transparent 78%);
	-webkit-mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, #000 10%, transparent 78%);
}

.kb-page {
	max-width: 1320px;
	margin: 0 auto;
	padding: 36px 28px 64px;
}

/* Hero header */
.kb-hero {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	gap: 24px;
	flex-wrap: wrap;
	margin-bottom: 34px;
}

.kb-hero-copy {
	max-width: 620px;
	min-width: 0;
}

.kb-pill {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 4px 12px 4px 9px;
	margin-bottom: 14px;
	border-radius: 999px;
	border: 1px solid rgba(46, 196, 182, 0.28);
	background: rgba(46, 196, 182, 0.09);
	color: #5eead4;
	font-size: 12px;
	font-weight: 500;
	letter-spacing: 0.05em;
	text-transform: uppercase;
}

.kb-pill-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--ev-primary, #2ec4b6);
	box-shadow: 0 0 8px rgba(46, 196, 182, 0.9);
}

.kb-title {
	margin: 0 0 10px;
	font-size: 34px;
	font-weight: 700;
	letter-spacing: -0.025em;
	line-height: 1.15;
	background: linear-gradient(180deg, #ffffff 15%, #b8c7d1 100%);
	-webkit-background-clip: text;
	background-clip: text;
	color: transparent;
}

.kb-sub {
	margin: 0;
	font-size: 14px;
	line-height: 1.65;
	color: var(--ev-text-2, #aab4bc);
}

.kb-hero-actions {
	display: flex;
	align-items: center;
	gap: 14px;
	flex-wrap: wrap;
}

.kb-overview {
	display: inline-flex;
	align-items: center;
	gap: 16px;
	padding: 10px 18px;
	border-radius: 12px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: rgba(20, 25, 30, 0.72);
	backdrop-filter: blur(12px);
	-webkit-backdrop-filter: blur(12px);
}

.kb-ov-item {
	display: flex;
	flex-direction: column;
	align-items: center;
	line-height: 1.2;
}

.kb-ov-val {
	font-size: 16px;
	font-weight: 650;
	font-variant-numeric: tabular-nums;
	color: var(--ev-text, #eef3f6);
}

.kb-ov-lbl {
	margin-top: 2px;
	font-size: 11px;
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
}

.kb-ov-sep {
	width: 1px;
	height: 24px;
	background: rgba(255, 255, 255, 0.09);
}

.kb-btn-create {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	height: 44px;
	padding: 0 20px;
	border: 1px solid rgba(114, 240, 226, 0.35);
	border-radius: 11px;
	background: linear-gradient(135deg, #34d6c7 0%, #20afa2 100%);
	color: #051614;
	font: inherit;
	font-size: 14px;
	font-weight: 650;
	cursor: pointer;
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.35) inset,
		0 8px 24px -6px rgba(46, 196, 182, 0.52);
	transition: transform 0.18s ease, box-shadow 0.2s ease, filter 0.18s ease;
}

.kb-btn-create:hover {
	transform: translateY(-1px);
	filter: brightness(1.06);
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.45) inset,
		0 12px 30px -6px rgba(46, 196, 182, 0.68);
}

.kb-btn-create:active {
	transform: translateY(0);
}

.kb-error {
	margin-bottom: 18px;
}

/* Card grid */
.kb-cards {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
	gap: 20px;
}

.kb-card {
	--tone: #64748b;
	--tone-glow: rgba(100, 116, 139, 0.28);
	--tone-soft: rgba(100, 116, 139, 0.12);
	--mx: 50%;
	--my: 0%;

	position: relative;
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 20px;
	border-radius: 16px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: linear-gradient(160deg, rgba(24, 30, 36, 0.9) 0%, rgba(14, 18, 22, 0.96) 100%);
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.06) inset,
		0 14px 36px -18px rgba(0, 0, 0, 0.8);
	overflow: hidden;
	min-width: 0;
	transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.22s ease, box-shadow 0.25s ease;
	animation: kbFadeUp 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
	animation-delay: calc(var(--i, 0) * 55ms);
}

.kb-card--great {
	--tone: #2ec4b6;
	--tone-glow: rgba(46, 196, 182, 0.42);
	--tone-soft: rgba(46, 196, 182, 0.14);
}

.kb-card--good {
	--tone: #38bdf8;
	--tone-glow: rgba(56, 189, 248, 0.38);
	--tone-soft: rgba(56, 189, 248, 0.13);
}

.kb-card--warn {
	--tone: #f59e0b;
	--tone-glow: rgba(245, 158, 11, 0.36);
	--tone-soft: rgba(245, 158, 11, 0.13);
}

.kb-card--running {
	--tone: #fbbf24;
	--tone-glow: rgba(251, 191, 36, 0.38);
	--tone-soft: rgba(251, 191, 36, 0.14);
}

.kb-card--danger {
	--tone: #f0616d;
	--tone-glow: rgba(240, 97, 109, 0.38);
	--tone-soft: rgba(240, 97, 109, 0.13);
}

/* Mouse-tracking illuminated border */
.kb-card::before {
	content: '';
	position: absolute;
	inset: 0;
	padding: 1px;
	border-radius: inherit;
	background: radial-gradient(240px circle at var(--mx) var(--my), rgba(94, 234, 212, 0.2), transparent 68%);
	mask:
		linear-gradient(#000 0 0) content-box,
		linear-gradient(#000 0 0);
	mask-composite: exclude;
	-webkit-mask:
		linear-gradient(#000 0 0) content-box,
		linear-gradient(#000 0 0);
	-webkit-mask-composite: xor;
	opacity: 0;
	pointer-events: none;
	transition: opacity 0.25s ease;
}

.kb-card:hover {
	transform: translateY(-2px);
	border-color: rgba(46, 196, 182, 0.2);
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.08) inset,
		0 18px 40px -22px rgba(0, 0, 0, 0.85),
		0 0 22px -18px var(--tone-glow);
}

.kb-card:hover::before {
	opacity: 1;
}

/* Top thin accent shimmer */
.kb-card-accent {
	position: absolute;
	top: 0;
	left: 20px;
	right: 20px;
	height: 2px;
	border-radius: 0 0 4px 4px;
	background: linear-gradient(90deg, transparent 0%, var(--tone) 50%, transparent 100%);
	opacity: 0.48;
	pointer-events: none;
	transition: opacity 0.25s ease;
}

.kb-card:hover .kb-card-accent {
	opacity: 0.78;
}

/* Soft radial spotlight inside the card */
.kb-card-glow {
	position: absolute;
	inset: 0;
	background: radial-gradient(300px circle at var(--mx) var(--my), rgba(46, 196, 182, 0.032), transparent 62%);
	opacity: 0;
	pointer-events: none;
	transition: opacity 0.3s ease;
}

.kb-card:hover .kb-card-glow {
	opacity: 1;
}

/* Card header */
.kb-card-head {
	position: relative;
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 12px;
}

.kb-card-identity {
	display: flex;
	align-items: center;
	gap: 12px;
	min-width: 0;
	flex: 1;
}

.kb-avatar {
	flex: none;
	width: 42px;
	height: 42px;
	border-radius: 12px;
	display: flex;
	align-items: center;
	justify-content: center;
	color: var(--tone);
	background: linear-gradient(145deg, var(--tone-soft) 0%, rgba(12, 16, 20, 0.75) 100%);
	border: 1px solid rgba(255, 255, 255, 0.09);
	box-shadow: 0 0 18px -6px var(--tone-glow);
}

.kb-avatar svg {
	width: 20px;
	height: 20px;
}

.kb-title-wrap {
	min-width: 0;
	flex: 1;
}

.kb-name {
	margin: 0;
	font-size: 17px;
	font-weight: 650;
	letter-spacing: -0.01em;
	color: var(--ev-text, #eef3f6);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.kb-endpoint {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	margin-top: 3px;
	max-width: 100%;
	font-size: 12px;
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.85;
}

.kb-endpoint span {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.kb-config-btn {
	flex: none;
	display: inline-flex;
	align-items: center;
	gap: 5px;
	height: 30px;
	padding: 0 10px;
	border-radius: 8px;
	border: 1px solid rgba(255, 255, 255, 0.08);
	background: rgba(255, 255, 255, 0.03);
	color: var(--ev-text-2, #aab4bc);
	font: inherit;
	font-size: 12px;
	font-weight: 500;
	cursor: pointer;
	transition: color 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}

.kb-config-btn:hover {
	color: #5eead4;
	border-color: rgba(46, 196, 182, 0.35);
	background: rgba(46, 196, 182, 0.09);
}

/* Telemetry block (score ring + counts) */
.kb-telemetry {
	position: relative;
	display: flex;
	align-items: center;
	gap: 18px;
	padding: 14px 16px;
	border-radius: 12px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(7, 10, 13, 0.56);
	box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28) inset;
}

.kb-ring-wrap {
	position: relative;
	flex: none;
	width: 66px;
	height: 66px;
}

.kb-ring {
	width: 100%;
	height: 100%;
	transform: rotate(-90deg);
	overflow: visible;
}

.kb-ring-track {
	fill: none;
	stroke: rgba(255, 255, 255, 0.08);
	stroke-width: 5.5;
}

.kb-card--idle .kb-ring-track {
	stroke-dasharray: 4 4;
}

.kb-ring-fill {
	fill: none;
	stroke: var(--tone);
	stroke-width: 5.5;
	stroke-linecap: round;
	filter: drop-shadow(0 0 6px var(--tone-glow));
	transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

.kb-ring-fill--spin {
	transform-origin: 34px 34px;
	animation: kbSpin 1.25s linear infinite;
}

.kb-ring-center {
	position: absolute;
	inset: 0;
	display: flex;
	align-items: center;
	justify-content: center;
}

.kb-ring-val {
	font-size: 16px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	letter-spacing: -0.02em;
	color: var(--ev-text, #eef3f6);
}

.kb-ring-val--err {
	color: var(--tone);
	font-size: 20px;
}

.kb-ring-val--idle {
	color: var(--ev-text-2, #aab4bc);
	opacity: 0.6;
}

.kb-ring-pulse {
	width: 10px;
	height: 10px;
	border-radius: 50%;
	background: var(--tone);
	box-shadow: 0 0 12px var(--tone);
	animation: kbPulse 1.4s ease-in-out infinite;
}

.kb-metrics {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.kb-status-row {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	font-size: 12px;
	font-weight: 500;
	color: var(--ev-text-2, #aab4bc);
}

.kb-status-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: var(--tone);
	box-shadow: 0 0 8px var(--tone-glow);
	flex: none;
}

.kb-card--running .kb-status-dot {
	animation: kbPulse 1.4s ease-in-out infinite;
}

.kb-status-text {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.kb-stat-pair {
	display: flex;
	align-items: center;
	gap: 16px;
}

.kb-stat {
	display: flex;
	align-items: baseline;
	gap: 6px;
	min-width: 0;
}

.kb-stat-num {
	font-size: 20px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	line-height: 1;
	color: var(--ev-text, #eef3f6);
}

.kb-stat-lbl {
	font-size: 12px;
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
}

.kb-stat-div {
	width: 1px;
	height: 20px;
	background: rgba(255, 255, 255, 0.09);
	flex: none;
}

/* Metadata row (copyable ID + topK badge) */
.kb-meta-bar {
	position: relative;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	min-width: 0;
}

.kb-id-chip {
	flex: 1;
	min-width: 0;
	display: inline-flex;
	align-items: center;
	gap: 7px;
	height: 30px;
	padding: 0 10px;
	border-radius: 8px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(255, 255, 255, 0.025);
	color: var(--ev-text-2, #aab4bc);
	font: inherit;
	cursor: pointer;
	text-align: left;
	transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.kb-id-chip:hover {
	border-color: rgba(46, 196, 182, 0.3);
	background: rgba(46, 196, 182, 0.06);
	color: var(--ev-text, #eef3f6);
}

.kb-id-tag {
	flex: none;
	font-size: 10px;
	font-weight: 700;
	letter-spacing: 0.06em;
	padding: 1px 5px;
	border-radius: 4px;
	background: rgba(255, 255, 255, 0.07);
	color: var(--ev-text-2, #aab4bc);
}

.kb-id-val {
	flex: 1;
	min-width: 0;
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 12px;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.kb-ico-copy {
	flex: none;
	opacity: 0.55;
	transition: opacity 0.15s ease;
}

.kb-id-chip:hover .kb-ico-copy {
	opacity: 1;
	color: #5eead4;
}

.kb-ico-ok {
	flex: none;
	color: #3fc48f;
}

.kb-topk-chip {
	flex: none;
	display: inline-flex;
	align-items: center;
	height: 30px;
	padding: 0 10px;
	border-radius: 8px;
	border: 1px solid rgba(255, 255, 255, 0.06);
	background: rgba(255, 255, 255, 0.025);
	font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11px;
	font-weight: 500;
	color: var(--ev-text-2, #aab4bc);
	white-space: nowrap;
}

/* Footer actions */
.kb-card-foot {
	position: relative;
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 10px;
	margin-top: auto;
	padding-top: 2px;
}

.kb-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 7px;
	height: 38px;
	padding: 0 14px;
	border-radius: 10px;
	font: inherit;
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	white-space: nowrap;
	transition: transform 0.16s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
}

.kb-btn--ghost {
	border: 1px solid rgba(255, 255, 255, 0.11);
	background: rgba(255, 255, 255, 0.03);
	color: var(--ev-text, #eef3f6);
}

.kb-btn--ghost:hover {
	border-color: rgba(255, 255, 255, 0.24);
	background: rgba(255, 255, 255, 0.08);
}

.kb-btn--primary {
	border: 1px solid rgba(114, 240, 226, 0.32);
	background: linear-gradient(135deg, #32d2c3 0%, #1fa89b 100%);
	color: #051614;
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.3) inset,
		0 6px 18px -6px rgba(46, 196, 182, 0.48);
}

.kb-btn--primary:hover {
	filter: brightness(1.06);
	box-shadow:
		0 1px 0 rgba(255, 255, 255, 0.42) inset,
		0 10px 24px -6px rgba(46, 196, 182, 0.65);
}

.kb-ico-arrow {
	transition: transform 0.18s ease;
}

.kb-btn--primary:hover .kb-ico-arrow {
	transform: translateX(3px);
}

.kb-btn:focus-visible,
.kb-btn-create:focus-visible,
.kb-config-btn:focus-visible,
.kb-id-chip:focus-visible {
	outline: 2px solid var(--ev-primary, #2ec4b6);
	outline-offset: 2px;
}

/* Icons */
.kb-ico { width: 16px; height: 16px; flex: none; }
.kb-ico-sm { width: 14px; height: 14px; flex: none; }
.kb-ico-xs { width: 13px; height: 13px; flex: none; }

/* Empty state */
.kb-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	padding: 64px 24px;
	border-radius: 18px;
	border: 1px dashed rgba(46, 196, 182, 0.28);
	background: linear-gradient(180deg, rgba(20, 26, 32, 0.62) 0%, rgba(12, 16, 20, 0.72) 100%);
	backdrop-filter: blur(10px);
}

.kb-empty-icon {
	width: 56px;
	height: 56px;
	border-radius: 16px;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-bottom: 18px;
	color: var(--ev-primary, #2ec4b6);
	background: rgba(46, 196, 182, 0.12);
	border: 1px solid rgba(46, 196, 182, 0.28);
	box-shadow: 0 0 28px -6px rgba(46, 196, 182, 0.45);
}

.kb-empty-icon svg {
	width: 28px;
	height: 28px;
}

.kb-empty-text {
	max-width: 440px;
	margin: 0 0 22px;
	font-size: 14px;
	line-height: 1.65;
	color: var(--ev-text-2, #aab4bc);
}

@keyframes kbFadeUp {
	from {
		opacity: 0;
		transform: translateY(12px);
	}
	to {
		opacity: 1;
		transform: translateY(0);
	}
}

@keyframes kbSpin {
	to { transform: rotate(360deg); }
}

@keyframes kbPulse {
	0%, 100% { opacity: 1; transform: scale(1); }
	50% { opacity: 0.45; transform: scale(0.86); }
}

@media (max-width: 640px) {
	.kb-page {
		padding: 24px 18px 48px;
	}
	.kb-title {
		font-size: 28px;
	}
	.kb-cards {
		grid-template-columns: 1fr;
	}
	.kb-hero-actions {
		width: 100%;
		justify-content: space-between;
	}
	.kb-overview {
		flex: 1;
		justify-content: space-around;
	}
	.kb-btn-create {
		width: 100%;
	}
}

@media (prefers-reduced-motion: reduce) {
	.kb-card,
	.kb-ring-fill--spin,
	.kb-ring-pulse,
	.kb-card--running .kb-status-dot {
		animation: none;
	}
	.kb-card,
	.kb-btn,
	.kb-btn-create,
	.kb-ring-fill {
		transition: none;
	}
}
</style>
