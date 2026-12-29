// ────────────────────────────────────────────────────────────────────────────
// BL-461a (task 11A, CLO-2) — the lines a call-off covers, read and written in
// ONE place. A call-off keeps its single fields (`poId`, `poNumber`,
// `poLineId`, `materialCode`, `quantity`) beside `lines`: the first four are
// the first line's and `quantity` is the sum, so a reader never sees the two
// disagree. An old record without `lines` is read as its 1 line from the
// single fields; when a record has `lines`, they win.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CallOffLine, POLineItem, PurchaseOrder } from '../data/types' */

/**
 * A call-off record, or the fields an older record carries instead of `lines`.
 *
 * @typedef {{
 *   readonly lines?: readonly CallOffLine[];
 *   readonly poId?: string;
 *   readonly poNumber?: string;
 *   readonly poLineId?: string;
 *   readonly materialCode?: string;
 *   readonly quantity?: number;
 * }} CallOffLineSource
 */

/**
 * The lines of a call-off. An old record without `lines` gives its 1 line from
 * the single fields; when a record has `lines`, they win over the single fields.
 * @param {CallOffLineSource} c
 * @returns {readonly CallOffLine[]}
 */
export function callOffLines(c) {
  if (c.lines !== undefined) return c.lines;
  return [
    {
      poId: c.poId ?? '',
      poNumber: c.poNumber ?? '',
      poLineId: c.poLineId ?? '',
      materialCode: c.materialCode ?? '',
      quantity: c.quantity ?? 0
    }
  ];
}

/**
 * The quantity a call-off takes from one PO line: the sum of its lines on that
 * line, 0 when it has none. Every remaining-quantity calculation reads this.
 * @param {CallOffLineSource} c
 * @param {string} poLineId
 * @returns {number}
 */
export function callOffLineQty(c, poLineId) {
  return callOffLines(c)
    .filter((l) => l.poLineId === poLineId)
    .reduce((sum, l) => sum + l.quantity, 0);
}

/**
 * One call-off line from a PO line and the quantity taken from it.
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber'>} po
 * @param {Pick<POLineItem, 'id' | 'materialCode'>} line
 * @param {number} quantity
 * @returns {CallOffLine}
 */
export function callOffLineOf(po, line, quantity) {
  return {
    poId: po.id,
    poNumber: po.poNumber,
    poLineId: line.id,
    materialCode: line.materialCode,
    quantity
  };
}

/**
 * A call-off with `lines` written and the single fields written from them: the
 * first 4 from the first line, `quantity` the sum.
 * @template {object} T
 * @param {T} c
 * @param {readonly CallOffLine[]} lines
 * @returns {T & { lines: readonly CallOffLine[]; poId: string; poNumber: string; poLineId: string; materialCode: string; quantity: number }}
 */
export function withCallOffLines(c, lines) {
  const [first] = lines;
  return {
    ...c,
    lines,
    poId: first?.poId ?? '',
    poNumber: first?.poNumber ?? '',
    poLineId: first?.poLineId ?? '',
    materialCode: first?.materialCode ?? '',
    quantity: lines.reduce((sum, l) => sum + l.quantity, 0)
  };
}

/**
 * BL-461b (AC-6) — merge the lines of several call-offs into one list, one
 * line per PO line: a PO line named twice sums its quantity. The order is the
 * first occurrence's.
 * @param {readonly CallOffLineSource[]} callOffs
 * @returns {CallOffLine[]}
 */
export function mergeCallOffLines(callOffs) {
  /** @type {Map<string, CallOffLine>} */
  const out = new Map();
  for (const c of callOffs) {
    for (const l of callOffLines(c)) {
      const key = `${l.poId}|${l.poLineId}`;
      const prev = out.get(key);
      out.set(key, prev ? { ...prev, quantity: prev.quantity + l.quantity } : { ...l });
    }
  }
  return [...out.values()];
}
