// ────────────────────────────────────────────────────────────────────────────
// THE WEEKLY PAGE'S DRAFT — pure over an injected storage (owner decision
// 2026-12-17).
//
// "Save as draft" keeps a supplier's unsaved edits in THIS BROWSER, per
// supplier and per week, so a long list can be finished later. A draft sends
// nothing: no verb, no store. The app has no backend yet, so the draft does not
// follow the supplier to another device — the page says so.
//
// A stored value that cannot be read is reported as `unreadable`, never
// guessed at and never silently dropped.
// ────────────────────────────────────────────────────────────────────────────

/** @import { RowForm } from './weeklyConfirmationForm' */

/**
 * @typedef {{
 *   readonly status: 'none' | 'ok' | 'unreadable';
 *   readonly savedAt: string | null;
 *   readonly rows: Record<string, RowForm>;
 * }} StoredDraft
 */

/**
 * @param {string} supplierId
 * @param {string} week
 */
export const weeklyDraftKey = (supplierId, week) => `paragon.weeklyDraft.${supplierId}.${week}`;

/** @returns {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null} */
const browserStorage = () => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/**
 * @param {unknown} v
 * @returns {v is RowForm}
 */
const isRowForm = (v) => {
  if (!v || typeof v !== 'object') return false;
  const r = /** @type {Record<string, unknown>} */ (v);
  return (
    typeof r.soh === 'string' &&
    typeof r.feedstock === 'string' &&
    Array.isArray(r.runs) &&
    r.runs.every((run) => {
      const x = /** @type {Record<string, unknown> | null} */ (run);
      return !!x && typeof x.qty === 'string' && typeof x.date === 'string';
    })
  );
};

/**
 * @param {string} key
 * @param {Pick<Storage, 'getItem'> | null} [storage]
 * @returns {StoredDraft}
 */
export function readWeeklyDraft(key, storage = browserStorage()) {
  /** @type {StoredDraft} */
  const unreadable = { status: 'unreadable', savedAt: null, rows: {} };
  if (storage === null) return { status: 'none', savedAt: null, rows: {} };
  let raw;
  try {
    raw = storage.getItem(key);
  } catch {
    return unreadable;
  }
  if (raw === null) return { status: 'none', savedAt: null, rows: {} };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.savedAt !== 'string')
      return unreadable;
    const rows = parsed.rows;
    if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return unreadable;
    for (const row of Object.values(rows)) if (!isRowForm(row)) return unreadable;
    const codes = Object.keys(rows);
    return codes.length === 0
      ? { status: 'none', savedAt: null, rows: {} }
      : { status: 'ok', savedAt: parsed.savedAt, rows };
  } catch {
    return unreadable;
  }
}

/**
 * Store the draft; an empty draft removes the key. False when the browser
 * refused the write.
 * @param {string} key
 * @param {{ savedAt: string; rows: Record<string, RowForm> }} draft
 * @param {Pick<Storage, 'setItem' | 'removeItem'> | null} [storage]
 */
export function writeWeeklyDraft(key, draft, storage = browserStorage()) {
  if (storage === null) return false;
  try {
    if (Object.keys(draft.rows).length === 0) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}
