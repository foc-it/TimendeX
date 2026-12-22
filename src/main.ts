import './style.css';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, firebaseReady, missingFirebaseKeys } from './firebase.ts';
import { initWebRouteCapture } from './web-routing.ts';
import { applyPerformanceTier, bindMemoryPressureCleanup } from './perf.ts';
import { renderApp } from './ui.js';

applyPerformanceTier();
bindMemoryPressureCleanup();
initWebRouteCapture();

const root = document.querySelector<HTMLElement>('#app');
const splashStartedAt = performance.now();
const splashDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 250 : 1500;
const savedTheme = localStorage.getItem('sp-theme');
document.documentElement.dataset.theme = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : 'light';

interface RenderContext {
  mode: 'setup' | 'signed-in' | 'signed-out';
  missingFirebaseKeys?: readonly string[];
  user?: User | null;
}

const renderAfterSplash = (context: RenderContext): void => {
  const remaining = Math.max(0, splashDuration - (performance.now() - splashStartedAt));
  window.setTimeout(() => renderApp(root, context), remaining);
};

if (!firebaseReady || !auth) {
  renderAfterSplash({ mode: 'setup', missingFirebaseKeys });
} else {
  let initialAuthState = true;
  onAuthStateChanged(auth, (user) => {
    if ((window as Window & { isAuthProcessing?: boolean }).isAuthProcessing) return;
    const context: RenderContext = { mode: user ? 'signed-in' : 'signed-out', user };
    if (initialAuthState) {
      initialAuthState = false;
      renderAfterSplash(context);
    } else {
      renderApp(root, context);
    }
  });
}
