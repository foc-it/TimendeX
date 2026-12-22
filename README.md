<p align="center">
  <img src="./site/public/assets/logo.png" alt="TimendeX Logo" width="96" height="96" />
</p>

<h1 align="center">TimendeX</h1>

<p align="center">
  <strong>Multi-company attendance, people, leave, and payroll workspace by Foc-It (`azmee7`).</strong><br />
  Showcase Website &amp; Direct Release Downloads on Web · Native Desktop (Windows `.exe`) &amp; Mobile (Android `.apk`).
</p>

<p align="center">
  <a href="https://foc-it.github.io/timendex/">Showcase Website</a> ·
  <a href="https://foc-it.github.io/timendex/#/downloads">Download Windows (.exe) &amp; Android (.apk)</a> ·
  <a href="https://foc-it.github.io/timendex/#/projects">Other Projects</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

> **Showcase-Only Web Portal:** The public website (`https://foc-it.github.io/timendex/`) serves **only the official Showcase, About, and Downloads pages**. There is no direct hosted web app on GitHub Pages — to use TimendeX, download and install the **Windows Desktop Installer (`.exe`)** or **Android App (`.apk`)** from the [Downloads page](https://foc-it.github.io/timendex/#/downloads) or [GitHub Releases](https://github.com/foc-it/timendex/releases/latest).

---

## Preview & Entry Points

| Surface | URL / Artifact Path | Description |
|---|---|---|
| **Showcase & Features** | [`https://foc-it.github.io/timendex/`](https://foc-it.github.io/timendex/) | React + TypeScript showcase, interactive UI previews, and Kiosk layout demo |
| **Downloads Portal** | [`https://foc-it.github.io/timendex/#/downloads`](https://foc-it.github.io/timendex/#/downloads) | Direct latest GitHub Release downloads for Windows (`.exe`) and Android (`.apk`) |
| **Studio Projects** | [`https://foc-it.github.io/timendex/#/projects`](https://foc-it.github.io/timendex/#/projects) | Companion studio work by Foc-It (including FocusPulse) |
| **Windows Installer** | [`https://github.com/foc-it/timendex/releases/latest`](https://github.com/foc-it/timendex/releases/latest) | Tauri 2 x64 NSIS desktop installer (`TimendeX_1.0.0_x64-setup.exe`) |
| **Android App** | [`https://github.com/foc-it/timendex/releases/latest`](https://github.com/foc-it/timendex/releases/latest) | Signed Capacitor Android release (`TimendeX_1.0.0.apk`) |

---

## Overview

| Field | Details |
|---|---|
| **Project Name** | TimendeX (`v1.0.0`) |
| **Organization / Author** | [Foc-It](https://github.com/foc-it) · Built by [azmee7 (Azmi)](https://github.com/azmee7) |
| **Install Targets** | Windows x64 (`Tauri 2` NSIS `.exe` & optional `Electron` wrapper), Android (`Capacitor 7` `.apk`) |
| **Public Web Portal** | Showcase & Downloads only (`site/` → `_pages_dist/` on GitHub Pages / Vercel) |
| **Application Stack** | Vanilla ES Modules + Vite 7 (`src/`), React 19 + TypeScript + Tailwind CSS v4 + Motion (`site/`) |
| **Backend & Security** | Firebase Auth, Cloud Firestore (`firestore.rules` deployed on `timendex`), Cloud Functions Node 22 (`functions/`), App Check |
| **Timezone Standard** | `Asia/Kolkata` for workday date keys, grace periods, late/early tracking, and overtime |
| **License** | MIT ([`LICENSE`](./LICENSE)) |

---

## Programming Language Distribution

Measured across tracked source, styling, markup, native host, and configuration files (`1,057,284` bytes total; excluding `node_modules/`, build outputs, generated schemas, lockfiles, and binary assets):

| Language | Bytes | Share | Primary Modules |
|---|---:|---:|---|
| **JavaScript** | 489,676 B | 46.31% | UI Views (`src/ui.js`), Cloud Functions (`functions/`), Pages Builder (`scripts/`), Electron host (`electron/`) |
| **TypeScript** | 327,325 B | 30.96% | Core Service, Payroll, Perf & Native Bridge (`src/*.ts`), Showcase React portal (`site/src/`) |
| **Other** (Rust, JSON, XML, MD, YAML, Rules, Gradle) | 95,806 B | 9.06% | Tauri 2 Rust host (`src-tauri/src/`), manifests, CI workflows, Firestore rules, documentation |
| **CSS** | 89,380 B | 8.45% | Core app styling (`src/style.css`, low-spec perf tier), showcase animations (`site/src/`) |
| **Kotlin** | 52,654 B | 4.98% | Android Capacitor native performance layer, PDF engine, offline SQLite vault & unit tests (`android/app/src/`) |
| **HTML** | 2,443 B | 0.23% | App entry (`index.html`), Showcase entry (`site/index.html`) |
| **Swift** | 0 B | 0.00% | Reserved for future iOS Capacitor target (not currently configured) |

---

## Repository Structure

```text
timendex/
├── .github/
│   └── workflows/
│       ├── deploy.yml              # Run tests, verify app build, assemble _pages_dist Showcase & deploy GitHub Pages
│       └── release.yml             # Build Windows .exe + Android .apk & publish GitHub Release on tag v*
├── android/                        # Capacitor 7 Android project (Kotlin host, ML Kit QR, hardened network config)
├── build/                          # Electron icons and Windows packaging assets
├── docs/
│   └── ARCHITECTURE.md             # Platform separation, security hardening & CI/CD details
├── electron/
│   └── main.cjs                    # Sandboxed loopback Electron wrapper with strict security headers
├── functions/                      # Firebase Cloud Functions (Node.js 22): invites, payroll, QR, audit
├── public/                         # Shared static icons and studio avatars (./icon.png, ./focit.png, ./azmee7.png)
├── scripts/
│   └── build-pages.mjs             # Assembles showcase-only _pages_dist/ (site/dist/ + CSP + 404.html + .nojekyll)
├── site/                           # Dedicated React + TypeScript Showcase, Downloads & Projects portal
│   ├── public/assets/              # Borderless title-bar/navbar PNG (logo.png) and showcase icons
│   └── src/                        # Components, interactive Kiosk board, pages (/, /#/downloads, /#/projects)
├── src/                            # Native-bundled TimendeX application modules & unit tests
│   ├── main.ts                     # App boot, perf-tier setup, validated theme load & Firebase auth
│   ├── perf.ts                     # Low-spec hardware profiler, DPR cap, TTL LRU cache & debouncer
│   ├── native-bridge.ts            # Typed Kotlin AndroidBridge & native PDF/vault/haptics adapter
│   ├── export-lazy.ts              # Strictly lazy-loaded QR, Scanner, jsPDF & ExcelJS chunks
│   ├── types.ts                    # Shared TypeScript domain, payroll, & native bridge contracts
│   ├── web-routing.ts              # URL/role routing helpers (inactive inside Tauri/Android/Electron shells)
│   ├── ui.js                       # Admin, Employee & QR Kiosk views, PC widget layout engine
│   ├── client-service.ts           # Role-verified Firestore service layer & client callables
│   ├── firebase.ts                 # Firebase Web/App Check client initialization
│   ├── payroll.ts                  # Salary calculation engine & tests
│   └── time.ts                     # Asia/Kolkata attendance date/duration math & tests
├── src-tauri/                      # Tauri 2 native Rust desktop wrapper (path-sanitized file IPC, strict CSP)
├── .env.example                    # Template for VITE_FIREBASE_* environment variables
├── .firebaserc                     # Default Firebase project alias (timendex)
├── capacitor.config.json           # Capacitor identity (com.focit.shoppulse) & webDir (dist)
├── firebase.json                   # Hosting security headers, Functions, Firestore rules/indexes, emulators
├── firestore.indexes.json          # Firestore composite indexes
├── firestore.rules                 # Default-deny tenant-isolated Firestore security rules
├── index.html                      # App HTML entry (borderless ./icon.png title-bar icon)
├── LICENSE                         # MIT License
├── package.json                    # Root scripts, dependencies, and Electron builder config
├── README.md                       # Project documentation
├── THIRD_PARTY_NOTICES.md          # Open-source license attributions
├── vercel.json                     # Vercel Showcase-only build & security headers (_pages_dist)
└── vite.config.js                  # Root Vite config (base: './', outputs dist/)
```

### Directory Responsibilities

| Directory | Responsibility |
|---|---|
| `src/` | Core TimendeX application UI, role-guarded Firestore operations, time/payroll math, and unit tests |
| `site/` | Public React + TypeScript Showcase, Downloads (`/#/downloads`), and Other Projects (`/#/projects`) portal |
| `scripts/` | Build automation (`build-pages.mjs`) assembling showcase-only `_pages_dist/` with CSP & smart `404.html` |
| `functions/` | Trusted Node.js 22 Firebase Cloud Functions validating company membership, QR tokens, invites, and payroll |
| `src-tauri/` | Tauri 2 Rust host packaging `dist/` directly into the Windows x64 NSIS installer |
| `android/` | Capacitor Android native Kotlin wrapper packaging `dist/` with ML Kit QR scanning & hardened security |
| `electron/` | Optional sandboxed Electron loopback wrapper for `dist/` |
| `docs/` | Technical architecture specification and security overview |
| `.github/workflows/` | Automated GitHub Pages Showcase deployment (`deploy.yml`) and release binary builds (`release.yml`) |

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
| `npm run dev` | Start Vite dev server for local app development | Local dev server |
| `npm test` | Run unit tests (`auth-validation`, `payroll`, `time`, `web-routing`) | Console test report (`11` tests) |
| `npm run build` | Build app bundle with `base: './'` (bundled into `.exe` and `.apk`) | `dist/` |
| `npm run build:site` | Typecheck (`tsc -b`) and build Showcase site | `site/dist/` |
| `npm run build:pages` | Build Showcase-only GitHub Pages bundle with CSP, `404.html`, and `.nojekyll` | `_pages_dist/` |
| `npx @tauri-apps/cli build` | Build Tauri 2 Windows desktop executable & NSIS installer | `src-tauri/target/release/bundle/nsis/` |
| `npm run desktop:build` | Build Electron Windows x64 NSIS installer (alternative wrapper) | `release/windows/` |
| `npm run cap:sync` | Sync `dist/` into Capacitor Android native assets | `android/app/src/main/assets/public/` |
| `npm run android:release` | Sync Capacitor + compile Android Gradle release APK | `android/app/build/outputs/apk/release/` |
| `firebase deploy --only firestore:rules` | Deploy Firestore security rules to Firebase project `timendex` | Firebase Project `timendex` |

---

## Showcase Web Routes

The public web deployment serves **only the Showcase & Downloads website** (no hosted web dashboard):

| URL Path | Rendered Page | Notes |
|---|---|---|
| `/` | Showcase Home (`site/dist/`) | Interactive feature previews, module explorer & Kiosk widget demo |
| `/#/downloads` | Downloads Page | Live GitHub Releases installer downloads for Windows (`.exe`) and Android (`.apk`) |
| `/#/projects` | Other Projects | Studio projects by Foc-It (FocusPulse) |
| `/*` (Unknown / `/dashboard*`) | Smart `404.html` Redirect | Redirects `/downloads`, `/dashboard*`, and `/projects` cleanly with `.nojekyll` |

---

## Key Features & Security Highlights

- **Multi-Company Workspaces:** Isolated Firestore workspaces (`companies/{companyId}`), company switcher, and one-time 7-day hashed email invitation codes.
- **QR Kiosk & Attendance Capture:** Persistent company attendance QR, Android ML Kit & camera scanning, 8-digit rotating 10-minute attendance codes, plus **QR Kiosk Direct Check-In/Out** with read-only Kiosk profiles.
- **Customizable PC Workspace Layouts:** Role-specific drag/reorder/add/hide dashboard widgets saved per user profile on Windows desktop.
- **Timekeeping (`Asia/Kolkata`), Leave & Payroll:** Working/late/overtime math, overlap-validated leave requests, monthly/daily/hourly payroll engine, Review → Approve → Mark-Paid locking, PDF payslips, Excel (formula-safe) & PDF reports, and audit logs.
- **Defense-in-Depth Security:** Deployed tenant-scoped `firestore.rules`, zero inline HTML event handlers, strict CSP across hosts/builds, path-traversal-hardened native file I/O in Rust and Kotlin, Android `allowBackup="false"` & HTTPS-only network security config, and active-membership guards on session resumption.

---

## Official Links

- **GitHub Repository:** [`https://github.com/foc-it/timendex`](https://github.com/foc-it/timendex)
- **Showcase Website:** [`https://foc-it.github.io/timendex/`](https://foc-it.github.io/timendex/)
- **Direct Downloads:** [`https://foc-it.github.io/timendex/#/downloads`](https://foc-it.github.io/timendex/#/downloads)
- **Latest Releases:** [`https://github.com/foc-it/timendex/releases/latest`](https://github.com/foc-it/timendex/releases/latest)
- **Organization:** [`https://github.com/foc-it`](https://github.com/foc-it)
- **Author:** [`https://github.com/azmee7`](https://github.com/azmee7)
- **Contact:** `info.focit@gmail.com`

---

## GitHub Metadata & Topics

- **Suggested Description:** `Multi-company attendance, people, leave, and payroll workspace for Windows (Tauri 2) and Android (Capacitor) — with an official React Showcase & Downloads portal.`
- **Suggested Topics:** `timendex`, `attendance-management`, `payroll`, `leave-management`, `qr-attendance`, `tauri`, `capacitor`, `firebase`, `vite`, `typescript`, `foc-it`

---

## CI/CD Workflows

| Workflow | Trigger | Pipeline |
|---|---|---|
| [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) | Push to `main` / manual | Runs `npm test` & `npm run build` verification, builds showcase-only `_pages_dist/` (`npm run build:pages`), deploys to GitHub Pages. |
| [`.github/workflows/release.yml`](./.github/workflows/release.yml) | Tag `v*` / manual | Builds Windows Tauri NSIS `.exe` (`windows-latest`) & Android Capacitor `.apk` (`ubuntu-latest`), attaches `TimendeX_<version>_x64-setup.exe` & `TimendeX_<version>.apk` to GitHub Release. |

---

## License & Notices

- Licensed under the **MIT License** — see [`LICENSE`](./LICENSE).
- Third-party library attributions are documented in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
- Technical details in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).
