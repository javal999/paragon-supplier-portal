// ────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — the event stock split ledger: the percentage of the
// strategic buffer PTI keeps per kind of event, supplier and material.
//
// Append-only: a split is a row, and the latest row of a key
// (`<kind>|<supplierId>|<materialCode>`, `eventStockSplitKey`) is in force. An
// earlier split is never overwritten: every row keeps its percentage, reason,
// time and who. Written by `t_eventstocksplit_set` only.
//
// Held in memory like every other record in the prototype: lost on reload.
// Empty at start: no split is invented.
// ────────────────────────────────────────────────────────────────────────────

/** @import { EventStockSplitRow } from '../../../transitions/eventStockSplitRules' */

/** @type {EventStockSplitRow[]} */
let rows = [];

export const eventStockSplitStore = {
  /** Every row, oldest first. @returns {readonly EventStockSplitRow[]} */
  all() {
    return rows;
  },
  /**
   * One key's rows, oldest first.
   * @param {string} key
   * @returns {readonly EventStockSplitRow[]}
   */
  forKey(key) {
    return rows.filter((r) => r.key === key);
  },
  /**
   * The latest row of a key (in force), or null.
   * @param {string} key
   * @returns {EventStockSplitRow | null}
   */
  inForce(key) {
    const mine = rows.filter((r) => r.key === key);
    return mine.length > 0 ? mine[mine.length - 1] : null;
  },
  /**
   * Every row of one supplier × material, oldest first.
   * @param {string} supplierId
   * @param {string} materialCode
   * @returns {readonly EventStockSplitRow[]}
   */
  forPair(supplierId, materialCode) {
    return rows.filter((r) => r.supplierId === supplierId && r.materialCode === materialCode);
  },
  /**
   * @param {EventStockSplitRow} row
   * @returns {void}
   */
  append(row) {
    rows = [...rows, row];
  },
  /**
   * TEST SEAM — back to no split recorded.
   * @returns {void}
   */
  reset() {
    rows = [];
  }
};
