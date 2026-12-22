import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const SITE_DIST_DIR = path.join(ROOT_DIR, 'site', 'dist');
const PAGES_DIST_DIR = path.join(ROOT_DIR, '_pages_dist');

const PAGES_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://api.github.com; object-src 'none'; base-uri 'self';";

function run(command, cwd = ROOT_DIR) {
  console.log(`> ${command}`);
  execSync(command, { cwd, stdio: 'inherit' });
}

function injectHeadCsp(html) {
  const withoutBase = html.replace(/<base\s+[^>]*>/gi, '');
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${PAGES_CSP}" />`;
  return withoutBase.replace(/<head([^>]*)>/i, `<head$1>\n    ${cspMeta}`);
}

function buildSmart404Html() {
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
        var path = window.location.pathname || '/';
        var search = window.location.search || '';
        var segments = path.split('/').filter(Boolean);

        // Preserve GitHub Pages repository prefix (e.g. /timendex) when present
        var prefix = '';
        var knownTop = { downloads: true, download: true, projects: true, dashboard: true };
        if (segments.length > 0 && !knownTop[segments[0].toLowerCase()]) {
          prefix = '/' + segments[0];
          segments = segments.slice(1);
        }

        var first = (segments[0] || '').toLowerCase();
        var target = (prefix || '') + '/';

        if (first === 'downloads' || first === 'download' || first === 'dashboard') {
          target = (prefix || '') + '/#/downloads' + search;
        } else if (first === 'projects') {
          target = (prefix || '') + '/#/projects' + search;
        }

        target = '/' + target.replace(/^\\/+/, '');
        window.location.replace(target);
      })();
    </script>
  </head>
  <body>
    <p>Redirecting to TimendeX Showcase…</p>
  </body>
</html>
`;
}

function assemblePages() {
  if (!fs.existsSync(path.join(SITE_DIST_DIR, 'index.html'))) {
    throw new Error('Showcase site/dist/index.html is missing. Run npm run build:site first.');
  }

  fs.rmSync(PAGES_DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(PAGES_DIST_DIR, { recursive: true });

  // Showcase-only public web bundle (Windows .exe & Android .apk downloads; no live web app hosted)
  fs.cpSync(SITE_DIST_DIR, PAGES_DIST_DIR, { recursive: true });
  const siteIndexHtml = fs.readFileSync(path.join(SITE_DIST_DIR, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(PAGES_DIST_DIR, 'index.html'), injectHeadCsp(siteIndexHtml), 'utf8');

  fs.writeFileSync(path.join(PAGES_DIST_DIR, '404.html'), buildSmart404Html(), 'utf8');
  fs.writeFileSync(path.join(PAGES_DIST_DIR, '.nojekyll'), '', 'utf8');

  console.log('Assembled showcase-only _pages_dist cleanly.');
}

const skipBuild = process.argv.includes('--skip-build');
if (!skipBuild) {
  run('npm run build:site', ROOT_DIR);
}
assemblePages();
