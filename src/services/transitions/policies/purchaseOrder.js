// ────────────────────────────────────────────────────────────────────────────
// policies/purchaseOrder.js — the PO confirm and PO response policy hooks.
//
// Holds the confirm bound, the counter-offer rule, the reject cause, the
// counter-review comment and the shipping-notice date, plus the shared
// expressions the SupplierOrders surface mirrors (`confirmedQtyWithinBounds`,
// `counterOfferRefusal`, `isIsoDate`). Separate because it is one domain.
// ────────────────────────────────────────────────────────────────────────────

/** @import { PurchaseOrder, PoLineResponse } from '../../data/types' */
/** @import { PolicyHookFn } from '../dispatcher' */
import { POLICY_HOOKS } from '../policyHooks';
import { activeReasonCodes, isActiveReasonCode, reasonCodeStore } from '../reasonCodes';
import { isLineAnswerApproved, isLineClosed, lineRejectionState } from '../callOffRules';
import { isFollowUpChoice } from '../poChangesRules';
import { bindPolicyHook } from './bindings';

// — PO confirm: each confirmed line qty must be > 0 and ≤ the ordered qty, and
//   the confirmation must cover every line (count matches). ————————————————————

/**
 * The ONE expression of the per-line confirm bound — shared between the policy
 * hook below (the LAW) and the SupplierOrders surface (a courtesy mirror that
 * disables Confirm and explains the bound in the operator's language). One
 * expression, two consumers, so the mirror structurally cannot drift from the
 * policy (CP-0 · 2f-c, operator constraint). The policy remains authoritative:
 * a dispatch that bypasses the UI is still refused here, in this voice.
 *
 * `Number.isFinite` (2f-c, SE-Team spec edit): the previous
 * `typeof q !== 'number'` admitted NaN — `typeof NaN === 'number'`, and NaN
 * fails BOTH comparisons (`NaN <= 0` and `NaN > ordered` are false), so a
 * hand-crafted dispatch could stamp `confirmedQty: NaN` into the store and
 * poison `expectedValue` (Σ confirmedQty × unitPrice), the 3-way-match input.
 * The 4a-FIND-01 `num()` class, closed here because this policy is the lock
 * the 2f-c parse gate is built in front of.
 * @param {number} q
 * @param {number} ordered
 * @returns {boolean}
 */
export const confirmedQtyWithinBounds = (q, ordered) => Number.isFinite(q) && q > 0 && q <= ordered;

/**
 * @param {unknown} v
 * @returns {boolean}
 */
const isNonBlank = (v) => typeof v === 'string' && v.trim().length > 0;
/** BL-478 — why one rejectedLines entry is refused, or null. */
/** @typedef {'unknownLine' | 'reason' | 'note'} LineRejectionRefusal */

/**
 * The ONE expression of a line-rejection answer — the policy hooks and the
 * supplier form (a courtesy mirror) both read it. A rejected line needs an
 * active `poAdjust` reason, and `other` needs a note; the line must exist.
 * @param {unknown} entry
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @returns {LineRejectionRefusal | null}
 */
export function lineRejectionRefusal(entry, po) {
  const e =
    entry !== null && typeof entry === 'object'
      ? /** @type {Record<string, unknown>} */ (entry)
      : null;
  const lineId = e && typeof e.lineId === 'string' ? e.lineId : null;
  const item = po.lineItems.find((li) => li.id === lineId);
  if (!e || !item) return 'unknownLine';
  const reasonCode = typeof e.reasonCode === 'string' ? e.reasonCode : '';
  if (!isActiveReasonCode('poAdjust', reasonCode)) return 'reason';
  if (reasonCode === 'other' && !isNonBlank(e.note)) return 'note';
  return null;
}

/**
 * Validate the optional `rejectedLines` list of `t_po_confirm` / `t_po_adjust`.
 * A supplier cannot reject every line (use Reject order), a line may be named
 * once, and a line cannot also carry a counter-offer in the same answer.
 * @param {unknown} rejectedLines
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @param {readonly string[]} [adjustedLineIds]
 * @returns {string | null}
 */
export function rejectedLinesRefusal(rejectedLines, po, adjustedLineIds = []) {
  if (rejectedLines === undefined || rejectedLines === null) return null;
  if (!Array.isArray(rejectedLines)) return 'rejectedLines must be a list';
  if (rejectedLines.length >= po.lineItems.length) {
    return 'cannot reject every line: use Reject order instead';
  }
  const seen = /** @type {Set<string>} */ (new Set());
  const adjusted = new Set(adjustedLineIds);
  for (let i = 0; i < rejectedLines.length; i++) {
    const entry = rejectedLines[i];
    const refusal = lineRejectionRefusal(entry, po);
    if (refusal) return `rejected line ${i + 1}: ${refusal}`;
    const lineId = String(/** @type {Record<string, unknown>} */ (entry).lineId);
    if (seen.has(lineId)) return `rejected line ${i + 1}: line given twice`;
    if (adjusted.has(lineId)) return `rejected line ${i + 1}: line also adjusted`;
    seen.add(lineId);
  }
  return null;
}

/** @type {PolicyHookFn} */
const poConfirmQtyWithinOrdered = ({ entityId, payload, target }) => {
  const po = /** @type {PurchaseOrder | null} */ (target.readEntity(entityId));
  if (!po) return { ok: false, reason: 'entity missing' };
  const qtys = payload.confirmedQuantities;
  if (!Array.isArray(qtys) || qtys.length !== po.lineItems.length) {
    return { ok: false, reason: 'confirmedQuantities must cover every line' };
  }
  const rejectedProblem = rejectedLinesRefusal(payload.rejectedLines, po);
  if (rejectedProblem) return { ok: false, reason: rejectedProblem };
  const rejectedIds = new Set(
    Array.isArray(payload.rejectedLines)
      ? payload.rejectedLines.map((entry) =>
          String(/** @type {Record<string, unknown>} */ (entry).lineId)
        )
      : []
  );
  for (let i = 0; i < qtys.length; i++) {
    // BL-478 — a rejected line is the only exception to the positive bound:
    // its confirmed quantity is 0 and the target writes qty 0 + the rejection.
    if (rejectedIds.has(po.lineItems[i].id)) continue;
    const q = qtys[i];
    const ordered = po.lineItems[i].quantity;
    if (typeof q !== 'number' || !confirmedQtyWithinBounds(q, ordered)) {
      return {
        ok: false,
        reason: `line ${i + 1}: confirmed qty out of bounds (0 < q ≤ ${ordered})`
      };
    }
  }
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_CONFIRM_QTY_WITHIN_ORDERED, poConfirmQtyWithinOrdered);

// — PO response: adjust / reject / counter-offer review / shipping notice
//   (REQ-E07-02, REQ-E07-05). Each rule is ONE exported expression, read by the
//   policy (the law) and by the supplier surface (a courtesy mirror), on the
//   `confirmedQtyWithinBounds` precedent. ——————————————————————————————————————

// The adjust reasons (§3.6 starter list) and the rejection causes (REQ-E07-02
// BR-06) are the Hub administrator's lists since BL-32 (`reasonCodes.js`): read
// IN FORCE at every check, so a code added is accepted at once and a retired
// code is refused on a new answer while old answers keep it.

/**
 * @param {unknown} v
 * @returns {v is string}
 */

/**
 * A real calendar date written `YYYY-MM-DD` (2026-02-30 is refused).
 * @param {unknown} v
 * @returns {v is string}
 */
export const isIsoDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/** Why a counter-offer line would be refused, or null when it is acceptable. */
/** @typedef {'unknownLine' | 'reason' | 'note' | 'quantity' | 'date'} CounterOfferRefusal */

/**
 * @param {Partial<PoLineResponse> | null | undefined} line
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @returns {CounterOfferRefusal | null}
 */
export function counterOfferRefusal(line, po) {
  const item = po.lineItems.find((li) => li.id === line?.lineId);
  if (!line || !item) return 'unknownLine';
  if (!isActiveReasonCode('poAdjust', line.reasonCode)) return 'reason';
  if (line.reasonCode === 'other' && !isNonBlank(line.note)) return 'note';
  // CR-10 is the same bound the confirm verb enforces: 0 < q ≤ ordered.
  if (
    typeof line.counterQty !== 'number' ||
    !confirmedQtyWithinBounds(line.counterQty, item.quantity)
  ) {
    return 'quantity';
  }
  if (!isIsoDate(line.counterDate)) return 'date';
  return null;
}

/** @type {PolicyHookFn} */
const poAdjustCounterOfferValid = ({ entityId, payload, target }) => {
  const po = /** @type {PurchaseOrder | null} */ (target.readEntity(entityId));
  if (!po) return { ok: false, reason: 'entity missing' };
  const lines = payload.lineResponses;
  if (!Array.isArray(lines) || lines.length === 0) {
    return { ok: false, reason: 'an adjustment needs at least one counter-offer line' };
  }
  const seen = /** @type {Set<string>} */ (new Set());
  for (let i = 0; i < lines.length; i++) {
    const line = /** @type {Partial<PoLineResponse> | null} */ (lines[i]);
    const refusal = counterOfferRefusal(line, po);
    if (refusal) return { ok: false, reason: `counter-offer ${i + 1}: ${refusal}` };
    if (seen.has(String(line?.lineId)))
      return { ok: false, reason: `counter-offer ${i + 1}: line given twice` };
    seen.add(String(line?.lineId));
  }
  const rejectedProblem = rejectedLinesRefusal(payload.rejectedLines, po, [...seen]);
  if (rejectedProblem) return { ok: false, reason: rejectedProblem };
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_ADJUST_COUNTER_OFFER_VALID, poAdjustCounterOfferValid);

/** @type {PolicyHookFn} */
const poRejectCauseGiven = ({ payload }) => {
  const causes = payload.rejectionCauses;
  if (!Array.isArray(causes) || causes.length === 0) {
    return {
      ok: false,
      reason: `a rejection needs at least one cause: ${activeReasonCodes('poReject').join(', ')}`
    };
  }
  const unknown = causes.find((c) => !isActiveReasonCode('poReject', c));
  if (unknown !== undefined) {
    const retired =
      typeof unknown === 'string' && reasonCodeStore.get('poReject', unknown) !== undefined;
    return {
      ok: false,
      reason: retired
        ? `rejection cause '${unknown}' is retired`
        : `unknown rejection cause '${String(unknown)}'`
    };
  }
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_REJECT_CAUSE_GIVEN, poRejectCauseGiven);

/** @type {PolicyHookFn} */
const poCounterReviewCommentAuthored = ({ payload }) =>
  isNonBlank(payload.reviewComment)
    ? { ok: true }
    : { ok: false, reason: 'rejecting a counter-offer needs a comment for the supplier' };

bindPolicyHook(POLICY_HOOKS.PO_COUNTER_REVIEW_COMMENT_AUTHORED, poCounterReviewCommentAuthored);

/** @type {PolicyHookFn} */
const poShippingNoticeDateValid = ({ payload }) =>
  isIsoDate(payload.expectedCompletionDate)
    ? { ok: true }
    : { ok: false, reason: 'expected completion date must be a date (YYYY-MM-DD)' };

bindPolicyHook(POLICY_HOOKS.PO_SHIPPING_NOTICE_DATE_VALID, poShippingNoticeDateValid);

// — BL-479 — Procurement decides on a rejected line, and the supplier answers
//   a refused rejection. Each rule is ONE exported expression, read by the
//   policy (the law) and by the forms (a courtesy mirror). ————————————————

/** Shortest approval reason, from the owner's Epic 4 document. */
export const LINE_REJECTION_REASON_MIN = 15;

/**
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @param {unknown} lineId
 */
const lineOf = (po, lineId) =>
  typeof lineId === 'string' ? po.lineItems.find((li) => li.id === lineId) : undefined;

/**
 * @param {unknown} payload
 * @returns {Record<string, unknown>}
 */
const objectOf = (payload) =>
  payload !== null && typeof payload === 'object'
    ? /** @type {Record<string, unknown>} */ (payload)
    : {};

/** Why Procurement's approval of a line rejection is refused, or null. */
/** @typedef {'unknownLine' | 'noRejection' | 'alreadyDecided' | 'reason' | 'comment'} LineDecisionRefusal */

/**
 * @param {unknown} payload
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @returns {LineDecisionRefusal | null}
 */
export function lineRejectionApproveRefusal(payload, po) {
  const p = objectOf(payload);
  const line = lineOf(po, p.lineId);
  if (!line) return 'unknownLine';
  const state = lineRejectionState(line);
  // BL-491 — a new answer waiting for Procurement is decided through the same
  // verb; an approved answer is open and a second decision is refused.
  if (state === 'open') return line.lineAnswer?.decision ? 'alreadyDecided' : 'noRejection';
  if (state === 'closed' || state === 'refused') return 'alreadyDecided';
  // pending rejection, or a waiting new answer: both take a reason.
  const reason = typeof p.reason === 'string' ? p.reason.trim() : '';
  if (reason.length < LINE_REJECTION_REASON_MIN) return 'reason';
  return null;
}

/** Why Procurement's refusal of a line rejection is refused, or null. */
/**
 * @param {unknown} payload
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @returns {LineDecisionRefusal | null}
 */
export function lineRejectionRefuseRefusal(payload, po) {
  const p = objectOf(payload);
  const line = lineOf(po, p.lineId);
  if (!line) return 'unknownLine';
  const state = lineRejectionState(line);
  // BL-491 — the same verb refuses a waiting new answer.
  if (state === 'open') return line.lineAnswer?.decision ? 'alreadyDecided' : 'noRejection';
  if (state === 'closed' || state === 'refused') return 'alreadyDecided';
  if (!isNonBlank(p.comment)) return 'comment';
  return null;
}

/** Why the supplier's answer to a refused rejection is refused, or null. */
/** @typedef {'unknownLine' | 'noRejection' | 'notRefused' | 'answerPending' | 'answer' | 'quantity' | 'date' | 'reason' | 'note'} LineAnswerRefusal */

/**
 * @param {unknown} payload
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @returns {LineAnswerRefusal | null}
 */
export function lineAnswerRefusal(payload, po) {
  const p = objectOf(payload);
  const line = lineOf(po, p.lineId);
  if (!line) return 'unknownLine';
  if (!line.rejection) return 'noRejection';
  if (line.rejection.decision?.result !== 'refused') return 'notRefused';
  // BL-491 — an answer with another quantity or date waits for Procurement; the
  // supplier answers again only after Procurement refuses it.
  if (line.lineAnswer !== undefined) return 'answerPending';
  const answer = p.answer;
  if (answer === 'confirm') {
    const qty = p.confirmedQty;
    if (
      typeof qty !== 'number' ||
      !Number.isFinite(qty) ||
      !confirmedQtyWithinBounds(qty, line.quantity)
    ) {
      return 'quantity';
    }
    if (!isIsoDate(p.confirmedDate)) return 'date';
    return null;
  }
  if (answer === 'reject') {
    const refusal = lineRejectionRefusal(
      { lineId: p.lineId, reasonCode: p.reasonCode, note: p.note },
      po
    );
    return refusal;
  }
  return 'answer';
}

/** @type {PolicyHookFn} */
const poLineRejectionApproveValid = ({ entityId, payload, target }) => {
  const po = /** @type {PurchaseOrder | null} */ (target.readEntity(entityId));
  if (!po) return { ok: false, reason: 'entity missing' };
  const refusal = lineRejectionApproveRefusal(payload, po);
  if (refusal === 'unknownLine') return { ok: false, reason: 'unknown line' };
  if (refusal === 'noRejection')
    return { ok: false, reason: 'this line has no rejection to decide' };
  if (refusal === 'alreadyDecided') {
    return { ok: false, reason: 'ALREADY_DECIDED: this line decision was already made' };
  }
  if (refusal === 'reason') {
    return {
      ok: false,
      reason: `the approval reason must be at least ${LINE_REJECTION_REASON_MIN} characters`
    };
  }
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_LINE_REJECTION_APPROVE_VALID, poLineRejectionApproveValid);

/** @type {PolicyHookFn} */
const poLineRejectionRefuseValid = ({ entityId, payload, target }) => {
  const po = /** @type {PurchaseOrder | null} */ (target.readEntity(entityId));
  if (!po) return { ok: false, reason: 'entity missing' };
  const refusal = lineRejectionRefuseRefusal(payload, po);
  if (refusal === 'unknownLine') return { ok: false, reason: 'unknown line' };
  if (refusal === 'noRejection')
    return { ok: false, reason: 'this line has no rejection to decide' };
  if (refusal === 'alreadyDecided') {
    return { ok: false, reason: 'ALREADY_DECIDED: this line decision was already made' };
  }
  if (refusal === 'comment') return { ok: false, reason: 'refusing a rejection needs a comment' };
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_LINE_REJECTION_REFUSE_VALID, poLineRejectionRefuseValid);

/** @type {PolicyHookFn} */
const poLineAnswerValid = ({ entityId, payload, target }) => {
  const po = /** @type {PurchaseOrder | null} */ (target.readEntity(entityId));
  if (!po) return { ok: false, reason: 'entity missing' };
  const line = lineOf(po, objectOf(payload).lineId);
  const refusal = lineAnswerRefusal(payload, po);
  if (refusal === 'unknownLine') return { ok: false, reason: 'unknown line' };
  if (refusal === 'noRejection') return { ok: false, reason: 'this line has no rejection' };
  if (refusal === 'notRefused') {
    return { ok: false, reason: 'this line is not waiting for a new supplier answer' };
  }
  if (refusal === 'answerPending') {
    return { ok: false, reason: 'this line waits for Procurement to decide its new answer' };
  }
  if (refusal === 'answer') return { ok: false, reason: 'answer must be confirm or reject' };
  if (refusal === 'quantity') {
    return {
      ok: false,
      reason: `confirmed qty out of bounds (0 < q ≤ ${line?.quantity ?? 0})`
    };
  }
  if (refusal === 'date')
    return { ok: false, reason: 'confirmed date must be a date (YYYY-MM-DD)' };
  if (refusal === 'reason') return { ok: false, reason: 'choose a reason' };
  if (refusal === 'note') return { ok: false, reason: 'a note is required for reason other' };
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_LINE_ANSWER_VALID, poLineAnswerValid);

// — BL-480 (OAG-3) — the planner's follow-up on a closed PO line ——————————

/** Why the planner's follow-up on a closed PO line is refused, or null. */
/** @typedef {'unknownLine' | 'notClosed' | 'choice' | 'note'} LineFollowupRefusal */

/**
 * The ONE expression of a planner's follow-up: the line exists on the order and
 * is closed (Procurement approved the rejection) or carries an approved new
 * supplier answer (BL-491), the choice is one of the three, and a note, when
 * given, is text.
 * @param {unknown} payload
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @returns {LineFollowupRefusal | null}
 */
export function lineFollowupRefusal(payload, po) {
  const p = objectOf(payload);
  const line = lineOf(po, p.lineId);
  if (!line) return 'unknownLine';
  if (!isLineClosed(line) && !isLineAnswerApproved(line)) return 'notClosed';
  if (!isFollowUpChoice(p.choice)) return 'choice';
  if (p.note !== undefined && typeof p.note !== 'string') return 'note';
  return null;
}

/** @type {PolicyHookFn} */
const poLineFollowupValid = ({ entityId, payload, target }) => {
  const po = /** @type {PurchaseOrder | null} */ (target.readEntity(entityId));
  if (!po) return { ok: false, reason: 'entity missing' };
  const refusal = lineFollowupRefusal(payload, po);
  if (refusal === 'unknownLine') return { ok: false, reason: 'unknown line' };
  if (refusal === 'notClosed') {
    return { ok: false, reason: 'only a line closed by Procurement can take a follow-up' };
  }
  if (refusal === 'choice') {
    return { ok: false, reason: 'follow-up must be New PO, Move demand or No action' };
  }
  if (refusal === 'note') return { ok: false, reason: 'a note must be text' };
  return { ok: true };
};

bindPolicyHook(POLICY_HOOKS.PO_LINE_FOLLOWUP_VALID, poLineFollowupValid);
