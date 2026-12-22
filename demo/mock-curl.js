import { ElMessage } from 'element-plus';
import { lang } from '../app/pages/dashboard/common/i18n.js';
import demoData from './data/demo-data.json';
import agent from 'virtual:agent-reports';

function clone(value) {
	return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function readOnlyMessage() {
	return lang.value === 'zh'
		? '当前为只读演示站，暂不支持修改或运行评测。'
		: 'Read-only demo: edits and running evaluations are disabled.';
}

function notFoundMessage() {
	return lang.value === 'zh' ? '样例数据中未找到该记录。' : 'Record not found in demo dataset.';
}

function ok(data, metadata) {
	return metadata ? { success: true, data: clone(data), metadata } : { success: true, data: clone(data) };
}

function fail(message, code = 404) {
	return { success: false, code, message };
}

/**
 * Replaces `$elpisCommon/curl.js` during the static demo build so all existing
 * dashboard pages read from the bundled sanitized dataset.
 */
export default async function mockCurl({ url = '', method = 'get', query = {} } = {}) {
	const verb = String(method).toLowerCase();
	const pathname = String(url).split('?')[0].replace(/\/+$/, '');

	if (verb !== 'get') {
		const message = readOnlyMessage();
		// QuestionBank relies on the transport helper to display failure toasts.
		if (pathname.startsWith('/api/proj/question-bank/')) {
			ElMessage.warning(message);
		}
		return fail(message, 403);
	}

	if (pathname.startsWith('/api/proj/agent-eval/')) {
		const route = pathname.slice('/api/proj/agent-eval/'.length);
		if (route === 'projects') return ok(agent.projects);
		if (route === 'runs') {
			const rows = agent.reports.filter(r => r.projectId === query.projectId);
			return rows.length ? ok(rows.map(({ cases, ...row }) => row)) : fail('NOT_FOUND');
		}
		if (route === 'compare') {
			const result = agent.comparisons[`${query.base}/${query.candidate}`];
			return result ? ok(result) : fail('INCOMPLETE');
		}
		const report = agent.reports.find(r => route === `runs/${r.runId}`);
		return report ? ok(report) : fail('NOT_FOUND');
	}

	if (pathname === '/api/proj/kb') {
		return ok(demoData.knowledgeBases, { judgeReady: demoData.judgeReady });
	}

	const runReportMatch = pathname.match(/^\/api\/proj\/kb\/runs\/([^/]+)\/report$/);
	if (runReportMatch) {
		const runId = decodeURIComponent(runReportMatch[1]);
		const run = demoData.runsById[runId];
		if (!run) return fail(notFoundMessage(), 404);
		return ok({ run, report: demoData.reportsByRunId[runId] ?? null });
	}

	const runMatch = pathname.match(/^\/api\/proj\/kb\/runs\/([^/]+)$/);
	if (runMatch) {
		const runId = decodeURIComponent(runMatch[1]);
		const run = demoData.runsById[runId];
		return run ? ok(run) : fail(notFoundMessage(), 404);
	}

	const kbRunsMatch = pathname.match(/^\/api\/proj\/kb\/([^/]+)\/runs$/);
	if (kbRunsMatch) {
		const kbId = decodeURIComponent(kbRunsMatch[1]);
		return ok(demoData.runsByKb[kbId] || []);
	}

	const kbMatch = pathname.match(/^\/api\/proj\/kb\/([^/]+)$/);
	if (kbMatch) {
		const kbId = decodeURIComponent(kbMatch[1]);
		const kb = demoData.knowledgeBases.find((item) => item.id === kbId);
		return kb ? ok(kb) : fail(notFoundMessage(), 404);
	}

	const bankMatch = pathname.match(/^\/api\/proj\/question-bank\/([^/]+)$/);
	if (bankMatch) {
		const kbId = decodeURIComponent(bankMatch[1]);
		const bank = demoData.banksByKb[kbId];
		if (!bank) return fail(notFoundMessage(), 404);
		return ok({ ...bank, llmReady: true });
	}

	return fail(notFoundMessage(), 404);
}
