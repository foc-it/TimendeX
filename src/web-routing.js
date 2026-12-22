export const WEB_SECTIONS = [
  'Overview',
  'Dashboard',
  'Employees',
  'Attendance',
  'Leave',
  'Payroll',
  'Reports',
  'Scan',
  'Settings',
  'Profile',
];

const SECTION_LOOKUP = new Map(
  WEB_SECTIONS.map((section) => [section.toLowerCase(), section])
);

const ROLE_ALLOWED_SECTIONS = {
  employee: new Set(['Dashboard', 'Leave', 'Scan', 'Attendance', 'Profile']),
  kiosk: new Set(['Overview', 'Profile']),
  admin: new Set(['Overview', 'Employees', 'Attendance', 'Leave', 'Payroll', 'Reports', 'Settings', 'Profile']),
};

/**
 * Enable path-based URL routing only on standard http(s) web browsers,
 * never inside native Tauri, Capacitor Android, or Electron shells.
 */
export function isWebBrowserRoutingEnabled(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win || !win.location) return false;
  const protocol = String(win.location.protocol || '').toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') return false;
  if (win.__TAURI__ || win.__TAURI_INTERNALS__ || win.location.hostname === 'tauri.localhost') return false;
  if (win.Capacitor?.isNativePlatform?.()) return false;
  const ua = String(win.navigator?.userAgent || '');
  if (/\bElectron\//i.test(ua)) return false;
  return true;
}

export function normalizeSectionName(raw) {
  const cleaned = String(raw || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  return SECTION_LOOKUP.get(cleaned) || null;
}

/**
 * Extract app basePath and optional trailing section from window.location.pathname.
 * Distinguishes the `/Dashboard/` web-app mount directory (`baseHref === './'`) from
 * the employee `/Dashboard/<Section>/` route (`baseHref === '../'`).
 */
export function parseWebRoute(pathname, { baseHref = null } = {}) {
  const rawSegments = String(pathname || '').split('/').filter(Boolean);
  if (rawSegments.length && rawSegments[rawSegments.length - 1].toLowerCase() === 'index.html') {
    rawSegments.pop();
  }
  const lastRaw = rawSegments.length ? rawSegments[rawSegments.length - 1] : '';
  const lastSection = normalizeSectionName(lastRaw);
  const hasDashboardAncestor = rawSegments
    .slice(0, -1)
    .some((seg) => seg.toLowerCase() === 'dashboard');

  if (lastSection) {
    if (
      lastSection === 'Dashboard' &&
      !hasDashboardAncestor &&
      baseHref !== '../' &&
      (baseHref === './' || rawSegments.length >= 1)
    ) {
      return {
        section: null,
        basePath: `/${rawSegments.join('/')}`,
      };
    }
    const baseSegments = rawSegments.slice(0, -1);
    return {
      section: lastSection,
      basePath: baseSegments.length ? `/${baseSegments.join('/')}` : '',
    };
  }
  return {
    section: null,
    basePath: rawSegments.length ? `/${rawSegments.join('/')}` : '',
  };
}

export function resolveSectionForRole(requestedSection, role) {
  const normalized = normalizeSectionName(requestedSection);
  if (role === 'employee') {
    if (normalized === 'Overview') return 'Dashboard';
    if (normalized && ROLE_ALLOWED_SECTIONS.employee.has(normalized)) return normalized;
    return 'Dashboard';
  }
  if (role === 'coordinator' || role === 'operator') {
    if (normalized && ROLE_ALLOWED_SECTIONS.kiosk.has(normalized)) return normalized;
    return 'Overview';
  }
  if (normalized === 'Dashboard') return 'Overview';
  if (normalized && ROLE_ALLOWED_SECTIONS.admin.has(normalized)) return normalized;
  return 'Overview';
}

export function buildSectionUrl({ basePath = '', section, search = '', hash = '' }) {
  const cleanBase = String(basePath || '').replace(/\/+$/, '');
  const canonical = normalizeSectionName(section);
  if (!canonical) {
    return `${cleanBase || '/'}${search || ''}${hash || ''}`;
  }
  return `${cleanBase}/${canonical}/${search || ''}${hash || ''}`;
}

let capturedInitialRoute = null;

export function initWebRouteCapture(win = typeof window !== 'undefined' ? window : undefined) {
  if (capturedInitialRoute) return capturedInitialRoute;
  if (!isWebBrowserRoutingEnabled(win)) {
    capturedInitialRoute = { enabled: false, basePath: '', initialSection: null };
    return capturedInitialRoute;
  }
  const baseEl = win.document?.querySelector?.('base');
  const baseHref = baseEl?.getAttribute?.('href') || null;
  const parsed = parseWebRoute(win.location.pathname, { baseHref });
  capturedInitialRoute = {
    enabled: true,
    basePath: parsed.basePath,
    initialSection: parsed.section,
  };
  return capturedInitialRoute;
}

export function getWebBasePath(win = typeof window !== 'undefined' ? window : undefined) {
  const route = initWebRouteCapture(win);
  return route.basePath || '';
}

export function syncWebSectionUrl(
  section,
  { replace = false, search, hash } = {},
  win = typeof window !== 'undefined' ? window : undefined
) {
  if (!isWebBrowserRoutingEnabled(win) || !win.history) return;
  const route = initWebRouteCapture(win);
  const canonical = normalizeSectionName(section);
  if (!canonical) return;

  const targetPath = buildSectionUrl({ basePath: route.basePath, section: canonical });
  const currentPath = win.location.pathname.endsWith('/')
    ? win.location.pathname
    : `${win.location.pathname}/`;
  const targetUrl = buildSectionUrl({
    basePath: route.basePath,
    section: canonical,
    search: search !== undefined ? search : win.location.search,
    hash: hash !== undefined ? hash : win.location.hash,
  });

  if (win.document) {
    win.document.title = `${canonical} — TimendeX`;
  }

  if (replace) {
    win.history.replaceState({ section: canonical }, '', targetUrl);
  } else if (currentPath !== targetPath) {
    win.history.pushState({ section: canonical }, '', targetUrl);
  }
}
