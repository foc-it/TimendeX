import './style.css';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, firebaseReady, missingFirebaseKeys } from './firebase.js';
import { initWebRouteCapture } from './web-routing.js';
import { renderApp } from './ui.js';

initWebRouteCapture();

const root = document.querySelector('#app');
const splashStartedAt = performance.now();
const splashDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 250 : 1500;
const savedTheme = localStorage.getItem('sp-theme');
document.documentElement.dataset.theme = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : 'light';
const renderAfterSplash = (context) => {
  const remaining = Math.max(0, splashDuration - (performance.now() - splashStartedAt));
  window.setTimeout(() => renderApp(root, context), remaining);
};
if (!firebaseReady) {
  renderAfterSplash({ mode: 'setup', missingFirebaseKeys });
} else {
  let initialAuthState = true;
  onAuthStateChanged(auth, (user) => {
    if (window.isAuthProcessing) return;
    const context = { mode: user ? 'signed-in' : 'signed-out', user };
    if (initialAuthState) {
      initialAuthState = false;
      renderAfterSplash(context);
    } else {
      renderApp(root, context);
    }
  });
}
