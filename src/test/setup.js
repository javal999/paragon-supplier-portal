import '@testing-library/jest-dom';
import { afterEach } from 'vitest';
import { DRAFT_KEY_PREFIX } from '@pages-v2/rfx/responseDraft';

// RFx UX S-01 — a supplier response form keeps what is typed in localStorage.
// jsdom's localStorage outlives a test, so one spec's typed answers would open
// in the next spec's form. Only those keys are dropped; every other stored
// value keeps its existing lifetime.
afterEach(() => {
  try {
    const store = globalThis.localStorage;
    if (!store) return;
    const keys = Array.from({ length: store.length }, (_, i) => store.key(i) ?? '');
    keys.filter((k) => k.startsWith(DRAFT_KEY_PREFIX)).forEach((k) => store.removeItem(k));
  } catch {
    // A test environment without storage keeps nothing to clear.
  }
});

// jsdom does not implement ResizeObserver, which recharts' ResponsiveContainer
// (used by BuyerDashboard and other chart pages) requires on mount.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = /** @type {typeof ResizeObserver} */ (
    /** @type {unknown} */ (ResizeObserverStub)
  );
}

// PERF — two warnings React and recharts print thousands of times per run, each
// one a stack capture plus a pipe write to the reporter (a 30 MB log on CI). Both
// are about the TEST HARNESS, not the page under test: an update landing outside
// act() from a TanStack Query resolution, and a chart measured at 0×0 because
// jsdom has no layout. Every other console.error passes through untouched, and
// a spec that spies on either installs its spy over this wrapper.
const HARNESS_NOISE = [/not wrapped in act\(/, /The width\(0\) and height\(0\) of chart/];
/**
 * @param {(...args: unknown[]) => void} real
 * @returns {(...args: unknown[]) => void}
 */
const quieted =
  (real) =>
  (...args) => {
    const first = typeof args[0] === 'string' ? args[0] : '';
    if (HARNESS_NOISE.some((re) => re.test(first))) return;
    real(...args);
  };
console.error = quieted(console.error.bind(console));
console.warn = quieted(console.warn.bind(console));
