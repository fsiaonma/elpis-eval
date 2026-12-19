/** True when the dashboard is running as the static GitHub Pages demo. */
export function isDemoMode() {
	return typeof window !== 'undefined' && window.__ELPIS_DEMO__ === true;
}

/** Official website URL that sits one directory above the /demo/ app. */
export function resolveSiteHome() {
	if (typeof window === 'undefined') return '../';
	if (typeof window.__ELPIS_SITE_HOME__ === 'string' && window.__ELPIS_SITE_HOME__) {
		return window.__ELPIS_SITE_HOME__;
	}
	const pathname = window.location.pathname || '/';
	if (/\/demo(?:\/|$)/.test(pathname)) {
		return pathname.replace(/\/demo(?:\/.*)?$/, '/') || '/';
	}
	return '../';
}
