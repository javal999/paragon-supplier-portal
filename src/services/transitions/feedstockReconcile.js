// ─────────────────────────────────────────────────────────────────────────────
// FEEDSTOCK (FS) RECONCILE — DRC-15a (BL-201), replacing the fixed stock
// reconcile of REQ-E06-04 [DRC-D14]. The owner ruled on 2026-10-16 that FS means
// FEEDSTOCK, and that the reconcile compares the POs PTI ordered with the
// call-offs and ASNs PTI requested, daily [Owner, 2026-10-16, F4].
//
// PURE. No store, no clock: the read model hands in the purchase orders, the
// call-offs and the ASNs as the hub holds them on the day it is read, and gets
// one row per supplier × material back. Nothing here is stored.
//
//   · PO ordered     — quantity on the pair's PO lines whose PO still stands
//                      (DRC-15a BR-01; `FEEDSTOCK_PO_EXCLUDED_STATES`).
//   · Called off     — quantity on the pair's RELEASED call-offs, from
//                      Awaiting Confirmation onward (`isReleased`, callOffRules):
//                      drafts, dismissed and rejected call-offs count nothing.
//   · ASN requested  — shipped quantity of the pair's material on ASNs linked
//                      to those call-offs, in a shipped state
//                      (`SHIPPED_ASN_STATES`, callOffRules).
//
// Not yet called off          = max(0, PO ordered − called off)
// Called off, not yet shipped = max(0, called off − ASN requested)
// An excess is never a negative remainder; it shows as a note.
//
// DRC-15a BR-02 — the remainders carry no outcome and no settlement. PEX-9 BR-03
// (BL-271): PO On Hold replaces the [Proposed] leftover rule of BL-207
// (`showOnly | flagLiability | carryToNextPo`). What happens to the "not yet
// called off" remainder is decided on its PO On Hold line (`poOnHold.js`), which
// the page links to; nothing about it is computed here.
// DRC-15a BR-03 — the max stock Procurement maintains (`maxStock.js`) stays on
// the row; it caps nothing here.
//
// ⚠️ PSC-6 (BL-347, owner 2026-11-18) EXTENDED DRC-15a BR-01: the row also shows
// DA, DA not yet called off, the PO On Hold quantity split into In grace / PO On
// Hold and Total OSPO = min(OSPO, DA not yet called off) + PO On Hold (BR-04).
// The hold figures come from the PO On Hold read model (`allPoOnHoldFigures`) —
// the SAME 14-calendar-day clock (BR-01, BR-06) — through `withHoldColumns`;
// this rule holds no store and invents no figure.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, PurchaseOrder } from '../data/types' */
import { POStatus } from '../data/types';
import {
  SHIPPED_ASN_STATES,
  countsAsSupply,
  effectiveLineQuantity,
  isReleased
} from './callOffRules';
import { callOffLines } from './callOffLines';

/**
 * DRC-15a BR-01 — PO states whose quantity is NOT "PO ordered". The PO model
 * has no Cancelled state; a PO the supplier REJECTED (REQ-E07-02) is the one
 * that no longer stands, so it is the one left out. Every other state —
 * including Adjusted, Delivered and Closed — is an order PTI placed.
 * @type {readonly POStatus[]}
 */
export const FEEDSTOCK_PO_EXCLUDED_STATES = [POStatus.REJECTED];

/**
 * @typedef {Pick<PurchaseOrder, 'poNumber' | 'supplierId' | 'supplierName' | 'status' | 'lineItems'>} FsPoInput
 * @typedef {Pick<CallOff, 'id' | 'callOffNumber' | 'supplierId' | 'supplierName' | 'materialCode' | 'description' | 'uom' | 'status' | 'quantity'> & import('./callOffLines').CallOffLineSource} FsCallOffInput
 * @typedef {Pick<ASN, 'asnNumber' | 'status' | 'callOffId' | 'lineItems'>} FsAsnInput
 */

/**
 * `asOf`:  The hub day the reconcile is read on (`YYYY-MM-DD`).
 * `maxStock`:  The max stock Procurement maintains for a pair, or null (BR-03).
 * `maxStockSettable`:  Whether the pair is one the hub assigns, so the governed verb can address it.
 *
 * @typedef {{
 *   readonly purchaseOrders: readonly FsPoInput[];
 *   readonly callOffs: readonly FsCallOffInput[];
 *   readonly asns: readonly FsAsnInput[];
 *   readonly maxStock: (supplierId: string, materialCode: string) => number | null;
 *   readonly maxStockSettable: (supplierId: string, materialCode: string) => boolean;
 *   readonly asOf: string;
 * }} FsInputs
 */

/**
 * `key`:  supplier | material.
 * `poNumbers`:  The standing POs whose lines make up `poOrdered`.
 * `valueOnlyLines`:  Value-limit PO lines for the pair: they carry no quantity, so they add nothing to `poOrdered`.
 * `calledBeyondPo`:  Called off beyond the PO ordered (0 when not).
 * `shippedBeyondCalledOff`:  ASN requested beyond the called-off quantity (0 when not).
 *
 * `notYetCalledOff`:  The quantity PO ordered that no call-off has asked for yet.
 * `calledOffNotShipped`:  Called off and not yet shipped — kept in the row (PSC-6
 *   BR-03 keeps the 2 remainders) though PEX-9 BR-01 removed its column.
 * `da`:  PSC-6 BR-03 — the pair's demand anticipation over the horizon; null when the hub holds none.
 * `daNotCalledOff`:  PSC-6 BR-03 — Σ over the horizon of max(0, DA − call-offs released for that week).
 * `planUsedQty`:  BL-481c — the plan the open PO lines will still use up to their end dates (summed over the lines).
 * `expectedQty`, `expectedFrom`:  BL-481c — the Expected leftover quantity of the PO lines whose end date is today or later, and the earliest end date among them; 0 and null otherwise.
 * `inGraceQty`, `inGraceUntil`:  BL-481c — the PO On Hold quantity of the lines In grace (days 1..14 after their end date), and the earliest last day of their 14 days; 0 and null otherwise.
 * `onHoldQty`, `onHoldSince`:  BL-481c — the quantity of the lines from day 15 after their end date, and the earliest date they moved there; 0 and null otherwise.
 * `totalOspo`:  BL-481c — Total open PO = the plan the open PO lines will still use + Expected leftover + In grace + PO On Hold = the open PO quantity; null when the hub holds no figures for the pair.
 *
 * @typedef {{
 *   readonly key: string;
 *   readonly asOf: string;
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly materialLabel: string;
 *   readonly uom: string;
 *   readonly poOrdered: number;
 *   readonly poNumbers: readonly string[];
 *   readonly valueOnlyLines: number;
 *   readonly calledOff: number;
 *   readonly callOffNumbers: readonly string[];
 *   readonly asnRequested: number;
 *   readonly asnNumbers: readonly string[];
 *   readonly notYetCalledOff: number;
 *   readonly calledOffNotShipped: number;
 *   readonly calledBeyondPo: number;
 *   readonly shippedBeyondCalledOff: number;
 *   readonly maxStock: number | null;
 *   readonly maxStockSettable: boolean;
 *   readonly da: number | null;
 *   readonly daNotCalledOff: number | null;
 *   readonly planUsedQty: number;
 *   readonly expectedQty: number;
 *   readonly expectedFrom: string | null;
 *   readonly inGraceQty: number;
 *   readonly inGraceUntil: string | null;
 *   readonly onHoldQty: number;
 *   readonly onHoldSince: string | null;
 *   readonly totalOspo: number | null;
 * }} FsRow
 */

/**
 * DRC-15a BR-01 — the remainders for one supplier × material.
 * @param {{ readonly poOrdered: number; readonly calledOff: number; readonly asnRequested: number }} f
 */
export function feedstockRemainders(f) {
  return {
    notYetCalledOff: Math.max(0, f.poOrdered - f.calledOff),
    calledOffNotShipped: Math.max(0, f.calledOff - f.asnRequested),
    calledBeyondPo: Math.max(0, f.calledOff - f.poOrdered),
    shippedBeyondCalledOff: Math.max(0, f.asnRequested - f.calledOff)
  };
}

/**
 * BL-481c — Total open PO = the plan the open PO lines will still use + the 3
 * columns (Expected leftover, In grace, PO On Hold). That equals the open PO
 * quantity: every open PO line's open quantity is the plan it uses plus its
 * leftover, one of the three columns.
 * @param {{ readonly planUsed: number; readonly expected: number; readonly inGrace: number; readonly onHold: number }} f
 * @returns {number}
 */
export function totalOspo(f) {
  return (
    Math.max(0, f.planUsed) +
    Math.max(0, f.expected) +
    Math.max(0, f.inGrace) +
    Math.max(0, f.onHold)
  );
}

/**
 * BL-481c — one row's take on its pair's PO line figures: the DA columns, the
 * plan the open PO lines will still use, the three columns (Expected leftover,
 * In grace, PO On Hold) with their earliest dates, and Total open PO. The
 * read model (`allPoOnHoldFigures`) sums the PO lines; this rule holds no store.
 * @param {FsRow} row
 * @param {{
 *   readonly ospo: number;
 *   readonly daNotCalledOff: number;
 *   readonly demand: number;
 *   readonly planUsedQty: number;
 *   readonly expectedQty: number;
 *   readonly expectedFrom: string | null;
 *   readonly inGraceQty: number;
 *   readonly inGraceUntil: string | null;
 *   readonly onHoldQty: number;
 *   readonly onHoldSince: string | null;
 * } | undefined} fig
 * @returns {FsRow}
 */
export function withHoldColumns(row, fig) {
  if (!fig)
    return {
      ...row,
      da: null,
      daNotCalledOff: null,
      planUsedQty: 0,
      expectedQty: 0,
      expectedFrom: null,
      inGraceQty: 0,
      inGraceUntil: null,
      onHoldQty: 0,
      onHoldSince: null,
      totalOspo: null
    };
  return {
    ...row,
    da: fig.demand,
    daNotCalledOff: fig.daNotCalledOff,
    planUsedQty: fig.planUsedQty,
    expectedQty: fig.expectedQty,
    expectedFrom: fig.expectedFrom,
    inGraceQty: fig.inGraceQty,
    inGraceUntil: fig.inGraceUntil,
    onHoldQty: fig.onHoldQty,
    onHoldSince: fig.onHoldSince,
    totalOspo: totalOspo({
      planUsed: fig.planUsedQty,
      expected: fig.expectedQty,
      inGrace: fig.inGraceQty,
      onHold: fig.onHoldQty
    })
  };
}

/**
 * @param {string} supplierId
 * @param {string} materialCode
 */
const pairKey = (supplierId, materialCode) => `${supplierId}|${materialCode}`;

/**
 * DRC-15a BR-01 — one row per supplier × material that has a standing PO line
 * or a released call-off, sorted by supplier name, then material code.
 * @param {FsInputs} input
 * @returns {FsRow[]}
 */
export function buildFeedstockReconcile(input) {
  /**
   * @typedef {{
   *   supplierId: string;
   *   supplierName: string;
   *   materialCode: string;
   *   materialLabel: string;
   *   uom: string;
   *   poOrdered: number;
   *   poNumbers: Set<string>;
   *   valueOnlyLines: number;
   *   calledOff: number;
   *   callOffNumbers: Set<string>;
   *   asnRequested: number;
   *   asnNumbers: Set<string>;
   * }} Acc
   */
  const groups = /** @type {Map<string, Acc>} */ (new Map());
  /**
   * @param {string} supplierId
   * @param {string} supplierName
   * @param {string} materialCode
   * @param {string} materialLabel
   * @param {string} uom
   * @returns {Acc}
   */
  const accFor = (supplierId, supplierName, materialCode, materialLabel, uom) => {
    const key = pairKey(supplierId, materialCode);
    let acc = groups.get(key);
    if (!acc) {
      acc = {
        supplierId,
        supplierName,
        materialCode,
        materialLabel,
        uom,
        poOrdered: 0,
        poNumbers: new Set(),
        valueOnlyLines: 0,
        calledOff: 0,
        callOffNumbers: new Set(),
        asnRequested: 0,
        asnNumbers: new Set()
      };
      groups.set(key, acc);
    }
    return acc;
  };

  // PO ordered — every line of a PO that still stands.
  for (const po of input.purchaseOrders) {
    if (FEEDSTOCK_PO_EXCLUDED_STATES.includes(po.status)) continue;
    for (const li of po.lineItems) {
      // BL-479 — a rejected line that waits for Procurement, or is closed, is
      // left out of PO ordered; a refusal counts again.
      if (!countsAsSupply(li)) continue;
      const acc = accFor(po.supplierId, po.supplierName, li.materialCode, li.description, li.uom);
      // A value-limit line commits a value, not a quantity (CR-04): `quantity`
      // is 0 there and means "no quantity", so it is counted apart.
      if (li.valueLimit !== undefined) acc.valueOnlyLines += 1;
      // BL-491 — an approved new supplier answer sets the quantity the line stands at.
      else acc.poOrdered += effectiveLineQuantity(li);
      acc.poNumbers.add(po.poNumber);
    }
  }

  // Called off — released call-offs only (drafts, dismissed, rejected count nothing).
  // BL-461b — summed per material from the lines: 2 lines of one material add
  // both lines once; another material has its own row.
  const released = /** @type {Map<string, FsCallOffInput>} */ (new Map());
  for (const c of input.callOffs) {
    if (!isReleased(c)) continue;
    released.set(c.id, c);
    for (const line of callOffLines(c)) {
      const acc = accFor(c.supplierId, c.supplierName, line.materialCode, c.description, c.uom);
      acc.calledOff += line.quantity;
      acc.callOffNumbers.add(c.callOffNumber);
    }
  }

  // ASN requested — shipped ASNs against those call-offs, per material of the
  // call-off's lines.
  for (const a of input.asns) {
    if (!a.callOffId || !SHIPPED_ASN_STATES.includes(a.status)) continue;
    const c = released.get(a.callOffId);
    if (!c) continue;
    for (const materialCode of new Set(callOffLines(c).map((l) => l.materialCode))) {
      const qty = a.lineItems
        .filter((l) => l.materialCode === materialCode)
        .reduce((s, l) => s + l.shippedQty, 0);
      if (qty === 0) continue;
      const acc = groups.get(pairKey(c.supplierId, materialCode));
      if (!acc) continue;
      acc.asnRequested += qty;
      acc.asnNumbers.add(a.asnNumber);
    }
  }

  /** @type {FsRow[]} */
  const rows = [];
  for (const [key, g] of groups) {
    const remainders = feedstockRemainders(g);
    const maxStock = input.maxStock(g.supplierId, g.materialCode);
    rows.push({
      key,
      asOf: input.asOf,
      supplierId: g.supplierId,
      supplierName: g.supplierName,
      materialCode: g.materialCode,
      materialLabel: g.materialLabel,
      uom: g.uom,
      poOrdered: g.poOrdered,
      poNumbers: [...g.poNumbers].sort(),
      valueOnlyLines: g.valueOnlyLines,
      calledOff: g.calledOff,
      callOffNumbers: [...g.callOffNumbers].sort(),
      asnRequested: g.asnRequested,
      asnNumbers: [...g.asnNumbers].sort(),
      ...remainders,
      // PSC-6 BR-03 — the hold figures come from the PO On Hold read model at the
      // service seam (`withHoldColumns`); the rule itself holds no stores.
      da: null,
      daNotCalledOff: null,
      planUsedQty: 0,
      expectedQty: 0,
      expectedFrom: null,
      inGraceQty: 0,
      inGraceUntil: null,
      onHoldQty: 0,
      onHoldSince: null,
      totalOspo: null,
      maxStock,
      maxStockSettable: input.maxStockSettable(g.supplierId, g.materialCode)
    });
  }
  return rows.sort(
    (a, b) =>
      a.supplierName.localeCompare(b.supplierName) || a.materialCode.localeCompare(b.materialCode)
  );
}
