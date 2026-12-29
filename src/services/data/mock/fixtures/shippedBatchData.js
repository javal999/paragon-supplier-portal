// ────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — the batch data a sample call-off keeps for the ASN that
// already shipped. One batch per ASN line, linked to that ASN (`asnNumber`),
// so the delivery stays shipped/received and the planner reads the batch that
// left. Typed: the sample lots are not in a declared stock record.
// ────────────────────────────────────────────────────────────────────────────

import { callOffLines } from '../../../transitions/callOffLines';
/** @import { ASN, CallOff, CallOffBatch } from '../../types' */

/**
 * @param {CallOff} callOff
 * @param {ASN} asn
 * @param {{ manufacturingDate: string; expiryDate: string }} dates
 * @returns {CallOff}
 */
export function withShippedBatchData(callOff, asn, { manufacturingDate, expiryDate }) {
  const lines = callOffLines(callOff);
  const deliveryId = asn.deliveryId ?? 'd1';
  /** @type {CallOffBatch[]} */
  const batches = asn.lineItems.flatMap((li) => {
    const line = lines.find((l) => l.materialCode === li.materialCode) ?? lines[0];
    if (!line || !Number.isFinite(li.shippedQty) || li.shippedQty <= 0) return [];
    return [
      {
        deliveryId,
        poId: line.poId,
        poLineId: line.poLineId,
        materialCode: line.materialCode,
        batchNumber: (li.lotNumber ?? '').trim() || `LOT-${asn.asnNumber}`,
        manufacturingDate,
        expiryDate,
        quantity: li.shippedQty,
        source: 'typed',
        asnNumber: asn.asnNumber
      }
    ];
  });
  return { ...callOff, batches };
}
