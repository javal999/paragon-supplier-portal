// ─────────────────────────────────────────────────────────────────────────────
// SUPPLIER PERFORMANCE RULES — REQ-E10-01 (CFOT and OTIF), CR-06 to CR-08,
// CR-17, and REQ-E07-02 BR-07 (a rejection counts in the assessment).
//
// Pure functions. Nothing here reads a clock: every derivation takes the instant
// it reasons about, so a period, an "on time" and a grade are computed at read
// time and never stored (law 0.5).
//
// The delivery arithmetic is REUSED, not rewritten: OTIF per call-off is Phase
// 3's `callOffOtif` over Phase 3's `deliveryResults` (CR-06 matching, CR-07
// timing, CR-08 in-full). This module adds only what REQ-E10-01 asks for on top
// of it — the period window, the CFOT formula (BL-477: what the supplier
// confirmed for the requested date ÷ what PTI requested, over call-offs and
// PO lines), the rejection counts (BR-04) and the aggregation per supplier.
//
// ⚠️ "NO HISTORY" IS A REAL ANSWER AND IS NEVER 0%. A supplier with nothing
// measurable in the period has no percentage — printing 0 would make the
// supplier nobody has ordered from the worst performer in the room. Every
// aggregate here returns `null` for that case, which is the shape Phase 6a
// established for the supplier master's own OTIF.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, PurchaseOrder } from './types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { CallOffView } from '../transitions/callOffRules' */
import {
  agreedDeliveryQuantity,
  callOffViews,
  confirmationDeadline,
  lineRejectionState,
  pendingDelay,
  releasedDeliveries
} from '../transitions/callOffRules';
import { callOffLines } from '../transitions/callOffLines';
import { responseDeadline } from './poResponseProjection';
import { complianceScoreWeight } from '../transitions/inventoryConfig';
/** @import { UpdateCompliance } from '../transitions/updateCompliance' */

const DAY_MS = 86_400_000;

// ── The period (REQ-E10-01 BR-08) ───────────────────────────────────────────

/** The periods the performance surfaces offer. Trailing windows ending today. */
export const PERFORMANCE_PERIODS = /** @type {const} */ (['30d', '90d', 'ytd']);
/** @typedef {(typeof PERFORMANCE_PERIODS)[number]} PerformancePeriod */

/**
 * Trailing length in days. `ytd` is computed from the year, not from a length.
 * @type {Readonly<Record<Exclude<PerformancePeriod, 'ytd'>, number>>}
 */
const PERIOD_DAYS = {
  '30d': 30,
  '90d': 90
};

/**
 * The period's first day, `YYYY-MM-DD` inclusive. The last day is always the
 * day of `nowIso`, so nothing in a period is still in the future.
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {string}
 */
export function periodStart(period, nowIso) {
  const today = nowIso.slice(0, 10);
  if (period === 'ytd') return `${today.slice(0, 4)}-01-01`;
  const t = Date.parse(`${today}T00:00:00.000Z`);
  return new Date(t - PERIOD_DAYS[period] * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Is `date` (`YYYY-MM-DD`) inside the period that ends on the day of `nowIso`?
 * @param {string} date
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {boolean}
 */
export function inPeriod(date, period, nowIso) {
  if (!date) return false;
  const day = date.slice(0, 10);
  return day >= periodStart(period, nowIso) && day <= nowIso.slice(0, 10);
}

// ── CR-17 · no target yet ───────────────────────────────────────────────────
// BL-78 (BL-19: baseline first, no targets yet) — the CR-17 90% target and its
// status (`OTIF_TARGET_PCT`, `performanceStatus`) are retired; no page read
// them since BL-53. A target returns from the baseline, not from this file.

// ── The grade bands (derived from the score, never stored) ──────────────────

/** @typedef {'A' | 'B' | 'C' | 'D'} PerformanceGrade */

/**
 * THE BAND TABLE, stated once and shown on screen. A grade is a reading of the
 * calculated score, so a stored letter cannot disagree with the figures beside
 * it.
 * @type {readonly { readonly grade: PerformanceGrade; readonly min: number }[]}
 */
export const GRADE_BANDS = Object.freeze([
  { grade: 'A', min: 90 },
  { grade: 'B', min: 80 },
  { grade: 'C', min: 70 },
  { grade: 'D', min: 0 }
]);

/**
 * The letter for a score, or null when there is no score to read.
 * @param {number | null} score
 * @returns {PerformanceGrade | null}
 */
export function gradeFor(score) {
  if (score === null) return null;
  return GRADE_BANDS.find((b) => score >= b.min)?.grade ?? 'D';
}

/**
 * REQ-E07-02 BR-07 / REQ-E10-01 BR-04 — each rejection costs the assessment
 * this many points. One stated number rather than a hidden weighting.
 */
export const REJECTION_PENALTY_POINTS = 5;

// ── CR-06 to CR-08 · OTIF per call-off, aggregated (BR-02, BR-06) ───────────

/**
 * `pct`:  Share of measured call-offs that were on time AND in full, 0–100.
 * `measured`:  Call-offs due in the period whose result is decided (the denominator).
 * `met`:  Of those, the ones that met on time and in full.
 * `pending`:  Due in the period but still open (dispatched or not yet due) — not counted.
 *
 * @typedef {{
 *   readonly pct: number | null;
 *   readonly measured: number;
 *   readonly met: number;
 *   readonly pending: number;
 * }} OtifAggregate
 */

/** @type {OtifAggregate} */
const EMPTY_OTIF = Object.freeze({ pct: null, measured: 0, met: 0, pending: 0 });

/**
 * Aggregate OTIF over the call-off views that are DUE in the period (BR-06).
 *
 * A call-off whose result is still undecided (nothing received yet, or only a
 * dispatch heads-up) is counted as pending and left OUT of the denominator —
 * it has not failed, so counting it as a miss would be an invented result.
 * @param {readonly CallOffView[]} views
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {OtifAggregate}
 */
export function otifAggregate(views, period, nowIso) {
  const due = views.filter((v) => inPeriod(v.dueDate, period, nowIso));
  const decided = due.filter((v) => v.otif !== null);
  if (decided.length === 0) {
    return { ...EMPTY_OTIF, pending: due.length };
  }
  const met = decided.filter((v) => v.otif === 1).length;
  return {
    pct: Math.round((met / decided.length) * 100),
    measured: decided.length,
    met,
    pending: due.length - decided.length
  };
}

// ── REQ-E10-01 BR-05 · CFOT confirmed for the requested date (BL-477) ───────

/**
 * One confirmed delivery the formula may count: a quantity on a delivery date.
 * @typedef {{
 *   readonly quantity: number;
 *   readonly date: string;
 * }} ConfirmedDelivery
 */

/**
 * THE CFOT FORMULA, in one place: the quantity confirmed for the requested date
 * or earlier, never above what was requested, divided by the requested quantity.
 * A delivery dated after the requested date counts nothing. Works on a call-off's
 * confirmation deliveries and on a PO line's latest answer alike.
 * @param {number} requestedQty
 * @param {string} requestedDate
 * @param {readonly ConfirmedDelivery[]} confirmed
 * @returns {{ readonly confirmedQty: number; readonly pct: number } | null}
 */
export function cfotForRequest(requestedQty, requestedDate, confirmed) {
  if (!Number.isFinite(requestedQty) || requestedQty <= 0) return null;
  const day = requestedDate.slice(0, 10);
  const onOrBefore = confirmed.reduce((sum, d) => {
    if (!d.date || d.date.slice(0, 10) > day) return sum;
    const qty = Number.isFinite(d.quantity) ? d.quantity : 0;
    return sum + Math.max(0, qty);
  }, 0);
  const confirmedQty = Math.min(requestedQty, onOrBefore);
  return { confirmedQty, pct: Math.round((confirmedQty / requestedQty) * 100) };
}

/**
 * `kind`:  A call-off or one line of a PO without released call-offs.
 * `requestedDate`:  The need date PTI asked for (call-off) or the PO's requested delivery date.
 * `confirmedQty`:  Quantity confirmed for the requested date or earlier, capped at `requestedQty`.
 *
 * @typedef {{
 *   readonly kind: 'callOff' | 'poLine';
 *   readonly id: string;
 *   readonly ref: string;
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly uom: string;
 *   readonly requestedDate: string;
 *   readonly requestedQty: number;
 *   readonly confirmedQty: number;
 *   readonly pct: number;
 * }} CfotRow
 */

/**
 * `rows`:  One row per measured call-off or PO line.
 *
 * @typedef {{
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly supplierId: string;
 *   readonly requestedDate: string;
 *   readonly orderedQty: number;
 *   readonly confirmedQty: number;
 *   readonly pct: number;
 *   readonly rows: readonly CfotRow[];
 * }} PoCfot
 */

/**
 * A call-off counts toward CFOT unless it is a draft, a dismissed draft, or a
 * call-off the hub confirmed itself after a PO On Hold that PTI has not
 * changed. A PO On Hold call-off PTI changed later (a `change` note) counts
 * like any other call-off, except while BL-485's pending delay waits on it —
 * its earlier confirmation came from the hub, not the supplier.
 * @param {Pick<CallOff, 'status' | 'origin' | 'notes' | 'delays'>} c
 * @returns {boolean}
 */
const isCfotCallOff = (c) =>
  c.status !== 'Draft' &&
  c.status !== 'Dismissed' &&
  (c.origin !== 'poOnHold' ||
    ((c.notes ?? []).some((n) => n.action === 'change') && pendingDelay(c) === null));

/**
 * True while the PO carries a counter-offer PTI sent back and its new answer
 * deadline has not passed. At exactly the deadline the PO is still left out,
 * as for a call-off (BL-485).
 * @param {PurchaseOrder} po
 * @param {string} nowIso
 * @returns {boolean}
 */
function returnedCounterOfferOpen(po, nowIso) {
  const response = po.response;
  if (response?.option !== 'adjust' || response.review?.decision !== 'rejected') return false;
  return Date.parse(nowIso) <= responseDeadline(po).getTime();
}

/**
 * The supplier's confirmed deliveries for one PO line under its latest answer.
 * A PO with no stored answer is sample data: it uses `confirmedQty` and
 * `confirmedDeliveryDate`. A rejected PO, and a counter-offer PTI sent back,
 * confirm nothing. A line that carries a rejection (BL-478, Cannot supply)
 * confirms nothing, whatever the PO's answer. A counter-offer still waiting for
 * PTI counts; lines it did not name are accepted as ordered on the requested
 * date unless the line was rejected.
 * @param {PurchaseOrder} po
 * @param {PurchaseOrder['lineItems'][number]} line
 * @returns {readonly ConfirmedDelivery[]}
 */
function poLineConfirmed(po, line) {
  if (line.rejection) {
    // BL-491 — a new answer that waits for Procurement counts in CFOT, as today.
    if (lineRejectionState(line) === 'answerPending' && line.lineAnswer) {
      return [{ quantity: line.lineAnswer.quantity, date: line.lineAnswer.date }];
    }
    return [];
  }
  // BL-479 fix — the supplier's new answer to a line Procurement refused is
  // kept on the line and supersedes the PO-wide response for this line.
  if (line.lineAnswer) return [{ quantity: line.lineAnswer.quantity, date: line.lineAnswer.date }];
  const response = po.response;
  if (!response) {
    const date = (po.confirmedDeliveryDate ?? '').slice(0, 10);
    return date ? [{ quantity: line.confirmedQty ?? 0, date }] : [];
  }
  if (response.option === 'reject') return [];
  if (response.option === 'approve') {
    const date = (response.confirmedDeliveryDate ?? po.confirmedDeliveryDate ?? '').slice(0, 10);
    const qty = line.confirmedQty ?? line.quantity;
    return date ? [{ quantity: qty, date }] : [];
  }
  // adjust — the latest answer counts also while it waits for PTI; an answer
  // PTI sent back counts 0 once its new answer deadline has passed (BL-485).
  if (response.review?.decision === 'rejected') return [];
  const counter = response.lines?.find((l) => l.lineId === line.id);
  if (counter) return [{ quantity: counter.counterQty, date: counter.counterDate }];
  return [{ quantity: line.quantity, date: po.requestedDeliveryDate }];
}

/**
 * The CFOT rows of a PO without released call-offs: the same formula on each
 * line against the PO's requested delivery date. A PO whose counter-offer PTI
 * sent back is left out until its new answer deadline (BL-485); after it, each
 * line counts 0 until the supplier answers.
 * @param {PurchaseOrder} po
 * @param {string} nowIso
 * @returns {CfotRow[]}
 */
function poLineRows(po, nowIso) {
  if (returnedCounterOfferOpen(po, nowIso)) return [];
  const requestedDate = po.requestedDeliveryDate.slice(0, 10);
  /** @type {CfotRow[]} */
  const rows = [];
  for (const line of po.lineItems) {
    if (!(line.quantity > 0)) continue;
    const result = cfotForRequest(line.quantity, requestedDate, poLineConfirmed(po, line));
    if (!result) continue;
    rows.push({
      kind: 'poLine',
      id: `${po.id}:${line.id}`,
      ref: po.poNumber,
      poId: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      materialCode: line.materialCode,
      uom: line.uom,
      requestedDate,
      requestedQty: line.quantity,
      confirmedQty: result.confirmedQty,
      pct: result.pct
    });
  }
  return rows;
}

/**
 * The CFOT row of one call-off, or null when it is left out of the measure.
 * A rejected call-off counts 0; a call-off with no answer counts 0 once its
 * confirmation deadline has passed and is left out while still inside it. An
 * answer that arrives after the deadline counts from the moment it arrives.
 * While a delay for an LTP drop waits for the supplier's answer (BL-485), what
 * the supplier last agreed counts against the need date, which has not moved —
 * inside and after the answer deadline.
 * @param {CallOff} c
 * @param {string} nowIso
 * @returns {CfotRow | null}
 */
function callOffCfotRow(c, nowIso) {
  if (!isCfotCallOff(c)) return null;
  if (!(c.quantity > 0)) return null;
  const nowMs = Date.parse(nowIso);
  /** @type {readonly import('./types').CallOffDelivery[]} */
  let confirmed = [];
  if (c.status !== 'Rejected') {
    if (pendingDelay(c) !== null) {
      confirmed = c.agreedDeliveries ?? [];
    } else {
      const answer = c.confirmation;
      const answerMs = answer ? Date.parse(answer.confirmedAt) : NaN;
      const arrivesLater = Number.isFinite(answerMs) && answerMs > nowMs;
      if (answer && !arrivesLater) {
        confirmed = answer.deliveries;
      } else {
        const deadline = confirmationDeadline(c);
        if (deadline === null || nowMs <= deadline.getTime()) return null;
      }
    }
  }
  const requestedDate = c.needDate.slice(0, 10);
  // BL-462a (AC-8) — with several released deliveries each delivery is
  // measured against its OWN released date and quantity: the confirmed
  // delivery at the same place in date order counts only when it arrives on or
  // before that date, capped at the delivery's quantity. With 1 delivery the
  // formula is the one it always was.
  const released = releasedDeliveries(c);
  let result;
  let requestedQty = c.quantity;
  if (released.length > 1) {
    const wanted = released.reduce((sum, d) => sum + agreedDeliveryQuantity(d), 0);
    const rel = [...released].sort((a, b) => a.date.localeCompare(b.date));
    const conf = [...confirmed].sort((a, b) => a.date.localeCompare(b.date));
    let counted = 0;
    rel.forEach((d, i) => {
      const got = conf[i];
      if (got && got.date.slice(0, 10) <= d.date.slice(0, 10)) {
        counted += Math.min(agreedDeliveryQuantity(d), agreedDeliveryQuantity(got));
      }
    });
    result = { confirmedQty: counted, pct: Math.round((counted / wanted) * 100) };
    requestedQty = wanted;
  } else {
    // What "Close the rest" took off was requested and confirmed all the same.
    requestedQty += released[0].closedQuantity ?? 0;
    result = cfotForRequest(
      requestedQty,
      requestedDate,
      confirmed.map((d) => ({ ...d, quantity: agreedDeliveryQuantity(d) }))
    );
  }
  if (!result) return null;
  const lines = callOffLines(c);
  const line = lines[0];
  // BL-461b — every PO the call-off covers is named on its CFOT row.
  const poNumbers = [...new Set(lines.map((l) => l.poNumber).filter(Boolean))];
  return {
    kind: 'callOff',
    id: c.id,
    ref: c.callOffNumber,
    poId: line?.poId ?? '',
    poNumber: poNumbers.join(', '),
    supplierId: c.supplierId,
    materialCode: c.materialCode,
    uom: c.uom,
    requestedDate,
    requestedQty,
    confirmedQty: result.confirmedQty,
    pct: result.pct
  };
}

/**
 * `measured`:  Call-offs and PO lines requested in the period that CFOT was measured over.
 *
 * @typedef {{
 *   readonly pct: number | null;
 *   readonly measured: number;
 *   readonly rows: readonly CfotRow[];
 * }} CfotAggregate
 */

/**
 * Aggregate CFOT over the call-offs and PO lines whose requested date falls in
 * the period (BL-477). One unit: confirmed ÷ requested, weighted by quantity.
 * More than one unit (such as pieces and kg): the plain average of the
 * percentages per call-off or PO line — units are never added together.
 * @param {readonly CfotRow[]} rows
 * @returns {CfotAggregate}
 */
function aggregateCfotRows(rows) {
  if (rows.length === 0) return { pct: null, measured: 0, rows: [] };
  const units = new Set(rows.map((r) => r.uom));
  if (units.size > 1) {
    const pct = Math.round(rows.reduce((s, r) => s + r.pct, 0) / rows.length);
    return { pct, measured: rows.length, rows };
  }
  const requested = rows.reduce((s, r) => s + r.requestedQty, 0);
  const confirmed = rows.reduce((s, r) => s + r.confirmedQty, 0);
  return {
    pct: requested > 0 ? Math.round((confirmed / requested) * 100) : null,
    measured: rows.length,
    rows
  };
}

/**
 * BL-479 / OAG-6 BR-08 — a rejected or closed PO line stays in the CFOT
 * calculation: its ordered quantity is requested and 0 is confirmed. On a PO
 * with released call-offs it counts as one more entry beside them.
 * @param {PurchaseOrder} po
 * @returns {CfotRow[]}
 */
function rejectedLineRows(po) {
  const requestedDate = po.requestedDeliveryDate.slice(0, 10);
  /** @type {CfotRow[]} */
  const rows = [];
  for (const line of po.lineItems) {
    if (!line.rejection) continue;
    if (!(line.quantity > 0)) continue;
    rows.push({
      kind: 'poLine',
      id: `${po.id}:${line.id}`,
      ref: po.poNumber,
      poId: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      materialCode: line.materialCode,
      uom: line.uom,
      requestedDate,
      requestedQty: line.quantity,
      confirmedQty: 0,
      pct: 0
    });
  }
  return rows;
}

/**
 * CFOT for one purchase order without released call-offs: its lines, each
 * measured against the requested delivery date. Null when it has no measurable
 * line (no quantity). Receipts play no part in BL-477's CFOT. A returned
 * counter-offer is left out until its new answer deadline (BL-485), so `nowIso`
 * is passed in; the file reads no clock.
 * @param {PurchaseOrder} po
 * @param {string} nowIso
 * @returns {PoCfot | null}
 */
export function poCfot(po, nowIso) {
  const rows = poLineRows(po, nowIso);
  if (rows.length === 0) return null;
  const aggregated = aggregateCfotRows(rows);
  return {
    poId: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    requestedDate: po.requestedDeliveryDate.slice(0, 10),
    orderedQty: rows.reduce((s, r) => s + r.requestedQty, 0),
    confirmedQty: rows.reduce((s, r) => s + r.confirmedQty, 0),
    pct: /** @type {number} */ (aggregated.pct),
    rows
  };
}

/**
 * CFOT per supplier for the period (BL-477, BR-08): the call-offs and POs whose
 * requested date falls inside it. A PO with released call-offs is measured only
 * through them; drafts and dismissed drafts are left out, and so is a call-off
 * the hub confirmed itself after a PO On Hold until PTI changes it (and while a
 * delay waits on a changed one). `isCfotCallOff` is the one check for both, so
 * no quantity counts twice.
 * @param {readonly CallOff[]} callOffs
 * @param {readonly PurchaseOrder[]} pos
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {CfotAggregate}
 */
export function cfotAggregate(callOffs, pos, period, nowIso) {
  /** @type {CfotRow[]} */
  const rows = [];
  for (const c of callOffs) {
    if (!inPeriod(c.needDate, period, nowIso)) continue;
    const row = callOffCfotRow(c, nowIso);
    if (row) rows.push(row);
  }
  const releasedPoIds = new Set();
  const releasedPoNumbers = new Set();
  for (const c of callOffs) {
    if (!isCfotCallOff(c)) continue;
    for (const line of callOffLines(c)) {
      releasedPoIds.add(line.poId);
      releasedPoNumbers.add(line.poNumber);
    }
  }
  for (const po of pos) {
    if (!inPeriod(po.requestedDeliveryDate, period, nowIso)) continue;
    if (releasedPoIds.has(po.id) || releasedPoNumbers.has(po.poNumber)) {
      // BL-479 — the PO is measured through its call-offs; a rejected or closed
      // line counts as one more entry beside them (0 confirmed).
      rows.push(...rejectedLineRows(po));
      continue;
    }
    rows.push(...poLineRows(po, nowIso));
  }
  return aggregateCfotRows(rows);
}

// ── REQ-E10-01 BR-04 · rejections count in the assessment ───────────────────

/**
 * @typedef {{
 *   readonly purchaseOrders: number;
 *   readonly callOffs: number;
 *   readonly total: number;
 * }} RejectionCounts
 */

/**
 * Rejections the supplier made in the period — orders and call-offs alike.
 * @param {readonly PurchaseOrder[]} pos
 * @param {readonly CallOff[]} callOffs
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {RejectionCounts}
 */
export function rejectionCounts(pos, callOffs, period, nowIso) {
  const purchaseOrders = pos.filter(
    (po) =>
      po.response?.option === 'reject' &&
      inPeriod(po.response.respondedAt.slice(0, 10), period, nowIso)
  ).length;
  const cos = callOffs.filter(
    (c) =>
      c.status === 'Rejected' && inPeriod((c.releasedAt ?? c.needDate).slice(0, 10), period, nowIso)
  ).length;
  return { purchaseOrders, callOffs: cos, total: purchaseOrders + cos };
}

// ── The per-supplier measure the surfaces read ──────────────────────────────

/**
 * `score`: The assessment score: the mean of whatever was measured (OTIF, CFOT), less `REJECTION_PENALTY_POINTS` per rejection (BR-04), clamped to 0–100. Null when neither measure has any history in the period.
 * `noHistory`:  True when nothing in the period was measurable — the surfaces show "No history".
 * `updateCompliance`: Material B3 (MR-2) — the weekly update compliance blended into `score`, always over the rolling 13 update cycles whatever the period. Null when the input carries none (the portfolio, or a caller without the measure).
 *
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly period: PerformancePeriod;
 *   readonly otif: OtifAggregate;
 *   readonly cfot: CfotAggregate;
 *   readonly rejections: RejectionCounts;
 *   readonly score: number | null;
 *   readonly grade: PerformanceGrade | null;
 *   readonly noHistory: boolean;
 *   readonly updateCompliance: UpdateCompliance | null;
 * }} SupplierMeasure
 */

/**
 * The score, stated as one arithmetic rather than hidden in the aggregation.
 *
 * Material B3 (MR-2 BR-05, MAT-D9, AR-09) — the delivery score above, blended
 * with update compliance: (1 − w) × delivery score + w × compliance %, with
 * w = `compliance.scoreWeight` read at call time. With "No history" for
 * compliance (null) w is 0 and the score is the delivery score unchanged.
 * Compliance alone never makes a score: no delivery history is still null.
 * @param {number | null} otifPct
 * @param {number | null} cfotPct
 * @param {number} rejections
 * @param {number | null} [compliancePct]
 * @param {number} [weight]
 * @returns {number | null}
 */
export function assessmentScore(
  otifPct,
  cfotPct,
  rejections,
  compliancePct = null,
  weight = complianceScoreWeight()
) {
  const parts = [otifPct, cfotPct].filter(/** @returns {p is number} */ (p) => p !== null);
  if (parts.length === 0) return null;
  const mean = parts.reduce((s, p) => s + p, 0) / parts.length;
  const penalised = mean - rejections * REJECTION_PENALTY_POINTS;
  const delivery = Math.max(0, Math.min(100, Math.round(penalised)));
  if (compliancePct === null) return delivery;
  return Math.max(0, Math.min(100, Math.round((1 - weight) * delivery + weight * compliancePct)));
}

/**
 * `updateCompliance`: Material B3 (AR-09) — each supplier's update compliance, computed ONCE per supplier by the caller's source (the mock read model, or the page's `getUpdateCompliance` read) and blended in `supplierMeasure` only. Absent: no compliance, so the score is the delivery score.
 *
 * @typedef {{
 *   readonly callOffs: readonly CallOff[];
 *   readonly asns: readonly ASN[];
 *   readonly receipts: readonly GoodsReceipt[];
 *   readonly purchaseOrders: readonly PurchaseOrder[];
 *   readonly updateCompliance?: (supplierId: string) => UpdateCompliance | null;
 * }} PerformanceInput
 */

/**
 * One supplier's measures for a period.
 *
 * The call-off views are computed over EVERY call-off, not over the supplier's
 * own subset, because CR-06 consumes each receipt once across the whole set —
 * matching per supplier first would let the same receipt answer two call-offs.
 * @param {string} supplierId
 * @param {PerformanceInput} input
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {SupplierMeasure}
 */
export function supplierMeasure(supplierId, input, period, nowIso) {
  const views = callOffViews(input.callOffs, input.asns, input.receipts, nowIso).filter(
    (v) => v.callOff.supplierId === supplierId
  );
  const otif = otifAggregate(views, period, nowIso);
  const cfot = cfotAggregate(
    input.callOffs.filter((c) => c.supplierId === supplierId),
    input.purchaseOrders.filter((po) => po.supplierId === supplierId),
    period,
    nowIso
  );
  const rejections = rejectionCounts(
    input.purchaseOrders.filter((po) => po.supplierId === supplierId),
    input.callOffs.filter((c) => c.supplierId === supplierId),
    period,
    nowIso
  );
  const updateCompliance = input.updateCompliance?.(supplierId) ?? null;
  const score = assessmentScore(
    otif.pct,
    cfot.pct,
    rejections.total,
    updateCompliance?.pct ?? null
  );
  return {
    supplierId,
    period,
    otif,
    cfot,
    rejections,
    score,
    grade: gradeFor(score),
    noHistory: score === null,
    updateCompliance
  };
}

/**
 * Every supplier that appears in the data, measured for the period.
 * @param {readonly string[]} supplierIds
 * @param {PerformanceInput} input
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {ReadonlyMap<string, SupplierMeasure>}
 */
export function supplierMeasures(supplierIds, input, period, nowIso) {
  const out = /** @type {Map<string, SupplierMeasure>} */ (new Map());
  for (const id of supplierIds) out.set(id, supplierMeasure(id, input, period, nowIso));
  return out;
}

/**
 * The portfolio figure: every supplier's call-offs and orders taken together.
 * @param {PerformanceInput} input
 * @param {PerformancePeriod} period
 * @param {string} nowIso
 * @returns {SupplierMeasure}
 */
export function portfolioMeasure(input, period, nowIso) {
  const views = callOffViews(input.callOffs, input.asns, input.receipts, nowIso);
  const otif = otifAggregate(views, period, nowIso);
  const cfot = cfotAggregate(input.callOffs, input.purchaseOrders, period, nowIso);
  const rejections = rejectionCounts(input.purchaseOrders, input.callOffs, period, nowIso);
  // A portfolio rejection count is a fleet total, not one supplier's record, so
  // it does not pull the portfolio score down per rejection.
  const score = assessmentScore(otif.pct, cfot.pct, 0);
  return {
    supplierId: '',
    period,
    otif,
    cfot,
    rejections,
    score,
    grade: gradeFor(score),
    noHistory: score === null,
    updateCompliance: null
  };
}
