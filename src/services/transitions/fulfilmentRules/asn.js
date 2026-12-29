// ────────────────────────────────────────────────────────────────────────────
// Fulfilment rules · ASN (REQ-E07-04) — which POs an ASN may be raised on, open
// quantity per PO line, and why one ASN line is refused. Separate from the
// shelf-life, batch, receipt and invoice rules so each concern reads alone;
// re-exported unchanged by `index.js`.
// BL-140 adds the value-limit line (BL-49): it has no quantity to bound, so an
// ASN on it is raised against the released call-off and a standalone one is
// refused (owner ruling 2026-11-20, CR-04).
// ────────────────────────────────────────────────────────────────────────────

import { POStatus } from '../../data/types';
/** @import { ASN, AsnLineItem, AsnStatus, CallOff, PurchaseOrder, POLineItem } from '../../data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { shelfLifeRuleFor } from '../fulfilmentConfig';
import { compareReceipt } from './goodsReceipt';
import { asnCoversPo, asnLinesForPo } from './asnPo';
import { isCalendarDate, isNonBlank } from './shared';
import { shelfLifeMet } from './shelfLife';
import { SHIPPED_ASN_STATES, isLineClosed, isLineOpen } from '../callOffRules';
import { isActiveReasonCode, NOTE_REQUIRED_CODE } from '../reasonCodes';

// ── ASN (REQ-E07-04) ────────────────────────────────────────────────────────

/**
 * A PO an ASN may be created against: approved, and not yet fully received.
 * @type {readonly POStatus[]}
 */
export const ASN_PO_STATES = [POStatus.CONFIRMED, POStatus.PARTIALLY_DELIVERED];

/**
 * ASN states that no longer carry goods toward PTI.
 * @type {readonly AsnStatus[]}
 */
export const ASN_INACTIVE_STATES = ['Cancelled'];

/**
 * ASN states the supplier may still cancel — before anything was received.
 * MR-6 BR-08 — an ASN awaiting a shelf-life exception has not shipped, so the
 * supplier may withdraw it instead of waiting for Quality.
 * @type {readonly AsnStatus[]}
 */
export const ASN_CANCELLABLE_STATES = ['Draft', 'Submitted', 'Awaiting exception'];

/**
 * BL-476 — why a cancel reason is refused, or null. The ONE predicate the
 * policy hook and the cancel form call, so a disabled button and a refused verb
 * cannot disagree (AR-11).
 *   · REASON_UNKNOWN — no reason, or a code not active on the `asnCancel` list.
 *   · NOTE_REQUIRED  — `other` with no note.
 * @param {unknown} cancelReason
 * @param {unknown} cancelNote
 * @returns {'REASON_UNKNOWN' | 'NOTE_REQUIRED' | null}
 */
export function asnCancelRefusal(cancelReason, cancelNote) {
  if (!isActiveReasonCode('asnCancel', cancelReason)) return 'REASON_UNKNOWN';
  if (
    cancelReason === NOTE_REQUIRED_CODE &&
    (typeof cancelNote !== 'string' || cancelNote.trim() === '')
  ) {
    return 'NOTE_REQUIRED';
  }
  return null;
}

/**
 * BL-476 — the cancelled ASNs still waiting for a new ASN: a cancelled ASN of a
 * call-off (or, when it names no call-off, of a PO) whose call-off or PO has no
 * LATER submitted ASN. The ASN store lists a newly created row first, so a row
 * before the cancelled one in `asns` is newer; rows after it predate it. A new
 * ASN in any shipped state (`SHIPPED_ASN_STATES`) clears the task.
 * @template {Pick<ASN, 'asnNumber' | 'status' | 'poReference'> & Partial<Pick<ASN, 'callOffId'>>} T
 * @param {readonly T[]} asns  Newest first, as the ASN store lists them.
 * @returns {T[]}
 */
export function cancelledAsnsAwaitingNew(asns) {
  return asns.filter((a, i) => {
    if (a.status !== 'Cancelled') return false;
    return !asns.some(
      (b, j) =>
        j < i &&
        b.asnNumber !== a.asnNumber &&
        SHIPPED_ASN_STATES.includes(b.status) &&
        (a.callOffId ? b.callOffId === a.callOffId : b.poReference === a.poReference)
    );
  });
}

/**
 * @param {Pick<ASN, 'status'>} a
 * @returns {boolean}
 */
export const isActiveAsn = (a) => !ASN_INACTIVE_STATES.includes(a.status);

/**
 * The quantity the supplier committed on a PO line: confirmed, else ordered.
 * @param {Pick<POLineItem, 'quantity' | 'confirmedQty'>} li
 * @returns {number}
 */
export const committedQty = (li) => (li.confirmedQty > 0 ? li.confirmedQty : li.quantity);

/**
 * BR-02 — open quantity on a PO line = committed quantity minus the quantity on
 * the PO's non-cancelled ASNs for that material, PLUS the missing quantity of
 * any KEPT-OPEN goods receipt on that PO line (GR-1 / BL-71 / BL-81: a receipt
 * kept open reopens the missing quantity for another shipment). `excludeAsn`
 * leaves one ASN out (the one being edited). Never below zero.
 *
 * `receipts` is optional so a caller with no receipt read keeps BR-02's plain
 * answer; every ASN-lane caller (the policy hooks and the wizard) passes the
 * store's rows, so the form and the verb stay one rule (AR-11).
 *
 * ⚠️ BL-325 — the reopened amount is computed ONCE PER ASN, not summed per
 * receipt. Only an ASN this read counts in `shipped` (same PO, active, not
 * `excludeAsn`) may reopen, only when it has a kept-open receipt line for the
 * material (no receipt → nothing was received → nothing to put back), and it
 * reopens
 *   max(0, its shipped quantity for the material − Σ received on the kept-open
 *          lines of its receipts for the material).
 * A receipt against a CANCELLED ASN, an ASN of another PO, the excluded ASN, or
 * an ASN not on record reopens nothing: that shipment's quantity was never
 * subtracted from `shipped`, so there is nothing to put back without
 * double-counting. (Before this fix two receipts against one ASN reopened the
 * same debt twice, and an ASN-less receipt reopened `qtyExpected − received`
 * on top of a quantity that was never consumed.)
 *
 * ⚠️ BL-139 (owner ruling, 2026-11-19) — THE RECEIPT IS THE AUTHORITY, AND THE
 * GOODS ARE SUBTRACTED ONCE. A `Delivered` ASN that a receipt of this PO covers
 * is accounted by what the receipts say ARRIVED (Σ `received` for the
 * material), never by its shipped quantity AND the receipt both: the shipped
 * figure is not subtracted a second time. A `Delivered` ASN with no covering
 * receipt for the material keeps its shipped quantity (nothing arrived to
 * measure), and every other state is unchanged. Because the receipt's figure is
 * already the net of the shortfall, such an ASN does not also REOPEN its
 * missing quantity — that would hand the same shortfall out twice. The ruling
 * is pinned in `receiptAuthorityOpenQty.test.js`.
 * @param {Pick<PurchaseOrder, 'poNumber'>} po
 * @param {Pick<POLineItem, 'materialCode' | 'quantity' | 'confirmedQty' | 'rejection'>} line
 * @param {readonly ASN[]} asns
 * @param {string} [excludeAsn]
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [receipts]
 * @returns {number}
 */
export function openQtyForLine(po, line, asns, excludeAsn, receipts = []) {
  // BL-478 — a line the supplier rejected is not open for shipment while it
  // waits for Procurement.
  if (!isLineOpen(line)) return 0;
  // BL-462c — an ASN may cover several POs; each PO counts only its own lines
  // (sum by PO AND material, never by material alone).
  const counted = asns.filter(
    (a) => asnCoversPo(a, po.poNumber) && isActiveAsn(a) && a.asnNumber !== excludeAsn
  );
  /**
   * One ASN's shipped quantity for this material on THIS PO.
   * @param {Pick<ASN, 'poReference' | 'lineItems'>} asn
   * @returns {number}
   */
  const shippedOf = (asn) =>
    asnLinesForPo(asn, po.poNumber)
      .filter((l) => l.materialCode === line.materialCode)
      .reduce((sum, l) => sum + (Number.isFinite(l.shippedQty) ? l.shippedQty : 0), 0);
  /**
   * The receipts of this PO that name this ASN.
   * @param {Pick<ASN, 'asnNumber'>} asn
   */
  const coveringOf = (asn) =>
    receipts.filter((gr) => gr.poNumber === po.poNumber && gr.asnNumber === asn.asnNumber);
  /**
   * This ASN's comparison lines for this material, over every covering receipt.
   * @param {Pick<ASN, 'asnNumber' | 'lineItems'>} asn
   */
  const coveringLinesOf = (asn) =>
    coveringOf(asn)
      .flatMap((gr) => compareReceipt(gr, asn))
      .filter((l) => l.materialCode === line.materialCode);
  /**
   * BL-139 — how much THIS ASN has accounted for against the committed line.
   * A `Delivered` ASN a receipt covers is accounted by what the receipt says
   * arrived; every other case is the ASN's shipped quantity. The two are never
   * added together — that is the double count the ruling forbids.
   * @param {ASN} asn
   * @returns {number}
   */
  const accountedOf = (asn) => {
    if (asn.status !== 'Delivered') return shippedOf(asn);
    const covering = coveringLinesOf(asn);
    if (covering.length === 0) return shippedOf(asn);
    return covering.reduce((sum, l) => sum + l.received, 0);
  };
  const accounted = counted.reduce((sum, asn) => sum + accountedOf(asn), 0);
  // BL-325 — per ASN, once: see the arithmetic in this function's doc. The
  // existence check is what keeps this from reopening every shipment that has
  // no receipt at all — with none, `Σ received` is 0 and there is nothing to
  // reopen; only an ASN with a KEPT-OPEN line for this material puts quantity
  // back. BL-139 — a `Delivered` ASN is accounted by its covering receipt
  // already, so its missing quantity is open through that figure; reopening it
  // as well would count the shortfall twice.
  const reopened = counted.reduce((sum, asn) => {
    const keptOpenLines = coveringLinesOf(asn).filter((l) => l.qtyOutcome === 'shortOver');
    if (keptOpenLines.length === 0) return sum;
    if (asn.status === 'Delivered') return sum;
    const receivedOnKeptOpenLines = keptOpenLines.reduce((received, l) => received + l.received, 0);
    return sum + Math.max(0, shippedOf(asn) - receivedOnKeptOpenLines);
  }, 0);
  const open = committedQty(line) - accounted + reopened;
  // BL-325 — never hand a NaN downstream: `q > NaN` is false, which silently
  // disabled the over-ship refusal instead of refusing the line.
  return Number.isFinite(open) ? Math.max(0, open) : 0;
}

/**
 * MR-6 BR-04 — how a line's batch was entered: picked from the supplier's
 * declared stock, or typed (shown to PTI as "not in declared stock").
 */
/** @typedef {NonNullable<AsnLineItem['batchSource']>} AsnBatchSource */

/** One ASN line as the supplier enters it (the command payload). */
/**
 * @typedef {object} AsnLineInput
 * @property {string} materialCode
 * @property {string} [poReference] -  BL-462c — the PO of this line on a several-PO ASN; absent on a one-PO ASN.
 * @property {number} shippedQty
 * @property {string} [batchNumber]
 * @property {string} [expiryDate]
 * @property {string} [manufacturingDate] -  BL-462b — the batch's manufacturing date, filled from the call-off's batch data.
 * @property {string} [batchChangeReason] -  BL-462b — why the supplier changed the batch from the call-off's batch data.
 * @property {AsnBatchSource} [batchSource] -  MR-6 BR-04 — picked from declared stock, or typed.
 */

/**
 * AR-11 — one ASN line as the rule reads it: the line with its batch and
 * expiry, and the ASN's expected arrival. The form and both ASN policy hooks
 * build this same shape, so a rule that needs the batch, the expiry or the ETA
 * sees them on every path.
 */
/**
 * @typedef {object} AsnLineCheck
 * @property {string} materialCode
 * @property {number} shippedQty
 * @property {string} [lotNumber]
 * @property {string} [expiryDate]
 * @property {string} [manufacturingDate]
 * @property {string} [poReference] -  BL-462c — the PO this line belongs to on a several-PO ASN.
 * @property {string} [eta]
 */

/**
 * Why a line is refused. MR-6 BR-05 to BR-07 add two, both read at submission
 * only (`requireBatch`), for a material with `shelfLifeRelevant`:
 *   expiryRequired — the line carries no expiry
 *   shelfLife      — expiry is before ETA + the material's minimum remaining
 *                    shelf life. Checked LAST, so a line that returns it has
 *                    nothing else wrong — which is what lets the supplier ask
 *                    for an exception instead (BR-08).
 *
 * BL-140 (owner ruling 2026-11-20) adds these, all on a value-limit line
 * (BL-49 — the line commits a value and carries no quantity, CR-04):
 *   valueLimitNoCallOff — no released call-off covers the line: a standalone
 *                         ASN on it is refused
 *   overCallOff         — the quantity is above what that call-off released
 *   overValueLimit      — the shipped value is above what the line has left
 */
/**
 * @typedef {| 'unknownMaterial'
 *   | 'quantity'
 *   | 'overOpen'
 *   | 'batch'
 *   | 'expiry'
 *   | 'expiryRequired'
 *   | 'shelfLife'
 *   | 'valueLimitNoCallOff'
 *   | 'overCallOff'
 *   | 'overValueLimit'
 *   | 'lineRejected'
 *   | 'lineClosed'} AsnLineRefusal
 */

// ── BL-140 · the value-limit line (BL-49, CR-04) ────────────────────────────

/**
 * BL-140 — a VALUE-LIMIT PO line (BL-49): it commits a value (`valueLimit`),
 * carries no quantity (`quantity` is 0 meaning "no quantity"), and its open
 * quantity therefore reads 0. The value is what bounds it.
 * @param {Pick<POLineItem, 'valueLimit'>} line
 * @returns {boolean}
 */
export const isValueLimitLine = (line) => line.valueLimit !== undefined;

/**
 * BL-140 — whether a value-limit line may not be carried standalone. The ASN
 * is raised against the released call-off that covers the line, so a line is
 * locked until a call-off of the same material is named; a line that carries a
 * quantity is never locked. The form and `asnLineRefusal` read this one
 * predicate, so a disabled field and a refused verb cannot disagree (AR-11).
 * `callOffMaterial` is the named call-off's material, or undefined when the
 * ASN names none.
 * @param {Pick<POLineItem, 'materialCode' | 'valueLimit'>} line
 * @param {string | undefined} callOffMaterial
 * @returns {boolean}
 */
export const valueLimitLocked = (line, callOffMaterial) =>
  isValueLimitLine(line) && callOffMaterial !== line.materialCode;

/**
 * BL-140 — the value still open on a value-limit PO line (CR-04): the line's
 * `valueLimit` less the value the PO's other non-cancelled ASNs already carry
 * for the material, priced at the line's unit price. The value-axis mirror of
 * BR-02's `openQtyForLine`, which cannot bound a line that has no quantity.
 * `excludeAsn` leaves one ASN out (the one being edited). Never below zero.
 * @param {Pick<PurchaseOrder, 'poNumber'>} po
 * @param {Pick<POLineItem, 'materialCode' | 'unitPrice' | 'valueLimit'>} line
 * @param {readonly ASN[]} asns
 * @param {string} [excludeAsn]
 * @returns {number}
 */
export function openValueForLine(po, line, asns, excludeAsn) {
  const shipped = asns
    .filter((a) => asnCoversPo(a, po.poNumber) && isActiveAsn(a) && a.asnNumber !== excludeAsn)
    .reduce(
      (sum, a) =>
        sum +
        asnLinesForPo(a, po.poNumber)
          .filter((l) => l.materialCode === line.materialCode)
          .reduce((s, l) => s + (Number.isFinite(l.shippedQty) ? l.shippedQty : 0), 0),
      0
    );
  const left = (line.valueLimit ?? 0) - shipped * line.unitPrice;
  return Number.isFinite(left) ? Math.max(0, left) : 0;
}

/**
 * A stored ASN line as the rule reads it, carrying the ASN's ETA.
 * @param {Pick<AsnLineItem, 'materialCode' | 'shippedQty' | 'lotNumber' | 'expiryDate' | 'manufacturingDate' | 'poReference'>} line
 * @param {string | undefined} eta
 * @returns {AsnLineCheck}
 */
export const asnLineCheckOf = (line, eta) => ({
  materialCode: line.materialCode,
  shippedQty: line.shippedQty,
  lotNumber: line.lotNumber,
  ...(line.expiryDate !== undefined ? { expiryDate: line.expiryDate } : {}),
  ...(line.manufacturingDate !== undefined ? { manufacturingDate: line.manufacturingDate } : {}),
  ...(line.poReference !== undefined ? { poReference: line.poReference } : {}),
  ...(eta !== undefined ? { eta } : {})
});

/**
 * BL-462b — what one ASN ships of a material over all its lines (one per batch).
 * BL-462c — with `poReference`, only the lines of that PO are summed: a
 * several-PO ASN carries the same material on 2 POs, and each PO's open
 * quantity bounds its own share.
 * @param {readonly Pick<AsnLineCheck, 'materialCode' | 'shippedQty' | 'poReference'>[]} lines
 * @param {string} materialCode
 * @param {string} [poReference]
 * @returns {number}
 */
export const asnMaterialQty = (lines, materialCode, poReference) =>
  lines
    .filter(
      (l) =>
        l.materialCode === materialCode &&
        (poReference === undefined || (l.poReference ?? poReference) === poReference)
    )
    .reduce((sum, l) => sum + (Number.isFinite(l.shippedQty) ? l.shippedQty : 0), 0);

/**
 * Why one ASN line would be refused, or null. `requireBatch` is off at draft
 * time (a draft may be incomplete) and on at submission (BR-04). The ASN form
 * and both ASN policy hooks call this one function (AR-11).
 *
 * The line's own completeness (quantity, then batch) is read before the PO
 * checks, so a submission names a missing batch first, as it always has, and
 * the batch is required on every line the ASN carries.
 * `waiveShelfLife`:  MR-6 BR-08 — Quality approved an exception covering this line.
 * `receipts`:  GR-1 / BL-71 — the goods receipts read, so a kept-open receipt's
 *   missing quantity is open again for this line (never read by this module
 *   itself; the caller holds the store).
 * `callOff`:  BL-140 — the released call-off the ASN names, when it names one.
 *   A value-limit line is bounded by that call-off's released quantity and by
 *   the value the line has left; the open-quantity check is not asked of it,
 *   because its open quantity is 0 by definition.
 * `materialQty`:  BL-462b — what the ASN ships of this material over all its
 *   batches. The open quantity, the call-off and the value limit bound that
 *   total, so 2 batches that each fit cannot ship more together. It is not read
 *   for a material on 2 open PO lines, where one line's open quantity does not
 *   bound the total.
 * @param {Partial<AsnLineCheck> | null | undefined} line
 * @param {Pick<PurchaseOrder, 'poNumber' | 'lineItems'>} po
 * @param {readonly ASN[]} asns
 * @param {{ materialQty?: number; excludeAsn?: string; overShipReason?: unknown; requireBatch: boolean; waiveShelfLife?: boolean; receipts?: readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]; callOff?: Pick<CallOff, 'materialCode' | 'quantity'>; }} opts
 * @returns {AsnLineRefusal | null}
 */
export function asnLineRefusal(line, po, asns, opts) {
  if (!line) return 'unknownMaterial';
  const q = line.shippedQty;
  if (typeof q !== 'number' || !Number.isFinite(q) || q <= 0) return 'quantity';
  if (opts.requireBatch && !isNonBlank(line.lotNumber)) return 'batch';
  // MR-6 BR-07 — expiry is part of a complete line for a shelf-life material.
  const rule =
    opts.requireBatch && typeof line.materialCode === 'string'
      ? shelfLifeRuleFor(line.materialCode)
      : null;
  if (rule?.relevant && !isNonBlank(line.expiryDate)) return 'expiryRequired';
  const candidates = po.lineItems.filter((li) => li.materialCode === line.materialCode);
  // BL-479 — a PO with the same material on 2 lines takes the open line first.
  const item = candidates.find(isLineOpen) ?? candidates[0];
  if (!item) return 'unknownMaterial';
  // BL-478/479 — a rejected line cannot be shipped while it waits for
  // Procurement, nor when Procurement closed it; checked before the open bound
  // so an over-ship reason cannot waive it.
  if (isLineClosed(item)) return 'lineClosed';
  if (!isLineOpen(item)) return 'lineRejected';
  const total =
    opts.materialQty !== undefined && candidates.filter(isLineOpen).length === 1
      ? Math.max(q, opts.materialQty)
      : q;
  // BL-140 — a value-limit line carries no quantity, so the open-quantity check
  // would refuse every shipment (its open is 0) and would never bound one
  // either. It is raised against the released call-off instead: the quantity
  // against what that call-off released, the value against what the line has
  // left of its limit (CR-04). `overShipReason` waives neither — the ruling
  // makes the bound hard.
  if (item.valueLimit !== undefined) {
    if (valueLimitLocked(item, opts.callOff?.materialCode)) return 'valueLimitNoCallOff';
    const released = opts.callOff?.quantity;
    if (typeof released === 'number' && Number.isFinite(released) && total > released) {
      return 'overCallOff';
    }
    if (
      typeof item.unitPrice === 'number' &&
      Number.isFinite(item.unitPrice) &&
      item.unitPrice > 0 &&
      total * item.unitPrice > openValueForLine(po, item, asns, opts.excludeAsn)
    ) {
      return 'overValueLimit';
    }
  } else if (
    total > openQtyForLine(po, item, asns, opts.excludeAsn, opts.receipts) &&
    !isNonBlank(opts.overShipReason)
  ) {
    return 'overOpen';
  }
  if (line.expiryDate !== undefined && line.expiryDate !== '' && !isCalendarDate(line.expiryDate)) {
    return 'expiry';
  }
  // MR-6 BR-05 / BR-06 — last, so it is the only thing wrong when it fires.
  if (
    rule?.relevant &&
    !opts.waiveShelfLife &&
    isCalendarDate(line.expiryDate) &&
    isCalendarDate(line.eta) &&
    !shelfLifeMet(line.expiryDate, line.eta, rule.minMonths)
  ) {
    return 'shelfLife';
  }
  return null;
}
