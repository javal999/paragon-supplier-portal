// ─────────────────────────────────────────────────────────────────────────────
// SUPPLY BELOW DEMAND ANTICIPATION — CAP-12 (BL-181),
// SC-HUB-DEMAND-ANTICIPATION-BRIEF-2026-10 §6 (CAP-D15; CAP-D4).
//
// Per supplier × material × week, beside the demand anticipation (CAP-10):
//
//   open supply(w) = the quantity of the call-offs in a RELEASED state
//                    (Awaiting Confirmation and the four confirmed states,
//                    `isReleased`, callOffRules) whose need date falls in the
//                    week of Monday w. A Draft is not released; a Dismissed or
//                    Rejected call-off gave its quantity back. Neither is supply.
//   gap(w)         = max(0, demand anticipation(w) − available(w)), where the
//                    demand anticipation is the read's `qty`: the figure IN
//                    FORCE for the week (published or today's, over the
//                    rolling horizon, DRC-2; null outside it). It is read,
//                    never recomputed here, so an adjustment of `qty` (DRC-4
//                    absorbing a surplus in the last week) flows into the gap
//                    unchanged.
//   available(w)   = open supply(w) + carried in(w). BL-228
//                    (SC-HUB-SUPPLY-GAP-CARRY-REQUIREMENTS-2026-10): supply
//                    above a week's figure carries FORWARD to the next weeks,
//                    carried in(w+1) = max(0, available(w) − demand
//                    anticipation(w)). Never backward (CAP-D19): a call-off
//                    needed later does not cover an earlier week. Only across
//                    weeks with a figure (CAP-D18): a week outside the horizon
//                    drops what is left. The carry starts at 0 in the first
//                    week the read gives.
//
// A blanket balance that has not been called off is not dated supply (CAP-9
// shows it as run-out); every open PO line in a call-off state is a blanket
// line, and its call-offs are the dated supply (brief §6).
//
// The proposal for a gap (BR-02, BR-03): walk the supplier × material's blanket
// lines OLDEST FIRST — CAP-9's own order (`oldestFirst`, blanketPoRules) — and
// call off against each line's remaining balance (`umbrellaRemaining`) until
// the gap is covered. Whatever no line covers is "New PO needed": the hub
// recommends, the planner raises it (CAP-D4); nothing is posted to SAP.
// The gaps of one supplier × material are walked week by week, earliest first,
// and share the balance: a balance proposed for week 5 is not offered again
// for week 6.
//
// Everything here is a pure function of its inputs: open supply, the gap and
// the proposal are computed at read, never stored (law 0.5).
// ─────────────────────────────────────────────────────────────────────────────

/** @import { CallOff, PurchaseOrder } from '../data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { DemandAnticipationRow, DemandAnticipationWeekView } from './demandAnticipationRules' */
import { oldestFirst } from './blanketPoRules';
import {
  CALL_OFF_PO_STATES,
  countsAsSupply,
  isLineOpen,
  isReleased,
  umbrellaRemaining
} from './callOffRules';
import { poRefusesCallOffs, singleDeliveryFinished } from './poDeliveryRoute';
import { callOffLines } from './callOffLines';
import { dayOf, mondayOf } from './inventoryRules';

/**
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {string} week
 */
const supplyKey = (supplierId, materialCode, week) => `${supplierId}|${materialCode}|${week}`;

/**
 * Open supply per supplier × material × week (the Monday of each released
 * call-off's need date). BL-461b — summed from the call-off's LINES, so 2 lines
 * of one material add both lines once, and 2 materials each get their own.
 * @param {readonly (Pick<CallOff, 'supplierId' | 'needDate' | 'status'> & import('./callOffLines').CallOffLineSource)[]} callOffs
 * @returns {Map<string, number>} keyed `supplierId|materialCode|monday`
 */
export function openSupplyIndex(callOffs) {
  /** @type {Map<string, number>} */
  const out = new Map();
  for (const c of callOffs) {
    if (!isReleased(c)) continue;
    const week = mondayOf(dayOf(c.needDate));
    for (const l of callOffLines(c)) {
      const key = supplyKey(c.supplierId, l.materialCode, week);
      out.set(key, (out.get(key) ?? 0) + l.quantity);
    }
  }
  return out;
}

/**
 * gap = demand anticipation − open supply, where positive; null when the week
 * has no demand anticipation figure.
 * @param {number | null} demandAnticipation
 * @param {number} openSupply
 * @returns {number | null}
 */
export const supplyGap = (demandAnticipation, openSupply) =>
  demandAnticipation === null ? null : Math.max(0, demandAnticipation - openSupply);

/**
 * BL-228 — one supplier × material's weeks with the surplus carried forward.
 * The weeks are walked earliest first whatever order they arrive in.
 * @param {readonly { readonly week: string; readonly qty: number | null; readonly openSupply: number }[]} weeks
 * @returns {Map<string, { readonly carriedIn: number; readonly gap: number | null }>} keyed by week
 */
export function carryForward(weeks) {
  /** @type {Map<string, { readonly carriedIn: number; readonly gap: number | null }>} */
  const out = new Map();
  let carry = 0;
  for (const { week, qty, openSupply } of [...weeks].sort((a, b) => a.week.localeCompare(b.week))) {
    if (qty === null) {
      // CAP-D18 — no figure, nothing to cover; the surplus goes no further.
      out.set(week, { carriedIn: 0, gap: null });
      carry = 0;
      continue;
    }
    const available = openSupply + carry;
    out.set(week, { carriedIn: carry, gap: supplyGap(qty, available) });
    carry = Math.max(0, available - qty);
  }
  return out;
}

/**
 * One blanket line of a supplier × material, oldest first, with what it can
 * still give in the material's unit: the remaining quantity, or on a
 * value-only line the remaining value ÷ its unit price, in whole units.
 * @typedef {{
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly orderDate: string;
 *   readonly lineId: string;
 *   readonly balance: number;
 *   readonly open?: boolean;
 * }} BlanketBalance
 */

/**
 * The supplier × material's blanket lines (open POs in a call-off state),
 * oldest first as CAP-9 orders them, each with its balance. A one-delivery PO
 * finished by its goods receipt has 0 open (BL-475); until then its open
 * quantity still counts here on every page — only new call-offs skip it.
 * @param {readonly Pick<PurchaseOrder, 'id' | 'poNumber' | 'orderDate' | 'supplierId' | 'status' | 'documentType' | 'deliveryRoute' | 'lineItems'>[]} pos
 * @param {readonly CallOff[]} callOffs
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'status'>[]} [receipts]
 * @returns {BlanketBalance[]}
 */
export function blanketBalances(pos, callOffs, supplierId, materialCode, receipts = []) {
  return pos
    .filter((po) => po.supplierId === supplierId && CALL_OFF_PO_STATES.includes(po.status))
    .flatMap((po) => {
      const finished = singleDeliveryFinished(po, callOffs, receipts);
      return (
        po.lineItems
          // BL-479 — a rejected line that waits for Procurement, or is closed,
          // does not count as supply; a refusal counts again.
          .filter((l) => l.materialCode === materialCode && countsAsSupply(l))
          .map((line) => {
            const r = umbrellaRemaining(line, callOffs);
            const units =
              r.basis === 'quantity'
                ? (r.remainingQty ?? 0)
                : line.unitPrice > 0
                  ? Math.floor(r.remainingValue / line.unitPrice)
                  : 0;
            return {
              poId: po.id,
              poNumber: po.poNumber,
              orderDate: po.orderDate,
              lineId: line.id,
              balance: finished ? 0 : Math.max(0, units),
              // BL-479 — after a refusal the line is supply again, but it waits
              // for the supplier's new answer and no call-off may pick it.
              open: isLineOpen(line)
            };
          })
      );
    })
    .sort(oldestFirst);
}

/**
 * One call-off the proposal drafts: `qty` on the blanket line, which held
 * `balance` before this gap drew on it.
 * @typedef {{
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly lineId: string;
 *   readonly qty: number;
 *   readonly balance: number;
 * }} ProposedCallOff
 */

/**
 * BR-02 / BR-03 — what closes one week's gap: call-offs on blanket lines,
 * oldest first, then "New PO needed" for the rest.
 * @typedef {{
 *   readonly callOffs: readonly ProposedCallOff[];
 *   readonly newPoQty: number;
 * }} GapProposal
 */

/**
 * The proposals for one supplier × material's gaps, earliest week first. The
 * weeks share the lines' balances: what one week takes, a later week cannot.
 * @param {readonly { readonly week: string; readonly gap: number }[]} gaps
 * @param {readonly BlanketBalance[]} lines oldest first
 * @returns {Map<string, GapProposal>} keyed by week
 */
export function proposeForGaps(gaps, lines) {
  const left = lines.map((l) => l.balance);
  /** @type {Map<string, GapProposal>} */
  const out = new Map();
  for (const { week, gap } of [...gaps].sort((a, b) => a.week.localeCompare(b.week))) {
    if (gap <= 0) continue;
    let rest = gap;
    /** @type {ProposedCallOff[]} */
    const callOffs = [];
    lines.forEach((line, i) => {
      const balance = left[i] ?? 0;
      // BL-479 — a line that is not open is never picked for a call-off.
      if (line.open === false) return;
      if (rest <= 0 || balance <= 0) return;
      const qty = Math.min(rest, balance);
      callOffs.push({
        poId: line.poId,
        poNumber: line.poNumber,
        lineId: line.lineId,
        qty,
        balance
      });
      left[i] = balance - qty;
      rest -= qty;
    });
    out.set(week, { callOffs, newPoQty: rest });
  }
  return out;
}

/**
 * CAP-12 — what one week adds to the demand anticipation read.
 * `openSupply`:  released call-offs needed that week.
 * `carriedIn`:  BL-228 — surplus from earlier weeks counted against this one; 0 when none.
 * `gap`:  demand anticipation − (open supply + carried in) where positive; null with no figure.
 * `proposal`:  how the gap closes; null when there is no gap.
 * @typedef {{
 *   readonly openSupply: number;
 *   readonly carriedIn: number;
 *   readonly gap: number | null;
 *   readonly proposal: GapProposal | null;
 * }} SupplyWeekFields
 */

/** @typedef {DemandAnticipationWeekView & SupplyWeekFields} DemandAnticipationSupplyWeek */

/**
 * One row of `getDemandAnticipation` with CAP-12's open supply and gap per week.
 * @typedef {Omit<DemandAnticipationRow, 'weeks'> & {
 *   readonly weeks: readonly DemandAnticipationSupplyWeek[];
 * }} DemandAnticipationSupplyRow
 */

/**
 * CAP-12 — every row's weeks with open supply, the gap and its proposal.
 * `receipts`: BL-475 — a one-delivery PO finished by its receipt has no
 * balance to propose; a one-delivery PO takes no new call-off either.
 * @param {readonly DemandAnticipationRow[]} rows
 * @param {{
 *   readonly pos: readonly Pick<PurchaseOrder, 'id' | 'poNumber' | 'orderDate' | 'supplierId' | 'status' | 'documentType' | 'deliveryRoute' | 'lineItems'>[];
 *   readonly callOffs: readonly CallOff[];
 *   readonly receipts?: readonly Pick<GoodsReceipt, 'poNumber' | 'status'>[];
 * }} supply
 * @returns {DemandAnticipationSupplyRow[]}
 */
export function withOpenSupply(rows, { pos, callOffs, receipts = [] }) {
  const index = openSupplyIndex(callOffs);
  const callOffPos = pos.filter((po) => !poRefusesCallOffs(po));
  return rows.map((row) => {
    const supplied = row.weeks.map((w) => ({
      w,
      openSupply: index.get(supplyKey(row.supplierId, row.materialCode, w.week)) ?? 0
    }));
    const carried = carryForward(
      supplied.map(({ w, openSupply }) => ({ week: w.week, qty: w.qty, openSupply }))
    );
    const measured = supplied.map(({ w, openSupply }) => {
      const c = carried.get(w.week);
      return { w, openSupply, carriedIn: c?.carriedIn ?? 0, gap: c?.gap ?? null };
    });
    const gaps = measured.flatMap((m) =>
      m.gap !== null && m.gap > 0 ? [{ week: m.w.week, gap: m.gap }] : []
    );
    const proposals =
      gaps.length === 0
        ? new Map()
        : proposeForGaps(
            gaps,
            blanketBalances(callOffPos, callOffs, row.supplierId, row.materialCode, receipts)
          );
    return {
      ...row,
      weeks: measured.map(({ w, openSupply, carriedIn, gap }) => ({
        ...w,
        openSupply,
        carriedIn,
        gap,
        proposal: proposals.get(w.week) ?? null
      }))
    };
  });
}

/**
 * One line of "Below demand anticipation" on What to order: a week with a gap.
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly materialLabel: string;
 *   readonly uom: string;
 *   readonly week: string;
 *   readonly demandAnticipation: number;
 *   readonly openSupply: number;
 *   readonly carriedIn: number;
 *   readonly gap: number;
 *   readonly proposal: GapProposal;
 * }} SupplyGapRow
 */

/**
 * Every week with a gap, earliest week first, then supplier and material.
 * @param {readonly DemandAnticipationSupplyRow[]} rows
 * @returns {SupplyGapRow[]}
 */
export function supplyGapRows(rows) {
  return rows
    .flatMap((r) =>
      r.weeks.flatMap((w) =>
        w.gap !== null && w.gap > 0 && w.proposal !== null && w.qty !== null
          ? [
              {
                supplierId: r.supplierId,
                supplierName: r.supplierName,
                materialCode: r.materialCode,
                materialLabel: r.materialLabel,
                uom: r.uom,
                week: w.week,
                demandAnticipation: w.qty,
                openSupply: w.openSupply,
                carriedIn: w.carriedIn,
                gap: w.gap,
                proposal: w.proposal
              }
            ]
          : []
      )
    )
    .sort(
      (a, b) =>
        a.week.localeCompare(b.week) ||
        a.supplierName.localeCompare(b.supplierName) ||
        a.materialCode.localeCompare(b.materialCode)
    );
}
