<template>
	<div>
		<p v-if="loadError" class="ev-notes">{{ loadError }}</p>

		<template v-else-if="bank">
			<p v-if="demo" class="ev-bank-muted ev-bank-readonly">
				<el-tag type="warning" size="small">{{ t('common.readonlySample') }}</el-tag>
				{{ t('common.readonlyNote') }}
			</p>
			<!-- Source documents -->
			<div class="ev-bank-row">
				<span class="ev-bank-label">{{ t('bank.sourceDocs') }}</span>
				<div class="ev-bank-docs">
					<el-tag
						v-for="doc in bank.documents"
						:key="doc.id"
						type="info"
						class="qb-doc"
						:title="doc.name"
						:closable="!demo"
						@close="removeDocument(doc)"
					>
						{{ doc.name }} · {{ t('bank.docChars', { chars: doc.chars.toLocaleString() }) }}
					</el-tag>
					<span v-if="!bank.documents.length" class="ev-bank-muted">
						{{ t('bank.noDocs') }}
					</span>
				</div>
				<el-button v-if="!demo" :loading="uploading" @click="fileInput.click()">{{ t('bank.upload') }}</el-button>
				<input
					v-if="!demo"
					ref="fileInput"
					type="file"
					multiple
					accept=".pdf,.md,.markdown,.txt"
					class="ev-bank-file"
					@change="onFilesPicked"
				/>
			</div>

			<!-- Generation -->
			<div v-if="!demo" class="ev-bank-row">
				<span class="ev-bank-label">{{ t('bank.autoGen') }}</span>
				<div class="ev-bank-generate">
					<el-input-number v-model="count" :min="1" :max="50" />
					<span class="ev-bank-muted">{{ t('bank.countUnit') }}</span>
					<el-button
						type="primary"
						:disabled="!bank.documents.length || !bank.llmReady"
						:loading="isGenerating"
						@click="generate"
					>
						{{ isGenerating ? t('bank.generating') : t('bank.generateBtn') }}
					</el-button>
					<span v-if="!bank.llmReady" class="ev-notes">{{ t('bank.noLlmKey') }}</span>
					<span v-else-if="generationText" :class="generationFailed ? 'ev-error-inline' : 'ev-bank-muted'">
						{{ generationText }}
					</span>
				</div>
			</div>

			<!-- Questions -->
			<div class="ev-bank-head">
				<span class="ev-bank-summary">
					{{ t('bank.summary', { total: bank.questions.length, enabled: enabledCount }) }}<template v-if="unreviewedCount">{{ t('bank.unreviewed', { count: unreviewedCount }) }}</template>
				</span>
				<el-button v-if="!demo" size="small" @click="openEditor(null)">{{ t('bank.addManual') }}</el-button>
			</div>
			<el-table v-if="bank.questions.length" :data="bank.questions" size="small" class="ev-table" max-height="420">
				<el-table-column :label="t('bank.colQA')" min-width="320">
					<template #default="{ row }">
						<div class="ev-bank-q">{{ row.question }}</div>
						<div class="ev-bank-a">{{ t('bank.answerPrefix') }}{{ row.expectedAnswer }}</div>
					</template>
				</el-table-column>
				<el-table-column :label="t('bank.colKeywords')" min-width="140">
					<template #default="{ row }">{{ row.keywords.join(t('common.listSep')) }}</template>
				</el-table-column>
				<el-table-column :label="t('bank.colSource')" width="110">
					<template #default="{ row }">
						<el-tag size="small" :type="sourceTag(row).type">{{ sourceTag(row).label }}</el-tag>
					</template>
				</el-table-column>
				<el-table-column :label="t('bank.colEnabled')" width="80">
					<template #default="{ row }">
						<span v-if="demo">{{ t(row.enabled ? 'common.yes' : 'common.no') }}</span>
						<el-switch v-else :model-value="row.enabled" size="small" @change="(v) => patch(row, { enabled: v })" />
					</template>
				</el-table-column>
				<el-table-column v-if="!demo" :label="t('common.actions')" width="190">
					<template #default="{ row }">
						<el-button v-if="!row.reviewed" type="primary" link @click="patch(row, { reviewed: true })">{{ t('common.confirm') }}</el-button>
						<el-button type="primary" link @click="openEditor(row)">{{ t('common.edit') }}</el-button>
						<el-button type="danger" link @click="removeQuestion(row)">{{ t('common.delete') }}</el-button>
					</template>
				</el-table-column>
			</el-table>
			<p v-else class="ev-bank-muted ev-bank-empty">{{ demo ? t('common.readonlyNote') : t('bank.empty') }}</p>
		</template>

		<el-dialog v-if="!demo" v-model="editorOpen" :title="editingId ? t('bank.dialogEdit') : t('bank.dialogAdd')" width="620px">
			<el-form label-position="top">
				<el-form-item :label="t('bank.fieldQuestion')">
					<el-input v-model="form.question" type="textarea" :rows="2" />
				</el-form-item>
				<el-form-item :label="t('bank.fieldAnswer')">
					<el-input v-model="form.expectedAnswer" type="textarea" :rows="2" />
				</el-form-item>
				<el-form-item :label="t('bank.fieldEvidence')">
					<el-input v-model="form.evidence" type="textarea" :rows="3" />
				</el-form-item>
				<el-form-item :label="t('bank.fieldKeywords')">
					<el-input v-model="form.keywords" />
				</el-form-item>
			</el-form>
			<template #footer>
				<el-button @click="editorOpen = false">{{ t('common.cancel') }}</el-button>
				<el-button type="primary" :loading="saving" @click="saveQuestion">{{ t('common.save') }}</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import {
	addBankQuestion,
	deleteBankDocument,
	deleteBankQuestion,
	generateBankQuestions,
	getQuestionBank,
	updateBankQuestion,
	uploadBankDocument,
} from '../common/api.js';
import { t } from '../common/i18n.js';
import { isDemoMode } from '../common/site-home.js';

const props = defineProps({
	kbId: { type: String, default: '' },
});
const emit = defineEmits(['change']);
// Static demo: the bank is a read-only sample, so no write control is rendered.
const demo = isDemoMode();

const bank = ref(null);
const loadError = ref('');
const uploading = ref(false);
const count = ref(10);
const fileInput = ref(null);
const editorOpen = ref(false);
const editingId = ref('');
const saving = ref(false);
const form = reactive({ question: '', expectedAnswer: '', evidence: '', keywords: '' });
let pollTimer = null;

const enabledCount = computed(() => bank.value.questions.filter((q) => q.enabled).length);
const unreviewedCount = computed(() => bank.value.questions.filter((q) => q.enabled && !q.reviewed).length);
const isGenerating = computed(() => bank.value?.generation?.status === 'running');
const generationFailed = computed(() => bank.value?.generation?.status === 'failed');
const generationText = computed(() => {
	const g = bank.value?.generation;
	if (!g) return '';
	if (g.status === 'running') return t('bank.genRunning', { done: g.done, total: g.total, added: g.added });
	if (g.status === 'failed') return g.error || t('bank.genFailed');
	const tail = g.error ? t('bank.genTail', { error: g.error }) : '';
	return t('bank.genDone', { added: g.added, discarded: g.discarded, tail });
});

function sourceTag(row) {
	if (row.origin === 'manual') return { type: 'success', label: t('bank.sourceManual') };
	return row.reviewed
		? { type: 'success', label: t('bank.sourceReviewed') }
		: { type: 'warning', label: t('bank.sourceAuto') };
}

async function load() {
	clearTimeout(pollTimer);
	if (!props.kbId) return;
	try {
		bank.value = (await getQuestionBank(props.kbId)).data;
		loadError.value = '';
		emit('change', enabledCount.value);
		if (isGenerating.value) pollTimer = setTimeout(load, 2000);
	} catch (e) {
		bank.value = null;
		loadError.value = e?.message || t('bank.loadFailed');
		emit('change', 0);
	}
}

// Failed requests already surface as a toast from the shared request helper.
async function act(action) {
	try {
		await action();
		return true;
	} catch {
		return false;
	} finally {
		await load();
	}
}

async function onFilesPicked(event) {
	const files = [...event.target.files];
	event.target.value = '';
	if (!files.length) return;
	uploading.value = true;
	let uploaded = 0;
	await act(async () => {
		for (const file of files) {
			await uploadBankDocument(props.kbId, file);
			uploaded += 1;
		}
	});
	uploading.value = false;
	if (uploaded) ElMessage.success(t('bank.uploaded', { count: uploaded }));
}

const removeDocument = (doc) => act(() => deleteBankDocument(props.kbId, doc.id));
const generate = () => act(() => generateBankQuestions(props.kbId, count.value));
const patch = (row, changes) => act(() => updateBankQuestion(props.kbId, row.id, changes));
const removeQuestion = (row) => act(() => deleteBankQuestion(props.kbId, row.id));

function openEditor(row) {
	editingId.value = row?.id ?? '';
	form.question = row?.question ?? '';
	form.expectedAnswer = row?.expectedAnswer ?? '';
	form.evidence = row?.evidence ?? '';
	form.keywords = row?.keywords.join(', ') ?? '';
	editorOpen.value = true;
}

async function saveQuestion() {
	const payload = {
		question: form.question,
		expectedAnswer: form.expectedAnswer,
		evidence: form.evidence,
		keywords: form.keywords.split(/[,，、]/).map((k) => k.trim()).filter(Boolean),
	};
	saving.value = true;
	const ok = await act(() =>
		editingId.value
			? updateBankQuestion(props.kbId, editingId.value, payload)
			: addBankQuestion(props.kbId, payload),
	);
	saving.value = false;
	if (ok) editorOpen.value = false;
}

watch(() => props.kbId, load);
onMounted(load);
onBeforeUnmount(() => clearTimeout(pollTimer));
</script>

<style scoped>
/* Long file names must not push the page wider than the viewport; the full name stays in the tooltip. */
.qb-doc {
	max-width: 100%;
	min-width: 0;
}
.qb-doc :deep(.el-tag__content) {
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
.qb-doc :deep(.el-tag__close) {
	flex: none;
}
</style>
