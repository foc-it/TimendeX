# TimendeX Architecture

TimendeX is a unified multi-platform attendance, people, leave, and payroll workspace built by **Foc-It** (`azmee7`). A single core web application (`src/`) runs across Web, Windows Desktop (Tauri 2 + optional Electron wrapper), and Android (Capacitor), paired with Firebase backend services (`functions/`) and a dedicated Showcase & Downloads portal (`site/`).

---

## 1. Platform & Bundle Separation

```
G:\TimendeX\v1.0.0\
├── src/ + public/ + index.html   ──▶ dist/         (Live Web App; base: './')
│                                       ├── Tauri 2 Windows Installer (.exe)
│                                       ├── Electron Desktop Wrapper (.exe)
│                                       ├── Capacitor Android APK (.apk)
│                                       ├── Vercel / Firebase Hosting Web App
│                                       └── GitHub Pages Live App (/Dashboard/)
│
└── site/                         ──▶ site/dist/    (Showcase, Downloads, Projects)
                                        └── GitHub Pages Root (/)
```

- **Native Containers (`src-tauri/`, `android/`, `electron/`):** Package `dist/` directly (`base: './'`), launching straight into TimendeX authentication or workspace with zero marketing intro or landing screen.
- **Showcase Site (`site/`):** Independent React 19 + TypeScript + Vite application (`HashRouter`) providing product showcase modules, interactive Kiosk widget preview, direct GitHub release downloads (`/#/downloads`), and studio projects (`/#/projects`).
- **Unified Pages Assembly (`scripts/build-pages.mjs`):** Combines `site/dist/` at `_pages_dist/` root and `dist/` at `_pages_dist/Dashboard/`, pre-rendering HTTP-200 entry HTML pages for all ten dashboard sections under `_pages_dist/Dashboard/<Section>/index.html`.

---

## 2. Multi-Route Web App Routing & Asset Resolution

### Static Asset Safety (`<base>`)
- All HTML/JS asset references in `index.html` and `src/ui.js` use relative `./` paths (`./icon.svg`, `./focit.png`, `./azmee7.png`) paired with Vite `base: './'`.
- During `npm run build:pages`:
  - `_pages_dist/Dashboard/index.html` receives `<base href="./">` inside `<head>` so SPA `history.pushState` transitions never break relative asset lookups or service-worker (`./sw.js`) paths.
  - `_pages_dist/Dashboard/<Section>/index.html` receives `<base href="../">` inside `<head>` so deep-linked entry pages resolve `./assets/*`, `./icon.svg`, and `./sw.js` back to `/Dashboard/`.
- `_pages_dist/404.html` normalizes mixed-case/lowercase routes (e.g., `/dashboard/attendance`, `/downloads`, `/projects`) and redirects cleanly while preserving repository subpaths (`/timendex/...`) and query strings.

### Runtime URL Router (`src/web-routing.js`)
- `isWebBrowserRoutingEnabled()` activates path-based routing **only** when running over `http:`/`https:` outside Tauri (`__TAURI__`, `__TAURI_INTERNALS__`), Capacitor native (`Capacitor.isNativePlatform()`), and Electron (`Electron/` user-agent).
- `initWebRouteCapture()` parses the initial section from `window.location.pathname` on boot in `src/main.js` before splash rendering or `onAuthStateChanged`.
- After workspace membership loads, `resolveSectionForRole()` validates the requested section against the signed-in role (`owner`/`admin`, `employee`, or `coordinator`/`operator`) and syncs canonical URLs via `history.replaceState` / `history.pushState` and `popstate` listeners.

---

## 3. Role-Based Workspace Modes

| Role | Allowed Sections | Capabilities |
|---|---|---|
| `owner` / `admin` | `Overview`, `Employees`, `Attendance`, `Leave`, `Payroll`, `Reports`, `Settings`, `Profile` | Multi-company workspaces, QR & 10-min codes, employee directory, leave approval, payroll calculation/locking/payment, Excel/PDF exports, PC widget layout customization |
| `employee` | `Dashboard`, `Leave`, `Scan`, `Attendance`, `Profile` | Today status, ML Kit / camera QR scan, 8-digit code check-in, leave requests, monthly logs, payslip PDF, PC widget layout customization |
| `coordinator` / `operator` | `Overview`, `Profile` | QR Kiosk direct employee check-in/check-out, 10-min code, today roster, read-only kiosk profile (name + linked email), PC widget layout customization |

---

## 4. Data & Security Model (`functions/`, `firestore.rules`)

- **Multi-Tenant Isolation:** Every workspace lives under `companies/{companyId}` with nested `members`, `membersByEmail`, `employeeCodes`, `invitations`, `private`, `attendance`, `attendanceCorrections`, `leaveRequests`, `payroll`, `salaryAdjustments`, and `auditLogs`.
- **Default-Deny Firestore Rules (`firestore.rules`):** Client direct writes are blocked across protected collections; mutations execute through Firebase Cloud Functions (`functions/index.js`) or client-service validation guarded by tenant membership and role checks.
- **Persistent QR & Invitations:** Persistent company QR tokens and 16-character 7-day invitation codes are stored hashed server-side (`crypto`).
- **Timekeeping (`src/time.js`, `functions/payroll.js`):** All workday date keys, grace periods, late/early minutes, and overtime calculations normalize to `Asia/Kolkata`.

---

## 5. CI/CD Pipelines (`.github/workflows/`)

- **`deploy.yml`:** Triggers on pushes to `main`. Installs root & `site/` dependencies, runs `node --test`, builds `_pages_dist` (`npm run build:pages`), and deploys to GitHub Pages.
- **`release.yml`:** Triggers on tags matching `v*` (or manual dispatch). Runs two parallel jobs—`windows-latest` (Rust/Tauri NSIS installer `TimendeX_<version>_x64-setup.exe`) and `ubuntu-latest` (Java 21 + Android SDK + Capacitor Gradle release APK `TimendeX_<version>.apk` signed via environment keystore secrets)—then publishes both binaries to GitHub Releases.
