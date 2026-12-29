// ────────────────────────────────────────────────────────────────────────────
// BL-461a (task 11A, CLO-2) — the lines a call-off covers, read and written in
// ONE place. A call-off keeps its single fields (`poId`, `poNumber`,
// `poLineId`, `materialCode`, `quantity`) beside `lines`: the first four are
// the first line's and `quantity` is the sum, so a reader never sees the two
// disagree. An old record without `lines` is read as its 1 line from the
// single fields; when a record has `lines`, they win.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CallOffDelivery, CallOffDeliveryLine, CallOffLine, POLineItem, PurchaseOrder } from '../data/types' */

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

// ── BL-462a (CLO-3 BR-01) · a delivery's quantity per line ───────────────────

/**
 * The total quantity of a delivery: the sum of its lines when it carries them,
 * else its own `quantity` (an older record).
 * @param {Pick<CallOffDelivery, 'quantity'> & { readonly lines?: readonly CallOffDeliveryLine[] }} d
 * @returns {number}
 */
export function deliveryQuantity(d) {
  if (d.lines && d.lines.length > 0) return d.lines.reduce((sum, l) => sum + l.quantity, 0);
  return Number.isFinite(d.quantity) ? d.quantity : 0;
}

/**
 * The lines of one delivery: its stored `lines` when it has them; else the
 * call-off's lines with the delivery quantity split over them (the single-line
 * call-off gets the whole quantity; several lines take it oldest first).
 * @param {CallOffLineSource} callOff
 * @param {Pick<CallOffDelivery, 'quantity'> & { readonly lines?: readonly CallOffDeliveryLine[] }} delivery
 * @returns {readonly CallOffDeliveryLine[]}
 */
export function deliveryLinesOf(callOff, delivery) {
  if (delivery.lines && delivery.lines.length > 0) return delivery.lines;
  const lines = callOffLines(callOff);
  let left = deliveryQuantity(delivery);
  /** @type {CallOffDeliveryLine[]} */
  const out = [];
  for (const l of lines) {
    if (left <= 0) break;
    const take = Math.min(left, l.quantity);
    if (take <= 0) continue;
    out.push({
      poId: l.poId,
      poLineId: l.poLineId,
      materialCode: l.materialCode,
      quantity: take
    });
    left -= take;
  }
  return out;
}

/**
 * The quantity of one material in a delivery.
 * @param {CallOffLineSource} callOff
 * @param {Pick<CallOffDelivery, 'quantity'> & { readonly lines?: readonly CallOffDeliveryLine[] }} delivery
 * @param {string} materialCode
 * @returns {number}
 */
export function deliveryMaterialQty(callOff, delivery, materialCode) {
  if (!delivery.lines || delivery.lines.length === 0) {
    const materials = new Set(callOffLines(callOff).map((l) => l.materialCode));
    return materials.size <= 1 && (materials.size === 0 || materials.has(materialCode))
      ? deliveryQuantity(delivery)
      : 0;
  }
  return delivery.lines
    .filter((l) => l.materialCode === materialCode)
    .reduce((sum, l) => sum + l.quantity, 0);
}

/**
 * Split `inputs` (each a date and either its own lines or a quantity) over
 * `lines`, oldest line first, so every delivery carries a quantity per line
 * and the lines add up to the call-off's lines. Returns null when the inputs
 * do not add up to the call-off's quantity.
 * @param {readonly CallOffLine[]} lines
 * @param {readonly { readonly date: string; readonly quantity?: unknown; readonly lines?: readonly CallOffDeliveryLine[] }[]} inputs
 * @returns {CallOffDelivery[] | null}
 */
export function allocateDeliveryPlan(lines, inputs) {
  const total = lines.reduce((sum, l) => sum + l.quantity, 0);
  const wanted = inputs.reduce(
    (sum, d) =>
      sum +
      (d.lines && d.lines.length > 0
        ? d.lines.reduce((s, l) => s + l.quantity, 0)
        : Number(d.quantity)),
    0
  );
  if (!Number.isFinite(wanted) || wanted !== total) return null;
  /** @type {Map<string, number>} */
  const left = new Map(lines.map((l) => [`${l.poId}|${l.poLineId}`, l.quantity]));
  /** @type {CallOffDelivery[]} */
  const out = [];
  for (const input of inputs) {
    let remaining =
      input.lines && input.lines.length > 0
        ? input.lines.reduce((s, l) => s + l.quantity, 0)
        : Number(input.quantity);
    /** @type {CallOffDeliveryLine[]} */
    const deliveryLines = [];
    if (input.lines && input.lines.length > 0) {
      for (const dl of input.lines) {
        const key = `${dl.poId}|${dl.poLineId}`;
        const avail = left.get(key);
        if (avail === undefined || dl.quantity > avail) return null;
        left.set(key, avail - dl.quantity);
        deliveryLines.push({
          poId: dl.poId,
          poLineId: dl.poLineId,
          materialCode: dl.materialCode,
          quantity: dl.quantity
        });
      }
    } else {
      for (const l of lines) {
        if (remaining <= 0) break;
        const key = `${l.poId}|${l.poLineId}`;
        const avail = left.get(key) ?? 0;
        const take = Math.min(remaining, avail);
        if (take <= 0) continue;
        left.set(key, avail - take);
        deliveryLines.push({
          poId: l.poId,
          poLineId: l.poLineId,
          materialCode: l.materialCode,
          quantity: take
        });
        remaining -= take;
      }
      if (remaining > 0) return null;
    }
    out.push({
      quantity: deliveryLines.reduce((sum, l) => sum + l.quantity, 0),
      date: input.date,
      lines: deliveryLines
    });
  }
  if ([...left.values()].some((n) => n !== 0)) return null;
  return out;
}
