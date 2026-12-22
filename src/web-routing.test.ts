import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEB_SECTIONS,
  buildSectionUrl,
  isWebBrowserRoutingEnabled,
  normalizeSectionName,
  parseWebRoute,
  resolveSectionForRole,
} from './web-routing.ts';

test('parseWebRoute extracts basePath and canonical section from subpath URLs', () => {
  assert.deepEqual(parseWebRoute('/timendex/Dashboard/attendance/', { baseHref: '../' }), {
    section: 'Attendance',
    basePath: '/timendex/Dashboard',
  });
  assert.deepEqual(parseWebRoute('/timendex/Dashboard/Dashboard/', { baseHref: '../' }), {
    section: 'Dashboard',
    basePath: '/timendex/Dashboard',
  });
  assert.deepEqual(parseWebRoute('/Dashboard/Payroll/index.html', { baseHref: '../' }), {
    section: 'Payroll',
    basePath: '/Dashboard',
  });
  assert.deepEqual(parseWebRoute('/timendex/Dashboard/', { baseHref: './' }), {
    section: null,
    basePath: '/timendex/Dashboard',
  });
  assert.deepEqual(parseWebRoute('/Dashboard/'), {
    section: null,
    basePath: '/Dashboard',
  });
  assert.deepEqual(parseWebRoute('/'), {
    section: null,
    basePath: '',
  });
});

test('normalizeSectionName handles mixed case and rejects unknown paths', () => {
  assert.equal(normalizeSectionName('settings'), 'Settings');
  assert.equal(normalizeSectionName('/EMPLOYEES/'), 'Employees');
  assert.equal(normalizeSectionName('unknown-page'), null);
  assert.ok(WEB_SECTIONS.includes('Overview'));
});

test('resolveSectionForRole respects role permissions', () => {
  assert.equal(resolveSectionForRole('Attendance', 'admin'), 'Attendance');
  assert.equal(resolveSectionForRole('Dashboard', 'owner'), 'Overview');
  assert.equal(resolveSectionForRole('Overview', 'employee'), 'Dashboard');
  assert.equal(resolveSectionForRole('Payroll', 'employee'), 'Dashboard');
  assert.equal(resolveSectionForRole('Leave', 'employee'), 'Leave');
  assert.equal(resolveSectionForRole('Payroll', 'coordinator'), 'Overview');
  assert.equal(resolveSectionForRole('Profile', 'operator'), 'Profile');
});

test('buildSectionUrl constructs trailing-slash section URLs', () => {
  assert.equal(
    buildSectionUrl({ basePath: '/timendex/Dashboard', section: 'Reports', search: '?q=1' }),
    '/timendex/Dashboard/Reports/?q=1'
  );
  assert.equal(
    buildSectionUrl({ basePath: '', section: 'Leave' }),
    '/Leave/'
  );
});

test('isWebBrowserRoutingEnabled allows http/https browsers and blocks native containers', () => {
  assert.equal(
    isWebBrowserRoutingEnabled({
      location: { protocol: 'https:', hostname: 'foc-it.github.io' },
      navigator: { userAgent: 'Mozilla/5.0' },
    }),
    true
  );
  assert.equal(
    isWebBrowserRoutingEnabled({
      location: { protocol: 'https:', hostname: 'localhost' },
      Capacitor: { isNativePlatform: () => true },
      navigator: { userAgent: 'Mozilla/5.0' },
    }),
    false
  );
  assert.equal(
    isWebBrowserRoutingEnabled({
      location: { protocol: 'http:', hostname: 'tauri.localhost' },
      __TAURI__: {},
      navigator: { userAgent: 'Mozilla/5.0' },
    }),
    false
  );
  assert.equal(
    isWebBrowserRoutingEnabled({
      location: { protocol: 'http:', hostname: 'localhost' },
      navigator: { userAgent: 'Mozilla/5.0 Electron/45.2.2' },
    }),
    false
  );
});
