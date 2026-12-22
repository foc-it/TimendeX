# Third-Party Notices — TimendeX

TimendeX incorporates open-source libraries across its Web App, Showcase website, Firebase Cloud Functions, Android Capacitor shell, Electron desktop wrapper, and Tauri 2 Rust host.

## Web App & Shared Runtime (`package.json`)

| Package | Purpose | License |
|---|---|---|
| `firebase` | Firebase Authentication, Cloud Firestore, Functions, App Check client SDK | Apache-2.0 |
| `exceljs` | Attendance, leave, and payroll Excel (`.xlsx`) workbook generation | MIT |
| `jspdf` | Payslip PDF and administrative report generation | MIT |
| `qrcode` | Persistent company attendance QR rendering | MIT |
| `html5-qrcode` | Browser-based QR scanning fallback | Apache-2.0 |
| `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/app` | Cross-platform Android WebView bridge and lifecycle hooks | MIT |
| `@capacitor-mlkit/barcode-scanning` | Native Android ML Kit QR barcode scanner | MIT |
| `@capacitor-firebase/app-check` | Native Android Play Integrity Firebase App Check bridge | MIT |
| `vite` | Frontend development server and production bundler | MIT |
| `electron`, `electron-builder` | Optional Electron desktop wrapper and NSIS packaging | MIT |

## Firebase Cloud Functions (`functions/package.json`)

| Package | Purpose | License |
|---|---|---|
| `firebase-admin` | Privileged server-side Firestore and Auth validation | Apache-2.0 |
| `firebase-functions` | Node.js 22 callable Cloud Functions runtime triggers | MIT |

## Showcase Website (`site/package.json`)

| Package | Purpose | License |
|---|---|---|
| `react`, `react-dom` | UI component framework | MIT |
| `react-router-dom` | Client-side HashRouter routes (`/`, `/#/downloads`, `/#/projects`) | MIT |
| `motion` | Reduced-motion-aware spring and layout animations | MIT |
| `gsap` | Scroll/entrance animation utilities | Standard GSAP License (No-Charge / Web) |
| `lucide-react` | Vector icon set | ISC |
| `tailwindcss`, `@tailwindcss/vite` | Utility-first styling pipeline | MIT |
| `clsx`, `tailwind-merge` | Conditional class composition | MIT |
| `typescript` | Static type checking | Apache-2.0 |

## Tauri 2 Desktop Host (`src-tauri/Cargo.toml`)

| Crate | Purpose | License |
|---|---|---|
| `tauri` | Native Windows WebView2 host, window management, and tray integration | Apache-2.0 OR MIT |
| `tauri-plugin-opener` | External URL and file opening bridge | Apache-2.0 OR MIT |
| `tauri-plugin-single-instance` | Enforces single desktop app window instance | Apache-2.0 OR MIT |
| `serde`, `serde_json` | Rust serialization and IPC JSON handling | Apache-2.0 OR MIT |

## Android Native Dependencies (`android/app/build.gradle`)

| Artifact | Purpose | License |
|---|---|---|
| AndroidX (`appcompat`, `coordinatorlayout`, `core-splashscreen`) | Android UI compatibility and launch splash behavior | Apache-2.0 |
| Google Play Services / Firebase Android SDK | App Check Play Integrity integration | Android Software Development Kit License / Apache-2.0 |
