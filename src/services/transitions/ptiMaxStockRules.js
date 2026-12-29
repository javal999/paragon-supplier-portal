// ─────────────────────────────────────────────────────────────────────────────
// PTI'S MAX STOCK — CLO-8 BR-03 (BL-482d), owner ruling 2026-12-28/29.
//
// Max stock is master data: one value per MATERIAL, entered and adjusted by
// the Material Planner through the one governed verb `t_ptimaxstock_set`.
// Every change is a new row in an append-only history; nothing is overwritten.
//
//   · THE VALUE IN FORCE is the row with the latest start date up to today.
//     Two rows with the same start date: the later entry counts.
//   · UNTIL A VALUE IS IN FORCE the calculated value is used and marked
//     "Calculated, not yet set": ROP Fisik + 1 minimum delivery, rounded as max
//     stock rounds (`calculatedMaxStock`, osipRules). It replaces the old DRC-10
//     calculation.
//   · THE WARNING: an entered value below ROP Fisik + 1 minimum delivery is
//     flagged, and the value is still saved and counts.
//   · THE ONE RULE (`ptiMaxStockRefusal`) is called by the verb's policy hook
//     and by the page's form, so the form cannot accept what the verb refuses.
//
// Pure: no store, no clock. Held in memory like every other prototype record.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ActorAttribution } from '@lib/enforcement' */

/**
 * One change as recorded. `previous` is the entered value in force before this
 * entry (null when no entered value was in force: the calculated value was);
 * `setBy` and `setAt` are target-assigned, never payload fields.
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly quantity: number;
 *   readonly previous: number | null;
 *   readonly startDate: string;
 *   readonly reason: string;
 *   readonly setBy: ActorAttribution;
 *   readonly setAt: string;
 * }} PtiMaxStockChange
 */

/** The largest value accepted — a guard against a typo of several extra digits. */
export const PTI_MAX_STOCK_LIMIT = 1_000_000_000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The entity id of one material's PTI max stock IS the material code.
 * @param {string} materialCode
 * @returns {string}
 */
export const ptiMaxStockEntityId = (materialCode) => materialCode;

/**
 * The material a well-formed entity id names, or null when it is not one.
 * @param {unknown} id
 * @returns {string | null}
 */
export function parsePtiMaxStockEntityId(id) {
  if (typeof id !== 'string' || id.trim() === '' || /\s/.test(id)) return null;
  return id;
}

/**
 * Why an entry would be refused, or null when it is acceptable: a whole number
 * of 0 or more, a start date (YYYY-MM-DD) and a non-empty reason.
 * @param {{ readonly quantity?: unknown; readonly startDate?: unknown; readonly reason?: unknown }} input
 * @returns {string | null}
 */
export function ptiMaxStockRefusal({ quantity, startDate, reason }) {
  if (typeof quantity !== 'number' || !Number.isFinite(quantity))
    return 'PTI_MAX_STOCK_QUANTITY: a number is expected';
  if (!Number.isInteger(quantity)) return 'PTI_MAX_STOCK_QUANTITY: a whole number is expected';
  if (quantity < 0) return 'PTI_MAX_STOCK_QUANTITY: a whole number, 0 or more';
  if (quantity > PTI_MAX_STOCK_LIMIT)
    return `PTI_MAX_STOCK_QUANTITY: at most ${PTI_MAX_STOCK_LIMIT}`;
  if (
    typeof startDate !== 'string' ||
    !ISO_DATE.test(startDate) ||
    Number.isNaN(Date.parse(`${startDate}T00:00:00.000Z`)) ||
    new Date(Date.parse(`${startDate}T00:00:00.000Z`)).toISOString().slice(0, 10) !== startDate
  )
    return 'PTI_MAX_STOCK_START_DATE: a start date (YYYY-MM-DD) is required';
  if (typeof reason !== 'string' || reason.trim() === '')
    return 'PTI_MAX_STOCK_REASON: a reason is required';
  return null;
}

/**
 * The row in force on `today` (YYYY-MM-DD): the latest start date up to today;
 * two rows with the same start date — the later entry (later in the list,
 * which is in entry order) counts. Null when no row is in force yet.
 * @param {readonly PtiMaxStockChange[]} rows  The material's rows, in entry order.
 * @param {string} today  YYYY-MM-DD.
 * @returns {PtiMaxStockChange | null}
 */
export function ptiMaxStockInForce(rows, today) {
  /** @type {PtiMaxStockChange | null} */
  let best = null;
  for (const r of rows) {
    if (r.startDate > today) continue;
    if (best === null || r.startDate >= best.startDate) best = r;
  }
  return best;
}

/**
 * The warning: an entered max stock below ROP Fisik + 1 minimum delivery. The
 * value is still saved and counts. False when there is no ROP Fisik to compare.
 * @param {{
 *   readonly quantity: number | null | undefined;
 *   readonly ropFisik: number | null | undefined;
 *   readonly minimumDelivery: number | null | undefined;
 * }} input
 * @returns {boolean}
 */
export function ptiMaxStockWarning({ quantity, ropFisik, minimumDelivery }) {
  if (typeof quantity !== 'number' || typeof ropFisik !== 'number') return false;
  const floor = ropFisik + (typeof minimumDelivery === 'number' ? minimumDelivery : 0);
  return quantity < floor;
}

/**
 * The change a payload makes, or null when the verb would refuse it. The
 * target applies this; `previous` is the entered value in force before it.
 * @param {string} id
 * @param {Record<string, unknown>} payload
 * @param {ActorAttribution | null | undefined} setBy
 * @param {string} at
 * @param {number | null} previous
 * @returns {PtiMaxStockChange | null}
 */
export function ptiMaxStockChangeFrom(id, payload, setBy, at, previous) {
  const materialCode = parsePtiMaxStockEntityId(id);
  if (!materialCode || !setBy || !('quantity' in payload)) return null;
  if (
    ptiMaxStockRefusal({
      quantity: payload.quantity,
      startDate: payload.startDate,
      reason: payload.reason
    }) !== null
  )
    return null;
  return {
    materialCode,
    quantity: /** @type {number} */ (payload.quantity),
    previous,
    startDate: /** @type {string} */ (payload.startDate),
    reason: /** @type {string} */ (payload.reason).trim(),
    setBy,
    setAt: at
  };
}
