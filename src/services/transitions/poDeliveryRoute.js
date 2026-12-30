// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — THE TWO ROUTES FROM PO TO ASN (OAG-1).
//
// One shared function returns the route (`poRoute`):
//   · `callOffs` — mrp and directMaterial: the PO gives several ASNs, from its
//     confirmed call-offs.
//   · `single`   — every other document type (one delivery: 1 PO = 1 ASN), and
//     the `deliveryRoute: 'single'` override, which wins.
//   · A PO without a document type is `callOffs` once it has a released
//     call-off, else `single`. It still ACCEPTS its first call-off (points 7
//     and 8 apply only when the type or the override makes a PO single).
//
// The rest of the module are the rules that read the route:
//   · `poRefusesCallOffs` — a typed/overridden one-delivery PO takes no call-off.
//   · `singleDeliveryFinished` — a one-delivery PO is finished from its first
//     goods receipt (also while QC waits; a wholly rejected receipt does not
//     finish it). The rest is not used, and the open quantity is 0 everywhere.
//   · `singleDeliveryNotUsed` — the per-line quantity not used after the receipt.
//   · `singleDeliveryActiveAsn` — the one active ASN that hides Create ASN (a
//     cancelled ASN or one whose receipt PTI rejected as a whole does not count).
//   · `switchToSingleRefusal` — when Procurement may still switch a callOffs PO
//     to one delivery.
//   · `deliveredOnceCallOffReason` — the refusal text a one-delivery PO gives.
//   · `singleDeliveryShortfall` — what a short ASN will leave unused.
//   · `umbrellaRemainingFor` — open PO quantity zeroed for a finished PO.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, PurchaseOrder, PoDocumentType } from '../data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { UmbrellaLine, UmbrellaRemaining } from './callOffRules' */
import { effectiveLineQuantity, isReleased, umbrellaRemaining } from './callOffRules';
import { callOffLines } from './callOffLines';
import { isActiveAsn } from './fulfilmentRules/asn';

/** The document types a PO may carry (BL-475 — the hub's own names). */
/** @type {readonly PoDocumentType[]} */
export const DOCUMENT_TYPES = [
  'mrp',
  'directMaterial',
  'generalGoods',
  'generalService',
  'subcontract',
  'maintenance',
  'asset',
  'project',
  'sparepart',
  'capex',
  'opex'
];

/** The route values. */
/** @typedef {'callOffs' | 'single'} DeliveryRoute */

/** A call-off as the route reads it: its status and its lines (or single fields). */
/** @typedef {Pick<CallOff, 'status'> & import('./callOffLines').CallOffLineSource} RouteCallOff */

/** @param {Pick<PurchaseOrder, 'documentType'>} po */
const isCallOffRouteType = (po) =>
  po.documentType === 'mrp' || po.documentType === 'directMaterial';

/**
 * BL-461b — whether a call-off has a line on this PO. It reads the lines (the
 * single `poId` falls back to the first line through `callOffLines`), so a
 * call-off whose second line covers PO B counts for PO B.
 * @param {RouteCallOff} c
 * @param {string} poId
 * @returns {boolean}
 */
const coversPo = (c, poId) => callOffLines(c).some((l) => l.poId === poId);

/**
 * The PO's route: `callOffs` or `single`.
 * @param {Pick<PurchaseOrder, 'id' | 'documentType' | 'deliveryRoute'> | null | undefined} po
 * @param {readonly RouteCallOff[]} [callOffs]
 * @returns {DeliveryRoute}
 */
export function poRoute(po, callOffs = []) {
  if (!po) return 'single';
  if (po.deliveryRoute === 'single') return 'single';
  if (po.documentType !== undefined) {
    return isCallOffRouteType(po) ? 'callOffs' : 'single';
  }
  return callOffs.some((c) => coversPo(c, po.id) && isReleased(c)) ? 'callOffs' : 'single';
}

/**
 * Whether the type or the override makes this a one-delivery PO that takes no
 * call-off. A PO without a type returns false: it accepts its first call-off.
 * @param {Pick<PurchaseOrder, 'documentType' | 'deliveryRoute'> | null | undefined} po
 * @returns {boolean}
 */
export function poRefusesCallOffs(po) {
  if (!po) return false;
  if (po.deliveryRoute === 'single') return true;
  return po.documentType !== undefined && !isCallOffRouteType(po);
}

/**
 * Why a call-off may not be placed on this PO, naming the PO, or null.
 * @param {Pick<PurchaseOrder, 'poNumber' | 'documentType' | 'deliveryRoute'> | null | undefined} po
 * @returns {string | null}
 */
export function deliveredOnceCallOffReason(po) {
  if (!po || !poRefusesCallOffs(po)) return null;
  return `ONE_DELIVERY: PO ${po.poNumber} is delivered once, with 1 ASN — no call-off can be placed on it`;
}

/** Why Procurement may not switch this PO to one delivery, or null. */
/** @typedef {'notFound' | 'alreadySingle' | 'notSwitchable' | 'callOffsReleased' | 'draftOpen'} SwitchToSingleRefusal */

/**
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute'> | null | undefined} po
 * @param {readonly RouteCallOff[]} [callOffs]
 * @returns {SwitchToSingleRefusal | null}
 */
export function switchToSingleRefusal(po, callOffs = []) {
  if (!po) return 'notFound';
  if (po.deliveryRoute === 'single') return 'alreadySingle';
  if (!isCallOffRouteType(po)) return 'notSwitchable';
  if (callOffs.some((c) => coversPo(c, po.id) && (isReleased(c) || c.status === 'Draft'))) {
    const released = callOffs.some((c) => coversPo(c, po.id) && isReleased(c));
    return released ? 'callOffsReleased' : 'draftOpen';
  }
  return null;
}

/** @typedef {Pick<GoodsReceipt, 'poNumber' | 'status'>} RouteReceipt */
/** @typedef {Pick<GoodsReceipt, 'poNumber' | 'status' | 'inspectionResults'>} NotUsedReceipt */
/** @typedef {Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'status'>} ActiveReceipt */

/**
 * A one-delivery PO is finished from its first goods receipt: a receipt that
 * still waits for QC counts; a receipt PTI rejected as a whole (status
 * `Rejected`) does not. A route `callOffs` PO is never finished this way.
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute'>} po
 * @param {readonly RouteCallOff[]} [callOffs]
 * @param {readonly RouteReceipt[]} [receipts]
 * @returns {boolean}
 */
export function singleDeliveryFinished(po, callOffs = [], receipts = []) {
  if (!po || poRoute(po, callOffs) !== 'single') return false;
  return receipts.some((gr) => gr.poNumber === po.poNumber && gr.status !== 'Rejected');
}

/**
 * One line's not-used quantity for a finished one-delivery PO: ordered less the
 * quantity received on the receipts that count (not wholly rejected). A line
 * that was not in the delivery is wholly not used.
 * @typedef {{
 *   readonly lineId: string;
 *   readonly materialCode: string;
 *   readonly description: string;
 *   readonly uom: string;
 *   readonly ordered: number;
 *   readonly received: number;
 *   readonly notUsed: number;
 * }} NotUsedLine
 */

/**
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute' | 'lineItems'>} po
 * @param {readonly RouteCallOff[]} [callOffs]
 * @param {readonly NotUsedReceipt[]} [receipts]
 * @returns {NotUsedLine[]}
 */
export function singleDeliveryNotUsed(po, callOffs = [], receipts = []) {
  if (!singleDeliveryFinished(po, callOffs, receipts)) return [];
  const counting = receipts.filter((gr) => gr.poNumber === po.poNumber && gr.status !== 'Rejected');
  return po.lineItems.map((li) => {
    const received = counting.reduce((sum, gr) => {
      const lines = Array.isArray(gr.inspectionResults) ? gr.inspectionResults : [];
      return (
        sum +
        lines
          .filter((r) => r.materialCode === li.materialCode)
          .reduce((s, r) => s + (Number.isFinite(r.qtyReceived) ? r.qtyReceived : 0), 0)
      );
    }, 0);
    return {
      lineId: li.id,
      materialCode: li.materialCode,
      description: li.description,
      uom: li.uom,
      // BL-491 — the approved new supplier answer is the quantity the line stands at.
      ordered: effectiveLineQuantity(li),
      received,
      notUsed: Math.max(0, effectiveLineQuantity(li) - received)
    };
  });
}

/**
 * Whether an ASN could be the delivery of this PO: at least one of its lines
 * names a material the PO carries, or it carries no lines yet. A fixture ASN
 * shipping a material the PO never ordered is not this PO's active ASN.
 * @param {Pick<PurchaseOrder, 'lineItems'>} po
 * @param {Pick<ASN, 'lineItems'>} asn
 * @returns {boolean}
 */
const asnNamesPoMaterial = (po, asn) => {
  const items = Array.isArray(asn.lineItems) ? asn.lineItems : [];
  if (items.length === 0) return true;
  const codes = new Set(po.lineItems.map((li) => li.materialCode));
  return items.some((li) => codes.has(li.materialCode));
};

/**
 * The active ASN on a one-delivery PO that blocks a new one, or null. A
 * cancelled ASN does not count; neither does an ASN whose receipt PTI rejected
 * as a whole (the supplier can send the goods again).
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute' | 'lineItems'>} po
 * @param {readonly RouteCallOff[]} [callOffs]
 * @param {readonly Pick<ASN, 'asnNumber' | 'poReference' | 'status' | 'lineItems'>[]} [asns]
 * @param {readonly ActiveReceipt[]} [receipts]
 * @returns {Pick<ASN, 'asnNumber' | 'poReference' | 'status' | 'lineItems'> | null}
 */
export function singleDeliveryActiveAsn(po, callOffs = [], asns = [], receipts = []) {
  if (!po || poRoute(po, callOffs) !== 'single') return null;
  const rejectedAsns = new Set(
    receipts
      .filter((gr) => gr.poNumber === po.poNumber && gr.status === 'Rejected' && gr.asnNumber)
      .map((gr) => gr.asnNumber)
  );
  return (
    asns.find(
      (a) =>
        a.poReference === po.poNumber &&
        isActiveAsn(a) &&
        asnNamesPoMaterial(po, a) &&
        !rejectedAsns.has(a.asnNumber)
    ) ?? null
  );
}

/**
 * What a short ASN leaves unused on a one-delivery PO: ordered less the
 * quantity this ASN ships, per PO line. Empty for any other route.
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly description: string;
 *   readonly uom: string;
 *   readonly ordered: number;
 *   readonly shipped: number;
 *   readonly notUsed: number;
 * }} ShortfallLine
 */

/**
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute' | 'lineItems'> | undefined} po
 * @param {readonly RouteCallOff[]} [callOffs]
 * @param {readonly { readonly materialCode: string; readonly shippedQty?: number }[]} [lines]
 * @returns {ShortfallLine[]}
 */
export function singleDeliveryShortfall(po, callOffs = [], lines = []) {
  if (!po || poRoute(po, callOffs) !== 'single') return [];
  return po.lineItems.flatMap((li) => {
    const shipped = lines
      .filter((l) => l.materialCode === li.materialCode)
      .reduce((s, l) => s + (Number.isFinite(l.shippedQty) ? Number(l.shippedQty) : 0), 0);
    const notUsed = Math.max(0, effectiveLineQuantity(li) - shipped);
    return notUsed > 0
      ? [
          {
            materialCode: li.materialCode,
            description: li.description,
            uom: li.uom,
            // BL-491 — the approved new supplier answer is the quantity the line stands at.
            ordered: effectiveLineQuantity(li),
            shipped,
            notUsed
          }
        ]
      : [];
  });
}

/**
 * `umbrellaRemaining`, with the open quantity of a finished one-delivery PO
 * read as 0 (all its lines; the rest is not used).
 * @param {Pick<PurchaseOrder, 'id' | 'poNumber' | 'documentType' | 'deliveryRoute'>} po
 * @param {UmbrellaLine} line
 * @param {readonly CallOff[]} callOffs
 * @param {readonly RouteReceipt[]} [receipts]
 * @param {string} [excludeId]
 * @returns {UmbrellaRemaining}
 */
export function umbrellaRemainingFor(po, line, callOffs, receipts = [], excludeId) {
  const remaining = umbrellaRemaining(line, callOffs, excludeId);
  if (!singleDeliveryFinished(po, callOffs, receipts)) return remaining;
  return remaining.basis === 'quantity'
    ? { ...remaining, remainingQty: 0 }
    : { ...remaining, remainingValue: 0 };
}
