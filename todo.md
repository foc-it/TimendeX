# TimendeX implementation plan and status

## Repository assessment (2026-11-04)

- [x] Inspected repository root and files: empty directory; nothing to preserve.
- [x] Verified no Firebase, Capacitor, Android project, app code, build scripts, or secrets existed.
- [x] Confirmed Node.js 24.12.0 and npm 11.6.2. Not a Git repository.
- [x] Recorded multi-company requirement: any owner can create a workspace and invite employees by email; each company has its own persistent QR displayed responsively on mobile.
- [x] Rebrand the app, Android label, Windows product, reports, and docs to TimendeX; create an original 9:00 clock mark for web, Android, and Windows.

## Phase 1: Repository inspection and project setup
- [x] Initialize shared Vite codebase, Firebase client, environment example and docs.
- [x] Configure Capacitor Android identity, version, camera permission, logo, adaptive icon and web build sync.
- [x] Configure local web Firebase values for `timendex` in ignored `.env.local` and set the Firebase CLI default project alias; production service setup/deployment remains unverified.

## Phase 2: Firebase initialization and authentication
- [x] Firebase client config reads environment values; missing config displays setup guide.
- [x] Set up email/password sign-in, company-name/name/email/password-confirm sign-up, post-verification company setup that reuses the admin identity, and a new-account team-join flow.
- [x] Web reCAPTCHA App Check and native Play Integrity App Check client adapters are wired.
- [x] Email/password account creation and login; a signed-in verified user creates a named workspace and becomes its admin.
- [x] One-time random invitation code, hashed storage, live code/email validation, invited-email verification, normalized exact employee-name matching, single-use acceptance and seven-day expiry. Admin can copy/share the code if email delivery is unavailable.
- [x] Live password guidance and confirmation, 8+ characters with a letter, number and symbol for new accounts, plus clear invalid-credential and invite-state errors.
- [ ] Verify invite email delivery with a configured provider and deployed Firebase project; copy-code path remains available meanwhile.
- [x] Employee email/password onboarding is bound to a verified invitation address; PIN authentication was replaced by the requested email-link team membership.

## Phase 3: Role-based navigation
- [x] Admin sidebar and employee-specific phone-first dashboard.
- [x] Company membership role selects admin or employee interface; light/dark preference.
- [x] Light/dark toggle follows system preference unless a user preference is saved.
- [ ] Keyboard/screen-reader accessibility review.

## Phase 4: Admin dashboard
- [x] Dashboard metrics and attendance rows load via tenant-checked backend callable.
- [ ] Absent and total overtime cards; filters and comprehensive dashboard QA.

## Phase 5: Employee dashboard
- [x] Personal today status, attendance history, hours and monthly overtime summary.
- [x] Employee leave request form and server-side self-ownership checks.
- [x] Employees see their own leave status/history and approved payroll summary/payslip PDF.

## Phase 6: QR generation and scanning
- [x] Generate a permanent cryptographically random QR token per company; private server-only storage and hashed validation.
- [x] Render and download QR on responsive web/mobile screen.
- [x] Scan on Android/iOS with ML Kit plugin and on web using camera; check-in/out action chosen from server state.
- [ ] Revoke/rotate QR workflow, scanner device/session controls and device registration.

## Phase 7: Attendance backend
- [x] Server-validated check-in/out, deterministic employee/day document, transaction prevents duplicate or closed-session writes.
- [x] Server timestamps, active employee/company check, original static QR validation, audit events.
- [x] Admin attendance corrections require a reason and preserve previous/next values with admin identity/time in the audit trail.
- [x] Corrections can leave a session explicitly incomplete; short completed sessions are marked half-day.
- [ ] Bulk review workflow for old incomplete sessions.

## Phase 8: Time calculations
- [x] Timezone-aware Asia/Kolkata date, late/grace, break, working minutes and overtime backend calculation.
- [x] Unit tests for late/grace, working-time bounds, overtime.
- [ ] Holiday/week schedule calculations and configurable rounding behavior.

## Phase 9: Employee management
- [x] Invite by name/email/optional employee code; code acceptance binds verified email and admin-entered name, plus list/search and tenant ownership.
- [x] Edit employee profile, employee ID and salary details; unique company employee IDs are reserved.
- [x] Deactivate/reactivate employee while retaining historical attendance/payroll.
- [ ] Per-employee working schedule override.

## Phase 10: Leave management
- [x] Employee request, date/type validation, overlap checks, owner review/approve/reject with admin note, and pending request cancellation.
- [x] Employee leave request history/status; payroll honors approved paid/unpaid leave.
- [ ] Dedicated admin upcoming-leave calendar and approved-leave attendance status projection.

## Phase 11: Salary engine
- [x] Monthly, daily and hourly payroll math, configurable monthly proration/half-day/overtime, approved paid/unpaid leave, bonuses, deductions and advances.
- [x] Versioned review records, approval lock, mark-paid flow and explicit adjustment reason/audit workflow.
- [ ] Payroll jurisdiction-specific statutory calculation (not configured; no tax/deduction is auto-applied).

## Phase 12: Excel and PDF reports
- [x] Authorized attendance, payroll and leave report retrieval; formatted Excel exports with payroll totals.
- [x] Employee payslip PDF plus admin attendance/payroll/leave PDF summaries.
- [ ] Page-break/layout QA and expanded totals/date/currency export tests.

## Phase 13: Notifications
- [x] Email invite outbox integration (requires Firebase Trigger Email extension and verified provider).
- [ ] In-app leave notifications and delivery verification.

## Phase 14: Security rules and testing
- [x] Default-deny tenant-aware Firestore rules; protected direct writes denied.
- [x] Cloud Functions validate auth, tenant membership, roles/ownership, input and record state; sensitive operations use transactions.
- [x] Production dependency audit reports zero vulnerabilities for web and Functions packages.
- [x] Invitation, password, time and salary unit tests pass (12 total).
- [ ] Firebase Emulator Suite tests for auth, tenant data isolation, Functions, attendance concurrency, leave/payroll and security rules.
- [ ] Review all security rules/queries with live Firebase Emulator Suite.
- [ ] Register web/Android providers and verify App Check tokens with live Firebase project.
- [ ] Publish and verify `firestore.rules` against live project `timendex`; Firebase CLI credentials are not available in this workspace.

## Phase 15: Android and Windows builds
- [x] Responsive Vite production build at `dist/`.
- [x] Capacitor Android project generated and synced with QR scanner plugin.
- [x] Android Gradle release build succeeds with Android Studio SDK and Java 21; APK metadata confirms package `com.focit.shoppulse`, version `1.0.0`, and app label `TimendeX`.
- [x] Signed release APK: signed with Android debug keystore and verified with jarsigner.
- [x] Convert Android Capacitor host activity to Kotlin and configure Kotlin Gradle plugin.
- [x] Build Windows x64 NSIS installer with Electron using the shared Vite production bundle.
- [x] Add installer ACL repair so Electron sandbox can read per-user install files (optimized non-blocking container ACL to eliminate installation delay); fresh NSIS install launched successfully.
- [x] Implement Attendance Coordinator / Operator role: dedicated kiosk interface for QR and 10-minute code generation, restricted from all administrative, payroll, and leave management features.
- [x] Keep release APK and Windows installer copies at repository root using the requested filenames; copies are excluded from Git.
- [x] Configure optional Android release signing from environment variables; no keys are committed.
- [ ] Configure Windows code signing certificate to remove unknown-publisher prompt.

## Phase 16: Release verification
- [x] Web production build and JavaScript syntax checks pass; local Vite preview responds at localhost:3000.
- [x] Create and push the private GitHub repository; verified only Firebase environment examples are tracked and generated release files/signing keys are ignored.
- [x] Smoke-test fresh Windows install in an isolated install directory; TimendeX window opened successfully.
- [ ] Live Firebase integration, desktop/tablet/mobile runtime visual QA and deployment verification.

## External prerequisites

- Firebase project, Email/Password sign-in, Firestore, Functions billing, Hosting, production App Check key.
- Firebase Trigger Email extension and verified sending domain for invitation delivery.
- Android Studio/JDK/SDK and private release keystore for APK.
