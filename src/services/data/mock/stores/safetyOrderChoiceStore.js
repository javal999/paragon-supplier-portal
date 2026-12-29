// ────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the ledger of safety-order choices for DA week 1, keyed by
// planning week, supplier and material. Append-only: an earlier choice is never
// overwritten; the latest row of a key is in force. Written by
// `t_safetyorderchoice_set` only. Held in memory like every other prototype
// store; empty at start.
// ────────────────────────────────────────────────────────────────────────────

/** @import { SafetyOrderChoiceRow } from '../../../transitions/safetyOrderChoiceRules' */

/** @type {SafetyOrderChoiceRow[]} */
let rows = [];

export const safetyOrderChoiceStore = {
  /** @returns {readonly SafetyOrderChoiceRow[]} oldest first */
  all() {
    return rows;
  },
  /**
   * @param {SafetyOrderChoiceRow} row
   * @returns {void}
   */
  append(row) {
    rows = [...rows, row];
  },
  /** TEST SEAM — back to no choice on record. @returns {void} */
  reset() {
    rows = [];
  }
};
