// ────────────────────────────────────────────────────────────────────────────
// Q1 2027 DATA SET — the opt-in.
//
// The portal's normal sample data is unchanged. A browser that opens the link
// below gets the connected Q1 2027 data set instead, as it stands on the Monday
// of the chosen week (1 to 12 = W01 January to W04 March 2027):
//
//   <host>/?data=q1-2027&week=5     start the data set at week 5; remembered
//   <host>/?data=default            go back to the normal sample data
//
// The supplier user test (`?ut=1`, `utMode.js`) always wins: a browser in test
// mode never gets this data set, so a session cannot start on the wrong data.
//
// Read once, when the first fixture module loads: the clock and every seed are
// fixed for the page load. Changing the week reloads the page.
// ────────────────────────────────────────────────────────────────────────────

import { UT_MODE_KEY } from './utMode';

export const DATASET_KEY = 'paragon.dataset';
export const Q1_DATASET = 'q1-2027';
/** Weeks in the data set: W01 January to W04 March 2027. */
export const Q1_WEEK_COUNT = 12;
/** Monday of ISO week 1, 2027. */
export const Q1_FIRST_MONDAY = '2027-01-04';

/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} DatasetStorage */

/**
 * @param {unknown} value
 * @returns {number} a week from 1 to 12; anything else is week 1
 */
function weekOf(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= Q1_WEEK_COUNT ? n : 1;
}

/**
 * The chosen Q1 week, or null for the normal sample data.
 * @param {DatasetStorage | null} storage
 * @param {{ search?: string; hash?: string } | undefined} location
 * @returns {number | null}
 */
export function resolveDatasetWeek(storage, location) {
  const hash = location?.hash ?? '';
  const at = hash.indexOf('?');
  const params = [
    new URLSearchParams(location?.search ?? ''),
    new URLSearchParams(at < 0 ? '' : hash.slice(at + 1))
  ];
  const asked = params.find((p) => p.has('data'));
  const ut = params.find((p) => p.has('ut'))?.get('ut');
  if (ut === '1') return null;
  try {
    if (ut !== '0' && storage?.getItem(UT_MODE_KEY) === '1') return null;
    if (asked) {
      if (asked.get('data') !== Q1_DATASET) {
        storage?.removeItem(DATASET_KEY);
        return null;
      }
      const week = weekOf(asked.get('week'));
      storage?.setItem(DATASET_KEY, `${Q1_DATASET}|${week}`);
      return week;
    }
    const [name, week] = (storage?.getItem(DATASET_KEY) ?? '').split('|');
    return name === Q1_DATASET ? weekOf(week) : null;
  } catch {
    // Storage refused: the link still works for this page load.
    return asked?.get('data') === Q1_DATASET ? weekOf(asked.get('week')) : null;
  }
}

/** @returns {DatasetStorage | null} */
function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The Q1 week of this page load (1 to 12), or null: the normal sample data. */
export const Q1_WEEK = resolveDatasetWeek(browserStorage(), globalThis.location);

/**
 * The Monday of a Q1 week.
 * @param {number} week
 * @returns {string}
 */
export const q1Monday = (week) =>
  new Date(Date.parse(`${Q1_FIRST_MONDAY}T00:00:00.000Z`) + (week - 1) * 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);

/**
 * The page address that opens a Q1 week, or the normal data for null. The
 * page's own route (the hash) is kept without its query.
 * @param {number | null} week
 * @param {{ pathname: string; hash: string }} location
 * @returns {string}
 */
export function datasetHref(week, location) {
  const query = week === null ? 'data=default' : `data=${Q1_DATASET}&week=${week}`;
  return `${location.pathname}?${query}${location.hash.split('?')[0]}`;
}
