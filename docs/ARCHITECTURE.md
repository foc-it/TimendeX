# TimendeX Architecture

TimendeX is a multi-platform attendance, people, leave, and payroll workspace built by **Foc-It** (`azmee7`). The application runs natively on **Windows Desktop** (Tauri 2 `.exe`, plus optional Electron wrapper) and **Android** (Capacitor `.apk`) powered by Firebase backend services (`functions/`), while the public website (`site/`) is **strictly a Showcase & Downloads portal** instructing users to install the `.exe` or `.apk`.

---

## 1. Platform & Bundle Separation

```
G:\TimendeX\v1.0.0\
├── src/ + public/ + index.html   ──▶ dist/         (Core App Bundle; base: './')
│                                       ├── Tauri 2 Windows Installer (.exe)
│                                       ├── Electron Desktop Wrapper (.exe)
│                                       └── Capacitor Android APK (.apk)
│
└── site/                         ──▶ site/dist/    (Official Showcase & Downloads Only)
                                        └── _pages_dist/  (GitHub Pages / Vercel)
                                            ├── /              Showcase & Previews
                                            ├── /#/downloads   Windows (.exe) & Android (.apk)
                                            └── /#/projects    Other Foc-It Projects
```

- **Native Applications (`src-tauri/`, `android/`, `electron/`):** Package `dist/` directly (`base: './'`), launching straight into TimendeX authentication or workspace with zero marketing intro screen.
- **Public Web Portal (`site/` -> `_pages_dist/`):** Dedicated React 19 + TypeScript + Vite Showcase (`HashRouter`) providing module previews, interactive Kiosk widget layout demo, direct GitHub Release installer downloads (`/#/downloads`), and studio projects (`/#/projects`). No live dashboard is hosted on the public web.
- **Pages Assembly (`scripts/build-pages.mjs`):** Builds `site/dist/` into `_pages_dist/`, injects strict CSP `<meta>` headers, writes `_pages_dist/.nojekyll`, and creates `_pages_dist/404.html` redirecting `/downloads`, `/dashboard*`, or `/projects` paths back into the Showcase routes.

---

## 2. Security & Transport Controls

- **Firestore Security Rules (`firestore.rules`):** Default-deny multi-tenant isolation under `companies/{companyId}`. Blocks unauthenticated listing on `invitationCodes`, validates role parity on invite acceptance (`role == inviteDoc.data.role`), isolates `members`, `payroll`, `salaryAdjustments`, `leaveRequests`, `attendance`, `attendanceCorrections`, and `auditLogs` per workspace and role, and restricts member self-updates strictly to `name`, `updatedAt`, and `pcDashboardLayouts`.
- **Content Security Policy (CSP):** Strict `script-src` without `'unsafe-eval'` or `'unsafe-inline'` scripts across [tauri.conf.json](file:///g:/TimendeX/v1.0.0/src-tauri/tauri.conf.json), [electron/main.cjs](file:///g:/TimendeX/v1.0.0/electron/main.cjs), [firebase.json](file:///g:/TimendeX/v1.0.0/firebase.json), [vercel.json](file:///g:/TimendeX/v1.0.0/vercel.json), and [build-pages.mjs](file:///g:/TimendeX/v1.0.0/scripts/build-pages.mjs). Inline event attributes (`onerror=`, etc.) are eliminated in favor of explicit DOM listeners.
- **Native File & Network Hardening:**
  - Rust (`src-tauri/src/lib.rs`) and Android Kotlin (`MainActivity.kt`) sanitize filenames against path traversal (`../`), restrict extensions, and enforce size limits.
  - `AndroidManifest.xml` disables `allowBackup` and global `usesCleartextTraffic`; `network_security_config.xml` trusts system CAs only.
- **Client-Service & UI Protection (`src/client-service.js`, `src/ui.js`):** Role verification (`requireCompanyRole`) guards admin/kiosk/payroll operations, `showToast` and HTML templates escape user strings via `esc()`, Excel exports neutralize formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`), `doSignOut()` clears in-memory workspace state and per-user scratchpad cache, and `loadCompanies()` blocks inactive memberships.

---

## 3. Role-Based Application Views

| Role | Sections | Capabilities |
|---|---|---|
| `owner` / `admin` | `Overview`, `Employees`, `Attendance`, `Leave`, `Payroll`, `Reports`, `Settings`, `Profile` | Multi-company workspaces, QR & 10-min codes, employee directory, leave approval, payroll calculation/locking/payment, Excel/PDF exports, PC widget layout customization |
| `employee` | `Dashboard`, `Leave`, `Scan`, `Attendance`, `Profile` | Today status, ML Kit / camera QR scan, 8-digit code check-in, leave requests, monthly logs, payslip PDF, PC widget layout customization |
| `coordinator` / `operator` | `Overview`, `Profile` | QR Kiosk direct employee check-in/check-out, 10-min code, today roster, read-only kiosk profile (name + linked email), PC widget layout customization |

---

## 4. CI/CD Pipelines (`.github/workflows/`)

- **`deploy.yml`:** Triggers on pushes to `main`. Installs dependencies, runs `npm test` and `npm run build` (verification), builds showcase-only `_pages_dist/` (`npm run build:pages`), and deploys to GitHub Pages.
- **`release.yml`:** Triggers on tags matching `v*` (or manual dispatch). Compiles Windows x64 NSIS `.exe` (`windows-latest` via Tauri 2) and Android `.apk` (`ubuntu-latest` via Java 21 + Android SDK + Capacitor, signed via keystore secrets), then publishes both binaries to GitHub Releases.
