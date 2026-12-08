// ────────────────────────────────────────────────────────────────────────────
// Supplier user test — the opt-in.
//
// The prepared setup and the saved work (`utSupplierSeed.js`, `withCommandLog.js`)
// run only when a participant opens the test link. Every other visitor gets the
// portal as it was: sample data from the fixtures, and a reload resets.
//
//   <host>/#/login?ut=1     start the test mode; this browser remembers it
//   <host>/?ut=1#/login     the same, for a link that cannot carry a hash query
//   <host>/#/login?ut=0     leave it, and clear the saved work
//
// Two answers come back, because they fail apart: `setup` (apply the two PTI
// setups) and `keep` (also save and replay the participant's work). A browser
// that refuses storage still gets the setup, but `keep` is false, so the banner
// does not promise what will not happen (`isWorkKept`).
// ────────────────────────────────────────────────────────────────────────────

/** The flag that makes a browser remember the test mode. */
export const UT_MODE_KEY = 'paragon.utMode';
const PROBE_KEY = 'paragon.utProbe';

/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} UtStorage */

/**
 * The value of `ut` in the page address: the search part first, then a query
 * written after the hash route.
 * @param {{ search?: string; hash?: string }} location
 * @returns {string | null}
 */
function readUtParam(location) {
  const fromSearch = new URLSearchParams(location.search ?? '').get('ut');
  if (fromSearch !== null) return fromSearch;
  const hash = location.hash ?? '';
  const at = hash.indexOf('?');
  return at < 0 ? null : new URLSearchParams(hash.slice(at + 1)).get('ut');
}

/**
 * True when a write and a delete both work. Reading `localStorage` is not
 * enough: a full or restricted store lets the read pass and refuses the write.
 * @param {UtStorage} storage
 * @returns {boolean}
 */
function canWrite(storage) {
  try {
    storage.setItem(PROBE_KEY, '1');
    storage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Decide the test mode for this page load.
 * @param {UtStorage | null} storage `null` where the browser offers none
 * @param {{ search?: string; hash?: string }} location
 * @param {string[]} savedKeys the keys that hold the participant's work; `ut=0` removes them
 * @returns {{ setup: boolean; keep: boolean }}
 */
export function resolveUtMode(storage, location, savedKeys) {
  const param = readUtParam(location);
  const writable = storage !== null && canWrite(storage);

  if (param === '0') {
    if (storage) {
      try {
        storage.removeItem(UT_MODE_KEY);
        for (const key of savedKeys) storage.removeItem(key);
      } catch (err) {
        console.error('[UT setup] the saved work could not be cleared:', err);
      }
    }
    return { setup: false, keep: false };
  }

  if (param === '1') {
    if (storage && writable) storage.setItem(UT_MODE_KEY, '1');
    return { setup: true, keep: writable };
  }

  // No link: only a browser that remembers the mode, and can still write, continues it.
  let remembered = false;
  try {
    remembered = storage?.getItem(UT_MODE_KEY) === '1';
  } catch {
    remembered = false;
  }
  return remembered && writable ? { setup: true, keep: true } : { setup: false, keep: false };
}

let workKept = false;

/**
 * Set once at startup, before the first render.
 * @param {boolean} kept
 */
export function setWorkKept(kept) {
  workKept = kept;
}

/**
 * True only when this page load saves the participant's work for a reload.
 * The sample-data banner reads it, so its promise matches what happens.
 * @returns {boolean}
 */
export function isWorkKept() {
  return workKept;
}
