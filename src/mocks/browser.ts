import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { realSignIn } from './real-sign-in';

const RELOAD_FLAG = 'glasfaser.tw.mock.reloaded';

/** Waits until a Service Worker controls this page (it claims the page right after activating). */
function waitForControl(ms: number) {
  if (navigator.serviceWorker.controller) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const done = () => resolve(!!navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', done, { once: true });
    setTimeout(done, ms);
  });
}

/**
 * Starts the mock API in a Service Worker. Requests it does not know go to the network unchanged.
 *
 * A page the worker does not control (after a hard reload, or with DevTools "Bypass for network")
 * would send API calls to the Next server and get 404 pages. Then we reload once, which hands the
 * page to the worker; if that does not help, we fail loudly instead of showing a broken login.
 */
export async function startMockApi(): Promise<'ready' | 'reloading'> {
  // The first handler that fits wins, so the real sign-in hides the one of the mock.
  const real = process.env.NEXT_PUBLIC_API_MOCKING === 'partial' ? realSignIn : [];
  await setupWorker(...real, ...handlers).start({ onUnhandledRequest: 'bypass', quiet: true });
  if (await waitForControl(1500)) {
    sessionStorage.removeItem(RELOAD_FLAG);
    return 'ready';
  }
  if (!sessionStorage.getItem(RELOAD_FLAG)) {
    sessionStorage.setItem(RELOAD_FLAG, '1');
    window.location.reload();
    return 'reloading';
  }
  sessionStorage.removeItem(RELOAD_FLAG);
  throw new Error('The mock API service worker does not control this page.');
}
