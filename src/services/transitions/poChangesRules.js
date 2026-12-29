// ─────────────────────────────────────────────────────────────────────────────
// PO CHANGES RULES — OAG-3 (BL-480).
//
// The Material Planner's list of closed PO lines and the one follow-up per
// line. Pure derivations shared by the page (a courtesy mirror) and the policy
// hook (the law): nothing here reads a clock, and nothing tells anyone to order
// the closed quantity — "New PO" only links to the PR from ROP Order, so the
// same quantity is not ordered twice (owner, 2026-12-29).
//
// A row is built from the PO line's own closed state (`isLineClosed`, the one
// predicate BL-479 introduced). Lines deleted in SAP (OAG-3 BR-05) are not in
// the tree yet; when the SAP feed carries them they join as rows of the same
// shape, and the list, filter and search below need no change — they read the
// row, never the source.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { POLineItem, PoLineFollowUp, PoLineFollowUpChoice, PurchaseOrder } from '../data/types' */
import { isLineAnswerApproved, isLineClosed } from './callOffRules';
import { getFlow } from './registry';
import { rolesHolding } from './businessRoles';

/** The planner's three follow-ups, in the order the page offers them. */
/** @type {readonly PoLineFollowUpChoice[]} */
export const FOLLOWUP_CHOICES = Object.freeze(['newPo', 'moveDemand', 'noAction']);

/**
 * @param {unknown} value
 * @returns {value is PoLineFollowUpChoice}
 */
export const isFollowUpChoice = (value) =>
  typeof value === 'string' &&
  FOLLOWUP_CHOICES.includes(/** @type {PoLineFollowUpChoice} */ (value));

/**
 * BL-480 — a closed line with no follow-up recorded yet: what the planner's
 * task row counts and what the "To decide" view lists. BL-491 — an approved
 * new supplier answer is followed up on the same way, on its `lineAnswer`.
 * @param {Pick<POLineItem, 'rejection' | 'lineAnswer'>} line
 * @returns {boolean}
 */
export const needsFollowUp = (line) =>
  (isLineClosed(line) && (line.rejection?.followUps?.length ?? 0) === 0) ||
  (isLineAnswerApproved(line) && (line.lineAnswer?.followUps?.length ?? 0) === 0);

/**
 * The follow-up in force: the last one recorded, because the ledger is appended.
 * @param {readonly PoLineFollowUp[]} followUps
 * @returns {PoLineFollowUp | undefined}
 */
export const currentFollowUp = (followUps) =>
  followUps.length === 0 ? undefined : followUps[followUps.length - 1];

/**
 * Who closed the line, derived from the closing verb's role in the flow rather
 * than typed here. The portal records no person (`CurrentIdentity.actor` is the
 * unattributed placeholder), so the owner is the business role that holds the
 * closing act.
 * @returns {string | null}
 */
export function closingRoleOf() {
  const flow = getFlow('purchaseOrder');
  const verb = flow?.transitions.find((t) => t.id === 't_po_line_rejection_approve');
  if (!verb) return null;
  return rolesHolding(verb.requiredRole)[0] ?? null;
}

/**
 * One closed PO line, as the PO changes page lists it.
 * `source`:  `'closed'` — Procurement approved the supplier's rejection;
 *   `'answerApproved'` — BL-491 — Procurement approved a new supplier answer
 *   with another quantity or date: the line is open at the approved quantity
 *   and the row also carries the approved quantity and date. The reserved
 *   sibling is a line deleted in SAP once the feed carries it.
 * @typedef {{
 *   readonly source: 'closed' | 'answerApproved';
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly lineId: string;
 *   readonly materialCode: string;
 *   readonly description: string;
 *   readonly quantity: number;
 *   readonly approvedQuantity?: number;
 *   readonly approvedDate?: string;
 *   readonly uom: string;
 *   readonly needDate: string;
 *   readonly reasonCode: string;
 *   readonly reasonNote?: string;
 *   readonly closedAt: string;
 *   readonly closedComment: string;
 *   readonly closedByRole: string | null;
 *   readonly followUps: readonly PoLineFollowUp[];
 * }} ClosedLineRow
 */

/**
 * Every closed PO line, and every line whose new supplier answer Procurement
 * approved (BL-491), across the given orders, newest first (the moment
 * Procurement decided it; ties broken by PO then line so the order is stable).
 * @param {readonly PurchaseOrder[]} orders
 * @param {readonly { readonly id: string; readonly name: string }[]} [suppliers]
 * @returns {ClosedLineRow[]}
 */
export function closedLineRows(orders, suppliers = []) {
  const nameById = new Map(suppliers.map((s) => [s.id, s.name]));
  const closedByRole = closingRoleOf();
  /** @type {ClosedLineRow[]} */
  const rows = [];
  for (const po of orders) {
    for (const line of po.lineItems) {
      // BL-491 — a line whose new answer Procurement approved: the ordered and
      // the approved quantity and dates, and Procurement's reason.
      if (isLineAnswerApproved(line) && line.lineAnswer) {
        const answer = line.lineAnswer;
        const decision = answer.decision;
        if (decision) {
          const history = line.rejectionHistory ?? [];
          const rejection = history.length > 0 ? history[history.length - 1] : undefined;
          rows.push({
            source: 'answerApproved',
            poId: po.id,
            poNumber: po.poNumber,
            supplierId: po.supplierId,
            supplierName: nameById.get(po.supplierId) ?? po.supplierName,
            lineId: line.id,
            materialCode: line.materialCode,
            description: line.description,
            quantity: line.quantity,
            approvedQuantity: answer.quantity,
            approvedDate: answer.date,
            uom: line.uom,
            needDate: po.requestedDeliveryDate,
            reasonCode: rejection?.reasonCode ?? '',
            ...(rejection?.note ? { reasonNote: rejection.note } : {}),
            closedAt: decision.decidedAt,
            closedComment: decision.comment,
            closedByRole,
            followUps: answer.followUps ?? []
          });
          continue;
        }
      }
      if (!isLineClosed(line)) continue;
      const rejection = line.rejection;
      const decision = rejection?.decision;
      if (!rejection || !decision) continue;
      rows.push({
        source: 'closed',
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: nameById.get(po.supplierId) ?? po.supplierName,
        lineId: line.id,
        materialCode: line.materialCode,
        description: line.description,
        quantity: line.quantity,
        uom: line.uom,
        needDate: po.requestedDeliveryDate,
        reasonCode: rejection.reasonCode,
        ...(rejection.note ? { reasonNote: rejection.note } : {}),
        closedAt: decision.decidedAt,
        closedComment: decision.comment,
        closedByRole,
        followUps: rejection.followUps ?? []
      });
    }
  }
  return rows.sort(
    (a, b) =>
      b.closedAt.localeCompare(a.closedAt) ||
      a.poNumber.localeCompare(b.poNumber) ||
      a.lineId.localeCompare(b.lineId)
  );
}

/**
 * Search over the PO, the supplier and the item (material code or description).
 * @param {ClosedLineRow} row
 * @param {string} query
 * @returns {boolean}
 */
export function matchesPoChange(row, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [row.poNumber, row.supplierId, row.supplierName, row.materialCode, row.description].some(
    (value) => value.toLowerCase().includes(q)
  );
}

/**
 * BL-480 (OAG-3 BR-02) — "New PO" only links to the PR from ROP Order at
 * Demand anticipation, for this line's own supplier and material. The page
 * proposes no order quantity itself.
 * @param {Pick<ClosedLineRow, 'supplierId' | 'materialCode'>} row
 * @returns {string}
 */
export const prLinkOf = ({ supplierId, materialCode }) => {
  const params = new URLSearchParams({ supplier: supplierId, material: materialCode });
  return `/buyer/demand-anticipation?${params.toString()}`;
};
