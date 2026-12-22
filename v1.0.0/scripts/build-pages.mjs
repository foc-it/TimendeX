import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const APP_DIST_DIR = path.join(ROOT_DIR, 'dist');
const SITE_DIST_DIR = path.join(ROOT_DIR, 'site', 'dist');
const PAGES_DIST_DIR = path.join(ROOT_DIR, '_pages_dist');
const DASHBOARD_DIR = path.join(PAGES_DIST_DIR, 'Dashboard');

export const DASHBOARD_SECTIONS = [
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

function run(command, cwd = ROOT_DIR) {
  console.log(`> ${command}`);
  execSync(command, { cwd, stdio: 'inherit' });
}

const PAGES_CSP = "default-src 'self'; script-src 'self' https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.cloudfunctions.net https://*.firebaseapp.com https://firebaseinstallations.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.github.com wss://*.firebaseio.com; frame-src 'self' https://www.google.com/recaptcha/ https://recaptcha.google.com/ https://*.firebaseapp.com; object-src 'none'; base-uri 'self';";

function injectHeadBase(html, baseHref, sectionTitle = null) {
  let updated = html.replace(/<base\s+[^>]*>/gi, '');
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${PAGES_CSP}" />`;
  const baseTag = baseHref ? `\n    <base href="${baseHref}" />` : '';
  updated = updated.replace(/<head([^>]*)>/i, `<head$1>${baseTag}\n    ${cspMeta}`);
  if (sectionTitle) {
    updated = updated.replace(/<title>[^<]*<\/title>/i, `<title>${sectionTitle} — TimendeX</title>`);
  }
  return updated;
}

function buildSmart404Html() {
  const sectionsJson = JSON.stringify(DASHBOARD_SECTIONS);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Redirecting — TimendeX</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        font-family: system-ui, -apple-system, sans-serif;
        background: #09100e;
        color: #e2e8f0;
      }
      p { font-size: 14px; opacity: 0.85; }
    </style>
    <script>
      (function () {
        var sections = ${sectionsJson};
        var sectionMap = {};
        for (var i = 0; i < sections.length; i++) {
          sectionMap[sections[i].toLowerCase()] = sections[i];
        }

        var path = window.location.pathname || '/';
        var search = window.location.search || '';
        var hash = window.location.hash || '';
        var segments = path.split('/').filter(Boolean);

        // Preserve GitHub Pages project prefix (e.g. /timendex) when present
        var prefix = '';
        var knownTop = { dashboard: true, downloads: true, download: true, projects: true, attendance: true };
        if (segments.length > 0 && !knownTop[segments[0].toLowerCase()] && !sectionMap[segments[0].toLowerCase()]) {
          prefix = '/' + segments[0];
          segments = segments.slice(1);
        }

        var first = (segments[0] || '').toLowerCase();
        var target = null;

        if (first === 'dashboard') {
          var sub = (segments[1] || '').toLowerCase();
          if (sub && sectionMap[sub]) {
            target = prefix + '/Dashboard/' + sectionMap[sub] + '/' + search + hash;
          } else {
            target = prefix + '/Dashboard/' + search + hash;
          }
        } else if (sectionMap[first]) {
          target = prefix + '/Dashboard/' + sectionMap[first] + '/' + search + hash;
        } else if (first === 'downloads' || first === 'download') {
          target = prefix + '/#/downloads' + search;
        } else if (first === 'projects') {
          target = prefix + '/#/projects' + search;
        } else {
          target = prefix + '/' + search + hash;
        }

        // Never allow protocol-relative (//) or cross-origin redirects.
        if (target) {
          target = '/' + target.replace(/^\\/+/, '');
        }
        if (target && target !== (path + search + hash)) {
          window.location.replace(target);
        } else {
          window.location.replace((prefix || '') + '/');
        }
      })();
    </script>
  </head>
  <body>
    <p>Redirecting to TimendeX…</p>
  </body>
</html>
`;
}

function assemblePages() {
  if (!fs.existsSync(path.join(APP_DIST_DIR, 'index.html'))) {
    throw new Error('Root dist/index.html is missing. Run npm run build first.');
  }
  if (!fs.existsSync(path.join(SITE_DIST_DIR, 'index.html'))) {
    throw new Error('Showcase site/dist/index.html is missing. Run npm run build:site first.');
  }

  fs.rmSync(PAGES_DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(PAGES_DIST_DIR, { recursive: true });

  // 1. Root: Showcase website (site/dist/) with meta CSP
  fs.cpSync(SITE_DIST_DIR, PAGES_DIST_DIR, { recursive: true });
  const siteIndexHtml = fs.readFileSync(path.join(SITE_DIST_DIR, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(PAGES_DIST_DIR, 'index.html'), injectHeadBase(siteIndexHtml, null), 'utf8');

  // 2. Live Web App: _pages_dist/Dashboard/ (dist/) with <base href="./">
  fs.cpSync(APP_DIST_DIR, DASHBOARD_DIR, { recursive: true });
  const appIndexHtml = fs.readFileSync(path.join(APP_DIST_DIR, 'index.html'), 'utf8');
  fs.writeFileSync(
    path.join(DASHBOARD_DIR, 'index.html'),
    injectHeadBase(appIndexHtml, './'),
    'utf8'
  );

  // 3. HTTP-200 Deep-Link Section Entries: _pages_dist/Dashboard/<Section>/index.html with <base href="../">
  for (const section of DASHBOARD_SECTIONS) {
    const sectionDir = path.join(DASHBOARD_DIR, section);
    fs.mkdirSync(sectionDir, { recursive: true });
    fs.writeFileSync(
      path.join(sectionDir, 'index.html'),
      injectHeadBase(appIndexHtml, '../', section),
      'utf8'
    );
  }

  // 4. Smart 404 fallback + .nojekyll
  fs.writeFileSync(path.join(PAGES_DIST_DIR, '404.html'), buildSmart404Html(), 'utf8');
  fs.writeFileSync(path.join(PAGES_DIST_DIR, '.nojekyll'), '', 'utf8');

  console.log(`Assembled _pages_dist cleanly (${DASHBOARD_SECTIONS.length} Dashboard section routes).`);
}

const skipBuild = process.argv.includes('--skip-build');
if (!skipBuild) {
  run('npm run build', ROOT_DIR);
  run('npm run build:site', ROOT_DIR);
}
assemblePages();
