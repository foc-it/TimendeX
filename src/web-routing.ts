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
] as const;

export type WebSection = (typeof WEB_SECTIONS)[number];

const SECTION_LOOKUP = new Map<string, WebSection>(
  WEB_SECTIONS.map((section) => [section.toLowerCase(), section])
);

const ROLE_ALLOWED_SECTIONS: Record<'employee' | 'kiosk' | 'admin', Set<WebSection>> = {
  employee: new Set(['Dashboard', 'Leave', 'Scan', 'Attendance', 'Profile']),
  kiosk: new Set(['Overview', 'Profile']),
  admin: new Set(['Overview', 'Employees', 'Attendance', 'Leave', 'Payroll', 'Reports', 'Settings', 'Profile']),
};

export interface WindowLike {
  location?: { protocol?: string; hostname?: string; pathname?: string; search?: string; hash?: string };
  navigator?: { userAgent?: string };
  document?: { querySelector?: (sel: string) => Element | null; title?: string };
  history?: { replaceState?: (data: unknown, unused: string, url?: string | URL | null) => void; pushState?: (data: unknown, unused: string, url?: string | URL | null) => void };
  __TAURI__?: unknown;
  __TAURI_INTERNALS__?: unknown;
  Capacitor?: { isNativePlatform?: () => boolean };
}

export function isWebBrowserRoutingEnabled(win: WindowLike | undefined = typeof window !== 'undefined' ? window : undefined): boolean {
  if (!win || !win.location) return false;
  const protocol = String(win.location.protocol || '').toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') return false;
  if (win.__TAURI__ || win.__TAURI_INTERNALS__ || win.location.hostname === 'tauri.localhost') return false;
  if (win.Capacitor?.isNativePlatform?.()) return false;
  const ua = String(win.navigator?.userAgent || '');
  if (/\bElectron\//i.test(ua)) return false;
  return true;
}

export function normalizeSectionName(raw: string | null | undefined): WebSection | null {
  const cleaned = String(raw || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  return SECTION_LOOKUP.get(cleaned) || null;
}

export function parseWebRoute(
  pathname: string | undefined,
  { baseHref = null }: { baseHref?: string | null } = {}
): { section: WebSection | null; basePath: string } {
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

export function resolveSectionForRole(requestedSection: string | null | undefined, role?: string | null): WebSection {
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

export function buildSectionUrl({
  basePath = '',
  section,
  search = '',
  hash = '',
}: {
  basePath?: string;
  section?: string | null;
  search?: string;
  hash?: string;
}): string {
  const cleanBase = String(basePath || '').replace(/\/+$/, '');
  const canonical = normalizeSectionName(section);
  if (!canonical) {
    return `${cleanBase || '/'}${search || ''}${hash || ''}`;
  }
  return `${cleanBase}/${canonical}/${search || ''}${hash || ''}`;
}

let capturedInitialRoute: { enabled: boolean; basePath: string; initialSection: WebSection | null } | null = null;

export function initWebRouteCapture(win: WindowLike | undefined = typeof window !== 'undefined' ? window : undefined) {
  if (capturedInitialRoute) return capturedInitialRoute;
  if (!isWebBrowserRoutingEnabled(win)) {
    capturedInitialRoute = { enabled: false, basePath: '', initialSection: null };
    return capturedInitialRoute;
  }
  const baseEl = win?.document?.querySelector?.('base');
  const baseHref = baseEl?.getAttribute?.('href') || null;
  const parsed = parseWebRoute(win?.location?.pathname, { baseHref });
  capturedInitialRoute = {
    enabled: true,
    basePath: parsed.basePath,
    initialSection: parsed.section,
  };
  return capturedInitialRoute;
}

export function getWebBasePath(win: WindowLike | undefined = typeof window !== 'undefined' ? window : undefined): string {
  const route = initWebRouteCapture(win);
  return route.basePath || '';
}

export function syncWebSectionUrl(
  section: string,
  { replace = false, search, hash }: { replace?: boolean; search?: string; hash?: string } = {},
  win: WindowLike | undefined = typeof window !== 'undefined' ? window : undefined
): void {
  if (!isWebBrowserRoutingEnabled(win) || !win?.history || !win.location) return;
  const route = initWebRouteCapture(win);
  const canonical = normalizeSectionName(section);
  if (!canonical) return;

  const targetPath = buildSectionUrl({ basePath: route.basePath, section: canonical });
  const currentPathname = win.location.pathname || '/';
  const currentPath = currentPathname.endsWith('/') ? currentPathname : `${currentPathname}/`;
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
    win.history.replaceState?.({ section: canonical }, '', targetUrl);
  } else if (currentPath !== targetPath) {
    win.history.pushState?.({ section: canonical }, '', targetUrl);
  }
}
