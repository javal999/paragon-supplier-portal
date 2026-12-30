// ─────────────────────────────────────────────────────────────────────────────
// CALL-OFF RULES — REQ-E09-01, REQ-E09-03, REQ-E09-04 and CR-04 to CR-09.
//
// Pure functions shared by the policy hooks (the law), the pages (a courtesy
// mirror) and the Home tasks. Nothing here reads a clock: every derivation takes
// the instant it reasons about, so Escalated, At Risk, Dispatched and on time /
// late / missed are computed at read time and never stored (law 0.5).
//
// The delivery arithmetic is REUSED, not rewritten: the series generator is the
// scheduling-agreement generator (CR-04 BR-05), and the matching window, grace
// period, reminder horizon and drift count are the constants the delivery
// fulfillment and chase modules already carry (CR-06, CR-07, CR-09).
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ASN, AsnLineItem, CallOff, CallOffConfirmationKind, CallOffDelivery, CallOffStatus, CallOffType, CallOffWarning, PurchaseOrder, POLineItem } from '../data/types' */
import { POStatus } from '../data/types';
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { generateSchedule } from '../delivery/generator';
/** @import { TransitionId } from './schema' */
/** @import { ReleaseCadence } from '../delivery/types' */
import { DELIVERY_GRACE_DAYS, MATCH_WINDOW_DAYS } from '../delivery/fulfillment';
import { EARLY_DELIVERY_WINDOW_DAYS } from '../data/kpiWindow';
import { ANTICIPATION_DAYS, DRIFT_COUNT } from '../chase/deliveryChase';
/** @import { WorkingCalendar } from '@lib/workingCalendar' */
import { addWorkingDays, documentInstant } from '@lib/workingCalendar';
import { hubWorkingCalendar } from './workingCalendarStore';
import { callOffConfirmWorkingDays } from './callOffTolerance';
import {
  allocateDeliveryPlan,
  callOffLineOf,
  callOffLines,
  callOffLineQty,
  deliveryLinesOf,
  deliveryMaterialQty,
  deliveryQuantity
} from './callOffLines';
import { addDays } from './inventoryRules';
import { poRefusesCallOffs, poRoute, umbrellaRemainingFor } from './poDeliveryRoute';
import { batchLinesOf, deliveryHasBatchData } from './callOffBatches';

const DAY_MS = 86_400_000;

/** @type {readonly CallOffType[]} */
export const CALL_OFF_TYPES = ['jit', 'forecast'];
/** @type {readonly ReleaseCadence[]} */
export const CALL_OFF_CADENCES = ['weekly', 'monthly', 'quarterly'];

/**
 * An umbrella PO can take call-offs while it is approved and still open.
 * @type {readonly POStatus[]}
 */
export const CALL_OFF_PO_STATES = [POStatus.CONFIRMED, POStatus.PARTIALLY_DELIVERED];

/**
 * Supplier-confirmed states — a dispatch or an ASN may follow (BR-06).
 * @type {readonly CallOffStatus[]}
 */
export const CALL_OFF_CONFIRMED_STATES = [
  'Confirmed',
  'Confirmed with New Date',
  'Confirmed with Changes',
  'Partially Confirmed'
];

/** States whose quantity is drawn from the umbrella PO (CR-04). A draft is not
 * @type {readonly CallOffStatus[]}
 *  released, and a dismissed or rejected call-off gives its quantity back. */
const RELEASED_STATES = ['Awaiting Confirmation', ...CALL_OFF_CONFIRMED_STATES];

/**
 * @param {Pick<CallOff, 'status'>} c
 * @returns {boolean}
 */
export const isReleased = (c) => RELEASED_STATES.includes(c.status);

/** ASN states that mean goods have left (a draft has not shipped, nor has an
 *  ASN awaiting a shelf-life exception — MR-6 BR-08). Also read by the
 *  feedstock reconcile (DRC-15a BR-01) for "ASN requested".
 * @type {readonly ASN['status'][]} */
export const SHIPPED_ASN_STATES = ['Submitted', 'In Transit', 'Delivered', 'Discrepancy'];

/**
 * BL-478 — the ONE open-line predicate: a PO line stays open until a supplier's
 * Cannot supply answer is decided by Procurement. A rejected line cannot be
 * called off, shipped, or picked for a draft; call-off, ASN and ordering reads
 * all ask this function.
 * @param {Pick<POLineItem, 'rejection'>} line
 * @returns {boolean}
 */
export const isLineOpen = (line) => line.rejection === undefined;

/**
 * BL-479 — where a PO line stands after a supplier's Cannot supply answer:
 *   · `open`           — no rejection, or the supplier answered a refusal and
 *                        the rejection was moved to `rejectionHistory`.
 *   · `pending`        — rejected by the supplier, waiting for Procurement.
 *   · `refused`        — Procurement refused the rejection; the line waits for
 *                        the supplier's new answer and counts as supply again.
 *   · `answerPending`  — BL-491 — the supplier answered a refused rejection
 *                        with another quantity or date; the answer waits for
 *                        Procurement (the rejection stays on the line).
 *   · `closed`         — Procurement approved the rejection; closed, no further action.
 * @param {Pick<POLineItem, 'rejection' | 'lineAnswer'>} line
 * @returns {'open' | 'pending' | 'refused' | 'answerPending' | 'closed'}
 */
export const lineRejectionState = (line) =>
  line.rejection === undefined
    ? 'open'
    : line.rejection.decision === undefined
      ? 'pending'
      : line.rejection.decision.result === 'approved'
        ? 'closed'
        : line.lineAnswer !== undefined
          ? 'answerPending'
          : 'refused';

/** BL-479 — Procurement approved the rejection: the line is closed. */
/**
 * @param {Pick<POLineItem, 'rejection'>} line
 * @returns {boolean}
 */
export const isLineClosed = (line) => lineRejectionState(line) === 'closed';

/** BL-479 — Procurement refused the rejection: it goes back to the supplier. */
/**
 * @param {Pick<POLineItem, 'rejection' | 'lineAnswer'>} line
 * @returns {boolean}
 */
export const isLineRejectionRefused = (line) => lineRejectionState(line) === 'refused';

/**
 * BL-491 — Procurement approved the supplier's new answer on this line: the
 * line is open at the approved quantity and date. It still shows on PO changes
 * for the planner's follow-up, as a closed line does.
 * @param {Pick<POLineItem, 'rejection' | 'lineAnswer'>} line
 * @returns {boolean}
 */
export const isLineAnswerApproved = (line) =>
  line.rejection === undefined && line.lineAnswer?.decision?.result === 'approved';

/**
 * BL-491 — the quantity a PO line stands at: the quantity of a supplier answer
 * Procurement approved, else the ordered quantity. While a new answer waits for
 * Procurement the ordered quantity still stands (the line counts as supply at
 * its ordered quantity, as after the refusal).
 * @param {Pick<POLineItem, 'quantity' | 'lineAnswer'>} line
 * @returns {number}
 */
export const effectiveLineQuantity = (line) =>
  line.lineAnswer?.decision?.result === 'approved' ? line.lineAnswer.quantity : line.quantity;

/** @type {readonly TransitionId[]} */
const DECISION_VERBS = Object.freeze(['t_po_line_rejection_approve', 't_po_line_rejection_refuse']);
/** @type {readonly TransitionId[]} */
const ANSWER_VERBS = Object.freeze(['t_po_line_answer']);
/** @type {readonly TransitionId[]} */
const NO_LINE_VERBS = Object.freeze([]);

/**
 * BL-479 — the line verbs that wait on this PO: Procurement's decision while a
 * rejection is pending or a new answer waits (BL-491), else the supplier's
 * answer while a refusal is open. The lists are constants, so a hook can hold
 * them as a dependency.
 * @param {{ readonly lineItems: readonly Pick<POLineItem, 'rejection' | 'lineAnswer'>[] } | null | undefined} po
 * @returns {readonly TransitionId[]}
 */
export const waitingLineVerbs = (po) => {
  const states = (po?.lineItems ?? []).map(lineRejectionState);
  if (states.includes('pending') || states.includes('answerPending')) return DECISION_VERBS;
  return states.includes('refused') ? ANSWER_VERBS : NO_LINE_VERBS;
};

/**
 * BL-479 — does the line count as supply (open PO, PO On Hold, blanket run-out,
 * feedstock reconcile, PR quantity)? True when the line has no `rejection`, or
 * when Procurement refused it (OAG-2 BR-10), or when a new answer waits for
 * Procurement (BL-491 — it counts with its ordered quantity, as after the
 * refusal). A pending or closed line does not. Deliberately NOT `isLineOpen`:
 * after a refusal, and while the answer waits, the line is supply again, but it
 * is not open for a call-off.
 * @param {Pick<POLineItem, 'rejection' | 'lineAnswer'>} line
 * @returns {boolean}
 */
export const countsAsSupply = (line) => {
  const state = lineRejectionState(line);
  return state === 'open' || state === 'refused' || state === 'answerPending';
};

/**
 * X-03 (owner decision 2026-09-23) — a draft the Order plan created from an
 * engine recommendation is not released to a supplier while the engine runs on
 * simulated data. `engineLive` is the liveness registry's own answer for
 * `engineDataset`, read by the caller at the moment it asks (the policy hook at
 * dispatch, the page at render) — never a copied flag. Editing and dismissing
 * such a draft are unaffected.
 * @param {Pick<CallOff, 'origin'>} c
 * @param {boolean} engineLive
 * @returns {boolean}
 */
export const engineReleaseWithheld = (c, engineLive) => c.origin === 'engine' && !engineLive;

/**
 * @param {unknown} v
 * @returns {v is string}
 */
export const isNonBlank = (v) => typeof v === 'string' && v.trim().length > 0;

/**
 * A real calendar date written `YYYY-MM-DD`.
 * @param {unknown} v
 * @returns {v is string}
 */
export const isCallOffDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/**
 * @param {unknown} v
 * @returns {v is number}
 */
export const isPositiveQty = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** @param {string} d */
const dayMs = (d) => Date.parse(`${d.slice(0, 10)}T00:00:00.000Z`);
/**
 * @param {string} from
 * @param {string} to
 */
const daysBetween = (from, to) => Math.round((dayMs(to) - dayMs(from)) / DAY_MS);

// ── CR-04 · remaining on the umbrella PO ────────────────────────────────────

/**
 * What a release is checked against (CR-04; BL-13 decided on 2026-09-21 that
 * the umbrella PO holds a QUANTITY per line, so BL-49 makes quantity the
 * default). Value is the check only on a line that carries no quantity — an SAP
 * value-limit line, marked by `valueLimit`.
 */
/** @typedef {'quantity' | 'value'} ReleaseBasis */

/** @typedef {Pick<POLineItem, 'id' | 'quantity' | 'unitPrice' | 'valueLimit' | 'lineAnswer'>} UmbrellaLine */

/**
 * @param {UmbrellaLine} line
 * @returns {ReleaseBasis}
 */
export const releaseBasis = (line) => (line.valueLimit === undefined ? 'quantity' : 'value');

/**
 * `orderedQty`:  Ordered and remaining quantity — null on a line that has no quantity.
 *
 * @typedef {{
 *   readonly basis: ReleaseBasis;
 *   readonly orderedQty: number | null;
 *   readonly releasedQty: number;
 *   readonly remainingQty: number | null;
 *   readonly orderedValue: number;
 *   readonly releasedValue: number;
 *   readonly remainingValue: number;
 * }} UmbrellaRemaining
 */

/**
 * Remaining quantity = PO line quantity − released call-off quantity; remaining
 * value = PO line value − released call-off value, where a value-limit line's
 * ordered value is its limit. BL-491 — the line quantity is the approved
 * quantity once Procurement approved the supplier's new answer
 * (`effectiveLineQuantity`), else the ordered quantity. `excludeId` leaves one
 * call-off out (the one being released or changed).
 * @param {UmbrellaLine} line
 * @param {readonly CallOff[]} callOffs
 * @param {string} [excludeId]
 * @returns {UmbrellaRemaining}
 */
export function umbrellaRemaining(line, callOffs, excludeId) {
  const basis = releaseBasis(line);
  const lineQty = effectiveLineQuantity(line);
  const releasedQty = callOffs
    .filter((c) => c.id !== excludeId && isReleased(c))
    .reduce((s, c) => s + callOffLineQty(c, line.id), 0);
  const orderedValue = line.valueLimit ?? lineQty * line.unitPrice;
  const releasedValue = releasedQty * line.unitPrice;
  return {
    basis,
    orderedQty: basis === 'quantity' ? lineQty : null,
    releasedQty,
    remainingQty: basis === 'quantity' ? lineQty - releasedQty : null,
    orderedValue,
    releasedValue,
    remainingValue: orderedValue - releasedValue
  };
}

/**
 * BL-461b (CLO-2 BR-02, BR-04) — a PO line a call-off may still take from.
 * `remaining`: its umbrella remaining at the read. `capacity`: the quantity a
 * call-off may still place on it (the remaining quantity; on a value-limit
 * line, the whole units the remaining value still carries).
 * @typedef {{
 *   readonly po: PurchaseOrder;
 *   readonly line: POLineItem;
 *   readonly remaining: UmbrellaRemaining;
 *   readonly capacity: number;
 * }} OpenCallOffLine
 */

/**
 * The quantity one PO line can still take: the remaining quantity by default;
 * on a value-limit line (no quantity), the whole units its remaining value
 * covers, never below 0.
 * @param {Pick<POLineItem, 'unitPrice'>} line
 * @param {UmbrellaRemaining} remaining
 * @returns {number}
 */
export function callOffLineCapacity(line, remaining) {
  if (remaining.basis === 'quantity') return Math.max(0, remaining.remainingQty ?? 0);
  if (!(line.unitPrice > 0)) return 0;
  return Math.floor(Math.max(0, remaining.remainingValue) / line.unitPrice);
}

/**
 * Order of the PO lines a call-off draws from: oldest PO first, then PO number,
 * then line id (CAP-9's own `oldestFirst` order).
 * @param {OpenCallOffLine} a
 * @param {OpenCallOffLine} b
 * @returns {number}
 */
const oldestPoLineFirst = (a, b) =>
  a.po.orderDate.localeCompare(b.po.orderDate) ||
  a.po.poNumber.localeCompare(b.po.poNumber) ||
  a.line.id.localeCompare(b.line.id);

/**
 * BL-461b (CLO-2 BR-02, BR-03; AC-8) — the open PO lines of one supplier and
 * material that a call-off may use, oldest PO first. A PO line is used only
 * when its PO is approved and open (CONFIRMED or PARTIALLY_DELIVERED), the PO
 * takes call-offs (not a one-delivery PO, `poRefusesCallOffs`), the line is
 * open (not rejected, not closed), the PO is not a finished one-delivery PO
 * (its open quantity is 0), and something is left on it.
 * @param {{
 *   readonly pos: readonly PurchaseOrder[];
 *   readonly callOffs: readonly CallOff[];
 *   readonly receipts?: readonly Pick<import('@data/mockGoodsReceipts').GoodsReceipt, 'poNumber' | 'status'>[];
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly excludeId?: string;
 * }} input
 * @returns {OpenCallOffLine[]}
 */
export function openCallOffLines({
  pos,
  callOffs,
  receipts = [],
  supplierId,
  materialCode,
  excludeId
}) {
  /** @type {OpenCallOffLine[]} */
  const out = [];
  for (const po of pos) {
    if (po.supplierId !== supplierId) continue;
    if (!CALL_OFF_PO_STATES.includes(po.status)) continue;
    if (poRefusesCallOffs(po)) continue;
    for (const line of po.lineItems) {
      if (line.materialCode !== materialCode) continue;
      if (!isLineOpen(line)) continue;
      const remaining = umbrellaRemainingFor(po, line, callOffs, receipts, excludeId);
      const capacity = callOffLineCapacity(line, remaining);
      if (capacity <= 0) continue;
      out.push({ po, line, remaining, capacity });
    }
  }
  return out.sort(oldestPoLineFirst);
}

/**
 * BL-461b (CLO-2 BR-02, BR-04; AC-1, AC-2) — allocate a quantity over the open
 * PO lines of one supplier and material, oldest PO first. What the lines cover
 * becomes `lines` (one per PO line); what no line covers is `missing`.
 * @param {{
 *   readonly pos: readonly PurchaseOrder[];
 *   readonly callOffs: readonly CallOff[];
 *   readonly receipts?: readonly Pick<import('@data/mockGoodsReceipts').GoodsReceipt, 'poNumber' | 'status'>[];
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly quantity: number;
 *   readonly excludeId?: string;
 * }} input
 * @returns {{ readonly lines: readonly import('../data/types').CallOffLine[]; readonly covered: number; readonly missing: number }}
 */
export function allocateCallOffQuantity(input) {
  const requested = Number.isFinite(input.quantity) && input.quantity > 0 ? input.quantity : 0;
  let left = requested;
  /** @type {import('../data/types').CallOffLine[]} */
  const lines = [];
  for (const { po, line, capacity } of openCallOffLines(input)) {
    if (left <= 0) break;
    const take = Math.min(left, capacity);
    if (take <= 0) continue;
    lines.push(callOffLineOf(po, line, take));
    left -= take;
  }
  return { lines, covered: requested - left, missing: left };
}

/**
 * BL-461b (AC-17) — re-allocate a call-off's new total over the PO lines the
 * call-off already uses, oldest PO first: the oldest line takes what it has
 * left (the call-off's own quantity excluded), the next line the rest. A new
 * quantity that the call-off's own PO lines do not cover is `missing`.
 * @param {CallOff} callOff
 * @param {number} quantity
 * @param {{
 *   readonly pos: readonly PurchaseOrder[];
 *   readonly callOffs: readonly CallOff[];
 *   readonly receipts?: readonly Pick<import('@data/mockGoodsReceipts').GoodsReceipt, 'poNumber' | 'status'>[];
 * }} input
 * @returns {{ readonly lines: readonly import('../data/types').CallOffLine[]; readonly total: number; readonly covered: number; readonly missing: number }}
 */
export function reallocateCallOffLines(callOff, quantity, { pos, callOffs, receipts = [] }) {
  const requested = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  /** @type {Map<string, OpenCallOffLine>} */
  const pool = new Map();
  for (const own of callOffLines(callOff)) {
    const key = `${own.poId}|${own.poLineId}`;
    if (pool.has(key)) continue;
    const po = pos.find((p) => p.id === own.poId);
    const line = po?.lineItems.find((l) => l.id === own.poLineId);
    if (!po || !line) continue;
    const remaining = umbrellaRemainingFor(po, line, callOffs, receipts, callOff.id);
    pool.set(key, { po, line, remaining, capacity: callOffLineCapacity(line, remaining) });
  }
  let left = requested;
  /** @type {import('../data/types').CallOffLine[]} */
  const lines = [];
  for (const { po, line, capacity } of [...pool.values()].sort(oldestPoLineFirst)) {
    if (left <= 0) break;
    const take = Math.min(left, capacity);
    if (take <= 0) continue;
    lines.push(callOffLineOf(po, line, take));
    left -= take;
  }
  const covered = requested - left;
  return { lines, total: covered, covered, missing: left };
}

/**
 * The quantity of one material a call-off covers: the sum of its lines for
 * that material (0 when it has none).
 * @param {import('./callOffLines').CallOffLineSource} c
 * @param {string} materialCode
 * @returns {number}
 */
export function callOffMaterialQty(c, materialCode) {
  return callOffLines(c)
    .filter((l) => l.materialCode === materialCode)
    .reduce((sum, l) => sum + l.quantity, 0);
}

/** A release measured against what remains, in the line's own basis. */
/**
 * @typedef {{
 *   readonly basis: ReleaseBasis;
 *   readonly exceeds: boolean;
 *   readonly requestedQty: number;
 *   readonly requestedValue: number;
 *   readonly remaining: UmbrellaRemaining;
 * }} ReleaseCheck
 */

/**
 * REQ-E09-01 BR-04 / AC-03 with CR-04 — release is blocked beyond what remains:
 * on remaining QUANTITY by default, on remaining VALUE only where the line has
 * no quantity (BL-49). Exactly the remainder is allowed.
 * @param {number} quantity
 * @param {UmbrellaLine} line
 * @param {readonly CallOff[]} callOffs
 * @param {string} [excludeId]
 * @returns {ReleaseCheck}
 */
export function releaseCheck(quantity, line, callOffs, excludeId) {
  const remaining = umbrellaRemaining(line, callOffs, excludeId);
  const requestedValue = quantity * line.unitPrice;
  const exceeds =
    remaining.basis === 'quantity'
      ? quantity > (remaining.remainingQty ?? 0)
      : requestedValue > remaining.remainingValue;
  return { basis: remaining.basis, exceeds, requestedQty: quantity, requestedValue, remaining };
}

/**
 * @param {number} quantity
 * @param {UmbrellaLine} line
 * @param {readonly CallOff[]} callOffs
 * @param {string} [excludeId]
 * @returns {boolean}
 */
export function exceedsRemaining(quantity, line, callOffs, excludeId) {
  return releaseCheck(quantity, line, callOffs, excludeId).exceeds;
}

/** Why a call-off could not be placed on this PO line, or null. */
/** @typedef {'poNotFound' | 'poNotOpen' | 'lineNotFound' | 'lineRejected' | 'lineClosed'} UmbrellaRefusal */

/**
 * @param {PurchaseOrder | undefined} po
 * @param {unknown} lineId
 * @returns {UmbrellaRefusal | null}
 */
export function umbrellaRefusal(po, lineId) {
  if (!po) return 'poNotFound';
  if (!CALL_OFF_PO_STATES.includes(po.status)) return 'poNotOpen';
  const line = po.lineItems.find((li) => li.id === lineId);
  if (!line) return 'lineNotFound';
  if (isLineClosed(line)) return 'lineClosed';
  if (!isLineOpen(line)) return 'lineRejected';
  return null;
}

// ── CR-04 BR-05 · series generator (reuses the delivery generator) ──────────

/**
 * `firstNeedDate`:  The first need date, `YYYY-MM-DD`.
 *
 * @typedef {{
 *   readonly totalQty: number;
 *   readonly qtyPerCallOff: number;
 *   readonly cadence: ReleaseCadence;
 *   readonly firstNeedDate: string;
 * }} SeriesInput
 */

/**
 * count = ceil(total ÷ qty per call-off); the last takes the remainder.
 * @param {SeriesInput} input
 * @returns {readonly CallOffDelivery[]}
 */
export function generateCallOffSeries(input) {
  if (!isCallOffDate(input.firstNeedDate)) return [];
  return generateSchedule({
    contractId: 'series',
    agreementId: 'series',
    lineSeq: 1,
    startDate: input.firstNeedDate,
    cadence: input.cadence,
    qtyPerRelease: input.qtyPerCallOff,
    agreedTotalQty: input.totalQty,
    releaseType: 'FRC'
  }).map((l) => ({ quantity: l.plannedQty, date: l.releaseDate }));
}

/**
 * One row of a call-off series to allocate.
 * @typedef {{
 *   readonly date: string;
 *   readonly quantity: number;
 * }} CallOffSeriesRowInput
 */

/**
 * One allocated row of a call-off series. `requested` is what the row asked
 * for, `quantity` what the call-off is created for (the part the open PO lines
 * cover), `lines` its PO lines, and `created` is false when no open PO line
 * covers any of it.
 * @typedef {{
 *   readonly date: string;
 *   readonly requested: number;
 *   readonly quantity: number;
 *   readonly lines: readonly import('../data/types').CallOffLine[];
 *   readonly missing: number;
 *   readonly created: boolean;
 * }} CallOffSeriesRow
 */

/**
 * The allocated series: `rows` aligned with the rows asked for, and `missing`
 * the quantity no open PO covers over the whole series.
 * @typedef {{
 *   readonly rows: readonly CallOffSeriesRow[];
 *   readonly missing: number;
 * }} CallOffSeriesAllocation
 */

/**
 * BL-464 (CLO-5 BR-02; AC-2, AC-3, AC-6, AC-7) — allocate a series of
 * call-offs over the open PO lines in date order. Each row calls
 * `allocateCallOffQuantity` with the lines the earlier rows of the same series
 * already took, passed as released call-offs, so a later call-off uses only
 * what the earlier ones leave. A row no open PO line covers is not created
 * (`created: false`); a row covered in part is created for the covered part
 * only (`quantity` is the covered part). The returned rows stay aligned with
 * the rows asked for. `savedLines` are the lines of the call-offs of this
 * series that are drafts already (a save that stopped at a refusal): a draft
 * takes nothing from a PO line, so they are counted here too.
 * @param {{
 *   readonly rows: readonly CallOffSeriesRowInput[];
 *   readonly savedLines?: readonly (readonly import('../data/types').CallOffLine[])[];
 *   readonly pos: readonly PurchaseOrder[];
 *   readonly callOffs: readonly CallOff[];
 *   readonly receipts?: readonly Pick<import('@data/mockGoodsReceipts').GoodsReceipt, 'poNumber' | 'status'>[];
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 * }} input
 * @returns {CallOffSeriesAllocation}
 */
export function allocateCallOffSeries({
  rows,
  savedLines = [],
  pos,
  callOffs,
  receipts = [],
  supplierId,
  materialCode
}) {
  /** @type {CallOffSeriesRow[]} */
  const out = rows.map((row) => {
    const requested = isPositiveQty(row.quantity) ? row.quantity : 0;
    return {
      date: row.date,
      requested,
      quantity: 0,
      lines: [],
      missing: requested,
      created: false
    };
  });
  // What a call-off of this series takes is no longer left on its PO lines for
  // the ones after it; drafts take nothing, so it is counted as released.
  const taken = (
    /** @type {string} */ id,
    /** @type {readonly import('../data/types').CallOffLine[]} */ lines
  ) =>
    /** @type {CallOff} */ (
      /** @type {unknown} */ ({ id: `series-${id}`, status: 'Awaiting Confirmation', lines })
    );
  const earlier = savedLines.map((lines, i) => taken(`saved-${i}`, lines));
  const ordered = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => isPositiveQty(row.quantity))
    .sort((a, b) => String(a.row.date).localeCompare(String(b.row.date)) || a.index - b.index);
  let missing = 0;
  for (const { row, index } of ordered) {
    const allocation = allocateCallOffQuantity({
      pos,
      callOffs: [...callOffs, ...earlier],
      receipts,
      supplierId,
      materialCode,
      quantity: row.quantity
    });
    missing += allocation.missing;
    out[index] = {
      date: row.date,
      requested: row.quantity,
      quantity: allocation.covered,
      lines: allocation.lines,
      missing: allocation.missing,
      created: allocation.lines.length > 0
    };
    if (allocation.lines.length > 0) {
      earlier.push(taken(`preview-${index}`, allocation.lines));
    }
  }
  return { rows: out, missing };
}

// ── REQ-E09-03 · supplier confirmation and tolerance (CR-05; BL-47, BL-56) ──

/** The deliveries a confirming answer proposes, or a refusal. */
/**
 * @typedef {| 'date'
 *   | 'sameDate'
 *   | 'quantity'
 *   | 'sameQuantity'
 *   | 'splitCount'
 *   | 'splitDates'
 *   | 'splitTotal'} ConfirmationRefusal
 */

/**
 * @typedef {{
 *   readonly confirmedDate?: unknown;
 *   readonly confirmedQty?: unknown;
 *   readonly deliveries?: unknown;
 * }} ConfirmationInput
 */

/**
 * BL-462a (CLO-3 BR-01) — the deliveries a call-off was released with: its
 * stored `deliveries` when it has them, else 1 delivery for the whole call-off
 * on its need date (an older record).
 * @param {Pick<CallOff, 'quantity' | 'needDate'> & { readonly deliveries?: readonly CallOffDelivery[] }} callOff
 * @returns {readonly CallOffDelivery[]}
 */
export function releasedDeliveries(callOff) {
  if (callOff.deliveries && callOff.deliveries.length > 0) return callOff.deliveries;
  return [{ quantity: callOff.quantity, date: callOff.needDate }];
}

/**
 * One delivery copied, `lines` kept only when it carries them.
 * @param {CallOffDelivery} d
 * @returns {CallOffDelivery}
 */
const copyDelivery = (d) => ({
  quantity: d.quantity,
  date: d.date,
  ...(d.lines && d.lines.length > 0 ? { lines: d.lines.map((l) => ({ ...l })) } : {}),
  ...(d.closedQuantity ? { closedQuantity: d.closedQuantity } : {})
});

/**
 * BL-462a — the released deliveries when the call-off's need date moves (a
 * planner's change, or a delay the supplier approved): every delivery moves by
 * the same number of calendar days, so the days between them stay.
 * @param {Pick<CallOff, 'needDate'> & { readonly deliveries?: readonly CallOffDelivery[] }} c
 * @param {string} needDate
 * @returns {readonly CallOffDelivery[] | undefined}
 */
export function movedDeliveries(c, needDate) {
  if (!c.deliveries) return undefined;
  const days = daysBetween(c.needDate, needDate);
  return c.deliveries.map((d) => ({ ...copyDelivery(d), date: addDays(d.date, days) }));
}

/**
 * BL-462a — the quantity both sides agreed for a delivery: what is open or
 * shipped, plus what the planner closed. OTIF and CFOT measure against it, so
 * "Close the rest" never turns a short delivery into a full one.
 * @param {CallOffDelivery} d
 * @returns {number}
 */
export const agreedDeliveryQuantity = (d) => deliveryQuantity(d) + (d.closedQuantity ?? 0);

/**
 * @param {readonly { poLineId: string; quantity: number }[]} a
 * @param {readonly { poLineId: string; quantity: number }[]} b
 * @returns {boolean}
 */
const sameDeliveryLines = (a, b) => {
  if (a.length !== b.length) return false;
  return a.every((l, i) => l.poLineId === b[i].poLineId && l.quantity === b[i].quantity);
};

/**
 * @param {readonly CallOffDelivery[]} a
 * @param {readonly CallOffDelivery[]} b
 * @returns {boolean}
 */
const sameDeliveries = (a, b) => {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x.date.localeCompare(y.date));
  const sb = [...b].sort((x, y) => x.date.localeCompare(y.date));
  return sa.every(
    (d, i) =>
      d.date === sb[i].date &&
      d.quantity === sb[i].quantity &&
      (!d.lines || !sb[i].lines || sameDeliveryLines(d.lines, sb[i].lines ?? []))
  );
};

/**
 * @param {Pick<CallOff, 'quantity' | 'needDate' | 'lines'> & { readonly deliveries?: readonly CallOffDelivery[] }} callOff
 * @param {CallOffConfirmationKind} kind
 * @param {ConfirmationInput} input
 * @returns {{ deliveries: readonly CallOffDelivery[] } | { refusal: ConfirmationRefusal }}
 */
export function proposedDeliveries(callOff, kind, input) {
  switch (kind) {
    case 'confirm':
      // BL-462a — confirm as requested is the released deliveries, each with
      // its own date and quantity (1 delivery on the need date for an older
      // record).
      return { deliveries: releasedDeliveries(callOff).map(copyDelivery) };
    case 'newDate': {
      if (!isCallOffDate(input.confirmedDate)) return { refusal: 'date' };
      // BL-462a — with several released deliveries, all of them on the need date
      // is a different answer, not the same one.
      if (input.confirmedDate === callOff.needDate && releasedDeliveries(callOff).length === 1)
        return { refusal: 'sameDate' };
      return { deliveries: [{ quantity: callOff.quantity, date: input.confirmedDate }] };
    }
    case 'changes': {
      if (!isPositiveQty(input.confirmedQty)) return { refusal: 'quantity' };
      if (input.confirmedQty === callOff.quantity) return { refusal: 'sameQuantity' };
      const date =
        input.confirmedDate === undefined || input.confirmedDate === ''
          ? callOff.needDate
          : input.confirmedDate;
      if (!isCallOffDate(date)) return { refusal: 'date' };
      return { deliveries: [{ quantity: input.confirmedQty, date }] };
    }
    case 'partial': {
      // BL-462a (AC-3) — 1 or more deliveries; they must add up to the
      // quantity requested (the confirmed quantity of the call-off).
      const rows = input.deliveries;
      if (!Array.isArray(rows) || rows.length === 0) return { refusal: 'splitCount' };
      /** @type {CallOffDelivery[]} */
      const out = [];
      for (const r of /** @type {Partial<CallOffDelivery>[]} */ (rows)) {
        if (!isPositiveQty(r?.quantity)) return { refusal: 'quantity' };
        if (!isCallOffDate(r?.date)) return { refusal: 'date' };
        out.push({ quantity: r.quantity, date: r.date });
      }
      const dates = new Set(out.map((d) => d.date));
      if (dates.size !== out.length) return { refusal: 'splitDates' };
      const total = out.reduce((sum, d) => sum + d.quantity, 0);
      if (total !== callOff.quantity) return { refusal: 'splitTotal' };
      out.sort((a, b) => a.date.localeCompare(b.date));
      // With several PO lines each delivery carries its own quantity per line.
      const lines = callOff.lines ?? [];
      return { deliveries: (lines.length > 1 && allocateDeliveryPlan(lines, out)) || out };
    }
  }
}

/**
 * What the confirmation rule found (CLO-4 BR-05, BL-463a — CR-05 and its
 * tolerance are retired). Each finding names the difference and whether it
 * sends the confirmation to the planner, so both call-off screens can show the
 * rule AND its reason from the same derivation the verb uses.
 *
 * · `asRequested` — exactly the released quantity on the need date.
 * · `over`        — more than the released quantity: waits for the planner.
 * · `short`       — less than the released quantity: waits for the planner.
 * · `late`        — a delivery after the need date: waits for the planner.
 * · `early`       — a delivery before the need date: waits for the planner.
 * · `split`       — an answer in several deliveries: always waits for the planner.
 */
/** @typedef {'asRequested' | 'over' | 'short' | 'late' | 'early' | 'split'} ToleranceFindingKind */

/**
 * `qty`:  Quantity over or short of the released quantity.
 * `pct`:  That quantity as a percentage of the released quantity (display only; the decision is exact).
 * `days`:  For `late` / `early`: the largest number of days off the need date.
 * `date`:  For `late` / `early`: the delivery date furthest from the need date.
 *
 * @typedef {{
 *   readonly kind: ToleranceFindingKind;
 *   readonly needsApproval: boolean;
 *   readonly qty?: number;
 *   readonly pct?: number;
 *   readonly days?: number;
 *   readonly date?: string;
 * }} ToleranceFinding
 */

/** Where a confirmation falls against the rule (CLO-4 BR-05). */
/**
 * `within`:  Accepted automatically — exactly the requested quantity on the need date, one delivery.
 * `short`:  A shortfall: waits for the planner like any other difference.
 *
 * @typedef {{
 *   readonly within: boolean;
 *   readonly overQty: boolean;
 *   readonly short: boolean;
 *   readonly early: boolean;
 *   readonly late: boolean;
 *   readonly findings: readonly ToleranceFinding[];
 * }} ToleranceCheck
 */

/**
 * Percentage for display, to 2 decimals.
 * @param {number} part
 * @param {number} whole
 */
const pctOf = (part, whole) => Math.round((part / whole) * 10_000) / 100;

/**
 * CLO-4 BR-05 (BL-463a) + BL-462a (CLO-3, task 13A) — no tolerance. An answer
 * that equals the released deliveries, each with its date and quantity, is
 * accepted at once. Any other answer waits for the planner: a different
 * quantity or date, higher or lower, earlier or later, or any other split.
 * @param {Pick<CallOff, 'quantity' | 'needDate'> & { readonly deliveries?: readonly CallOffDelivery[] }} callOff
 * @param {readonly CallOffDelivery[]} deliveries
 * @returns {ToleranceCheck}
 */
export function checkTolerance(callOff, deliveries) {
  const requested = releasedDeliveries(callOff);
  if (sameDeliveries(requested, deliveries)) {
    return {
      within: true,
      overQty: false,
      short: false,
      early: false,
      late: false,
      findings: [{ kind: 'asRequested', needsApproval: false }]
    };
  }
  const total = deliveries.reduce((s, d) => s + d.quantity, 0);
  const over = total - callOff.quantity;
  const overQty = over > 0;
  const short = over < 0;
  const byDate = [...deliveries].sort((a, b) => a.date.localeCompare(b.date));
  const latest = byDate[byDate.length - 1]?.date ?? callOff.needDate;
  const earliest = byDate[0]?.date ?? callOff.needDate;
  const lateBy = Math.max(0, daysBetween(callOff.needDate, latest));
  const earlyBy = Math.max(0, daysBetween(earliest, callOff.needDate));
  const late = lateBy > 0;
  const early = earlyBy > 0;
  const split = deliveries.length > 1;

  /** @type {ToleranceFinding[]} */
  const findings = [];
  if (over > 0) {
    findings.push({
      kind: 'over',
      needsApproval: true,
      qty: over,
      pct: pctOf(over, callOff.quantity)
    });
  }
  if (short) {
    findings.push({
      kind: 'short',
      needsApproval: true,
      qty: -over,
      pct: pctOf(-over, callOff.quantity)
    });
  }
  if (late) findings.push({ kind: 'late', needsApproval: true, days: lateBy, date: latest });
  if (early) findings.push({ kind: 'early', needsApproval: true, days: earlyBy, date: earliest });
  if (split) findings.push({ kind: 'split', needsApproval: true });
  if (findings.length === 0) findings.push({ kind: 'asRequested', needsApproval: false });

  const within = !findings.some((f) => f.needsApproval);
  return { within, overQty, short, early, late, findings };
}

/**
 * The shortfall an ACCEPTED or waiting confirmation leaves against the released
 * quantity — the "visible partial" of CR-05. 0 when nothing is short or the
 * supplier has not answered.
 * @param {Pick<CallOff, 'quantity' | 'confirmation'>} c
 * @returns {number}
 */
export function confirmedShortfall(c) {
  if (!c.confirmation) return 0;
  const total = c.confirmation.deliveries.reduce((s, d) => s + d.quantity, 0);
  return Math.max(0, c.quantity - total);
}

/**
 * The stored state each confirming answer lands in.
 * @type {Readonly<Record<CallOffConfirmationKind, CallOffStatus>>}
 */
export const CONFIRMATION_STATE = {
  confirm: 'Confirmed',
  newDate: 'Confirmed with New Date',
  changes: 'Confirmed with Changes',
  partial: 'Partially Confirmed'
};

/**
 * @param {Pick<CallOff, 'confirmation'>} c
 * @returns {boolean}
 */
export const isAwaitingApproval = (c) => c.confirmation?.approval === 'awaiting';

/**
 * Confirmed by the supplier AND accepted (automatically or by the planner).
 * @param {Pick<CallOff, 'status' | 'confirmation'>} c
 * @returns {boolean}
 */
export const isConfirmedAndAccepted = (c) =>
  CALL_OFF_CONFIRMED_STATES.includes(c.status) && !isAwaitingApproval(c);

// ── DRC-5 (BL-191) · a call-off delayed by an LTP drop ─────────────────────
//
// SC-HUB-DA-ROP-CALLOFF-REQUIREMENTS-2026-10 DRC-5, [MoM 1B]: when the LTP
// drops, the planner may propose moving a CONFIRMED call-off to a later need
// date; the supplier must approve the delay. It is built on the existing change
// and confirmation verbs, not beside them:
//   · the planner's `t_calloff_change` carries the coded reason `ltp-dropped`
//     (BL-32 list `callOffChange`) and the later need date. The call-off goes
//     back to Awaiting Confirmation as every change does, but its need date
//     does NOT move yet: the proposal is recorded as a pending `CallOffDelay`.
//   · the supplier answers on its confirmation screen with `t_calloff_confirm`
//     and `delayAnswer`: `approve` moves the need date and confirms it;
//     `reject` confirms the call-off on its old date. Either way it is
//     Confirmed again, released, and still supply.
// Because the need date moves only on approval, the rolling demand
// anticipation (which buckets released call-offs by need-date week,
// `openSupplyIndex`) moves only on approval too — nothing here touches it.

/** The `callOffChange` code that makes a change a delay the supplier approves. */
export const LTP_DROPPED_CODE = 'ltp-dropped';

/** @typedef {'approve' | 'reject'} DelayAnswer */
/** @type {readonly DelayAnswer[]} */
export const DELAY_ANSWERS = ['approve', 'reject'];

/**
 * The delay awaiting the supplier's answer, or null.
 * @param {Pick<CallOff, 'delays'>} c
 * @returns {import('../data/types').CallOffDelay | null}
 */
export const pendingDelay = (c) => (c.delays ?? []).find((d) => d.answer === null) ?? null;

/**
 * DRC-5 — why a planner's change proposing a delay for an LTP drop is refused,
 * or null. The change must name a LATER need date and leave the quantity as it
 * is (a delay moves the delivery; it does not resize it), and the call-off must
 * be confirmed and accepted (a delay is proposed against what the supplier
 * agreed, not against a rejection).
 *   · NOT_CONFIRMED — the call-off is not confirmed and accepted.
 *   · NEED_DATE_REQUIRED — no new need date.
 *   · NOT_LATER — the new need date is not after the current one.
 *   · QUANTITY_CHANGED — the change also resizes the call-off.
 * @param {Pick<CallOff, 'status' | 'confirmation' | 'needDate' | 'quantity'>} c
 * @param {{ readonly needDate?: unknown; readonly quantity?: unknown }} payload
 * @returns {'NOT_CONFIRMED' | 'NEED_DATE_REQUIRED' | 'NOT_LATER' | 'QUANTITY_CHANGED' | null}
 */
export function delayProposalRefusal(c, payload) {
  if (!isConfirmedAndAccepted(c)) return 'NOT_CONFIRMED';
  if (!isCallOffDate(payload.needDate)) return 'NEED_DATE_REQUIRED';
  if (payload.needDate <= c.needDate) return 'NOT_LATER';
  if (payload.quantity !== undefined && payload.quantity !== c.quantity) return 'QUANTITY_CHANGED';
  return null;
}

/**
 * DRC-5 — why a supplier's answer is refused while a delay is (or is not)
 * pending, or null.
 *   · DELAY_PENDING — a delay awaits an answer and this is not `t_calloff_confirm`
 *     with `delayAnswer` approve or reject (the other answers would confirm or
 *     reject something the planner did not ask).
 *   · NO_DELAY_PENDING — `delayAnswer` was sent but no delay awaits one.
 * @param {Pick<CallOff, 'delays'>} c
 * @param {'confirm' | 'newDate' | 'changes' | 'partial' | 'reject'} answer
 * @param {unknown} delayAnswer
 * @returns {'DELAY_PENDING' | 'NO_DELAY_PENDING' | null}
 */
export function delayAnswerRefusal(c, answer, delayAnswer) {
  const pending = pendingDelay(c) !== null;
  if (!pending) return delayAnswer === undefined ? null : 'NO_DELAY_PENDING';
  return answer === 'confirm' &&
    /** @type {readonly unknown[]} */ (DELAY_ANSWERS).includes(delayAnswer)
    ? null
    : 'DELAY_PENDING';
}

/**
 * The approved need date(s) and quantities OTIF is measured against (BR-07):
 * the accepted confirmation's deliveries; else what both sides last agreed
 * (BL-66 (2) — a planner's change applies only once the supplier confirms it
 * and that confirmation is accepted); else the released call-off, which is all
 * there is before the supplier has ever confirmed.
 * @param {CallOff} c
 * @returns {readonly CallOffDelivery[]}
 */
export function approvedDeliveries(c) {
  if (c.confirmation && isConfirmedAndAccepted(c)) return c.confirmation.deliveries;
  if (c.agreedDeliveries && c.agreedDeliveries.length > 0) return c.agreedDeliveries;
  return releasedDeliveries(c);
}

/** BL-462a — the stable id of the delivery at `seq` in `approvedDeliveries`: `d1`, `d2`, … */
/** @param {number} seq @returns {string} */
export const deliveryIdAt = (seq) => `d${seq + 1}`;

/** BL-462a — the delivery id an ASN ships; an ASN stored before the rule is the first delivery. */
/** @param {Pick<ASN, 'deliveryId'>} a @returns {string} */
export const asnDeliveryId = (a) => a.deliveryId ?? 'd1';

/**
 * BL-462a — the approved deliveries of a call-off with their ids and indexes.
 * @param {CallOff} c
 * @returns {readonly (CallOffDelivery & { readonly id: string; readonly seq: number })[]}
 */
export const approvedDeliveriesWithIds = (c) =>
  approvedDeliveries(c).map((d, seq) => ({ ...d, id: deliveryIdAt(seq), seq }));

/**
 * BL-462a — the live (non-cancelled) ASNs of one delivery of a call-off.
 * @param {string} callOffId
 * @param {string} deliveryId
 * @param {readonly ASN[]} asns
 * @returns {ASN[]}
 */
export function deliveryAsns(callOffId, deliveryId, asns) {
  return asns.filter(
    (a) => a.callOffId === callOffId && asnDeliveryId(a) === deliveryId && a.status !== 'Cancelled'
  );
}

/**
 * The shipped quantity of one delivery: the sum of the line quantities of its
 * shipped ASNs (a draft has not shipped, a cancelled one never will).
 * @param {Pick<CallOff, 'id'> & import('./callOffLines').CallOffLineSource} c
 * @param {string} deliveryId
 * @param {readonly ASN[]} asns
 * @param {string} [excludeAsnNumber]
 * @returns {number}
 */
export function deliveryShippedQty(c, deliveryId, asns, excludeAsnNumber) {
  const materials = new Set(callOffLines(c).map((l) => l.materialCode));
  return deliveryAsns(c.id, deliveryId, asns)
    .filter((a) => SHIPPED_ASN_STATES.includes(a.status) && a.asnNumber !== excludeAsnNumber)
    .reduce(
      (sum, a) =>
        sum +
        a.lineItems
          .filter((l) => materials.size === 0 || materials.has(l.materialCode))
          .reduce((s, l) => s + (Number.isFinite(l.shippedQty) ? l.shippedQty : 0), 0),
      0
    );
}

/**
 * BL-462a — the planner's latest decision on a delivery shipped short, if any.
 * @param {Pick<CallOff, 'shortfallDecisions'>} c
 * @param {string} deliveryId
 * @returns {import('../data/types').CallOffShortfallDecision | undefined}
 */
export function shortfallDecisionFor(c, deliveryId) {
  const list = (c.shortfallDecisions ?? []).filter((d) => d.deliveryId === deliveryId);
  return list[list.length - 1];
}

/**
 * BL-492 — whether a delivery needs PTI's attention for a short shipment (the
 * heads-up that gives the planner a "Short shipments" row). True when ALL hold:
 *   · the confirmation is accepted (`isConfirmedAndAccepted`);
 *   · a shipped ASN exists (`shippedQty > 0`; a draft has not shipped);
 *   · a quantity is still open (`remainingQty > 0`);
 *   · the planner's last answer for this delivery is not "wait" for this same
 *     open quantity — a wait recorded against another open quantity no longer
 *     answers this one, so a second short ASN opens a new heads-up.
 * It does not depend on the supplier's next step: saving batch data or opening
 * a draft ASN for the rest leaves the shipped and open quantities as they are.
 * PURE; `deliveryViewsFor` computes the two quantities once and puts the result
 * on the delivery view (`shortfallHeadsUp`), which every screen reads.
 * @param {Pick<CallOff, 'status' | 'confirmation' | 'shortfallDecisions'>} c
 * @param {string} deliveryId
 * @param {number} shippedQty
 * @param {number} remainingQty
 * @returns {boolean}
 */
export function shortfallHeadsUpFor(c, deliveryId, shippedQty, remainingQty) {
  if (!isConfirmedAndAccepted(c)) return false;
  if (shippedQty <= 0 || remainingQty <= 0) return false;
  const last = shortfallDecisionFor(c, deliveryId);
  return !(last?.decision === 'wait' && last.quantity === remainingQty);
}

/**
 * The delivery a shipment or ASN names, or the refusal that names why it
 * cannot be resolved. Blank is allowed with 1 delivery.
 * @param {CallOff} c
 * @param {unknown} deliveryId
 * @returns {{ readonly entry: CallOffDelivery & { readonly id: string; readonly seq: number } } | { readonly refusal: string }}
 */
function deliveryEntryFor(c, deliveryId) {
  const approved = approvedDeliveriesWithIds(c);
  const named = isNonBlank(deliveryId) ? deliveryId.trim() : undefined;
  if (approved.length > 1 && !named) {
    return {
      refusal: `DELIVERY_REQUIRED: ${c.callOffNumber} has ${approved.length} deliveries; name the delivery this shipment is for`
    };
  }
  const entry = named ? approved.find((d) => d.id === named) : approved[0];
  if (!entry) {
    return { refusal: `DELIVERY_NOT_FOUND: ${c.callOffNumber} has no delivery ${named ?? ''}` };
  }
  return { entry };
}

/**
 * @param {Pick<CallOffDelivery, 'closedQuantity'>} entry
 * @returns {boolean}
 */
const restClosed = (entry) => (entry.closedQuantity ?? 0) > 0;

/**
 * The refusal for a delivery whose open quantity is gone: its rest was closed
 * by the planner, or it is fully shipped.
 * @param {CallOff} c
 * @param {{ readonly seq: number; readonly closedQuantity?: number }} entry
 * @returns {string}
 */
function deliveryGoneRefusal(c, entry) {
  return restClosed(entry)
    ? `DELIVERY_CLOSED: the rest of delivery ${entry.seq + 1} of ${c.callOffNumber} is closed; no ASN can ship it`
    : `DELIVERY_ALREADY_SHIPPED: delivery ${entry.seq + 1} of ${c.callOffNumber} is already shipped`;
}

/**
 * BL-462a (CLO-3 BR-02) — why a delivery takes no (other) ASN now, or null.
 * "Mark as shipped" and Create ASN ask the same question, so a notice is never
 * recorded for a shipment whose ASN the hub then refuses.
 * BL-463b — a delivery without batch data (or with no batch data for the rest
 * after a short shipment) takes no ASN either: the same refusal text says to
 * add batch data first. A dispatch notice that names an existing ASN skips this
 * rule (the dispatch policy checks only when no ASN is named), and a PO-level
 * ASN names no call-off, so it is unaffected.
 * BL-492 — the supplier does not wait for a decision of PTI: the refusal
 * `SHORTFALL_DECISION_PENDING` is gone. A delivery fully shipped or whose rest
 * the planner closed takes no ASN (`DELIVERY_ALREADY_SHIPPED` /
 * `DELIVERY_CLOSED`).
 * @param {CallOff} c
 * @param {unknown} deliveryId  The delivery named; blank is allowed with 1 delivery.
 * @param {readonly ASN[]} asns
 * @returns {string | null}
 */
export function deliveryAsnRefusal(c, deliveryId, asns) {
  const found = deliveryEntryFor(c, deliveryId);
  if ('refusal' in found) return found.refusal;
  const { entry } = found;
  const shipped = deliveryShippedQty(c, entry.id, asns);
  const remaining = Math.max(0, deliveryQuantity(entry) - shipped);
  if (shipped > 0 && remaining <= 0) return deliveryGoneRefusal(c, entry);
  if (!deliveryHasBatchData(c, entry, entry.id)) {
    return `BATCH_DATA_REQUIRED: add batch data first for delivery ${entry.seq + 1} of ${c.callOffNumber}`;
  }
  return null;
}

/**
 * BL-492 — the quantity an ASN carries for a call-off's materials: the sum of
 * its lines whose material is on the call-off (the same materials
 * `deliveryShippedQty` counts).
 * @param {Pick<CallOff, 'lines' | 'materialCode' | 'poId' | 'poNumber' | 'poLineId' | 'quantity'>} c
 * @param {readonly { readonly materialCode: string; readonly shippedQty?: number }[]} lines
 * @returns {number}
 */
export function callOffAsnQuantity(c, lines) {
  const materials = new Set(callOffLines(c).map((l) => l.materialCode));
  return lines.reduce(
    (sum, l) =>
      (materials.size === 0 || materials.has(l.materialCode)) && Number.isFinite(l.shippedQty)
        ? sum + /** @type {number} */ (l.shippedQty)
        : sum,
    0
  );
}

/**
 * BL-492 — why an ASN may not ship `quantity` on a delivery, or null. Once a
 * delivery has shipped, nobody can ship more than the quantity still open on
 * it: a second ASN ships "the rest". A delivery fully shipped or whose rest is
 * closed, and a draft opened for the rest before the planner closed it, are
 * refused by name. (A first ASN may still over-ship the agreed quantity as a
 * call-off warning, never a refusal — MR-6 BR-10, BR-12.)
 * @param {CallOff} c
 * @param {unknown} deliveryId
 * @param {readonly ASN[]} asns
 * @param {number} quantity
 * @param {string} [excludeAsnNumber]
 * @returns {string | null}
 */
export function deliveryShipmentRefusal(c, deliveryId, asns, quantity, excludeAsnNumber) {
  const found = deliveryEntryFor(c, deliveryId);
  if ('refusal' in found) return found.refusal;
  const { entry } = found;
  if (!(quantity > 0)) return null;
  const shipped = deliveryShippedQty(c, entry.id, asns, excludeAsnNumber);
  if (shipped <= 0) return null;
  const remaining = Math.max(0, deliveryQuantity(entry) - shipped);
  if (quantity <= remaining) return null;
  if (remaining <= 0) return deliveryGoneRefusal(c, entry);
  return `OVER_DELIVERY_QUANTITY: delivery ${entry.seq + 1} of ${c.callOffNumber} has ${remaining} open; this ASN ships ${quantity}`;
}

/**
 * BL-463b — the open batch data of one delivery, per line, for task 13B (the
 * ASN form is filled from it). Each entry is a line of the delivery with its
 * open batches (those that have not left on a submitted ASN), in stored order;
 * a line with no open batch is kept with an empty list. Null when the delivery
 * is unknown. PURE.
 * @param {CallOff} callOff
 * @param {string} deliveryId
 * @returns {readonly { readonly key: string; readonly line: import('../data/types').CallOffDeliveryLine; readonly batches: readonly import('../data/types').CallOffBatch[] }[] | null}
 */
export function deliveryBatchesByLine(callOff, deliveryId) {
  const entry = approvedDeliveriesWithIds(callOff).find((d) => d.id === deliveryId);
  if (!entry) return null;
  return batchLinesOf(callOff, entry, deliveryId).map(({ key, line, open }) => ({
    key,
    line,
    batches: open
  }));
}

/**
 * BL-463b — the deliveries without batch data across the call-offs of these
 * views (confirmed and accepted only), earliest date first. The rest of a
 * delivery shipped short needs its own batch data, so it counts while it has
 * none (BL-492 — whether or not PTI chose "Wait for the rest"). One entry per
 * delivery.
 * @param {readonly Pick<CallOffView, 'callOff' | 'deliveries'>[]} views
 * @returns {{ readonly callOffId: string; readonly callOffNumber: string; readonly deliveryId: string; readonly n: number; readonly date: string; readonly materialCode: string }[]}
 */
export function deliveriesAwaitingBatch(views) {
  /** @type {{ callOffId: string; callOffNumber: string; deliveryId: string; n: number; date: string; materialCode: string }[]} */
  const out = [];
  for (const v of views) {
    if (!isConfirmedAndAccepted(v.callOff)) continue;
    for (const d of v.deliveries) {
      if (d.state !== 'awaitingBatch' && d.state !== 'waitingRest') continue;
      out.push({
        callOffId: v.callOff.id,
        callOffNumber: v.callOff.callOffNumber,
        deliveryId: d.id,
        n: d.seq + 1,
        date: d.date,
        materialCode: v.callOff.materialCode
      });
    }
  }
  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.callOffNumber.localeCompare(b.callOffNumber) || a.n - b.n
  );
}

// ── BR-05 · confirmation deadline and Escalated (derived) ──────────────────

/** BR-05 — 1 working day after release, on the hub's calendar (BL-50: every
 * @param {CallOff} c
 * @param {WorkingCalendar} [cal]
 * @returns {Date | null}
 *  deadline reads the calendar the administrator maintains). */
export function confirmationDeadline(c, cal = hubWorkingCalendar()) {
  if (!c.releasedAt) return null;
  return addWorkingDays(documentInstant(c.releasedAt, cal), callOffConfirmWorkingDays(), cal);
}

/**
 * @param {CallOff} c
 * @param {string} nowIso
 * @returns {boolean}
 */
export function isCallOffEscalated(c, nowIso) {
  if (c.status !== 'Awaiting Confirmation') return false;
  const due = confirmationDeadline(c);
  return !!due && due.getTime() < Date.parse(nowIso);
}

// ── REQ-E09-04 · dispatch heads-ups (a linked ASN counts as one) ────────────

/**
 * @typedef {{
 *   readonly source: 'notice' | 'asn';
 *   readonly ref: string;
 *   readonly shippedDate: string;
 *   readonly expectedArrival: string;
 *   readonly quantity: number;
 *   readonly deliveryId?: string;
 * }} HeadsUp
 */

/**
 * The call-off's heads-ups: its own dispatch notices, plus every shipped ASN
 * linked to it (BR-05 — the supplier does not report twice). An ASN a notice
 * already names is not counted again.
 * @param {CallOff} c
 * @param {readonly ASN[]} asns
 * @returns {readonly HeadsUp[]}
 */
export function headsUpsFor(c, asns) {
  // BL-476 — a dispatch notice that belongs to a cancelled ASN no longer counts
  // (the shipment did not go); the notice stays in the call-off's record.
  const cancelledAsn = new Set(
    asns.filter((a) => a.status === 'Cancelled').map((a) => a.asnNumber)
  );
  const live = c.dispatches.filter((d) => !(d.asnNumber && cancelledAsn.has(d.asnNumber)));
  /** @type {HeadsUp[]} */
  const notices = live.map((d) => ({
    source: 'notice',
    ref: d.id,
    shippedDate: d.shippedDate,
    expectedArrival: d.expectedArrival,
    quantity: d.quantity,
    ...(d.deliveryId ? { deliveryId: d.deliveryId } : {})
  }));
  const named = new Set(live.map((d) => d.asnNumber).filter(Boolean));
  // BL-461b — a call-off's materials come from its lines. Two lines of the same
  // material give one material: the ASN's quantity counts once, not twice.
  const materials = new Set(callOffLines(c).map((l) => l.materialCode));
  // BL-462a — an ASN naming a delivery reads that delivery's lines: its
  // quantity and materials are the delivery's, not the whole call-off's.
  const deliveryList = approvedDeliveries(c);
  /**
   * @param {ASN} a
   * @returns {Set<string>}
   */
  const materialsFor = (a) => {
    if (!a.deliveryId) return materials;
    const seq = Number(a.deliveryId.replace(/^d/, '')) - 1;
    const slot = deliveryList[seq];
    if (!slot) return materials;
    return new Set(deliveryLinesOf(c, slot).map((l) => l.materialCode));
  };
  /** @type {HeadsUp[]} */
  const fromAsns = asns
    .filter(
      (a) =>
        a.callOffId === c.id && SHIPPED_ASN_STATES.includes(a.status) && !named.has(a.asnNumber)
    )
    .map((a) => {
      const mats = materialsFor(a);
      return {
        source: 'asn',
        ref: a.asnNumber,
        shippedDate: a.shipDate ?? a.eta.slice(0, 10),
        expectedArrival: a.eta.slice(0, 10),
        quantity: a.lineItems
          .filter((l) => mats.has(l.materialCode))
          .reduce((s, l) => s + l.shippedQty, 0),
        ...(a.deliveryId ? { deliveryId: a.deliveryId } : {})
      };
    });
  return [...notices, ...fromAsns].sort((a, b) =>
    a.expectedArrival.localeCompare(b.expectedArrival)
  );
}

/**
 * BL-462a — the approved deliveries in date order, each with what the
 * heads-ups that NAME it leave open, and the heads-ups that name none (an
 * older record, or a delivery that is no longer in the plan).
 * @template {{ readonly quantity: number; readonly deliveryId?: string }} H
 * @param {CallOff} c
 * @param {readonly H[]} headsUps
 * @returns {{ slots: { id: string; date: string; left: number }[]; named: { slot: { id: string; date: string }; headsUp: H }[]; unnamed: H[] }}
 */
function fillNamedDeliveries(c, headsUps) {
  const slots = approvedDeliveriesWithIds(c)
    .map((d) => ({ id: d.id, date: d.date, left: deliveryQuantity(d) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  /** @type {{ slot: { id: string; date: string }; headsUp: H }[]} */
  const named = [];
  /** @type {H[]} */
  const unnamed = [];
  for (const h of headsUps) {
    const slot = h.deliveryId ? slots.find((x) => x.id === h.deliveryId) : undefined;
    if (!slot) {
      unnamed.push(h);
      continue;
    }
    slot.left = Math.max(0, slot.left - h.quantity);
    named.push({ slot, headsUp: h });
  }
  return { slots, named, unnamed };
}

/**
 * At Risk (REQ-E09-04 edge case): a heads-up arrives after the approved date of
 * the delivery it fills. A heads-up that names its delivery fills that one
 * (BL-462a); the others fill the deliveries still open in date order.
 * @param {CallOff} c
 * @param {readonly HeadsUp[]} headsUps
 * @returns {boolean}
 */
export function isAtRisk(c, headsUps) {
  const { slots: all, named, unnamed } = fillNamedDeliveries(c, headsUps);
  if (named.some(({ slot, headsUp }) => headsUp.expectedArrival > slot.date)) return true;
  const slots = all.filter((x) => x.left > 0);
  let i = 0;
  let left = slots[0]?.left ?? 0;
  for (const h of unnamed) {
    if (i >= slots.length) break;
    if (h.expectedArrival > slots[i].date) return true;
    left -= h.quantity;
    while (left <= 0 && i < slots.length) {
      i += 1;
      left += slots[i]?.left ?? 0;
    }
  }
  return false;
}

// ── MR-6 BR-10 to BR-12 · the ASN against its call-off (warnings only) ─────

/** The ASN fields the call-off check reads. `asnNumber` is '' for an ASN the wizard has not created yet. */
/**
 * `lineItems`:  The lines as entered: material and shipped quantity.
 *
 * @typedef {Pick<ASN, 'asnNumber' | 'eta'> & Partial<Pick<ASN, 'shipDate' | 'callOffFinal' | 'callOffId' | 'poReference' | 'deliveryId'>> & {
 *     readonly lineItems: readonly Pick<AsnLineItem, 'materialCode' | 'shippedQty'>[];
 *   }} AsnForCallOffCheck
 */

/**
 * @param {{ readonly lineItems: readonly Pick<AsnLineItem, 'materialCode' | 'shippedQty'>[] }} a
 * @param {string} materialCode
 * @returns {number}
 */
const shippedOf = (a, materialCode) =>
  a.lineItems
    .filter((l) => l.materialCode === materialCode && Number.isFinite(l.shippedQty))
    .reduce((s, l) => s + l.shippedQty, 0);

/**
 * Order of shipment: ship date (else ETA), then ASN number.
 * @param {Pick<ASN, 'asnNumber' | 'eta'> & Partial<Pick<ASN, 'shipDate'>>} a
 * @returns {string}
 */
const shipKey = (a) => `${(a.shipDate ?? a.eta ?? '').slice(0, 10)}|${a.asnNumber}`;

/**
 * The call-off's ASNs shipped before this one: linked to it, shipped (a draft
 * has not left, a cancelled one never will), and earlier by ship date then ASN
 * number. An ASN not yet numbered (the wizard's) comes after all of them.
 * @param {string} callOffId
 * @param {readonly ASN[]} asns
 * @param {AsnForCallOffCheck} asn
 * @returns {ASN[]}
 */
function earlierAsns(callOffId, asns, asn) {
  const mine = shipKey(asn);
  return asns.filter(
    (a) =>
      a.callOffId === callOffId &&
      a.asnNumber !== asn.asnNumber &&
      SHIPPED_ASN_STATES.includes(a.status) &&
      (asn.asnNumber === '' || shipKey(a) < mine)
  );
}

/**
 * MR-6 BR-10 — how an ASN differs from the call-off it ships. PURE; warnings
 * only, never a refusal (BR-12). The same function feeds the wizard's confirm
 * step, the Submit drawer, the record stored at submit, and the planner's
 * "Mismatch" marker, which recomputes it on read (edge case 6).
 *
 * · Quantity, per material: the call-off's shipped total (its earlier shipped
 *   ASNs plus this one) against the agreed total — the approved deliveries,
 *   so a call-off confirmed with changes or re-agreed is compared with what
 *   was agreed, not the original release (edge case 5). Any quantity over the
 *   agreed total warns; under warns only once the ASN is marked final
 *   (CLO-4 BR-06, BL-463a — no tolerance).
 * · Date: the ETA against the agreed delivery this ASN fills (deliveries fill
 *   in date order, as `isAtRisk` reads them). Any date that differs, earlier
 *   or later, warns.
 * · Material: an ASN line whose material is not the call-off's.
 * @param {CallOff} callOff
 * @param {readonly ASN[]} asns
 * @param {AsnForCallOffCheck} asn
 * @returns {CallOffWarning[]}
 */
export function callOffWarnings(callOff, asns, asn) {
  /** @type {CallOffWarning[]} */
  const out = [];
  const callOffNumber = callOff.callOffNumber;
  const callOffMaterials = new Set(callOffLines(callOff).map((l) => l.materialCode));
  for (const l of asn.lineItems) {
    if (!callOffMaterials.has(l.materialCode)) {
      out.push({
        kind: 'material',
        detail: {
          callOffNumber,
          materialCode: l.materialCode,
          expectedMaterial: callOff.materialCode
        }
      });
    }
  }
  const eta = (asn.eta ?? '').slice(0, 10);
  // BL-462a (AC-2) — an ASN that names its delivery is compared with THAT
  // delivery: its own date and quantity, so one ASN per delivery never reads
  // as a Mismatch because of another delivery's shipment.
  if (asn.deliveryId) {
    const list = approvedDeliveries(callOff);
    const seq = Number(asn.deliveryId.replace(/^d/, '')) - 1;
    const slot = list[seq];
    if (slot) {
      const slotLines = deliveryLinesOf(callOff, slot);
      const slotMaterials = new Set(slotLines.map((l) => l.materialCode));
      const sumOf = (
        /** @type {{ lineItems: readonly Pick<AsnLineItem, 'materialCode' | 'shippedQty'>[] }} */ a
      ) =>
        a.lineItems
          .filter((l) => slotMaterials.has(l.materialCode) && Number.isFinite(l.shippedQty))
          .reduce((s, l) => s + l.shippedQty, 0);
      const prior = asns
        .filter(
          (a) =>
            a.callOffId === callOff.id &&
            a.asnNumber !== asn.asnNumber &&
            asnDeliveryId(a) === asn.deliveryId &&
            SHIPPED_ASN_STATES.includes(a.status)
        )
        .reduce((s, a) => s + sumOf(a), 0);
      const shipped = prior + sumOf(asn);
      const agreed = deliveryQuantity(slot);
      const diff = shipped - agreed;
      if (diff > 0) {
        out.push({
          kind: 'qtyOver',
          detail: { callOffNumber, shipped, agreed, pct: pctOf(diff, agreed) }
        });
      }
      if (diff < 0 && asn.callOffFinal === true) {
        out.push({
          kind: 'qtyUnder',
          detail: { callOffNumber, shipped, agreed, pct: pctOf(-diff, agreed) }
        });
      }
      if (isCallOffDate(eta)) {
        const days = daysBetween(slot.date, eta);
        if (days > 0) {
          out.push({ kind: 'late', detail: { callOffNumber, eta, agreedDate: slot.date, days } });
        } else if (days < 0) {
          out.push({
            kind: 'early',
            detail: { callOffNumber, eta, agreedDate: slot.date, days: -days }
          });
        }
      }
      return out;
    }
  }
  const prior = earlierAsns(callOff.id, asns, asn).reduce(
    (s, a) => s + shippedOf(a, callOff.materialCode),
    0
  );
  const shipped = prior + shippedOf(asn, callOff.materialCode);
  const slots = [...approvedDeliveries(callOff)].sort((a, b) => a.date.localeCompare(b.date));
  const agreed = slots.reduce((s, d) => s + deliveryQuantity(d), 0);
  const diff = shipped - agreed;
  // CLO-4 BR-06 — any quantity above the agreed total warns (no tolerance).
  if (diff > 0) {
    out.push({
      kind: 'qtyOver',
      detail: { callOffNumber, shipped, agreed, pct: pctOf(diff, agreed) }
    });
  }
  if (diff < 0 && asn.callOffFinal === true) {
    out.push({
      kind: 'qtyUnder',
      detail: { callOffNumber, shipped, agreed, pct: pctOf(-diff, agreed) }
    });
  }
  if (isCallOffDate(eta) && slots.length > 0) {
    let filled = 0;
    const slot =
      slots.find((d) => (filled += deliveryQuantity(d)) > prior) ?? slots[slots.length - 1];
    const days = daysBetween(slot.date, eta);
    if (days > 0) {
      out.push({ kind: 'late', detail: { callOffNumber, eta, agreedDate: slot.date, days } });
    } else if (days < 0) {
      out.push({
        kind: 'early',
        detail: { callOffNumber, eta, agreedDate: slot.date, days: -days }
      });
    }
  }
  return out;
}

/**
 * MR-6 BR-11 — an OPEN confirmed call-off: confirmed and accepted, and its
 * delivery not yet settled (not due, dispatched or at risk — not delivered,
 * late-received or missed).
 * @param {Pick<CallOffView, 'callOff' | 'delivery'>} v
 * @returns {boolean}
 */
export function isOpenCallOff(v) {
  return (
    isConfirmedAndAccepted(v.callOff) &&
    (v.delivery === 'notDue' || v.delivery === 'dispatched' || v.delivery === 'atRisk')
  );
}

/**
 * MR-6 BR-11 — "This PO line has an open call-off; link it?": the ASN names no
 * call-off, ships the PO line's material, and the line has an open confirmed
 * call-off. `callOffs` are the open ones (`isOpenCallOff`). A warning only.
 * @param {Pick<POLineItem, 'id' | 'materialCode'>} poLine
 * @param {readonly CallOff[]} callOffs
 * @param {AsnForCallOffCheck} asn
 * @returns {CallOffWarning | null}
 */
export function unlinkedCallOffWarning(poLine, callOffs, asn) {
  if (asn.callOffId) return null;
  if (shippedOf(asn, poLine.materialCode) <= 0) return null;
  const open = callOffs.filter(
    (c) =>
      callOffLines(c).some(
        (l) =>
          l.poLineId === poLine.id &&
          (asn.poReference === undefined || l.poNumber === asn.poReference)
      ) && isConfirmedAndAccepted(c)
  );
  if (open.length === 0) return null;
  return {
    kind: 'unlinked',
    detail: { materialCode: poLine.materialCode, callOffNumbers: open.map((c) => c.callOffNumber) }
  };
}

/**
 * Every call-off warning an ASN carries now: BR-10 against the call-off it
 * names, else BR-11 for each PO line (read off the PO's call-offs) with an
 * open confirmed call-off. An ASN naming a call-off that is gone warns nothing.
 * `views` are the call-off projection (`callOffViews`), which is what knows
 * whether a call-off is still open.
 * @param {AsnForCallOffCheck} asn
 * @param {readonly Pick<CallOffView, 'callOff' | 'delivery'>[]} views
 * @param {readonly ASN[]} asns
 * @returns {CallOffWarning[]}
 */
export function asnCallOffWarnings(asn, views, asns) {
  if (asn.callOffId) {
    const c = views.find((v) => v.callOff.id === asn.callOffId)?.callOff;
    return c ? callOffWarnings(c, asns, asn) : [];
  }
  const open = views.filter(isOpenCallOff).map((v) => v.callOff);
  const lines = /** @type {Map<string, Pick<POLineItem, 'id' | 'materialCode'>>} */ (new Map());
  for (const c of open) {
    for (const l of callOffLines(c)) {
      if (l.poNumber === asn.poReference && !lines.has(l.poLineId))
        lines.set(l.poLineId, { id: l.poLineId, materialCode: l.materialCode });
    }
  }
  return [...lines.values()]
    .map((l) => unlinkedCallOffWarning(l, open, asn))
    .filter(/** @returns {w is CallOffWarning} */ (w) => w !== null);
}

// ── MR-6 BR-13 · confirmed call-offs the supplier's stock must cover ────────

/** A supplier × material's confirmed call-off deliveries still to ship, in date order. */
/**
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly deliveries: readonly CallOffDelivery[];
 * }} CallOffCoverSubject
 */

/**
 * MR-6 BR-13 — what the supplier's stock has to cover: every OPEN confirmed
 * call-off's approved deliveries (`isOpenCallOff` — a call-off already
 * received, received late or missed is not asked of stock), less what its
 * heads-ups (linked shipped ASNs and dispatch notices) already carry, earliest
 * first. Grouped per supplier × material, so two call-offs that each fit but
 * together do not are seen together.
 * @param {readonly Pick<CallOffView, 'callOff' | 'delivery' | 'headsUps'>[]} views
 * @returns {CallOffCoverSubject[]}
 */
export function callOffCoverSubjects(views) {
  const groups =
    /** @type {Map<string, { supplierId: string; supplierName: string; materialCode: string; deliveries: CallOffDelivery[] }>} */ (
      new Map()
    );
  for (const v of views) {
    if (!isOpenCallOff(v)) continue;
    const c = v.callOff;
    const { slots, unnamed } = fillNamedDeliveries(c, v.headsUps);
    let sent = unnamed.reduce((s, h) => s + h.quantity, 0);
    /** @type {CallOffDelivery[]} */
    const outstanding = [];
    for (const d of slots) {
      const take = Math.min(sent, d.left);
      sent -= take;
      if (d.left - take > 0) outstanding.push({ quantity: d.left - take, date: d.date });
    }
    if (outstanding.length === 0) continue;
    // BL-461b — each material of the call-off counts its own share of the
    // deliveries; 2 lines of one material give one material and the full share.
    const byMaterial = new Map();
    for (const l of callOffLines(c)) {
      byMaterial.set(l.materialCode, (byMaterial.get(l.materialCode) ?? 0) + l.quantity);
    }
    const total = [...byMaterial.values()].reduce((s, n) => s + n, 0);
    /** @type {readonly [string, number][]} */
    const shares =
      total > 0
        ? [...byMaterial.entries()].map(
            ([materialCode, qty]) => /** @type {[string, number]} */ ([materialCode, qty / total])
          )
        : [[c.materialCode, 1]];
    for (const [materialCode, share] of shares) {
      const key = `${c.supplierId}|${materialCode}`;
      const g = groups.get(key) ?? {
        supplierId: c.supplierId,
        supplierName: c.supplierName,
        materialCode,
        deliveries: /** @type {CallOffDelivery[]} */ ([])
      };
      g.deliveries.push(
        ...outstanding.map((d) => ({ quantity: d.quantity * share, date: d.date }))
      );
      groups.set(key, g);
    }
  }
  return [...groups.values()].map((g) => ({
    ...g,
    deliveries: [...g.deliveries].sort((a, b) => a.date.localeCompare(b.date))
  }));
}

// ── CR-06 to CR-08 · delivery result and OTIF (pure; reused by Phase 6) ─────

/** A goods receipt line, reduced to what the match needs. */
/**
 * @typedef {{
 *   readonly ref: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly date: string;
 *   readonly quantity: number;
 * }} ReceiptEvent
 */

/**
 * @param {readonly GoodsReceipt[]} receipts
 * @returns {readonly ReceiptEvent[]}
 */
export function receiptEvents(receipts) {
  return receipts.flatMap((gr) =>
    gr.inspectionResults.map((r) => ({
      ref: gr.grNumber,
      supplierId: gr.supplierId,
      materialCode: r.materialCode,
      date: gr.receivedDate.slice(0, 10),
      quantity: r.qtyReceived
    }))
  );
}

/** @typedef {'onTime' | 'late' | 'missed' | 'pending'} DeliveryTiming */

/**
 * `seq`:  Index of the approved delivery (a partially confirmed call-off has 2).
 * `inFull`:  CR-08: received (or dispatched) quantity ≥ approved quantity; null while pending or missed.
 * `basis`:  What the result rests on: goods receipts, the supplier's heads-up, or nothing yet.
 * `ref`:  The first receipt matched (or the heads-up).
 * `refs`:  Every receipt counted toward this delivery, first match first (BL-66 (3)).
 * `quantity`:  The quantity counted: the SUM of the matched receipts (or the heads-up's).
 *
 * @typedef {{
 *   readonly callOffId: string;
 *   readonly seq: number;
 *   readonly approvedDate: string;
 *   readonly approvedQty: number;
 *   readonly timing: DeliveryTiming;
 *   readonly inFull: boolean | null;
 *   readonly basis: 'receipt' | 'dispatch' | 'none';
 *   readonly ref?: string;
 *   readonly refs?: readonly string[];
 *   readonly quantity?: number;
 * }} DeliveryResult
 */

/**
 * Call-offs whose delivery is measured: released, not rejected, not a draft.
 * @param {CallOff} c
 * @returns {boolean}
 */
export const isMeasured = (c) => isReleased(c);

/**
 * Delivery results for every measured call-off, per approved delivery.
 *
 * CR-06: a receipt counts toward a delivery of the same supplier and material
 * when it arrives no more than EARLY_DELIVERY_WINDOW_DAYS before the approved
 * date and no more than MATCH_WINDOW_DAYS after it. KPI-2 amended (BL-234): an
 * earlier date the planner approved IS the approved date, so a receipt on it
 * is on time however early it is against the need date; only an unconfirmed
 * early receipt meets the window. Deliveries take receipts in
 * date order, each the closest date then the closest quantity, and a receipt is
 * used once.
 *
 * CR-08 (BL-66 (3)): "in full" is the SUM of every receipt matched to the
 * delivery. After each delivery has taken its closest receipt, every receipt
 * still unused goes to the nearest delivery (same supplier and material, inside
 * its window) that is still short — so two partial receipts add up, while a
 * receipt that is another call-off's closest match is never taken from it. A
 * delivery is on time only when every receipt counted for it arrived on or
 * before its approved date (CR-07).
 *
 * CR-07 (BL-66 (5)): with no receipt, a delivery is MISSED once
 * DELIVERY_GRACE_DAYS have passed after its approved date — whether or not the
 * supplier sent a heads-up. Before then a heads-up (ASN or notice, dated by
 * expected arrival) stands in as a provisional result, and nothing at all is
 * pending.
 * @param {readonly CallOff[]} callOffs
 * @param {readonly ReceiptEvent[]} receipts
 * @param {readonly ASN[]} asns
 * @param {string} nowIso
 * @returns {readonly DeliveryResult[]}
 */
export function deliveryResults(callOffs, receipts, asns, nowIso) {
  const slots = callOffs
    .filter(isMeasured)
    .flatMap((c) => approvedDeliveries(c).map((d, seq) => ({ c, d, seq })))
    .sort(
      (a, b) => a.d.date.localeCompare(b.d.date) || a.c.id.localeCompare(b.c.id) || a.seq - b.seq
    );
  /** @typedef {(typeof slots)[number]} Slot */
  // BL-461b — a call-off's materials are those of its lines; a receipt for any
  // one of them can fill its delivery, and 2 lines of the same material still
  // count that material once.
  const materialsOf = new Map(
    callOffs.map((c) => [c.id, new Set(callOffLines(c).map((l) => l.materialCode))])
  );
  /**
   * BL-462a — a delivery's materials: its own lines when it carries them,
   * else the call-off's lines (an older record).
   * @param {Slot} s
   * @returns {Set<string>}
   */
  const materialsForSlot = (s) =>
    s.d.lines && s.d.lines.length > 0
      ? new Set(s.d.lines.map((l) => l.materialCode))
      : (materialsOf.get(s.c.id) ?? new Set([s.c.materialCode]));
  /**
   * @param {Slot} s
   * @param {ReceiptEvent} r
   * @returns {boolean}
   */
  const matchable = (s, r) => {
    const offset = daysBetween(s.d.date, r.date);
    return (
      r.supplierId === s.c.supplierId &&
      materialsForSlot(s).has(r.materialCode) &&
      offset >= -EARLY_DELIVERY_WINDOW_DAYS &&
      offset <= MATCH_WINDOW_DAYS
    );
  };
  const used = /** @type {Set<ReceiptEvent>} */ (new Set());
  const matched = /** @type {Map<Slot, ReceiptEvent[]>} */ (new Map());

  // Pass 1 — CR-06: each delivery takes its closest receipt.
  for (const s of slots) {
    const candidates = receipts.filter((r) => !used.has(r) && matchable(s, r));
    if (candidates.length === 0) continue;
    const want = deliveryQuantity(s.d);
    const pick = [...candidates].sort(
      (a, b) =>
        Math.abs(daysBetween(s.d.date, a.date)) - Math.abs(daysBetween(s.d.date, b.date)) ||
        Math.abs(a.quantity - want) - Math.abs(b.quantity - want) ||
        a.ref.localeCompare(b.ref)
    )[0];
    used.add(pick);
    matched.set(s, [pick]);
  }

  // Pass 2 — CR-08: a receipt left over tops up the nearest delivery still short.
  /**
   * @param {readonly ReceiptEvent[]} rs
   * @returns {number}
   */
  const total = (rs) => rs.reduce((t, r) => t + r.quantity, 0);
  const leftovers = receipts
    .filter((r) => !used.has(r))
    .sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));
  for (const r of leftovers) {
    const short = slots.filter((s) => {
      const got = matched.get(s);
      return got !== undefined && total(got) < deliveryQuantity(s.d) && matchable(s, r);
    });
    if (short.length === 0) continue;
    // `slots` is date-ordered, so a tie on distance goes to the earlier delivery.
    const target = [...short].sort(
      (a, b) => Math.abs(daysBetween(a.d.date, r.date)) - Math.abs(daysBetween(b.d.date, r.date))
    )[0];
    used.add(r);
    /** @type {NonNullable<ReturnType<typeof matched.get>>} */ (matched.get(target)).push(r);
  }

  const headsUpCache = /** @type {Map<string, { list: HeadsUp[]; used: Set<number> }>} */ (
    new Map()
  );
  const nowDay = nowIso.slice(0, 10);
  /** @type {DeliveryResult[]} */
  const out = [];
  for (const s of slots) {
    const { c, d, seq } = s;
    // What both sides agreed, with the part the planner closed: a delivery
    // shipped short stays short after "Close the rest" (BR-06).
    const approvedQty = agreedDeliveryQuantity(d);
    const deliveryId = deliveryIdAt(seq);
    const base = { callOffId: c.id, seq, approvedDate: d.date, approvedQty };
    const got = matched.get(s);
    if (got) {
      const quantity = total(got);
      out.push({
        ...base,
        timing: got.every((r) => r.date <= d.date) ? 'onTime' : 'late',
        inFull: quantity >= approvedQty,
        basis: 'receipt',
        ref: got[0].ref,
        refs: got.map((r) => r.ref),
        quantity
      });
      continue;
    }
    if (!headsUpCache.has(c.id))
      headsUpCache.set(c.id, { list: [...headsUpsFor(c, asns)], used: new Set() });
    const cache = /** @type {NonNullable<ReturnType<typeof headsUpCache.get>>} */ (
      headsUpCache.get(c.id)
    );
    // BL-462a — a heads-up that names a delivery fills THAT delivery; one that
    // names none fills the next open one (an older record).
    const idx = cache.list.findIndex(
      (h, i) => !cache.used.has(i) && (h.deliveryId === undefined || h.deliveryId === deliveryId)
    );
    const h = idx >= 0 ? cache.list[idx] : undefined;
    if (idx >= 0) cache.used.add(idx);
    const missed = daysBetween(d.date, nowDay) > DELIVERY_GRACE_DAYS;
    if (h) {
      out.push({
        ...base,
        // Nothing received DELIVERY_GRACE_DAYS after the date: missed, even
        // though it was dispatched (BL-66 (5)). Before then, the heads-up.
        timing: missed ? 'missed' : h.expectedArrival <= d.date ? 'onTime' : 'late',
        inFull: missed ? null : h.quantity >= approvedQty,
        basis: 'dispatch',
        ref: h.ref,
        quantity: h.quantity
      });
      continue;
    }
    out.push({ ...base, timing: missed ? 'missed' : 'pending', inFull: null, basis: 'none' });
  }
  return out;
}

/**
 * BL-481b (CLO-7) — receipt statuses whose goods still wait for quality control.
 * They count as "on their way" (waiting for QC) until QC approves or rejects
 * them; approved goods are in PTI's stock (`POSTED_RECEIPT_STATUSES`) and
 * rejected goods count nowhere.
 * @type {readonly import('@data/mockGoodsReceipts').GRStatus[]}
 */
export const QC_WAITING_STATUSES = ['Pending Inspection', 'Under Inspection', 'Quality Hold'];

/**
 * One call-off (or one-delivery PO receipt) in a stage of "call-offs on their
 * way". `overdue`: its delivery date is before today.
 * @typedef {{
 *   readonly callOffId: string | null;
 *   readonly callOffNumber: string | null;
 *   readonly poNumber: string;
 *   readonly quantity: number;
 *   readonly date: string;
 *   readonly overdue: boolean;
 *   readonly asnNumber?: string;
 *   readonly receiptNumber?: string;
 *   readonly onQualityHold?: boolean;
 * }} IncomingItem
 */

/**
 * One stage of "call-offs on their way": its quantity, the part overdue, and
 * the call-offs/po receipts in it.
 * @typedef {{
 *   readonly qty: number;
 *   readonly overdue: number;
 *   readonly items: readonly IncomingItem[];
 * }} IncomingStage
 */

/**
 * The stages of a call-off's quantity on its way:
 *   · `notConfirmed`     — released, not sent: the supplier has not answered, or PTI has not accepted the answer;
 *   · `confirmedNotSent` — the supplier's answer is accepted, nothing is sent;
 *   · `sent`             — a submitted ASN or a shipped notice, not received;
 *   · `waitingQc`        — received, waiting for quality control; the part on
 *                          Quality Hold is `qualityHold` inside it.
 * @typedef {{
 *   readonly total: number;
 *   readonly stages: {
 *     readonly notConfirmed: IncomingStage;
 *     readonly confirmedNotSent: IncomingStage;
 *     readonly sent: IncomingStage;
 *     readonly waitingQc: IncomingStage & { readonly qualityHold: { readonly qty: number; readonly items: readonly IncomingItem[] } };
 *   };
 * }} IncomingParts
 */

/**
 * BL-481b (CLO-7 BR-03) — call-offs on their way for one supplier × material,
 * and their 4 stages. A released call-off not received yet counts as incoming
 * supply until its goods arrive:
 *   · released call-offs only (`isReleased`); drafts, dismissed and rejected do
 *     not count;
 *   · after an accepted answer the confirmed quantity counts (`approvedDeliveries`),
 *     before that the quantity that stood;
 *   · per delivery, its quantity less what was received (a result with
 *     `basis: 'receipt'`, never a dispatch), never below 0, plus the received
 *     quantity still waiting for quality control (`QC_WAITING_STATUSES`);
 *   · a one-delivery PO has no call-off: its receipt counts in Waiting for QC
 *     until QC approves or rejects it (its open quantity is 0 after receipt —
 *     BL-475);
 *   · a sent quantity (ASN or dispatch notice, `headsUpsFor`) is in Sent up to
 *     the open quantity; a cancelled ASN is not shipped and moves back;
 *   · a delivery past its date still counts, and its overdue part is summed per
 *     stage before Waiting for QC.
 * @param {{
 *   readonly callOffs: readonly CallOff[];
 *   readonly receipts: readonly GoodsReceipt[];
 *   readonly asns: readonly ASN[];
 *   readonly pos?: readonly Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute'>[];
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly nowIso: string;
 * }} input
 * @returns {IncomingParts}
 */
export function incomingFor({
  callOffs,
  receipts,
  asns,
  pos = [],
  supplierId,
  materialCode,
  nowIso
}) {
  const today = nowIso.slice(0, 10);
  const results = deliveryResults(callOffs, receiptEvents(receipts), asns, nowIso);
  /** @type {Map<string, GoodsReceipt>} */
  const grByNumber = new Map(receipts.map((gr) => [gr.grNumber, gr]));
  /** @param {GoodsReceipt} gr */
  const materialQtyOf = (gr) =>
    (gr.inspectionResults ?? [])
      .filter((r) => r.materialCode === materialCode)
      .reduce((s, r) => s + (Number.isFinite(r.qtyReceived) ? r.qtyReceived : 0), 0);

  /** @type {IncomingItem[]} */
  const notConfirmed = [];
  /** @type {IncomingItem[]} */
  const confirmedNotSent = [];
  /** @type {IncomingItem[]} */
  const sent = [];
  /** @type {IncomingItem[]} */
  const waitingQc = [];
  /** @type {IncomingItem[]} */
  const qualityHold = [];

  for (const c of callOffs) {
    if (!isReleased(c) || c.supplierId !== supplierId) continue;
    const lines = callOffLines(c).filter((l) => l.materialCode === materialCode);
    const lineQty = lines.reduce((s, l) => s + l.quantity, 0);
    if (lineQty <= 0) continue;
    // BL-461b — the item names every PO its lines cover, not only the first.
    const poNumbers = [...new Set(lines.map((l) => l.poNumber).filter(Boolean))];
    const poNumber = poNumbers.length > 0 ? poNumbers.join(', ') : c.poNumber;
    const mine = results.filter((r) => r.callOffId === c.id);

    // Deliveries in date order; `seq` stays the index in `approvedDeliveries`
    // that `deliveryResults` used.
    const deliveries = approvedDeliveries(c)
      .map((d, seq) => ({ ...d, seq }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq);

    // Heads-ups (dispatch notices + shipped ASNs) in expected-arrival order.
    const headsUps = headsUpsFor(c, asns).map((h) => ({ ...h, left: h.quantity }));

    let leftQty = lineQty;
    for (const d of deliveries) {
      // BL-462a — a delivery that carries its lines counts its own quantity for
      // this material; an older delivery counts its total (capped by the line).
      const due = Math.min(
        d.lines && d.lines.length > 0 ? deliveryMaterialQty(c, d, materialCode) : d.quantity,
        leftQty
      );
      if (due <= 0) continue;
      leftQty -= due;
      const deliveryId = deliveryIdAt(d.seq);
      const res = mine.find((r) => r.seq === d.seq && r.basis === 'receipt');
      const received = res?.quantity ?? 0;
      const refs = [...new Set(res?.refs ?? [])];
      let qcQty = 0;
      let holdQty = 0;
      for (const ref of refs) {
        const gr = grByNumber.get(ref);
        if (!gr || !QC_WAITING_STATUSES.includes(gr.status)) continue;
        const q = materialQtyOf(gr);
        qcQty += q;
        if (gr.status === 'Quality Hold') holdQty += q;
      }
      const remaining = Math.max(0, due - received);
      // Received goods use up their heads-up first: a delivered ASN never counts
      // as sent for the next delivery.
      let arrived = received;
      for (const h of headsUps) {
        if (arrived <= 0) break;
        if (h.deliveryId !== undefined && h.deliveryId !== deliveryId) continue;
        const take = Math.min(h.left, arrived);
        h.left -= take;
        arrived -= take;
      }
      if (qcQty > 0) {
        const item = {
          callOffId: c.id,
          callOffNumber: c.callOffNumber,
          poNumber,
          quantity: qcQty,
          date: d.date,
          overdue: false,
          ...(refs[0] ? { receiptNumber: refs[0] } : {})
        };
        waitingQc.push(item);
        if (holdQty > 0) {
          qualityHold.push({
            ...item,
            quantity: holdQty,
            ...(holdQty > 0 ? { onQualityHold: true } : {})
          });
        }
      }
      // Sent: heads-ups fill this delivery up to the remaining open quantity.
      let sentHere = 0;
      let asnNumber;
      let headsUpLeft = remaining;
      for (const h of headsUps) {
        if (headsUpLeft <= 0) break;
        if (h.left <= 0) continue;
        if (h.deliveryId !== undefined && h.deliveryId !== deliveryId) continue;
        const take = Math.min(h.left, headsUpLeft);
        h.left -= take;
        headsUpLeft -= take;
        sentHere += take;
        // A dispatch notice is not an ASN: show only the ASN it names, if any.
        asnNumber ??=
          h.source === 'asn' ? h.ref : c.dispatches.find((n) => n.id === h.ref)?.asnNumber;
      }
      if (sentHere > 0) {
        sent.push({
          callOffId: c.id,
          callOffNumber: c.callOffNumber,
          poNumber,
          quantity: sentHere,
          date: d.date,
          overdue: d.date < today,
          ...(asnNumber !== undefined ? { asnNumber } : {})
        });
      }
      const rest = remaining - sentHere;
      if (rest > 0) {
        const item = {
          callOffId: c.id,
          callOffNumber: c.callOffNumber,
          poNumber,
          quantity: rest,
          date: d.date,
          overdue: d.date < today
        };
        if (isConfirmedAndAccepted(c)) confirmedNotSent.push(item);
        else notConfirmed.push(item);
      }
    }
  }

  // One-delivery POs have no call-off: their goods received and waiting for QC
  // count in Waiting for QC until QC approves or rejects them.
  for (const gr of receipts) {
    if (gr.supplierId !== supplierId || !QC_WAITING_STATUSES.includes(gr.status)) continue;
    const qty = materialQtyOf(gr);
    if (qty <= 0) continue;
    const po = pos.find((p) => p.poNumber === gr.poNumber);
    if (!po || poRoute(po, callOffs) !== 'single') continue;
    const item = {
      callOffId: null,
      callOffNumber: null,
      poNumber: gr.poNumber,
      quantity: qty,
      date: gr.receivedDate.slice(0, 10),
      overdue: false,
      receiptNumber: gr.grNumber
    };
    waitingQc.push(item);
    if (gr.status === 'Quality Hold') qualityHold.push({ ...item, onQualityHold: true });
  }

  /** @param {readonly IncomingItem[]} items */
  const stageOf = (items) => {
    const qty = items.reduce((s, i) => s + i.quantity, 0);
    const overdue = items.filter((i) => i.overdue).reduce((s, i) => s + i.quantity, 0);
    return { qty, overdue, items };
  };
  const stages = {
    notConfirmed: stageOf(notConfirmed),
    confirmedNotSent: stageOf(confirmedNotSent),
    sent: stageOf(sent),
    waitingQc: {
      ...stageOf(waitingQc),
      qualityHold: {
        qty: qualityHold.reduce((s, i) => s + i.quantity, 0),
        items: qualityHold
      }
    }
  };
  const total =
    stages.notConfirmed.qty + stages.confirmedNotSent.qty + stages.sent.qty + stages.waitingQc.qty;
  return { total, stages };
}

/**
 * The empty `incomingParts` of a figure with no call-offs on their way.
 * @returns {IncomingParts}
 */
export function emptyIncomingParts() {
  return {
    total: 0,
    stages: {
      notConfirmed: { qty: 0, overdue: 0, items: [] },
      confirmedNotSent: { qty: 0, overdue: 0, items: [] },
      sent: { qty: 0, overdue: 0, items: [] },
      waitingQc: { qty: 0, overdue: 0, items: [], qualityHold: { qty: 0, items: [] } }
    }
  };
}

/**
 * OTIF for one call-off (REQ-E10-01, measured per call-off): 1 when every
 * approved delivery was received on time and in full, 0 when any was late,
 * short or missed, null while any is still pending or only dispatched. Phase 6
 * reads this for the performance dashboard.
 * @param {string} callOffId
 * @param {readonly DeliveryResult[]} results
 * @returns {1 | 0 | null}
 */
export function callOffOtif(callOffId, results) {
  const mine = results.filter((r) => r.callOffId === callOffId);
  if (mine.length === 0) return null;
  if (
    mine.some(
      (r) =>
        r.timing === 'missed' ||
        (r.basis === 'receipt' && (r.timing === 'late' || r.inFull === false))
    )
  ) {
    return 0;
  }
  if (mine.every((r) => r.basis === 'receipt' && r.timing === 'onTime' && r.inFull === true))
    return 1;
  return null;
}

// ── The status a call-off shows, and the reminders (CR-09) ──────────────────

/**
 * @typedef {| 'notDue'
 *   | 'dispatched'
 *   | 'atRisk'
 *   | 'deliveredOnTime'
 *   | 'late'
 *   | 'missed'} CallOffDeliveryStatus
 */

/**
 * BL-462a — the state of one delivery of a call-off. BL-463b splits the
 * pre-ASN step into the batch step; BL-492 lets the supplier ship the rest
 * after a short shipment without waiting for a decision of PTI:
 *   · `awaitingBatch` — accepted, no live ASN, no batch data: "Waiting for batch
 *                       data"; the supplier's next step is "Add batch data";
 *   · `readyToShip`   — batch data is saved for the open quantity (it may be a
 *                       lower quantity than the delivery): "Ready to ship";
 *   · `draft`         — a draft ASN is open for it;
 *   · `shipped`       — a shipped ASN covers the delivery;
 *   · `waitingRest`   — a shipped ASN left quantity open and the rest has no
 *                       batch data of its own yet, so the supplier's next step
 *                       is "Add batch data" (whether or not PTI chose "Wait for
 *                       the rest");
 *   · `closed`        — the planner chose "Close the rest";
 *   · `received`      — a goods receipt is matched to the delivery.
 * @typedef {| 'awaitingBatch'
 *   | 'readyToShip'
 *   | 'draft'
 *   | 'shipped'
 *   | 'waitingRest'
 *   | 'closed'
 *   | 'received'} CallOffDeliveryState
 */

/**
 * BL-462a — one delivery of a call-off as the screens show it.
 * `shippedQty`: the quantity its shipped ASNs carry.
 * `remainingQty`: the delivery quantity less what is shipped (never below 0).
 * `asns`: its live (non-cancelled) ASNs, newest first as the store lists them.
 * `batchQty`:  BL-463b — the quantity of its open (not yet shipped) batch data.
 * `batchMissing`:  BL-463b — the quantity still to ship not yet covered by open batch data.
 * `shortfallHeadsUp`:  BL-492 — whether this delivery needs PTI's attention for a
 *   short shipment (`shortfallHeadsUpFor`); every screen reads the heads-up here.
 * @typedef {{
 *   readonly id: string;
 *   readonly seq: number;
 *   readonly date: string;
 *   readonly quantity: number;
 *   readonly lines: readonly import('../data/types').CallOffDeliveryLine[];
 *   readonly state: CallOffDeliveryState;
 *   readonly asns: readonly ASN[];
 *   readonly shippedQty: number;
 *   readonly remainingQty: number;
 *   readonly batchQty: number;
 *   readonly batchMissing: number;
 *   readonly shortfallHeadsUp: boolean;
 * }} CallOffDeliveryView
 */

/**
 * `confirmation`:  Confirmation status: the stored state, Awaiting Approval, or Escalated.
 * `dueDate`:  The earliest approved date — "must come".
 * `tolerance`:  The tolerance rule applied to the supplier's confirmation, read now (CR-05); null before an answer.
 * `shortfall`:  The confirmed shortfall against the released quantity — the visible partial (CR-05).
 * `deliveries`:  BL-462a — each approved delivery with its state and its ASNs.
 *
 * @typedef {{
 *   readonly callOff: CallOff;
 *   readonly confirmation: CallOffStatus | 'Awaiting Approval' | 'Escalated';
 *   readonly delivery: CallOffDeliveryStatus | null;
 *   readonly deadline: Date | null;
 *   readonly headsUps: readonly HeadsUp[];
 *   readonly results: readonly DeliveryResult[];
 *   readonly otif: 1 | 0 | null;
 *   readonly dueDate: string;
 *   readonly tolerance: ToleranceCheck | null;
 *   readonly shortfall: number;
 *   readonly deliveries: readonly CallOffDeliveryView[];
 * }} CallOffView
 */

/**
 * @param {CallOff} c
 * @param {readonly DeliveryResult[]} mine
 * @param {readonly ASN[]} asns
 * @returns {readonly CallOffDeliveryView[]}
 */
export function deliveryViewsFor(c, mine, asns) {
  return approvedDeliveries(c).map((d, seq) => {
    const id = deliveryIdAt(seq);
    const quantity = deliveryQuantity(d);
    const live = deliveryAsns(c.id, id, asns);
    const shippedQty = deliveryShippedQty(c, id, asns);
    const remainingQty = Math.max(0, quantity - shippedQty);
    const result = mine.find((r) => r.seq === seq);
    const hasDraft = live.some((a) => a.status === 'Draft');
    const batchData = deliveryHasBatchData(c, d, id);
    const batchPositions = batchLinesOf(c, d, id);
    const batchQty = batchPositions.reduce((sum, p) => sum + p.batched, 0);
    const batchMissing = batchPositions.reduce((sum, p) => sum + p.missing, 0);
    /** @type {CallOffDeliveryState} */
    let state;
    // A receipt settles the delivery, unless its ASN went out short: then the
    // rest is still open.
    if (result?.basis === 'receipt' && (shippedQty === 0 || remainingQty <= 0)) state = 'received';
    else if (shippedQty > 0 && remainingQty <= 0)
      state = (d.closedQuantity ?? 0) > 0 ? 'closed' : 'shipped';
    // BL-492 — the rest after a short shipment is next "Add batch data", as
    // after "Wait for the rest": it stays waitingRest until that data is
    // saved, then it is ready to ship. The supplier does not wait for PTI.
    else if (shippedQty > 0) state = hasDraft ? 'draft' : batchData ? 'readyToShip' : 'waitingRest';
    else if (hasDraft) state = 'draft';
    else state = batchData ? 'readyToShip' : 'awaitingBatch';
    return {
      id,
      seq,
      date: d.date,
      quantity,
      lines: deliveryLinesOf(c, d),
      state,
      asns: live,
      shippedQty,
      remainingQty,
      batchQty,
      batchMissing,
      shortfallHeadsUp: shortfallHeadsUpFor(c, id, shippedQty, remainingQty)
    };
  });
}

/**
 * @param {readonly CallOff[]} callOffs
 * @param {readonly ASN[]} asns
 * @param {readonly GoodsReceipt[]} receipts
 * @param {string} nowIso
 * @returns {readonly CallOffView[]}
 */
export function callOffViews(callOffs, asns, receipts, nowIso) {
  const results = deliveryResults(callOffs, receiptEvents(receipts), asns, nowIso);
  return callOffs.map((c) => {
    const mine = results.filter((r) => r.callOffId === c.id);
    const headsUps = headsUpsFor(c, asns);
    /** @type {CallOffView['confirmation']} */
    const confirmation = isCallOffEscalated(c, nowIso)
      ? 'Escalated'
      : isAwaitingApproval(c)
        ? 'Awaiting Approval'
        : c.status;
    /** @type {CallOffDeliveryStatus | null} */
    let delivery = null;
    if (isConfirmedAndAccepted(c)) {
      const received = mine.filter((r) => r.basis === 'receipt');
      if (mine.some((r) => r.timing === 'missed')) delivery = 'missed';
      else if (received.some((r) => r.timing === 'late')) delivery = 'late';
      else if (received.length > 0 && received.length === mine.length) delivery = 'deliveredOnTime';
      else if (isAtRisk(c, headsUps)) delivery = 'atRisk';
      else if (headsUps.length > 0) delivery = 'dispatched';
      else delivery = 'notDue';
    }
    const dates = approvedDeliveries(c)
      .map((d) => d.date)
      .sort();
    return {
      callOff: c,
      confirmation,
      delivery,
      deadline: confirmationDeadline(c),
      headsUps,
      results: mine,
      otif: callOffOtif(c.id, mine),
      dueDate: dates[0],
      tolerance: c.confirmation ? checkTolerance(c, c.confirmation.deliveries) : null,
      shortfall: confirmedShortfall(c),
      deliveries: deliveryViewsFor(c, mine, asns)
    };
  });
}

/**
 * CR-09 supplier reminder: confirmed, due within 7 days, no ASN or heads-up.
 * @param {CallOffView} v
 * @param {string} nowIso
 * @returns {boolean}
 */
export function isDueWithoutHeadsUp(v, nowIso) {
  if (!isConfirmedAndAccepted(v.callOff) || v.headsUps.length > 0) return false;
  if (v.delivery !== 'notDue') return false;
  const days = daysBetween(nowIso.slice(0, 10), v.dueDate);
  return days >= 0 && days <= ANTICIPATION_DAYS;
}

/** CR-09 drift: 2 or more late or missed deliveries for one supplier and material. */
/**
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly count: number;
 * }} DeliveryDrift
 */

/**
 * A delivery that counts toward drift: missed, or received late.
 * @param {DeliveryResult} r
 * @returns {boolean}
 */
export const isDriftResult = (r) =>
  r.timing === 'missed' || (r.basis === 'receipt' && r.timing === 'late');

/**
 * @param {readonly CallOffView[]} views
 * @returns {readonly DeliveryDrift[]}
 */
export function deliveryDrift(views) {
  const groups = /** @type {Map<string, DeliveryDrift>} */ (new Map());
  for (const v of views) {
    const bad = v.results.filter(isDriftResult).length;
    if (bad === 0) continue;
    const key = `${v.callOff.supplierId}|${v.callOff.materialCode}`;
    const prev = groups.get(key);
    groups.set(key, {
      supplierId: v.callOff.supplierId,
      supplierName: v.callOff.supplierName,
      materialCode: v.callOff.materialCode,
      count: (prev?.count ?? 0) + bad
    });
  }
  return [...groups.values()].filter((g) => g.count >= DRIFT_COUNT);
}
