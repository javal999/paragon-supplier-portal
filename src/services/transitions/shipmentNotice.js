// ────────────────────────────────────────────────────────────────────────────
// THE ONE-STEP SHIPMENT NOTICE — UCX-P3 (BL-364), REQ-E09-04 / REQ-E07-04.
//
// "Mark as shipped" is ONE act on the call-off drawer: it sends the dispatch
// notice PTI reads AND opens a draft ASN with the same values, so the supplier
// reports one shipment once (UCX-F10; goal UCX-SG7). The verbs keep their own
// gates (`calloff:dispatch`, `asn:create`, `asn:submit`); this module holds the
// values only, so the drawer and the wizard read one rule (the AR-11 pattern).
//
//   1. THE VALUES COME FROM THE CALL-OFF. The agreement's quantity (the
//      approved deliveries) and the call-off's need date. The wizard used to
//      open a call-off ASN on the PO's OPEN quantity (UCX-F9: an ASN for eight
//      times the call-off), because it seeds every PO line with what is open.
//   2. THE HUB ASSIGNS THE SEQUENCE AT SUBMIT (BL-474): the supplier cannot
//      type or change it. The next number is the highest the supplier has ever
//      used, plus one — cancelled ASNs count, so a number is never used again.
//      A draft carries no number (`nextFreeSequence` is that one rule).
//   3. A DRAFT IS NOT A SHIPMENT. Only a Submitted ASN covers a call-off and
//      only a Submitted one is In Transit; the chase stays open until then
//      (UCX-SG2's at-risk clause).
//
// PURE: no store, no clock. The caller passes every record it reads.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff } from '../data/types' */
import { approvedDeliveries, asnDeliveryId, deliveryBatchesByLine } from './callOffRules';
import { oneRowPerBatch } from './callOffBatches';
import { callOffLines, deliveryLinesOf, deliveryQuantity } from './callOffLines';

/**
 * A sequence number as an integer, or null when it is not one. A non-numeric
 * sequence cannot be counted from.
 * @param {unknown} value
 * @returns {number | null}
 */
const sequenceNumber = (value) => {
  const text = String(value ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

/**
 * BL-474 — the next ZWME021 sequence number the hub assigns for the supplier:
 * the highest numeric sequence its ASNs have ever used, plus one; '1' when none
 * is numbered yet. A cancelled ASN still holds its number, so a number is never
 * used again; a draft carries none and does not count.
 * BL-462c — a several-PO ASN holds one number per PO in `sequences`; every one
 * of them is a used number.
 * @param {readonly (Pick<ASN, 'status' | 'sequence'> & { readonly sequences?: readonly { readonly sequence?: string }[] })[]} asns
 * @returns {string}
 */
export function nextFreeSequence(asns) {
  const used = asns
    .filter((a) => a.status !== 'Draft')
    .flatMap((a) => [a.sequence, ...(a.sequences ?? []).map((s) => s.sequence)])
    .map((s) => sequenceNumber(s))
    .filter(/** @returns {n is number} */ (n) => n !== null);
  return String(used.length > 0 ? Math.max(...used) + 1 : 1);
}

/**
 * The values "Mark as shipped" starts from, read off the call-off: the agreed
 * quantity (the approved deliveries — the accepted confirmation, else the
 * released figure) and the call-off's need date. Never the PO's open quantity
 * (UCX-F9).
 *
 * BL-462a — with a `deliveryId` the values are THAT delivery's quantity and
 * date (`d1`, `d2`, … as `approvedDeliveries` orders them).
 *
 * ⚠️ **AN OVERDUE CALL-OFF CANNOT DEFAULT TO ITS OWN PAST NEED DATE** — the
 * dispatch policy (`CALLOFF_DISPATCH_VALID`) refuses an arrival before the
 * shipped date, so on the sample data the first markable call-offs were
 * refused with `expected arrival is before the shipped date` (found in the
 * browser pass). When the need date is before `notBefore` (the day the goods
 * leave), the default is `notBefore`: legal, visible, and editable like every
 * other [Proposed] default.
 * @param {CallOff} callOff
 * @param {string} [notBefore]  The shipped date the arrival cannot precede.
 * @param {string} [deliveryId]  BL-462a — the delivery this mark is for.
 * @returns {{ quantity: number; expectedArrival: string }}
 */
export function callOffShipment(callOff, notBefore = '', deliveryId) {
  const deliveries = approvedDeliveries(callOff);
  const seq = deliveryId ? Number(deliveryId.replace(/^d/, '')) - 1 : -1;
  const delivery = seq >= 0 ? deliveries[seq] : undefined;
  const needDate = delivery ? delivery.date : callOff.needDate;
  const quantity = delivery
    ? deliveryQuantity(delivery)
    : deliveries.reduce((sum, d) => sum + deliveryQuantity(d), 0);
  return {
    quantity,
    expectedArrival: notBefore !== '' && needDate < notBefore ? notBefore : needDate
  };
}

/**
 * The draft ASN the mark-as-shipped act creates: the call-off's line and
 * quantity and the arrival the supplier confirmed on the first step. It carries
 * no sequence (BL-474 — the hub assigns it at submit); the details the draft
 * still misses (tracking, Surat Jalan, batch) are the wizard's step 2, as the
 * mockup draws them.
 *
 * BL-462a — a mark for one delivery names it (`deliveryId`) and carries that
 * delivery's lines, so each delivery has its own ASN.
 * BL-462b — the draft is filled from the delivery's batch data: one line per
 * open batch with its quantity, batch number, manufacturing date and expiry
 * date. A mark quantity below the batched total is spread over the batches in
 * stored order (the rest stays open on the call-off); above it the last batch
 * carries the difference, so the draft ships what the mark says. Without batch
 * data the lines are the delivery's as before.
 * @param {{
 *   callOff: CallOff;
 *   deliveryId?: string;
 *   shippedDate?: string;
 *   expectedArrival: string;
 *   quantity: number;
 * }} input
 * @returns {{
 *   poReference: string;
 *   callOffId: string;
 *   deliveryId?: string;
 *   shipDate?: string;
 *   eta: string;
 *   lines: {
 *     materialCode: string;
 *     poReference?: string;
 *     shippedQty: number;
 *     batchNumber?: string;
 *     manufacturingDate?: string;
 *     expiryDate?: string;
 *     batchSource?: 'declared' | 'typed';
 *   }[];
 * }}
 */
export function markShippedDraft({ callOff, deliveryId, shippedDate, expectedArrival, quantity }) {
  const line = callOffLines(callOff)[0];
  const deliveries = approvedDeliveries(callOff);
  // A call-off with one delivery names none on its mark; it is the first one.
  const did = deliveryId || (deliveries.length === 1 ? 'd1' : '');
  const seq = did ? Number(did.replace(/^d/, '')) - 1 : -1;
  const delivery = seq >= 0 ? deliveries[seq] : undefined;
  const batches = delivery
    ? oneRowPerBatch((deliveryBatchesByLine(callOff, did) ?? []).flatMap((p) => p.batches))
    : [];
  // BL-462c — a delivery whose lines are on several POs carries the PO of each
  // line; a one-PO delivery stores no line PO (as before).
  const callOffLineList = callOffLines(callOff);
  const poNumberByPoId = new Map(callOffLineList.map((l) => [l.poId, l.poNumber]));
  const deliveryPos = delivery
    ? [
        ...new Set(
          deliveryLinesOf(callOff, delivery)
            .map((l) => poNumberByPoId.get(l.poId) ?? '')
            .filter(Boolean)
        )
      ]
    : [...new Set(callOffLineList.map((l) => l.poNumber).filter(Boolean))];
  const multiPo = deliveryPos.length > 1;
  /** @param {string} poId */
  const poRefFor = (poId) => (multiPo ? poNumberByPoId.get(poId) : undefined);
  /** @type {{ materialCode: string; poReference?: string; shippedQty: number; batchNumber?: string; manufacturingDate?: string; expiryDate?: string; batchSource?: 'declared' | 'typed' }[]} */
  let lines;
  if (delivery && batches.length > 0) {
    const wanted = Number.isFinite(quantity) && quantity > 0 ? quantity : null;
    let left = wanted ?? batches.reduce((sum, b) => sum + b.quantity, 0);
    /** @type {typeof lines} */
    const filled = [];
    for (const b of batches) {
      if (left <= 0) break;
      const take = Math.min(left, b.quantity);
      if (take <= 0) continue;
      const poRef = poRefFor(b.poId);
      filled.push({
        materialCode: b.materialCode,
        ...(poRef ? { poReference: poRef } : {}),
        shippedQty: take,
        batchNumber: b.batchNumber,
        ...(b.manufacturingDate ? { manufacturingDate: b.manufacturingDate } : {}),
        ...(b.expiryDate ? { expiryDate: b.expiryDate } : {}),
        batchSource: b.source
      });
      left -= take;
    }
    if (left > 0 && filled.length > 0) filled[filled.length - 1].shippedQty += left;
    lines = filled;
  } else {
    lines = delivery
      ? deliveryLinesOf(callOff, delivery).map((l, i) => {
          const poRef = poRefFor(l.poId);
          return {
            materialCode: l.materialCode,
            ...(poRef ? { poReference: poRef } : {}),
            shippedQty:
              deliveryLinesOf(callOff, delivery).length === 1 && i === 0 ? quantity : l.quantity
          };
        })
      : [{ materialCode: line?.materialCode ?? '', shippedQty: quantity }];
  }
  const firstPo = lines.find((l) => l.poReference)?.poReference;
  return {
    poReference: firstPo ?? line?.poNumber ?? '',
    callOffId: callOff.id,
    ...(deliveryId ? { deliveryId } : {}),
    ...(shippedDate ? { shipDate: shippedDate } : {}),
    eta: expectedArrival,
    lines
  };
}

/**
 * The open draft ASN for one call-off, or null. While it exists the drawer
 * offers "Complete the delivery details" instead of a second mark — one
 * shipment notice per delivery (UCX-P3).
 * BL-462a — with a `deliveryId`, the draft of THAT delivery (an older draft
 * that names no delivery reads as the first delivery).
 * @param {readonly Pick<ASN, 'asnNumber' | 'callOffId' | 'status' | 'deliveryId'>[]} asns
 * @param {string} callOffId
 * @param {string} [deliveryId]
 * @returns {string | null}
 */
export function draftForCallOff(asns, callOffId, deliveryId) {
  const drafts = asns.filter((a) => a.callOffId === callOffId && a.status === 'Draft');
  if (deliveryId === undefined) return drafts[0]?.asnNumber ?? null;
  return drafts.find((a) => asnDeliveryId(a) === deliveryId)?.asnNumber ?? null;
}
