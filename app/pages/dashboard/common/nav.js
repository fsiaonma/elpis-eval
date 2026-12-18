import { useRoute, useRouter } from 'vue-router';

/** Navigates between dashboard pages, preserving the active project query params. */
export function useNav() {
	const route = useRoute();
	const router = useRouter();
	return (path, query = {}) => {
		const { proj_key } = route.query;
		return router.push({
			path: `/view/dashboard/${path}`,
			query: { proj_key, key: 'knowledgeBases', ...query },
		});
	};
}
