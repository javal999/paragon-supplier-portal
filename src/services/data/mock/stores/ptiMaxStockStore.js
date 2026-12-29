// ────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — the ledger of PTI's max stock per material.
// Append-only: an earlier value is never overwritten; every change is a new
// row with its start date, reason, who and when. Written by `t_ptimaxstock_set`
// only. Held in memory like every other prototype store; empty at start.
// ────────────────────────────────────────────────────────────────────────────

/** @import { PtiMaxStockChange } from '../../../transitions/ptiMaxStockRules' */

/** @type {PtiMaxStockChange[]} */
let rows = [];

export const ptiMaxStockStore = {
  /** @returns {readonly PtiMaxStockChange[]} every row, oldest entry first */
  all() {
    return rows;
  },
  /**
   * The rows of one material, in entry order (oldest first).
   * @param {string} materialCode
   * @returns {readonly PtiMaxStockChange[]}
   */
  forMaterial(materialCode) {
    return rows.filter((r) => r.materialCode === materialCode);
  },
  /**
   * @param {PtiMaxStockChange} row
   * @returns {void}
   */
  append(row) {
    rows = [...rows, row];
  },
  /** TEST SEAM — back to no value entered. @returns {void} */
  reset() {
    rows = [];
  }
};
