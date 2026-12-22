import $curl from '$elpisCommon/curl.js';
import { t } from './i18n.js';
export { agentSamples } from '../../../domain/agent-samples.ts';
export { preflightAgent } from '../../../domain/agent-import.ts';

async function agentRequest(method, path, options) {
	const res = await request(method, `/api/proj/agent-eval${path}`, options);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export const listAgentProjects = () => agentRequest('get', '/projects');
export const listAgentRuns = projectId => agentRequest('get', '/runs', { query: { projectId } });
export const createAgentRun = data => agentRequest('post', '/runs', { data });
export const getAgentRun = runId => agentRequest('get', `/runs/${encodeURIComponent(runId)}`);
export const compareAgentRuns = (base, candidate) => agentRequest('get', '/compare', { query: { base, candidate } });

async function request(method, url, options = {}) {
	const { query, data, timeout } = options;
	const payload = { method, url };
	if (query) payload.query = query;
	if (data) payload.data = data;
	if (timeout) payload.timeout = timeout;

	const res = await $curl(payload);
	if (res && res.success) {
		return { ok: true, data: res.data, metadata: res.metadata };
	}
	return {
		ok: false,
		code: res?.code,
		message: res?.message || t('common.requestFailed'),
	};
}

export async function fetchStats() {
	const res = await request('get', '/api/proj/eval-dashboard/stats');
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function createProject(input, kind) {
	const res = await request('post', '/api/proj/eval-project', { data: { input, kind } });
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function getProject(id) {
	const res = await request('get', `/api/proj/eval-project/${id}`);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function getProjectReport(projectId) {
	const res = await request('get', `/api/proj/eval-project/${projectId}/report`);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function listProjects() {
	const res = await request('get', '/api/proj/eval-project/list');
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function startEvaluation(projectId) {
	const res = await request('post', '/api/proj/evaluation/run', { data: { projectId } });
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function listRuns(projectId) {
	const res = await request('get', `/api/proj/evaluation/runs/${projectId}`);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function getRunReport(runId) {
	const res = await request('get', `/api/proj/evaluation/report/${runId}`);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function listBenchmarks() {
	const res = await request('get', '/api/proj/benchmark/list');
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function runBenchmark(id) {
	const res = await request('post', `/api/proj/benchmark/${id}/run`);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function getRagTarget(projectId) {
	const res = await request('get', `/api/proj/eval-project/${projectId}/rag-target`);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

export async function saveRagTarget(projectId, target) {
	const res = await request('post', `/api/proj/eval-project/${projectId}/rag-target`, { data: target });
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}

// Knowledge base cards and their evaluations.
async function kbRequest(method, path = '', options = {}) {
	const res = await request(method, `/api/proj/kb${path}`, options);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data, metadata: res.metadata };
}

export const listKnowledgeBases = () => kbRequest('get');
export const getKnowledgeBase = (kbId) => kbRequest('get', `/${kbId}`);
export const createKnowledgeBase = (input) => kbRequest('post', '', { data: input });
export const updateKnowledgeBase = (kbId, input) => kbRequest('put', `/${kbId}`, { data: input });
export const deleteKnowledgeBase = (kbId) => kbRequest('delete', `/${kbId}`);
export const listKbRuns = (kbId) => kbRequest('get', `/${kbId}/runs`);
export const startKbRun = (kbId, input) => kbRequest('post', `/${kbId}/runs`, { data: input });
export const getKbRunReport = (runId) => kbRequest('get', `/runs/${runId}/report`);

// Question bank of one knowledge base card.
async function bankRequest(method, kbId, path = '', options = {}) {
	const res = await request(method, `/api/proj/question-bank/${kbId}${path}`, options);
	if (!res.ok) throw new Error(res.message);
	return { data: res.data };
}
export const getQuestionBank = (kbId) => bankRequest('get', kbId);

export function uploadBankDocument(kbId, file) {
	const form = new FormData();
	form.append('file', file);
	// Parsing a large PDF can outlast the default request timeout.
	return bankRequest('post', kbId, '/documents', { data: form, timeout: 180000 });
}

export const deleteBankDocument = (kbId, documentId) =>
	bankRequest('delete', kbId, `/documents/${documentId}`);

export const generateBankQuestions = (kbId, count) =>
	bankRequest('post', kbId, '/generate', { data: { count } });

export const addBankQuestion = (kbId, question) =>
	bankRequest('post', kbId, '/questions', { data: question });

export const updateBankQuestion = (kbId, questionId, changes) =>
	bankRequest('put', kbId, `/questions/${questionId}`, { data: changes });

export const deleteBankQuestion = (kbId, questionId) =>
	bankRequest('delete', kbId, `/questions/${questionId}`);
