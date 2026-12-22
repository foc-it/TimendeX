<p align="center">
  <img src="./public/icon.png" alt="TimendeX Logo" width="96" height="96" />
</p>

<h1 align="center">TimendeX</h1>

<p align="center">
  <strong>Multi-company attendance, people, leave, and payroll management by Foc-It (`azmee7`).</strong><br />
  Live Showcase, Web App, Windows Desktop (Tauri 2), and Android App (Capacitor) from one unified repository.
</p>

<p align="center">
  <a href="https://foc-it.github.io/timendex/">Showcase Website</a> ·
  <a href="https://foc-it.github.io/timendex/Dashboard/">Open Live Web App</a> ·
  <a href="https://foc-it.github.io/timendex/#/downloads">Downloads (.exe / .apk)</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

---

## Preview & Entry Points

| Surface | Live / Artifact Path | Description |
|---|---|---|
| **Showcase & About** | [`https://foc-it.github.io/timendex/`](https://foc-it.github.io/timendex/) | React + TypeScript showcase, module previews, interactive Kiosk layout demo |
| **Downloads Portal** | [`https://foc-it.github.io/timendex/#/downloads`](https://foc-it.github.io/timendex/#/downloads) | Direct latest GitHub Release downloads for Windows (`.exe`) and Android (`.apk`) |
| **Live Web App** | [`https://foc-it.github.io/timendex/Dashboard/`](https://foc-it.github.io/timendex/Dashboard/) | Full multi-tenant Firebase app with deep-linked dashboard section URLs |
| **Other Projects** | [`https://foc-it.github.io/timendex/#/projects`](https://foc-it.github.io/timendex/#/projects) | Companion studio work by Foc-It (including FocusPulse) |

> **Preview Assets:** Application artwork and icons reside in [`public/icon.png`](./public/icon.png), [`public/icon.svg`](./public/icon.svg), and [`site/public/assets/`](./site/public/assets/). Live UI previews of every module are rendered interactively on the Showcase page.

---

## Overview

| Field | Details |
|---|---|
| **Project Name** | TimendeX (`v1.0.0`) |
| **Organization / Author** | [Foc-It](https://github.com/foc-it) · Built by [azmee7 (Azmi)](https://github.com/azmee7) |
| **Platforms** | Web (GitHub Pages / Vercel / Firebase Hosting), Windows x64 (`Tauri 2` NSIS `.exe` & `Electron` wrapper), Android (`Capacitor 7` `.apk`) |
| **Frontend Stack** | Vanilla ES Modules + Vite 7 (`src/`), React 19 + TypeScript + Tailwind CSS v4 + Motion (`site/`) |
| **Backend & Security** | Firebase Auth, Cloud Firestore (`firestore.rules`), Cloud Functions Node 22 (`functions/`), App Check |
| **Timezone Standard** | `Asia/Kolkata` for workday keys, grace periods, late/early tracking, and overtime |
| **License** | MIT ([`LICENSE`](./LICENSE)) |

---

## Programming Language Distribution

Measured directly across tracked source, styling, markup, native host, and configuration files (`1,048,443` bytes total; excluding `node_modules/`, build outputs, lockfiles, and binary assets):

| Language | Bytes | Share | Primary Modules |
|---|---:|---:|---|
| **JavaScript** | 564,609 B | 53.85% | Core Web App (`src/`), Firebase Cloud Functions (`functions/`), Pages Builder (`scripts/`), Electron host (`electron/`) |
| **TypeScript** | 218,192 B | 20.81% | Official Showcase & Downloads React website (`site/src/`) |
| **Other** (Rust, JSON, XML, MD, YAML, Rules, Gradle) | 170,929 B | 16.30% | Tauri 2 Rust host (`src-tauri/src/`), manifests, CI workflows, Firestore rules, documentation |
| **CSS** | 88,473 B | 8.44% | Core app styling (`src/style.css`), showcase animations & theme styles (`site/src/`) |
| **Kotlin** | 3,865 B | 0.37% | Android Capacitor `MainActivity.kt` (`android/app/src/main/java/`) |
| **HTML** | 2,375 B | 0.23% | App entry (`index.html`), Showcase entry (`site/index.html`) |
| **Swift** | 0 B | 0.00% | Reserved for future iOS Capacitor target (not currently configured) |

---

## Repository Structure

```text
timendex/
├── .github/
│   └── workflows/
│       ├── deploy.yml              # Build _pages_dist & deploy to GitHub Pages on push to main
│       └── release.yml             # Build Windows .exe + Android .apk & publish GitHub Release on v*
├── android/                        # Capacitor 7 Android project (Kotlin host, ML Kit QR, Play Integrity)
├── build/                          # Electron icons and Windows packaging assets
├── docs/
│   └── ARCHITECTURE.md             # Platform separation, section routing, security & CI/CD details
├── electron/
│   └── main.cjs                    # Sandboxed loopback Electron desktop wrapper
├── functions/                      # Firebase Cloud Functions (Node.js 22): invites, payroll, QR, audit
├── public/                         # Shared static icons and studio avatars (./icon.svg, ./focit.png, ./azmee7.png)
├── scripts/
│   └── build-pages.mjs             # Assembles unified _pages_dist/ (Showcase + /Dashboard/ + deep links + 404)
├── site/                           # Dedicated React + TypeScript Showcase, Downloads & Studio Projects site
│   ├── public/assets/              # Showcase favicon and logo artwork
│   └── src/                        # Components, interactive Kiosk board, pages (/, /#/downloads, /#/projects)
├── src/                            # Live TimendeX Web/Desktop/Mobile application modules & unit tests
│   ├── main.js                     # Boot sequence, initial web route capture & Firebase auth observer
│   ├── web-routing.js              # Browser-only URL section routing, role validation & popstate sync
│   ├── ui.js                       # Admin, Employee & QR Kiosk views, PC widget layout engine, exports
│   ├── client-service.js           # Tenant-scoped Firestore service layer & client callables
│   ├── firebase.js                 # Firebase Web/App Check client initialization
│   ├── payroll.js                  # Salary calculation engine & tests
│   └── time.js                     # Asia/Kolkata attendance date/duration math & tests
├── src-tauri/                      # Tauri 2 native Rust desktop wrapper and NSIS installer config
├── .env.example                    # Template for VITE_FIREBASE_* environment variables
├── .firebaserc                     # Default Firebase project alias (timendex)
├── capacitor.config.json           # Capacitor identity (com.focit.shoppulse) & webDir (dist)
├── firebase.json                   # Hosting, Functions, Firestore rules/indexes, and emulator config
├── firestore.indexes.json          # Firestore composite indexes
├── firestore.rules                 # Default-deny tenant-isolated Firestore security rules
├── index.html                      # Live Web App HTML entry
├── LICENSE                         # MIT License
├── package.json                    # Root scripts, dependencies, and Electron builder config
├── README.md                       # Project documentation
├── THIRD_PARTY_NOTICES.md          # Open-source license attributions
├── vercel.json                     # Vercel web deployment rewrites for dist/
└── vite.config.js                  # Root Vite config (base: './', outputs dist/)
```

### Directory Responsibilities

| Directory | Responsibility |
|---|---|
| `src/` | Core TimendeX web & native application UI, state, time/payroll logic, Firebase client, and section router |
| `site/` | Independent React + TypeScript marketing Showcase, Releases downloader, and Foc-It Projects portal |
| `scripts/` | Build automation (`build-pages.mjs`) combining `site/dist/` and `dist/` into `_pages_dist/` |
| `functions/` | Trusted Node.js 22 Firebase Cloud Functions validating company membership, QR tokens, invites, and payroll |
| `src-tauri/` | Tauri 2 Rust host packaging `dist/` directly into the Windows x64 NSIS installer |
| `android/` | Capacitor Android native Kotlin wrapper packaging `dist/` with ML Kit barcode scanning & splash assets |
| `electron/` | Optional Electron loopback desktop runtime for `dist/` |
| `docs/` | Technical architecture specification and platform layout diagrams |
| `.github/workflows/` | Automated GitHub Pages deployment (`deploy.yml`) and multi-platform release builds (`release.yml`) |

---

## Development & Build Commands

### 1. Local Setup

```powershell
npm install
npm --prefix site install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
# Populate VITE_FIREBASE_* keys in .env.local
```

### 2. Core Commands & Build Outputs

| Command | Action | Output Path |
|---|---|---|
| `npm run dev` | Start Vite dev server for the Live App (`:5173` / `:3000`) | Local dev server |
| `npm run test` | Run unit tests (`auth-validation`, `payroll`, `time`, `web-routing`) | Console test report (`11` tests) |
| `npm --prefix functions test` | Run Cloud Functions unit tests | Console test report |
| `npm run build` | Build Live Web App with `base: './'` (used by Tauri/Android/Electron) | `dist/` |
| `npm run build:site` | Typecheck (`tsc -b`) and build Showcase site | `site/dist/` |
| `npm run build:pages` | Build `dist/` + `site/dist/` and assemble multi-route GitHub Pages bundle | `_pages_dist/` |
| `npx @tauri-apps/cli build` | Build Tauri 2 Windows desktop executable & NSIS installer | `src-tauri/target/release/bundle/nsis/` |
| `npm run desktop:build` | Build Electron Windows x64 NSIS installer (alternative wrapper) | `release/windows/` |
| `npm run cap:sync` | Sync `dist/` into Capacitor Android native assets | `android/app/src/main/assets/public/` |
| `npm run android:release` | Sync Capacitor + compile Android Gradle release APK | `android/app/build/outputs/apk/release/` |
| `firebase deploy` | Deploy Firestore rules, indexes, Cloud Functions, and Hosting | Firebase Project `timendex` |

---

## Web URL Routing

TimendeX separates the Showcase site from the Live App without affecting native builds (`Tauri`, `Android`, `Electron` ignore browser path routing and boot straight into `dist/`):

| URL Path (GitHub Pages) | Rendered Surface | HTML `<base>` / Behavior |
|---|---|---|
| `/` | Showcase Home (`site/dist/`) | Overview, feature previews, interactive Kiosk widget demo |
| `/#/downloads` | Downloads Page (`site/dist/`) | Live GitHub Releases installer links (`.exe`, `.apk`) + Web App launcher |
| `/#/projects` | Studio Projects (`site/dist/`) | Companion Foc-It projects |
| `/Dashboard/` | Live Web App (`dist/`) | `<base href="./">` injected so `pushState` preserves `./assets/*` & `./sw.js` |
| `/Dashboard/Overview/` | Admin / Kiosk Overview | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Dashboard/` | Employee Home Dashboard | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Employees/` | Employee Directory & Onboarding | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Attendance/` | Attendance Logs & Corrections | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Leave/` | Leave Requests & Approval Queue | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Payroll/` | Pay Runs, Adjustments & Payslips | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Reports/` | Excel & PDF Reports + Audit Log | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Scan/` | Employee QR / Code Check-In | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Settings/` | Workspace Schedule & QR Controls | HTTP-200 entry (`<base href="../">`) |
| `/Dashboard/Profile/` | Role-Aware User / Kiosk Profile | HTTP-200 entry (`<base href="../">`) |
| `/*` (Unknown / Lowercase) | Smart `404.html` Redirect | Normalizes `/dashboard/<section>`, `/downloads`, `/projects` with `.nojekyll` |

---

## Key Features

- **Multi-Company Workspaces:** Isolated Firestore workspaces per company (`companies/{companyId}`), company switcher, and one-time 7-day hashed email invitation codes.
- **QR Kiosk & Attendance Capture:** Persistent company attendance QR, Android ML Kit & browser camera scanning, 8-digit rotating 10-minute attendance codes, plus **QR Kiosk Direct Check-In/Out** with read-only Kiosk profiles.
- **Customizable PC Workspace Layouts:** Role-specific drag/reorder/add/hide dashboard widgets saved per user profile on PC (`isPcPlatform()`).
- **Timekeeping (`Asia/Kolkata`):** Automatic working minutes, grace period, late/early tracking, overtime calculation, half-day handling, and audited admin corrections with required reasons.
- **Leave & Payroll Engine:** Paid/unpaid leave requests with overlap checks tied directly into monthly/daily/hourly payroll runs, bonuses/advances, Review -> Approve/Lock -> Mark-Paid lifecycle, and employee PDF payslips.
- **Exports & Audit History:** Formatted Excel (`.xlsx`) and PDF reports for attendance, leave, payroll, and admin audit logs.

---

## Official Links

- **GitHub Repository:** [`https://github.com/foc-it/timendex`](https://github.com/foc-it/timendex)
- **GitHub Pages Portal:** [`https://foc-it.github.io/timendex/`](https://foc-it.github.io/timendex/)
- **Live Web App:** [`https://foc-it.github.io/timendex/Dashboard/`](https://foc-it.github.io/timendex/Dashboard/)
- **Latest Releases:** [`https://github.com/foc-it/timendex/releases/latest`](https://github.com/foc-it/timendex/releases/latest)
- **Organization:** [`https://github.com/foc-it`](https://github.com/foc-it)
- **Author:** [`https://github.com/azmee7`](https://github.com/azmee7)
- **Contact:** `info.focit@gmail.com`

---

## GitHub Metadata & Topics

- **Suggested Description:** `Multi-company attendance, people, leave, and payroll workspace for Web, Windows (Tauri 2), and Android (Capacitor) — built with Vite, TypeScript, and Firebase.`
- **Suggested Topics:** `timendex`, `attendance-management`, `payroll`, `leave-management`, `qr-attendance`, `tauri`, `capacitor`, `firebase`, `vite`, `typescript`, `foc-it`

---

## CI/CD Workflows

| Workflow | Trigger | Pipeline & Required Secrets |
|---|---|---|
| [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) | Push to `main` / manual | Installs root + `site/` deps, runs `npm test`, runs `npm run build:pages`, deploys `_pages_dist/` to GitHub Pages. Uses optional `VITE_FIREBASE_*` repo secrets. |
| [`.github/workflows/release.yml`](./.github/workflows/release.yml) | Tag `v*` / manual | Builds Tauri x64 NSIS `.exe` (`windows-latest`) & Capacitor release `.apk` (`ubuntu-latest`), attaches `TimendeX_<version>_x64-setup.exe` & `TimendeX_<version>.apk` to the GitHub Release. Supports `ANDROID_KEYSTORE_BASE64`, `TIMEPLUS_KEYSTORE_PASSWORD`, `TIMEPLUS_KEY_ALIAS`, `TIMEPLUS_KEY_PASSWORD` (and `VITE_FIREBASE_*`). |

---

## License & Notices

- Licensed under the **MIT License** — see [`LICENSE`](./LICENSE).
- Third-party library attributions are documented in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
- See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for security boundaries, Firestore isolation, and platform build notes.
