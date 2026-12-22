import { useRoute, useRouter } from 'vue-router';

const WORKBENCH = new Set(['workbench', 'agent-tasks', 'agent-report', 'agent-compare']);

/** Menu key of a dashboard page: the workbench family or the existing RAG pages. */
export const menuKey = (path) => (WORKBENCH.has(path) ? 'workbench' : 'knowledgeBases');

/** Navigates between dashboard pages, preserving the active project query params. */
export function useNav() {
	const route = useRoute();
	const router = useRouter();
	return (path, query = {}) => {
		const { proj_key } = route.query;
		return router.push({
			path: `/view/dashboard/${path}`,
			query: { proj_key, key: menuKey(path), ...query },
		});
	};
}
