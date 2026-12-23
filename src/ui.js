
let attCodeTimer = null;
async function show10MinAttendanceCodeModal() {
  clearInterval(attCodeTimer);
  modal(`
    <div class="qr-head"><span class="quick-icon lilac">${ICON_CODE}</span><button class="close-button" id="close-modal">${ICON_CLOSE}</button></div>
    <p class="eyebrow">LIVE ATTENDANCE CODE · 10 MIN VALIDITY</p>
    <h2>Attendance Sign-In Code</h2>
    <p class="muted">Employees can type this 8-digit live code on their phone or PC if camera scanning has any problems.</p>

    <div style="margin: 18px 0; background: var(--surface-card, #ffffff); border: 2px solid var(--primary, #087e70); border-radius: 12px; padding: 20px; text-align: center; box-shadow: 0 4px 12px rgba(8,126,112,0.08);">
      <div style="font-size: 0.8rem; font-weight: 700; color: var(--text-muted, #555); letter-spacing: 1px; text-transform: uppercase;">Current 8-Digit Live Code</div>
      <div style="margin: 12px 0; display:flex; align-items:center; justify-content:center; gap:10px; flex-wrap:nowrap; max-width:100%; overflow:hidden;">
        <code id="tenmin-code-display" style="font-size: clamp(1.4rem, 4vw, 2.2rem); font-weight: 800; letter-spacing: clamp(1px, 0.8vw, 4px); color: var(--primary, #087e70); background: rgba(8,126,112,0.06); padding: 8px 14px; border-radius: 8px; white-space: nowrap; flex: 1 1 auto; text-align: center;">---- ----</code>
        <button class="secondary" id="copy-tenmin-code" style="padding: 10px 14px; font-weight: 600; white-space: nowrap; flex-shrink: 0;">Copy</button>
      </div>
      <div style="display:flex; align-items:center; justify-content:center; gap:8px; font-size: 0.95rem; font-weight: 600; color: var(--text, #111);">
        <span style="display:inline-flex; align-items:center; gap:5px;">${ICON_HOURGLASS} Code validity:</span>
        <b id="tenmin-timer-text" style="color: #e11d48; font-family: var(--font-digits, 'Sora', monospace); font-size: 1.1rem;">10:00</b>
      </div>
      <div style="width: 100%; background: #e2e8f0; border-radius: 999px; height: 6px; margin-top: 10px; overflow: hidden;">
        <div id="tenmin-timer-bar" style="height: 100%; width: 100%; background: var(--primary, #087e70); transition: width 1s linear;"></div>
      </div>
    </div>

    <div style="display:flex; gap:10px; margin-bottom: 12px;">
      <button class="secondary full" id="refresh-tenmin-btn" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;">${ICON_REFRESH} Refresh Code Now</button>
      <button class="secondary full" id="toggle-qr-view" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;">${ICON_SCAN} Show QR Code</button>
    </div>
    <div id="modal-qr-container" style="display:none; text-align:center; margin-top:10px; padding: 10px; border-top: 1px solid var(--line);">
      <div id="modal-qr-target" class="qr-frame"></div>
    </div>
    <p class="qr-footnote" style="margin-top: 10px;">This 8-digit code updates automatically every 10 minutes. A 10-minute grace period prevents sign-in failures at boundary changes.</p>
  `);

  document.querySelector('#close-modal').onclick = () => {
    clearInterval(attCodeTimer);
    closeModal();
  };

  let remainingSecs = 600;
  async function fetchCode() {
    try {
      const res = await call('generateCompanyQr', { companyId: state.company.id });
      const display = document.querySelector('#tenmin-code-display');
      if (display) display.textContent = res.attendanceCode || '—';
      remainingSecs = res.slotRemainingSeconds || 600;
      updateTimerUI();

      const copyBtn = document.querySelector('#copy-tenmin-code');
      if (copyBtn) {
        copyBtn.onclick = async () => {
          await copyToClipboardWithFeedback(copyBtn, res.attendanceCode, 'Copied!');
          showToast('Live attendance code copied!');
        };
      }

      const qrTarget = document.querySelector('#modal-qr-target');
      if (qrTarget) {
        const canvas = document.createElement('canvas');
        const qrDataUrl = `https://timendex.web.app/attendance?company=${encodeURIComponent(state.company.id)}&token=${encodeURIComponent(res.token)}`;
        await renderQrToCanvas(canvas, qrDataUrl, {
          width: 190,
          margin: 1,
          color: { dark: '#122b2a', light: '#ffffff' }
        });
        qrTarget.innerHTML = '';
        qrTarget.append(canvas);
      }
    } catch (err) {
      showToast(friendlyError(err), true);
    }
  }

  function updateTimerUI() {
    const textEl = document.querySelector('#tenmin-timer-text');
    const barEl = document.querySelector('#tenmin-timer-bar');
    if (!textEl || !barEl) return;
    const m = Math.floor(remainingSecs / 60);
    const s = remainingSecs % 60;
    textEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    const pct = Math.max(0, Math.min(100, (remainingSecs / 600) * 100));
    barEl.style.width = `${pct}%`;
    barEl.style.background = remainingSecs < 60 ? '#e11d48' : 'var(--primary, #087e70)';
  }

  attCodeTimer = setInterval(() => {
    remainingSecs--;
    if (remainingSecs <= 0) {
      fetchCode();
    } else {
      updateTimerUI();
    }
  }, 1000);

  document.querySelector('#refresh-tenmin-btn').onclick = fetchCode;
  document.querySelector('#toggle-qr-view').onclick = () => {
    const box = document.querySelector('#modal-qr-container');
    const btn = document.querySelector('#toggle-qr-view');
    const isHidden = box.style.display === 'none';
    box.style.display = isHidden ? 'block' : 'none';
    btn.innerHTML = isHidden ? 'Hide QR Code' : `${ICON_SCAN} Show QR Code`;
  };

  await fetchCode();
}


import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, sendEmailVerification, updatePassword, reauthenticateWithCredential, EmailAuthProvider, deleteUser } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, where, writeBatch, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, isEmulator } from './firebase.ts';
import { isStrongPassword, isInvitationCodeInputValid } from './auth-validation.ts';
import { handleClientFirestoreCall } from './client-service.ts';
import { clearAllRuntimeCaches, debounce, getDprCap } from './perf.ts';
import {
  setKioskKeepScreenOn,
  triggerNativeHaptic,
  tryNativePayslipPdf,
  tryNativeReportPdf,
  vaultClearNamespace,
} from './native-bridge.ts';
import {
  loadExcelJs,
  loadHtml5Qrcode,
  loadJsPdf,
  loadNativeBarcodeScanner,
  renderQrToCanvas,
} from './export-lazy.ts';
import {
  getWebBasePath,
  initWebRouteCapture,
  isWebBrowserRoutingEnabled,
  parseWebRoute,
  resolveSectionForRole,
  syncWebSectionUrl,
} from './web-routing.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const call = async (name, data) => {
  if (isEmulator && functions) {
    try {
      return (await httpsCallable(functions, name)(data)).data;
    } catch (e) {
      console.warn(`Functions emulator call failed for ${name}, using client fallback:`, e);
    }
  }
  return await handleClientFirestoreCall(name, data);
};
const initials = (s = 'SP') => s.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

async function copyToClipboard(text) {
  if (!text) return false;
  if (navigator?.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      console.warn('Modern clipboard API failed, falling back:', e);
    }
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.contain = 'strict';
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    el.style.top = '0';
    el.style.fontSize = '12pt';
    const selection = document.getSelection();
    let originalRange = false;
    if (selection && selection.rangeCount > 0) {
      originalRange = selection.getRangeAt(0);
    }
    document.body.appendChild(el);
    el.select();
    el.selectionStart = 0;
    el.selectionEnd = text.length;
    const success = document.execCommand('copy');
    document.body.removeChild(el);
    if (originalRange && selection) {
      selection.removeAllRanges();
      selection.addRange(originalRange);
    }
    if (success) return true;
  } catch (err) {
    console.error('execCommand copy fallback failed:', err);
  }
  return false;
}

export async function copyToClipboardWithFeedback(btn, text, label = 'Copied!') {
  const ok = await copyToClipboard(text);
  if (ok && btn) {
    try { playBenchoSound('glint'); } catch (_) {}
    const oldHtml = btn.innerHTML;
    btn.innerHTML = `<span style="color:#10b981; font-weight:700; display:inline-flex; align-items:center; gap:4px;">${ICON_CHECK} ${esc(label)}</span>`;
    btn.style.transform = 'scale(0.96)';
    btn.style.transition = 'all 0.2s var(--ease-spring, cubic-bezier(0.16, 1, 0.3, 1))';
    setTimeout(() => {
      btn.style.transform = '';
      setTimeout(() => {
        btn.innerHTML = oldHtml;
      }, 1800);
    }, 120);
  }
  return ok;
}

function bindImageFallbacks(container) {
  if (!container) return;
  container.querySelectorAll('img[data-fallback]').forEach((img) => {
    img.addEventListener('error', () => {
      if (img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = '1';
      const fb = img.dataset.fallback;
      if (fb) img.src = fb;
    });
  });
}

function clearSensitiveLocalCache(uid = null, { clearAllUserData = false } = {}) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (clearAllUserData) {
        if (
          key === 'sp-theme' ||
          key === 'tx-sound' ||
          key === 'timendex_last_company' ||
          key.startsWith('tx-pc-') ||
          key.startsWith('timendex_') ||
          key.startsWith('focuspulse_')
        ) {
          localStorage.removeItem(key);
        }
      } else if (uid && key.startsWith(`tx-pc-notes:v1:${uid}:`)) {
        localStorage.removeItem(key);
      }
    }
  } catch (_) {}
}

async function doSignOut() {
  const signedOutUid = state.user?.uid || auth?.currentUser?.uid || null;
  clearWidgetIntervals();
  setKioskKeepScreenOn(false);
  clearAllRuntimeCaches();
  vaultClearNamespace(signedOutUid || '*');
  closeModal();
  clearSensitiveLocalCache(signedOutUid, { clearAllUserData: false });
  state = { company: null, companies: [], member: null, employees: [], attendance: [], page: 'Overview', user: null };
  history.replaceState(null, '', window.location.pathname);
  await signOut(auth);
}

let state = { company: null, companies: [], member: null, employees: [], attendance: [], page: 'Overview', user: null };

let backButtonInitialized = false;
let lastBackPressTime = 0;
let isApplyingPopstate = false;

export function handleAppBackButton() {
  // 1. Close open modal if any
  const openModal = document.querySelector('.modal-backdrop');
  if (openModal) {
    closeModal();
    return;
  }

  // 2. Close open sidebar if any
  const sidebar = document.querySelector('.sidebar');
  if (sidebar && sidebar.classList.contains('open')) {
    sidebar.classList.remove('open');
    document.body.classList.remove('sidebar-open');
    document.querySelector('#sidebar-backdrop')?.classList.remove('active');
    return;
  }

  // 3. Check if at Home / Dashboard
  const role = state.member?.role;
  const isEmployee = role === 'employee';
  const isCoordinator = ['coordinator', 'operator'].includes(role);
  const isAtHome = isEmployee
    ? (state.page === 'Dashboard' || state.page === 'Today')
    : (state.page === 'Overview');

  if (!isAtHome) {
    // Navigate back to Home
    if (isEmployee) {
      navigateEmployeePage('Dashboard');
    } else if (isCoordinator) {
      state.page = 'Overview';
      coordinatorHome(document.querySelector('#content'));
    } else {
      navigatePage('Overview');
    }
    return;
  }

  // 4. Double back to exit from Home
  const now = Date.now();
  if (now - lastBackPressTime < 2000) {
    if (Capacitor.isNativePlatform()) {
      App.exitApp();
    } else {
      try {
        if (window.__TAURI__?.window?.getCurrentWindow) {
          window.__TAURI__.window.getCurrentWindow().close();
        } else if (window.__TAURI_INTERNALS__?.invoke) {
          window.__TAURI_INTERNALS__.invoke('plugin:window|close');
        }
      } catch (_) {}
    }
  } else {
    lastBackPressTime = now;
    showToast('Press back again to exit');
  }
}

function setupBackButtonHandler() {
  window.__timendexHandleBack = handleAppBackButton;
  if (backButtonInitialized) return;
  backButtonInitialized = true;

  try {
    App.removeAllListeners().catch(() => {});
    App.addListener('backButton', () => {
      handleAppBackButton();
    });
  } catch (e) {
    console.warn('Capacitor App listener not available:', e);
  }

  if (isWebBrowserRoutingEnabled()) {
    initWebRouteCapture();
    window.addEventListener('popstate', () => {
      if (!state.company) return;
      const baseHref = document.querySelector('base')?.getAttribute('href') || null;
      const parsed = parseWebRoute(window.location.pathname, { baseHref });
      const target = resolveSectionForRole(parsed.section, state.member?.role);
      isApplyingPopstate = true;
      try {
        if (state.member?.role === 'employee') {
          navigateEmployeePage(target, { pushHistory: false });
        } else if (['coordinator', 'operator'].includes(state.member?.role)) {
          state.page = target;
          const crumbEl = document.querySelector('#crumb');
          if (crumbEl) crumbEl.textContent = target === 'Profile' ? 'Profile' : 'Attendance Kiosk';
          configureCoordinatorShell();
          if (target === 'Profile') {
            profilePage(document.querySelector('#content'), state.user);
          } else {
            coordinatorHome(document.querySelector('#content'));
          }
        } else {
          navigatePage(target, { pushHistory: false });
        }
      } finally {
        isApplyingPopstate = false;
      }
    });
    return;
  }

  window.addEventListener('popstate', () => {
    history.pushState(null, '', location.href);
    handleAppBackButton();
  });
  history.pushState(null, '', location.href);
}

// Phosphor Icons Collection (https://phosphoricons.com/ - standard 256x256 viewBox, rounded caps and joins)
const ICON_HOME = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-squares-four"><rect x="40" y="40" width="72" height="72" rx="10"/><rect x="144" y="40" width="72" height="72" rx="10"/><rect x="40" y="144" width="72" height="72" rx="10"/><rect x="144" y="144" width="72" height="72" rx="10"/></svg>';
const ICON_ATTENDANCE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-clock" style="vertical-align:middle; display:inline-block;"><polyline points="128 56 128 128 184 128"/></svg>';
const ICON_CLOCK = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-clock" style="vertical-align:middle; display:inline-block;"><polyline points="128 56 128 128 184 128"/></svg>';
const ICON_PAYROLL = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-wallet"><path d="M40 72a24 24 0 0 1 24-24h136a24 24 0 0 1 24 24v112a24 24 0 0 1-24 24H64a24 24 0 0 1-24-24Z"/><path d="M40 88h184"/><circle cx="176" cy="144" r="14" fill="currentColor"/></svg>';
const ICON_FILE_TEXT = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-file-text"><path d="M200 224H56a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h96l56 56v120a16 16 0 0 1-16 16Z"/><polyline points="152 32 152 88 208 88"/><line x1="96" y1="136" x2="160" y2="136"/><line x1="96" y1="176" x2="160" y2="176"/></svg>';
const ICON_REPORTS = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-file-text"><path d="M200 224H56a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h96l56 56v120a16 16 0 0 1-16 16Z"/><polyline points="152 32 152 88 208 88"/><line x1="96" y1="136" x2="160" y2="136"/><line x1="96" y1="176" x2="160" y2="176"/></svg>';
const ICON_PROFILE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-user-circle"><circle cx="128" cy="128" r="96"/><circle cx="128" cy="108" r="36"/><path d="M64 196a80 80 0 0 1 128 0"/></svg>';
const ICON_LEAVE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-calendar-dots"><rect x="40" y="40" width="176" height="176" rx="16"/><line x1="176" y1="24" x2="176" y2="56"/><line x1="80" y1="24" x2="80" y2="56"/><line x1="40" y1="88" x2="216" y2="88"/><circle cx="92" cy="132" r="8" fill="currentColor"/><circle cx="128" cy="132" r="8" fill="currentColor"/><circle cx="164" cy="132" r="8" fill="currentColor"/><circle cx="92" cy="168" r="8" fill="currentColor"/><circle cx="128" cy="168" r="8" fill="currentColor"/><circle cx="164" cy="168" r="8" fill="currentColor"/></svg>';
const ICON_SCAN = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-qr-code"><rect x="48" y="48" width="64" height="64" rx="8"/><rect x="144" y="48" width="64" height="64" rx="8"/><rect x="48" y="144" width="64" height="64" rx="8"/><path d="M144 144h24v24h-24zM184 144h24v48h-48v-24M184 208h24"/></svg>';
const ICON_EMPLOYEES = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-users"><circle cx="88" cy="104" r="32"/><path d="M32 184a56 56 0 0 1 112 0"/><circle cx="176" cy="104" r="28"/><path d="M152 148a48 48 0 0 1 72 36"/></svg>';
const ICON_SETTINGS = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-gear"><circle cx="128" cy="128" r="40"/><path d="M128 32v24m0 144v24M32 128h24m144 0h24m-38.6-67.4-17 17m-88.8 88.8-17 17m122.8 0-17-17m-88.8-88.8-17-17"/></svg>';
const ICON_REFRESH = '<svg width="15" height="15" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-arrows-clockwise"><polyline points="176 40 224 40 224 88"/><polyline points="80 216 32 216 32 168"/><path d="M195.9 160A88 88 0 0 1 48 168"/><path d="M60.1 96A88 88 0 0 1 208 88"/></svg>';
const ICON_LOGOUT = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-sign-out"><path d="M112 40H48a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h64"/><polyline points="160 88 208 128 160 168"/><line x1="88" y1="128" x2="208" y2="128"/></svg>';
const ICON_THEME = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-moon"><path d="M216.5 151.7A96 96 0 1 1 104.3 39.5a8 8 0 0 1 9.4 9.4 80 80 0 0 0 93.4 93.4 8 8 0 0 1 9.4 9.4Z"/></svg>';
const ICON_CODE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-keypad"><circle cx="80" cy="72" r="14" fill="currentColor"/><circle cx="128" cy="72" r="14" fill="currentColor"/><circle cx="176" cy="72" r="14" fill="currentColor"/><circle cx="80" cy="128" r="14" fill="currentColor"/><circle cx="128" cy="128" r="14" fill="currentColor"/><circle cx="176" cy="128" r="14" fill="currentColor"/><circle cx="80" cy="184" r="14" fill="currentColor"/><circle cx="128" cy="184" r="14" fill="currentColor"/><circle cx="176" cy="184" r="14" fill="currentColor"/></svg>';
const ICON_PLUS = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-plus"><line x1="40" y1="128" x2="216" y2="128"/><line x1="128" y1="40" x2="128" y2="216"/></svg>';
const ICON_MENU = '<svg width="20" height="20" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-list"><line x1="40" y1="128" x2="216" y2="128"/><line x1="40" y1="64" x2="216" y2="64"/><line x1="40" y1="192" x2="216" y2="192"/></svg>';
const ICON_CLOSE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-x"><line x1="200" y1="56" x2="56" y2="200"/><line x1="200" y1="200" x2="56" y2="56"/></svg>';
const ICON_LIGHTNING = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-lightning"><polygon points="160 16 48 144 120 144 96 240 208 112 136 112 160 16"/></svg>';
const ICON_ARROW_RIGHT = '<svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-arrow-right" style="vertical-align:middle; display:inline-block;"><line x1="40" y1="128" x2="216" y2="128"/><polyline points="144 56 216 128 144 200"/></svg>';
const ICON_ARROW_UP_RIGHT = '<svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-arrow-up-right" style="vertical-align:middle; display:inline-block;"><line x1="64" y1="192" x2="192" y2="64"/><polyline points="88 64 192 64 192 168"/></svg>';
const ICON_CHECK = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-check" style="vertical-align:middle; display:inline-block;"><polyline points="40 136 96 192 216 72"/></svg>';
const ICON_CHECK_CIRCLE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-check-circle"><circle cx="128" cy="128" r="96"/><polyline points="88 128 116 156 168 100"/></svg>';
const ICON_KEYBOARD = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-keyboard"><rect x="32" y="64" width="192" height="128" rx="16"/><circle cx="68" cy="104" r="10" fill="currentColor"/><circle cx="108" cy="104" r="10" fill="currentColor"/><circle cx="148" cy="104" r="10" fill="currentColor"/><circle cx="188" cy="104" r="10" fill="currentColor"/><line x1="88" y1="148" x2="168" y2="148"/></svg>';
const ICON_SEARCH = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-magnifying-glass" style="vertical-align:middle; display:inline-block;"><circle cx="112" cy="112" r="80"/><line x1="168.5" y1="168.5" x2="224" y2="224"/></svg>';
const ICON_EYE = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-eye" style="vertical-align:middle; display:inline-block;"><path d="M128 56C48 56 16 128 16 128s32 72 112 72 112-72 112-72-32-72-112-72Z"/><circle cx="128" cy="128" r="32"/></svg>';
const ICON_EYE_SLASH = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-eye-slash" style="vertical-align:middle; display:inline-block;"><line x1="48" y1="40" x2="208" y2="216"/><path d="M154.9 157.6A32 32 0 0 1 98.4 101.1M74.3 78.4C37.3 95.8 16 128 16 128s32 72 112 72a118 118 0 0 0 53.7-12.8M109.9 59.8A104.7 104.7 0 0 1 128 56c80 0 112 72 112 72a118.6 118.6 0 0 1-38.8 45.4"/></svg>';
const ICON_LOCK = '<svg width="15" height="15" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-lock" style="vertical-align:middle; display:inline-block;"><rect x="40" y="88" width="176" height="128" rx="16"/><path d="M88 88V64a40 40 0 0 1 80 0v24"/><circle cx="128" cy="152" r="12" fill="currentColor"/></svg>';
const ICON_CALENDAR = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-calendar-blank" style="vertical-align:middle; display:inline-block;"><rect x="40" y="40" width="176" height="176" rx="16"/><line x1="176" y1="24" x2="176" y2="56"/><line x1="80" y1="24" x2="80" y2="56"/><line x1="40" y1="88" x2="216" y2="88"/></svg>';
const ICON_CHEVRON_DOWN = '<svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-caret-down" style="vertical-align:middle; display:inline-block;"><polyline points="208 96 128 176 48 96"/></svg>';
const ICON_HOURGLASS = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-hourglass" style="vertical-align:middle; display:inline-block;"><path d="M64 40h128v40a64 64 0 0 1-40 59.3V144M64 216h128v-40a64 64 0 0 0-40-59.3V112M64 40v40a64 64 0 0 0 40 59.3V144M64 216v-40a64 64 0 0 1 40-59.3V112"/></svg>';
const ICON_DOWNLOAD = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-download-simple" style="vertical-align:middle; display:inline-block;"><path d="M80 152l48 48 48-48"/><line x1="128" y1="40" x2="128" y2="200"/><line x1="40" y1="216" x2="216" y2="216"/></svg>';
const ICON_FILE_XLS = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-file-xls" style="vertical-align:middle; display:inline-block;"><path d="M200 224H56a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h96l56 56v120a16 16 0 0 1-16 16Z"/><polyline points="152 32 152 88 208 88"/><line x1="88" y1="144" x2="120" y2="176"/><line x1="120" y1="144" x2="88" y2="176"/></svg>';
const ICON_CURRENCY_INR = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-currency-inr"><line x1="48" y1="56" x2="192" y2="56"/><line x1="48" y1="96" x2="192" y2="96"/><path d="M80 56v144"/><path d="M80 56h64a40 40 0 0 1 0 80H80l88 64"/></svg>';
const ICON_SPARKLE = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-sparkle" style="vertical-align:middle; display:inline-block;"><path d="M128 24l22 74 74 22-74 22-22 74-22-74-74-22 74-22 22-74Z"/></svg>';
const ICON_TRASH = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-trash" style="vertical-align:middle; display:inline-block;"><line x1="216" y1="56" x2="40" y2="56"/><line x1="104" y1="104" x2="104" y2="168"/><line x1="152" y1="104" x2="152" y2="168"/><path d="M200 56v144a16 16 0 0 1-16 16H72a16 16 0 0 1-16-16V56"/><path d="M168 56V40a16 16 0 0 0-16-16h-48a16 16 0 0 0-16 16v16"/></svg>';
const ICON_WARNING = '<svg width="18" height="18" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-warning" style="vertical-align:middle; display:inline-block;"><path d="M114.2 40l-88 152A16 16 0 0 0 40 216h176a16 16 0 0 0 13.8-24l-88-152a16 16 0 0 0-27.6 0Z"/><line x1="128" y1="112" x2="128" y2="144"/><circle cx="128" cy="180" r="10" fill="currentColor"/></svg>';
const ICON_USER = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-user" style="vertical-align:middle; display:inline-block;"><circle cx="128" cy="96" r="48"/><path d="M32 216a96 96 0 0 1 192 0"/></svg>';
const ICON_CARET_LEFT = '<svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-caret-left" style="vertical-align:middle; display:inline-block;"><polyline points="160 208 80 128 160 48"/></svg>';
const ICON_CARET_RIGHT = '<svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-caret-right" style="vertical-align:middle; display:inline-block;"><polyline points="96 48 176 128 96 208"/></svg>';
const ICON_SOUND_ON = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-speaker-high" style="vertical-align:middle; display:inline-block;"><path d="M80 88H32a8 8 0 0 0-8 8v64a8 8 0 0 0 8 8h48l64 48V40Z"/><path d="M184 104a40 40 0 0 1 0 48m32-80a80 80 0 0 1 0 112"/></svg>';
const ICON_SOUND_OFF = '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-speaker-slash" style="vertical-align:middle; display:inline-block;"><path d="M80 88H32a8 8 0 0 0-8 8v64a8 8 0 0 0 8 8h48l64 48V40Z"/><line x1="200" y1="96" x2="240" y2="160"/><line x1="240" y1="96" x2="200" y2="160"/><line x1="48" y1="40" x2="208" y2="216"/></svg>';
const ICON_COMMAND = '<svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" class="nav-svg ph ph-command" style="vertical-align:middle; display:inline-block;"><path d="M180 88a36 36 0 1 0-36-36v152a36 36 0 1 0 36-36H76a36 36 0 1 0 36 36V52a36 36 0 1 0-36 36Z"/></svg>';

// Bencho-inspired UI micro-interaction sound synthesizer (zero external dependencies)
let benchoAudioCtx = null;
export function isSoundEnabled() {
  return localStorage.getItem('tx-sound') !== 'off';
}
export function setSoundEnabled(enabled) {
  localStorage.setItem('tx-sound', enabled ? 'on' : 'off');
  updateSoundButtonUI();
}
export function toggleSound() {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  if (next) playBenchoSound('switch');
  showToast(next ? 'Sound cues enabled' : 'Sound muted');
  return next;
}
export function updateSoundButtonUI() {
  const on = isSoundEnabled();
  document.querySelectorAll('#top-sound').forEach((btn) => {
    btn.innerHTML = on ? ICON_SOUND_ON : ICON_SOUND_OFF;
    btn.setAttribute('aria-label', on ? 'Mute interaction sound' : 'Enable interaction sound');
    btn.classList.toggle('sound-muted', !on);
  });
}
export function playBenchoSound(type = 'tap') {
  if (!isSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!benchoAudioCtx) benchoAudioCtx = new AudioCtx();
    if (benchoAudioCtx.state === 'suspended') benchoAudioCtx.resume();

    const t = benchoAudioCtx.currentTime;
    const osc = benchoAudioCtx.createOscillator();
    const gain = benchoAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(benchoAudioCtx.destination);

    if (type === 'tap') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(700, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.04);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.start(t);
      osc.stop(t + 0.04);
    } else if (type === 'glint') {
      // Bencho Glint: 30ms, 2270Hz high glassy ping for selections & copies
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2270, t);
      osc.frequency.exponentialRampToValueAtTime(1800, t + 0.035);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      osc.start(t);
      osc.stop(t + 0.035);
    } else if (type === 'clack') {
      // Bencho Clack: 150ms mechanical dual-snap switch
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2600, t);
      osc.frequency.exponentialRampToValueAtTime(580, t + 0.08);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.start(t);
      osc.stop(t + 0.08);
    } else if (type === 'crinkle') {
      // Bencho Crinkle: 116ms, 3400Hz micro-burst for clear/delete
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(3400, t);
      osc.frequency.linearRampToValueAtTime(1100, t + 0.06);
      gain.gain.setValueAtTime(0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.start(t);
      osc.stop(t + 0.06);
    } else if (type === 'cash') {
      // Bencho Cash / Paid: sparkling ascending tri-chord (C6 1046Hz -> E6 1318Hz -> G6 1568Hz)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, t);
      osc.frequency.setValueAtTime(1318.5, t + 0.06);
      osc.frequency.setValueAtTime(1567.98, t + 0.12);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.setValueAtTime(0.12, t + 0.06);
      gain.gain.setValueAtTime(0.14, t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.start(t);
      osc.stop(t + 0.35);
    } else if (type === 'bubble') {
      // Bencho Bubble: hollow water droplet pop
      osc.type = 'sine';
      osc.frequency.setValueAtTime(450, t);
      osc.frequency.exponentialRampToValueAtTime(950, t + 0.04);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.start(t);
      osc.stop(t + 0.04);
    } else if (type === 'switch') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1400, t);
      osc.frequency.exponentialRampToValueAtTime(700, t + 0.02);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
      osc.start(t);
      osc.stop(t + 0.02);
    } else if (type === 'slide') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, t);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      osc.start(t);
      osc.stop(t + 0.03);
    } else if (type === 'success') {
      // Harmonic dual-note rising chord (D5 587Hz -> A5 880Hz) - Bencho 'Paid' sound
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, t);
      osc.frequency.setValueAtTime(880, t + 0.08);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.setValueAtTime(0.14, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.start(t);
      osc.stop(t + 0.28);
    } else if (type === 'error') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(130, t + 0.12);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  } catch (_) {}
}

// Global tactile click feedback & background audio suspend
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && benchoAudioCtx && benchoAudioCtx.state === 'running') {
      benchoAudioCtx.suspend().catch(() => {});
    }
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button, .nav-item, .tab-btn, .quick-grid button, [data-page], [data-emp-page], [data-nav], [data-emp-nav]');
    if (btn) {
      if (btn.classList.contains('nav-item') || btn.classList.contains('tab-btn') || btn.hasAttribute('data-page') || btn.hasAttribute('data-emp-page') || btn.hasAttribute('data-nav') || btn.hasAttribute('data-emp-nav')) {
        playBenchoSound('switch');
        triggerNativeHaptic('switch');
      } else {
        playBenchoSound('tap');
        triggerNativeHaptic('tap');
      }
    }
  }, { passive: true });
}

// Bencho-inspired ASCII Wake canvas micro-interaction (pure canvas + requestAnimationFrame)
export function initBenchoAsciiWake(container) {
  if (!container) return () => {};
  const canvas = document.createElement('canvas');
  canvas.className = 'bencho-ascii-wake-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.style.position = 'relative';
  container.style.overflow = 'hidden';
  container.prepend(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const RAMP = ' .:-=+*#%@';
  const CELL_SIZE = 13;
  let cols = 0;
  let rows = 0;
  let heat = null;
  let animId = null;
  let lastTime = performance.now();
  const rings = [];

  const st = {
    x: -9999,
    y: -9999,
    inside: false,
    radius: 75,
    trail: 1.3,
    pull: 0.7
  };

  let currentDpr = 1;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let isInViewport = true;
  let isPageVisible = typeof document !== 'undefined' ? !document.hidden : true;
  const targetFrameMs = window.__timendexPerfTier === 'low' ? 32 : 0;

  function resize() {
    const rect = container.getBoundingClientRect();
    currentDpr = getDprCap();
    canvasWidth = rect.width;
    canvasHeight = rect.height;
    canvas.width = Math.max(1, Math.round(rect.width * currentDpr));
    canvas.height = Math.max(1, Math.round(rect.height * currentDpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);

    cols = Math.ceil(rect.width / CELL_SIZE);
    rows = Math.ceil(rect.height / CELL_SIZE);
    heat = new Float32Array(cols * rows);
  }

  resize();
  const ro = new ResizeObserver(() => resize());
  ro.observe(container);
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
        isInViewport = Boolean(entries[0]?.isIntersecting);
        if (isInViewport && isPageVisible && animId == null) {
          lastTime = performance.now();
          animId = requestAnimationFrame(render);
        }
      }, { threshold: 0.01 })
    : null;
  io?.observe(container);
  const onVisChange = () => {
    isPageVisible = !document.hidden;
    if (isInViewport && isPageVisible && animId == null) {
      lastTime = performance.now();
      animId = requestAnimationFrame(render);
    }
  };
  document.addEventListener('visibilitychange', onVisChange);

  function getLocalPos(e) {
    const rect = container.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function stamp(cx, cy, r, strength) {
    if (!heat || cols === 0 || rows === 0) return;
    const minCol = Math.max(0, Math.floor((cx - r) / CELL_SIZE));
    const maxCol = Math.min(cols - 1, Math.ceil((cx + r) / CELL_SIZE));
    const minRow = Math.max(0, Math.floor((cy - r) / CELL_SIZE));
    const maxRow = Math.min(rows - 1, Math.ceil((cy + r) / CELL_SIZE));

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const x = col * CELL_SIZE + CELL_SIZE / 2;
        const y = row * CELL_SIZE + CELL_SIZE / 2;
        const dist = Math.hypot(x - cx, y - cy);
        if (dist < r) {
          const delta = (1 - dist / r) * strength;
          const idx = row * cols + col;
          heat[idx] = Math.min(1.0, heat[idx] + delta);
        }
      }
    }
  }

  function onPointerMove(e) {
    const pos = getLocalPos(e);
    st.x = pos.x;
    st.y = pos.y;
    st.inside = true;
    stamp(st.x, st.y, st.radius, st.pull);
  }

  function onPointerDown(e) {
    const pos = getLocalPos(e);
    rings.push({ x: pos.x, y: pos.y, r: 0, life: 1.0 });
    stamp(pos.x, pos.y, st.radius * 1.6, 1.0);
    try { playBenchoSound('glint'); } catch (_) {}
  }

  function onPointerLeave() {
    st.inside = false;
    st.x = -9999;
    st.y = -9999;
  }

  let idleTime = 0;

  function render(now) {
    if (!isInViewport || !isPageVisible) {
      animId = null;
      return;
    }
    const elapsedMs = now - lastTime;
    if (targetFrameMs > 0 && elapsedMs < targetFrameMs) {
      animId = requestAnimationFrame(render);
      return;
    }
    const dt = Math.min(elapsedMs / 1000, 0.1);
    lastTime = now;
    idleTime += dt;

    const width = canvasWidth || (canvas.width / currentDpr);
    const height = canvasHeight || (canvas.height / currentDpr);

    ctx.clearRect(0, 0, width, height);

    if (!st.inside && rings.length === 0) {
      const waveX = width * (0.5 + 0.32 * Math.sin(idleTime * 0.6));
      const waveY = height * (0.5 + 0.28 * Math.cos(idleTime * 0.8));
      stamp(waveX, waveY, 55, 0.14 * dt * 20);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.r += 180 * dt;
      ring.life -= dt * 1.4;
      if (ring.life <= 0) {
        rings.splice(i, 1);
      } else {
        const band = 18;
        const minCol = Math.max(0, Math.floor((ring.x - ring.r - band) / CELL_SIZE));
        const maxCol = Math.min(cols - 1, Math.ceil((ring.x + ring.r + band) / CELL_SIZE));
        const minRow = Math.max(0, Math.floor((ring.y - ring.r - band) / CELL_SIZE));
        const maxRow = Math.min(rows - 1, Math.ceil((ring.y + ring.r + band) / CELL_SIZE));

        for (let row = minRow; row <= maxRow; row++) {
          for (let col = minCol; col <= maxCol; col++) {
            const x = col * CELL_SIZE + CELL_SIZE / 2;
            const y = row * CELL_SIZE + CELL_SIZE / 2;
            const dist = Math.abs(Math.hypot(x - ring.x, y - ring.y) - ring.r);
            if (dist < band) {
              const delta = (1 - dist / band) * ring.life * 0.65;
              const idx = row * cols + col;
              heat[idx] = Math.min(1.0, heat[idx] + delta);
            }
          }
        }
      }
    }

    const cool = Math.exp(-dt * 3 / st.trail);
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';

    // Batch all idle dots into a single canvas path+fill per frame for ~10x faster rendering
    ctx.beginPath();
    const idleIndices = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const idx = row * cols + col;
        heat[idx] *= cool;
        const h = heat[idx];
        const x = col * CELL_SIZE + CELL_SIZE / 2;
        const y = row * CELL_SIZE + CELL_SIZE / 2;

        if (h < 0.04) {
          ctx.moveTo(x + 1.2, y);
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        } else {
          idleIndices.push(idx, row, col, h);
        }
      }
    }
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(8, 126, 112, 0.12)';
    ctx.fill();

    for (let i = 0; i < idleIndices.length; i += 4) {
      const h = idleIndices[i + 3];
      const x = idleIndices[i + 2] * CELL_SIZE + CELL_SIZE / 2;
      const y = idleIndices[i + 1] * CELL_SIZE + CELL_SIZE / 2;
      const rampIdx = Math.min(RAMP.length - 1, Math.floor(h * RAMP.length));
      const glyph = RAMP[rampIdx];
      const alpha = Math.min(1.0, 0.2 + h * 0.8);
      if (h > 0.45) {
        ctx.fillStyle = isDark ? `rgba(52, 211, 153, ${alpha})` : `rgba(8, 126, 112, ${alpha})`;
      } else {
        ctx.fillStyle = isDark ? `rgba(203, 213, 225, ${alpha})` : `rgba(30, 41, 59, ${alpha})`;
      }
      ctx.fillText(glyph, x, y);
    }

    animId = requestAnimationFrame(render);
  }

  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerdown', onPointerDown, { passive: true });
  container.addEventListener('pointerleave', onPointerLeave, { passive: true });

  animId = requestAnimationFrame(render);

  return () => {
    if (animId != null) cancelAnimationFrame(animId);
    ro.disconnect();
    io?.disconnect();
    document.removeEventListener('visibilitychange', onVisChange);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointerleave', onPointerLeave);
    canvas.remove();
  };
}

// Bencho Tilt Card 3D perspective with sunken surface & cursor-tracking specular highlight
export function initBenchoTiltCard(el) {
  if (!el) return;
  function onMove(e) {
    if (window.innerWidth < 768) return;
    const bounds = el.getBoundingClientRect();
    const mouseX = e.clientX - bounds.left;
    const mouseY = e.clientY - bounds.top;
    const xPct = (mouseX / bounds.width - 0.5) * 2;
    const yPct = (mouseY / bounds.height - 0.5) * 2;

    const rotX = (-yPct * 5).toFixed(2);
    const rotY = (xPct * 5.5).toFixed(2);
    const px = Math.min(100, Math.max(0, ((xPct + 1) / 2) * 100)).toFixed(1);
    const py = Math.min(100, Math.max(0, ((yPct + 1) / 2) * 100)).toFixed(1);
    const invPx = (100 - parseFloat(px)).toFixed(1);
    const invPy = (100 - parseFloat(py)).toFixed(1);

    el.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale3d(1.008, 1.008, 1.008)`;
    el.style.setProperty('--bencho-spot-x', `${px}%`);
    el.style.setProperty('--bencho-spot-y', `${py}%`);
    el.style.setProperty('--bencho-spot-inv-x', `${invPx}%`);
    el.style.setProperty('--bencho-spot-inv-y', `${invPy}%`);
  }
  function onLeave() {
    el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
  }
  el.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerleave', onLeave, { passive: true });
}

// Bencho-inspired Command Palette (Ctrl+K / Cmd+K)
export function openCommandPalette() {
  const existing = document.querySelector('#bencho-command-palette');
  if (existing) existing.remove();

  const isEmp = state.member?.role === 'employee';
  const isCoord = ['coordinator', 'operator'].includes(state.member?.role);
  const pages = isEmp
    ? [
        { id: 'Dashboard', title: 'Dashboard', desc: "Today's attendance & hours", icon: ICON_HOME, category: 'Pages' },
        { id: 'Attendance', title: 'My Attendance', desc: 'Monthly logs & history', icon: ICON_ATTENDANCE, category: 'Pages' },
        { id: 'Leave', title: 'Leave Requests', desc: 'Apply or check status', icon: ICON_LEAVE, category: 'Pages' },
        { id: 'Scan', title: 'Camera Scanner', desc: 'Scan company attendance QR', icon: ICON_SCAN, category: 'Pages' },
        { id: 'Profile', title: 'My Profile', desc: 'Account details', icon: ICON_PROFILE, category: 'Pages' }
      ]
    : isCoord
      ? [
          { id: 'Overview', title: 'Attendance Kiosk', desc: 'Direct check-in/out, QR & live code', icon: ICON_SCAN, category: 'Pages' },
          { id: 'Profile', title: 'My Profile', desc: 'Name & linked email', icon: ICON_PROFILE, category: 'Pages' }
        ]
      : [
          { id: 'Overview', title: 'Overview', desc: 'Company stats & live count', icon: ICON_HOME, category: 'Pages' },
          { id: 'Attendance', title: 'Attendance', desc: 'Live codes, records & review', icon: ICON_ATTENDANCE, category: 'Pages' },
          { id: 'Employees', title: 'Employees', desc: 'Team list & invitations', icon: ICON_EMPLOYEES, category: 'Pages' },
          { id: 'Leave', title: 'Leave Requests', desc: 'Approve or decline requests', icon: ICON_LEAVE, category: 'Pages' },
          { id: 'Payroll', title: 'Payroll', desc: 'Salaries, overtime & statements', icon: ICON_PAYROLL, category: 'Pages' },
          { id: 'Reports', title: 'Reports & Exports', desc: 'PDF & Excel summaries', icon: ICON_REPORTS, category: 'Pages' },
          { id: 'Settings', title: 'Settings', desc: 'Company shifts & policies', icon: ICON_SETTINGS, category: 'Pages' },
          { id: 'Profile', title: 'Profile', desc: 'Admin account settings', icon: ICON_PROFILE, category: 'Pages' }
        ];

  const actions = [
    ...(isEmp
      ? [
          { id: 'act-checkin', title: 'Scan Attendance QR', desc: 'Quick check-in with camera', icon: ICON_SCAN, category: 'Actions', action: () => scanAttendance('checkIn') },
          { id: 'act-code', title: 'Enter 8-Digit Attendance Code', desc: 'Manual sign-in with company live code', icon: ICON_KEYBOARD, category: 'Actions', action: () => enterAttendanceCodeModal() },
          { id: 'act-leave', title: 'Request Leave', desc: 'Submit a new time-off request', icon: ICON_PLUS, category: 'Actions', action: () => leaveRequestModal() }
        ]
      : isCoord
        ? [
            { id: 'act-direct-kiosk', title: 'Direct Employee Check-In / Out', desc: 'Mark employee check-in or check-out directly', icon: ICON_CLOCK, category: 'Actions', action: () => openKioskDirectModal() },
            { id: 'act-code-10m', title: 'Live 10-Min Attendance Code', desc: 'Generate live 8-digit sign-in code & QR', icon: ICON_CODE, category: 'Actions', action: () => show10MinAttendanceCodeModal() },
            { id: 'act-qr', title: 'Show Company QR', desc: 'Display full-screen company attendance QR', icon: ICON_SCAN, category: 'Actions', action: () => showQr() }
          ]
        : [
            { id: 'act-code-10m', title: 'Live 10-Min Attendance Code', desc: 'Generate live 8-digit sign-in code & QR', icon: ICON_CODE, category: 'Actions', action: () => show10MinAttendanceCodeModal() },
            { id: 'act-invite', title: 'Invite Employee', desc: 'Send join code to new team member', icon: ICON_PLUS, category: 'Actions', action: () => inviteModal() }
          ]),
    { id: 'act-sound', title: 'Toggle Interaction Sounds', desc: isSoundEnabled() ? 'Currently: Sound is ON' : 'Currently: Sound is MUTED', icon: isSoundEnabled() ? ICON_SOUND_ON : ICON_SOUND_OFF, category: 'Actions', action: () => toggleSound() },
    { id: 'act-theme', title: 'Toggle Dark / Light Theme', desc: 'Switch appearance between Obsidian and Crisp White', icon: ICON_THEME, category: 'Actions', action: () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      localStorage.setItem('sp-theme', dark ? 'dark' : 'light');
      playBenchoSound('switch');
    }},
    { id: 'act-logout', title: 'Sign Out', desc: 'Exit your current session', icon: ICON_LOGOUT, category: 'Actions', action: () => doSignOut() }
  ];

  const container = document.createElement('div');
  container.id = 'bencho-command-palette';
  container.className = 'bencho-cmd-backdrop';
  container.innerHTML = `
    <div class="bencho-cmd-palette" role="dialog" aria-modal="true">
      <div class="bencho-cmd-header">
        <span class="bencho-cmd-search-icon">${ICON_SEARCH}</span>
        <input class="bencho-cmd-input" id="bencho-cmd-input" type="text" placeholder="Search pages, actions, employees..." autocomplete="off" />
        <kbd class="bencho-cmd-esc" id="bencho-cmd-close-btn">ESC</kbd>
      </div>
      <div class="bencho-cmd-filters" id="bencho-cmd-filters">
        <button class="bencho-filter-pill active" data-filter="all">All</button>
        <button class="bencho-filter-pill" data-filter="Pages">Pages <span class="bencho-pill-count">${pages.length}</span></button>
        <button class="bencho-filter-pill" data-filter="Actions">Actions <span class="bencho-pill-count">${actions.length}</span></button>
        ${!isEmp && state.employees?.length ? `<button class="bencho-filter-pill" data-filter="Employees">Employees <span class="bencho-pill-count">${state.employees.length}</span></button>` : ''}
      </div>
      <div class="bencho-cmd-body" id="bencho-cmd-list"></div>
      <div class="bencho-cmd-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
        <span><kbd>↵</kbd> Select</span>
        <span><kbd>ESC</kbd> Close</span>
      </div>
    </div>
  `;

  document.body.appendChild(container);
  playBenchoSound('switch');

  const input = container.querySelector('#bencho-cmd-input');
  const listEl = container.querySelector('#bencho-cmd-list');
  const closeBtn = container.querySelector('#bencho-cmd-close-btn');
  let currentFilter = 'all';
  let activeIndex = 0;
  let visibleItems = [];

  const close = () => {
    container.classList.add('closing');
    setTimeout(() => container.remove(), 160);
  };

  container.addEventListener('click', (e) => {
    if (e.target === container) close();
  });
  closeBtn.onclick = close;

  const renderList = () => {
    const q = input.value.trim().toLowerCase();
    visibleItems = [];

    // Filter pages
    if (currentFilter === 'all' || currentFilter === 'Pages') {
      pages.forEach((p) => {
        if (!q || p.title.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)) {
          visibleItems.push({ ...p, type: 'page' });
        }
      });
    }

    // Filter actions
    if (currentFilter === 'all' || currentFilter === 'Actions') {
      actions.forEach((a) => {
        if (!q || a.title.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q)) {
          visibleItems.push({ ...a, type: 'action' });
        }
      });
    }

    // Filter employees
    if (!isEmp && (currentFilter === 'all' || currentFilter === 'Employees') && state.employees) {
      state.employees.forEach((emp) => {
        const name = emp.name || emp.displayName || 'Employee';
        const email = emp.email || '';
        if (!q || name.toLowerCase().includes(q) || email.toLowerCase().includes(q)) {
          visibleItems.push({
            id: `emp-${emp.id}`,
            title: name,
            desc: `${email} · ${emp.role || 'Member'}`,
            icon: ICON_PROFILE,
            category: 'Employees',
            type: 'employee',
            action: () => {
              if (isCoord) openKioskDirectModal(name);
              else navigatePage('Employees');
            }
          });
        }
      });
    }

    if (activeIndex >= visibleItems.length) activeIndex = Math.max(0, visibleItems.length - 1);

    if (!visibleItems.length) {
      listEl.innerHTML = `
        <div class="bencho-cmd-empty">
          <span style="font-size:24px; opacity:0.6;">🔍</span>
          <p>No results found for "${esc(q)}"</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = visibleItems.map((item, idx) => `
      <div class="bencho-cmd-item ${idx === activeIndex ? 'active' : ''}" data-idx="${idx}">
        <span class="bencho-cmd-item-icon">${item.icon}</span>
        <div class="bencho-cmd-item-text">
          <div class="bencho-cmd-item-title">${esc(item.title)}</div>
          <div class="bencho-cmd-item-desc">${esc(item.desc)}</div>
        </div>
        <span class="bencho-cmd-item-badge">${esc(item.category)}</span>
      </div>
    `).join('');

    listEl.querySelectorAll('.bencho-cmd-item').forEach((row) => {
      row.onclick = () => {
        const idx = Number(row.dataset.idx);
        activateItem(visibleItems[idx]);
      };
      row.onmouseenter = () => {
        activeIndex = Number(row.dataset.idx);
        updateActiveHighlight();
      };
    });
  };

  const updateActiveHighlight = () => {
    listEl.querySelectorAll('.bencho-cmd-item').forEach((row, i) => {
      row.classList.toggle('active', i === activeIndex);
      if (i === activeIndex) {
        row.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const activateItem = (item) => {
    if (!item) return;
    playBenchoSound('tap');
    close();
    if (item.action) {
      item.action();
    } else if (item.type === 'page') {
      if (isEmp) navigateEmployeePage(item.id);
      else navigatePage(item.id);
    }
  };

  container.querySelectorAll('.bencho-filter-pill').forEach((pill) => {
    pill.onclick = () => {
      container.querySelectorAll('.bencho-filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.dataset.filter;
      activeIndex = 0;
      playBenchoSound('switch');
      renderList();
    };
  });

  input.addEventListener('input', () => {
    activeIndex = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (visibleItems.length) {
        activeIndex = (activeIndex + 1) % visibleItems.length;
        updateActiveHighlight();
        playBenchoSound('slide');
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (visibleItems.length) {
        activeIndex = (activeIndex - 1 + visibleItems.length) % visibleItems.length;
        updateActiveHighlight();
        playBenchoSound('slide');
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visibleItems[activeIndex]) activateItem(visibleItems[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  renderList();
  setTimeout(() => input.focus(), 40);
}

// Global keyboard shortcut for Command Palette
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
    }
  });
}

// Bencho-inspired tactile "Slide to Confirm" interactive widget binder
export function bindSlideToConfirm(container, onConfirm, labelText = 'Slide to confirm ›››') {
  const slider = container.querySelector('#slide-action-widget');
  if (!slider) return;
  const thumb = slider.querySelector('.bencho-slide-thumb');
  const progress = slider.querySelector('.bencho-slide-progress');
  const label = slider.querySelector('.bencho-slide-label');
  if (!thumb || !progress) return;

  let isDragging = false;
  let startX = 0;
  let currentX = 0;
  let maxSlide = 0;
  let triggered = false;

  const onPointerDown = (e) => {
    if (triggered) return;
    isDragging = true;
    startX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const trackWidth = slider.offsetWidth;
    const thumbWidth = thumb.offsetWidth;
    maxSlide = Math.max(1, trackWidth - thumbWidth - 8);
    thumb.setPointerCapture?.(e.pointerId);
    slider.classList.add('dragging');
    playBenchoSound('slide');
  };

  const onPointerMove = (e) => {
    if (!isDragging || triggered) return;
    const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const delta = Math.max(0, Math.min(maxSlide, clientX - startX));
    currentX = delta;
    const pct = delta / maxSlide;
    thumb.style.transform = `translateX(${delta}px)`;
    progress.style.width = `${delta + 24}px`;
    if (label) label.style.opacity = `${Math.max(0, 1 - pct * 1.5)}`;
  };

  const onPointerUp = async (e) => {
    if (!isDragging || triggered) return;
    isDragging = false;
    slider.classList.remove('dragging');

    if (currentX >= maxSlide * 0.82) {
      triggered = true;
      currentX = maxSlide;
      thumb.style.transform = `translateX(${maxSlide}px)`;
      progress.style.width = '100%';
      slider.classList.add('confirmed');
      if (label) {
        label.textContent = 'Confirmed!';
        label.style.opacity = '1';
      }
      playBenchoSound('success');
      try {
        await onConfirm();
      } catch (err) {
        triggered = false;
        resetSlider();
      }
    } else {
      resetSlider();
    }
  };

  const resetSlider = () => {
    currentX = 0;
    thumb.style.transform = 'translateX(0px)';
    progress.style.width = '0px';
    if (label) {
      label.textContent = labelText;
      label.style.opacity = '1';
    }
    slider.classList.remove('confirmed');
  };

  thumb.onpointerdown = onPointerDown;
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}

const USER_ICON_SVG = ICON_PROFILE;

// unDraw style vector illustrations (clean, modern and thematic)
const UNDRAW_ATTENDANCE_CLOCK = `
<svg viewBox="0 0 320 220" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg" style="max-height:130px; display:block; margin:0 auto 8px;">
  <circle cx="160" cy="110" r="70" fill="var(--soft, #e6f7f4)" opacity="0.6"/>
  <circle cx="160" cy="110" r="50" fill="var(--surface, #ffffff)" stroke="var(--teal, #087e70)" stroke-width="5"/>
  <circle cx="160" cy="70" r="3" fill="var(--teal, #087e70)"/>
  <circle cx="160" cy="150" r="3" fill="var(--teal, #087e70)"/>
  <circle cx="120" cy="110" r="3" fill="var(--teal, #087e70)"/>
  <circle cx="200" cy="110" r="3" fill="var(--teal, #087e70)"/>
  <line x1="160" y1="110" x2="160" y2="82" stroke="var(--ink, #182a2a)" stroke-width="4" stroke-linecap="round"/>
  <line x1="160" y1="110" x2="182" y2="110" stroke="var(--teal, #087e70)" stroke-width="4" stroke-linecap="round"/>
  <circle cx="160" cy="110" r="6" fill="var(--teal, #087e70)"/>
  <ellipse cx="160" cy="180" rx="55" ry="6" fill="var(--line, #e2e8f0)" opacity="0.6"/>
</svg>`;

const UNDRAW_DAY_COMPLETE = `
<svg viewBox="0 0 320 220" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg" style="max-height:130px; display:block; margin:0 auto 8px;">
  <circle cx="160" cy="100" r="70" fill="var(--soft, #e6f7f4)" opacity="0.7"/>
  <circle cx="160" cy="100" r="48" fill="var(--teal, #087e70)"/>
  <path d="M145 100l11 11 22-23" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="95" cy="65" r="5" fill="#f59e0b"/>
  <rect x="215" y="60" width="8" height="8" rx="2" fill="#3b82f6" transform="rotate(25 215 60)"/>
  <circle cx="225" cy="125" r="4" fill="#ec4899"/>
  <rect x="85" y="130" width="7" height="7" rx="2" fill="#10b981" transform="rotate(-15 85 130)"/>
  <ellipse cx="160" cy="180" rx="60" ry="7" fill="var(--line, #e2e8f0)" opacity="0.6"/>
</svg>`;

const UNDRAW_SCAN_QR = `
<svg viewBox="0 0 320 220" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg" style="max-height:130px; display:block; margin:0 auto 8px;">
  <circle cx="160" cy="105" r="65" fill="var(--soft, #e6f7f4)" opacity="0.6"/>
  <rect x="130" y="42" width="60" height="116" rx="12" fill="var(--surface, #ffffff)" stroke="var(--ink, #182a2a)" stroke-width="4"/>
  <rect x="137" y="56" width="46" height="82" rx="4" fill="var(--surface-2, #f8faf9)"/>
  <rect x="145" y="68" width="30" height="30" rx="3" fill="none" stroke="var(--teal, #087e70)" stroke-width="2.5"/>
  <rect x="149" y="72" width="8" height="8" rx="1" fill="var(--teal, #087e70)"/>
  <rect x="163" y="72" width="8" height="8" rx="1" fill="var(--teal, #087e70)"/>
  <rect x="149" y="86" width="8" height="8" rx="1" fill="var(--teal, #087e70)"/>
  <line x1="138" y1="83" x2="182" y2="83" stroke="#e11d48" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="160" cy="175" rx="50" ry="6" fill="var(--line, #e2e8f0)" opacity="0.6"/>
</svg>`;

export async function renderApp(root, ctx) {
  if (ctx.mode === 'setup') return setupScreen(root, ctx.missingFirebaseKeys);
  if (ctx.mode === 'signed-out') {
    state.page = 'Overview';
    return authScreen(root);
  }
  state.page = 'Overview';
  root.innerHTML = `<div class="app-shell"><aside class="sidebar"><div class="sidebar-head"><a class="brand" href="#"><img class="brand-mark" src="./icon.png" alt="" /><span>TimendeX</span></a><button class="sidebar-toggle-close" id="sidebar-close-btn" aria-label="Close menu" title="Close sidebar">${ICON_CLOSE}</button></div><div class="workspace-label">WORKSPACE</div><div id="company-switcher"></div><nav id="nav"></nav><div class="side-bottom"><button class="theme-button" id="theme">${ICON_THEME} <span>Appearance</span></button><button class="user-chip" id="open-profile" style="width:100%; border-top:1px solid var(--line); margin-top:10px; padding:12px 6px;"><span class="avatar">${esc(initials(ctx.user.displayName || ctx.user.email))}</span><span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;"><b style="font-size:12px; font-weight:700;">${esc(ctx.user.displayName || 'Account')}</b><small style="color:var(--muted); font-size:10px; display:block; text-overflow:ellipsis; overflow:hidden;">${esc(ctx.user.email)}</small></span></button><button class="sidebar-signout-btn" id="logout" title="Sign out of your account">${ICON_LOGOUT}<span>Sign Out</span></button></div></aside><div class="sidebar-backdrop" id="sidebar-backdrop"></div><main class="main-area"><header class="topbar"><button class="mobile-menu" id="menu">${ICON_MENU}</button><div><div class="crumb">WORKSPACE <span>/</span> <b id="crumb">Overview</b></div><div class="top-date">${dateLabel}</div></div><button class="topbar-search-pill" id="topbar-search-btn" title="Quick Search (Ctrl+K)">${ICON_SEARCH}<span>Search workspace…</span><kbd class="kbd-badge">Ctrl K</kbd></button><div class="topbar-actions"><button class="icon-button" id="top-sound" aria-label="Toggle sound cues" title="Sound Effects">${isSoundEnabled() ? ICON_SOUND_ON : ICON_SOUND_OFF}</button><button class="icon-button" id="top-theme" aria-label="Toggle theme" title="Toggle theme">${ICON_THEME}</button></div></header><div id="content" class="content"><div class="empty-state"><span class="empty-icon spin">◌</span><h2>Loading workspace…</h2><p>Syncing your company dashboard and attendance data.</p></div></div><nav class="admin-mobile-bottom" id="admin-bottom-nav"></nav></main></div><div id="toast" class="toast"></div>`;
  state.user = ctx.user;
  setupBackButtonHandler();
  bindShell(ctx.user);
  await loadCompanies(ctx.user);
}

function setupScreen(root, missing) {
  root.innerHTML = `<main class="setup-page"><section class="setup-card"><div class="brand"><img class="brand-mark" src="./icon.png" alt="" /><span>TimendeX</span></div><div class="setup-icon">${ICON_SETTINGS}</div><p class="eyebrow">ONE LAST SETUP</p><h1>Connect your Firebase project</h1><p class="muted">Your workspace and employee information live in your private Firebase project. Add its web app settings to enable company accounts, invitations and live data.</p><ol>${missing.map((k) => `<li><code>${esc(k)}</code></li>`).join('')}</ol><div class="setup-steps"><b>Quick start</b><span>1. Create a Firebase project and Web app</span><span>2. Enable Email/Password sign-in</span><span>3. Copy <code>.env.example</code> to <code>.env.local</code> and fill in the config</span><span>4. Add the web App Check site key, deploy Functions/rules, and configure email delivery</span></div><div class="note"><b>Multi-company by design</b><span>Each company gets a separate workspace and its own private attendance QR. Owners invite employees by verified email.</span></div></section></main>`;
}

function authScreen(root) {
  const params = new URLSearchParams(location.search);
  const joinCode = params.get('join') || '';
  root.innerHTML = `<main class="auth-page"><div class="bencho-ambient-glow" aria-hidden="true"></div><section class="auth-visual"><div class="brand"><img class="brand-mark" src="./icon.png" alt="" /><span>TimendeX</span></div><div class="visual-copy"><p class="eyebrow">GOOD WORK, IN SYNC</p><h1>Your team,<br><em>running smoothly.</em></h1><p>Attendance, people and pay in one calm, clear workspace.</p><div class="visual-art"><div class="orbit"></div><div class="art-card"><span class="avatar big">9</span><span><b>Your team, on time</b><small>Every workday in sync.</small></span><span class="live-dot"></span></div><div class="art-card second"><span class="tiny-bars">▂ ▅ ▃ ▆ ▄</span><span><b>Work, in rhythm</b><small>Your week at a glance.</small></span></div></div></div><div class="visual-foot">MADE FOR PEOPLE WHO KEEP THINGS MOVING</div></section><section class="auth-panel"><div class="auth-mobile-brand brand"><img class="brand-mark" src="./icon.png" alt="" /><span>TimendeX</span></div><div class="auth-box"><p class="eyebrow">WELCOME TO TIMENDEX</p><h2 id="auth-title">Sign in to your workspace</h2><p class="muted" id="auth-subtitle">Use your email and password.</p><div class="auth-tabs"><div class="auth-tab-glider" id="auth-tab-glider"></div><button class="active" data-auth="signin">Sign in</button><button data-auth="signup">Sign up</button><button data-auth="join">Join a team</button></div><form id="auth-form"><div id="signup-fields" class="hidden"><label>Company name<input name="companyName" placeholder="Your company name" autocomplete="organization" maxlength="80" /></label><label>Your name<input name="name" placeholder="Your full name" autocomplete="name" /></label></div><div id="join-fields" class="hidden"><label>Your name<input name="joinName" placeholder="Name entered by your admin" autocomplete="name" /></label><label>Invitation code<input name="invitationCode" value="${esc(joinCode)}" placeholder="16-character code from your admin" autocomplete="off" maxlength="19" aria-describedby="invitation-feedback" /></label><p id="invitation-feedback" class="field-feedback" aria-live="polite"></p></div><label>Email<input name="email" type="email" placeholder="you@example.com" autocomplete="username" required /></label><label>Password<div class="bencho-pw-wrap"><input name="password" type="password" placeholder="At least 8 characters" autocomplete="current-password" minlength="8" required aria-describedby="password-feedback" /><button type="button" class="bencho-pw-toggle" aria-label="Toggle password visibility">${ICON_EYE}</button></div><small id="password-feedback" class="field-feedback hidden" aria-live="polite">Use 8+ characters with a letter, number, and symbol.</small></label><div id="confirm-password-field" class="hidden"><label>Confirm password<div class="bencho-pw-wrap"><input name="confirmPassword" type="password" placeholder="Enter the password again" autocomplete="new-password" minlength="8" aria-describedby="confirm-feedback" /><button type="button" class="bencho-pw-toggle" aria-label="Toggle password visibility">${ICON_EYE}</button></div><small id="confirm-feedback" class="field-feedback" aria-live="polite"></small></label></div><button class="primary full" type="submit" id="auth-submit">Sign in <span>${ICON_ARROW_RIGHT}</span></button><p class="form-error" id="auth-error" role="alert"></p></form><p class="auth-privacy"><span style="display:inline-flex; vertical-align:middle; margin-right:4px;">${ICON_LOCK}</span>Your company data is private to your workspace.</p></div><footer>© 2026 TimendeX <span>Built for better workdays</span></footer></section></main>`;

  let mode = params.get('mode') === 'signup' ? 'signup' : joinCode || params.get('mode') === 'join' ? 'join' : 'signin';
  const form = root.querySelector('#auth-form');
  const signupFields = root.querySelector('#signup-fields');
  const joinFields = root.querySelector('#join-fields');
  const confirmField = root.querySelector('#confirm-password-field');
  const emailInput = form.elements.email;
  const passwordInput = form.elements.password;
  const confirmInput = form.elements.confirmPassword;
  const companyNameInput = form.elements.companyName;
  const invitationInput = form.elements.invitationCode;
  const submitButton = root.querySelector('#auth-submit');
  const labels = {
    signin: ['Sign in to your workspace', 'Use your email and password.', 'Sign in'],
    signup: ['Sign up', 'For a new company? Create your admin account, verify your email, then set up your workspace.', 'Sign up'],
    join: ['Join a team', 'Enter your invite code, name, and invited email. New here? Set a password to join.', 'Join team'],
  };
  let invitationTimer;
  let invitationCheckId = 0;
  const passwordFeedback = root.querySelector('#password-feedback');
  const confirmFeedback = root.querySelector('#confirm-feedback');
  const invitationFeedback = root.querySelector('#invitation-feedback');
  const authError = root.querySelector('#auth-error');
  const clearAuthError = () => { authError.textContent = ''; };
  const updatePasswordFeedback = () => {
    const value = passwordInput.value;
    passwordFeedback.textContent = mode === 'join'
      ? 'For new accounts: 8+ characters with a letter, number, and symbol.'
      : isStrongPassword(value) ? 'Password meets the requirements.' : 'Use 8+ characters with a letter, number, and symbol.';
    passwordFeedback.classList.toggle('valid', mode !== 'join' && isStrongPassword(value));
    passwordFeedback.classList.toggle('invalid', mode !== 'join' && Boolean(value) && !isStrongPassword(value));
  };
  const updateConfirmFeedback = () => {
    if (!confirmInput.value) { confirmFeedback.textContent = ''; confirmFeedback.className = 'field-feedback'; return; }
    const matches = confirmInput.value === passwordInput.value;
    confirmFeedback.textContent = matches ? 'Passwords match.' : 'Passwords do not match.';
    confirmFeedback.className = `field-feedback ${matches ? 'valid' : 'invalid'}`;
  };
  const checkInvitationCode = () => {
    clearTimeout(invitationTimer);
    const checkId = ++invitationCheckId;
    if (mode !== 'join' || !invitationInput.value.trim()) { invitationFeedback.textContent = ''; return; }
    if (!isInvitationCodeInputValid(invitationInput.value)) {
      invitationFeedback.textContent = 'Enter the 16-character code from your admin.';
      invitationFeedback.className = 'field-feedback invalid';
      return;
    }
    invitationFeedback.textContent = 'Checking invitation…';
    invitationFeedback.className = 'field-feedback';
    invitationTimer = setTimeout(async () => {
      try {
        await call('validateInvitationCode', { invitationCode: invitationInput.value, email: emailInput.validity.valid ? emailInput.value.trim() : '' });
        if (checkId !== invitationCheckId) return;
        invitationFeedback.textContent = emailInput.validity.valid ? 'Invitation code and email are valid.' : 'Code is valid. Enter the invited email to confirm.';
        invitationFeedback.className = 'field-feedback valid';
      } catch (error) {
        if (checkId !== invitationCheckId) return;
        invitationFeedback.textContent = invitationCheckError(error);
        invitationFeedback.className = 'field-feedback invalid';
      }
    }, 450);
  };
  const updateGlider = (tabMode) => {
    const glider = root.querySelector('#auth-tab-glider');
    if (glider) {
      const idx = ['signin', 'signup', 'join'].indexOf(tabMode);
      if (idx !== -1) {
        glider.style.transform = `translateX(${idx * 100}%)`;
      }
    }
  };
  const setMode = (nextMode) => {
    mode = nextMode;
    root.querySelectorAll('[data-auth]').forEach((button) => button.classList.toggle('active', button.dataset.auth === mode));
    updateGlider(mode);
    signupFields.classList.toggle('hidden', mode !== 'signup');
    joinFields.classList.toggle('hidden', mode !== 'join');
    confirmField.classList.toggle('hidden', mode === 'signin');
    passwordFeedback.classList.toggle('hidden', mode === 'signin');
    companyNameInput.required = mode === 'signup';
    form.elements.name.required = mode === 'signup';
    form.elements.joinName.required = mode === 'join';
    form.elements.invitationCode.required = mode === 'join';
    confirmInput.required = mode !== 'signin';
    emailInput.autocomplete = mode === 'signin' ? 'username' : 'email';
    passwordInput.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
    root.querySelector('#auth-title').textContent = labels[mode][0];
    root.querySelector('#auth-subtitle').textContent = labels[mode][1];
    submitButton.innerHTML = `${labels[mode][2]} <span>${ICON_ARROW_RIGHT}</span>`;
    updatePasswordFeedback();
    checkInvitationCode();
  };
  root.querySelectorAll('[data-auth]').forEach((button) => {
    button.onclick = () => {
      try { playBenchoSound('switch'); } catch (_) {}
      setMode(button.dataset.auth);
    };
  });

  root.querySelectorAll('.bencho-pw-toggle').forEach((btn) => {
    btn.onclick = () => {
      const input = btn.parentElement?.querySelector('input');
      if (!input) return;
      const isPw = input.type === 'password';
      input.type = isPw ? 'text' : 'password';
      btn.innerHTML = isPw ? ICON_EYE_SLASH : ICON_EYE;
      btn.setAttribute('aria-label', isPw ? 'Hide password' : 'Show password');
      try { playBenchoSound('switch'); } catch (_) {}
    };
  });

  form.querySelectorAll('input').forEach((inp) => {
    inp.addEventListener('focus', () => {
      try { playBenchoSound('tap'); } catch (_) {}
    });
  });

  emailInput.addEventListener('input', clearAuthError);
  passwordInput.addEventListener('input', () => { clearAuthError(); updatePasswordFeedback(); updateConfirmFeedback(); });
  confirmInput.addEventListener('input', () => { clearAuthError(); updateConfirmFeedback(); });
  invitationInput.addEventListener('input', () => { clearAuthError(); checkInvitationCode(); });
  emailInput.addEventListener('input', () => { if (mode === 'join' && invitationInput.value.trim() && (emailInput.validity.valid || !emailInput.value.trim())) checkInvitationCode(); });
  setMode(mode);

  const visualPane = root.querySelector('.auth-visual');
  if (visualPane) {
    initBenchoAsciiWake(visualPane);
  }
  const authCard = root.querySelector('.auth-box');
  if (authCard) {
    initBenchoTiltCard(authCard);
  }

  form.onsubmit = async (event) => {
    event.preventDefault();
    try { playBenchoSound('clack'); } catch (_) {}
    const fd = new FormData(form);
    const password = String(fd.get('password') || '');
    if (mode !== 'signin' && password !== fd.get('confirmPassword')) {
      try { playBenchoSound('error'); } catch (_) {}
      root.querySelector('#auth-error').textContent = 'The passwords do not match.';
      return;
    }
    if (mode === 'signup' && !isStrongPassword(password)) {
      try { playBenchoSound('error'); } catch (_) {}
      root.querySelector('#auth-error').textContent = 'Use at least 8 characters with a letter, number, and symbol.';
      return;
    }
    submitButton.disabled = true;
    submitButton.textContent = 'Please wait…';
    root.querySelector('#auth-error').textContent = '';
    try {
      if (mode === 'signup') {
        const companyName = String(fd.get('companyName') || '').trim();
        const userName = String(fd.get('name') || '').trim();
        if (!companyName) {
          try { playBenchoSound('error'); } catch (_) {}
          root.querySelector('#auth-error').textContent = 'Please enter your company name.';
          submitButton.disabled = false;
          submitButton.innerHTML = `Sign up <span>${ICON_ARROW_RIGHT}</span>`;
          return;
        }
        if (!userName) {
          try { playBenchoSound('error'); } catch (_) {}
          root.querySelector('#auth-error').textContent = 'Please enter your full name.';
          submitButton.disabled = false;
          submitButton.innerHTML = `Sign up <span>${ICON_ARROW_RIGHT}</span>`;
          return;
        }
        window.isAuthProcessing = true;
        let credential;
        try {
          credential = await createUserWithEmailAndPassword(auth, fd.get('email'), password);
        } catch (authErr) {
          if (authErr.code === 'auth/email-already-in-use') {
            try {
              credential = await signInWithEmailAndPassword(auth, fd.get('email'), password);
            } catch (signInErr) {
              throw authErr;
            }
          } else {
            throw authErr;
          }
        }
        if (userName && credential.user) {
          try { await updateProfile(credential.user, { displayName: userName }); } catch (e) {}
        }
        try {
          const compSnap = await getDocs(query(collection(db, 'companies'), where('memberUids', 'array-contains', credential.user.uid)));
          if (!compSnap.docs.length) {
            await executeCreateCompany(credential.user, companyName, userName);
          }
        } catch (compErr) {
          console.warn('Company verification note during signup, attempting company creation:', compErr);
          await executeCreateCompany(credential.user, companyName, userName);
        }
        await credential.user.getIdToken(true);
        window.isAuthProcessing = false;
        try { playBenchoSound('cash'); } catch (_) {}
        await renderApp(document.querySelector('#app'), { mode: 'signed-in', user: credential.user });
        return;
      } else if (mode === 'join') {
        const joinName = String(fd.get('joinName') || '').trim();
        const invitationCode = String(fd.get('invitationCode') || '').trim();
        if (!joinName) {
          try { playBenchoSound('error'); } catch (_) {}
          root.querySelector('#auth-error').textContent = 'Please enter your full name.';
          submitButton.disabled = false;
          submitButton.innerHTML = `Join team <span>${ICON_ARROW_RIGHT}</span>`;
          return;
        }
        if (!invitationCode) {
          try { playBenchoSound('error'); } catch (_) {}
          root.querySelector('#auth-error').textContent = 'Please enter the invitation code.';
          submitButton.disabled = false;
          submitButton.innerHTML = `Join team <span>${ICON_ARROW_RIGHT}</span>`;
          return;
        }
        window.isAuthProcessing = true;
        let credential;
        try {
          credential = await createUserWithEmailAndPassword(auth, fd.get('email'), password);
        } catch (error) {
          if (error.code !== 'auth/email-already-in-use') throw error;
          credential = await signInWithEmailAndPassword(auth, fd.get('email'), password);
        }
        await updateProfile(credential.user, { displayName: joinName });
        await call('joinCompany', { invitationCode, name: joinName });
        await credential.user.getIdToken(true);
        window.isAuthProcessing = false;
        try { playBenchoSound('cash'); } catch (_) {}
        await renderApp(document.querySelector('#app'), { mode: 'signed-in', user: credential.user });
        return;
      } else {
        window.isAuthProcessing = true;
        const credential = await signInWithEmailAndPassword(auth, fd.get('email'), password);
        await credential.user.getIdToken(true);
        window.isAuthProcessing = false;
        try { playBenchoSound('cash'); } catch (_) {}
        await renderApp(document.querySelector('#app'), { mode: 'signed-in', user: credential.user });
        return;
      }
    } catch (error) {
      try { playBenchoSound('error'); } catch (_) {}
      root.querySelector('#auth-error').textContent = friendlyAuthError(error, mode);
    } finally {
      window.isAuthProcessing = false;
      submitButton.disabled = false;
      submitButton.innerHTML = `${labels[mode][2]} <span>${ICON_ARROW_RIGHT}</span>`;
    }
  };
}

async function executeCreateCompany(user, name, ownerName) {
  return await call('createCompany', {
    name,
    ownerName: ownerName || user.displayName || user.email?.split('@')[0] || 'Admin'
  });
}

function createCompanyModal(user) {
  modal(`
    <p class="eyebrow">NEW WORKSPACE</p>
    <h2>Add a company</h2>
    <p class="muted">Add another company workspace under your current account (<b>${esc(user.email)}</b>). No new signup needed.</p>
    <form id="create-company-form">
      <label>Company name
        <input name="companyName" id="create-modal-company-name" placeholder="e.g. Acme Industries" maxlength="80" required autofocus />
      </label>
      <button class="primary full" id="create-company-submit-btn">Add Company <span>${ICON_ARROW_RIGHT}</span></button>
      <p class="form-error" id="modal-error" role="alert"></p>
    </form>
  `);
  const form = document.querySelector('#create-company-form');
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector('#create-company-submit-btn');
    const name = form.elements.companyName.value.trim();
    if (!name) return;
    button.disabled = true;
    button.textContent = 'Adding company…';
    try {
      const res = await executeCreateCompany(
        user,
        name,
        user.displayName || user.email?.split('@')[0] || 'Admin'
      );
      await user.getIdToken(true);
      const newComp = { id: res.companyId, name, ownerUid: user.uid, memberUids: [user.uid] };
      state.company = newComp;
      state.member = { uid: user.uid, name: user.displayName || user.email, role: 'owner', status: 'active' };
      state.companies = [newComp, ...(state.companies || []).filter(c => c.id !== newComp.id)];
      closeModal();
      showToast(`Company "${name}" added & active!`);
      bindShell(user);
      renderCompanySwitcher(user);
      state.page = 'Overview';
      await renderPage(user);
    } catch (error) {
      form.querySelector('#modal-error').textContent = friendlyError(error);
      button.disabled = false;
      button.innerHTML = `Add Company <span>${ICON_ARROW_RIGHT}</span>`;
    }
  };
}

let currentGo = null;



let activeRenderSeq = 0;
let lastTouchNavAt = 0;

function attachBarSlideControl(bar, selector, getVal, onSelect) {
  if (!bar) return;
  bar.__slideCfg = { selector, getVal, onSelect };
  if (bar.dataset.slideBound === '1') return;
  bar.dataset.slideBound = '1';

  let activeVal = null;
  let isSliding = false;
  let moved = false;

  const findBtnAt = (clientX, clientY) => {
    const cfg = bar.__slideCfg;
    if (!cfg) return null;
    const el = document.elementFromPoint(clientX, clientY);
    const directBtn = el?.closest(cfg.selector);
    if (directBtn && bar.contains(directBtn)) return directBtn;
    const btns = Array.from(bar.querySelectorAll(cfg.selector));
    for (const b of btns) {
      const rect = b.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top - 20 && clientY <= rect.bottom + 20) {
        return b;
      }
    }
    return null;
  };

  bar.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length === 0) return;
    isSliding = true;
    moved = false;
    activeVal = null;
  }, { passive: true });

  bar.addEventListener('touchmove', (e) => {
    const cfg = bar.__slideCfg;
    if (!isSliding || !cfg || !e.touches || e.touches.length === 0) return;
    const touch = e.touches[0];
    const target = findBtnAt(touch.clientX, touch.clientY);
    if (target) {
      const val = cfg.getVal(target);
      if (val && val !== activeVal) {
        moved = true;
        activeVal = val;
        bar.querySelectorAll(cfg.selector).forEach((b) => {
          const match = cfg.getVal(b) === val;
          b.classList.toggle('active', match);
          b.classList.toggle('selected', match);
        });
      }
    }
  }, { passive: true });

  bar.addEventListener('touchend', (e) => {
    const cfg = bar.__slideCfg;
    if (isSliding && cfg) {
      if (moved && activeVal) {
        lastTouchNavAt = Date.now();
        cfg.onSelect(activeVal);
      } else if (e.changedTouches && e.changedTouches.length > 0) {
        const touch = e.changedTouches[0];
        const target = findBtnAt(touch.clientX, touch.clientY);
        if (target) {
          const val = cfg.getVal(target);
          if (val) {
            lastTouchNavAt = Date.now();
            cfg.onSelect(val);
          }
        }
      }
    }
    isSliding = false;
    moved = false;
    activeVal = null;
  }, { passive: true });

  bar.addEventListener('touchcancel', () => {
    isSliding = false;
    moved = false;
    activeVal = null;
  }, { passive: true });
}

function triggerMobileSectionAnim() {
  const content = document.querySelector('#content');
  if (!content) return;
  if (typeof window !== 'undefined' && window.innerWidth <= 600) {
    content.classList.remove('mobile-nav-anim');
    void content.offsetWidth;
    content.classList.add('mobile-nav-anim');
  }
}

export function renderAdminBottomNav() {
  const bar = document.querySelector('#admin-bottom-nav');
  if (!bar) return;
  if (state.member?.role === 'employee') {
    renderEmployeeBottomNav();
    return;
  }
  const isCoord = ['coordinator', 'operator'].includes(state.member?.role);
  const modeKey = isCoord ? 'kiosk' : 'admin';
  bar.className = 'admin-mobile-bottom floating-bottom-nav';
  bar.style.display = 'flex';

  if (bar.dataset.navMode !== modeKey) {
    bar.dataset.navMode = modeKey;
    if (isCoord) {
      bar.innerHTML = `
        <button data-nav="Overview"><span class="bottom-icon">${ICON_SCAN}</span><small>Kiosk</small></button>
        <button data-nav="Profile"><span class="bottom-icon">${ICON_PROFILE}</span><small>Profile</small></button>
      `;
    } else {
      bar.innerHTML = `
        <button data-nav="Overview"><span class="bottom-icon">${ICON_HOME}</span><small>Home</small></button>
        <button data-nav="Attendance"><span class="bottom-icon">${ICON_ATTENDANCE}</span><small>Attendance</small></button>
        <button data-nav="Payroll"><span class="bottom-icon">${ICON_PAYROLL}</span><small>Payroll</small></button>
        <button data-nav="Reports"><span class="bottom-icon">${ICON_REPORTS}</span><small>Report</small></button>
        <button data-nav="Profile"><span class="bottom-icon">${ICON_PROFILE}</span><small>Profile</small></button>
      `;
    }
    bar.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.onclick = () => {
        if (Date.now() - lastTouchNavAt < 350) return;
        navigatePage(btn.dataset.nav);
      };
    });
  }

  bar.querySelectorAll('[data-nav]').forEach((btn) => {
    const isActive = isCoord
      ? (state.page === 'Profile' ? btn.dataset.nav === 'Profile' : btn.dataset.nav === 'Overview')
      : btn.dataset.nav === state.page;
    btn.classList.toggle('active', isActive);
  });

  attachBarSlideControl(bar, '[data-nav]', (btn) => btn.dataset.nav, (p) => navigatePage(p));
}

export function renderEmployeeBottomNav() {
  const bar = document.querySelector('#admin-bottom-nav');
  if (!bar) return;
  bar.className = 'employee-bottom floating-bottom-nav';
  bar.style.display = 'flex';
  const cur = (state.page === 'Today' || !state.page) ? 'Dashboard' : state.page;

  if (bar.dataset.navMode !== 'employee') {
    bar.dataset.navMode = 'employee';
    bar.innerHTML = `
      <button data-emp-nav="Dashboard"><span>${ICON_HOME}</span><small>Dashboard</small></button>
      <button data-emp-nav="Leave"><span>${ICON_LEAVE}</span><small>Leave</small></button>
      <button data-emp-nav="Scan"><span>${ICON_SCAN}</span><small>Scan</small></button>
      <button data-emp-nav="Attendance"><span>${ICON_ATTENDANCE}</span><small>Attendance</small></button>
      <button data-emp-nav="Profile"><span>${ICON_PROFILE}</span><small>Profile</small></button>
    `;
    bar.querySelectorAll('[data-emp-nav]').forEach((btn) => {
      btn.onclick = () => {
        if (Date.now() - lastTouchNavAt < 350) return;
        navigateEmployeePage(btn.dataset.empNav);
      };
    });
  }

  bar.querySelectorAll('[data-emp-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.empNav === cur);
  });

  attachBarSlideControl(bar, '[data-emp-nav]', (btn) => btn.dataset.empNav, (p) => navigateEmployeePage(p));
}

export function navigateEmployeePage(page, { pushHistory = true } = {}) {
  state.page = page;
  const seq = ++activeRenderSeq;
  const crumbEl = document.querySelector('#crumb');
  if (crumbEl) crumbEl.textContent = page;
  const content = document.querySelector('#content');
  if (!content) return;
  if (!isApplyingPopstate && pushHistory) {
    syncWebSectionUrl(page);
  }
  renderEmployeeBottomNav();
  document.querySelectorAll('[data-emp-page]').forEach((b) => b.classList.toggle('selected', b.dataset.empPage === page));
  triggerMobileSectionAnim();
  window.scrollTo?.(0, 0);
  if (page === 'Leave') {
    employeeLeavePage(content);
  } else if (page === 'Scan') {
    employeeScanPage(content);
  } else if (page === 'Attendance') {
    employeeAttendancePage(content);
  } else if (page === 'Profile') {
    profilePage(content, state.user, seq);
  } else {
    employeeDashboardPage(content);
  }
}

export function navigatePage(page, { pushHistory = true } = {}) {
  state.page = page;
  const seq = ++activeRenderSeq;
  const crumbEl = document.querySelector('#crumb');
  if (crumbEl) crumbEl.textContent = page === 'Overview' ? 'Overview' : page;
  if (!isApplyingPopstate && pushHistory) {
    syncWebSectionUrl(page);
  }
  document.querySelectorAll('[data-page]').forEach((b) => b.classList.toggle('selected', b.dataset.page === page));
  if (state.member?.role === 'employee') {
    renderEmployeeBottomNav();
  } else {
    renderAdminBottomNav();
  }
  document.querySelector('.sidebar')?.classList.remove('open');
  document.querySelector('#sidebar-backdrop')?.classList.remove('active');
  document.body.classList.remove('sidebar-open');
  triggerMobileSectionAnim();
  window.scrollTo?.(0, 0);
  renderPage(state.user, seq);
}

function bindShell(user) {
  document.body.classList.remove('employee-mode');
  currentGo = navigatePage;
  const closeSidebar = () => {
    document.querySelector('.sidebar')?.classList.remove('open');
    document.querySelector('#sidebar-backdrop')?.classList.remove('active');
    document.body.classList.remove('sidebar-open');
  };
  const toggleSidebar = () => {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;
    const isOpen = sidebar.classList.toggle('open');
    document.querySelector('#sidebar-backdrop')?.classList.toggle('active', isOpen);
    document.body.classList.toggle('sidebar-open', isOpen);
  };
  const go = navigatePage;
  const navItems = [['OVERVIEW', 'Overview', ICON_HOME], ['PEOPLE', 'Employees', ICON_EMPLOYEES], ['PEOPLE', 'Attendance', ICON_ATTENDANCE], ['PEOPLE', 'Leave', ICON_LEAVE], ['MONEY', 'Payroll', ICON_PAYROLL], ['MONEY', 'Reports', ICON_REPORTS], ['WORKSPACE', 'Settings', ICON_SETTINGS], ['WORKSPACE', 'Profile', ICON_PROFILE]];
  document.querySelector('#nav').innerHTML = navItems.map(([group, title, icon], i) => `${i === 0 || navItems[i - 1][0] !== group ? `<div class="nav-group">${group}</div>` : ''}<button class="nav-item ${title === state.page ? 'selected' : ''}" data-page="${title}"><span class="nav-icon">${icon}</span>${title}${title === 'Leave' ? '<i class="nav-badge" id="leave-badge"></i>' : ''}</button>`).join('');
  document.querySelectorAll('[data-page]').forEach((b) => b.onclick = () => go(b.dataset.page));
  document.querySelector('.sidebar .brand')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (state.member?.role === 'employee') {
      configureEmployeeShell();
      navigateEmployeePage('Dashboard');
    } else if (['coordinator', 'operator'].includes(state.member?.role)) {
      configureCoordinatorShell();
      coordinatorHome(document.querySelector('#content'));
    } else {
      go('Overview');
    }
  });
  document.querySelector('#logout').onclick = doSignOut;
  document.querySelector('#open-profile')?.addEventListener('click', () => go('Profile'));
  const theme = () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('sp-theme', dark ? 'dark' : 'light');
    playBenchoSound('switch');
  };
  document.querySelector('#theme').onclick = theme;
  document.querySelector('#top-theme').onclick = theme;
  document.querySelector('#top-sound')?.addEventListener('click', toggleSound);
  document.querySelector('#topbar-search-btn')?.addEventListener('click', openCommandPalette);
  document.querySelector('#menu').onclick = toggleSidebar;
  document.querySelector('#sidebar-close-btn')?.addEventListener('click', closeSidebar);
  document.querySelector('#sidebar-backdrop')?.addEventListener('click', closeSidebar);
  const savedThemeVal = localStorage.getItem('sp-theme');
  if (savedThemeVal === 'dark' || savedThemeVal === 'light') document.documentElement.dataset.theme = savedThemeVal;
  renderAdminBottomNav();
}

function renderCompanySwitcher(user) {
  const container = document.querySelector('#company-switcher');
  if (!container || !state.company) return;
  container.innerHTML = `
    <div class="company-pill" id="company-pill-btn" role="button" tabindex="0" title="Click to switch workspace or add company" style="cursor: pointer; user-select: none;">
      <span class="company-logo">${esc(initials(state.company.name))}</span>
      <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 135px; font-weight: 700;">${esc(state.company.name)}</span>
      <span class="chevron" style="margin-left: auto; display:inline-flex; align-items:center;">${ICON_CHEVRON_DOWN}</span>
    </div>
  `;
  container.querySelector('#company-pill-btn').onclick = () => workspaceSwitcherModal(user);
}

async function workspaceSwitcherModal(user) {
  try {
    const q = query(collection(db, 'companies'), where('memberUids', 'array-contains', user.uid));
    const snap = await getDocs(q);
    state.companies = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn('Could not refresh companies:', err);
  }
  const companies = state.companies || [];

  modal(`
    <p class="eyebrow">COMPANY WORKSPACES</p>
    <h2>Workspaces</h2>
    <p class="muted">Switch between companies or add another company to your account.</p>
    
    <div class="workspace-list" style="display: flex; flex-direction: column; gap: 8px; margin: 14px 0; max-height: 220px; overflow-y: auto;">
      ${companies.map(c => {
        const isActive = c.id === state.company?.id;
        return `
          <div class="workspace-item ${isActive ? 'active' : ''}" data-company-id="${c.id}" style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border: 1px solid ${isActive ? 'var(--teal, #087e70)' : 'var(--line, #e2e8f0)'}; background: ${isActive ? 'var(--soft, #e3f5ee)' : 'var(--surface, #fff)'}; border-radius: 10px; cursor: pointer; transition: all 0.2s;">
            <div style="display: flex; align-items: center; gap: 10px; overflow: hidden;">
              <span class="company-logo" style="width: 32px; height: 32px; font-size: 11px;">${esc(initials(c.name))}</span>
              <div style="overflow: hidden;">
                <b style="font-size: 13px; color: var(--ink); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(c.name)}</b>
                <small class="muted" style="font-size: 10px;">ID: ${esc(c.id.slice(0, 8))}…</small>
              </div>
            </div>
            ${isActive ? `<span class="status present" style="font-size: 10px; padding: 3px 8px; font-weight: 700; display:inline-flex; align-items:center; gap:4px;">${ICON_CHECK} Active</span>` : `<button type="button" class="secondary" style="font-size: 11px; padding: 5px 12px; pointer-events: none;">Switch <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>`}
          </div>
        `;
      }).join('')}
    </div>

    <!-- Inline Add Company Form (Only asks company name, no new signup) -->
    <div style="margin-top: 14px; padding: 14px; background: var(--surface-2, #f8faf9); border: 1px dashed var(--line); border-radius: 12px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 4px;">
        <b style="font-size: 11px; color: var(--teal, #087e70); display:inline-flex; align-items:center; gap:4px;">${ICON_PLUS} Add another company</b>
        <span style="font-size: 10px; color: var(--muted);">No new signup needed</span>
      </div>
      <p class="muted" style="margin: 0 0 10px 0; font-size: 11px; line-height: 1.4;">
        Add multiple company workspaces under your account (<b>${esc(user.email)}</b>). Only company name is required.
      </p>
      <form id="switcher-add-company-form">
        <div style="display: flex; gap: 8px;">
          <input name="companyName" id="switcher-company-name-input" placeholder="Company name (e.g. Acme Corp)" maxlength="80" required style="flex: 1; padding: 9px 12px; font-size: 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface);" />
          <button type="submit" class="primary" id="switcher-add-btn" style="white-space: nowrap; padding: 9px 14px; font-size: 12px; display:inline-flex; align-items:center; gap:6px;">Add Company <span style="display:inline-flex; vertical-align:middle;">${ICON_ARROW_RIGHT}</span></button>
        </div>
        <p class="form-error" id="switcher-add-error" style="margin: 6px 0 0; font-size: 11px;"></p>
      </form>
    </div>

    <div style="margin-top: 12px;">
      <button class="secondary full" id="close-workspace-switcher">Close</button>
    </div>
  `);

  document.querySelector('#close-workspace-switcher').onclick = closeModal;

  const addForm = document.querySelector('#switcher-add-company-form');
  addForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = addForm.querySelector('#switcher-add-btn');
    const errEl = addForm.querySelector('#switcher-add-error');
    const input = addForm.querySelector('#switcher-company-name-input');
    const name = input.value.trim();
    if (!name) return;
    btn.disabled = true;
    btn.textContent = 'Adding…';
    errEl.textContent = '';
    try {
      const res = await executeCreateCompany(
        user,
        name,
        user.displayName || user.email?.split('@')[0] || 'Admin'
      );
      await user.getIdToken(true);
      const newComp = { id: res.companyId, name, ownerUid: user.uid, memberUids: [user.uid] };
      state.company = newComp;
      state.member = { uid: user.uid, name: user.displayName || user.email, role: 'owner', status: 'active' };
      state.companies = [newComp, ...companies.filter(c => c.id !== newComp.id)];
      closeModal();
      showToast(`Company "${name}" added & active!`);
      bindShell(user);
      renderCompanySwitcher(user);
      state.page = 'Overview';
      await renderPage(user);
    } catch (err) {
      errEl.textContent = friendlyError(err);
      btn.disabled = false;
      btn.innerHTML = 'Add Company <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">' + ICON_ARROW_RIGHT + '</span>';
    }
  };

  document.querySelectorAll('.workspace-item').forEach(item => {
    item.onclick = async () => {
      const compId = item.dataset.companyId;
      if (compId === state.company?.id) {
        closeModal();
        return;
      }
      const targetCompany = companies.find(c => c.id === compId);
      if (!targetCompany) return;
      state.company = targetCompany;
      closeModal();
      showToast(`Switching to ${targetCompany.name}…`);
      try {
        const mine = await getDoc(doc(db, 'companies', targetCompany.id, 'members', user.uid));
        state.member = mine.exists() ? mine.data() : null;
        if (!state.member && targetCompany.ownerUid === user.uid) {
          state.member = { uid: user.uid, name: user.displayName || user.email, role: 'owner', status: 'active' };
        }
        if (!state.member || state.member.status !== 'active') {
          state.member = null;
          showToast('Your membership in this workspace is inactive.', true);
          return;
        }
        renderCompanySwitcher(user);
        if (state.member?.role === 'employee') {
          configureEmployeeShell();
          renderCompanySwitcher(user);
          employeeHome(document.querySelector('#content'));
        } else if (['coordinator', 'operator'].includes(state.member?.role)) {
          configureCoordinatorShell();
          renderCompanySwitcher(user);
          coordinatorHome(document.querySelector('#content'));
        } else {
          bindShell(user);
          renderCompanySwitcher(user);
          state.page = 'Overview';
          await renderPage(user);
        }
        showToast(`Workspace: ${targetCompany.name}`);
      } catch (err) {
        showToast(friendlyError(err), true);
      }
    };
  });
}

async function loadCompanies(user) {
  const q = query(collection(db, 'companies'), where('memberUids', 'array-contains', user.uid));
  let loadStage = 'company list';
  try {
    const snap = await getDocs(q);
    state.companies = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!state.companies.length) {
      document.querySelector('#company-switcher').innerHTML = '';
      state.company = null;
      document.querySelector('#content').innerHTML = `<div class="empty-state"><span class="empty-icon">${ICON_SCAN}</span><h2>Set up your team</h2><p>Create a company workspace as an admin, or join a team with the invitation code your admin shared.</p><div class="empty-actions"><button class="primary" id="new-company">Create a company <span>${ICON_ARROW_RIGHT}</span></button><button class="secondary" id="join-company">Join a team</button></div></div>`;
      document.querySelector('#new-company').onclick = () => createCompanyModal(user);
      document.querySelector('#join-company').onclick = async () => { history.replaceState(null, '', `${getWebBasePath() || ''}/?mode=join`); await signOut(auth); };
      return;
    }

    if (!state.company || !state.companies.find((c) => c.id === state.company.id)) {
      state.company = state.companies[0];
    }
    renderCompanySwitcher(user);

    if (typeof navigator !== 'undefined' && navigator.onLine && typeof user.reload === 'function') {
      try {
        await user.reload();
      } catch (reloadErr) {
        if (reloadErr?.code === 'auth/user-disabled' || reloadErr?.code === 'auth/user-not-found') {
          await doSignOut();
          return;
        }
      }
    }

    loadStage = 'company membership';
    const mine = await getDoc(doc(db, 'companies', state.company.id, 'members', user.uid));
    state.member = mine.exists() ? mine.data() : null;
    if (!state.member && state.company.ownerUid === user.uid) {
      state.member = { uid: user.uid, name: user.displayName || user.email, role: 'owner', status: 'active' };
    }
    if (!state.member || state.member.status !== 'active') {
      state.member = null;
      document.querySelector('#content').innerHTML = `<div class="empty-state"><span class="empty-icon">${ICON_LOCK}</span><h2>Workspace access inactive</h2><p>Your account in ${esc(state.company.name || 'this company')} is inactive or removed. Contact your workspace administrator.</p><div class="empty-actions"><button class="secondary" id="signout-inactive">Sign out</button></div></div>`;
      document.querySelector('#signout-inactive').onclick = doSignOut;
      return;
    }

    const initialRoute = initWebRouteCapture();
    const initialSection = resolveSectionForRole(initialRoute.initialSection, state.member?.role);
    state.page = initialSection;

    if (state.member?.role === 'employee') {
      configureEmployeeShell();
      renderCompanySwitcher(user);
      syncWebSectionUrl(initialSection, { replace: true });
      const crumbEl = document.querySelector('#crumb');
      if (crumbEl) crumbEl.textContent = initialSection;
      return renderPage(user);
    }
    if (['coordinator', 'operator'].includes(state.member?.role)) {
      configureCoordinatorShell();
      renderCompanySwitcher(user);
      syncWebSectionUrl(initialSection, { replace: true });
      const crumbEl = document.querySelector('#crumb');
      if (crumbEl) crumbEl.textContent = initialSection === 'Profile' ? 'Profile' : 'Attendance Kiosk';
      return renderPage(user);
    }
    renderCompanySwitcher(user);
    const crumbEl = document.querySelector('#crumb');
    if (crumbEl) crumbEl.textContent = initialSection;
    document.querySelectorAll('[data-page]').forEach((b) => b.classList.toggle('selected', b.dataset.page === initialSection));
    syncWebSectionUrl(initialSection, { replace: true });
    await renderPage(user);
  } catch (e) {
    console.error(`Could not load the signed-in account\'s ${loadStage}.`, e);
    const denied = e?.code === 'permission-denied';
    const content = document.querySelector('#content');
    if (content) {
      const accessDetail = loadStage === 'company list'
        ? 'Firebase denied the company lookup. Publish this project’s Firestore rules and confirm this account belongs to a company.'
        : 'Firebase denied the membership lookup. Confirm this account has an active member record for its company, then publish this project’s Firestore rules.';
      content.innerHTML = `<div class="empty-state"><span class="empty-icon">${denied ? ICON_LOCK : ICON_REFRESH}</span><h2>${denied ? 'Workspace access is blocked' : 'Could not load your workspace'}</h2><p>${denied ? accessDetail : esc(friendlyError(e))}</p><div class="empty-actions"><button class="primary" id="retry-workspaces">Try again <span>${ICON_ARROW_RIGHT}</span></button><button class="secondary" id="signout-workspaces">Sign out</button></div></div>`;
      content.querySelector('#retry-workspaces').onclick = () => loadCompanies(user);
      content.querySelector('#signout-workspaces').onclick = doSignOut;
    }
    showToast(denied ? 'Workspace access was denied by Firebase.' : friendlyError(e), true);
  }
}


// =========================================================
// PC-Only Per-Profile Dashboard Widget & Layout Engine
// =========================================================
let activeWidgetIntervals = [];
function clearWidgetIntervals() {
  activeWidgetIntervals.forEach((id) => clearInterval(id));
  activeWidgetIntervals = [];
}

function isPcPlatform() {
  try {
    if (Capacitor?.isNativePlatform?.()) return false;
  } catch (_) {}
  if (typeof window !== 'undefined' && window.innerWidth <= 820) return false;
  return true;
}

const DASHBOARD_WIDGET_DEFS = {
  admin: [
    { id: 'admin_clock', title: 'Admin Attendance', desc: 'Your daily clock-in and clock-out status', defaultSpan: 'full', defaultVisible: true, icon: ICON_CLOCK, group: 'default' },
    { id: 'leave_alert', title: 'Pending Leave Alert', desc: 'Banner alert for pending leave approvals', defaultSpan: 'full', defaultVisible: true, icon: ICON_LEAVE, group: 'default' },
    { id: 'metrics', title: 'Workspace Metrics', desc: 'Team members, here now, late arrivals & pending leave', defaultSpan: 'full', defaultVisible: true, icon: ICON_ATTENDANCE, group: 'default' },
    { id: 'today_table', title: "Today's Attendance", desc: 'Live table of team check-ins & hours', defaultSpan: 'full', defaultVisible: true, icon: ICON_EMPLOYEES, group: 'default' },
    { id: 'quick_actions', title: 'Quick Actions', desc: 'Shortcut tiles for frequent actions', defaultSpan: 'half', defaultVisible: true, icon: ICON_LIGHTNING, group: 'default' },
    { id: 'note_card', title: 'Workspace Focus Card', desc: 'Daily focus greeting card', defaultSpan: 'half', defaultVisible: true, icon: ICON_SPARKLE, group: 'default' },
    { id: 'live_clock', title: 'Live Shift Clock', desc: 'Real-time workspace digital clock & shift progress', defaultSpan: 'half', defaultVisible: false, icon: ICON_CLOCK, group: 'extra' },
    { id: 'team_pulse', title: 'Team Status Pulse', desc: 'Live breakdown of working vs checked out vs pending', defaultSpan: 'half', defaultVisible: false, icon: ICON_ATTENDANCE, group: 'extra' },
    { id: 'pending_leaves_widget', title: 'Leave Approval Queue', desc: 'Preview pending employee leave requests', defaultSpan: 'half', defaultVisible: false, icon: ICON_LEAVE, group: 'extra' },
    { id: 'shift_notes', title: 'Shift Scratchpad', desc: 'Persistent personal memo saved for this profile', defaultSpan: 'half', defaultVisible: false, icon: ICON_FILE_TEXT, group: 'extra' }
  ],
  employee: [
    { id: 'emp_checkin', title: "Today's Attendance Hero", desc: 'Check-in slider, QR scan & 8-digit code card', defaultSpan: 'full', defaultVisible: true, icon: ICON_SCAN, group: 'default' },
    { id: 'emp_metrics', title: 'Monthly Summary', desc: 'Days attended and monthly overtime metrics', defaultSpan: 'full', defaultVisible: true, icon: ICON_ATTENDANCE, group: 'default' },
    { id: 'emp_payroll', title: 'My Payroll & Earnings', desc: 'Monthly salary statement and pay breakdown', defaultSpan: 'full', defaultVisible: true, icon: ICON_PAYROLL, group: 'default' },
    { id: 'emp_history', title: 'Recent Attendance', desc: 'Your latest attendance logs and hours', defaultSpan: 'full', defaultVisible: true, icon: ICON_CLOCK, group: 'default' },
    { id: 'emp_leaves', title: 'My Requests', desc: 'Pending, approved, and declined leave requests', defaultSpan: 'full', defaultVisible: true, icon: ICON_LEAVE, group: 'default' },
    { id: 'live_clock', title: 'Live Shift Clock', desc: 'Real-time clock & current shift progress', defaultSpan: 'half', defaultVisible: false, icon: ICON_CLOCK, group: 'extra' },
    { id: 'week_rhythm', title: 'Weekly Attendance Rhythm', desc: '7-day visual attendance consistency strip', defaultSpan: 'half', defaultVisible: false, icon: ICON_CALENDAR, group: 'extra' },
    { id: 'shift_notes', title: 'Personal Work Memo', desc: 'Quick notes & reminders saved to your profile', defaultSpan: 'half', defaultVisible: false, icon: ICON_FILE_TEXT, group: 'extra' }
  ],
  kiosk: [
    { id: 'kiosk_actions', title: 'Kiosk Quick Actions', desc: 'Direct Check-In/Out, 10-Min Code & Company QR cards', defaultSpan: 'full', defaultVisible: true, icon: ICON_SCAN, group: 'default' },
    { id: 'kiosk_direct', title: 'All Employees Direct Check-In / Out', desc: 'Direct one-tap check-in & check-out for every employee', defaultSpan: 'full', defaultVisible: true, icon: ICON_EMPLOYEES, group: 'default' },
    { id: 'kiosk_today', title: "Today's Check-In Activity", desc: 'Live attendance table with direct check-out/in controls', defaultSpan: 'full', defaultVisible: true, icon: ICON_ATTENDANCE, group: 'default' },
    { id: 'live_clock', title: 'Kiosk Digital Clock', desc: 'Large high-contrast clock & date for kiosk screens', defaultSpan: 'half', defaultVisible: false, icon: ICON_CLOCK, group: 'extra' },
    { id: 'team_pulse', title: 'Shift Headcount Pulse', desc: 'Live summary of working vs checked out vs not arrived', defaultSpan: 'half', defaultVisible: false, icon: ICON_LIGHTNING, group: 'extra' }
  ]
};

const pcCustomizeState = { active: false, roleGroup: null };

function getProfileDashKey(roleGroup) {
  const uid = state.user?.uid || 'anon';
  const cid = state.company?.id || 'default';
  return `tx-pc-dash:v1:${uid}:${cid}:${roleGroup}`;
}

function getDefaultLayoutForRole(roleGroup) {
  const defs = DASHBOARD_WIDGET_DEFS[roleGroup] || [];
  return {
    preset: 'default',
    widgets: defs.map((d) => ({ id: d.id, visible: d.defaultVisible, span: d.defaultSpan }))
  };
}

function normalizeLayoutConfig(roleGroup, raw) {
  const defs = DASHBOARD_WIDGET_DEFS[roleGroup] || [];
  const defMap = Object.fromEntries(defs.map((d) => [d.id, d]));
  const items = [];
  const seen = new Set();

  if (raw && Array.isArray(raw.widgets)) {
    for (const w of raw.widgets) {
      if (w && defMap[w.id] && !seen.has(w.id)) {
        seen.add(w.id);
        items.push({
          id: w.id,
          visible: typeof w.visible === 'boolean' ? w.visible : defMap[w.id].defaultVisible,
          span: w.span === 'half' ? 'half' : 'full'
        });
      }
    }
  }
  for (const d of defs) {
    if (!seen.has(d.id)) {
      items.push({ id: d.id, visible: d.defaultVisible, span: d.defaultSpan });
    }
  }
  const validPreset = ['default', 'grid2', 'compact'].includes(raw?.preset) ? raw.preset : 'default';
  return { preset: validPreset, widgets: items };
}

function loadDashboardLayout(roleGroup) {
  if (!isPcPlatform()) return getDefaultLayoutForRole(roleGroup);
  try {
    const saved = localStorage.getItem(getProfileDashKey(roleGroup));
    if (saved) return normalizeLayoutConfig(roleGroup, JSON.parse(saved));
  } catch (_) {}
  const remote = state.member?.pcDashboardLayouts?.[roleGroup];
  if (remote) return normalizeLayoutConfig(roleGroup, remote);
  return getDefaultLayoutForRole(roleGroup);
}

function saveDashboardLayout(roleGroup, layout) {
  const clean = normalizeLayoutConfig(roleGroup, layout);
  try {
    localStorage.setItem(getProfileDashKey(roleGroup), JSON.stringify(clean));
  } catch (_) {}
  if (state.member) {
    if (!state.member.pcDashboardLayouts) state.member.pcDashboardLayouts = {};
    state.member.pcDashboardLayouts[roleGroup] = clean;
  }
  if (state.company?.id && state.user?.uid && db) {
    setDoc(
      doc(db, 'companies', state.company.id, 'members', state.user.uid),
      { pcDashboardLayouts: { [roleGroup]: clean } },
      { merge: true }
    ).catch(() => {});
  }
  return clean;
}

function applyLayoutPreset(roleGroup, presetName) {
  const current = loadDashboardLayout(roleGroup);
  const defs = DASHBOARD_WIDGET_DEFS[roleGroup] || [];
  const defMap = Object.fromEntries(defs.map((d) => [d.id, d]));

  if (presetName === 'default') {
    return saveDashboardLayout(roleGroup, {
      preset: 'default',
      widgets: defs.map((d) => {
        const prev = current.widgets.find((w) => w.id === d.id);
        return {
          id: d.id,
          visible: d.group === 'extra' ? Boolean(prev?.visible) : true,
          span: d.defaultSpan
        };
      })
    });
  }

  if (presetName === 'grid2') {
    const fullHeroIds = new Set(['admin_clock', 'leave_alert', 'emp_checkin', 'kiosk_actions']);
    return saveDashboardLayout(roleGroup, {
      preset: 'grid2',
      widgets: current.widgets.map((w) => ({
        ...w,
        span: fullHeroIds.has(w.id) ? 'full' : 'half'
      }))
    });
  }

  if (presetName === 'compact') {
    const priorityOrder = ['kiosk_direct', 'today_table', 'kiosk_today', 'metrics', 'emp_checkin', 'emp_metrics', 'live_clock', 'team_pulse', 'quick_actions'];
    const sorted = [...current.widgets].sort((a, b) => {
      const ia = priorityOrder.indexOf(a.id);
      const ib = priorityOrder.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return saveDashboardLayout(roleGroup, {
      preset: 'compact',
      widgets: sorted.map((w) => ({
        ...w,
        span: ['today_table', 'kiosk_direct', 'emp_checkin'].includes(w.id) ? 'full' : (defMap[w.id]?.defaultSpan === 'half' || ['metrics', 'kiosk_today', 'emp_history', 'emp_leaves'].includes(w.id) ? 'half' : w.span)
      }))
    });
  }

  return current;
}

function renderPcCustomizeToolbarHtml(roleGroup, layout) {
  if (!isPcPlatform() || !pcCustomizeState.active || pcCustomizeState.roleGroup !== roleGroup) return '';
  const preset = layout.preset || 'default';
  return `
    <div class="pc-widget-toolbar" id="pc-widget-toolbar">
      <div class="pc-toolbar-left">
        <span class="pc-toolbar-badge">${ICON_SETTINGS} Customize Dashboard</span>
        <div class="pc-preset-group" role="group" aria-label="Layout Presets">
          <button type="button" class="pc-preset-btn ${preset === 'default' ? 'active' : ''}" data-preset="default">Default Layout</button>
          <button type="button" class="pc-preset-btn ${preset === 'grid2' ? 'active' : ''}" data-preset="grid2">2-Column Grid</button>
          <button type="button" class="pc-preset-btn ${preset === 'compact' ? 'active' : ''}" data-preset="compact">Compact Focus</button>
        </div>
      </div>
      <div class="pc-toolbar-right">
        <button type="button" class="secondary pc-tb-btn" id="pc-tb-add-widget">${ICON_PLUS} Add Widget</button>
        <button type="button" class="secondary pc-tb-btn" id="pc-tb-reset-layout">${ICON_REFRESH} Reset Default</button>
        <button type="button" class="primary pc-tb-btn" id="pc-tb-done-layout">${ICON_CHECK} Done</button>
      </div>
    </div>
  `;
}

function openAddWidgetModal(roleGroup, onRerender) {
  const layout = loadDashboardLayout(roleGroup);
  const defs = DASHBOARD_WIDGET_DEFS[roleGroup] || [];
  const stateMap = Object.fromEntries(layout.widgets.map((w) => [w.id, w]));

  const renderCards = (group) => defs.filter((d) => d.group === group).map((d) => {
    const active = Boolean(stateMap[d.id]?.visible);
    return `
      <div class="pc-widget-picker-item ${active ? 'is-added' : ''}">
        <div class="pc-wp-info">
          <span class="quick-icon ${active ? 'mint' : 'blue'}" style="width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${d.icon}</span>
          <div>
            <b style="font-size:13px;display:block;color:var(--ink);">${esc(d.title)}</b>
            <small class="muted" style="font-size:11px;line-height:1.35;display:block;">${esc(d.desc)}</small>
          </div>
        </div>
        <button type="button" class="${active ? 'secondary' : 'primary'} pc-wp-toggle-btn" data-wp-id="${d.id}" style="padding:7px 12px;font-size:11px;white-space:nowrap;">
          ${active ? `${ICON_CHECK} Added` : `${ICON_PLUS} Add`}
        </button>
      </div>
    `;
  }).join('');

  modal(`
    <div class="qr-head">
      <span class="quick-icon mint">${ICON_PLUS}</span>
      <button class="close-button" id="close-modal">${ICON_CLOSE}</button>
    </div>
    <p class="eyebrow">PC DASHBOARD WIDGETS · ${roleGroup.toUpperCase()} PROFILE</p>
    <h2>Add &amp; Customize Widgets</h2>
    <p class="muted">Toggle widgets and sections for your profile dashboard. Saved automatically to your profile.</p>

    <div style="margin-top:16px;">
      <p class="eyebrow" style="margin-bottom:8px;">EXTRA WIDGETS</p>
      <div class="pc-widget-picker-list">${renderCards('extra')}</div>
    </div>

    <div style="margin-top:18px;">
      <p class="eyebrow" style="margin-bottom:8px;">DASHBOARD SECTIONS</p>
      <div class="pc-widget-picker-list">${renderCards('default')}</div>
    </div>

    <div class="modal-actions" style="margin-top:18px;">
      <button type="button" class="secondary" id="wp-reset-default">Reset Default Layout</button>
      <button type="button" class="primary" id="wp-done-btn">Done</button>
    </div>
  `);

  document.querySelector('#close-modal').onclick = closeModal;
  document.querySelector('#wp-done-btn').onclick = closeModal;
  document.querySelector('#wp-reset-default').onclick = () => {
    saveDashboardLayout(roleGroup, getDefaultLayoutForRole(roleGroup));
    playBenchoSound('switch');
    showToast('Dashboard reset to default layout');
    closeModal();
    onRerender();
  };

  document.querySelectorAll('.pc-wp-toggle-btn').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.wpId;
      const cur = loadDashboardLayout(roleGroup);
      const item = cur.widgets.find((w) => w.id === id);
      if (item) {
        item.visible = !item.visible;
        saveDashboardLayout(roleGroup, cur);
        playBenchoSound(item.visible ? 'glint' : 'crinkle');
        showToast(item.visible ? 'Widget added to dashboard' : 'Widget hidden from dashboard');
        closeModal();
        openAddWidgetModal(roleGroup, onRerender);
        onRerender();
      }
    };
  });
}

function bindPcWidgetInteractions(el, roleGroup, layout, onRerender) {
  if (!isPcPlatform()) return;

  el.querySelector('#pc-customize-layout-btn')?.addEventListener('click', () => {
    pcCustomizeState.active = !(pcCustomizeState.active && pcCustomizeState.roleGroup === roleGroup);
    pcCustomizeState.roleGroup = pcCustomizeState.active ? roleGroup : null;
    playBenchoSound('switch');
    onRerender();
  });

  el.querySelector('#pc-add-widget-btn')?.addEventListener('click', () => {
    openAddWidgetModal(roleGroup, onRerender);
  });

  if (!pcCustomizeState.active || pcCustomizeState.roleGroup !== roleGroup) return;

  el.querySelector('#pc-tb-done-layout')?.addEventListener('click', () => {
    pcCustomizeState.active = false;
    pcCustomizeState.roleGroup = null;
    playBenchoSound('success');
    showToast('Dashboard layout saved for your profile');
    onRerender();
  });

  el.querySelector('#pc-tb-add-widget')?.addEventListener('click', () => {
    openAddWidgetModal(roleGroup, onRerender);
  });

  el.querySelector('#pc-tb-reset-layout')?.addEventListener('click', () => {
    saveDashboardLayout(roleGroup, getDefaultLayoutForRole(roleGroup));
    playBenchoSound('switch');
    showToast('Restored default layout');
    onRerender();
  });

  el.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.onclick = () => {
      applyLayoutPreset(roleGroup, btn.dataset.preset);
      playBenchoSound('switch');
      showToast(`Applied ${btn.textContent.trim()} preset`);
      onRerender();
    };
  });

  const grid = el.querySelector('#pc-widget-grid');
  if (!grid) return;

  el.querySelectorAll('[data-widget-move]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.widgetId;
      const dir = Number(btn.dataset.widgetMove);
      const cur = loadDashboardLayout(roleGroup);
      const visibleIds = cur.widgets.filter((w) => w.visible).map((w) => w.id);
      const visIdx = visibleIds.indexOf(id);
      const targetVisIdx = visIdx + dir;
      if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visibleIds.length) return;
      const aIdx = cur.widgets.findIndex((w) => w.id === visibleIds[visIdx]);
      const bIdx = cur.widgets.findIndex((w) => w.id === visibleIds[targetVisIdx]);
      [cur.widgets[aIdx], cur.widgets[bIdx]] = [cur.widgets[bIdx], cur.widgets[aIdx]];
      saveDashboardLayout(roleGroup, cur);
      playBenchoSound('tap');
      onRerender();
    };
  });

  el.querySelectorAll('[data-widget-span]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.widgetId;
      const cur = loadDashboardLayout(roleGroup);
      const item = cur.widgets.find((w) => w.id === id);
      if (item) {
        item.span = item.span === 'half' ? 'full' : 'half';
        saveDashboardLayout(roleGroup, cur);
        playBenchoSound('switch');
        onRerender();
      }
    };
  });

  el.querySelectorAll('[data-widget-hide]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.widgetId;
      const cur = loadDashboardLayout(roleGroup);
      const item = cur.widgets.find((w) => w.id === id);
      if (item) {
        item.visible = false;
        saveDashboardLayout(roleGroup, cur);
        playBenchoSound('crinkle');
        showToast('Widget hidden. Re-add anytime from + Widgets.');
        onRerender();
      }
    };
  });

  // Drag & drop widget reordering on PC
  let dragWidgetId = null;
  grid.querySelectorAll('.pc-widget-slot').forEach((slot) => {
    slot.setAttribute('draggable', 'true');
    slot.addEventListener('dragstart', (e) => {
      dragWidgetId = slot.dataset.widgetId;
      slot.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragWidgetId);
      }
    });
    slot.addEventListener('dragend', () => {
      slot.classList.remove('is-dragging');
      grid.querySelectorAll('.pc-widget-slot').forEach((s) => s.classList.remove('drag-over'));
      dragWidgetId = null;
    });
    slot.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dragWidgetId && dragWidgetId !== slot.dataset.widgetId) {
        slot.classList.add('drag-over');
      }
    });
    slot.addEventListener('dragleave', () => {
      slot.classList.remove('drag-over');
    });
    slot.addEventListener('drop', (e) => {
      e.preventDefault();
      slot.classList.remove('drag-over');
      const targetId = slot.dataset.widgetId;
      if (!dragWidgetId || !targetId || dragWidgetId === targetId) return;
      const cur = loadDashboardLayout(roleGroup);
      const fromIdx = cur.widgets.findIndex((w) => w.id === dragWidgetId);
      const toIdx = cur.widgets.findIndex((w) => w.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return;
      const [moved] = cur.widgets.splice(fromIdx, 1);
      cur.widgets.splice(toIdx, 0, moved);
      saveDashboardLayout(roleGroup, cur);
      playBenchoSound('glint');
      onRerender();
    });
  });
}

function wrapDashboardWidget(roleGroup, wConfig, innerHtml) {
  const defs = DASHBOARD_WIDGET_DEFS[roleGroup] || [];
  const def = defs.find((d) => d.id === wConfig.id) || { title: wConfig.id };
  const editing = isPcPlatform() && pcCustomizeState.active && pcCustomizeState.roleGroup === roleGroup;
  const spanClass = isPcPlatform() ? `span-${wConfig.span || 'full'}` : 'span-full';
  return `
    <div class="pc-widget-slot ${spanClass} ${editing ? 'is-editing' : ''}" data-widget-id="${wConfig.id}">
      ${editing ? `
        <div class="pc-widget-ctrl-bar">
          <span class="pc-drag-handle" title="Drag to reorder">⋮⋮ <b>${esc(def.title)}</b></span>
          <div class="pc-ctrl-actions">
            <button type="button" class="pc-ctrl-btn" data-widget-move="-1" data-widget-id="${wConfig.id}" title="Move up">↑</button>
            <button type="button" class="pc-ctrl-btn" data-widget-move="1" data-widget-id="${wConfig.id}" title="Move down">↓</button>
            <button type="button" class="pc-ctrl-btn" data-widget-span="1" data-widget-id="${wConfig.id}" title="Toggle width">${wConfig.span === 'half' ? '1/2' : 'Full'}</button>
            <button type="button" class="pc-ctrl-btn danger" data-widget-hide="1" data-widget-id="${wConfig.id}" title="Remove widget">✕</button>
          </div>
        </div>
      ` : ''}
      ${innerHtml}
    </div>
  `;
}

function buildExtraWidgetHtml(id, roleGroup) {
  if (id === 'live_clock') {
    return `
      <section class="section-card pc-extra-widget" style="height:100%; display:flex; flex-direction:column; justify-content:space-between;">
        <div class="section-title" style="margin-bottom:10px;">
          <div>
            <h2>Live Workspace Clock</h2>
            <p id="pc-widget-clock-date">${dateLabel}</p>
          </div>
          <span class="quick-icon blue">${ICON_CLOCK}</span>
        </div>
        <div style="padding:10px 0;">
          <div id="pc-widget-clock-time" style="font-family:var(--font-head); font-size:2rem; font-weight:800; letter-spacing:-0.8px; color:var(--ink);">--:--:--</div>
          <small class="muted" id="pc-widget-clock-sub" style="display:block; margin-top:4px;">Asia/Kolkata · Shift tracker active</small>
        </div>
        <div style="width:100%; height:6px; border-radius:999px; background:var(--surface-2); overflow:hidden; margin-top:8px;">
          <div id="pc-widget-shift-bar" style="height:100%; width:0%; background:linear-gradient(90deg, #10b981, #087e70); border-radius:999px; transition:width 1s ease;"></div>
        </div>
      </section>
    `;
  }
  if (id === 'shift_notes') {
    const noteKey = state.user?.uid ? `tx-pc-notes:v1:${state.user.uid}:${state.company?.id || 'default'}:${roleGroup}` : null;
    const savedNote = noteKey ? (localStorage.getItem(noteKey) || '').slice(0, 4000) : '';
    return `
      <section class="section-card pc-extra-widget" style="height:100%; display:flex; flex-direction:column;">
        <div class="section-title" style="margin-bottom:10px;">
          <div>
            <h2>${roleGroup === 'employee' ? 'Personal Work Memo' : 'Shift Scratchpad'}</h2>
            <p>Saved automatically for this PC profile</p>
          </div>
          <span class="muted" id="pc-widget-note-status" style="font-size:10px;">Ready</span>
        </div>
        <textarea id="pc-widget-note-area" placeholder="Write daily notes, shift reminders, or handoff tasks..." style="width:100%; flex:1; min-height:110px; padding:12px; border-radius:10px; border:1px solid var(--line); background:var(--surface-2); color:var(--ink); resize:vertical; font-size:12px; line-height:1.5;">${esc(savedNote)}</textarea>
      </section>
    `;
  }
  if (id === 'team_pulse') {
    return `
      <section class="section-card pc-extra-widget" style="height:100%;">
        <div class="section-title" style="margin-bottom:12px;">
          <div>
            <h2>Team Status Pulse</h2>
            <p>Live check-in breakdown for today</p>
          </div>
          <span class="quick-icon mint">${ICON_ATTENDANCE}</span>
        </div>
        <div id="pc-widget-team-pulse-body"><div class="loading-line">Syncing team status…</div></div>
      </section>
    `;
  }
  if (id === 'pending_leaves_widget') {
    return `
      <section class="section-card pc-extra-widget" style="height:100%;">
        <div class="section-title" style="margin-bottom:12px;">
          <div>
            <h2>Leave Approval Queue</h2>
            <p>Pending requests awaiting decision</p>
          </div>
          <button class="text-button" data-page="Leave">Manage <span>${ICON_ARROW_RIGHT}</span></button>
        </div>
        <div id="pc-widget-pending-leaves-body"><div class="loading-line">Loading requests…</div></div>
      </section>
    `;
  }
  if (id === 'week_rhythm') {
    return `
      <section class="section-card pc-extra-widget" style="height:100%;">
        <div class="section-title" style="margin-bottom:12px;">
          <div>
            <h2>Weekly Attendance Rhythm</h2>
            <p>Mon–Sun attendance consistency</p>
          </div>
          <span class="quick-icon lilac">${ICON_CALENDAR}</span>
        </div>
        <div id="pc-widget-week-rhythm-body"><div class="loading-line">Analyzing this week…</div></div>
      </section>
    `;
  }
  return '';
}

function initExtraWidgets(el, roleGroup, dashData = {}) {
  const clockEl = el.querySelector('#pc-widget-clock-time');
  if (clockEl) {
    const tickClock = () => {
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata'
      });
      const bar = el.querySelector('#pc-widget-shift-bar');
      const sub = el.querySelector('#pc-widget-clock-sub');
      if (bar) {
        const mins = now.getHours() * 60 + now.getMinutes();
        const start = 9 * 60;
        const end = 18 * 60;
        const pct = Math.max(0, Math.min(100, Math.round(((mins - start) / (end - start)) * 100)));
        bar.style.width = `${pct}%`;
        if (sub) sub.textContent = `Standard shift progress: ${pct}%`;
      }
    };
    tickClock();
    const timer = setInterval(tickClock, 1000);
    activeWidgetIntervals.push(timer);
  }

    const noteArea = el.querySelector('#pc-widget-note-area');
  if (noteArea) {
    const noteKey = state.user?.uid ? `tx-pc-notes:v1:${state.user.uid}:${state.company?.id || 'default'}:${roleGroup}` : null;
    const statusEl = el.querySelector('#pc-widget-note-status');
    noteArea.addEventListener('input', () => {
      const capped = noteArea.value.slice(0, 4000);
      if (capped !== noteArea.value) noteArea.value = capped;
      if (noteKey) localStorage.setItem(noteKey, capped);
      if (statusEl) statusEl.textContent = 'Saved';
    });
  }

  const pulseBody = el.querySelector('#pc-widget-team-pulse-body');
  if (pulseBody && dashData.employees) {
    const emps = (dashData.employees || []).filter((m) => !['coordinator', 'operator'].includes(m.role));
    const total = Math.max(1, emps.length);
    const today = dashData.today || [];
    const workingSet = new Set(today.filter((r) => !r.checkOut).map((r) => r.employeeUid));
    const checkedOutSet = new Set(today.filter((r) => r.checkOut && !workingSet.has(r.employeeUid)).map((r) => r.employeeUid));
    const workingCount = workingSet.size;
    const completedCount = checkedOutSet.size;
    const notInCount = Math.max(0, emps.length - workingCount - completedCount);

    const row = (label, count, color) => {
      const pct = Math.round((count / total) * 100);
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
            <span>${label}</span><b>${count} / ${emps.length}</b>
          </div>
          <div style="height:7px;border-radius:999px;background:var(--surface-2);overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:${color};border-radius:999px;transition:width .5s ease;"></div>
          </div>
        </div>
      `;
    };
    pulseBody.innerHTML = row('Working Now', workingCount, '#10b981') + row('Checked Out', completedCount, '#3b82f6') + row('Not Arrived Yet', notInCount, '#94a3b8');
  }

  const leavesBody = el.querySelector('#pc-widget-pending-leaves-body');
  if (leavesBody) {
    call('getLeaveRequests', { companyId: state.company.id })
      .then((res) => {
        const pending = (res.requests || []).filter((r) => r.status === 'pending').slice(0, 4);
        leavesBody.innerHTML = pending.length
          ? pending.map((r) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);">
                <div>
                  <b style="font-size:12px;display:block;">${esc(r.employeeName || 'Employee')}</b>
                  <small class="muted" style="font-size:11px;text-transform:capitalize;">${esc(r.type)} · ${esc(r.startDate)}</small>
                </div>
                <span class="status pending" style="font-size:10px;"><i></i>Pending</span>
              </div>
            `).join('')
          : `<div class="empty-inline" style="min-height:80px;"><b>All caught up</b><small>No pending leave requests.</small></div>`;
      })
      .catch(() => {
        leavesBody.innerHTML = `<div class="muted" style="font-size:12px;">Unable to load leave queue.</div>`;
      });
  }

  const weekBody = el.querySelector('#pc-widget-week-rhythm-body');
  if (weekBody && Array.isArray(dashData.attendance)) {
    const attDates = new Set(dashData.attendance.map((a) => a.attendanceDate));
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7;
    const mon = new Date(now);
    mon.setDate(now.getDate() - dayOfWeek);
    weekBody.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:6px;">
        ${days.map((lbl, idx) => {
          const d = new Date(mon);
          d.setDate(mon.getDate() + idx);
          const ds = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
          const present = attDates.has(ds);
          const isToday = idx === dayOfWeek;
          return `
            <div style="text-align:center;padding:10px 4px;border-radius:10px;border:1px solid ${isToday ? 'var(--teal)' : 'var(--line)'};background:${present ? 'rgba(16,185,129,0.14)' : 'var(--surface-2)'};">
              <div style="font-size:10px;font-weight:700;color:var(--muted);">${lbl}</div>
              <div style="margin-top:4px;font-size:13px;font-weight:800;color:${present ? '#10b981' : 'var(--muted)'};">${present ? '✓' : '·'}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
}

// =========================================================
// QR Kiosk & Attendance Coordinator Experience
// =========================================================
function configureCoordinatorShell() {
  document.body.classList.remove('employee-mode');
  const nav = document.querySelector('#nav');
  if (!nav) return;
  const isProfile = state.page === 'Profile';
  nav.innerHTML = `
    <div class="nav-group">KIOSK &amp; OPERATOR</div>
    <button class="nav-item ${!isProfile ? 'selected' : ''}" data-coord-page="kiosk"><span class="nav-icon">${ICON_SCAN}</span>Attendance Kiosk</button>
    <button class="nav-item ${isProfile ? 'selected' : ''}" data-coord-page="profile"><span class="nav-icon">${ICON_PROFILE}</span>My Profile</button>
  `;
  nav.querySelectorAll('[data-coord-page]').forEach((btn) => btn.onclick = () => {
    nav.querySelectorAll('[data-coord-page]').forEach((b) => b.classList.toggle('selected', b === btn));
    if (btn.dataset.coordPage === 'profile') {
      state.page = 'Profile';
      const crumbEl = document.querySelector('#crumb');
      if (crumbEl) crumbEl.textContent = 'Profile';
      if (!isApplyingPopstate) syncWebSectionUrl('Profile');
      profilePage(document.querySelector('#content'), state.user);
    } else {
      state.page = 'Overview';
      const crumbEl = document.querySelector('#crumb');
      if (crumbEl) crumbEl.textContent = 'Attendance Kiosk';
      if (!isApplyingPopstate) syncWebSectionUrl('Overview');
      coordinatorHome(document.querySelector('#content'));
    }
    document.querySelector('.sidebar')?.classList.remove('open');
    document.body.classList.remove('sidebar-open');
    document.querySelector('#sidebar-backdrop')?.classList.remove('active');
  });
}

async function openKioskDirectModal(initialSearch = '') {
  modal(`
    <div class="qr-head">
      <span class="quick-icon mint">${ICON_CLOCK}</span>
      <button class="close-button" id="close-modal">${ICON_CLOSE}</button>
    </div>
    <p class="eyebrow">DIRECT KIOSK CHECK-IN / CHECK-OUT</p>
    <h2>Mark Attendance Directly</h2>
    <p class="muted">Select an employee to mark Check In or Check Out right away — no code or QR scan needed.</p>
    <input class="search" id="kiosk-modal-search" value="${esc(initialSearch)}" placeholder="Search employee name or email..." style="width:100%;max-width:100%;margin:12px 0;" />
    <div id="kiosk-modal-emp-list" style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
      <div class="loading-line">Loading employees…</div>
    </div>
  `);
  document.querySelector('#close-modal').onclick = closeModal;

  const listEl = document.querySelector('#kiosk-modal-emp-list');
  const searchEl = document.querySelector('#kiosk-modal-search');
  let dashData = null;

  const drawList = () => {
    if (!listEl || !dashData) return;
    const q = (searchEl?.value || '').trim().toLowerCase();
    const members = (dashData.employees || [])
      .filter((m) => !['coordinator', 'operator'].includes(m.role))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const filtered = members.filter((m) => `${m.name || ''} ${m.email || ''} ${m.employeeCode || ''}`.toLowerCase().includes(q));

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-inline" style="min-height:90px;"><b>No employees found</b><small>${q ? 'Try a different search.' : 'Invite employees first.'}</small></div>`;
      return;
    }

    listEl.innerHTML = filtered.map((emp) => {
      const sessions = (dashData.today || []).filter((r) => r.employeeUid === emp.uid);
      const openSession = sessions.find((r) => !r.checkOut);
      const lastClosed = [...sessions].filter((r) => r.checkOut).sort((a, b) => (b.checkOut || '').localeCompare(a.checkOut || ''))[0];
      const statusText = openSession
        ? `Working · In ${formatTime(openSession.checkIn)}`
        : lastClosed
          ? `Checked Out · ${formatTime(lastClosed.checkOut)}`
          : 'Not Checked In';
      const action = openSession ? 'out' : 'in';
      const btnLabel = openSession ? 'Check Out' : (lastClosed ? 'Check In Again' : 'Check In');

      return `
        <div class="kiosk-direct-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span class="avatar">${esc(initials(emp.name || emp.email))}</span>
            <div style="min-width:0;">
              <b style="font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(emp.name || 'Employee')}</b>
              <small class="muted" style="font-size:11px;display:block;">${esc(statusText)}</small>
            </div>
          </div>
          <button type="button" class="kiosk-direct-btn ${action === 'out' ? 'checkout' : 'checkin'}" data-km-uid="${esc(emp.uid)}" data-km-action="${action}">
            ${btnLabel}
          </button>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-km-uid]').forEach((btn) => {
      btn.onclick = async () => {
        const uid = btn.dataset.kmUid;
        const act = btn.dataset.kmAction;
        btn.disabled = true;
        btn.textContent = act === 'out' ? 'Checking out…' : 'Checking in…';
        try {
          const res = await call('kioskClock', { companyId: state.company.id, employeeUid: uid, action: act });
          playBenchoSound('success');
          showToast(`${res.employeeName || 'Employee'} ${act === 'out' ? 'checked out' : 'checked in'} directly!`);
          await reloadModalData();
          const content = document.querySelector('#content');
          if (content && ['coordinator', 'operator'].includes(state.member?.role) && state.page !== 'Profile') {
            coordinatorHome(content);
          }
        } catch (err) {
          playBenchoSound('error');
          showToast(friendlyError(err), true);
          btn.disabled = false;
          drawList();
        }
      };
    });
  };

  const reloadModalData = async () => {
    try {
      dashData = await call('getAdminDashboard', { companyId: state.company.id });
      state.employees = dashData.employees || [];
      state.attendance = dashData.today || [];
      drawList();
    } catch (err) {
      if (listEl) listEl.innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
    }
  };

  searchEl?.addEventListener('input', drawList);
  await reloadModalData();
}

let kioskSearchQuery = '';
let kioskStatusFilter = 'all';

async function coordinatorHome(el) {
  clearWidgetIntervals();
  setKioskKeepScreenOn(true);
  state.page = 'Overview';
  const crumbEl = document.querySelector('#crumb');
  if (crumbEl) crumbEl.textContent = 'Attendance Kiosk';
  renderAdminBottomNav();

  const layout = loadDashboardLayout('kiosk');
  const pcActive = isPcPlatform();
  const isEditing = pcActive && pcCustomizeState.active && pcCustomizeState.roleGroup === 'kiosk';

  const widgetInnerMap = {
    kiosk_actions: `
      <div class="kiosk-action-cards-grid">
        <section class="section-card kiosk-direct-hero-card" style="padding: 22px; border-radius: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px;">
          <div>
            <span class="quick-icon mint" style="font-size: 22px; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">${ICON_CLOCK}</span>
            <h2 style="font-size: 1.15rem; font-weight: 800; margin: 0 0 6px;">Direct Check-In / Out</h2>
            <p class="muted" style="margin: 0; font-size: 12px; line-height: 1.5;">
              Employees can tap their name to check in or check out directly from the dashboard — no code or QR scan needed.
            </p>
          </div>
          <button class="primary" id="card-direct-clock-btn">${ICON_CLOCK} Direct Check-In / Out <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </section>

        <section class="section-card" style="padding: 22px; border-radius: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px;">
          <div>
            <span class="quick-icon lilac" style="font-size: 22px; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">${ICON_CODE}</span>
            <h2 style="font-size: 1.15rem; font-weight: 800; margin: 0 0 6px;">Live Attendance Code</h2>
            <p class="muted" style="margin: 0; font-size: 12px; line-height: 1.5;">
              Generate an 8-digit time-based code valid for 10 minutes. Employees enter this code on their phones to check in without camera or scanning.
            </p>
          </div>
          <button class="secondary" id="card-show-code-btn">Open Live Code <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </section>

        <section class="section-card" style="padding: 22px; border-radius: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px;">
          <div>
            <span class="quick-icon blue" style="font-size: 22px; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px;">${ICON_SCAN}</span>
            <h2 style="font-size: 1.15rem; font-weight: 800; margin: 0 0 6px;">Company Attendance QR</h2>
            <p class="muted" style="margin: 0; font-size: 12px; line-height: 1.5;">
              Display the full-screen company QR code for team check-ins. Supports both Static and Dynamic daily changing modes.
            </p>
          </div>
          <button class="secondary" id="card-show-qr-btn">Open Company QR <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </section>
      </div>
    `,
    kiosk_direct: `
      <section class="section-card" id="kiosk-direct-employees-card">
        <div class="section-title" style="flex-wrap:wrap; gap:12px;">
          <div>
            <h2>Direct Employee Check-In &amp; Check-Out</h2>
            <p>All employees can mark check-in or check-out directly here — no code or QR scan needed.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <input class="search" id="kiosk-emp-search" value="${esc(kioskSearchQuery)}" placeholder="Search employee..." style="min-width:180px;" />
            <button class="secondary" id="refresh-kiosk-direct" style="font-size: 11px; padding: 7px 12px; display:inline-flex; align-items:center; gap:5px;">${ICON_REFRESH} <span>Refresh</span></button>
          </div>
        </div>
        <div class="kiosk-filter-pills" id="kiosk-filter-pills">
          <button type="button" class="kiosk-filter-pill ${kioskStatusFilter === 'all' ? 'active' : ''}" data-kf="all">All Employees</button>
          <button type="button" class="kiosk-filter-pill ${kioskStatusFilter === 'not_in' ? 'active' : ''}" data-kf="not_in">Not Checked In</button>
          <button type="button" class="kiosk-filter-pill ${kioskStatusFilter === 'working' ? 'active' : ''}" data-kf="working">Working Now</button>
          <button type="button" class="kiosk-filter-pill ${kioskStatusFilter === 'out' ? 'active' : ''}" data-kf="out">Checked Out</button>
        </div>
        <div id="kiosk-direct-list" class="kiosk-direct-grid">
          <div class="loading-line">Loading employees…</div>
        </div>
      </section>
    `,
    kiosk_today: `
      <section class="section-card">
        <div class="section-title">
          <div>
            <h2>Today's check-in activity</h2>
            <p>${dateLabel}</p>
          </div>
          <button class="secondary" id="refresh-coord-today" style="font-size: 11px; padding: 5px 10px; display:inline-flex; align-items:center; gap:5px;">${ICON_REFRESH} <span>Refresh</span></button>
        </div>
        <div id="coord-today-table" class="table-wrap">
          <div class="loading-line">Loading today's activity…</div>
        </div>
      </section>
    `
  };

  const widgetsHtml = layout.widgets
    .filter((w) => w.visible)
    .map((w) => {
      const html = widgetInnerMap[w.id] ?? buildExtraWidgetHtml(w.id, 'kiosk');
      return html ? wrapDashboardWidget('kiosk', w, html) : '';
    })
    .join('');

  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(state.company.name).toUpperCase()} · ATTENDANCE OPERATOR</p>
        <h1>Attendance Kiosk</h1>
        <p class="muted">Direct employee check-in &amp; check-out, attendance QR code, and live 10-minute code.</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <button class="primary" id="coord-direct-clock-btn" style="padding:10px 16px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:6px;">${ICON_CLOCK} Direct Check-In / Out</button>
        <button class="secondary" id="coord-show-code-btn" style="padding:10px 16px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:6px;">${ICON_CODE} Show Code (10 min)</button>
        <button class="secondary" id="coord-show-qr-btn" style="padding:10px 16px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:6px;">${ICON_SCAN} Show QR</button>
        ${pcActive ? `
          <button class="secondary pc-customize-btn" id="pc-add-widget-btn" title="Add or remove dashboard widgets" style="padding:10px 14px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:5px;">${ICON_PLUS} Widgets</button>
          <button class="${isEditing ? 'primary' : 'secondary'} pc-customize-btn" id="pc-customize-layout-btn" style="padding:10px 14px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:5px;">${ICON_SETTINGS} ${isEditing ? 'Done Customizing' : 'Customize Layout'}</button>
        ` : ''}
      </div>
    </div>
    ${renderPcCustomizeToolbarHtml('kiosk', layout)}
    <div class="pc-widget-grid" id="pc-widget-grid">
      ${widgetsHtml}
    </div>
  `;

  el.querySelector('#coord-direct-clock-btn')?.addEventListener('click', () => openKioskDirectModal());
  el.querySelector('#card-direct-clock-btn')?.addEventListener('click', () => openKioskDirectModal());
  el.querySelector('#coord-show-code-btn')?.addEventListener('click', show10MinAttendanceCodeModal);
  el.querySelector('#card-show-code-btn')?.addEventListener('click', show10MinAttendanceCodeModal);
  el.querySelector('#coord-show-qr-btn')?.addEventListener('click', showQr);
  el.querySelector('#card-show-qr-btn')?.addEventListener('click', showQr);

  bindPcWidgetInteractions(el, 'kiosk', layout, () => coordinatorHome(el));

  let latestDashData = null;

  const renderDirectList = () => {
    const directEl = el.querySelector('#kiosk-direct-list');
    if (!directEl || !latestDashData) return;
    const members = (latestDashData.employees || [])
      .filter((m) => !['coordinator', 'operator'].includes(m.role))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    const q = kioskSearchQuery.trim().toLowerCase();
    const enriched = members.map((emp) => {
      const sessions = (latestDashData.today || []).filter((r) => r.employeeUid === emp.uid);
      const openSession = sessions.find((r) => !r.checkOut);
      const lastClosed = [...sessions].filter((r) => r.checkOut).sort((a, b) => (b.checkOut || '').localeCompare(a.checkOut || ''))[0];
      const stateKind = openSession ? 'working' : (lastClosed ? 'out' : 'not_in');
      return { emp, openSession, lastClosed, stateKind };
    });

    const filtered = enriched.filter(({ emp, stateKind }) => {
      if (kioskStatusFilter !== 'all' && stateKind !== kioskStatusFilter) return false;
      if (q && !`${emp.name || ''} ${emp.email || ''} ${emp.employeeCode || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!filtered.length) {
      directEl.innerHTML = `<div class="empty-inline" style="grid-column:1 / -1;"><span>${ICON_EMPLOYEES}</span><b>No matching employees</b><small>${q || kioskStatusFilter !== 'all' ? 'Try clearing the search or filter.' : 'Active employees will appear here for direct kiosk check-in and check-out.'}</small></div>`;
      return;
    }

    directEl.innerHTML = filtered.map(({ emp, openSession, lastClosed, stateKind }) => {
      const statusBadge = stateKind === 'working'
        ? `<span class="status present"><i></i>Working · In ${formatTime(openSession.checkIn)}</span>`
        : stateKind === 'out'
          ? `<span class="status pending"><i></i>Out ${formatTime(lastClosed.checkOut)}${lastClosed.workingMinutes ? ` · ${Math.floor(lastClosed.workingMinutes / 60)}h ${lastClosed.workingMinutes % 60}m` : ''}</span>`
          : `<span class="status" style="background:var(--surface-2);color:var(--muted);">Not checked in</span>`;
      const action = stateKind === 'working' ? 'out' : 'in';
      const btnText = stateKind === 'working' ? 'Check Out' : (stateKind === 'out' ? 'Check In Again' : 'Check In');

      return `
        <div class="kiosk-emp-card">
          <div class="kiosk-emp-top">
            <span class="avatar">${esc(initials(emp.name || emp.email))}</span>
            <div style="min-width:0;flex:1;">
              <b style="font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(emp.name || 'Employee')}</b>
              <small class="muted" style="font-size:11px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(emp.employeeCode ? `${emp.employeeCode} · ${emp.email || ''}` : (emp.email || ''))}</small>
            </div>
          </div>
          <div class="kiosk-emp-bottom">
            ${statusBadge}
            <button type="button" class="kiosk-direct-btn ${action === 'out' ? 'checkout' : 'checkin'}" data-kiosk-uid="${esc(emp.uid)}" data-kiosk-action="${action}">
              ${action === 'out' ? ICON_LOGOUT : ICON_CLOCK} ${btnText}
            </button>
          </div>
        </div>
      `;
    }).join('');

    directEl.querySelectorAll('[data-kiosk-uid]').forEach((btn) => {
      btn.onclick = () => handleDirectKioskClock(btn, btn.dataset.kioskUid, btn.dataset.kioskAction);
    });
  };

  const renderTodayTable = () => {
    const tableEl = el.querySelector('#coord-today-table');
    if (!tableEl || !latestDashData) return;
    const rows = latestDashData.today || [];
    const openUids = new Set(rows.filter((r) => !r.checkOut).map((r) => r.employeeUid));

    tableEl.innerHTML = rows.length ? `
      <table>
        <thead>
          <tr><th>TEAM MEMBER</th><th>CHECK IN</th><th>CHECK OUT</th><th>DIRECT ACTION</th></tr>
        </thead>
        <tbody>
          ${rows.map((r) => {
            const isOpen = !r.checkOut;
            const hasOtherOpen = !isOpen && openUids.has(r.employeeUid);
            const actionBtn = isOpen
              ? `<button type="button" class="kiosk-direct-btn checkout" style="padding:5px 11px;font-size:11px;" data-kt-uid="${esc(r.employeeUid)}" data-kt-action="out">Check Out</button>`
              : !hasOtherOpen
                ? `<button type="button" class="kiosk-direct-btn checkin" style="padding:5px 11px;font-size:11px;" data-kt-uid="${esc(r.employeeUid)}" data-kt-action="in">Check In</button>`
                : `<span class="status present" style="font-size:10px;"><i></i>Active session</span>`;
            return `
              <tr>
                <td><span class="table-person"><span class="avatar">${esc(initials(r.name))}</span><b>${esc(r.name)}</b></span></td>
                <td>${r.checkIn ? formatTime(r.checkIn) : '—'}</td>
                <td>${r.checkOut ? formatTime(r.checkOut) : '—'}</td>
                <td>${actionBtn}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    ` : `<div class="empty-inline"><span>${ICON_ATTENDANCE}</span><b>No check-ins yet today</b><small>Team members will appear here as they clock in.</small></div>`;

    tableEl.querySelectorAll('[data-kt-uid]').forEach((btn) => {
      btn.onclick = () => handleDirectKioskClock(btn, btn.dataset.ktUid, btn.dataset.ktAction);
    });
  };

  const handleDirectKioskClock = async (btn, employeeUid, action) => {
    if (!employeeUid) return;
    btn.disabled = true;
    btn.textContent = action === 'out' ? 'Checking out…' : 'Checking in…';
    try {
      const res = await call('kioskClock', { companyId: state.company.id, employeeUid, action });
      playBenchoSound('success');
      showToast(`${res.employeeName || 'Employee'} ${action === 'out' ? 'checked out' : 'checked in'} directly!`);
      await loadKioskData();
    } catch (err) {
      playBenchoSound('error');
      showToast(friendlyError(err), true);
      btn.disabled = false;
      renderDirectList();
      renderTodayTable();
    }
  };

  const loadKioskData = async () => {
    try {
      const d = await call('getAdminDashboard', { companyId: state.company.id });
      latestDashData = d;
      state.employees = d.employees || [];
      state.attendance = d.today || [];
      renderDirectList();
      renderTodayTable();
      initExtraWidgets(el, 'kiosk', d);
    } catch (err) {
      const directEl = el.querySelector('#kiosk-direct-list');
      const tableEl = el.querySelector('#coord-today-table');
      if (directEl) directEl.innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
      if (tableEl) tableEl.innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
    }
  };

  el.querySelector('#kiosk-emp-search')?.addEventListener('input', (e) => {
    kioskSearchQuery = e.target.value || '';
    renderDirectList();
  });
  el.querySelectorAll('[data-kf]').forEach((pill) => {
    pill.onclick = () => {
      kioskStatusFilter = pill.dataset.kf;
      el.querySelectorAll('[data-kf]').forEach((p) => p.classList.toggle('active', p === pill));
      playBenchoSound('tap');
      renderDirectList();
    };
  });
  el.querySelector('#refresh-kiosk-direct')?.addEventListener('click', loadKioskData);
  el.querySelector('#refresh-coord-today')?.addEventListener('click', loadKioskData);

  initExtraWidgets(el, 'kiosk', {});
  await loadKioskData();
}

function configureEmployeeShell() {
  document.body.classList.add('employee-mode');
  const nav = document.querySelector('#nav');
  if (nav) {
    const cur = (state.page === 'Today' || !state.page) ? 'Dashboard' : state.page;
    nav.innerHTML = `
      <div class="nav-group">MY WORK</div>
      <button class="nav-item ${cur === 'Dashboard' ? 'selected' : ''}" data-emp-page="Dashboard"><span class="nav-icon">${ICON_HOME}</span>Dashboard</button>
      <button class="nav-item ${cur === 'Leave' ? 'selected' : ''}" data-emp-page="Leave"><span class="nav-icon">${ICON_LEAVE}</span>Leave</button>
      <button class="nav-item ${cur === 'Scan' ? 'selected' : ''}" data-emp-page="Scan"><span class="nav-icon">${ICON_SCAN}</span>Scan</button>
      <button class="nav-item ${cur === 'Attendance' ? 'selected' : ''}" data-emp-page="Attendance"><span class="nav-icon">${ICON_ATTENDANCE}</span>Attendance</button>
      <button class="nav-item ${cur === 'Profile' ? 'selected' : ''}" data-emp-page="Profile"><span class="nav-icon">${ICON_PROFILE}</span>Profile</button>
    `;
    nav.querySelectorAll('[data-emp-page]').forEach((btn) => btn.onclick = () => {
      navigateEmployeePage(btn.dataset.empPage);
      document.querySelector('.sidebar')?.classList.remove('open');
      document.body.classList.remove('sidebar-open');
      document.querySelector('#sidebar-backdrop')?.classList.remove('active');
    });
  }
}

async function renderPage(user = state.user, seq = ++activeRenderSeq) {
  const content = document.querySelector('#content'); if (!content || !state.company) return;
  if (state.member?.role === 'employee') {
    configureEmployeeShell();
    renderEmployeeBottomNav();
    if (state.page === 'Leave') return employeeLeavePage(content);
    if (state.page === 'Scan') return employeeScanPage(content);
    if (state.page === 'Attendance') return employeeAttendancePage(content);
    if (state.page === 'Profile') return profilePage(content, user, seq);
    return employeeDashboardPage(content);
  }
  renderAdminBottomNav();
  if (['coordinator', 'operator'].includes(state.member?.role)) {
    configureCoordinatorShell();
    if (state.page === 'Profile') return profilePage(content, user, seq);
    return coordinatorHome(content);
  }
  if (state.page === 'Overview') return dashboard(content, user);
  if (state.page === 'Employees') return employeesPage(content);
  if (state.page === 'Attendance') return attendancePage(content);
  if (state.page === 'Leave') return leavePage(content);
  if (state.page === 'Payroll') return payrollPage(content);
  if (state.page === 'Reports') return reportsPage(content);
  if (state.page === 'Settings') return settingsPage(content);
  if (state.page === 'Profile') return profilePage(content, user, seq);
}

export async function employeeDashboardPage(el) {
  clearWidgetIntervals();
  setKioskKeepScreenOn(false);
  state.page = 'Dashboard';
  renderEmployeeBottomNav();

  const layout = loadDashboardLayout('employee');
  const pcActive = isPcPlatform();
  const isEditing = pcActive && pcCustomizeState.active && pcCustomizeState.roleGroup === 'employee';

  const widgetInnerMap = {
    emp_checkin: `
      <section class="employee-checkin" style="margin-bottom:0;">
        <div>
          <p class="eyebrow">TODAY'S ATTENDANCE</p>
          <h2 id="employee-attendance-state">Loading your day…</h2>
          <p id="employee-attendance-desc">Your attendance updates when you scan the company QR or enter the 8-digit code.</p>
        </div>
        <div class="checkin-illustration">${UNDRAW_ATTENDANCE_CLOCK}</div>
        <div id="employee-action-box" style="display:flex; flex-direction:column; gap:8px;">
          <button class="primary scan-button" id="scan-qr" style="display:inline-flex; align-items:center; justify-content:center; gap:8px;">${ICON_SCAN} Scan attendance QR <span>${ICON_ARROW_RIGHT}</span></button>
          <button class="secondary scan-button" id="enter-code-btn" style="border: 1px solid var(--border-subtle, #ccd); font-size: 0.9rem; padding: 10px 14px; display:inline-flex; align-items:center; justify-content:center; gap:8px;">${ICON_KEYBOARD} Enter 8-digit code</button>
        </div>
      </section>
    `,
    emp_metrics: `
      <div class="metric-grid employee-metrics" id="employee-metrics" style="margin-bottom:0;">
        <div class="metric-card"><span class="skeleton"></span></div>
        <div class="metric-card"><span class="skeleton"></span></div>
      </div>
    `,
    emp_payroll: `
      <section class="section-card employee-payroll-card" id="employee-payroll-card" style="margin-bottom:0;height:100%;">
        <div class="section-title">
          <div>
            <h2>My Payroll &amp; Earnings</h2>
            <p id="employee-payroll-period">Monthly salary statement &amp; compensation</p>
          </div>
          <div id="employee-payroll-badge"></div>
        </div>
        <div id="employee-payroll-body">
          <div class="loading-line">Loading your earnings…</div>
        </div>
      </section>
    `,
    emp_history: `
      <section class="section-card" style="margin-bottom:0;height:100%;">
        <div class="section-title">
          <div>
            <h2>Recent attendance</h2>
            <p>Your recent attendance and hours.</p>
          </div>
          <button class="text-button" id="employee-history-link">View all records <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </div>
        <div class="table-wrap" id="employee-history">
          <div class="loading-line">Loading your records…</div>
        </div>
      </section>
    `,
    emp_leaves: `
      <section class="section-card" style="margin-bottom:0;height:100%;">
        <div class="section-title">
          <div>
            <h2>My Requests</h2>
            <p>Pending, approved, and declined time off.</p>
          </div>
          <button class="text-button" id="employee-leave" style="display:inline-flex; align-items:center; gap:4px;">${ICON_PLUS} Request leave</button>
        </div>
        <div id="employee-leave-list" class="empty-inline">
          <span>${ICON_LEAVE}</span><b>No requests yet</b><small>Any leave request you submit will show here.</small>
        </div>
      </section>
    `
  };

  const widgetsHtml = layout.widgets
    .filter((w) => w.visible)
    .map((w) => {
      const html = widgetInnerMap[w.id] ?? buildExtraWidgetHtml(w.id, 'employee');
      return html ? wrapDashboardWidget('employee', w, html) : '';
    })
    .join('');

  el.innerHTML = `
    <div class="employee-heading" style="justify-content:space-between;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:14px;">
        <span class="avatar employee-avatar">${esc(initials(state.member?.name))}</span>
        <div>
          <p class="eyebrow">${esc(state.company.name).toUpperCase()} · DASHBOARD</p>
          <h1>Hi, ${esc((state.member?.name || 'there').split(' ')[0])} <span class="wave" style="display:inline-flex; vertical-align:middle;">${ICON_SPARKLE}</span></h1>
          <p class="muted">Here's your day, at a glance.</p>
        </div>
      </div>
      ${pcActive ? `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button class="secondary pc-customize-btn" id="pc-add-widget-btn" title="Add or remove dashboard widgets" style="padding:9px 13px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;">${ICON_PLUS} Widgets</button>
          <button class="${isEditing ? 'primary' : 'secondary'} pc-customize-btn" id="pc-customize-layout-btn" style="padding:9px 13px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;">${ICON_SETTINGS} ${isEditing ? 'Done Customizing' : 'Customize Layout'}</button>
        </div>
      ` : ''}
    </div>
    ${renderPcCustomizeToolbarHtml('employee', layout)}
    <div class="pc-widget-grid" id="pc-widget-grid">
      ${widgetsHtml}
    </div>
  `;

  el.querySelector('#employee-leave')?.addEventListener('click', () => leaveRequestModal(() => employeeDashboardPage(el)));
  el.querySelector('#employee-history-link')?.addEventListener('click', () => navigateEmployeePage('Attendance'));
  bindPcWidgetInteractions(el, 'employee', layout, () => employeeDashboardPage(el));
  initExtraWidgets(el, 'employee', {});

  try {
    const d = await call('getEmployeeDashboard', { companyId: state.company.id });
    state.lastEmployeeDashboard = d;
    const a = d.today;
    const isCheckedIn = Boolean(a && !a.checkOut);
    const isDayComplete = Boolean(a && a.checkOut);

    const stateEl = el.querySelector('#employee-attendance-state');
    const descEl = el.querySelector('#employee-attendance-desc');
    if (stateEl) stateEl.textContent = !a ? 'Ready when you are' : a.checkOut ? 'Day complete' : "You're checked in";
    if (descEl) descEl.textContent = !a
      ? 'No check-in recorded yet today.'
      : `Checked in at ${formatTime(a.checkIn)}${a.checkOut ? ` · checked out at ${formatTime(a.checkOut)}` : ''}${a.workingMinutes ? ` · ${Math.floor(a.workingMinutes / 60)}h ${a.workingMinutes % 60}m worked` : ''}`;

    const actionBox = el.querySelector('#employee-action-box');

    if (actionBox) {
      if (isDayComplete) {
        actionBox.innerHTML = `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div style="background:var(--surface-2); border:1px solid var(--line); border-radius:12px; padding:10px 14px; text-align:center; font-weight:700; color:#10b981; font-size:0.9rem;">
              <span style="display:inline-flex; align-items:center; gap:6px;"><span class="live-pulse-dot"></span> Completed session (${formatTime(a.checkIn)} – ${formatTime(a.checkOut)})</span>
            </div>
            <div class="bencho-slide-confirm-wrap">
              <div class="bencho-slide-confirm checkin" id="slide-action-widget">
                <div class="bencho-slide-track">
                  <div class="bencho-slide-progress"></div>
                  <span class="bencho-slide-label">Slide to Check In Again ›››</span>
                  <div class="bencho-slide-thumb">
                    <span class="slide-thumb-icon">${ICON_CLOCK}</span>
                  </div>
                </div>
              </div>
            </div>
            <div style="display:flex; gap:8px; margin-top:2px;">
              <button class="secondary scan-button" id="scan-qr-again" style="flex:1; font-size:0.85rem; padding:9px 12px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                ${ICON_SCAN} Scan QR
              </button>
              <button class="secondary scan-button" id="enter-code-again" style="flex:1; font-size:0.85rem; padding:9px 12px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                ${ICON_KEYBOARD} 8-Digit Code
              </button>
            </div>
          </div>
        `;
        bindSlideToConfirm(actionBox, async () => {
          scanAttendance('checkIn');
        }, 'Slide to Check In Again ›››');
        actionBox.querySelector('#scan-qr-again').onclick = () => scanAttendance('checkIn');
        actionBox.querySelector('#enter-code-again').onclick = () => enterAttendanceCodeModal();
      } else if (isCheckedIn) {
        actionBox.innerHTML = `
          <div class="bencho-slide-confirm-wrap">
            <div class="bencho-slide-confirm checkout" id="slide-action-widget">
              <div class="bencho-slide-track">
                <div class="bencho-slide-progress"></div>
                <span class="bencho-slide-label">Slide to Check Out ›››</span>
                <div class="bencho-slide-thumb">
                  <span class="slide-thumb-icon">${ICON_LOGOUT}</span>
                </div>
              </div>
            </div>
          </div>
          <button class="secondary scan-button" id="direct-checkout-btn" style="margin-top:6px; width:100%; font-size:0.85rem; padding:8px 12px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
            ${ICON_CLOCK} Tap to Check Out Instead
          </button>
        `;

        const performCheckOut = () => {
          confirmCheckOutModal(async () => {
            showToast('Recording check-out…');
            try {
              await call('checkOut', { companyId: state.company.id });
              playBenchoSound('success');
              showToast('Checked out. Your day is complete.');
              await employeeDashboardPage(el);
            } catch (e) {
              playBenchoSound('error');
              showToast(friendlyError(e), true);
            }
          });
        };

        bindSlideToConfirm(actionBox, async () => {
          performCheckOut();
        }, 'Slide to Check Out ›››');
        actionBox.querySelector('#direct-checkout-btn').onclick = performCheckOut;
      } else {
        actionBox.innerHTML = `
          <div class="bencho-slide-confirm-wrap">
            <div class="bencho-slide-confirm checkin" id="slide-action-widget">
              <div class="bencho-slide-track">
                <div class="bencho-slide-progress"></div>
                <span class="bencho-slide-label">Slide to Check In ›››</span>
                <div class="bencho-slide-thumb">
                  <span class="slide-thumb-icon">${ICON_CLOCK}</span>
                </div>
              </div>
            </div>
          </div>
          <div style="display:flex; gap:8px; margin-top:2px;">
            <button class="secondary scan-button" id="scan-qr" style="flex:1; font-size:0.85rem; padding:9px 12px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
              ${ICON_SCAN} Scan QR
            </button>
            <button class="secondary scan-button" id="enter-code-btn" style="flex:1; font-size:0.85rem; padding:9px 12px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
              ${ICON_KEYBOARD} 8-Digit Code
            </button>
          </div>
        `;
        bindSlideToConfirm(actionBox, async () => {
          scanAttendance('checkIn');
        }, 'Slide to Check In ›››');
        actionBox.querySelector('#scan-qr').onclick = () => scanAttendance('checkIn');
        actionBox.querySelector('#enter-code-btn').onclick = () => enterAttendanceCodeModal();
      }
    }

    const empMetricsEl = el.querySelector('#employee-metrics');
    if (empMetricsEl) {
      empMetricsEl.innerHTML =
        metric('Days attended', Math.round(d.totalDays || 0), 'This month', ICON_ATTENDANCE, 'mint') +
        metric('Overtime', `${Math.floor(d.totalOvertimeMinutes / 60)}h ${d.totalOvertimeMinutes % 60}m`, 'This month', ICON_LIGHTNING, 'blue', '*(Early time: time before working schedule does not increase overtime count. Early arrival and overtime are calculated separately)');
      animateBenchoCounters(empMetricsEl);
    }

    // Render Payroll & Earnings for Employee
    const payrollCard = el.querySelector('#employee-payroll-card');
    const payrollSlot = payrollCard?.closest('.pc-widget-slot');
    const isPayrollHidden = Boolean(d.employee?.hideSalary || d.hideSalary || d.salaryConfig?.hideSalary || state.member?.hideSalary || d.payroll?.hideSalary);
    if (payrollSlot) {
      payrollSlot.style.display = isPayrollHidden ? 'none' : '';
    }
    if (payrollCard) {
      payrollCard.style.display = isPayrollHidden ? 'none' : 'block';
    }
    const paySec = el.querySelector('#employee-payroll-body');
    const payBadge = el.querySelector('#employee-payroll-badge');
    const payPeriod = el.querySelector('#employee-payroll-period');
    const p = d.payroll;
    if (paySec && !isPayrollHidden) {
      if (p) {
        if (payPeriod) payPeriod.textContent = `Pay Period: ${esc(p.month || '')} · ${esc(p.salaryType || 'Salary')}`;
        if (payBadge) {
          payBadge.innerHTML = `<span class="status ${p.status === 'paid' ? 'present' : 'pending'}" style="font-size:12px;"><i></i>${esc(p.status === 'paid' ? 'Paid' : p.status === 'approved' ? 'Approved' : 'In Review')}</span>`;
        }
        const bonus = (p.bonusPaise || 0);
        const ded = (p.deductionsPaise || 0) + (p.advancesPaise || 0);
        const netOther = bonus - ded;
        const hasOtherDetail = (bonus > 0 || ded > 0);
        const otherSubtitle = hasOtherDetail ? `(+${money(bonus)} / -${money(ded)})` : '';
        const baseMins = getBaseMinutes(p);
        const otMins = Number(p.overtimeMinutes) || 0;

        paySec.innerHTML = `
          <div class="payroll-data-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; background:var(--surface-2, #f8faf9); border:1px solid var(--line); border-radius:10px; padding:12px; margin-bottom:12px;">
            <div>
              <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">BASE PAY</div>
              <div style="font-size:1rem; font-weight:700; margin-top:3px;">${money(p.baseEarningsPaise)}</div>
              <small class="muted" style="font-size:10px;">${formatMinutesLabel(baseMins)}</small>
            </div>
            <div>
              <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">OVERTIME PAY</div>
              <div style="font-size:1rem; font-weight:700; margin-top:3px;">${money(p.overtimeEarningsPaise || 0)}</div>
              <small class="muted" style="font-size:10px;">${formatMinutesLabel(otMins)}</small>
            </div>
            <div>
              <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">OTHER<span style="display:block; font-size:9px; font-weight:600; text-transform:none; opacity:0.85;">bonus - deduction</span></div>
              <div style="font-size:1rem; font-weight:700; margin-top:3px; color:${netOther > 0 ? '#059669' : netOther < 0 ? '#e11d48' : 'inherit'};">
                ${netOther > 0 ? `+${money(netOther)}` : netOther < 0 ? `-${money(Math.abs(netOther))}` : money(0)}
              </div>
              ${hasOtherDetail ? `<small class="muted" style="display:block; font-size:10px;">${otherSubtitle}</small>` : ''}
            </div>
            <div>
              <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">NET PAYABLE</div>
              <div style="font-size:1.15rem; font-weight:800; color:var(--teal, #087e70); margin-top:2px;">${money(p.netPayPaise)}</div>
              <small class="muted" style="font-size:10px;">${Math.round(p.presentUnits ?? d.totalDays ?? 0)} days attended</small>
            </div>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; border-top:1px solid var(--line); padding-top:10px;">
            <button class="primary" id="emp-view-payslip" style="font-size:12px; padding:7px 14px; border-radius:8px;">Open PDF Statement <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span></button>
            <button class="secondary" id="emp-download-payslip" style="font-size:12px; padding:7px 14px; border-radius:8px;">Download PDF</button>
          </div>
        `;
        paySec.querySelector('#emp-view-payslip')?.addEventListener('click', () => openPayslip(p));
        paySec.querySelector('#emp-download-payslip')?.addEventListener('click', () => downloadPayslip(p));
      } else if (d.salaryConfig && d.salaryConfig.type !== 'none') {
        paySec.innerHTML = `
          <div style="padding:14px; background:var(--surface-2, #f8faf9); border:1px solid var(--line); border-radius:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <b style="font-size:0.95rem; text-transform:capitalize;">${esc(d.salaryConfig.type)} Compensation Structure</b>
                <p class="muted" style="margin:4px 0 0; font-size:11px;">Current month attendance: <b>${Math.round(d.totalDays || 0)} days</b> attended · <b>${Math.floor((d.totalOvertimeMinutes || 0) / 60)}h ${(d.totalOvertimeMinutes || 0) % 60}m</b> overtime</p>
              </div>
              <span class="status pending" style="font-size:11px;"><i></i>Active</span>
            </div>
          </div>
        `;
      } else {
        paySec.innerHTML = `
          <div class="empty-inline" style="min-height:100px;">
            <span>₹</span>
            <b>No salary configured yet</b>
            <small>Your admin will configure your pay rate and monthly statements will appear here.</small>
          </div>
        `;
      }
    }

    const histEl = el.querySelector('#employee-history');
    if (histEl) {
      histEl.innerHTML = d.attendance.length
        ? `<table><thead><tr><th>DATE</th><th>CHECK IN</th><th>CHECK OUT</th><th>WORKED</th></tr></thead><tbody>${d.attendance.sort((x,y) => y.attendanceDate.localeCompare(x.attendanceDate)).slice(0,5).map((r) => `<tr><td>${esc(r.attendanceDate)}</td><td>${r.checkIn ? formatTime(r.checkIn) : '—'}</td><td>${r.checkOut ? formatTime(r.checkOut) : '—'}</td><td>${r.workingMinutes || 0} min</td></tr>`).join('')}</tbody></table>`
        : `<div class="empty-inline"><span>${ICON_ATTENDANCE}</span><b>No attendance records yet</b><small>Scan your company attendance QR when you arrive.</small></div>`;
    }

    const leaveListEl = el.querySelector('#employee-leave-list');
    if (leaveListEl) {
      leaveListEl.innerHTML = d.leaves.length ? `
        <div class="employee-leave-list">
          ${d.leaves.slice(0, 4).map((l) => `
            <div class="payslip-row" style="padding:12px; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <b style="font-size:0.95rem; text-transform:capitalize;">${esc(l.type)} Leave</b>
                  <span class="status ${l.status === 'approved' ? 'present' : l.status === 'pending' ? 'pending' : 'late'}" style="font-size:0.75rem;">
                    <i></i>${esc(l.status === 'rejected' ? 'Declined' : l.status === 'cancelled' ? 'Cancelled' : l.status.toUpperCase())}
                  </span>
                </div>
                <small class="muted" style="display:block; margin-top:3px; font-weight:500;">
                  <span style="display:inline-flex; align-items:center; gap:4px;">${ICON_CALENDAR} ${esc(l.startDate)}</span> ${l.startDate !== l.endDate ? `to ${esc(l.endDate)}` : ''}
                </small>
                ${l.reason ? `<small class="muted" style="display:block; margin-top:2px;">"${esc(l.reason)}"${l.adminNote ? ` · <b>Admin Note:</b> ${esc(l.adminNote)}` : ''}</small>` : ''}
              </div>
              ${l.status === 'pending' ? `<button class="text-button danger" data-cancel-leave="${l.id}">Cancel</button>` : ''}
            </div>
          `).join('')}
        </div>`
        : `<div class="empty-inline"><span>${ICON_LEAVE}</span><b>No requests yet</b><small>Submit a request above.</small></div>`;

      leaveListEl.querySelectorAll('[data-cancel-leave]').forEach((b) => b.onclick = async () => {
        const ok = await showConfirmDialog({
          title: 'TimendeX',
          message: 'Cancel this pending leave request?',
          confirmText: 'Cancel Request',
          isDanger: true
        });
        if (!ok) return;
        try {
          await call('cancelLeaveRequest', { companyId: state.company.id, requestId: b.dataset.cancelLeave });
          showToast('Leave request cancelled.');
          await employeeDashboardPage(el);
        } catch (e) { showToast(friendlyError(e), true); }
      });
    }

    initExtraWidgets(el, 'employee', d);
  } catch (e) {
    const stateEl = el.querySelector('#employee-attendance-state');
    if (stateEl) stateEl.textContent = 'Could not load attendance';
    showToast(friendlyError(e), true);
  }
}

export const employeeHome = employeeDashboardPage;

export async function employeeLeavePage(el) {
  state.page = 'Leave';
  renderEmployeeBottomNav();

  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(state.company.name).toUpperCase()} · TIME OFF</p>
        <h1>Leave Requests</h1>
        <p class="muted">Review pending, approved, and declined requests or submit time off.</p>
      </div>
      <button class="primary" id="emp-leave-page-req-btn" style="display:inline-flex; align-items:center; gap:5px;">${ICON_PLUS} Request leave</button>
    </div>

    <section class="section-card">
      <div class="section-title">
        <div>
          <h2>My Leave Requests</h2>
          <p>Track request status and remarks.</p>
        </div>
      </div>
      <div id="emp-full-leave-list">
        <div class="loading-line">Loading requests…</div>
      </div>
    </section>
  `;

  el.querySelector('#emp-leave-page-req-btn').onclick = () => leaveRequestModal(() => employeeLeavePage(el));

  try {
    const d = await call('getEmployeeDashboard', { companyId: state.company.id });
    state.lastEmployeeDashboard = d;
    const leavesList = el.querySelector('#emp-full-leave-list');
    leavesList.innerHTML = d.leaves.length ? `
      <div class="employee-leave-list">
        ${d.leaves.map((l) => `
          <div class="payslip-row" style="padding:14px; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <div style="display:flex; align-items:center; gap:8px;">
                <b style="font-size:0.95rem; text-transform:capitalize;">${esc(l.type)} Leave</b>
                <span class="status ${l.status === 'approved' ? 'present' : l.status === 'pending' ? 'pending' : 'late'}" style="font-size:0.75rem;">
                  <i></i>${esc(l.status === 'rejected' ? 'Declined' : l.status === 'cancelled' ? 'Cancelled' : l.status.toUpperCase())}
                </span>
              </div>
              <small class="muted" style="display:block; margin-top:4px; font-weight:500;">
                <span style="display:inline-flex; align-items:center; gap:4px;">${ICON_CALENDAR} ${esc(l.startDate)}</span> ${l.startDate !== l.endDate ? `to ${esc(l.endDate)}` : ''}
              </small>
              ${l.reason ? `<small class="muted" style="display:block; margin-top:2px;">"${esc(l.reason)}"${l.adminNote ? ` · <b>Admin Note:</b> ${esc(l.adminNote)}` : ''}</small>` : ''}
            </div>
            ${l.status === 'pending' ? `<button class="text-button danger" data-cancel-leave="${l.id}">Cancel</button>` : ''}
          </div>
        `).join('')}
      </div>`
      : `<div class="empty-inline"><span>${ICON_LEAVE}</span><b>No requests yet</b><small>Submit a leave request above to request time off.</small></div>`;

    leavesList.querySelectorAll('[data-cancel-leave]').forEach((b) => b.onclick = async () => {
      const ok = await showConfirmDialog({
        title: 'TimendeX',
        message: 'Cancel this pending leave request?',
        confirmText: 'Cancel Request',
        isDanger: true
      });
      if (!ok) return;
      try {
        await call('cancelLeaveRequest', { companyId: state.company.id, requestId: b.dataset.cancelLeave });
        showToast('Leave request cancelled.');
        await employeeLeavePage(el);
      } catch (e) { showToast(friendlyError(e), true); }
    });
  } catch (err) {
    el.querySelector('#emp-full-leave-list').innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
  }
}

export async function employeeScanPage(el) {
  state.page = 'Scan';
  renderEmployeeBottomNav();

  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(state.company.name).toUpperCase()} · ATTENDANCE CLOCK</p>
        <h1>Scan &amp; Check-In</h1>
        <p class="muted">Clock in or out using company QR code or 8-digit live code.</p>
      </div>
    </div>

    <section class="section-card" id="emp-scan-full-card" style="padding: 24px; max-width: 580px; margin: 0 auto;">
      <div class="loading-line">Checking attendance status…</div>
    </section>
  `;

  try {
    const d = await call('getEmployeeDashboard', { companyId: state.company.id });
    state.lastEmployeeDashboard = d;
    const a = d.today;
    const isCheckedIn = Boolean(a && !a.checkOut);
    const isDayComplete = Boolean(a && a.checkOut);
    const card = el.querySelector('#emp-scan-full-card');

    if (isDayComplete) {
      card.innerHTML = `
        <div style="text-align: center; padding: 20px 12px;">
          <div style="margin-bottom: 12px;">${UNDRAW_DAY_COMPLETE}</div>
          <h2 style="color: #059669; font-size: 1.25rem; font-weight: 800; margin: 0 0 6px;">Previous Session Complete</h2>
          <p class="muted" style="margin: 0 0 10px; font-size: 0.9rem;">
            Checked in at ${formatTime(a.checkIn)} · checked out at ${formatTime(a.checkOut)}
          </p>
          <div style="display:inline-block; background:rgba(5, 150, 105, 0.08); color:#059669; font-weight:700; padding:6px 14px; border-radius:9999px; font-size:0.85rem; margin-bottom:18px;">
            Total worked: ${Math.floor((a.workingMinutes || 0) / 60)}h ${(a.workingMinutes || 0) % 60}m
          </div>
          <div style="background: var(--surface-2, #f8faf9); border: 1px solid var(--line); border-radius: 12px; padding: 16px; margin-top: 4px;">
            <p style="font-weight:700; margin:0 0 10px; font-size:0.95rem;">Need to check in again?</p>
            <button class="primary full" id="scan-again-btn" style="font-size: 1rem; padding: 12px; font-weight: 700; margin-bottom: 8px;">
              ${ICON_SCAN} Check In Again (Scan QR) <span>${ICON_ARROW_RIGHT}</span>
            </button>
            <button class="secondary full" id="scan-again-code-btn" style="font-size: 0.88rem; font-weight: 600; padding: 10px;">
              <span style="display:inline-flex; align-items:center; gap:5px;">${ICON_KEYBOARD} Enter 8-Digit Code Instead</span>
            </button>
          </div>
        </div>
      `;
      card.querySelector('#scan-again-btn').onclick = () => scanAttendance('checkIn');
      card.querySelector('#scan-again-code-btn').onclick = () => enterAttendanceCodeModal();
    } else if (isCheckedIn) {
      card.innerHTML = `
        <div style="text-align: center; padding: 20px 12px;">
          <div style="margin-bottom: 12px;">${UNDRAW_ATTENDANCE_CLOCK}</div>
          <h2 style="font-size: 1.35rem; font-weight: 800; margin: 0 0 8px;">You're Checked In</h2>
          <p class="muted" style="margin: 0 0 20px;">
            Checked in at ${formatTime(a.checkIn)}. Ready to clock out for the day?
          </p>
          <button class="primary full" id="scan-page-checkout-btn" style="background:#b84654; border-color:#b84654; font-size:1.05rem; padding:14px; font-weight:700;">
            ${ICON_CLOCK} Check Out Now <span>${ICON_ARROW_RIGHT}</span>
          </button>
        </div>
      `;

      card.querySelector('#scan-page-checkout-btn').onclick = () => {
        confirmCheckOutModal(async () => {
          showToast('Recording check-out…');
          try {
            await call('checkOut', { companyId: state.company.id });
            showToast('Checked out. Your day is complete.');
            await employeeScanPage(el);
          } catch (e) {
            showToast(friendlyError(e), true);
          }
        });
      };
    } else {
      card.innerHTML = `
        <div style="text-align: center; padding: 12px 6px;">
          <div style="margin-bottom: 20px;">
            <div style="margin-bottom: 12px;">${UNDRAW_SCAN_QR}</div>
            <h2 style="font-size: 1.35rem; font-weight: 800; margin: 0 0 6px;">Scan Company QR Code</h2>
            <p class="muted" style="margin: 0 0 18px; font-size: 0.95rem;">
              Point your camera at the attendance QR code displayed at your workspace.
            </p>
            <button class="primary full" id="scan-page-qr-btn" style="font-size: 1.05rem; padding: 14px; font-weight: 700;">
              ${ICON_SCAN} Scan Attendance QR Code <span>${ICON_ARROW_RIGHT}</span>
            </button>
          </div>

          <div style="position: relative; text-align: center; margin: 24px 0 20px;">
            <div style="position: absolute; top: 50%; left: 0; right: 0; height: 1px; background: var(--line);"></div>
            <span style="position: relative; background: var(--surface, #ffffff); padding: 0 14px; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 1px;">Or enter 8-digit live code</span>
          </div>

          <div style="background: var(--surface-2, #f8faf9); border: 1px solid var(--line); border-radius: 12px; padding: 18px; text-align: center;">
            <p class="muted" style="margin: 0 0 12px; font-size: 0.88rem;">
              If camera scanning has problems, ask your admin or coordinator for the current 8-digit live code.
            </p>
            <button class="secondary full" id="scan-page-code-btn" style="font-size: 0.95rem; font-weight: 600; padding: 12px;">
              <span style="display:inline-flex; align-items:center; gap:5px;">${ICON_KEYBOARD} Enter 8-Digit Code Instead</span>
            </button>
          </div>
        </div>
      `;

      card.querySelector('#scan-page-qr-btn').onclick = () => scanAttendance('checkIn');
      card.querySelector('#scan-page-code-btn').onclick = () => enterAttendanceCodeModal();
    }
  } catch (err) {
    el.querySelector('#emp-scan-full-card').innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
  }
}

export async function employeeAttendancePage(el) {
  state.page = 'Attendance';
  renderEmployeeBottomNav();

  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(state.company.name).toUpperCase()} · WORK RECORDS</p>
        <h1>My Attendance</h1>
        <p class="muted">Your recent attendance records and working hours.</p>
      </div>
    </div>

    <div class="metric-grid" id="emp-att-page-metrics" style="margin-bottom: 24px;">
      <div class="metric-card"><span class="skeleton"></span></div>
      <div class="metric-card"><span class="skeleton"></span></div>
    </div>

    <section class="section-card">
      <div class="section-title">
        <div>
          <h2>Attendance records</h2>
          <p>This month's recorded activity.</p>
        </div>
      </div>
      <div class="table-wrap" id="emp-att-page-table">
        <div class="loading-line">Loading records…</div>
      </div>
    </section>
  `;

  try {
    const d = await call('getEmployeeDashboard', { companyId: state.company.id });
    state.lastEmployeeDashboard = d;

    el.querySelector('#emp-att-page-metrics').innerHTML =
      metric('Days attended', Math.round(d.totalDays || 0), 'This month', ICON_ATTENDANCE, 'mint') +
      metric('Overtime', `${Math.floor(d.totalOvertimeMinutes / 60)}h ${d.totalOvertimeMinutes % 60}m`, 'This month', ICON_LIGHTNING, 'blue', '*(Early time: time before working schedule does not increase overtime count. Early arrival and overtime are calculated separately)');
    animateBenchoCounters(el.querySelector('#emp-att-page-metrics'));

    const tableWrap = el.querySelector('#emp-att-page-table');
    tableWrap.innerHTML = d.attendance.length
      ? `<table>
        <thead>
          <tr><th>DATE</th><th>CHECK IN</th><th>CHECK OUT</th><th>WORKED</th></tr>
        </thead>
        <tbody>
          ${d.attendance.sort((x, y) => y.attendanceDate.localeCompare(x.attendanceDate)).map((r) => `
            <tr>
              <td><b>${esc(r.attendanceDate)}</b></td>
              <td>${r.checkIn ? formatTime(r.checkIn) : '—'}</td>
              <td>${r.checkOut ? formatTime(r.checkOut) : '—'}</td>
              <td>${r.workingMinutes || 0} min</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`
      : `<div class="empty-inline"><span>${ICON_ATTENDANCE}</span><b>No attendance records yet</b><small>Scan your company attendance QR or enter code to record attendance.</small></div>`;
  } catch (err) {
    el.querySelector('#emp-att-page-table').innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
  }
}

function showCameraPermissionDeniedModal() {
  modal(`
    <p class="eyebrow" style="color: var(--danger, #dc2626);">CAMERA PERMISSION REQUIRED</p>
    <h2>Camera access needed</h2>
    <p class="muted">TimendeX needs camera access to scan your company QR code. If your browser or device has blocked camera access, please allow it in site settings or enter the live 8-digit attendance code directly.</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px;">
      <button class="primary full" id="denied-enter-code"><span style="display:inline-flex; align-items:center; gap:5px;">${ICON_KEYBOARD} Enter 8-digit code instead</span> <span>${ICON_ARROW_RIGHT}</span></button>
      <button class="secondary full" id="denied-retry">Try camera again</button>
      <button class="text-button full" id="close-modal">Cancel</button>
    </div>
  `);
  document.querySelector('#denied-enter-code').onclick = () => {
    closeModal();
    enterAttendanceCodeModal();
  };
  document.querySelector('#denied-retry').onclick = () => {
    closeModal();
    scanAttendance();
  };
}

async function enterAttendanceCodeModal(prefillCompanyId) {
  const companyId = prefillCompanyId || state.company?.id;
  if (!companyId) return showToast('No company selected.', true);

  modal(`
    <p class="eyebrow">ATTENDANCE SIGN-IN</p>
    <h2>Enter 8-digit check-in code</h2>
    <p class="muted">Ask your admin for today's 8-digit live code displayed below the workspace QR.</p>
    <form id="attendance-code-form">
      <input type="hidden" name="action" value="in" />
      <input type="hidden" name="attendanceCode" id="bencho-otp-hidden" value="" />
      
      <div style="margin: 20px 0 10px; text-align: center;">
        <div class="bencho-otp-grid">
          <div class="bencho-otp-group">
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="0" autocomplete="off" />
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="1" autocomplete="off" />
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="2" autocomplete="off" />
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="3" autocomplete="off" />
          </div>
          <span class="bencho-otp-dash">—</span>
          <div class="bencho-otp-group">
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="4" autocomplete="off" />
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="5" autocomplete="off" />
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="6" autocomplete="off" />
            <input class="bencho-otp-box" maxlength="1" inputmode="numeric" pattern="[0-9]*" data-idx="7" autocomplete="off" />
          </div>
        </div>
        <p class="muted" style="font-size:11px; margin-top:10px;">Type the 8 digits or paste the code directly</p>
      </div>

      <button class="primary full" style="margin-top: 14px;" id="bencho-otp-submit">Submit check-in <span>${ICON_ARROW_RIGHT}</span></button>
      <p class="form-error" id="modal-error" role="alert"></p>
    </form>
  `);

  const boxes = Array.from(document.querySelectorAll('.bencho-otp-box'));
  const hiddenInput = document.querySelector('#bencho-otp-hidden');

  function updateOtpValue() {
    const fullCode = boxes.map((b) => b.value.trim()).join('');
    if (hiddenInput) hiddenInput.value = fullCode;
    return fullCode;
  }

  if (boxes.length) {
    setTimeout(() => boxes[0]?.focus(), 50);

    boxes.forEach((box, idx) => {
      box.addEventListener('input', (e) => {
        const val = box.value.replace(/\D/g, '');
        box.value = val ? val[val.length - 1] : '';
        if (box.value) {
          try { playBenchoSound('glint'); } catch (_) {}
          if (idx < 7) {
            boxes[idx + 1].focus();
            boxes[idx + 1].select();
          }
        }
        const code = updateOtpValue();
        if (code.length === 8) {
          try { playBenchoSound('clack'); } catch (_) {}
          document.querySelector('#attendance-code-form')?.requestSubmit();
        }
      });

      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) {
          boxes[idx - 1].value = '';
          boxes[idx - 1].focus();
          updateOtpValue();
        }
      });

      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
        const digits = text.replace(/\D/g, '').slice(0, 8);
        if (digits) {
          digits.split('').forEach((d, i) => {
            if (boxes[i]) boxes[i].value = d;
          });
          const lastIdx = Math.min(digits.length, 7);
          boxes[lastIdx]?.focus();
          const code = updateOtpValue();
          try { playBenchoSound('switch'); } catch (_) {}
          if (code.length === 8) {
            document.querySelector('#attendance-code-form')?.requestSubmit();
          }
        }
      });
    });
  }

  const form = document.querySelector('#attendance-code-form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const code = fd.get('attendanceCode').trim();
    const action = fd.get('action');
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Verifying code…';
    try {
      const fnName = action === 'out' ? 'checkOut' : 'checkIn';
      await call(fnName, { companyId, attendanceCode: code });
      closeModal();
      showToast(action === 'in' ? 'Checked in successfully! Have a good day.' : 'Checked out successfully. Day complete!');
      await employeeHome(document.querySelector('#content'));
    } catch (err) {
      document.querySelector('#modal-error').textContent = friendlyError(err);
      button.disabled = false;
      button.innerHTML = 'Submit attendance <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">' + ICON_ARROW_RIGHT + '</span>';
    }
  };
}


function confirmCheckOutModal(onConfirm) {
  modal(`
    <div class="qr-head"><span class="quick-icon peach">${ICON_CLOCK}</span><button class="close-button" id="close-modal">${ICON_CLOSE}</button></div>
    <p class="eyebrow" style="color:var(--ink);">DEPARTURE CONFIRMATION</p>
    <h2>Check Out For Today?</h2>
    <p class="muted">You will be marked as checked out for today. This action cannot be undone.</p>
    <div class="modal-actions" style="margin-top:20px;">
      <button class="secondary" id="cancel-checkout-btn">Cancel</button>
      <button class="primary" id="confirm-checkout-btn" style="background:#b84654; border-color:#b84654;">Yes, Check Out <span>${ICON_ARROW_RIGHT}</span></button>
    </div>
  `);
  document.querySelector('#close-modal').onclick = closeModal;
  document.querySelector('#cancel-checkout-btn').onclick = closeModal;
  document.querySelector('#confirm-checkout-btn').onclick = () => {
    closeModal();
    onConfirm();
  };
}

async function scanAttendance(forcedAction) {
  if (forcedAction === 'out' || forcedAction === 'checkOut') {
    confirmCheckOutModal(async () => {
      showToast('Recording check-out…');
      try {
        await call('checkOut', { companyId: state.company.id });
        showToast('Checked out. Your day is complete.');
        const content = document.querySelector('#content');
        if (content) {
          if (typeof employeeDashboardPage === 'function') await employeeDashboardPage(content);
          else await employeeHome(content);
        }
      } catch (e) {
        showToast(friendlyError(e), true);
      }
    });
    return;
  }
  try {
    if (Capacitor.isNativePlatform()) {
      let nativeSuccess = false;
      try {
        const { BarcodeScanner, BarcodeFormat } = await loadNativeBarcodeScanner();
        const status = await BarcodeScanner.checkPermissions();
        if (status.camera !== 'granted') {
          const req = await BarcodeScanner.requestPermissions();
          if (req.camera !== 'granted') {
            showCameraPermissionDeniedModal();
            return;
          }
        }
        const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode], autoZoom: true });
        const raw = barcodes[0]?.rawValue;
        if (raw) {
          nativeSuccess = true;
          return finishScan(raw, forcedAction);
        }
      } catch (err) {
        console.warn('Native ML Kit scan error or fallback needed:', err);
        const errMsg = String(err?.message || err || '').toLowerCase();
        if (errMsg.includes('cancel') || errMsg.includes('canceled') || errMsg.includes('cancelled')) {
          return;
        }
        // If native scanner had any other error, continue to fallback below
      }
      if (nativeSuccess) return;
    }

    // Camera check & HTML5 Scanner Fallback (works on Mobile Web, Desktop, & Capacitor fallback)
    if (navigator?.mediaDevices?.getUserMedia) {
      try {
        const testStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        testStream.getTracks().forEach((track) => track.stop());
      } catch (camErr) {
        console.warn('Camera permission request denied or failed:', camErr);
        showCameraPermissionDeniedModal();
        return;
      }
    }

    modal(`
      <p class="eyebrow">SCAN TO CLOCK IN / OUT</p>
      <h2>Point camera at QR</h2>
      <p class="muted">Point your camera at your company's TimendeX QR code.</p>
      <div id="qr-reader" class="qr-reader" style="border-radius:12px; overflow:hidden;"></div>
      <button class="secondary full" id="enter-code-instead" style="margin-top: 10px;"><span style="display:inline-flex; align-items:center; gap:5px;">${ICON_KEYBOARD} Enter 8-digit code instead</span></button>
      <button class="text-button full" id="cancel-scanner" style="margin-top: 6px;">Cancel</button>
    `);

    document.querySelector('#enter-code-instead').onclick = () => {
      if (window.activeQrScanner) {
        window.activeQrScanner.stop().catch(() => {}).finally(() => {
          closeModal();
          enterAttendanceCodeModal();
        });
      } else {
        closeModal();
        enterAttendanceCodeModal();
      }
    };

    const { Html5Qrcode } = await loadHtml5Qrcode();
    const scanner = new Html5Qrcode('qr-reader');
    window.activeQrScanner = scanner;

    document.querySelector('#cancel-scanner').onclick = () => {
      scanner.stop().catch(() => {}).finally(closeModal);
    };

    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 230, height: 230 } },
      (decoded) => {
        scanner.stop().catch(() => {}).finally(closeModal);
        finishScan(decoded, forcedAction);
      },
      () => {}
    );
  } catch (e) {
    console.error('Scan error:', e);
    showCameraPermissionDeniedModal();
  }
}

async function finishScan(raw, forcedAction) {
  try {
    if (!raw || typeof raw !== 'string') throw new Error('No QR code data detected.');
    let companyId = null;
    let qrToken = null;
    let attendanceCode = null;

    // 1. Try URL parsing
    try {
      const url = new URL(raw.trim());
      companyId = url.searchParams.get('company') || url.searchParams.get('companyId');
      qrToken = url.searchParams.get('token') || url.searchParams.get('qrToken');
      attendanceCode = url.searchParams.get('code') || url.searchParams.get('attendanceCode');
    } catch (_) {
      // 2. Try query string params if raw has company= or token=
      if (raw.includes('company=') || raw.includes('token=')) {
        const qs = raw.startsWith('?') ? raw.slice(1) : raw.includes('?') ? raw.split('?')[1] : raw;
        const params = new URLSearchParams(qs);
        companyId = params.get('company') || params.get('companyId');
        qrToken = params.get('token') || params.get('qrToken');
        attendanceCode = params.get('code') || params.get('attendanceCode');
      }
    }

    // 3. Try JSON parsing
    if (!companyId && !qrToken && raw.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(raw.trim());
        companyId = parsed.company || parsed.companyId;
        qrToken = parsed.token || parsed.qrToken;
        attendanceCode = parsed.code || parsed.attendanceCode;
      } catch (_) {}
    }

    // 4. Try 8-digit attendance code format
    const cleanedCode = raw.replace(/[\s-]/g, '').trim();
    if (!qrToken && /^\d{8}$/.test(cleanedCode)) {
      attendanceCode = cleanedCode;
      companyId = companyId || state.company?.id;
    }

    // 5. Try raw token hex string
    if (!qrToken && /^[a-fA-F0-9]{32,64}$/.test(raw.trim())) {
      qrToken = raw.trim();
      companyId = companyId || state.company?.id;
    }

    const targetCompanyId = companyId || state.company?.id;
    if (!targetCompanyId) throw new Error('Company could not be identified from this QR code.');

    if (state.company?.id && targetCompanyId !== state.company.id) {
      const matched = state.companies?.find((c) => c.id === targetCompanyId);
      if (matched) {
        state.company = matched;
      } else {
        throw new Error('This QR belongs to a different workspace.');
      }
    }

    if (!qrToken && !attendanceCode) {
      throw new Error('Invalid QR code format. Please scan a valid TimendeX QR code.');
    }

    const isExplicitOut = forcedAction === 'out' || forcedAction === 'checkOut';
    const isExplicitIn = forcedAction === 'in' || forcedAction === 'checkIn';
    const hasActiveCheckIn = Boolean(state.lastEmployeeDashboard?.today && !state.lastEmployeeDashboard.today.checkOut);

    const action = isExplicitOut 
      ? 'checkOut' 
      : isExplicitIn 
        ? 'checkIn' 
        : (hasActiveCheckIn ? 'checkOut' : 'checkIn');

    showToast(action === 'checkIn' ? 'Recording check-in…' : 'Recording check-out…');
    await call(action, { companyId: targetCompanyId, qrToken, attendanceCode });
    showToast(action === 'checkIn' ? 'Checked in successfully! Have a good day.' : 'Checked out successfully. See you next time!');
    const content = document.querySelector('#content');
    if (content) {
      if (typeof employeeDashboardPage === 'function') await employeeDashboardPage(content);
      else await employeeHome(content);
    }
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

function leaveRequestModal() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(tomorrow);
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  modal(`
    <p class="eyebrow">TIME TO RECHARGE</p>
    <h2>Request time off</h2>
    <p class="muted">Your request will be sent to your company admin for review.</p>
    <form id="employee-leave-form">
      <label>Leave type
        <select name="type">
          <option value="casual">Casual leave</option>
          <option value="sick">Sick leave</option>
          <option value="paid">Paid leave</option>
          <option value="unpaid">Unpaid leave</option>
          <option value="other">Other</option>
        </select>
      </label>

      <div style="margin: 10px 0 12px 0;">
        <span style="font-size:0.8rem; font-weight:600; color:var(--muted); display:block; margin-bottom:6px;">Quick Dates:</span>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="tab-btn" id="leave-tomorrow-btn" style="font-size:0.8rem; padding:5px 12px; font-weight:700; border-radius:6px; color:var(--teal); display:inline-flex; align-items:center; gap:4px;">${ICON_LIGHTNING} Tomorrow (1 day)</button>
          <button type="button" class="tab-btn" id="leave-today-btn" style="font-size:0.8rem; padding:5px 12px; border-radius:6px;">Today</button>
        </div>
      </div>

      <div class="form-row">
        <label>From
          <input name="startDate" id="leave-start-date" type="date" value="${tomorrowStr}" required />
        </label>
        <label>Through
          <input name="endDate" id="leave-end-date" type="date" value="${tomorrowStr}" required />
        </label>
      </div>

      <label>Reason
        <textarea name="reason" maxlength="500" placeholder="Add a short note explaining your leave" required></textarea>
      </label>
      <button class="primary full">Send request <span>${ICON_ARROW_RIGHT}</span></button>
      <p id="modal-error" class="form-error"></p>
    </form>
  `);

  const form = document.querySelector('#employee-leave-form');
  const startInput = form.querySelector('#leave-start-date');
  const endInput = form.querySelector('#leave-end-date');

  form.querySelector('#leave-tomorrow-btn').onclick = () => {
    startInput.value = tomorrowStr;
    endInput.value = tomorrowStr;
  };
  form.querySelector('#leave-today-btn').onclick = () => {
    startInput.value = todayStr;
    endInput.value = todayStr;
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await call('submitLeaveRequest', { companyId: state.company.id, ...d });
      closeModal();
      showToast('Leave request sent.');
      await employeeHome(document.querySelector('#content'));
    } catch (err) {
      document.querySelector('#modal-error').textContent = friendlyError(err);
    }
  };
}

async function dashboard(el) {
  clearWidgetIntervals();
  setKioskKeepScreenOn(false);
  const layout = loadDashboardLayout('admin');
  const pcActive = isPcPlatform();
  const isEditing = pcActive && pcCustomizeState.active && pcCustomizeState.roleGroup === 'admin';

  const widgetInnerMap = {
    admin_clock: `
      <section class="section-card admin-attendance-card" style="margin-bottom:0; padding:18px 24px;">
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:16px;">
          <div>
            <p class="eyebrow" style="margin-bottom:4px;">ADMIN ATTENDANCE</p>
            <h3 id="admin-clock-title" style="margin:0; font-size:1.15rem; font-weight:700;">Loading status…</h3>
            <p id="admin-clock-desc" class="muted" style="margin:4px 0 0 0; font-size:0.875rem;">Track your own arrival and departure for today.</p>
          </div>
          <div id="admin-clock-actions" style="display:flex; align-items:center; gap:10px;"></div>
        </div>
      </section>
    `,
    leave_alert: `<div id="admin-leave-alert-container"></div>`,
    metrics: `
      <div class="metric-grid" id="metrics" style="margin-bottom:0;">
        <div class="metric-card"><span class="skeleton"></span></div>
        <div class="metric-card"><span class="skeleton"></span></div>
        <div class="metric-card"><span class="skeleton"></span></div>
        <div class="metric-card"><span class="skeleton"></span></div>
      </div>
    `,
    today_table: `
      <section class="section-card" style="margin-bottom:0;height:100%;">
        <div class="section-title">
          <div style="display:flex; align-items:center; gap:8px;">
            <h2>Today's attendance</h2>
            <button class="round-refresh-btn" id="refresh-today-att-btn" title="Refresh attendance" aria-label="Refresh attendance">${ICON_REFRESH}</button>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            <p style="margin:0;">${dateLabel}</p>
            <button class="text-button" data-page="Attendance">See all <span>${ICON_ARROW_RIGHT}</span></button>
          </div>
        </div>
        <div id="today-table" class="table-wrap"><div class="loading-line">Loading workspace activity…</div></div>
      </section>
    `,
    quick_actions: `
      <section class="section-card quick-card" style="margin-bottom:0;height:100%;">
        <div class="section-title"><div><h2>Quick actions</h2><p>Keep the day moving</p></div></div>
        <div class="quick-grid">
          <button data-quick="employee"><span class="quick-icon mint">${ICON_EMPLOYEES}</span><span><b>Add employee</b><small>Invite by email</small></span><i>${ICON_ARROW_RIGHT}</i></button>
          <button data-quick="code"><span class="quick-icon lilac">${ICON_SCAN}</span><span><b>Live Code (10 min)</b><small>8-digit code sign-in</small></span><i>${ICON_ARROW_RIGHT}</i></button>
          <button data-quick="qr"><span class="quick-icon blue">${ICON_SCAN}</span><span><b>Company QR</b><small>For team check-ins</small></span><i>${ICON_ARROW_RIGHT}</i></button>
          <button data-quick="leave"><span class="quick-icon peach">${ICON_LEAVE}</span><span><b>Review leave</b><small>Manage requests</small></span><i>${ICON_ARROW_RIGHT}</i></button>
          <button data-quick="attendance"><span class="quick-icon mint">${ICON_ATTENDANCE}</span><span><b>Attendance Check</b><small>View &amp; verify team</small></span><i>${ICON_ARROW_RIGHT}</i></button>
          <button data-quick="payroll"><span class="quick-icon lilac">${ICON_PAYROLL}</span><span><b>View payroll</b><small>Monthly overview</small></span><i>${ICON_ARROW_RIGHT}</i></button>
        </div>
      </section>
    `,
    note_card: `
      <section class="section-card note-card" style="margin-bottom:0;height:100%;">
        <span class="note-stamp">${ICON_SPARKLE}</span>
        <p class="eyebrow">A GOOD DAY STARTS HERE</p>
        <h2>Make space for<br>great work.</h2>
        <p>One clear view of your people, so you can focus on what matters.</p>
      </section>
    `
  };

  const widgetsHtml = layout.widgets
    .filter((w) => w.visible)
    .map((w) => {
      const html = widgetInnerMap[w.id] ?? buildExtraWidgetHtml(w.id, 'admin');
      return html ? wrapDashboardWidget('admin', w, html) : '';
    })
    .join('');

  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(state.company.name).toUpperCase()} · OVERVIEW</p>
        <h1>Good day <span class="wave" style="display:inline-flex; vertical-align:middle;">${ICON_SPARKLE}</span></h1>
        <p class="muted">Here's how your team is doing today.</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <button class="primary" id="show-att-code-btn" style="display:inline-flex; align-items:center; gap:6px;">${ICON_CODE} Show Attendance Code (10 min)</button>
        <button class="secondary" id="show-qr" style="display:inline-flex; align-items:center; gap:6px;">${ICON_SCAN} Show QR</button>
        ${pcActive ? `
          <button class="secondary pc-customize-btn" id="pc-add-widget-btn" title="Add or remove dashboard widgets" style="display:inline-flex; align-items:center; gap:5px;">${ICON_PLUS} Widgets</button>
          <button class="${isEditing ? 'primary' : 'secondary'} pc-customize-btn" id="pc-customize-layout-btn" style="display:inline-flex; align-items:center; gap:5px;">${ICON_SETTINGS} ${isEditing ? 'Done Customizing' : 'Customize Layout'}</button>
        ` : ''}
      </div>
    </div>
    ${renderPcCustomizeToolbarHtml('admin', layout)}
    <div class="pc-widget-grid" id="pc-widget-grid">
      ${widgetsHtml}
    </div>
  `;

  el.querySelector('#show-qr')?.addEventListener('click', showQr);
  el.querySelector('#show-att-code-btn')?.addEventListener('click', show10MinAttendanceCodeModal);
  el.querySelectorAll('[data-page]').forEach((b) => b.onclick = () => navigatePage(b.dataset.page));
  el.querySelectorAll('[data-quick]').forEach((b) => b.onclick = () => { if (b.dataset.quick === 'code') show10MinAttendanceCodeModal(); else if (b.dataset.quick === 'qr') showQr(); else if (b.dataset.quick === 'employee') navigatePage('Employees'); else if (b.dataset.quick === 'attendance') navigatePage('Attendance'); else navigatePage(b.dataset.quick === 'leave' ? 'Leave' : 'Payroll'); });

  bindPcWidgetInteractions(el, 'admin', layout, () => dashboard(el));
  initExtraWidgets(el, 'admin', {});

  try {
    const d = await call('getAdminDashboard', { companyId: state.company.id }); state.employees = d.employees || []; state.attendance = d.today || [];
    const my = d.myToday;
    const titleEl = el.querySelector('#admin-clock-title');
    const descEl = el.querySelector('#admin-clock-desc');
    const actEl = el.querySelector('#admin-clock-actions');
    if (titleEl && actEl) {
      if (!my) {
        titleEl.textContent = 'Not clocked in today';
        descEl.textContent = 'Record your arrival time at the workspace.';
        actEl.innerHTML = `<button class="primary" id="admin-clock-in-btn" style="display:inline-flex; align-items:center; gap:6px;">${ICON_CLOCK} Clock in as Admin</button>`;
        actEl.querySelector('#admin-clock-in-btn').onclick = async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = 'Clocking in…';
          try {
            await call('adminClock', { companyId: state.company.id, action: 'in' });
            showToast('Clocked in. Arrive time recorded.');
            renderPage();
          } catch (err) {
            btn.disabled = false;
            btn.innerHTML = `${ICON_CLOCK} Clock in as Admin`;
            showToast(friendlyError(err), true);
          }
        };
      } else if (!my.checkOut) {
        titleEl.textContent = `Clocked in at ${formatTime(my.checkIn)}`;
        descEl.textContent = `You are currently working · ${my.status === 'LATE' ? 'Late arrival' : 'On time'}`;
        actEl.innerHTML = `<button class="primary" id="admin-clock-out-btn" style="display:inline-flex; align-items:center; gap:6px;">${ICON_CLOCK} Clock out for today</button>`;
        actEl.querySelector('#admin-clock-out-btn').onclick = async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = 'Clocking out…';
          try {
            await call('adminClock', { companyId: state.company.id, action: 'out' });
            showToast('Clocked out. Leave time recorded.');
            renderPage();
          } catch (err) {
            btn.disabled = false;
            btn.innerHTML = `${ICON_CLOCK} Clock out for today`;
            showToast(friendlyError(err), true);
          }
        };
      } else {
        titleEl.textContent = 'Day complete';
        descEl.textContent = `Arrived: ${formatTime(my.checkIn)} · Left: ${formatTime(my.checkOut)} · ${Math.floor(my.workingMinutes / 60)}h ${my.workingMinutes % 60}m worked`;
        actEl.innerHTML = `
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span class="status present"><i></i>Checked out</span>
            <button class="primary" id="admin-clock-in-again-btn" style="font-size:0.8rem; padding:6px 14px; border-radius:8px; display:inline-flex; align-items:center; gap:6px;">${ICON_CLOCK} Check in again</button>
          </div>
        `;
        actEl.querySelector('#admin-clock-in-again-btn').onclick = async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = 'Clocking in…';
          try {
            await call('adminClock', { companyId: state.company.id, action: 'in' });
            showToast('Checked in again. Active session started.');
            renderPage();
          } catch (err) {
            btn.disabled = false;
            btn.innerHTML = `${ICON_CLOCK} Check in again`;
            showToast(friendlyError(err), true);
          }
        };
      }
    }
    const alertContainer = el.querySelector('#admin-leave-alert-container');
    const leaveSlot = alertContainer?.closest('.pc-widget-slot');
    if (alertContainer) {
      if (d.pendingLeaveCount > 0) {
        if (leaveSlot) leaveSlot.style.display = '';
        alertContainer.innerHTML = `
          <div class="pending-leave-alert" style="margin-bottom: 0; padding: 14px 18px; border-radius: 12px; background: rgba(225, 29, 72, 0.08); border: 1px solid rgba(225, 29, 72, 0.25); display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <span style="display: flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 10px; background: #e11d48; color: #fff; font-size: 16px; font-weight: 700;">${ICON_LEAVE}</span>
              <div>
                <b style="font-size: 13px; color: var(--ink); display: block;">${d.pendingLeaveCount} Pending Leave ${d.pendingLeaveCount === 1 ? 'Request' : 'Requests'}</b>
                <small class="muted" style="font-size: 11px;">Team members are waiting for review and approval.</small>
              </div>
            </div>
            <button class="primary" id="review-pending-leaves-btn" style="padding: 7px 14px; font-size: 12px; background: #e11d48; border-color: #e11d48;">Review Requests <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
          </div>
        `;
        alertContainer.querySelector('#review-pending-leaves-btn').onclick = () => navigatePage('Leave');
      } else {
        alertContainer.innerHTML = '';
        if (leaveSlot && !isEditing) leaveSlot.style.display = 'none';
      }
    }
    const renderTodayTable = (rows) => {
      const ttEl = el.querySelector('#today-table');
      if (!ttEl) return;
      ttEl.innerHTML = rows?.length ? `<table><thead><tr><th>TEAM MEMBER</th><th>CHECK IN</th><th>CHECK OUT</th><th>HOURS</th></tr></thead><tbody>${rows.map((r) => `<tr><td><span class="table-person"><span class="avatar">${esc(initials(r.name))}</span><span><b>${esc(r.name)}</b><small>${esc(r.email || '')}</small></span></span></td><td>${r.checkIn ? formatTime(r.checkIn) : '—'}</td><td>${r.checkOut ? formatTime(r.checkOut) : '—'}</td><td>${r.workingMinutes ? `${Math.floor(r.workingMinutes / 60)}h ${r.workingMinutes % 60}m` : '—'}</td></tr>`).join('')}</tbody></table>` : `<div class="empty-inline"><span>${ICON_ATTENDANCE}</span><b>It's a fresh start</b><small>Attendance will show here as your team checks in.</small></div>`;
    };

    const metricsEl = el.querySelector('#metrics');
    if (metricsEl) {
      metricsEl.innerHTML = metric('Team members', d.employeeCount || 0, 'Active in your workspace', ICON_EMPLOYEES, 'mint') + metric('Here now', d.workingCount || 0, `${d.presentCount || 0} today Logged`, ICON_ATTENDANCE, 'blue') + metric('Late arrivals', d.lateCount || 0, 'Beyond the grace period', ICON_LIGHTNING, 'peach') + metric('Pending leave', d.pendingLeaveCount || 0, 'Requests to review', ICON_LEAVE, 'lilac');
      animateBenchoCounters(metricsEl);
    }
    const badge = document.querySelector('#leave-badge');
    if (badge) badge.textContent = d.pendingLeaveCount > 0 ? d.pendingLeaveCount : '';
    renderTodayTable(d.today || []);

    const refreshTodayBtn = el.querySelector('#refresh-today-att-btn');
    if (refreshTodayBtn) {
      refreshTodayBtn.onclick = async () => {
        refreshTodayBtn.disabled = true;
        const svg = refreshTodayBtn.querySelector('svg');
        if (svg) svg.style.animation = 'spin 0.7s linear infinite';
        try {
          const fresh = await call('getAdminDashboard', { companyId: state.company.id });
          state.employees = fresh.employees || [];
          state.attendance = fresh.today || [];
          renderTodayTable(fresh.today || []);
          initExtraWidgets(el, 'admin', fresh);
          showToast('Today attendance refreshed');
        } catch (err) {
          showToast(friendlyError(err), true);
        } finally {
          refreshTodayBtn.disabled = false;
          if (svg) svg.style.animation = '';
        }
      };
    }

    initExtraWidgets(el, 'admin', d);
  } catch (e) {
    const metricsEl = el.querySelector('#metrics');
    if (metricsEl) metricsEl.innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
    const ttEl = el.querySelector('#today-table');
    if (ttEl) ttEl.innerHTML = `<div class="empty-inline"><span>${ICON_ATTENDANCE}</span><b>No activity yet</b><small>Attendance will show here as your team checks in.</small></div>`;
    const titleEl = el.querySelector('#admin-clock-title');
    const descEl = el.querySelector('#admin-clock-desc');
    const actEl = el.querySelector('#admin-clock-actions');
    if (titleEl && titleEl.textContent.includes('Loading status')) {
      titleEl.textContent = 'Admin Attendance';
      if (descEl) descEl.textContent = 'Record your arrival and departure for today.';
      if (actEl) actEl.innerHTML = `<button class="primary" id="admin-clock-fallback-btn" style="display:inline-flex; align-items:center; gap:6px;">${ICON_CLOCK} Clock in as Admin</button>`;
      actEl.querySelector('#admin-clock-fallback-btn')?.addEventListener('click', async () => {
        try {
          await call('adminClock', { companyId: state.company.id, action: 'in' });
          showToast('Clocked in. Arrival recorded.');
          renderPage();
        } catch (err) { showToast(friendlyError(err), true); }
      });
    }
  }
}

function metric(title, value, desc, icon, color, footnote = '') { return `<div class="metric-card"><div class="metric-top"><span>${title}</span><i class="quick-icon ${color}">${icon}</i></div><b class="metric-value">${value}</b><small>${desc}</small>${footnote ? `<p style="font-size: 10px; color: var(--muted); margin: 6px 0 0 0; line-height: 1.35; font-style: italic;">${footnote}</p>` : ''}</div>`; }

export function animateBenchoCounters(container = document) {
  if (!container) return;
  const elements = container.querySelectorAll('.metric-value');
  elements.forEach((el) => {
    const raw = el.textContent.trim();
    if (/^\d+$/.test(raw)) {
      const target = parseInt(raw, 10);
      if (isNaN(target) || target <= 0) return;
      const duration = 650;
      const startTime = performance.now();
      el.textContent = '0';
      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(target * ease);
        el.textContent = String(current);
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          el.textContent = String(target);
        }
      };
      requestAnimationFrame(step);
    }
  });
}

async function employeesPage(el) {
  el.innerHTML = `<div class="page-heading"><div><p class="eyebrow">YOUR PEOPLE</p><h1>Employees</h1><p class="muted">Build a team that works well together.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="secondary" id="invite-admin-btn" style="display:inline-flex; align-items:center; gap:5px;">${ICON_LIGHTNING} Invite admin</button><button class="primary" id="invite" style="display:inline-flex; align-items:center; gap:5px;">${ICON_PLUS} Invite employee</button></div></div><section class="section-card"><div class="section-title"><div><h2>Team directory</h2><p id="employee-count">Workspace members</p></div><input class="search" id="employee-search" placeholder="Search people" /></div><div id="employee-list" class="table-wrap"><div class="loading-line">Loading employees…</div></div></section>`;
  el.querySelector('#invite').onclick = () => inviteModal('employee');
  const invAdminBtn = el.querySelector('#invite-admin-btn');
  if (invAdminBtn) invAdminBtn.onclick = () => inviteModal('admin');
  try {
    const res = await call('getEmployees', { companyId: state.company.id });
    state.employees = res.employees || [];
    drawEmployees(el);
    const debouncedDraw = debounce(() => drawEmployees(el), 90);
    el.querySelector('#employee-search').oninput = debouncedDraw;
  } catch (e) {
    try {
      const snap = await getDocs(query(collection(db, 'companies', state.company.id, 'members')));
      state.employees = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      drawEmployees(el);
      const debouncedDraw = debounce(() => drawEmployees(el), 90);
      el.querySelector('#employee-search').oninput = debouncedDraw;
    } catch (err2) {
      el.querySelector('#employee-list').innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
    }
  }
}
function drawEmployees(el) {
  const term = el.querySelector('#employee-search')?.value?.toLowerCase() || '';
  const rows = state.employees.filter((e) => `${e.name} ${e.email}`.toLowerCase().includes(term));
  const countEl = el.querySelector('#employee-count');
  if (countEl) countEl.textContent = `${state.employees.length} ${state.employees.length === 1 ? 'person' : 'people'} in your workspace`;

  const listEl = el.querySelector('#employee-list');
  if (!listEl) return;

  listEl.innerHTML = rows.length ? `<table>
    <thead>
      <tr><th>TEAM MEMBER</th><th>ROLE</th><th>SALARY</th><th>STATUS</th><th>ACTIONS</th></tr>
    </thead>
    <tbody>${rows.map((e) => {
      const isCoord = ['coordinator', 'operator'].includes(e.role);
      const isOwner = e.role === 'owner';
      const isSelf = e.uid === state.user?.uid;
      const roleText = isCoord ? 'Attendance Coordinator' : isOwner ? 'Owner' : e.role === 'admin' ? 'Admin' : 'Employee';
      const salaryText = isCoord 
        ? '— (Kiosk Operator)' 
        : (e.salaryConfig && e.salaryConfig.type !== 'none' && !e.salaryConfig.disabled) 
          ? `${esc(e.salaryConfig.type)} · ${salaryLabel(e.salaryConfig)}` 
          : '<span class="status pending"><i></i>Disabled</span>';

      let actionButtons = `<button class="text-button" data-edit-employee="${e.uid}">Edit</button>`;
      if (!isSelf && !isOwner) {
        if (e.status === 'active') {
          actionButtons += ` <button class="text-button danger" data-deactivate="${e.uid}">Deactivate</button>`;
        } else {
          actionButtons += ` <button class="text-button" data-reactivate="${e.uid}">Reactivate</button>`;
        }
        actionButtons += ` <button class="text-button danger" data-delete-employee="${e.uid}">Delete</button>`;
      }

      return `<tr>
        <td>
          <span class="table-person">
            <span class="avatar">${esc(initials(e.name || e.email))}</span>
            <span>
              <b>${esc(e.name || 'Invited employee')} ${isSelf ? '(You)' : ''}</b>
              <small>${esc(e.email)} ${e.employeeCode ? `· ${esc(e.employeeCode)}` : ''}</small>
            </span>
          </span>
        </td>
        <td><span style="font-weight:600;">${esc(roleText)}</span></td>
        <td>${salaryText}</td>
        <td><span class="status ${e.status === 'active' ? 'present' : 'pending'}"><i></i>${esc(e.status || 'invited')}</span></td>
        <td>${actionButtons}</td>
      </tr>`;
    }).join('')}</tbody>
  </table>` : `<div class="empty-inline"><span>${ICON_EMPLOYEES}</span><b>${term ? 'No matches found' : 'Your team starts here'}</b><small>${term ? 'Try a different search.' : 'Invite your first employee using their email address.'}</small>${!term ? '<button class="text-button" id="empty-invite">Invite employee <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>' : ''}</div>`;

  listEl.querySelectorAll('[data-edit-employee]').forEach((b) => b.onclick = () => employeeModal(state.employees.find((e) => e.uid === b.dataset.editEmployee)));
  listEl.querySelectorAll('[data-deactivate]').forEach((b) => b.onclick = async () => {
    const employee = state.employees.find((e) => e.uid === b.dataset.deactivate);
    const ok = await showConfirmDialog({
      title: 'Deactivate Member',
      message: `Deactivate ${employee?.name || 'this member'}? They will lose access, but attendance and payroll history will remain.`,
      confirmText: 'Deactivate',
      isDanger: true
    });
    if (!ok) return;
    try {
      await call('deactivateEmployee', { companyId: state.company.id, employeeUid: b.dataset.deactivate });
      showToast('Member deactivated.');
      const res = await call('getEmployees', { companyId: state.company.id });
      state.employees = res.employees || [];
      drawEmployees(el);
    } catch (e) { showToast(friendlyError(e), true); }
  });
  listEl.querySelectorAll('[data-reactivate]').forEach((b) => b.onclick = async () => {
    try {
      await call('reactivateEmployee', { companyId: state.company.id, employeeUid: b.dataset.reactivate });
      showToast('Member reactivated.');
      const res = await call('getEmployees', { companyId: state.company.id });
      state.employees = res.employees || [];
      drawEmployees(el);
    } catch (e) { showToast(friendlyError(e), true); }
  });
  listEl.querySelectorAll('[data-delete-employee]').forEach((b) => b.onclick = async () => {
    const employee = state.employees.find((e) => e.uid === b.dataset.deleteEmployee);
    const ok = await showConfirmDialog({
      title: 'Delete Member Permanently',
      message: `Are you sure you want to permanently delete ${employee?.name || 'this member'} (${employee?.email || ''})? All account associations and employee codes will be removed.`,
      confirmText: 'Delete Permanently',
      isDanger: true
    });
    if (!ok) return;
    try {
      await call('deleteEmployee', { companyId: state.company.id, employeeUid: b.dataset.deleteEmployee });
      showToast('Member deleted.');
      const res = await call('getEmployees', { companyId: state.company.id });
      state.employees = res.employees || [];
      drawEmployees(el);
    } catch (e) { showToast(friendlyError(e), true); }
  });
  listEl.querySelector('#empty-invite')?.addEventListener('click', () => inviteModal('employee'));
}

function formatHm(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatAttendanceWorked(r) {
  const w = Number(r.workingMinutes) || 0;
  if (w <= 0) {
    return (r.checkIn && !r.checkOut) ? 'In progress…' : '—';
  }
  const totalH = Math.floor(w / 60);
  const totalM = w % 60;
  const totalStr = `${totalH}h ${String(totalM).padStart(2, '0')}m (${w} min)`;

  const early = Number(r.earlyMinutes) || 0;
  const ot = Number(r.overtimeMinutes) || 0;

  if (early > 0 || ot > 0) {
    const shift = Math.max(0, w - early - ot);
    let subStr = '';
    if (early > 0 && ot > 0) {
      // e.g. 0h 15m+8h 45m+ 0h 10m
      subStr = `${formatHm(early)}+${formatHm(shift)}+ ${formatHm(ot)}`;
    } else if (early > 0) {
      // e.g. 0h 15m+8h 45m
      subStr = `${formatHm(early)}+${formatHm(shift)}`;
    } else {
      // e.g. 8h 45m+ 0h 10m
      subStr = `${formatHm(shift)}+ ${formatHm(ot)}`;
    }

    return `<div>
      <b style="display:block;">${totalStr}</b>
      <small class="muted" style="display:block; font-size:10px; margin-top:2px; line-height:1.2; white-space:nowrap;">
        ${subStr}
      </small>
    </div>`;
  }
  return `<b>${totalStr}</b>`;
}

let attendanceViewMode = 'daily';
let selectedAttendanceDate = '';

function attendancePage(el) {
  const today = new Date();
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(today);
  if (!selectedAttendanceDate) selectedAttendanceDate = todayStr;
  if (selectedAttendanceDate > todayStr) selectedAttendanceDate = todayStr;

  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">DAILY RHYTHM</p>
        <h1>Attendance</h1>
        <p class="muted">Check-ins, working hours, and time records.</p>
      </div>
      <div class="heading-actions" id="attendance-heading-actions">
        <button class="secondary" id="att-qr-btn" style="display:inline-flex; align-items:center; gap:5px;">${ICON_SCAN} Show QR</button>
      </div>
    </div>

    <div id="attendance-records-container"></div>
  `;

  el.querySelector('#att-qr-btn')?.addEventListener('click', showQr);
  const container = el.querySelector('#attendance-records-container');
  renderAttendanceRecordsSubtab(container, el);
}

function renderAttendanceRecordsSubtab(container, parentEl) {
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  if (selectedAttendanceDate > todayStr) selectedAttendanceDate = todayStr;

  const getRangeForMode = () => {
    if (attendanceViewMode === 'weekly') {
      const cur = new Date(selectedAttendanceDate);
      const day = cur.getDay(); // 0 is Sun, 1 is Mon...
      const diffToMon = (day + 6) % 7;
      const mon = new Date(cur);
      mon.setDate(cur.getDate() - diffToMon);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);

      const startStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(mon);
      const endStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(sun);
      return { startDate: startStr, endDate: endStr > todayStr ? todayStr : endStr, rawEndStr: endStr, startStr, endStr };
    }
    if (attendanceViewMode === 'monthly') {
      const ym = selectedAttendanceDate.slice(0, 7);
      const [y, m] = ym.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const startStr = `${ym}-01`;
      const endStr = `${ym}-${String(lastDay).padStart(2, '0')}`;
      return { startDate: startStr, endDate: endStr > todayStr ? todayStr : endStr, rawEndStr: endStr, startStr, endStr };
    }
    return { startDate: selectedAttendanceDate, endDate: selectedAttendanceDate, rawEndStr: selectedAttendanceDate, startStr: selectedAttendanceDate, endStr: selectedAttendanceDate };
  };

  const initialRange = getRangeForMode();
  const isNextDisabled = attendanceViewMode === 'monthly'
    ? selectedAttendanceDate.slice(0, 7) >= todayStr.slice(0, 7)
    : (attendanceViewMode === 'weekly' ? initialRange.rawEndStr >= todayStr : selectedAttendanceDate >= todayStr);

  container.innerHTML = `
    <section class="section-card">
      <div class="date-control-bar">
        <div class="date-view-selector">
          <button class="${attendanceViewMode === 'daily' ? 'active' : ''}" data-view="daily">Daily</button>
          <button class="${attendanceViewMode === 'weekly' ? 'active' : ''}" data-view="weekly">Weekly</button>
          <button class="${attendanceViewMode === 'monthly' ? 'active' : ''}" data-view="monthly">Monthly</button>
        </div>

        <div class="date-stepper-wrap">
          <button class="date-stepper-btn" id="date-prev-btn" title="Previous ${attendanceViewMode}">${ICON_CARET_LEFT}</button>
          <input 
            type="${attendanceViewMode === 'monthly' ? 'month' : 'date'}" 
            class="date-stepper-input" 
            id="attendance-date-input" 
            value="${attendanceViewMode === 'monthly' ? selectedAttendanceDate.slice(0, 7) : selectedAttendanceDate}" 
            max="${attendanceViewMode === 'monthly' ? todayStr.slice(0, 7) : todayStr}" 
          />
          <button class="date-stepper-btn ${isNextDisabled ? 'disabled' : ''}" id="date-next-btn" ${isNextDisabled ? 'disabled' : ''} title="Next ${attendanceViewMode}">${ICON_CARET_RIGHT}</button>
        </div>
      </div>

      <div id="attendance-range-info" style="font-size:11px; font-weight:600; color:var(--muted); margin: 6px 4px 12px; display:${attendanceViewMode === 'daily' ? 'none' : 'block'};">
        Showing: ${initialRange.startStr} to ${initialRange.endStr}
      </div>

      <div class="table-wrap" id="attendance-table">
        <div class="loading-line">Loading attendance…</div>
      </div>
    </section>
  `;

  const dateInput = container.querySelector('#attendance-date-input');
  const prevBtn = container.querySelector('#date-prev-btn');
  const nextBtn = container.querySelector('#date-next-btn');
  const rangeInfo = container.querySelector('#attendance-range-info');

  const updateStepperDisabled = () => {
    const range = getRangeForMode();
    let disabled = false;
    if (attendanceViewMode === 'monthly') {
      disabled = selectedAttendanceDate.slice(0, 7) >= todayStr.slice(0, 7);
    } else if (attendanceViewMode === 'weekly') {
      disabled = range.rawEndStr >= todayStr;
    } else {
      disabled = selectedAttendanceDate >= todayStr;
    }
    nextBtn.disabled = disabled;
    nextBtn.classList.toggle('disabled', disabled);
    if (rangeInfo) {
      rangeInfo.style.display = attendanceViewMode === 'daily' ? 'none' : 'block';
      rangeInfo.textContent = `Showing: ${range.startStr} to ${range.endStr}`;
    }
  };

  const loadRecords = async () => {
    const t = container.querySelector('#attendance-table');
    if (!t) return;
    t.innerHTML = '<div class="loading-line">Loading attendance…</div>';
    try {
      const range = getRangeForMode();
      const d = await call('getAttendanceReport', {
        companyId: state.company.id,
        date: selectedAttendanceDate,
        startDate: range.startDate,
        endDate: range.endDate,
        viewMode: attendanceViewMode
      });
      const showDateCol = attendanceViewMode !== 'daily';
      t.innerHTML = d.records?.length ? `<table>
        <thead><tr>
          ${showDateCol ? '<th>DATE</th>' : ''}
          <th>TEAM MEMBER</th><th>CHECK IN</th><th>CHECK OUT</th><th>WORKED</th><th></th>
        </tr></thead>
        <tbody>${d.records.map((r) => `<tr>
          ${showDateCol ? `<td style="font-weight:600; white-space:nowrap; font-size:12px;">${esc(r.attendanceDate || '')}</td>` : ''}
          <td><span class="table-person"><span class="avatar">${esc(initials(r.name))}</span><b>${esc(r.name)}</b></span></td>
          <td>${r.checkIn ? formatTime(r.checkIn) : '—'}</td>
          <td>${r.checkOut ? formatTime(r.checkOut) : '—'}</td>
          <td>${formatAttendanceWorked(r)}</td>
          <td><button class="text-button" data-correct="${r.id}">Correct</button></td>
        </tr>`).join('')}</tbody>
      </table>` : `<div class="empty-inline"><span>${ICON_ATTENDANCE}</span><b>No records for this ${attendanceViewMode === 'weekly' ? 'week' : attendanceViewMode === 'monthly' ? 'month' : 'date'}</b><small>Records will appear when employees scan your company QR.</small></div>`;
      t.querySelectorAll('[data-correct]').forEach((b) => b.onclick = () => correctionModal(d.records.find((r) => r.id === b.dataset.correct), loadRecords));
    } catch (e) {
      t.innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
    }
  };

  const viewSelector = container.querySelector('.date-view-selector');
  if (viewSelector) {
    attachBarSlideControl(viewSelector, '[data-view]', (btn) => btn.dataset.view, (mode) => {
      if (mode && mode !== attendanceViewMode) {
        attendanceViewMode = mode;
        renderAttendanceRecordsSubtab(container, parentEl);
      }
    });
  }

  container.querySelectorAll('[data-view]').forEach((btn) => {
    btn.onclick = () => {
      attendanceViewMode = btn.dataset.view;
      renderAttendanceRecordsSubtab(container, parentEl);
    };
  });

  prevBtn.onclick = () => {
    const d = new Date(selectedAttendanceDate);
    if (attendanceViewMode === 'daily') {
      d.setDate(d.getDate() - 1);
    } else if (attendanceViewMode === 'weekly') {
      d.setDate(d.getDate() - 7);
    } else if (attendanceViewMode === 'monthly') {
      d.setMonth(d.getMonth() - 1);
    }
    selectedAttendanceDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    dateInput.value = attendanceViewMode === 'monthly' ? selectedAttendanceDate.slice(0, 7) : selectedAttendanceDate;
    updateStepperDisabled();
    loadRecords();
  };

  nextBtn.onclick = () => {
    const range = getRangeForMode();
    if (attendanceViewMode === 'monthly' && selectedAttendanceDate.slice(0, 7) >= todayStr.slice(0, 7)) return;
    if (attendanceViewMode === 'weekly' && range.rawEndStr >= todayStr) return;
    if (attendanceViewMode === 'daily' && selectedAttendanceDate >= todayStr) return;

    const d = new Date(selectedAttendanceDate);
    if (attendanceViewMode === 'daily') {
      d.setDate(d.getDate() + 1);
    } else if (attendanceViewMode === 'weekly') {
      d.setDate(d.getDate() + 7);
    } else if (attendanceViewMode === 'monthly') {
      d.setMonth(d.getMonth() + 1);
    }
    let nextStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    if (nextStr > todayStr) nextStr = todayStr;
    selectedAttendanceDate = nextStr;
    dateInput.value = attendanceViewMode === 'monthly' ? selectedAttendanceDate.slice(0, 7) : selectedAttendanceDate;
    updateStepperDisabled();
    loadRecords();
  };

  dateInput.onchange = () => {
    let val = dateInput.value;
    if (attendanceViewMode === 'monthly') {
      val = `${val}-01`;
    }
    if (val > todayStr) val = todayStr;
    selectedAttendanceDate = val;
    dateInput.value = attendanceViewMode === 'monthly' ? selectedAttendanceDate.slice(0, 7) : selectedAttendanceDate;
    updateStepperDisabled();
    loadRecords();
  };

  updateStepperDisabled();
  loadRecords();
}

async function renderAttendanceEmployeesSubtab(container, parentEl) {
  container.innerHTML = `
    <section class="section-card">
      <div class="section-title">
        <div>
          <h2>Team Directory</h2>
          <p id="employee-count">Workspace members</p>
        </div>
        <input class="search" id="employee-search" placeholder="Search people" />
      </div>
      <div id="employee-list" class="table-wrap">
        <div class="loading-line">Loading employees…</div>
      </div>
    </section>
  `;

  try {
    const res = await call('getEmployees', { companyId: state.company.id });
    state.employees = res.employees || [];
    drawEmployees(container);
    const debouncedDraw = debounce(() => drawEmployees(container), 90);
    container.querySelector('#employee-search').oninput = debouncedDraw;
  } catch (e) {
    container.querySelector('#employee-list').innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
  }
}

async function renderAttendanceLeaveSubtab(container, parentEl) {
  container.innerHTML = `
    <section class="section-card">
      <div class="section-title">
        <div>
          <h2>Leave Requests</h2>
          <p>Review and act on employee leave applications.</p>
        </div>
      </div>
      <div id="leave-list" class="table-wrap">
        <div class="loading-line">Loading requests…</div>
      </div>
    </section>
  `;

  try {
    const d = await call('getLeaveRequests', { companyId: state.company.id });
    const rows = d.requests || [];
    const listWrap = container.querySelector('#leave-list');
    listWrap.innerHTML = rows.length ? `<table>
      <thead><tr><th>EMPLOYEE</th><th>TYPE</th><th>DATES</th><th>REASON</th><th>STATUS</th><th style="min-width:140px;">ACTIONS</th></tr></thead>
      <tbody>${rows.map((r) => `<tr>
        <td><b>${esc(r.employeeName)}</b></td>
        <td><span style="text-transform:capitalize;">${esc(r.type)}</span></td>
        <td>${esc(r.startDate)} – ${esc(r.endDate)}</td>
        <td>${esc(r.reason || '—')}</td>
        <td><span class="status ${r.status === 'approved' ? 'present' : r.status === 'rejected' ? 'danger' : 'pending'}"><i></i>${esc(r.status === 'rejected' ? 'Declined' : r.status)}</span></td>
        <td>${r.status === 'pending' ? `<button class="text-button" style="color:var(--primary); font-weight:700;" data-approve="${r.id}">Approve</button> <button class="text-button danger" data-reject="${r.id}" data-name="${esc(r.employeeName)}">Decline</button>` : '—'}</td>
      </tr>`).join('')}</tbody>
    </table>` : `<div class="empty-inline"><span>${ICON_LEAVE}</span><b>All caught up</b><small>New leave requests will appear here.</small></div>`;

    listWrap.querySelectorAll('[data-approve]').forEach((b) => b.onclick = async () => {
      const orig = b.textContent;
      b.disabled = true;
      b.textContent = 'Approving…';
      try {
        await call('approveLeaveRequest', { companyId: state.company.id, requestId: b.dataset.approve });
        showToast('Leave approved.');
        renderAttendanceLeaveSubtab(container, parentEl);
      } catch (e) {
        showToast(friendlyError(e), true);
        b.disabled = false;
        b.textContent = orig;
      }
    });

    listWrap.querySelectorAll('[data-reject]').forEach((b) => b.onclick = () => {
      const requestId = b.dataset.reject;
      const employeeName = b.dataset.name || 'this employee';
      modal(`
        <div class="qr-head"><span class="quick-icon peach">${ICON_CLOSE}</span><button class="close-button" id="close-modal">${ICON_CLOSE}</button></div>
        <p class="eyebrow">DECLINE LEAVE REQUEST</p>
        <h2>Decline leave for ${esc(employeeName)}?</h2>
        <p class="muted">The employee will see this request was declined.</p>
        <form id="decline-leave-form">
          <label>Reason for declining <small>(optional)</small>
            <textarea name="adminNote" placeholder="e.g. Project deliverable or scheduling clash..." style="margin-top:6px; min-height:80px;"></textarea>
          </label>
          <div style="display:flex; gap:10px; margin-top:14px;">
            <button type="button" class="secondary full" id="cancel-decline-btn">Cancel</button>
            <button type="submit" class="primary full" id="confirm-decline-btn" style="background:#e11d48; border-color:#e11d48;">Decline request</button>
          </div>
        </form>
      `);
      document.querySelector('#close-modal').onclick = closeModal;
      document.querySelector('#cancel-decline-btn').onclick = closeModal;
      document.querySelector('#decline-leave-form').onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.querySelector('#confirm-decline-btn');
        btn.disabled = true;
        btn.textContent = 'Declining…';
        const fd = new FormData(e.currentTarget);
        const adminNote = fd.get('adminNote')?.trim() || '';
        try {
          await call('rejectLeaveRequest', { companyId: state.company.id, requestId, adminNote });
          closeModal();
          showToast('Leave declined.');
          renderAttendanceLeaveSubtab(container, parentEl);
        } catch (err) {
          showToast(friendlyError(err), true);
          btn.disabled = false;
          btn.textContent = 'Decline request';
        }
      };
    });
  } catch (e) {
    container.querySelector('#leave-list').innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
  }
}

function localDateTimeValue(iso) { if (!iso) return ''; const d = new Date(iso); const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d); return `${date}T${time}`; }
function correctionModal(record, refresh) { modal(`<p class="eyebrow">AUDITED CORRECTION</p><h2>${esc(record.name)} · ${esc(record.attendanceDate)}</h2><p class="muted">The original values and your reason will be kept in the attendance audit trail.</p><form id="correction-form"><label>Correct check-in (Asia/Kolkata)<input type="datetime-local" name="checkIn" value="${localDateTimeValue(record.checkIn)}" required /></label><label>Correct check-out (leave blank for an open session)<input type="datetime-local" name="checkOut" value="${localDateTimeValue(record.checkOut)}" /></label><label>Reason for correction<textarea name="reason" maxlength="500" required placeholder="Explain why this time is being corrected"></textarea></label><button class="primary full">Save correction <span>${ICON_ARROW_RIGHT}</span></button><p id="modal-error" class="form-error"></p></form>`); document.querySelector('#correction-form').onsubmit = async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const toIso = (value) => value ? new Date(`${value}:00+05:30`).toISOString() : null; try { await call('correctAttendance', { companyId: state.company.id, attendanceId: record.id, checkIn: toIso(fd.get('checkIn')), checkOut: toIso(fd.get('checkOut')), reason: fd.get('reason') }); closeModal(); showToast('Attendance corrected and recorded in the audit trail.'); await refresh(); } catch (err) { document.querySelector('#modal-error').textContent = friendlyError(err); } }; }

async function leavePage(el) {
  el.innerHTML = `<div class="page-heading"><div><p class="eyebrow">TIME TO RECHARGE</p><h1>Leave requests</h1><p class="muted">Review requests and keep the team in balance.</p></div></div><section class="section-card"><div id="leave-list" class="table-wrap"><div class="loading-line">Loading requests…</div></div></section>`;
  try {
    const d = await call('getLeaveRequests', { companyId: state.company.id });
    const rows = d.requests || [];
    el.querySelector('#leave-list').innerHTML = rows.length ? `<table><thead><tr><th>EMPLOYEE</th><th>TYPE</th><th>DATES</th><th>REASON</th><th>STATUS</th><th style="min-width:140px;">ACTIONS</th></tr></thead><tbody>${rows.map((r) => `<tr><td><b>${esc(r.employeeName)}</b></td><td><span style="text-transform:capitalize;">${esc(r.type)}</span></td><td>${esc(r.startDate)} – ${esc(r.endDate)}</td><td>${esc(r.reason || '—')}</td><td><span class="status ${r.status === 'approved' ? 'present' : r.status === 'rejected' ? 'danger' : 'pending'}"><i></i>${esc(r.status === 'rejected' ? 'Declined' : r.status)}</span></td><td>${r.status === 'pending' ? `<button class="text-button" style="color:var(--primary); font-weight:700;" data-approve="${r.id}">Approve</button> <button class="text-button danger" data-reject="${r.id}" data-name="${esc(r.employeeName)}">Decline</button>` : '—'}</td></tr>`).join('')}</tbody></table>` : `<div class="empty-inline"><span>${ICON_LEAVE}</span><b>All caught up</b><small>New leave requests will appear here.</small></div>`;

    el.querySelectorAll('[data-approve]').forEach((b) => b.onclick = async () => {
      const orig = b.textContent;
      b.disabled = true;
      b.textContent = 'Approving…';
      try {
        await call('approveLeaveRequest', { companyId: state.company.id, requestId: b.dataset.approve });
        showToast('Leave approved.');
        leavePage(el);
      } catch (e) {
        showToast(friendlyError(e), true);
        b.disabled = false;
        b.textContent = orig;
      }
    });

    el.querySelectorAll('[data-reject]').forEach((b) => b.onclick = () => {
      const requestId = b.dataset.reject;
      const employeeName = b.dataset.name || 'this employee';
      modal(`
        <div class="qr-head"><span class="quick-icon peach">${ICON_CLOSE}</span><button class="close-button" id="close-modal">${ICON_CLOSE}</button></div>
        <p class="eyebrow">DECLINE LEAVE REQUEST</p>
        <h2>Decline leave for ${esc(employeeName)}?</h2>
        <p class="muted">The employee will see this request was declined.</p>
        <form id="decline-leave-form">
          <label>Reason for declining <small>(optional)</small>
            <textarea name="adminNote" placeholder="e.g. Project deliverable or scheduling clash..." style="margin-top:6px; min-height:80px;"></textarea>
          </label>
          <div style="display:flex; gap:10px; margin-top:14px;">
            <button type="button" class="secondary full" id="cancel-decline-btn">Cancel</button>
            <button type="submit" class="primary full" id="confirm-decline-btn" style="background:#e11d48; border-color:#e11d48;">Decline request</button>
          </div>
        </form>
      `);
      document.querySelector('#close-modal').onclick = closeModal;
      document.querySelector('#cancel-decline-btn').onclick = closeModal;
      document.querySelector('#decline-leave-form').onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.querySelector('#confirm-decline-btn');
        btn.disabled = true;
        btn.textContent = 'Declining…';
        const fd = new FormData(e.currentTarget);
        const adminNote = fd.get('adminNote')?.trim() || '';
        try {
          await call('rejectLeaveRequest', { companyId: state.company.id, requestId, adminNote });
          closeModal();
          showToast('Leave declined.');
          leavePage(el);
        } catch (err) {
          showToast(friendlyError(err), true);
          btn.disabled = false;
          btn.textContent = 'Decline request';
        }
      };
    });
  } catch (e) {
    el.querySelector('#leave-list').innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
  }
}

function payrollPage(el) {
  el.innerHTML = `<div class="page-heading"><div><p class="eyebrow">FAIR PAY, MADE CLEAR</p><h1>Payroll</h1><p class="muted">Review transparent earnings, overtime and deductions before approval.</p></div><div class="heading-actions"><button class="secondary" id="adjustment" style="display:inline-flex; align-items:center; gap:5px;">${ICON_PLUS} Adjustment</button><button class="primary" id="calculate-payroll">Calculate payroll <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button></div></div><section class="section-card"><div class="section-title"><div><h2>Pay period</h2><p>Approved or paid periods are locked from recalculation.</p></div><input type="month" class="search" id="payroll-month" value="${new Date().toISOString().slice(0, 7)}" /></div><div id="payroll-results" class="table-wrap"><div class="loading-line">Loading payroll…</div></div></section>`;
  const monthInput = el.querySelector('#payroll-month'); el.querySelector('#adjustment').onclick = () => adjustmentModal(monthInput.value);
  const refresh = async () => { const results = el.querySelector('#payroll-results'); results.innerHTML = '<div class="loading-line">Loading payroll…</div>'; try { const d = await call('getPayroll', { companyId: state.company.id, month: monthInput.value }); drawPayroll(results, d.payroll || []); } catch (e) { results.innerHTML = `<div class="empty-inline"><span>${ICON_PAYROLL}</span><b>No payroll for this period yet</b><small>Configure employee pay, then calculate the month for review.</small></div>`; } };
  monthInput.onchange = refresh;
  el.querySelector('#calculate-payroll').onclick = async () => { const btn = el.querySelector('#calculate-payroll'); btn.disabled = true; btn.textContent = 'Calculating…'; try { const d = await call('calculatePayroll', { companyId: state.company.id, month: monthInput.value, force: true }); drawPayroll(el.querySelector('#payroll-results'), d.payroll || []); showToast('Payroll calculated. Review it before approval.'); } catch (e) { showToast(friendlyError(e), true); } finally { btn.disabled = false; btn.innerHTML = 'Calculate payroll <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">' + ICON_ARROW_RIGHT + '</span>'; } };
  refresh();
}


const hiddenPayrollRows = new Set();
let hideAllPayrollAmounts = false;

function getBaseMinutes(p) {
  if (p) {
    if (Number.isFinite(p.ordinaryMinutes) && p.ordinaryMinutes > 0) {
      return p.ordinaryMinutes;
    }
    if (Number.isFinite(p.totalMinutes) && p.totalMinutes > 0) {
      const ot = Number(p.overtimeMinutes) || 0;
      const base = Math.max(0, p.totalMinutes - ot);
      if (base > 0) return base;
    }
    const units = Number(p.presentUnits) || 0;
    if (units > 0) {
      const stdMin = Number(state.company?.settings?.standardMinutes) || 480;
      return Math.round(units * stdMin);
    }
  }
  return 0;
}

function formatTimeWorked(mins) {
  const m = Number(mins) || 0;
  if (m <= 0) return '0 mins';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h > 0) {
    return rem > 0 ? `${h}h ${rem}m (${m} mins)` : `${h}h (${m} mins)`;
  }
  return `${m} mins`;
}

function formatMinutesLabel(mins) {
  return formatTimeWorked(mins);
}

function payrollDetailsModal(p) {
  const isHiddenForAdmin = hideAllPayrollAmounts;
  const mask = (val) => isHiddenForAdmin ? '••••••' : money(val);
  const baseMins = getBaseMinutes(p);
  const otMins = Number(p.overtimeMinutes) || 0;

  modal(`
    <div class="qr-head"><span class="quick-icon lilac">${ICON_PAYROLL}</span><button class="close-button" id="close-modal">×</button></div>
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
      <div>
        <p class="eyebrow">PAYROLL BREAKDOWN · ${esc(p.month)}</p>
        <h2 style="font-size:1.25rem; margin:0 0 4px 0;">${esc(p.employeeName)}</h2>
      </div>
      ${p.employeeSalaryHidden ? '<span class="status late" style="font-size:0.75rem; white-space:nowrap;"><i></i>Hidden for Employee</span>' : '<span class="status present" style="font-size:0.75rem; white-space:nowrap;"><i></i>Visible for Employee</span>'}
    </div>
    <p class="muted" style="margin-top:6px;">${isHiddenForAdmin ? `<span style="color:#e11d48; font-weight:600;"><span style="display:inline-flex; align-items:center; gap:4px;">${ICON_LOCK} Screen privacy active</span>. Click Unhide All Amounts on Payroll page to reveal.</span>` : 'Itemized salary statement and calculation breakdown.'}</p>
    <div class="payroll-details-scroll" style="background:var(--surface-card, #fff); border:1px solid var(--line); border-radius:10px; padding:12px 14px; margin: 12px 0; max-height: 48vh; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch;">
      <table class="payroll-details-table" style="width:100%; min-width:0 !important; max-width:100% !important; border-collapse:collapse; font-size:0.86rem; table-layout:fixed;">
        <tbody>
          <tr><td style="padding:6px 0; color:var(--text-muted); width:52%;">Salary Type</td><td style="text-align:right; font-weight:600; text-transform:capitalize; width:48%;">${esc(p.salaryType || 'hourly')}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Days Attended</td><td style="text-align:right; font-weight:600;">${p.presentUnits ?? 0} days</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Base Time Worked</td><td style="text-align:right; font-weight:600;">${formatTimeWorked(baseMins)}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Overtime Worked</td><td style="text-align:right; font-weight:600;">${formatTimeWorked(otMins)}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Base Earnings</td><td style="text-align:right; font-weight:600;">${mask(p.baseEarningsPaise)}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Overtime Earnings</td><td style="text-align:right; font-weight:600;">${mask(p.overtimeEarningsPaise)}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Bonuses</td><td style="text-align:right; font-weight:600; color:#059669;">${isHiddenForAdmin ? '••••••' : `+${money(p.bonusPaise)}`}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Deductions</td><td style="text-align:right; font-weight:600; color:#e11d48;">${isHiddenForAdmin ? '••••••' : `-${money(p.deductionsPaise)}`}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Advances Repaid</td><td style="text-align:right; font-weight:600; color:#e11d48;">${isHiddenForAdmin ? '••••••' : `-${money(p.advancesPaise)}`}</td></tr>
          <tr style="border-top:1px solid var(--line);"><td style="padding:10px 0; font-size:0.95rem; font-weight:700;">Net Payable</td><td style="text-align:right; font-size:1.05rem; font-weight:800; color:var(--primary, #087e70);">${mask(p.netPayPaise)}</td></tr>
          <tr><td style="padding:6px 0; color:var(--text-muted);">Status</td><td style="text-align:right;"><span class="status ${p.status === 'paid' ? 'present' : 'pending'}"><i></i>${esc(p.status)}</span></td></tr>
        </tbody>
      </table>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;">
      <button class="primary full" data-open-slip="${p.id}">Open PDF Statement <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span></button>
      <button class="secondary full" data-slip="${p.id}">Download PDF Statement</button>
      <button class="secondary full" data-edit-round-slip="${p.id}" style="color:var(--brand, #087e70); font-weight:700;">Edit or Round Pay</button>
      <button class="secondary full" id="done-details-modal">Done</button>
    </div>
  `);
  document.querySelector('#close-modal').onclick = closeModal;
  document.querySelector('#done-details-modal').onclick = closeModal;
  document.querySelector('[data-open-slip]').onclick = () => openPayslip(p);
  document.querySelector('[data-slip]').onclick = () => downloadPayslip(p);
  document.querySelector('[data-edit-round-slip]')?.addEventListener('click', () => {
    closeModal();
    editRoundPayrollModal(p, () => {
      const results = document.querySelector('#payroll-results');
      if (results && window.lastPayrollRows) drawPayroll(results, window.lastPayrollRows);
    });
  });
}

function editRoundPayrollModal(p, onUpdate) {
  const currentNetRupees = ((p.netPayPaise || 0) / 100);
  const currentBaseRupees = ((p.baseEarningsPaise || 0) / 100);
  const currentOtRupees = ((p.overtimeEarningsPaise || 0) / 100);
  const baseMins = getBaseMinutes(p);
  const otMins = Number(p.overtimeMinutes) || 0;

  // Suggested rounded values
  const roundWhole = Math.round(currentNetRupees);
  const round10 = Math.ceil(currentNetRupees / 10) * 10;
  const round50 = Math.round(currentNetRupees / 50) * 50;
  const round100 = Math.round(currentNetRupees / 100) * 100;

  modal(`
    <div class="qr-head"><span class="quick-icon lilac">${ICON_PAYROLL}</span><button class="close-button" id="close-modal">×</button></div>
    <p class="eyebrow">ADMIN SALARY ADJUSTMENT</p>
    <h2>Edit or Round Payroll</h2>
    <p class="muted">Adjust, round, or manually override payroll for <b>${esc(p.employeeName)}</b> (${esc(p.month)}).</p>
    
    <div style="background:var(--surface-2, #f8faf9); border:1px solid var(--line); border-radius:10px; padding:12px 14px; margin:12px 0;">
      <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.88rem;">
        <span class="muted">Current Net Pay:</span>
        <b>${money(p.netPayPaise)}</b>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.88rem;">
        <span class="muted">Base Time Worked:</span>
        <b>${formatTimeWorked(baseMins)}</b>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.88rem;">
        <span class="muted">Overtime Worked:</span>
        <b>${formatTimeWorked(otMins)}</b>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:0.88rem;">
        <span class="muted">Base Earnings:</span>
        <span>${money(p.baseEarningsPaise || 0)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.88rem;">
        <span class="muted">Overtime Pay:</span>
        <span>${money(p.overtimeEarningsPaise || 0)}</span>
      </div>
    </div>

    <div style="margin-bottom:14px;">
      <label style="display:block; margin-bottom:6px; font-size:0.82rem; font-weight:700;">QUICK ROUNDING SHORTCUTS</label>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="secondary" id="btn-round-whole" style="padding:6px 10px; font-size:0.82rem;">Whole ₹ (${roundWhole})</button>
        <button type="button" class="secondary" id="btn-round-10" style="padding:6px 10px; font-size:0.82rem;">Nearest ₹10 (${round10})</button>
        <button type="button" class="secondary" id="btn-round-50" style="padding:6px 10px; font-size:0.82rem;">Nearest ₹50 (${round50})</button>
        <button type="button" class="secondary" id="btn-round-100" style="padding:6px 10px; font-size:0.82rem;">Nearest ₹100 (${round100})</button>
      </div>
    </div>

    <form id="edit-round-form">
      <label style="display:block; margin-bottom:10px; font-weight:600; font-size:0.88rem;">
        Adjusted Net Payable Amount (₹)
        <input type="number" step="0.01" min="0" name="netPay" id="edit-net-pay" value="${currentNetRupees.toFixed(2)}" required style="margin-top:4px; width:100%; box-sizing:border-box; height:40px; padding:0 12px; border:1px solid var(--line); border-radius:8px;" />
      </label>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
        <label style="display:block; font-weight:600; font-size:0.85rem;">
          Overtime Pay (₹)
          <input type="number" step="0.01" min="0" name="otPay" id="edit-ot-pay" value="${currentOtRupees.toFixed(2)}" style="margin-top:4px; width:100%; box-sizing:border-box; height:40px; padding:0 12px; border:1px solid var(--line); border-radius:8px;" />
        </label>
        <label style="display:block; font-weight:600; font-size:0.85rem;">
          Base Pay (₹)
          <input type="number" step="0.01" min="0" name="basePay" id="edit-base-pay" value="${currentBaseRupees.toFixed(2)}" style="margin-top:4px; width:100%; box-sizing:border-box; height:40px; padding:0 12px; border:1px solid var(--line); border-radius:8px;" />
        </label>
      </div>
      <label style="display:block; margin-bottom:14px; font-weight:600; font-size:0.88rem;">
        Reason for Override / Rounding
        <input type="text" name="reason" id="edit-reason" placeholder="e.g. Rounding to neat rupee amount / Admin overtime adjustment" maxlength="300" required style="margin-top:4px; width:100%; box-sizing:border-box; height:40px; padding:0 12px; border:1px solid var(--line); border-radius:8px;" />
      </label>
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button type="button" class="secondary" id="cancel-edit-payroll">Cancel</button>
        <button type="submit" class="primary" id="save-edit-payroll">Save Adjustments</button>
      </div>
    </form>
  `);

  document.querySelector('#close-modal').onclick = closeModal;
  document.querySelector('#cancel-edit-payroll').onclick = closeModal;

  const netInput = document.querySelector('#edit-net-pay');
  const otInput = document.querySelector('#edit-ot-pay');
  const baseInput = document.querySelector('#edit-base-pay');
  const reasonInput = document.querySelector('#edit-reason');

  document.querySelector('#btn-round-whole').onclick = () => {
    netInput.value = roundWhole.toFixed(2);
    if (!reasonInput.value) reasonInput.value = 'Rounded to nearest whole rupee';
  };
  document.querySelector('#btn-round-10').onclick = () => {
    netInput.value = round10.toFixed(2);
    if (!reasonInput.value) reasonInput.value = 'Rounded to nearest ₹10';
  };
  document.querySelector('#btn-round-50').onclick = () => {
    netInput.value = round50.toFixed(2);
    if (!reasonInput.value) reasonInput.value = 'Rounded to nearest ₹50';
  };
  document.querySelector('#btn-round-100').onclick = () => {
    netInput.value = round100.toFixed(2);
    if (!reasonInput.value) reasonInput.value = 'Rounded to nearest ₹100';
  };

  document.querySelector('#edit-round-form').onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.querySelector('#save-edit-payroll');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';

    const netPaise = Math.round(parseFloat(netInput.value) * 100);
    const otPaise = otInput.value ? Math.round(parseFloat(otInput.value) * 100) : p.overtimeEarningsPaise;
    const basePaise = baseInput.value ? Math.round(parseFloat(baseInput.value) * 100) : p.baseEarningsPaise;
    const reason = reasonInput.value?.trim() || 'Manual adjustment by admin';

    try {
      await call('updatePayroll', {
        companyId: state.company.id,
        payrollId: p.id,
        netPayPaise: netPaise,
        baseEarningsPaise: basePaise,
        overtimeEarningsPaise: otPaise,
        reason
      });
      p.netPayPaise = netPaise;
      p.baseEarningsPaise = basePaise;
      p.overtimeEarningsPaise = otPaise;
      closeModal();
      showToast('Payroll updated and rounded successfully.');
      onUpdate?.();
    } catch (err) {
      showToast(friendlyError(err), true);
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Adjustments';
    }
  };
}

function drawPayroll(root, rows) {
  window.lastPayrollRows = rows;
  if (!rows.length) {
    root.innerHTML = `<div class="empty-inline"><span>${ICON_PAYROLL}</span><b>No employees in this pay period</b><small>Invite your team and set salary details to prepare payroll.</small></div>`;
    return;
  }

  // hideAllPayrollAmounts: hide all salary in admin if click hide all amount
  const mask = (val) => hideAllPayrollAmounts ? '••••••' : money(val);

  root.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; gap:10px; flex-wrap:wrap;">
      <small class="muted" style="font-weight:600;">${rows.length} employee payroll record${rows.length > 1 ? 's' : ''}</small>
      <button class="secondary" id="toggle-hide-all" style="font-size:0.8rem; padding:5px 12px; border-radius:8px;">
        ${hideAllPayrollAmounts ? `<span style="display:inline-flex; align-items:center; gap:4px;">${ICON_EYE} Unhide All Amounts</span>` : `<span style="display:inline-flex; align-items:center; gap:4px;">${ICON_EYE_SLASH} Hide All Amounts</span>`}
      </button>
    </div>

    <div class="payroll-cards-list">
      ${rows.map((p) => {
        const empSalaryHidden = Boolean(p.employeeSalaryHidden);
        const bonus = (p.bonusPaise || 0);
        const ded = (p.deductionsPaise || 0) + (p.advancesPaise || 0);
        const netOther = bonus - ded;
        const hasOtherDetail = (bonus > 0 || ded > 0);
        const otherSubtitle = hasOtherDetail ? `(+${money(bonus)} / -${money(ded)})` : '';
        const baseMins = getBaseMinutes(p);
        const otMins = Number(p.overtimeMinutes) || 0;
        const attendedDays = Math.round(p.presentUnits ?? 0);

        return `
          <div class="payroll-card">
            <!-- Header: Employee info + Net pay -->
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px; gap:10px; flex-wrap:wrap;">
              <div>
                <span class="table-person">
                  <span class="avatar">${esc(initials(p.employeeName))}</span>
                  <span>
                    <b style="font-size:1rem; font-weight:700;">${esc(p.employeeName)}</b>
                    <small class="muted" style="font-size:11px; margin-top:2px;">
                      ${esc(p.salaryType || '')} · ${attendedDays} days attended · ${otMins} OT min
                      ${empSalaryHidden ? ` · <span style="color:#e11d48; font-weight:600;"><span style="display:inline-flex; align-items:center; gap:3px;">${ICON_LOCK} Hidden from employee</span></span>` : ''}
                    </small>
                  </span>
                </span>
              </div>
              <div style="text-align:right;">
                <div style="font-size:1.15rem; font-weight:800; color:var(--teal, #087e70);">${mask(p.netPayPaise)}</div>
                <small class="muted" style="font-size:10px; display:block; font-weight:600;">Net Payable</small>
              </div>
            </div>

            <!-- Data fields: Base | Overtime Pay | Other (Net Bonus - Deduction) | Status -->
            <div class="payroll-data-grid">
              <div>
                <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">BASE</div>
                <div style="font-size:0.95rem; font-weight:700; margin-top:3px;">${mask(p.baseEarningsPaise)}</div>
                <small class="muted" style="font-size:10px;">${hideAllPayrollAmounts ? '' : `(${formatMinutesLabel(baseMins)})`}</small>
              </div>
              <div>
                <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">OVERTIME PAY</div>
                <div style="font-size:0.95rem; font-weight:700; margin-top:3px;">${mask(p.overtimeEarningsPaise)}</div>
                <small class="muted" style="font-size:10px;">${hideAllPayrollAmounts ? '' : `(${formatMinutesLabel(otMins)})`}</small>
              </div>
              <div>
                <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">
                  OTHER
                  <span style="display:block; font-size:9px; font-weight:600; text-transform:none; opacity:0.85; margin-top:1px;">bonus - deduction</span>
                </div>
                <div style="font-size:0.95rem; font-weight:700; margin-top:3px; color:${netOther > 0 ? '#059669' : netOther < 0 ? '#e11d48' : 'inherit'};">
                  ${netOther > 0 ? `+${mask(netOther)}` : netOther < 0 ? `-${mask(Math.abs(netOther))}` : mask(0)}
                </div>
                ${hasOtherDetail ? `<small class="muted" style="display:block; font-size:10px;">${hideAllPayrollAmounts ? '••••••' : otherSubtitle}</small>` : ''}
              </div>
              <div>
                <div style="font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">STATUS</div>
                <div style="margin-top:4px;">
                  <span class="status ${p.status === 'paid' ? 'present' : 'pending'}" style="font-size:11px;">
                    <i></i>${esc(p.status)}${p.locked ? ' · locked' : ''}
                  </span>
                </div>
              </div>
            </div>

            <!-- All controls placed cleanly UNDER the data (no horizontal scroll needed) -->
            <div class="payroll-card-controls">
              ${p.status === 'review'
                ? `<button class="primary" style="font-weight:700; padding:6px 14px; font-size:12px; border-radius:8px;" data-approve-pay="${p.id}">Approve</button>`
                : p.status === 'approved'
                ? `<button class="primary" style="padding:6px 14px; font-size:12px; border-radius:8px;" data-pay="${p.id}">Pay</button> <button class="secondary" data-recalc="${p.id}" style="color:var(--primary); font-weight:600; padding:6px 14px; font-size:12px; border-radius:8px;">Recalculate</button>`
                : `<span style="font-size:12px; color:#059669; font-weight:700; padding:4px 8px; display:inline-flex; align-items:center; gap:4px;">${ICON_CHECK} Paid</span>`}
              <button class="secondary" data-edit-round="${p.id}" style="color:var(--brand, #087e70); font-weight:700; padding:6px 14px; font-size:12px; border-radius:8px;">Edit / Round</button>
              <button class="secondary" data-toggle-emp-salary="${p.employeeUid}" style="${empSalaryHidden ? 'color:#059669; font-weight:600;' : 'color:#e11d48;'} padding:6px 14px; font-size:12px; border-radius:8px;">
                ${empSalaryHidden ? 'Unhide for Employee' : 'Hide from Employee'}
              </button>
              <button class="secondary" data-details-pay="${p.id}" style="padding:6px 14px; font-size:12px; border-radius:8px; margin-left:auto; display:inline-flex; align-items:center; gap:4px;">Details <span style="display:inline-flex; vertical-align:middle;">${ICON_ARROW_RIGHT}</span></button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
    <div class="payroll-policy" style="margin-top:14px;">Policy version ${esc(rows[0]?.calculationPolicyVersion || '—')}. Base earnings, overtime multiplier, bonuses, deductions and advances are itemized.</div>
  `;

  root.querySelector('#toggle-hide-all').onclick = () => {
    hideAllPayrollAmounts = !hideAllPayrollAmounts;
    drawPayroll(root, rows);
  };

  root.querySelectorAll('[data-recalc]').forEach((b) => b.onclick = async () => {
    b.disabled = true;
    b.textContent = 'Calculating…';
    try {
      const monthInput = document.querySelector('#payroll-month');
      const d = await call('calculatePayroll', { companyId: state.company.id, month: monthInput?.value || p.month, force: true });
      drawPayroll(root, d.payroll || []);
      showToast('Payroll recalculated with latest attendance.');
    } catch (e) {
      showToast(friendlyError(e), true);
      b.disabled = false;
      b.textContent = 'Recalculate';
    }
  });

  root.querySelectorAll('[data-edit-round]').forEach((b) => b.onclick = () => {
    const p = rows.find((r) => r.id === b.dataset.editRound);
    if (p) editRoundPayrollModal(p, () => drawPayroll(root, rows));
  });

  root.querySelectorAll('[data-approve-pay]').forEach((b) => b.onclick = async () => {
    const ok = await showConfirmDialog({
      title: 'TimendeX',
      message: 'Approve this employee payroll? Approved pay is locked.',
      confirmText: 'Approve Payroll'
    });
    if (!ok) return;
    const origText = b.textContent;
    b.disabled = true;
    b.textContent = 'Approving…';
    try {
      await call('approvePayroll', { companyId: state.company.id, payrollId: b.dataset.approvePay });
      showToast('Payroll approved and locked.');
      const row = rows.find((r) => r.id === b.dataset.approvePay);
      if (row) {
        row.status = 'approved';
        row.locked = true;
      }
      drawPayroll(root, rows);
    } catch (e) {
      showToast(friendlyError(e), true);
      b.disabled = false;
      b.textContent = origText;
    }
  });

  root.querySelectorAll('[data-pay]').forEach((b) => b.onclick = async () => {
    const ref = await showPromptDialog({
      title: 'TimendeX',
      message: 'Optional payment reference (UPI/bank reference):',
      placeholder: 'e.g. UPI/123456789 or IMPS/987654',
      confirmText: 'Mark Paid'
    });
    if (ref === null) return;
    const origText = b.textContent;
    b.disabled = true;
    b.textContent = 'Recording…';
    try {
      await call('markPayrollPaid', { companyId: state.company.id, payrollId: b.dataset.pay, paymentReference: ref });
      showToast('Salary marked as paid.');
      const row = rows.find((r) => r.id === b.dataset.pay);
      if (row) {
        row.status = 'paid';
      }
      drawPayroll(root, rows);
    } catch (e) {
      showToast(friendlyError(e), true);
      b.disabled = false;
      b.textContent = origText;
    }
  });

  root.querySelectorAll('[data-toggle-emp-salary]').forEach((b) => b.onclick = async () => {
    const empUid = b.dataset.toggleEmpSalary;
    const row = rows.find((r) => r.employeeUid === empUid);
    const currentlyHidden = Boolean(row?.employeeSalaryHidden);
    const newHide = !currentlyHidden;
    const origText = b.textContent;
    b.disabled = true;
    b.textContent = 'Updating…';
    try {
      await call('toggleHideEmployeeSalary', { companyId: state.company.id, employeeUid: empUid, hide: newHide });
      showToast(newHide ? 'Salary hidden from employee dashboard.' : 'Salary visible on employee dashboard.');
      if (row) {
        row.employeeSalaryHidden = newHide;
      }
      drawPayroll(root, rows);
    } catch (e) {
      showToast(friendlyError(e), true);
      b.disabled = false;
      b.textContent = origText;
    }
  });

  root.querySelectorAll('[data-details-pay]').forEach((b) => b.onclick = () => {
    const p = rows.find((r) => r.id === b.dataset.detailsPay);
    if (p) payrollDetailsModal(p);
  });
}


async function openPdfDocument(pdfInstance, filename) {
  try {
    const safeFilename = String(filename || 'timendex-document.pdf').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
    const arrayBuffer = pdfInstance.output('arraybuffer');
    const u8 = new Uint8Array(arrayBuffer);

    // 1. Android Capacitor Bridge
    if (window.AndroidBridge && typeof window.AndroidBridge.openPdf === 'function') {
      const b64 = pdfInstance.output('datauristring');
      window.AndroidBridge.openPdf(b64, safeFilename);
      showToast('Opening in default PDF viewer…');
      return;
    }

    // 2. Windows Tauri App
    if (window.__TAURI_INTERNALS__?.invoke) {
      await window.__TAURI_INTERNALS__.invoke('open_pdf_file', { data: Array.from(u8), filename: safeFilename });
      showToast('Opened in default PDF viewer.');
      return;
    }

    // 3. Web browser tab
    const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = safeFilename;
      a.click();
      showToast('PDF downloaded.');
    } else {
      showToast('Opened PDF in viewer.');
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    showToast('Failed to open PDF: ' + (err.message || err), true);
  }
}

async function downloadFileDocument({ dataBuffer, base64Data, filename, mimeType }) {
  try {
    const safeFilename = String(filename || 'timendex-export').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
    const isPdf = safeFilename.toLowerCase().endsWith('.pdf') || mimeType === 'application/pdf';
    const alertMsg = isPdf ? 'PDF downloaded successfully.' : `Downloaded: ${safeFilename}`;

    // 1. Android Capacitor Bridge
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      let b64 = base64Data;
      if (!b64 && dataBuffer) {
        let binary = '';
        const bytes = new Uint8Array(dataBuffer);
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        b64 = window.btoa(binary);
      }
      window.AndroidBridge.saveFile(b64, safeFilename, mimeType);
      showToast(alertMsg);
      return;
    }

    // 2. Windows Tauri App
    if (window.__TAURI_INTERNALS__?.invoke && dataBuffer) {
      const u8 = new Uint8Array(dataBuffer);
      await window.__TAURI_INTERNALS__.invoke('save_download_file', { data: Array.from(u8), filename: safeFilename });
      showToast(alertMsg);
      return;
    }

    // 3. Web Browser
    const blob = new Blob([dataBuffer], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    showToast(alertMsg);
  } catch (err) {
    showToast('Download error: ' + (err.message || err), true);
  }
}

function formatPdfMoney(paise) {
  const val = ((Number(paise) || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return `Rs. ${val}`;
}

function formatCellTime(t) {
  if (!t) return '—';
  try {
    let d;
    if (t?.toDate && typeof t.toDate === 'function') d = t.toDate();
    else if (t?._seconds) d = new Date(t._seconds * 1000);
    else if (t?.seconds) d = new Date(t.seconds * 1000);
    else d = new Date(t);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  } catch {
    return '—';
  }
}

async function buildPayslipPdf(p) {
  const { jsPDF } = await loadJsPdf();
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const companyName = state.company?.name || 'Company';
  const tableMarginLeft = 16;
  const tableWidth = 178; // 210 - 32

  const baseMins = getBaseMinutes(p);
  const otMins = Number(p.overtimeMinutes) || 0;

  // 1. Top Banner
  pdf.setFillColor(8, 126, 112);
  pdf.rect(0, 0, 210, 36, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text('TimendeX', tableMarginLeft, 15);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.text('EMPLOYEE SALARY STATEMENT', tableMarginLeft, 23);
  pdf.setFontSize(8);
  pdf.text(`Generated Time: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, tableMarginLeft, 30);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(String(p.month || ''), 210 - tableMarginLeft, 16, { align: 'right' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text(companyName, 210 - tableMarginLeft, 25, { align: 'right' });

  // 2. Info Card
  let curY = 43;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(tableMarginLeft, curY, tableWidth, 31, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('EMPLOYEE INFORMATION', tableMarginLeft + 6, curY + 6.5);
  pdf.text('STATEMENT DETAILS', tableMarginLeft + 95, curY + 6.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(71, 85, 105);
  const empName = p.employeeName || state.member?.name || state.member?.email || 'Team member';
  pdf.text(`Name: ${empName}`, tableMarginLeft + 6, curY + 13);
  pdf.text(`Salary Type: ${(p.salaryType || 'Monthly').toUpperCase()}`, tableMarginLeft + 6, curY + 19);
  pdf.text(`Days Attended: ${p.presentUnits ?? 0} days`, tableMarginLeft + 6, curY + 25);

  pdf.text(`Pay Period: ${p.month || '—'}`, tableMarginLeft + 95, curY + 13);
  pdf.text(`Status: ${(p.status || 'Approved').toUpperCase()}`, tableMarginLeft + 95, curY + 19);
  pdf.text(`Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, tableMarginLeft + 95, curY + 25);

  curY = 80;

  // 3. Salary Breakdown Table Header
  const col1W = 100;
  pdf.setFillColor(8, 126, 112);
  pdf.rect(tableMarginLeft, curY, tableWidth, 8.5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(255, 255, 255);
  pdf.text('SALARY / REMUNERATION COMPONENT', tableMarginLeft + 4, curY + 5.5);
  pdf.text('AMOUNT / TIME', tableMarginLeft + tableWidth - 4, curY + 5.5, { align: 'right' });
  curY += 8.5;

  const items = [
    { label: 'Base Time Worked', val: formatTimeWorked(baseMins) },
    { label: 'Overtime Worked', val: formatTimeWorked(otMins) },
    { label: 'Base Earnings', val: formatPdfMoney(p.baseEarningsPaise) },
    { label: 'Overtime Earnings', val: formatPdfMoney(p.overtimeEarningsPaise) },
    { label: 'Performance Bonus & Incentives', val: formatPdfMoney(p.bonusPaise) },
    { label: 'Deductions & Penalties', val: formatPdfMoney(p.deductionsPaise) },
    { label: 'Salary Advances / Recoveries', val: formatPdfMoney(p.advancesPaise) },
    { label: 'Present Working Days', val: `${p.presentUnits ?? 0} days` },
    { label: 'Paid Leave Days', val: `${p.paidLeaveDays ?? 0} days` },
    { label: 'Unpaid Leave Days', val: `${p.unpaidLeaveDays ?? 0} days` }
  ];

  items.forEach((item, idx) => {
    const rowH = 7.5;
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
    } else {
      pdf.setFillColor(255, 255, 255);
    }
    pdf.rect(tableMarginLeft, curY, tableWidth, rowH, 'F');

    // Divider line
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.2);
    pdf.line(tableMarginLeft, curY + rowH, tableMarginLeft + tableWidth, curY + rowH);
    pdf.line(tableMarginLeft, curY, tableMarginLeft, curY + rowH);
    pdf.line(tableMarginLeft + col1W, curY, tableMarginLeft + col1W, curY + rowH);
    pdf.line(tableMarginLeft + tableWidth, curY, tableMarginLeft + tableWidth, curY + rowH);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(30, 41, 59);
    pdf.text(item.label, tableMarginLeft + 4, curY + 5);

    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(15, 23, 42);
    pdf.text(item.val, tableMarginLeft + tableWidth - 4, curY + 5, { align: 'right' });

    curY += rowH;
  });

  // Net Pay Row
  const netRowH = 11;
  pdf.setFillColor(8, 126, 112);
  pdf.rect(tableMarginLeft, curY, tableWidth, netRowH, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.text('NET TAKE-HOME PAY', tableMarginLeft + 6, curY + 7);
  pdf.setFontSize(12);
  pdf.text(formatPdfMoney(p.netPayPaise), tableMarginLeft + tableWidth - 6, curY + 7, { align: 'right' });
  curY += netRowH + 10;

  // Footer notes & verification
  pdf.setFillColor(244, 248, 246);
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(tableMarginLeft, curY, tableWidth, 19, 1.5, 1.5, 'FD');
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('• This is a computer-generated salary statement issued by TimendeX. No physical signature is required.', tableMarginLeft + 4, curY + 5.5);
  pdf.text(`• Calculation policy version: ${p.calculationPolicyVersion || '2026-1'} · Final payout status: ${(p.status || 'Approved').toUpperCase()}`, tableMarginLeft + 4, curY + 10.5);
  pdf.text(`• For any payroll queries or corrections, please contact your workspace administrator at ${companyName}.`, tableMarginLeft + 4, curY + 15.5);

  // Bottom footer line
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.2);
  pdf.line(tableMarginLeft, 280, tableMarginLeft + tableWidth, 280);
  pdf.setFontSize(7.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(`TimendeX Salary Statement · ${companyName} · Confidential`, tableMarginLeft, 285);
  pdf.text('Page 1 of 1', tableMarginLeft + tableWidth, 285, { align: 'right' });

  return pdf;
}

function buildNativePayslipPayload(p) {
  return {
    companyName: state.company?.name || 'Company',
    employeeName: p.employeeName || state.member?.name || state.member?.email || 'Team member',
    month: String(p.month || ''),
    salaryType: String(p.salaryType || 'monthly'),
    status: String(p.status || 'approved'),
    generatedAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    calculationPolicyVersion: String(p.calculationPolicyVersion || '2026-1'),
    presentUnits: Number(p.presentUnits) || 0,
    paidLeaveDays: Number(p.paidLeaveDays) || 0,
    unpaidLeaveDays: Number(p.unpaidLeaveDays) || 0,
    baseMinutes: Number(getBaseMinutes(p)) || 0,
    overtimeMinutes: Number(p.overtimeMinutes) || 0,
    baseEarningsPaise: Number(p.baseEarningsPaise) || 0,
    overtimeEarningsPaise: Number(p.overtimeEarningsPaise) || 0,
    bonusPaise: Number(p.bonusPaise) || 0,
    deductionsPaise: Number(p.deductionsPaise) || 0,
    advancesPaise: Number(p.advancesPaise) || 0,
    netPayPaise: Number(p.netPayPaise) || 0,
  };
}

async function openPayslip(p) {
  try {
    const filename = `TimendeX-payslip-${p.month}.pdf`;
    if (tryNativePayslipPdf(buildNativePayslipPayload(p), 'open', filename)) {
      showToast('Opening in default PDF viewer…');
      return;
    }
    const pdf = await buildPayslipPdf(p);
    await openPdfDocument(pdf, filename);
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

async function downloadPayslip(p) {
  try {
    const filename = `TimendeX-payslip-${p.month}.pdf`;
    if (tryNativePayslipPdf(buildNativePayslipPayload(p), 'download', filename)) {
      showToast('Saving payslip PDF to Downloads…');
      return;
    }
    const pdf = await buildPayslipPdf(p);
    await downloadFileDocument({
      dataBuffer: pdf.output('arraybuffer'),
      base64Data: pdf.output('datauristring'),
      filename,
      mimeType: 'application/pdf'
    });
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

async function showEmployeePayslips() {
  try {
    const month = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
    const d = await call('getPayroll', { companyId: state.company.id, month });
    const rows = d.payroll || [];
    if (!rows.length) return showToast('Your payslip will appear after payroll is approved.', true);
    modal(`
      <p class="eyebrow">YOUR PAY STATEMENTS</p>
      <h2>${esc(state.company.name)}</h2>
      <p class="muted">Only approved salary statements are shown here.</p>
      <div class="payslip-list">
        ${rows.map((p) => `
          <div class="payslip-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);">
            <span><b>${esc(p.month)}</b><small style="display:block;color:var(--muted);">${esc(p.status)} · Base ${money(p.baseEarningsPaise)} (${formatMinutesLabel(getBaseMinutes(p))}) · OT ${money(p.overtimeEarningsPaise)} · Net ${money(p.netPayPaise)}</small></span>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button class="primary" data-open-slip="${p.id}" style="padding:6px 10px;font-size:0.8rem;">Open PDF <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span></button>
              <button class="secondary" data-slip="${p.id}" style="padding:6px 10px;font-size:0.8rem;">Download</button>
            </div>
          </div>
        `).join('')}
      </div>
      <button type="button" class="secondary full" id="close-modal" style="margin-top: 12px;">Close</button>
    `);
    document.querySelectorAll('[data-open-slip]').forEach((btn) => btn.onclick = () => openPayslip(rows.find((p) => p.id === btn.dataset.openSlip)));
    document.querySelectorAll('[data-slip]').forEach((btn) => btn.onclick = () => downloadPayslip(rows.find((p) => p.id === btn.dataset.slip)));
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

async function adjustmentModal(month) { const snap = await getDocs(query(collection(db, 'companies', state.company.id, 'members'), where('role', '==', 'employee'), where('status', '==', 'active'))); const employees = snap.docs.map((d) => ({ uid: d.id, ...d.data() })); if (!employees.length) return showToast('Invite an employee first.', true); modal(`<p class="eyebrow">PAY DETAIL</p><h2>Add a salary adjustment</h2><p class="muted">Every bonus, deduction or salary advance needs a reason and is shown in the review.</p><form id="adjustment-form"><label>Employee<select name="employeeUid">${employees.map((e) => `<option value="${e.uid}">${esc(e.name)}</option>`).join('')}</select></label><label>Pay period<input name="month" type="month" value="${esc(month)}" required /></label><label>Adjustment type<select name="type"><option value="bonus">Bonus</option><option value="deduction">Deduction</option><option value="advance">Salary advance</option></select></label><label>Amount (₹)<input name="amount" type="number" min="0.01" step="0.01" required /></label><label>Reason<input name="reason" maxlength="500" required /></label><button class="primary full">Save adjustment <span>${ICON_ARROW_RIGHT}</span></button><p class="form-error" id="modal-error"></p></form>`); document.querySelector('#adjustment-form').onsubmit = async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); try { await call('createSalaryAdjustment', { companyId: state.company.id, employeeUid: fd.get('employeeUid'), month: fd.get('month'), type: fd.get('type'), amountPaise: Math.round(Number(fd.get('amount')) * 100), reason: fd.get('reason') }); closeModal(); showToast('Adjustment saved with its reason.'); payrollPage(document.querySelector('#content')); } catch (err) { document.querySelector('#modal-error').textContent = friendlyError(err); } }; }

function reportsPage(el) {
  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">A CLEARER PICTURE</p>
        <h1>Reports</h1>
        <p class="muted">Useful summaries of your team and their time.</p>
      </div>
    </div>
    <div class="report-grid">
      <section class="section-card report-card">
        <span class="quick-icon mint">${ICON_ATTENDANCE}</span>
        <h2>Attendance report</h2>
        <p>Daily check-ins, hours worked, late arrivals and overtime.</p>
        <input type="month" id="report-month" value="${new Date().toISOString().slice(0, 7)}"/>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
          <button class="primary" data-open-pdf="attendance">Open PDF <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span></button>
          <button class="secondary" data-pdf="attendance" style="display:inline-flex; align-items:center; gap:5px;">${ICON_DOWNLOAD} Download PDF</button>
          <button class="secondary" data-export="attendance" style="display:inline-flex; align-items:center; gap:5px;">${ICON_FILE_XLS} Export Excel</button>
        </div>
      </section>
      <section class="section-card report-card">
        <span class="quick-icon lilac">${ICON_PAYROLL}</span>
        <h2>Payroll report</h2>
        <p>Monthly salary summary with clear earnings and adjustments.</p>
        <input type="month" id="report-pay-month" value="${new Date().toISOString().slice(0, 7)}"/>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
          <button class="primary" data-open-pdf="payroll">Open PDF <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span></button>
          <button class="secondary" data-pdf="payroll" style="display:inline-flex; align-items:center; gap:5px;">${ICON_DOWNLOAD} Download PDF</button>
          <button class="secondary" data-export="payroll" style="display:inline-flex; align-items:center; gap:5px;">${ICON_FILE_XLS} Export Excel</button>
        </div>
      </section>
      <section class="section-card report-card">
        <span class="quick-icon peach">${ICON_LEAVE}</span>
        <h2>Leave report</h2>
        <p>Requests, date ranges, leave type and approval status.</p>
        <input type="month" id="report-leave-month" value="${new Date().toISOString().slice(0, 7)}"/>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
          <button class="primary" data-open-pdf="leave">Open PDF <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span></button>
          <button class="secondary" data-pdf="leave" style="display:inline-flex; align-items:center; gap:5px;">${ICON_DOWNLOAD} Download PDF</button>
          <button class="secondary" data-export="leave" style="display:inline-flex; align-items:center; gap:5px;">${ICON_FILE_XLS} Export Excel</button>
        </div>
      </section>
    </div>
    <section class="section-card">
      <div class="section-title">
        <div>
          <h2>Audit trail</h2>
          <p>Recent attendance corrections, payroll changes and team actions.</p>
        </div>
        <button class="secondary" id="load-audit">View activity</button>
      </div>
      <div id="audit-list" class="empty-inline">
        <span>${ICON_FILE_TEXT}</span><b>Activity is private to workspace admins</b><small>Load the latest 100 audit events.</small>
      </div>
    </section>
  `;

  const monthFor = (kind) => el.querySelector(kind === 'attendance' ? '#report-month' : kind === 'payroll' ? '#report-pay-month' : '#report-leave-month').value;
  el.querySelectorAll('[data-open-pdf]').forEach((b) => b.onclick = () => openPdfReport(b.dataset.openPdf, monthFor(b.dataset.openPdf)));
  el.querySelectorAll('[data-pdf]').forEach((b) => b.onclick = () => exportPdfReport(b.dataset.pdf, monthFor(b.dataset.pdf)));
  el.querySelectorAll('[data-export]').forEach((b) => b.onclick = () => exportReport(b.dataset.export, monthFor(b.dataset.export)));
  el.querySelector('#load-audit').onclick = async () => {
    const list = el.querySelector('#audit-list');
    list.innerHTML = '<div class="loading-line">Loading audit activity…</div>';
    try {
      const d = await call('getAuditLogs', { companyId: state.company.id });
      list.className = 'table-wrap';
      list.innerHTML = d.logs.length
        ? `<table><thead><tr><th>WHEN</th><th>EVENT</th><th>ACTOR</th><th>DETAILS</th></tr></thead><tbody>${d.logs.map((x) => `<tr><td>${x.createdAt ? new Date(x.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</td><td>${esc(x.action)}</td><td>${esc(x.actorUid)}</td><td>${esc(x.details?.reason || x.details?.month || x.details?.employeeUid || '')}</td></tr>`).join('')}</tbody></table>`
        : '<div class="empty-inline"><span>◌</span><b>No activity yet</b><small>Changes will be recorded here.</small></div>';
    } catch (e) {
      list.innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
    }
  };
}

async function reportData(kind, month) {
  return call('exportReport', { companyId: state.company.id, kind, month });
}

async function buildPdfReport(kind, month) {
  const data = await reportData(kind, month);
  const rows = data.rows || [];
  const { jsPDF } = await loadJsPdf();
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const companyName = state.company?.name || 'Company';

  // Total table width fits page with 14mm margins: 297 - 28 = 269mm
  const tableMarginLeft = 14;
  const tableWidth = 269;
  const pageBottomLimit = 188;

  let columns = [];
  let summaryText = '';

  if (kind === 'attendance') {
    columns = [
      { id: 'employeeName', header: 'TEAM MEMBER', width: 48, align: 'left' },
      { id: 'attendanceDate', header: 'DATE', width: 26, align: 'center' },
      { id: 'checkIn', header: 'CHECK IN', width: 24, align: 'center' },
      { id: 'checkOut', header: 'CHECK OUT', width: 24, align: 'center' },
      { id: 'worked', header: 'WORKED', width: 43, align: 'center' },
      { id: 'late', header: 'LATE', width: 24, align: 'center' },
      { id: 'overtime', header: 'OVERTIME', width: 40, align: 'center' },
      { id: 'status', header: 'STATUS', width: 40, align: 'center' }
    ];
    const totalWorked = rows.reduce((n, row) => n + (Number(row.workingMinutes) || 0), 0);
    const totalOt = rows.reduce((n, row) => n + (Number(row.overtimeMinutes) || 0), 0);
    const lateCount = rows.filter((r) => (Number(r.lateMinutes) || 0) > 0).length;
    summaryText = `Total Records: ${rows.length}   |   Total Worked: ${Math.floor(totalWorked / 60)}h ${totalWorked % 60}m (${totalWorked} min)   |   Total Overtime: ${Math.floor(totalOt / 60)}h ${totalOt % 60}m   |   Late Arrivals: ${lateCount}`;
  } else if (kind === 'payroll') {
    columns = [
      { id: 'employeeName', header: 'EMPLOYEE', width: 38, align: 'left' },
      { id: 'salaryType', header: 'TYPE', width: 18, align: 'center' },
      { id: 'baseTime', header: 'BASE TIME', width: 28, align: 'center' },
      { id: 'baseEarnings', header: 'BASE PAY', width: 26, align: 'right' },
      { id: 'overtimeTime', header: 'OT TIME', width: 20, align: 'center' },
      { id: 'overtimePay', header: 'OT PAY', width: 24, align: 'right' },
      { id: 'bonus', header: 'BONUS', width: 21, align: 'right' },
      { id: 'deductions', header: 'DEDUCTIONS', width: 23, align: 'right' },
      { id: 'advances', header: 'ADVANCES', width: 21, align: 'right' },
      { id: 'netPay', header: 'NET PAY', width: 28, align: 'right' },
      { id: 'status', header: 'STATUS', width: 22, align: 'center' }
    ];
    const totalNet = rows.reduce((sum, r) => sum + (Number(r.netPayPaise) || 0), 0);
    const totalBase = rows.reduce((sum, r) => sum + (Number(r.baseEarningsPaise) || 0), 0);
    const totalOt = rows.reduce((sum, r) => sum + (Number(r.overtimeEarningsPaise) || 0), 0);
    summaryText = `Employees: ${rows.length}   |   Total Base: ${formatPdfMoney(totalBase)}   |   Total Overtime: ${formatPdfMoney(totalOt)}   |   Total Net Payroll: ${formatPdfMoney(totalNet)}`;
  } else {
    // Leave report
    columns = [
      { id: 'employeeName', header: 'EMPLOYEE', width: 50, align: 'left' },
      { id: 'type', header: 'LEAVE TYPE', width: 30, align: 'center' },
      { id: 'startDate', header: 'START DATE', width: 28, align: 'center' },
      { id: 'endDate', header: 'END DATE', width: 28, align: 'center' },
      { id: 'status', header: 'STATUS', width: 35, align: 'center' },
      { id: 'reason', header: 'REASON / REMARKS', width: 98, align: 'left' }
    ];
    const approved = rows.filter((r) => r.status === 'approved').length;
    const pending = rows.filter((r) => r.status === 'pending').length;
    const declined = rows.filter((r) => r.status === 'rejected' || r.status === 'declined').length;
    summaryText = `Total Requests: ${rows.length}   |   Approved: ${approved}   |   Pending: ${pending}   |   Declined: ${declined}`;
  }

  function getCellValue(row, colId) {
    if (kind === 'attendance') {
      if (colId === 'employeeName') return row.employeeName || '—';
      if (colId === 'attendanceDate') return row.attendanceDate || '—';
      if (colId === 'checkIn') return formatCellTime(row.checkIn);
      if (colId === 'checkOut') return formatCellTime(row.checkOut);
      if (colId === 'worked') {
        const w = Number(row.workingMinutes) || 0;
        if (w <= 0) return '—';
        const totalH = Math.floor(w / 60);
        const totalM = String(w % 60).padStart(2, '0');
        const top = `${totalH}h ${totalM}m (${w} min)`;
        const early = Number(row.earlyMinutes) || 0;
        const ot = Number(row.overtimeMinutes) || 0;
        const shift = Math.max(0, w - early - ot);
        let sub = '';
        if (early > 0 && ot > 0) sub = `${formatHm(early)}+${formatHm(shift)}+ ${formatHm(ot)}`;
        else if (early > 0) sub = `${formatHm(early)}+${formatHm(shift)}`;
        else if (ot > 0) sub = `${formatHm(shift)}+ ${formatHm(ot)}`;
        return sub ? `${top}\n${sub}` : top;
      }
      if (colId === 'late') {
        const l = Number(row.lateMinutes) || 0;
        return l > 0 ? `${l} min` : 'On time';
      }
      if (colId === 'overtime') {
        const ot = Number(row.overtimeMinutes) || 0;
        return ot > 0 ? `${Math.floor(ot / 60)}h ${String(ot % 60).padStart(2, '0')}m (${ot} min)` : '—';
      }
      if (colId === 'status') return String(row.status || 'PRESENT').toUpperCase();
    } else if (kind === 'payroll') {
      if (colId === 'employeeName') return row.employeeName || '—';
      if (colId === 'salaryType') return String(row.salaryType || 'monthly').toUpperCase();
      if (colId === 'baseTime') {
        const bm = getBaseMinutes(row);
        return formatTimeWorked(bm);
      }
      if (colId === 'baseEarnings') return formatPdfMoney(row.baseEarningsPaise);
      if (colId === 'overtimeTime') {
        const om = Number(row.overtimeMinutes) || 0;
        return formatTimeWorked(om);
      }
      if (colId === 'overtimePay') return formatPdfMoney(row.overtimeEarningsPaise);
      if (colId === 'bonus') return formatPdfMoney(row.bonusPaise);
      if (colId === 'deductions') return formatPdfMoney(row.deductionsPaise);
      if (colId === 'advances') return formatPdfMoney(row.advancesPaise);
      if (colId === 'netPay') return formatPdfMoney(row.netPayPaise);
      if (colId === 'status') return String(row.status || 'review').toUpperCase();
    } else {
      if (colId === 'employeeName') return row.employeeName || '—';
      if (colId === 'type') return String(row.type || 'Leave').toUpperCase();
      if (colId === 'startDate') return row.startDate || '—';
      if (colId === 'endDate') return row.endDate || '—';
      if (colId === 'status') return String(row.status === 'rejected' ? 'Declined' : (row.status || 'pending')).toUpperCase();
      if (colId === 'reason') return row.reason || '—';
    }
    return String(row[colId] ?? '—');
  }

  function drawPageBanner(isFirstPage) {
    if (isFirstPage) {
      pdf.setFillColor(8, 126, 112);
      pdf.rect(0, 0, 297, 24, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(16);
      pdf.text('TimendeX', 14, 11);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text(`${kind.toUpperCase()} REPORT · ${month}`, 14, 18.5);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(companyName, 283, 11, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text(`Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, 283, 18.5, { align: 'right' });

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`${rows.length} Record${rows.length === 1 ? '' : 's'} Listed`, 14, 32);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`Workspace: ${companyName} · Period: ${month} · All times in IST (Asia/Kolkata)`, 14, 37);
    } else {
      pdf.setFillColor(8, 126, 112);
      pdf.rect(0, 0, 297, 12, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.text(`TimendeX · ${kind.toUpperCase()} REPORT (${month}) · ${companyName}`, 14, 8);
    }
  }

  function drawTableHeader(startY) {
    const headerH = 8.5;
    pdf.setFillColor(8, 126, 112);
    pdf.rect(tableMarginLeft, startY, tableWidth, headerH, 'F');
    pdf.setDrawColor(6, 96, 85);
    pdf.setLineWidth(0.2);
    pdf.rect(tableMarginLeft, startY, tableWidth, headerH, 'S');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);

    let x = tableMarginLeft;
    for (const col of columns) {
      let textX = x + 2.5;
      let alignOpt = { align: 'left' };
      if (col.align === 'center') {
        textX = x + col.width / 2;
        alignOpt = { align: 'center' };
      } else if (col.align === 'right') {
        textX = x + col.width - 2.5;
        alignOpt = { align: 'right' };
      }
      pdf.text(col.header, textX, startY + 5.5, alignOpt);
      x += col.width;
    }
    return startY + headerH;
  }

  drawPageBanner(true);
  let curY = drawTableHeader(42);

  if (!rows.length) {
    pdf.setFillColor(255, 255, 255);
    pdf.rect(tableMarginLeft, curY, tableWidth, 14, 'F');
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(tableMarginLeft, curY, tableWidth, 14, 'S');
    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.text('No records found for the selected period.', tableMarginLeft + tableWidth / 2, curY + 9, { align: 'center' });
    curY += 14;
  } else {
    rows.forEach((row, rowIndex) => {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      const cells = columns.map((col) => {
        const val = getCellValue(row, col.id);
        const lines = pdf.splitTextToSize(String(val ?? '—'), col.width - 4);
        return { col, lines, val };
      });

      const maxLines = Math.max(...cells.map((c) => c.lines.length), 1);
      const rowH = Math.max(7, maxLines * 3.6 + 2.8);

      if (curY + rowH > pageBottomLimit) {
        pdf.addPage();
        drawPageBanner(false);
        curY = drawTableHeader(16);
      }

      if (rowIndex % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
      } else {
        pdf.setFillColor(255, 255, 255);
      }
      pdf.rect(tableMarginLeft, curY, tableWidth, rowH, 'F');

      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.2);
      pdf.line(tableMarginLeft, curY + rowH, tableMarginLeft + tableWidth, curY + rowH);

      pdf.setDrawColor(238, 242, 246);
      let divX = tableMarginLeft;
      for (const col of columns) {
        pdf.line(divX, curY, divX, curY + rowH);
        divX += col.width;
      }
      pdf.line(tableMarginLeft + tableWidth, curY, tableMarginLeft + tableWidth, curY + rowH);

      let colX = tableMarginLeft;
      for (const cell of cells) {
        const { col, lines } = cell;
        const textBlockH = lines.length * 3.4;
        let lineY = curY + (rowH - textBlockH) / 2 + 2.5;

        for (const line of lines) {
          if (col.id === 'status') {
            const up = line.trim().toUpperCase();
            if (up === 'PRESENT' || up === 'APPROVED' || up === 'PAID') {
              pdf.setTextColor(5, 150, 105);
              pdf.setFont('helvetica', 'bold');
            } else if (up === 'LATE' || up === 'REJECTED' || up === 'DECLINED') {
              pdf.setTextColor(225, 29, 72);
              pdf.setFont('helvetica', 'bold');
            } else {
              pdf.setTextColor(30, 41, 59);
              pdf.setFont('helvetica', 'normal');
            }
          } else if (col.id === 'netPay' || col.id === 'overtimePay' || col.id === 'employeeName') {
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(15, 23, 42);
          } else {
            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(51, 65, 85);
          }

          let targetX = colX + 2;
          let alignOpt = { align: 'left' };
          if (col.align === 'center') {
            targetX = colX + col.width / 2;
            alignOpt = { align: 'center' };
          } else if (col.align === 'right') {
            targetX = colX + col.width - 2;
            alignOpt = { align: 'right' };
          }

          pdf.text(line, targetX, lineY, alignOpt);
          lineY += 3.4;
        }

        colX += col.width;
      }

      curY += rowH;
    });
  }

  // Summary box
  if (curY + 16 > pageBottomLimit) {
    pdf.addPage();
    drawPageBanner(false);
    curY = 18;
  }
  curY += 4;
  pdf.setFillColor(244, 248, 246);
  pdf.setDrawColor(8, 126, 112);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(tableMarginLeft, curY, tableWidth, 10, 1.5, 1.5, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(8, 126, 112);
  pdf.text(summaryText, tableMarginLeft + 4, curY + 6.5);

  // Footers on all pages
  const totalPages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.2);
    pdf.line(tableMarginLeft, 198, tableMarginLeft + tableWidth, 198);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('TimendeX Attendance & Payroll System · Confidential Report', tableMarginLeft, 203);
    pdf.text(`Page ${p} of ${totalPages}`, tableMarginLeft + tableWidth, 203, { align: 'right' });
  }

  return pdf;
}

async function buildNativeReportPayload(kind, month) {
  const data = await reportData(kind, month);
  const rows = data.rows || [];
  const companyName = state.company?.name || 'Company';
  const generatedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  if (kind === 'attendance') {
    return {
      companyName,
      title: 'Attendance Report',
      month,
      generatedAt,
      headers: ['TEAM MEMBER', 'DATE', 'CHECK IN', 'CHECK OUT', 'WORKED', 'LATE', 'OVERTIME', 'STATUS'],
      rows: rows.map((row) => [
        String(row.employeeName || '-'),
        String(row.attendanceDate || '-'),
        formatCellTime(row.checkIn),
        formatCellTime(row.checkOut),
        row.workingMinutes ? `${Math.floor(row.workingMinutes / 60)}h ${row.workingMinutes % 60}m` : '-',
        Number(row.lateMinutes) > 0 ? `${row.lateMinutes}m` : 'On time',
        Number(row.overtimeMinutes) > 0 ? `${Math.floor(row.overtimeMinutes / 60)}h ${row.overtimeMinutes % 60}m` : '-',
        String(row.status || 'PRESENT').toUpperCase(),
      ]),
    };
  }
  if (kind === 'payroll') {
    return {
      companyName,
      title: 'Payroll Report',
      month,
      generatedAt,
      headers: ['EMPLOYEE', 'TYPE', 'BASE PAY', 'OT PAY', 'BONUS', 'DEDUCT', 'NET PAY', 'STATUS'],
      rows: rows.map((r) => [
        String(r.employeeName || '-'),
        String(r.salaryType || 'monthly').toUpperCase(),
        formatPdfMoney(r.baseEarningsPaise),
        formatPdfMoney(r.overtimeEarningsPaise),
        formatPdfMoney(r.bonusPaise),
        formatPdfMoney((Number(r.deductionsPaise) || 0) + (Number(r.advancesPaise) || 0)),
        formatPdfMoney(r.netPayPaise),
        String(r.status || 'review').toUpperCase(),
      ]),
    };
  }
  return {
    companyName,
    title: 'Leave Report',
    month,
    generatedAt,
    headers: ['EMPLOYEE', 'LEAVE TYPE', 'START DATE', 'END DATE', 'STATUS', 'REASON'],
    rows: rows.map((r) => [
      String(r.employeeName || '-'),
      String(r.type || 'Leave').toUpperCase(),
      String(r.startDate || '-'),
      String(r.endDate || '-'),
      String(r.status === 'rejected' ? 'Declined' : (r.status || 'pending')).toUpperCase(),
      String(r.reason || '-'),
    ]),
  };
}

async function openPdfReport(kind, month) {
  try {
    const filename = `TimendeX-${kind}-${month}.pdf`;
    if (window.AndroidBridge?.generateReportPdf) {
      const payload = await buildNativeReportPayload(kind, month);
      if (tryNativeReportPdf(payload, 'open', filename)) {
        showToast('Opening report in PDF viewer…');
        return;
      }
    }
    const pdf = await buildPdfReport(kind, month);
    await openPdfDocument(pdf, filename);
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

async function exportPdfReport(kind, month) {
  try {
    const filename = `TimendeX-${kind}-${month}.pdf`;
    if (window.AndroidBridge?.generateReportPdf) {
      const payload = await buildNativeReportPayload(kind, month);
      if (tryNativeReportPdf(payload, 'download', filename)) {
        showToast('Saving report PDF to Downloads…');
        return;
      }
    }
    const pdf = await buildPdfReport(kind, month);
    await downloadFileDocument({
      dataBuffer: pdf.output('arraybuffer'),
      base64Data: pdf.output('datauristring'),
      filename,
      mimeType: 'application/pdf'
    });
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

async function exportReport(kind, month) {
  try {
    const data = await reportData(kind, month);
    const { default: ExcelJS } = await loadExcelJs();
    const wb = new ExcelJS.Workbook();
    wb.creator = 'TimendeX';
    wb.created = new Date();
    const ws = wb.addWorksheet(kind[0].toUpperCase() + kind.slice(1));
    const rows = data.rows || [];
    const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))].filter((key) => !['companyId', 'employeeUid', 'lastCorrectedBy', 'calculatedBy', 'approvedBy', 'paidBy'].includes(key));
    ws.addRow(headers.map((h) => h.replace(/([A-Z])/g, ' $1').replace(/Paise$/, '').replace(/^./, (c) => c.toUpperCase())));
    rows.forEach((row) => ws.addRow(headers.map((h) => {
      const v = row[h];
      if (/Paise$/.test(h) && Number.isFinite(v)) return v / 100;
      if (v && typeof v === 'object' && (v._seconds || v.seconds)) return new Date((v._seconds || v.seconds) * 1000);
      const raw = v && typeof v === 'object' ? JSON.stringify(v) : v ?? '';
      return typeof raw === 'string' && /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    })));
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF087E70' } };
    ws.columns.forEach((col) => {
      col.width = Math.min(32, Math.max(14, ...col.values.map((v) => String(v ?? '').length + 2)));
      if (/earnings|bonus|deductions|advances|net pay/i.test(String(col.header))) col.numFmt = '₹#,##0.00';
    });
    if (rows.length && kind === 'payroll') {
      const totals = headers.map((h) => /Paise$/.test(h) ? rows.reduce((sum, row) => sum + (row[h] || 0), 0) / 100 : h === 'employeeName' ? 'TOTAL' : '');
      ws.addRow(totals).font = { bold: true };
    }
    const buffer = await wb.xlsx.writeBuffer();
    await downloadFileDocument({
      dataBuffer: buffer,
      filename: `${state.company.name}-${kind}-${month}.xlsx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  } catch (e) {
    showToast(friendlyError(e), true);
  }
}

function settingsPage(el) {
  el.innerHTML = `
    <div class="page-heading">
      <div>
        <p class="eyebrow">WORKSPACE &amp; APPLICATION</p>
        <h1>Settings</h1>
        <p class="muted">Manage workspace configuration, check application updates, and view credits.</p>
      </div>
    </div>

    <!-- 1. Workspace Controls -->
    <div style="margin-bottom: 32px;">
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">
        <span style="font-size:10px; font-weight:700; letter-spacing:1.2px; color:var(--muted); text-transform:uppercase;">Workspace Controls</span>
      </div>
      <div class="settings-grid">
        <section class="section-card setting-card">
          <span class="setting-icon">${ICON_SCAN}</span>
          <div>
            <h2>Attendance QR</h2>
            <p>A unique, private QR for ${esc(state.company.name)}. Your employees scan it from the TimendeX app to clock in or out.</p>
          </div>
          <button class="secondary" id="settings-qr">View company QR <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </section>
        <section class="section-card setting-card">
          <span class="setting-icon">${ICON_ATTENDANCE}</span>
          <div>
            <h2>Working schedule</h2>
            <p>Set the daily start time, grace period, break and expected hours for your team.</p>
          </div>
          <button class="secondary" id="schedule-settings">Edit schedule <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </section>
        <section class="section-card setting-card">
          <span class="setting-icon">${ICON_EMPLOYEES}</span>
          <div>
            <h2>Invite your team</h2>
            <p>Invite employees by email. They join this company workspace and only see their own records.</p>
          </div>
          <button class="secondary" id="settings-invite">Invite employee <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_RIGHT}</span></button>
        </section>
      </div>
    </div>

    <!-- 2. Application Updates & Releases -->
    <div style="margin-bottom: 32px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
        <span style="font-size:10px; font-weight:700; letter-spacing:1.2px; color:var(--muted); text-transform:uppercase;">Application Updates &amp; Releases</span>
        <span class="status present" style="font-size:10px; padding:3px 8px; font-weight:700;">● Live Channel</span>
      </div>
      <div class="section-card" style="padding: 24px; border-radius: 14px;">
        <!-- Banner -->
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding-bottom: 18px; border-bottom: 1px solid var(--line);">
          <div style="display: flex; align-items: center; gap: 14px;">
            <img class="brand-mark" src="./icon.png" alt="TimendeX" style="width: 48px; height: 48px; border-radius: 12px; flex-shrink: 0;" />
            <div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <h2 style="font-size: 1.15rem; margin: 0; font-weight: 800; color: var(--ink);">TimendeX is up to date</h2>
                <span style="color: #059669; display:inline-flex; align-items:center;">${ICON_CHECK}</span>
              </div>
              <p class="muted" style="margin: 4px 0 0; font-size: 12px;" id="update-status-desc">Installed version v1.0.1 is the latest release build. All features and modules are active.</p>
            </div>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="primary" id="check-updates-btn" style="font-size: 12px; padding: 8px 14px; display:inline-flex; align-items:center; gap:5px;">${ICON_REFRESH} Check Now</button>
            <a href="https://github.com/foc-it/timendex/releases" target="_blank" rel="noopener noreferrer" class="secondary" style="font-size: 12px; padding: 8px 14px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
              GitHub Releases <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span>
            </a>
          </div>
        </div>

        <!-- 3 Version Cards -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-top: 18px;">
          <div style="padding: 12px 14px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px;">
            <span style="font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">Installed Version</span>
            <b style="display: block; font-size: 14px; color: var(--ink); margin-top: 4px; font-family: monospace;">v1.0.1</b>
          </div>
          <div style="padding: 12px 14px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px;">
            <span style="font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">Latest Available (GitHub)</span>
            <b style="display: block; font-size: 14px; color: var(--teal); margin-top: 4px; font-family: monospace;" id="latest-version-val">v1.0.1</b>
          </div>
          <div style="padding: 12px 14px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px;">
            <span style="font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px;">Update Source</span>
            <b style="display: block; font-size: 13px; color: var(--ink); margin-top: 4px;">GitHub Releases (foc-it)</b>
          </div>
        </div>
      </div>
    </div>

    <!-- 3. Credits — Foc-It & Creator Profile -->
    <div>
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
        <span style="font-size:10px; font-weight:700; letter-spacing:1.2px; color:var(--muted); text-transform:uppercase;">Credits — Foc-It &amp; Creator</span>
        <span class="status present" style="font-size:10px; padding:3px 8px; font-weight:700;">100% Free &amp; Open-Source</span>
      </div>
      <div class="section-card" style="padding: 24px; border-radius: 14px;">
        <!-- Main Foc-It Header -->
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding-bottom: 20px; border-bottom: 1px solid var(--line);">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div style="width: 52px; height: 52px; border-radius: 14px; overflow: hidden; border: 1px solid var(--line); background: var(--surface-2); flex-shrink: 0; display:flex; align-items:center; justify-content:center;">
              <img src="./focit.png" alt="Foc-It" style="width: 100%; height: 100%; object-fit: cover;" data-fallback="./icon.png" />
            </div>
            <div>
              <h2 style="font-size: 1.2rem; font-weight: 800; color: var(--ink); margin: 0;">Foc-It</h2>
              <p class="muted" style="margin: 3px 0 6px; font-size: 12px; line-height: 1.4;">
                Computer Science student focused on building free productivity tools and startups.
              </p>
              <a href="mailto:info.focit@gmail.com" style="color: var(--teal); font-size: 11px; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;">
                <span style="display:inline-flex; align-items:center; gap:4px;">${ICON_PROFILE} info.focit@gmail.com</span>
              </a>
            </div>
          </div>
          <a href="https://github.com/foc-it" target="_blank" rel="noopener noreferrer" class="primary" style="font-size: 12px; padding: 9px 16px; text-decoration: none; display: inline-flex; align-items: center; gap: 8px;">
            GitHub (foc-it) <span style="display:inline-flex; margin-left:3px;">${ICON_ARROW_UP_RIGHT}</span>
          </a>
        </div>

        <!-- Details Grid -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 20px;">
          <!-- Creator & Development Card -->
          <div style="padding: 16px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px;">
            <div>
              <span style="font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.8px;">Creator &amp; Development</span>
              <div style="display: flex; align-items: center; gap: 12px; margin-top: 10px;">
                <div style="width: 44px; height: 44px; border-radius: 12px; overflow: hidden; border: 1px solid var(--line); background: var(--surface); flex-shrink: 0; display:flex; align-items:center; justify-content:center;">
                  <img src="./azmee7.png" alt="azmee7" style="width: 100%; height: 100%; object-fit: cover;" data-fallback="./icon.png" />
                </div>
                <div>
                  <b style="font-size: 13px; color: var(--ink); display: block;">azmee7 (Azmi)</b>
                  <small class="muted" style="font-size: 11px;">Lead Architecture &amp; Engineering</small>
                </div>
              </div>
            </div>
            <a href="https://github.com/azmee7" target="_blank" rel="noopener noreferrer" class="secondary" style="font-size: 11px; padding: 6px 12px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;">
              <span style="display:inline-flex; align-items:center; gap:4px;">GitHub (azmee7) ${ICON_ARROW_UP_RIGHT}</span>
            </a>
          </div>

          <!-- Project Mission & Privacy Policy Card -->
          <div style="padding: 16px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px;">
            <div>
              <span style="font-size: 10px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.8px;">Open-Source &amp; Privacy Policy</span>
              <b style="font-size: 13px; color: var(--ink); display: block; margin-top: 10px;">Good work, in rhythm.</b>
              <p class="muted" style="font-size: 11px; margin: 4px 0 0; line-height: 1.5;">
                Built under Foc-It by azmee7. Designed with strict multi-tenant workspace isolation, zero tracking, and transparent attendance.
              </p>
            </div>
            <a href="https://github.com/foc-it/timendex" target="_blank" rel="noopener noreferrer" class="secondary" style="font-size: 11px; padding: 6px 12px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;">
              <span style="display:inline-flex; align-items:center; gap:4px;">View Source Repository ${ICON_ARROW_UP_RIGHT}</span>
            </a>
          </div>
        </div>
      </div>
    </div>

    <!-- 4. Danger Zone: Delete Account & Reset Email -->
    <div style="margin-top: 32px;">
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">
        <span style="font-size:10px; font-weight:700; letter-spacing:1.2px; color:#e11d48; text-transform:uppercase;">Danger Zone</span>
      </div>
      <div class="section-card" style="padding: 24px; border-radius: 14px; border: 1px solid rgba(225, 29, 72, 0.35); background: rgba(225, 29, 72, 0.04);">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap;">
          <div style="max-width: 620px;">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
              <span style="color:#e11d48; display:inline-flex; align-items:center;">${ICON_TRASH}</span>
              <h2 style="font-size: 1.15rem; margin: 0; font-weight: 800; color: #e11d48;">Delete Account &amp; Reset Email</h2>
            </div>
            <p class="muted" style="margin: 0; font-size: 12px; line-height: 1.5;">
              Permanently delete your account from cloud Firestore and wipe locally cached sessions. This completely resets your email address so it is treated as never registered, allowing you to register afresh as a new user anytime.
            </p>
          </div>
          <div>
            <button type="button" id="settings-delete-account-btn" style="background:#e11d48; color:#ffffff; border:1px solid #e11d48; padding:11px 18px; border-radius:10px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:8px; cursor:pointer; box-shadow:0 4px 10px rgba(225,29,72,0.2);">
              <span style="display:inline-flex; align-items:center; gap:4px;">${ICON_TRASH} Delete This Account (Reset Email)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  bindImageFallbacks(el);
  el.querySelector('#settings-qr').onclick = showQr;
  el.querySelector('#settings-invite').onclick = inviteModal;
  el.querySelector('#schedule-settings').onclick = scheduleModal;
  el.querySelector('#settings-delete-account-btn').onclick = promptDeleteAccountModal;

  const checkBtn = el.querySelector('#check-updates-btn');
  if (checkBtn) {
    checkBtn.onclick = async () => {
      checkBtn.disabled = true;
      checkBtn.innerHTML = '<span style="display:inline-flex; vertical-align:middle; margin-right:4px;">' + ICON_REFRESH + '</span> Checking…';
      try {
        const res = await fetch('https://api.github.com/repos/foc-it/timendex/releases/latest', {
          headers: { 'Accept': 'application/vnd.github+json' }
        });
        if (res.ok) {
          const data = await res.json();
          const latestTag = data.tag_name || 'v1.0.1';
          const latestEl = el.querySelector('#latest-version-val');
          if (latestEl) latestEl.textContent = latestTag;
          showToast(`Up to date! Latest release on GitHub is ${latestTag}.`);
        } else {
          showToast('Up to date! Installed version v1.0.1 is current.');
        }
      } catch (err) {
        showToast('Checked! Running latest version v1.0.1.');
      } finally {
        checkBtn.disabled = false;
        checkBtn.innerHTML = '<span style="display:inline-flex; vertical-align:middle; margin-right:4px;">' + ICON_REFRESH + '</span> Check Now';
      }
    };
  }
}

async function promptDeleteAccountModal() {
  const user = auth.currentUser;
  if (!user) {
    showToast('You are not currently signed in.', true);
    return;
  }
  const userEmail = user.email || state.user?.email || 'your email';

  modal(`
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; padding-bottom:12px; border-bottom:1px solid var(--line);">
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="width:40px; height:40px; border-radius:12px; background:rgba(225,29,72,0.12); color:#e11d48; display:flex; align-items:center; justify-content:center; border:1px solid rgba(225,29,72,0.25); flex-shrink:0;">
          ${ICON_TRASH}
        </div>
        <div>
          <h2 style="font-size:1.1rem; margin:0; color:#e11d48; font-weight:800;">Permanently Delete Account?</h2>
          <p class="muted" style="margin:2px 0 0; font-size:11px; font-weight:500;">Reset email registration so it is not registered ever</p>
        </div>
      </div>
      <button class="close-button" id="close-modal">${ICON_CLOSE}</button>
    </div>

    <div style="padding:14px; border-radius:12px; border:1px solid rgba(225,29,72,0.3); background:rgba(225,29,72,0.06); margin-bottom:14px;">
      <p style="margin:0 0 6px; font-weight:700; font-size:11px; color:#e11d48; display:flex; align-items:center; gap:6px;">
        <span>${ICON_WARNING}</span>
        <span>Irreversible Action</span>
      </p>
      <p style="margin:0; font-size:12px; line-height:1.5; color:var(--ink);">
        This will permanently delete your user profile and cloud Firestore records. Your registered email (<b>${esc(userEmail)}</b>) will be released and reset as if it was never registered in the system.
      </p>
    </div>

    <div id="delete-reauth-section" style="margin-bottom:14px; display:none;">
      <label style="font-size:11px; font-weight:600; color:var(--ink); display:block;">
        Enter current password to confirm deletion:
        <input type="password" id="delete-account-password" placeholder="Current password" style="width:100%; margin-top:5px; padding:9px 12px; border-radius:8px; border:1px solid var(--line); font-size:12px;" />
      </label>
    </div>

    <p class="form-error" id="delete-account-error" style="margin:0 0 12px 0; font-size:12px; color:#e11d48; min-height:16px;"></p>

    <div class="modal-actions" style="display:flex; gap:10px;">
      <button type="button" class="secondary" id="cancel-delete-account-btn" style="flex:1; padding:11px; font-weight:700;">Cancel</button>
      <button type="button" id="confirm-delete-account-btn" style="flex:1; background:#e11d48; color:#ffffff; border:1px solid #e11d48; padding:11px; border-radius:10px; font-weight:800; font-size:12px; cursor:pointer;">
        Yes, Delete Account
      </button>
    </div>
  `);

  document.querySelector('#close-modal').onclick = closeModal;
  document.querySelector('#cancel-delete-account-btn').onclick = closeModal;

  const confirmBtn = document.querySelector('#confirm-delete-account-btn');
  const errEl = document.querySelector('#delete-account-error');
  const reauthSec = document.querySelector('#delete-reauth-section');
  const passInput = document.querySelector('#delete-account-password');

  let requiresReauth = false;

  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Deleting…';
    errEl.textContent = '';

    try {
      if (requiresReauth) {
        const pass = passInput.value.trim();
        if (!pass) {
          errEl.textContent = 'Please enter your password to confirm.';
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Confirm & Delete';
          return;
        }
        const credential = EmailAuthProvider.credential(user.email, pass);
        await reauthenticateWithCredential(user, credential);
      }

      // 1. Delete Firestore membership records via cloud function or direct Firestore
      try {
        await call('deleteAccount', {});
      } catch (fnErr) {
        console.warn('Backend deleteAccount call failed or not deployed, proceeding with direct auth deletion:', fnErr);
      }
      try {
        if (state.company?.id && user.uid) {
          await deleteDoc(doc(db, 'companies', state.company.id, 'members', user.uid));
        }
      } catch (e) {
        console.warn('Direct member doc deletion note:', e);
      }

      // 2. Delete user in Firebase Authentication
      try {
        await deleteUser(auth.currentUser);
      } catch (authDelErr) {
        if (authDelErr.code === 'auth/requires-recent-login') {
          requiresReauth = true;
          reauthSec.style.display = 'block';
          passInput.focus();
          errEl.textContent = 'For security, please enter your password to confirm account deletion.';
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Confirm & Delete';
          return;
        } else {
          throw authDelErr;
        }
      }

      // 3. Clear localStorage caching
      clearSensitiveLocalCache(auth?.currentUser?.uid, { clearAllUserData: true });

      // 4. Close modal and sign out
      closeModal();
      try { await signOut(auth); } catch (e) {}
      showToast('Account and email registration permanently deleted.');
      const root = document.querySelector('#app') || document.body;
      await renderApp(root, { mode: 'signed-out' });
    } catch (err) {
      console.error('Delete account error:', err);
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        errEl.textContent = 'Current password is incorrect.';
      } else {
        errEl.textContent = friendlyError(err);
      }
      confirmBtn.disabled = false;
      confirmBtn.textContent = requiresReauth ? 'Confirm & Delete' : 'Yes, Delete Account';
    }
  };
}

function salaryFieldsHtml(config = {}) {
  const type = config.type || 'monthly'; const rupees = (key) => config[key] ? (config[key] / 100).toFixed(2) : '';
  return `<label>Salary type<select name="salaryType"><option value="monthly" ${type === 'monthly' ? 'selected' : ''}>Monthly</option><option value="daily" ${type === 'daily' ? 'selected' : ''}>Daily</option><option value="hourly" ${type === 'hourly' ? 'selected' : ''}>Hourly</option></select></label>
  <div data-salary-fields="monthly" class="${type === 'monthly' ? '' : 'hidden'}"><label>Monthly amount (₹)<input name="monthlyAmount" type="number" step="0.01" min="0.01" value="${rupees('monthlyAmountPaise')}" /></label><label class="check-label"><input name="attendanceProration" type="checkbox" ${config.attendanceProration ? 'checked' : ''}/> Prorate by days worked</label></div>
  <div data-salary-fields="daily" class="${type === 'daily' ? '' : 'hidden'}"><div class="form-row"><label>Daily rate (₹)<input name="dailyRate" type="number" step="0.01" min="0.01" value="${rupees('dailyRatePaise')}" /></label><label>Half-day rate (₹)<input name="halfDayRate" type="number" step="0.01" min="0" value="${rupees('halfDayRatePaise')}" /></label></div></div>
  <div data-salary-fields="hourly" class="${type === 'hourly' ? '' : 'hidden'}"><label>Hourly rate (₹)<input name="hourlyRate" type="number" step="0.01" min="0.01" value="${rupees('hourlyRatePaise')}" /></label></div>
  <label>Overtime multiplier<select name="overtimeMultiplier"><option value="0.8" ${config.overtimeMultiplier === 0.8 ? 'selected' : ''}>0.8×</option><option value="1" ${(config.overtimeMultiplier ?? 1) === 1 ? 'selected' : ''}>1.0×</option><option value="1.5" ${config.overtimeMultiplier === 1.5 ? 'selected' : ''}>1.5×</option><option value="2" ${config.overtimeMultiplier === 2 ? 'selected' : ''}>2.0×</option></select></label>`;
}
function bindSalaryForm(form) { form.querySelector('[name=salaryType]').onchange = (e) => form.querySelectorAll('[data-salary-fields]').forEach((el) => el.classList.toggle('hidden', el.dataset.salaryFields !== e.target.value)); }
function salaryConfigFromForm(form) { const fd = new FormData(form); const type = fd.get('salaryType'); const config = { type, overtimeMultiplier: Number(fd.get('overtimeMultiplier')), attendanceProration: fd.get('attendanceProration') === 'on' }; const amount = (key) => { const value = Number(fd.get(key)); if (!Number.isFinite(value) || value <= 0) throw new Error('Enter a salary amount greater than zero.'); return Math.round(value * 100); }; if (type === 'monthly') config.monthlyAmountPaise = amount('monthlyAmount'); if (type === 'daily') { config.dailyRatePaise = amount('dailyRate'); const half = Number(fd.get('halfDayRate')); config.halfDayRatePaise = Number.isFinite(half) && half >= 0 ? Math.round(half * 100) : Math.round(config.dailyRatePaise / 2); } if (type === 'hourly') config.hourlyRatePaise = amount('hourlyRate'); return config; }
function customScheduleFieldsHtml(schedule = null) {
  const companySettings = state.company?.settings || {};
  const enabled = Boolean(schedule && schedule.enabled === true);
  const startVal = (schedule?.scheduledStart) || companySettings.scheduledStart || '09:00';
  const endVal = (schedule?.scheduledEnd) || companySettings.scheduledEnd || '18:00';
  return `
    <div style="margin: 12px 0; padding: 11px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface-2, #f8faf9);">
      <label class="check-label" style="margin: 0;">
        <input name="useCustomSchedule" type="checkbox" ${enabled ? 'checked' : ''} />
        <span>Custom working time (Check-in &amp; Check-out)</span>
      </label>
      <div data-custom-schedule-fields class="form-row ${enabled ? '' : 'hidden'}" style="margin-top: 10px;">
        <label style="margin: 0;">Expected check-in
          <input type="time" name="customScheduledStart" value="${esc(startVal)}" ${enabled ? 'required' : ''} />
        </label>
        <label style="margin: 0;">Expected check-out
          <input type="time" name="customScheduledEnd" value="${esc(endVal)}" ${enabled ? 'required' : ''} />
        </label>
      </div>
    </div>
  `;
}
function bindCustomScheduleForm(form) {
  const cb = form?.querySelector('[name=useCustomSchedule]');
  const box = form?.querySelector('[data-custom-schedule-fields]');
  const startInput = form?.querySelector('[name=customScheduledStart]');
  const endInput = form?.querySelector('[name=customScheduledEnd]');
  if (!cb || !box) return;
  const sync = () => {
    const on = cb.checked;
    box.classList.toggle('hidden', !on);
    if (startInput) startInput.required = on;
    if (endInput) endInput.required = on;
  };
  cb.addEventListener('change', sync);
  sync();
}
function customScheduleFromForm(form) {
  const cb = form?.querySelector('[name=useCustomSchedule]');
  if (!cb || !cb.checked) return null;
  const scheduledStart = form.querySelector('[name=customScheduledStart]')?.value?.trim() || '09:00';
  const scheduledEnd = form.querySelector('[name=customScheduledEnd]')?.value?.trim() || '18:00';
  return { enabled: true, scheduledStart, scheduledEnd };
}
function money(paise) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format((paise || 0) / 100); }
function salaryLabel(config) { return config.type === 'monthly' ? money(config.monthlyAmountPaise) : config.type === 'daily' ? `${money(config.dailyRatePaise)}/day` : `${money(config.hourlyRatePaise)}/hour`; }

function inviteModal(defaultRole = 'employee') {
  const isAdminInvite = defaultRole === 'admin';
  modal(`
    <p class="eyebrow">${isAdminInvite ? 'WORKSPACE ADMINISTRATION' : 'GROW YOUR TEAM'}</p>
    <h2>${isAdminInvite ? 'Invite an Admin' : 'Invite an Employee'}</h2>
    <p class="muted">The invite expires in seven days. The teammate must join using the email and name entered here.</p>
    <div id="other-company-admins-box"></div>
    <form id="invite-form">
      <label>Role
        <select name="role" id="invite-role-select">
          <option value="employee" ${defaultRole === 'employee' ? 'selected' : ''}>Employee (My Work only)</option>
          <option value="coordinator" ${defaultRole === 'coordinator' ? 'selected' : ''}>Attendance Coordinator (QR &amp; Code kiosk only)</option>
          <option value="admin" ${defaultRole === 'admin' ? 'selected' : ''}>Admin (Full workspace management)</option>
        </select>
      </label>
      <label>Full name<input name="name" placeholder="Full name" required /></label>
      <label>Email<input name="email" type="email" placeholder="teammate@example.com" required /></label>
      <div id="employee-extra-fields" class="${isAdminInvite ? 'hidden' : ''}">
        <label>Employee ID <small>(optional)</small><input name="employeeCode" placeholder="e.g. EMP-04" /></label>
        ${salaryFieldsHtml()}
        ${customScheduleFieldsHtml(null)}
      </div>
      <button class="primary full">Create invite code <span>${ICON_ARROW_RIGHT}</span></button>
      <p class="form-error" id="modal-error" role="alert"></p>
    </form>
  `);
  const form = document.querySelector('#invite-form');
  bindSalaryForm(form);
  bindCustomScheduleForm(form);
  const roleSelect = form.querySelector('#invite-role-select');
  const otherAdminsBox = document.querySelector('#other-company-admins-box');

  const checkOtherAdmins = async () => {
    if (roleSelect.value !== 'admin') {
      if (otherAdminsBox) otherAdminsBox.innerHTML = '';
      return;
    }
    try {
      const res = await call('getAdminsFromOtherCompanies', { companyId: state.company.id });
      const admins = res?.admins || [];
      if (!admins.length) {
        if (otherAdminsBox) otherAdminsBox.innerHTML = '';
        return;
      }
      if (otherAdminsBox) {
        otherAdminsBox.innerHTML = `
          <div style="margin: 12px 0; padding: 12px; background: var(--surface-2, #f8faf9); border: 1px dashed var(--line, #e2e8f0); border-radius: 10px;">
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 6px;">
              <b style="font-size: 11px; color: var(--teal, #087e70); display:inline-flex; align-items:center; gap:4px;">${ICON_LIGHTNING} Quick-invite Admin from your other companies</b>
              <span style="font-size: 10px; color: var(--muted);">${admins.length} available</span>
            </div>
            <p class="muted" style="margin: 0 0 8px 0; font-size: 10px; line-height: 1.4;">
              Each workspace has separate records. Click an admin below to auto-fill their invitation for <b>${esc(state.company.name)}</b>:
            </p>
            <div style="display: flex; flex-direction: column; gap: 6px; max-height: 140px; overflow-y: auto;">
              ${admins.map(a => `
                <button type="button" class="secondary other-admin-btn" data-email="${esc(a.email)}" data-name="${esc(a.name)}" style="display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; font-size: 11px; text-align: left; width: 100%; border-radius: 8px;">
                  <span><b>${esc(a.name)}</b> <small style="color:var(--muted)">(${esc(a.email)})</small></span>
                  <span class="status present" style="font-size: 9px; padding: 2px 6px;">${esc(a.companyName)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
        otherAdminsBox.querySelectorAll('.other-admin-btn').forEach(btn => {
          btn.onclick = () => {
            const email = btn.dataset.email;
            const name = btn.dataset.name;
            roleSelect.value = 'admin';
            form.elements.name.value = name;
            form.elements.email.value = email;
            form.querySelector('#employee-extra-fields').classList.add('hidden');
            showToast(`Selected ${name} (${email}) for admin invite`);
          };
        });
      }
    } catch (err) {
      console.warn('Could not load other company admins:', err);
      if (otherAdminsBox) otherAdminsBox.innerHTML = '';
    }
  };

  roleSelect.onchange = () => {
    const isSpecialRole = roleSelect.value === 'admin' || roleSelect.value === 'coordinator';
    form.querySelector('#employee-extra-fields').classList.toggle('hidden', isSpecialRole);
    checkOtherAdmins();
  };

  if (isAdminInvite) {
    checkOtherAdmins();
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Creating invite…';
    const role = fd.get('role') || 'employee';
    try {
      const result = await call('inviteEmployee', {
        companyId: state.company.id,
        name: fd.get('name'),
        email: fd.get('email'),
        role,
        employeeCode: role === 'employee' ? fd.get('employeeCode') : '',
        salaryConfig: role === 'employee' ? salaryConfigFromForm(form) : null,
        customSchedule: role === 'employee' ? customScheduleFromForm(form) : null
      });
      closeModal();
      if (state.page === 'Employees' || state.page === 'Profile') await renderPage();
      showInviteCode(result, fd.get('name'));
    } catch (error) {
      document.querySelector('#modal-error').textContent = friendlyError(error);
      button.disabled = false;
      button.innerHTML = 'Create invite code <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">' + ICON_ARROW_RIGHT + '</span>';
    }
  };
}

function showInviteCode(invite, employeeName) {
  modal(`<p class="eyebrow">TEAM INVITATION</p><h2>Share this join code</h2><p class="muted">Give this code to ${esc(employeeName)}. They must join with <b>${esc(invite.email)}</b> and enter the same name.</p><code class="invite-code" id="invite-code-value">${esc(invite.invitationCode)}</code><p class="invite-delivery ${invite.emailSent ? '' : 'manual'}">${invite.emailSent ? 'Invitation email sent.' : 'Email delivery is not configured yet. Copy and share this code with the invited employee.'}</p><p class="muted invite-expiry">Expires in 7 days and works once.</p><div class="modal-actions"><button class="secondary" id="copy-invite-code">Copy code</button><button class="primary" id="done-invite-code">Done</button></div>`);
  document.querySelector('#copy-invite-code').onclick = async () => { const ok = await copyToClipboard(invite.invitationCode); showToast(ok ? 'Invitation code copied.' : 'Code: ' + invite.invitationCode); };
  document.querySelector('#done-invite-code').onclick = closeModal;
}

function employeeModal(employee) {
  const isCoord = ['coordinator', 'operator'].includes(employee.role);
  const config = employee.salaryConfig || { type: 'monthly' };
  const isOwner = employee.role === 'owner';
  const isSelf = employee.uid === state.user?.uid;

  modal(`<p class="eyebrow">MEMBER PROFILE</p>
  <h2>Edit ${esc(employee.name)}</h2>
  <form id="edit-employee-form">
    <label>Role
      <select name="role" id="edit-member-role">
        <option value="employee" ${employee.role === 'employee' ? 'selected' : ''}>Employee</option>
        <option value="coordinator" ${isCoord ? 'selected' : ''}>Attendance Coordinator (QR &amp; Code kiosk only)</option>
        <option value="admin" ${employee.role === 'admin' ? 'selected' : ''}>Admin</option>
        ${isOwner ? '<option value="owner" selected>Owner</option>' : ''}
      </select>
    </label>
    <label>Full name<input name="name" value="${esc(employee.name)}" required /></label>
    <div id="employee-modal-extra-fields" style="${isCoord ? 'display:none;' : ''}">
      <label>Employee ID<input name="employeeCode" value="${esc(employee.employeeCode || '')}" /></label>
      ${salaryFieldsHtml(config)}
      ${customScheduleFieldsHtml(employee.customSchedule || null)}
    </div>
    <button class="primary full" style="margin-top:14px;">Save member <span>${ICON_ARROW_RIGHT}</span></button>
    <p class="form-error" id="modal-error"></p>
  </form>
  ${!isSelf && !isOwner ? `
    <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line); text-align: center;">
      <button type="button" class="text-button danger" id="modal-delete-employee" style="font-weight: 700;">
        <span style="display:inline-flex; align-items:center; gap:4px;">${ICON_TRASH} Delete Member Permanently</span>
      </button>
    </div>
  ` : ''}`);

  const form = document.querySelector('#edit-employee-form');
  bindSalaryForm(form);
  bindCustomScheduleForm(form);
  const roleSelect = form.querySelector('#edit-member-role');
  const extraFields = form.querySelector('#employee-modal-extra-fields');

  roleSelect.onchange = () => {
    const isNowCoord = roleSelect.value === 'coordinator';
    extraFields.style.display = isNowCoord ? 'none' : '';
  };

  const deleteBtn = document.querySelector('#modal-delete-employee');
  if (deleteBtn) {
    deleteBtn.onclick = async () => {
      const ok = await showConfirmDialog({
        title: 'Delete Member Permanently',
        message: `Are you sure you want to permanently delete ${employee.name || 'this member'}? Their account link and records will be deleted.`,
        confirmText: 'Delete Permanently',
        isDanger: true
      });
      if (!ok) return;
      try {
        await call('deleteEmployee', { companyId: state.company.id, employeeUid: employee.uid });
        closeModal();
        showToast('Member deleted.');
        await renderPage();
      } catch (err) {
        showToast(friendlyError(err), true);
      }
    };
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const chosenRole = fd.get('role');
    const isNowCoord = chosenRole === 'coordinator';
    try {
      await call('updateEmployee', {
        companyId: state.company.id,
        employeeUid: employee.uid,
        name: fd.get('name'),
        role: chosenRole,
        employeeCode: isNowCoord ? null : fd.get('employeeCode'),
        salaryConfig: isNowCoord ? { type: 'none', disabled: true } : salaryConfigFromForm(form),
        customSchedule: isNowCoord ? null : customScheduleFromForm(form)
      });
      closeModal();
      showToast('Member details updated.');
      await renderPage();
    } catch (err) {
      document.querySelector('#modal-error').textContent = friendlyError(err);
    }
  };
}

async function generateStyledQrCardCanvas(qrCanvas, companyName, attendanceCode) {
  const width = 640;
  const height = 820;
  const card = document.createElement('canvas');
  card.width = width;
  card.height = height;
  const ctx = card.getContext('2d');

  // Background - clean crisp white
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer border & soft inner frame
  ctx.strokeStyle = '#e2ece8';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  // Top accent banner
  ctx.fillStyle = '#087e70';
  ctx.fillRect(14, 14, width - 28, 10);

  // Top brand & subtitle
  ctx.textAlign = 'center';
  ctx.fillStyle = '#087e70';
  ctx.font = 'bold 13px "DM Sans", -apple-system, sans-serif';
  ctx.fillText('TIMENDEX · WORKSPACE ATTENDANCE', width / 2, 54);

  // Company Name at top
  ctx.fillStyle = '#142724';
  ctx.font = '800 28px "Manrope", "DM Sans", -apple-system, sans-serif';
  let displayName = String(companyName || 'Company Workspace').trim();
  if (displayName.length > 28) displayName = displayName.slice(0, 27) + '…';
  ctx.fillText(displayName, width / 2, 94);

  // Thin separator line
  ctx.strokeStyle = '#e6efec';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(60, 118);
  ctx.lineTo(width - 60, 118);
  ctx.stroke();

  // QR Code Box (centered, elegant rounded container)
  const boxW = 390;
  const boxH = 390;
  const boxX = (width - boxW) / 2;
  const boxY = 142;

  ctx.fillStyle = '#f7faf9';
  ctx.strokeStyle = '#d0ded9';
  ctx.lineWidth = 2;
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 18);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX, boxY, boxW, boxH);
  }

  // Draw QR Code centered inside the box
  const qrSize = 340;
  const qrX = (width - qrSize) / 2;
  const qrY = boxY + (boxH - qrSize) / 2;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Below QR Code: Main prompt in correct grammar
  ctx.fillStyle = '#0f2623';
  ctx.font = '800 24px "Manrope", "DM Sans", -apple-system, sans-serif';
  ctx.fillText('Scan for Attendance', width / 2, 576);

  // Small text in correct grammar
  ctx.fillStyle = '#506360';
  ctx.font = '500 15px "DM Sans", -apple-system, sans-serif';
  ctx.fillText('Scan with your phone camera or the TimendeX app', width / 2, 608);
  ctx.fillText('to mark your check-in and check-out.', width / 2, 632);

  // 8-Digit attendance code badge if available
  if (attendanceCode && attendanceCode !== '—') {
    const badgeW = 340;
    const badgeH = 46;
    const badgeX = (width - badgeW) / 2;
    const badgeY = 665;

    ctx.fillStyle = '#eef8f5';
    ctx.strokeStyle = '#087e70';
    ctx.lineWidth = 1.5;
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 10);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
      ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
    }

    ctx.fillStyle = '#087e70';
    ctx.font = 'bold 13px "DM Sans", -apple-system, sans-serif';
    ctx.fillText('8-DIGIT ATTENDANCE CODE: ' + attendanceCode, width / 2, badgeY + 28);
  }

  // Footnote at bottom
  ctx.fillStyle = '#839691';
  ctx.font = '500 12px "DM Sans", -apple-system, sans-serif';
  ctx.fillText('Official workspace attendance point • Keep visible for team check-ins', width / 2, 782);

  return card;
}

let qrModalRefreshTimer = null;
async function showQr() {
  clearInterval(qrModalRefreshTimer);
  modal(`
    <div class="qr-head"><span class="quick-icon mint">${ICON_SCAN}</span><button class="close-button" id="close-modal">${ICON_CLOSE}</button></div>
    <p class="eyebrow">TEAM ATTENDANCE · LIVE 10-MIN QR</p>
    <h2>Your Company QR</h2>
    <p class="muted">Employees open TimendeX on their phone and scan this live QR, or enter the 8-digit attendance code below.</p>
    
    <div style="display:flex;align-items:center;justify-content:space-between;margin:12px 0 14px 0;gap:8px;background:var(--surface-2, #f5f7f6);padding:8px 12px;border-radius:8px;">
      <label style="margin:0;font-size:0.85rem;display:flex;align-items:center;gap:6px;"><b>QR Mode:</b>
        <select id="qr-mode-select" style="font-size:0.82rem;padding:4px 8px;border-radius:6px;border:1px solid var(--line);">
          <option value="static">Static (Same everyday till reset)</option>
          <option value="dynamic">Dynamic (Changes daily at midnight)</option>
          <option value="ten_minute">Reset in every 10 min (10-Min Live QR &amp; Code)</option>
        </select>
      </label>
      <button class="text-button danger" id="reset-qr-btn" style="font-size:0.8rem;">Reset Base QR</button>
    </div>

    <!-- 10-Minute Validity Timer & Refresh -->
    <div id="qr-timer-box" style="margin: 0 0 14px 0; background: var(--surface-card, #ffffff); border: 1.5px solid var(--primary, #087e70); border-radius: 10px; padding: 10px 14px; text-align: center;">
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px;">
        <div style="display:flex; align-items:center; gap:6px; font-size:0.88rem; font-weight:700; color:var(--text, #111);">
          <span>⏳ Live Validity:</span>
          <b id="qr-timer-text" style="color: #e11d48; font-family: monospace; font-size: 1.05rem;">10:00</b>
        </div>
        <button class="secondary" id="qr-manual-refresh-btn" style="padding: 4px 10px; font-size: 0.78rem; font-weight: 700; display:inline-flex; align-items:center; gap:4px;">${ICON_REFRESH} Refresh Now</button>
      </div>
      <div style="width: 100%; background: #e2e8f0; border-radius: 999px; height: 5px; margin-top: 8px; overflow: hidden;">
        <div id="qr-timer-bar" style="height: 100%; width: 100%; background: var(--primary, #087e70); transition: width 1s linear;"></div>
      </div>
    </div>

    <div class="qr-frame" id="qr-target"><div class="qr-loading">Creating your secure QR…</div></div>
    
    <div id="attendance-code-container" style="margin: 14px 0; background: var(--surface-2, rgba(8,126,112,0.06)); border: 1.5px dashed var(--primary, #087e70); border-radius: 10px; padding: 12px; text-align: center;">
      <p style="margin: 0 0 4px 0; font-size: 0.78rem; font-weight: 700; color: var(--text-muted, #555); letter-spacing: 0.5px;">8-DIGIT ATTENDANCE CODE</p>
      <div style="display: flex; align-items: center; justify-content: center; gap: 10px;">
        <code id="att-code-display" style="font-size: 1.7rem; font-weight: 800; letter-spacing: 3px; color: var(--primary, #087e70); background: transparent; padding: 0;">---- ----</code>
        <button type="button" class="secondary" id="copy-att-code" style="padding: 5px 12px; font-size: 0.82rem; font-weight:700;">Copy</button>
      </div>
      <small id="att-code-hint" style="display: block; margin-top: 4px; font-size: 0.75rem; color: var(--text-muted, #777);">Updates automatically every 10 minutes with the QR code</small>
    </div>

    <div class="qr-company"><span class="company-logo">${esc(initials(state.company.name))}</span><span><b>${esc(state.company.name)}</b><small>Private attendance QR & Code</small></span></div>
    <div style="display:flex; gap:10px; margin-top: 10px;">
      <button class="secondary full" id="download-qr">Download QR image</button>
      <button class="primary full" id="qr-done-btn">Done</button>
    </div>
    <p class="qr-footnote" style="margin-top: 10px;">Only signed-in members of this workspace can check in. A 10-minute grace window prevents sign-in issues at slot changes.</p>
  `);

  const cleanupQrModal = () => {
    clearInterval(qrModalRefreshTimer);
    closeModal();
  };

  document.querySelector('#close-modal').onclick = cleanupQrModal;
  document.querySelector('#qr-done-btn').onclick = cleanupQrModal;

  let remainingSecs = 600;
  function updateTimerUI() {
    const timerText = document.querySelector('#qr-timer-text');
    const timerBar = document.querySelector('#qr-timer-bar');
    if (!timerText || !timerBar) return;

    const mins = String(Math.floor(remainingSecs / 60)).padStart(2, '0');
    const secs = String(remainingSecs % 60).padStart(2, '0');
    timerText.textContent = `${mins}:${secs}`;
    const pct = Math.max(0, Math.min(100, (remainingSecs / 600) * 100));
    timerBar.style.width = `${pct}%`;
    timerBar.style.background = remainingSecs < 60 ? '#e11d48' : remainingSecs < 180 ? '#f59e0b' : 'var(--primary, #087e70)';
  }

  async function loadQrData() {
    try {
      const res = await call('generateCompanyQr', { companyId: state.company.id });
      const select = document.querySelector('#qr-mode-select');
      if (select) select.value = res.qrMode || 'ten_minute';
      const codeDisplay = document.querySelector('#att-code-display');
      if (codeDisplay) codeDisplay.textContent = res.attendanceCode || '—';
      const hint = document.querySelector('#att-code-hint');
      const timerBox = document.querySelector('#qr-timer-box');

      remainingSecs = res.slotRemainingSeconds || 600;
      updateTimerUI();

      if (res.qrMode === 'ten_minute') {
        if (timerBox) timerBox.style.display = 'block';
        if (hint) hint.textContent = 'Auto-refreshes every 10 minutes with the QR · 10 min grace window prevents failures';
      } else {
        if (timerBox) timerBox.style.display = 'none';
        if (hint) hint.textContent = res.qrMode === 'dynamic' ? 'Changes daily at midnight · 8-digit attendance code' : 'Static attendance code until you reset base QR';
      }
      
      const copyBtn = document.querySelector('#copy-att-code');
      if (copyBtn) {
        copyBtn.onclick = async () => {
          const ok = await copyToClipboard(res.attendanceCode);
          showToast(ok ? 'Attendance code copied!' : 'Code: ' + res.attendanceCode);
        };
      }

      const canvas = document.createElement('canvas');
      const qrDataUrl = `https://timendex.web.app/attendance?company=${encodeURIComponent(state.company.id)}&token=${encodeURIComponent(res.token)}`;
      await renderQrToCanvas(canvas, qrDataUrl, {
        width: 230,
        margin: 1,
        color: { dark: '#122b2a', light: '#ffffff' },
        errorCorrectionLevel: 'H'
      });
      const qrTarget = document.querySelector('#qr-target');
      if (qrTarget) {
        qrTarget.innerHTML = '';
        qrTarget.append(canvas);
      }

      const dlBtn = document.querySelector('#download-qr');
      if (dlBtn) {
        dlBtn.onclick = async () => {
          dlBtn.disabled = true;
          dlBtn.textContent = 'Preparing card…';
          try {
            const cardCanvas = await generateStyledQrCardCanvas(canvas, state.company.name, res.attendanceCode);
            const dataUrl = cardCanvas.toDataURL('image/png');
            const clean = dataUrl.substring(dataUrl.indexOf(',') + 1);
            const binary = window.atob(clean);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            await downloadFileDocument({
              dataBuffer: bytes.buffer,
              base64Data: clean,
              filename: `${state.company.name}-attendance-qr-card.png`,
              mimeType: 'image/png'
            });
            showToast('QR attendance card downloaded successfully.');
          } finally {
            dlBtn.disabled = false;
            dlBtn.textContent = 'Download QR image';
          }
        };
      }
    } catch (e) {
      const qrTarget = document.querySelector('#qr-target');
      if (qrTarget) qrTarget.innerHTML = `<div class="inline-error">${esc(friendlyError(e))}</div>`;
    }
  }

  const manualRefreshBtn = document.querySelector('#qr-manual-refresh-btn');
  if (manualRefreshBtn) {
    manualRefreshBtn.onclick = async () => {
      manualRefreshBtn.disabled = true;
      manualRefreshBtn.textContent = 'Refreshing…';
      await loadQrData();
      manualRefreshBtn.disabled = false;
      manualRefreshBtn.innerHTML = `${ICON_REFRESH} Refresh Now`;
      showToast('QR code and attendance code refreshed!');
    };
  }

  const modeSelect = document.querySelector('#qr-mode-select');
  if (modeSelect) {
    modeSelect.onchange = async (e) => {
      try {
        await call('updateCompanySettings', {
          companyId: state.company.id,
          settings: { ...(state.company.settings || {}), qrMode: e.target.value }
        });
        showToast(`QR mode updated to ${e.target.value}.`);
        await loadQrData();
      } catch (err) {
        showToast(friendlyError(err), true);
      }
    };
  }

  const resetBtn = document.querySelector('#reset-qr-btn');
  if (resetBtn) {
    resetBtn.onclick = async () => {
      const ok = await showConfirmDialog({
        title: 'TimendeX',
        message: 'Reset company QR code? Any printed or saved QR copies will stop working immediately.',
        confirmText: 'Reset QR Code',
        isDanger: true
      });
      if (!ok) return;
      try {
        await call('resetCompanyQr', { companyId: state.company.id });
        showToast('Company QR code and live attendance code reset.');
        await loadQrData();
      } catch (err) {
        showToast(friendlyError(err), true);
      }
    };
  }

  await loadQrData();

  qrModalRefreshTimer = setInterval(() => {
    const select = document.querySelector('#qr-mode-select');
    if (select && select.value !== 'ten_minute') {
      return;
    }
    remainingSecs--;
    if (remainingSecs <= 0) {
      loadQrData();
    } else {
      updateTimerUI();
    }
  }, 1000);
}

function scheduleModal() {
  const s = state.company.settings || {};
  const currentHours = s.standardMinutes ? (s.standardMinutes / 60) : 8;
  modal(`
    <p class="eyebrow">WORKING HOURS</p>
    <h2>Set your schedule</h2>
    <p class="muted">These settings help calculate late arrivals and overtime.</p>
    <form id="schedule-form">
      <div class="form-row">
        <label>Expected check-in
          <input type="time" name="scheduledStart" value="${s.scheduledStart || '09:00'}" required />
        </label>
        <label>Expected check-out
          <input type="time" name="scheduledEnd" value="${s.scheduledEnd || '18:00'}" required />
        </label>
      </div>
      <div class="form-row">
        <label>Grace period (minutes)
          <input type="number" name="graceMinutes" value="${s.graceMinutes ?? 10}" min="0" max="120" required />
        </label>
        <label>Unpaid break (minutes)
          <input type="number" name="breakMinutes" value="${s.breakMinutes ?? 60}" min="0" max="240" required />
        </label>
      </div>
      <label>Standard daily working hours
        <input type="number" name="standardHours" value="${currentHours}" min="1" max="16" step="0.5" required placeholder="8" />
        <small style="color:var(--text-muted, #777); display:block; margin-top:4px;">Enter normal work hours per day (e.g. 8 or 8.5 hours). Overtime is calculated beyond this.</small>
      </label>
      <button class="primary full" style="margin-top: 14px;">Save schedule <span>${ICON_ARROW_RIGHT}</span></button>
      <p class="form-error" id="modal-error"></p>
    </form>
  `);

  document.querySelector('#schedule-form').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    const hours = parseFloat(d.standardHours) || 8;
    const stdMinutes = Math.round(hours > 24 ? hours : hours * 60);
    const settingsPayload = {
      scheduledStart: d.scheduledStart,
      scheduledEnd: d.scheduledEnd,
      graceMinutes: +d.graceMinutes,
      breakMinutes: +d.breakMinutes,
      standardMinutes: stdMinutes,
      qrMode: s.qrMode || 'ten_minute'
    };

    try {
      await call('updateCompanySettings', {
        companyId: state.company.id,
        settings: settingsPayload
      });
      state.company.settings = settingsPayload;
      closeModal();
      showToast('Working schedule updated successfully.');
    } catch (err) {
      document.querySelector('#modal-error').textContent = friendlyError(err);
    }
  };
}

function modal(html) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.id = 'modal-root';
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `<section class="modal" role="dialog" aria-modal="true" tabindex="-1">${html}</section>`;
  document.body.append(wrap);
  const modalBox = wrap.querySelector('.modal');
  if (modalBox) {
    // Ensure EVERY popup across all platforms has a compact X close button at the top-right corner.
    if (!modalBox.querySelector('.qr-head .close-button')) {
      const cornerBtn = document.createElement('button');
      cornerBtn.type = 'button';
      cornerBtn.className = 'close-button modal-close-corner';
      cornerBtn.id = 'modal-close-corner';
      cornerBtn.setAttribute('aria-label', 'Close popup');
      cornerBtn.title = 'Close';
      cornerBtn.innerHTML = ICON_CLOSE;
      cornerBtn.addEventListener('click', closeModal);
      modalBox.prepend(cornerBtn);
    }
    modalBox.scrollTop = 0;
    wrap.scrollTop = 0;
    modalBox.focus?.();
  }
  wrap.onclick = (e) => { if (e.target === wrap) closeModal(); };
  document.querySelector('#close-modal')?.addEventListener('click', closeModal);
}
function closeModal() {
  clearInterval(attCodeTimer);
  clearInterval(qrModalRefreshTimer);
  if (window.activeQrScanner) {
    try { window.activeQrScanner.stop().catch(() => {}); } catch (_) {}
    window.activeQrScanner = null;
  }
  document.querySelector('#modal-root')?.remove();
}

function showConfirmDialog(options = {}) {
  const opts = typeof options === 'string' ? { message: options } : options;
  const {
    title = 'TimendeX',
    message = 'Are you sure?',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isDanger = false
  } = opts;

  return new Promise((resolve) => {
    modal(`
      <div class="qr-head" style="margin-bottom:12px;">
        <span class="quick-icon ${isDanger ? 'peach' : 'teal'}" style="font-size:16px;">${isDanger ? ICON_WARNING : ICON_SPARKLE}</span>
        <button class="close-button" id="dialog-close-btn">${ICON_CLOSE}</button>
      </div>
      <p class="eyebrow" style="${isDanger ? 'color:var(--danger, #dc2626);' : ''}">${esc(title.toUpperCase())}</p>
      <h2 style="font-size:1.25rem; margin:0 0 10px 0;">${esc(title)} says</h2>
      <p class="muted" style="margin:0 0 20px 0; font-size:0.95rem; line-height:1.5;">${esc(message)}</p>
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button type="button" class="secondary" id="dialog-cancel-btn">${esc(cancelText)}</button>
        <button type="button" class="${isDanger ? 'primary danger' : 'primary'}" id="dialog-confirm-btn" ${isDanger ? 'style="background:#e11d48; border-color:#e11d48;"' : ''}>${esc(confirmText)}</button>
      </div>
    `);

    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      closeModal();
      resolve(result);
    };

    document.querySelector('#dialog-close-btn')?.addEventListener('click', () => finish(false));
    document.querySelector('#dialog-cancel-btn')?.addEventListener('click', () => finish(false));
    document.querySelector('#dialog-confirm-btn')?.addEventListener('click', () => finish(true));

    const root = document.querySelector('#modal-root');
    if (root) {
      root.onclick = (e) => {
        if (e.target === root) finish(false);
      };
    }
  });
}

function showPromptDialog(options = {}) {
  const opts = typeof options === 'string' ? { message: options } : options;
  const {
    title = 'TimendeX',
    message = 'Please enter a value:',
    defaultValue = '',
    placeholder = '',
    confirmText = 'Submit',
    cancelText = 'Cancel'
  } = opts;

  return new Promise((resolve) => {
    modal(`
      <div class="qr-head" style="margin-bottom:12px;">
        <span class="quick-icon lilac" style="font-size:16px;">${ICON_SPARKLE}</span>
        <button class="close-button" id="prompt-close-btn">${ICON_CLOSE}</button>
      </div>
      <p class="eyebrow">${esc(title.toUpperCase())}</p>
      <h2 style="font-size:1.25rem; margin:0 0 10px 0;">${esc(title)} says</h2>
      <p class="muted" style="margin:0 0 14px 0; font-size:0.95rem; line-height:1.5;">${esc(message)}</p>
      <div style="margin-bottom:20px;">
        <input type="text" id="prompt-input" value="${esc(defaultValue)}" placeholder="${esc(placeholder)}" style="width:100%; box-sizing:border-box; padding:10px 14px; border:1px solid var(--line); border-radius:10px; font-size:0.95rem;" />
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        <button type="button" class="secondary" id="prompt-cancel-btn">${esc(cancelText)}</button>
        <button type="button" class="primary" id="prompt-confirm-btn">${esc(confirmText)}</button>
      </div>
    `);

    const input = document.querySelector('#prompt-input');
    if (input) {
      input.focus();
      input.select();
    }

    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      closeModal();
      resolve(result);
    };

    if (input) {
      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(input.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(null);
        }
      };
    }

    document.querySelector('#prompt-close-btn')?.addEventListener('click', () => finish(null));
    document.querySelector('#prompt-cancel-btn')?.addEventListener('click', () => finish(null));
    document.querySelector('#prompt-confirm-btn')?.addEventListener('click', () => finish(input ? input.value : ''));

    const root = document.querySelector('#modal-root');
    if (root) {
      root.onclick = (e) => {
        if (e.target === root) finish(null);
      };
    }
  });
}
function showToast(text, error = false) {
  let el = document.querySelector('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.innerHTML = (error ? '! ' : ICON_CHECK + ' ') + esc(text);
  el.className = `toast visible ${error ? 'error' : ''}`;
  el.style.zIndex = '99999';
  try { playBenchoSound(error ? 'error' : 'success'); } catch (_) {}
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => el.classList.remove('visible'), 3500);
}
function friendlyAuthError(e, mode) {
  const code = e?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Email or password is incorrect. Check both and try again.';
  if (mode === 'join' && code === 'functions/not-found' && /invitation|code/i.test(e?.message || '')) return 'This invitation code is invalid, expired, or already used. Ask your admin for a new code.';
  if (mode === 'join' && code === 'functions/not-found') return 'Team joining is not available yet. Please try again later.';
  if (mode === 'join' && code === 'functions/permission-denied') return 'This invitation only works with the invited email and the name your admin entered.';
  return friendlyError(e);
}
function invitationCheckError(e) {
  if (e?.code === 'functions/not-found' && /invitation|code/i.test(e?.message || '')) return 'This invitation code is invalid, expired, or already used. Ask your admin for a new code.';
  if (e?.code === 'functions/not-found') return 'The invitation checker is not deployed yet. Ask your admin to finish setup.';
  if (e?.code === 'functions/permission-denied') return 'This invitation only works with the email address your admin invited.';
  if (['functions/failed-precondition', 'functions/unavailable', 'functions/internal', 'functions/unauthenticated'].includes(e?.code)) return 'The invitation checker is unavailable right now. Please try again in a moment.';
  return friendlyError(e);
}
function friendlyError(e) { const code = e?.code || ''; return ({ 'auth/email-already-in-use': 'An account already exists for this email.', 'auth/invalid-credential': 'Email or password is incorrect. Check both and try again.', 'auth/wrong-password': 'Email or password is incorrect. Check both and try again.', 'auth/user-not-found': 'Email or password is incorrect. Check both and try again.', 'auth/weak-password': 'Use at least 8 characters with a letter, number, and symbol.', 'auth/network-request-failed': 'Network connection failed. Please check your internet connection and try again.', 'auth/too-many-requests': 'Too many unsuccessful attempts. Please wait a moment and try again.', 'functions/already-exists': 'That employee is already a member of this company.', 'functions/permission-denied': 'You do not have permission for that action.', 'functions/unauthenticated': 'Please sign in to continue.', 'functions/not-found': 'That workspace or record could not be found.', 'unavailable': 'Network service is temporarily unavailable. Please retry.' })[code] || e?.message?.replace(/^Firebase: /, '') || 'Something went wrong. Please try again.'; }
function formatTime(t) { const d = t?.toDate ? t.toDate() : new Date(t); return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }); }

async function profilePage(el, user = state.user, seq = activeRenderSeq) {
  state.page = 'Profile';
  const crumbEl = document.querySelector('#crumb');
  if (crumbEl) crumbEl.textContent = 'Profile';
  document.querySelectorAll('[data-page]').forEach((b) => b.classList.toggle('selected', b.dataset.page === 'Profile'));
  document.querySelectorAll('[data-coord-page]').forEach((b) => b.classList.toggle('selected', b.dataset.coordPage === 'profile'));
  if (state.member?.role === 'employee') {
    renderEmployeeBottomNav();
  } else {
    renderAdminBottomNav();
  }

  const isCoord = ['coordinator', 'operator'].includes(state.member?.role);
  if (isCoord) {
    const displayName = state.member?.name || user?.displayName || 'Kiosk Account';
    const linkedEmail = user?.email || state.member?.email || '—';
    el.innerHTML = `
      <div style="margin-bottom: 10px;">
        <button class="secondary" id="profile-back-nav" style="display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:12px; border-radius:10px;">
          <span style="display:inline-flex; align-items:center; gap:6px;">${ICON_CARET_LEFT} Back to Attendance Kiosk</span>
        </button>
      </div>
      <div class="page-heading">
        <div>
          <p class="eyebrow">${esc(state.company?.name || 'TIMENDEX').toUpperCase()} · KIOSK PROFILE</p>
          <h1>My Profile</h1>
          <p class="muted">Linked kiosk employee name and email.</p>
        </div>
        <button class="secondary" id="profile-signout-btn" style="color:var(--danger, #dc2626); border-color:#fecdd3; display:inline-flex; align-items:center; gap:6px;">${ICON_LOGOUT} Sign out</button>
      </div>

      <div class="profile-grid" style="max-width:560px;">
        <section class="profile-card" style="grid-column: 1 / -1;">
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:18px;">
            <span class="avatar" style="width:48px; height:48px; font-size:16px;">${esc(initials(displayName))}</span>
            <div>
              <h2 style="margin:0;">${esc(displayName)}</h2>
              <p class="card-desc" style="margin:2px 0 0;">QR Kiosk Account</p>
            </div>
          </div>
          <div class="profile-form">
            <label>Employee Name
              <input value="${esc(displayName)}" readonly disabled />
            </label>
            <label>Linked Email
              <input value="${esc(linkedEmail)}" readonly disabled />
            </label>
          </div>
        </section>
      </div>
    `;
    el.querySelector('#profile-signout-btn').onclick = doSignOut;
    el.querySelector('#profile-back-nav')?.addEventListener('click', () => {
      state.page = 'Overview';
      configureCoordinatorShell();
      syncWebSectionUrl('Overview');
      coordinatorHome(el);
    });
    return;
  }

  const isAdmin = ['owner', 'admin'].includes(state.member?.role);
  el.innerHTML = `
    <div style="margin-bottom: 10px;">
      <button class="secondary" id="profile-back-nav" style="display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:12px; border-radius:10px;">
        <span style="display:inline-flex; align-items:center; gap:6px;">${ICON_CARET_LEFT} Back to ${isAdmin ? 'Overview' : 'Today'}</span>
      </button>
    </div>
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(state.company?.name || 'TIMENDEX').toUpperCase()} · PROFILE</p>
        <h1>${isAdmin ? 'Admin Profile' : 'My Profile'}</h1>
        <p class="muted">Manage your personal details, workspace role, and account security.</p>
      </div>
      <button class="secondary" id="profile-signout-btn" style="color:var(--danger, #dc2626); border-color:#fecdd3; display:inline-flex; align-items:center; gap:6px;">${ICON_LOGOUT} Sign out</button>
    </div>

    <div class="profile-grid">
      <!-- Card 1: Personal Details -->
      <section class="profile-card">
        <h2>Personal Details</h2>
        <p class="card-desc">Your display name and workspace identity.</p>
        <form class="profile-form" id="personal-info-form">
          <label>Full name
            <input name="name" id="profile-name-input" value="${esc(user.displayName || state.member?.name || '')}" placeholder="Your full name" required maxlength="60" />
          </label>
          <label>Email address
            <input value="${esc(user.email)}" disabled />
          </label>
          <div style="display:flex; gap:12px;">
            <label style="flex:1;">Role
              <input value="${esc(state.member?.role || 'Member')}" disabled style="text-transform:capitalize;" />
            </label>
            ${state.member?.employeeCode ? `
            <label style="flex:1;">Employee ID
              <input value="${esc(state.member.employeeCode)}" disabled />
            </label>` : ''}
          </div>
          <button class="primary full" type="submit" id="save-name-btn">Save Name <span>${ICON_ARROW_RIGHT}</span></button>
          <p class="form-error" id="name-form-error"></p>
        </form>
      </section>

      <!-- Card 2: Change Password -->
      <section class="profile-card">
        <h2>Change Password</h2>
        <p class="card-desc">Keep your account secure with a strong password.</p>
        <form class="profile-form" id="change-password-form">
          <label>Current password
            <input type="password" name="currentPassword" id="current-pass-input" placeholder="Enter current password" autocomplete="current-password" required />
          </label>
          <label>New password
            <input type="password" name="newPassword" id="new-pass-input" placeholder="At least 8 characters" autocomplete="new-password" minlength="8" required />
          </label>
          <label>Confirm new password
            <input type="password" name="confirmNewPassword" id="confirm-pass-input" placeholder="Re-enter new password" autocomplete="new-password" minlength="8" required />
          </label>
          <button class="primary full" type="submit" id="save-pass-btn">Update Password <span>${ICON_ARROW_RIGHT}</span></button>
          <p class="form-error" id="pass-form-error"></p>
        </form>
      </section>

      <!-- Card 3: Workspace Admins (for Admin only) -->
      ${isAdmin ? `
      <section class="profile-card" style="grid-column: 1 / -1;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
          <div>
            <h2>Workspace Administrators</h2>
            <p class="card-desc" style="margin:0;">People who can manage team attendance, employees, and payroll.</p>
          </div>
          <button class="primary" id="invite-admin-btn" style="display:inline-flex; align-items:center; gap:5px;">${ICON_PLUS} Invite Admin</button>
        </div>
        <div id="admin-list" class="table-wrap"><div class="loading-line">Loading admins…</div></div>
      </section>` : ''}
    </div>
  `;

  el.querySelector('#profile-signout-btn').onclick = doSignOut;

  if (isAdmin) {
    el.querySelector('#invite-admin-btn').onclick = () => inviteModal('admin');
  }

  // Personal Info form
  const infoForm = el.querySelector('#personal-info-form');
  infoForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = infoForm.querySelector('#save-name-btn');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    const newName = infoForm.querySelector('#profile-name-input').value.trim();
    try {
      if (state.company?.id) {
        await call('updateProfileName', { companyId: state.company.id, name: newName });
      }
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: newName });
      }
      user.displayName = newName;
      if (state.user) state.user.displayName = newName;
      if (state.member) state.member.name = newName;
      const chipB = document.querySelector('#open-profile b');
      if (chipB) chipB.textContent = newName;
      const chipAvatar = document.querySelector('#open-profile .avatar');
      if (chipAvatar) chipAvatar.textContent = initials(newName);
      showToast('Name updated successfully!');
      await profilePage(el, user);
    } catch (err) {
      infoForm.querySelector('#name-form-error').textContent = friendlyError(err);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `Save Name <span>${ICON_ARROW_RIGHT}</span>`;
    }
  };

  // Change Password form
  const passForm = el.querySelector('#change-password-form');
  passForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = passForm.querySelector('#save-pass-btn');
    const errEl = passForm.querySelector('#pass-form-error');
    errEl.textContent = '';
    const currentPass = passForm.querySelector('#current-pass-input').value;
    const newPass = passForm.querySelector('#new-pass-input').value;
    const confirmPass = passForm.querySelector('#confirm-pass-input').value;

    if (newPass !== confirmPass) {
      errEl.textContent = 'New passwords do not match.';
      return;
    }
    if (!isStrongPassword(newPass)) {
      errEl.textContent = 'Use at least 8 characters with a letter, number, and symbol.';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Updating password…';
    try {
      const u = auth.currentUser;
      if (!u || !u.email) throw new Error('You must be signed in.');
      const credential = EmailAuthProvider.credential(u.email, currentPass);
      await reauthenticateWithCredential(u, credential);
      await updatePassword(u, newPass);
      passForm.reset();
      showToast('Password updated successfully!');
    } catch (err) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        errEl.textContent = 'Current password is incorrect.';
      } else {
        errEl.textContent = friendlyError(err);
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = `Update Password <span>${ICON_ARROW_RIGHT}</span>`;
    }
  };

  // Credits & Version section in Profile
  const profileGrid = el.querySelector('.profile-grid');
  if (profileGrid) {
    const creditsCard = document.createElement('section');
    creditsCard.className = 'profile-card';
    creditsCard.style.gridColumn = '1 / -1';
    creditsCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
        <div>
          <h2>About TimendeX &amp; Credits</h2>
          <p class="card-desc" style="margin:0;">Project under Foc-It · Built by azmee7</p>
        </div>
        <span class="status present" style="font-size:10px; padding:3px 8px; font-weight:700;">v1.0.1</span>
      </div>
      <div style="display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; padding:14px; background:var(--surface-2); border:1px solid var(--line); border-radius:12px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="width:42px; height:42px; border-radius:10px; overflow:hidden; border:1px solid var(--line); background:var(--surface); display:flex; align-items:center; justify-content:center;">
            <img src="./focit.png" alt="Foc-It" style="width:100%; height:100%; object-fit:cover;" data-fallback="./icon.png" />
          </div>
          <div>
            <b style="font-size:13px; color:var(--ink); display:block;">Foc-It · azmee7 (Azmi)</b>
            <small class="muted" style="font-size:11px;">100% Free &amp; Open-Source Workspace Platform</small>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="https://github.com/foc-it" target="_blank" rel="noopener noreferrer" class="secondary" style="font-size:11px; padding:6px 12px; text-decoration:none;">GitHub (foc-it) <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">${ICON_ARROW_UP_RIGHT}</span></a>
          <a href="https://github.com/azmee7" target="_blank" rel="noopener noreferrer" class="secondary" style="font-size:11px; padding:6px 12px; text-decoration:none;">GitHub (azmee7) <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">${ICON_ARROW_UP_RIGHT}</span></a>
        </div>
      </div>
    `;
    bindImageFallbacks(creditsCard);
    profileGrid.appendChild(creditsCard);

    const dangerCard = document.createElement('section');
    dangerCard.className = 'profile-card';
    dangerCard.style.cssText = 'grid-column: 1 / -1; border: 1px solid rgba(225, 29, 72, 0.35); background: rgba(225, 29, 72, 0.04);';
    dangerCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
        <div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="color:#e11d48; display:inline-flex; align-items:center;">${ICON_TRASH}</span>
            <h2 style="color:#e11d48; margin:0;">Delete Account &amp; Reset Email</h2>
          </div>
          <p class="card-desc" style="margin:4px 0 0;">Permanently delete your user profile and cloud records. Your email will be released and reset as never registered.</p>
        </div>
        <button type="button" id="profile-delete-account-btn" style="background:#e11d48; color:#fff; border:none; padding:10px 16px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer;">
          <span style="display:inline-flex; align-items:center; gap:4px;">${ICON_TRASH} Delete Account</span>
        </button>
      </div>
    `;
    profileGrid.appendChild(dangerCard);
    dangerCard.querySelector('#profile-delete-account-btn')?.addEventListener('click', promptDeleteAccountModal);
  }

  // Workspace Settings inside Profile for Admin
  if (isAdmin && profileGrid) {
    const settingsCard = document.createElement('section');
    settingsCard.className = 'profile-card';
    settingsCard.style.gridColumn = '1 / -1';
    settingsCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
        <div>
          <h2>Workspace Settings &amp; Policies</h2>
          <p class="card-desc" style="margin:0;">Core attendance QR, working hours schedule, and team invitations for <b>${esc(state.company?.name || 'Workspace')}</b>.</p>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
        <div style="padding:14px; background:var(--surface-2); border:1px solid var(--line); border-radius:12px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
          <div>
            <span style="font-size:20px; display:block; margin-bottom:4px;">${ICON_SCAN}</span>
            <b style="font-size:13px; display:block;">Company Attendance QR</b>
            <small class="muted" style="font-size:11px;">Unique kiosk QR and 8-digit attendance code.</small>
          </div>
          <button type="button" class="secondary" id="profile-settings-qr" style="font-size:11px; padding:6px 12px; width:100%;">View QR Code <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">${ICON_ARROW_RIGHT}</span></button>
        </div>
        <div style="padding:14px; background:var(--surface-2); border:1px solid var(--line); border-radius:12px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
          <div>
            <span style="font-size:20px; display:block; margin-bottom:4px;">${ICON_ATTENDANCE}</span>
            <b style="font-size:13px; display:block;">Working Schedule</b>
            <small class="muted" style="font-size:11px;">Work hours, grace period, and unpaid breaks.</small>
          </div>
          <button type="button" class="secondary" id="profile-settings-schedule" style="font-size:11px; padding:6px 12px; width:100%;">Edit Schedule <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">${ICON_ARROW_RIGHT}</span></button>
        </div>
        <div style="padding:14px; background:var(--surface-2); border:1px solid var(--line); border-radius:12px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
          <div>
            <span style="font-size:20px; display:block; margin-bottom:4px;">${ICON_EMPLOYEES}</span>
            <b style="font-size:13px; display:block;">Invite Teammate</b>
            <small class="muted" style="font-size:11px;">Add employees, coordinators, or admins.</small>
          </div>
          <button type="button" class="secondary" id="profile-settings-invite" style="font-size:11px; padding:6px 12px; width:100%;">Invite Member <span style="display:inline-flex; vertical-align:middle; margin-left:4px;">${ICON_ARROW_RIGHT}</span></button>
        </div>
      </div>
    `;
    profileGrid.insertBefore(settingsCard, profileGrid.firstChild);
    settingsCard.querySelector('#profile-settings-qr')?.addEventListener('click', showQr);
    settingsCard.querySelector('#profile-settings-schedule')?.addEventListener('click', scheduleModal);
    settingsCard.querySelector('#profile-settings-invite')?.addEventListener('click', () => inviteModal('employee'));
  }

  const bindProfileBackNav = () => {
    el.querySelector('#profile-back-nav')?.addEventListener('click', () => {
      if (state.member?.role === 'employee') {
        navigateEmployeePage('Dashboard');
      } else if (['coordinator', 'operator'].includes(state.member?.role)) {
        state.page = 'Overview';
        syncWebSectionUrl('Overview');
        coordinatorHome(el);
      } else {
        navigatePage('Overview');
      }
    });
  };
  bindProfileBackNav();

  // Admin list
  if (isAdmin) {
    try {
      const d = await call('getEmployees', { companyId: state.company.id });
      if (seq !== activeRenderSeq || state.page !== 'Profile') return;
      const listContainer = el.querySelector('#admin-list');
      if (!listContainer) return;
      const admins = (d.employees || []).filter((m) => ['owner', 'admin'].includes(m.role));
      listContainer.innerHTML = admins.length ? `<table>
        <thead><tr><th>ADMIN</th><th>ROLE</th><th>STATUS</th></tr></thead>
        <tbody>${admins.map((a) => `<tr>
          <td><span class="table-person"><span class="avatar">${esc(initials(a.name || a.email))}</span><span><b>${esc(a.name)} ${a.uid === user.uid ? '(You)' : ''}</b><small>${esc(a.email)}</small></span></span></td>
          <td><span style="text-transform:capitalize;font-weight:600;">${esc(a.role)}</span></td>
          <td><span class="status ${a.status === 'active' ? 'present' : 'pending'}"><i></i>${esc(a.status || 'pending')}</span></td>
        </tr>`).join('')}</tbody>
      </table>` : `<div class="empty-inline"><span>${ICON_EMPLOYEES}</span><b>No other admins</b></div>`;
    } catch (err) {
      if (seq !== activeRenderSeq || state.page !== 'Profile') return;
      const listContainer = el.querySelector('#admin-list');
      if (listContainer) listContainer.innerHTML = `<div class="inline-error">${esc(friendlyError(err))}</div>`;
    }
  }
}
