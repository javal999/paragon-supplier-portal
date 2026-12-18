// ────────────────────────────────────────────────────────────────────────────
// THE WEEKLY PAGE'S ROW FORM — pure (owner decision 2026-12-17).
//
// One material's editable figures as the page holds them while the supplier
// types: stock on hand, feedstock (optional) and ANY NUMBER of production runs
// (quantity + completion date). Every figure is a string while it is in a form.
// The page, the Excel upload and the draft all read these functions, so a
// figure cannot be valid in one path and refused in another.
//
// Pure: no store, no clock, no UI.
// ────────────────────────────────────────────────────────────────────────────

import { incomingTotals, isIsoDay, productionProblem } from './inventoryRules';

/** @import { InventoryPosition } from '../data/types' */

/**
 * @typedef {{ qty: string; date: string }} RunForm
 * @typedef {{ soh: string; feedstock: string; runs: RunForm[] }} RowForm
 */

/**
 * A typed quantity: null when empty or not a number of 0 or more.
 * @param {string} text
 * @returns {number | null}
 */
export const qtyOf = (text) => {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * A run with nothing typed is not a run: it is ignored, never refused.
 * @param {RunForm} run
 */
export const isBlankRun = (run) => run.qty.trim() === '' && run.date.trim() === '';

/** @param {readonly RunForm[]} runs */
export const liveRuns = (runs) => runs.filter((r) => !isBlankRun(r));

/**
 * The total of the production runs, a run with no readable quantity counting 0.
 * @param {readonly RunForm[]} runs
 */
export const runsTotal = (runs) => liveRuns(runs).reduce((sum, r) => sum + (qtyOf(r.qty) ?? 0), 0);

/**
 * The form a position starts from: its last confirmed figures, one run per
 * production entry on record, in date order.
 * @param {Pick<InventoryPosition, 'supplierSoh' | 'incoming' | 'feedstock'>} p
 * @returns {RowForm}
 */
export function rowFormOf(p) {
  const runs = p.incoming
    .filter((i) => i.source === 'production')
    .map((i) => ({ qty: String(i.quantity), date: typeof i.date === 'string' ? i.date : '' }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    soh: p.supplierSoh === null ? '' : String(p.supplierSoh),
    feedstock: p.feedstock ? String(p.feedstock.feedstockQty) : '',
    runs
  };
}

/**
 * @param {string} text
 * @returns {string}
 */
const figureKey = (text) => {
  const n = qtyOf(text);
  return n === null ? `raw:${text.trim()}` : `n:${n}`;
};

/**
 * Do two forms hold the same figures? A blank run does not count.
 * @param {RowForm} a
 * @param {RowForm} b
 */
export function sameRow(a, b) {
  if (figureKey(a.soh) !== figureKey(b.soh)) return false;
  if (figureKey(a.feedstock) !== figureKey(b.feedstock)) return false;
  const key = (/** @type {RowForm} */ f) =>
    liveRuns(f.runs)
      .map((r) => `${figureKey(r.qty)}@${r.date.trim()}`)
      .join('|');
  return key(a) === key(b);
}

/**
 * @typedef {'sohInvalid' | 'feedstockInvalid' | 'runQtyInvalid' | 'runDateMissing' | 'runDateInvalid'} RowProblemReason
 */

/**
 * What stops one form from being confirmed, or null. Feedstock is OPTIONAL:
 * blank is fine, a typed figure must be a quantity of 0 or more. A run above 0
 * needs its own completion date (MAT-D4, per run).
 * @param {RowForm} form
 * @returns {RowProblemReason | null}
 */
export function rowProblemOf(form) {
  if (qtyOf(form.soh) === null) return 'sohInvalid';
  if (form.feedstock.trim() !== '' && qtyOf(form.feedstock) === null) return 'feedstockInvalid';
  for (const run of liveRuns(form.runs)) {
    const qty = qtyOf(run.qty);
    if (qty === null) return 'runQtyInvalid';
    const problem = productionProblem(qty, run.date.trim(), 'manual');
    if (problem?.reason === 'productionDateMissing') return 'runDateMissing';
    if (problem?.reason === 'invalidDate') return 'runDateInvalid';
  }
  return null;
}

/**
 * The declare verb's figures for one VALID form: stock on hand, the production
 * total, the latest completion date, and every run above 0 with its own date.
 * @param {RowForm} form
 * @returns {{
 *   totalQty: number;
 *   inProductionQty: number;
 *   productionCompletionDate?: string;
 *   inProductionRuns?: { quantity: number; completionDate: string }[];
 * }}
 */
export function declareFiguresOf(form) {
  const runs = liveRuns(form.runs)
    .map((r) => ({ quantity: qtyOf(r.qty) ?? 0, completionDate: r.date.trim() }))
    .filter((r) => r.quantity > 0);
  const total = runs.reduce((sum, r) => sum + r.quantity, 0);
  const latest = runs.map((r) => r.completionDate).sort()[runs.length - 1];
  return {
    totalQty: qtyOf(form.soh) ?? 0,
    inProductionQty: total,
    ...(total > 0 && isIsoDay(latest) ? { productionCompletionDate: latest } : {}),
    ...(runs.length > 0 ? { inProductionRuns: runs } : {})
  };
}

/**
 * Does a position's on-record production still equal the figures of a form?
 * (Used only to name what changed; the write path never depends on it.)
 * @param {Pick<InventoryPosition, 'incoming'>} p
 * @param {RowForm} form
 */
export const productionUnchanged = (p, form) =>
  incomingTotals(p.incoming).inProduction === runsTotal(form.runs);
