// ────────────────────────────────────────────────────────────────────────────
// BL-462b (CLO-4 BR-04, task 13B) — the batch change on an ASN against the
// call-off's batch data. PURE: the ASN form and the ASN policy hook call the
// one function (`asnBatchChanges`), so the screen and the verb cannot disagree
// (AR-11).
//
// A batch on the ASN pairs with a stored batch of the same material: by batch
// number first, then — for a batch the batch data does not have — by stored
// order, so the stored batch it replaces is the old batch. The old batch is
// ALWAYS read from the stored batch data, never from the payload.
//
// A pair is a change when the BATCH NUMBER differs: the supplier ships another
// batch than the batch data declared. The same batch with an edited
// manufacturing date, expiry date or a lower quantity is not a changed batch
// (a lower quantity is a short shipment; the rest stays open on the call-off,
// CLO-4 BR-03 amended 2026-12-28), and a date the ASN leaves blank is taken
// from the stored batch of the same number.
// ────────────────────────────────────────────────────────────────────────────

/** @import { AsnBatchChange, AsnBatchSnapshot, CallOffBatch } from '../data/types' */
import { oneRowPerBatch } from './callOffBatches';

/**
 * One ASN line as this rule reads it.
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly lotNumber?: string;
 *   readonly manufacturingDate?: string;
 *   readonly expiryDate?: string;
 *   readonly batchChangeReason?: string;
 * }} AsnBatchLineRef
 */

/** One stored batch as this rule reads it. */
/**
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly batchNumber: string;
 *   readonly manufacturingDate?: string;
 *   readonly expiryDate?: string;
 * }} StoredBatchRef
 */

/**
 * A change found on a line, with the index of the line it was found on (the
 * index in the `lines` array handed in, so the form can name the row).
 * @typedef {AsnBatchChange & { readonly lineIndex: number }} IndexedBatchChange
 */

/** @param {unknown} v @returns {string} */
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Snapshot a batch's identity fields, trimmed; absent dates stay absent.
 * @param {string} batchNumber
 * @param {string} manufacturingDate
 * @param {string} expiryDate
 * @returns {AsnBatchSnapshot}
 */
const snapshot = (batchNumber, manufacturingDate, expiryDate) => ({
  batchNumber: batchNumber.trim(),
  ...(manufacturingDate ? { manufacturingDate } : {}),
  ...(expiryDate ? { expiryDate } : {})
});

/**
 * Whether two batch snapshots name the same batch (number and dates).
 * @param {AsnBatchSnapshot} a
 * @param {AsnBatchSnapshot} b
 * @returns {boolean}
 */
export const sameBatch = (a, b) =>
  a.batchNumber === b.batchNumber &&
  (a.manufacturingDate ?? '') === (b.manufacturingDate ?? '') &&
  (a.expiryDate ?? '') === (b.expiryDate ?? '');

/**
 * A batch's text as the refusal names it: the number, and the dates it carries.
 * @param {AsnBatchSnapshot} b
 * @returns {string}
 */
export const batchLabel = (b) => {
  const dates = [
    b.manufacturingDate ? `made ${b.manufacturingDate}` : '',
    b.expiryDate ? `expires ${b.expiryDate}` : ''
  ].filter(Boolean);
  return dates.length > 0 ? `${b.batchNumber} (${dates.join(', ')})` : b.batchNumber;
};

/**
 * Fill a line's missing manufacturing and expiry date from the stored batch of
 * the same material and batch number (a payload that never carried the date is
 * not a change; the batch data's date is the batch's date). A line naming a
 * batch the batch data does not have is left as it is.
 * @template {{ readonly materialCode: string; readonly lotNumber?: string; readonly manufacturingDate?: string; readonly expiryDate?: string }} T
 * @param {readonly T[]} lines
 * @param {readonly StoredBatchRef[]} storedBatches
 * @returns {T[]}
 */
export function inheritBatchDates(lines, storedBatches) {
  return lines.map((line) => {
    const lot = text(line.lotNumber);
    if (lot === '') return line;
    const stored = storedBatches.find(
      (b) => b.materialCode === line.materialCode && text(b.batchNumber) === lot
    );
    if (!stored) return line;
    const mfg = text(line.manufacturingDate);
    const expiry = text(line.expiryDate);
    const nextMfg = mfg || text(stored.manufacturingDate);
    const nextExpiry = expiry || text(stored.expiryDate);
    if (nextMfg === mfg && nextExpiry === expiry) return line;
    return {
      ...line,
      ...(nextMfg ? { manufacturingDate: nextMfg } : {}),
      ...(nextExpiry ? { expiryDate: nextExpiry } : {})
    };
  });
}

/**
 * The reason given for a changed batch: on the line itself, else a reason
 * already recorded on the draft for the same change (so a submission that does
 * not send the line again keeps the reason given when the draft was made).
 * @param {AsnBatchLineRef} line
 * @param {readonly AsnBatchChange[]} recorded
 * @param {string} materialCode
 * @param {AsnBatchSnapshot | null} oldBatch
 * @param {AsnBatchSnapshot} newBatch
 * @returns {string}
 */
function reasonFor(line, recorded, materialCode, oldBatch, newBatch) {
  const own = text(line.batchChangeReason);
  if (own !== '') return own;
  const prior = recorded.find(
    (c) =>
      c.materialCode === materialCode &&
      sameBatch(c.newBatch, newBatch) &&
      ((c.oldBatch === null && oldBatch === null) ||
        (c.oldBatch !== null && oldBatch !== null && sameBatch(c.oldBatch, oldBatch)))
  );
  return prior ? text(prior.reason) : '';
}

/**
 * The batch changes an ASN's lines make against the stored batch data of its
 * delivery, and the changes that have no reason yet. One function for the form
 * and the command layer.
 *
 * Pairing, per material: an ASN line pairs with the stored batch of the same
 * batch number first; a line left over pairs with the next unpaired stored
 * batch of that material in stored order (the batch it replaces is the old
 * batch). A line with a blank batch number is not a batch yet and is skipped.
 * A line with no stored batch left is a change with no old batch. A pair is a
 * change when the batch number differs.
 *
 * @param {readonly AsnBatchLineRef[]} lines
 * @param {readonly StoredBatchRef[]} storedBatches  The open batch data of the delivery, in stored order.
 * @param {readonly AsnBatchChange[]} [recorded]  Reasons already recorded on the draft.
 * @returns {{ changes: IndexedBatchChange[]; missingReason: IndexedBatchChange[] }}
 */
export function asnBatchChanges(lines, storedBatches, recorded = []) {
  const effective = inheritBatchDates(lines, storedBatches);
  /** @type {Set<number>} */
  const used = new Set();
  /** @type {Map<number, number>} */
  const paired = new Map();
  const indexed = effective
    .map((line, index) => ({ line, index, lot: text(line.lotNumber) }))
    .filter((x) => x.lot !== '');
  // 1) the same batch number (same material) first.
  for (const x of indexed) {
    const j = storedBatches.findIndex(
      (b, k) =>
        !used.has(k) && b.materialCode === x.line.materialCode && text(b.batchNumber) === x.lot
    );
    if (j >= 0) {
      used.add(j);
      paired.set(x.index, j);
    }
  }
  // 2) what is left pairs with the next unpaired stored batch of its material.
  for (const x of indexed) {
    if (paired.has(x.index)) continue;
    const j = storedBatches.findIndex(
      (b, k) => !used.has(k) && b.materialCode === x.line.materialCode
    );
    if (j >= 0) {
      used.add(j);
      paired.set(x.index, j);
    }
  }
  /** @type {IndexedBatchChange[]} */
  const changes = [];
  for (const x of indexed) {
    const newBatch = snapshot(x.lot, text(x.line.manufacturingDate), text(x.line.expiryDate));
    const j = paired.get(x.index);
    if (j === undefined) {
      const reason = reasonFor(x.line, recorded, x.line.materialCode, null, newBatch);
      changes.push({
        lineIndex: x.index,
        materialCode: x.line.materialCode,
        oldBatch: null,
        newBatch,
        reason
      });
      continue;
    }
    const stored = storedBatches[j];
    const oldBatch = snapshot(
      text(stored.batchNumber),
      text(stored.manufacturingDate),
      text(stored.expiryDate)
    );
    // A changed batch is another batch number; the same batch with another
    // date or quantity is the same batch.
    if (oldBatch.batchNumber === newBatch.batchNumber) continue;
    const reason = reasonFor(x.line, recorded, x.line.materialCode, oldBatch, newBatch);
    changes.push({
      lineIndex: x.index,
      materialCode: x.line.materialCode,
      oldBatch,
      newBatch,
      reason
    });
  }
  return { changes, missingReason: changes.filter((c) => c.reason === '') };
}

/**
 * The command-layer text of a changed batch without a reason.
 * @param {IndexedBatchChange} change
 * @returns {string}
 */
export function batchChangeRefusalMessage(change) {
  const from = change.oldBatch ? batchLabel(change.oldBatch) : 'no stored batch';
  return `BATCH_CHANGE_REASON_REQUIRED: line ${change.lineIndex + 1} (${change.materialCode}) changes batch ${from} to ${batchLabel(change.newBatch)} — give a reason`;
}

/**
 * The merged ASN lines carrying the reason each entered line gave for its
 * changed batch (an entered line is matched to the merged line it produced by
 * material and batch number). The reason is read from the entered line, never
 * from a stored field.
 * @template {{ readonly materialCode: string; readonly lotNumber?: string }} T
 * @param {readonly T[]} lines
 * @param {readonly { readonly materialCode: string; readonly batchNumber?: string; readonly batchChangeReason?: string }[]} entered
 * @returns {(T & { readonly batchChangeReason?: string })[]}
 */
export function batchReasonsOnLines(lines, entered) {
  return lines.map((line) => {
    const lot = text(line.lotNumber);
    if (lot === '') return line;
    const e = entered.find(
      (x) => x.materialCode === line.materialCode && text(x.batchNumber) === lot
    );
    const reason = e ? text(e.batchChangeReason) : '';
    return reason === '' ? line : { ...line, batchChangeReason: reason };
  });
}

/**
 * The stored batch fields a call-off batch carries, narrowed to what the
 * change rule compares and the shipped slice takes. One batch number is one
 * batch, also when 2 lines of the delivery (same material) carry it.
 * @param {readonly CallOffBatch[]} batches
 * @returns {StoredBatchRef[]}
 */
export const storedBatchRefs = (batches) =>
  oneRowPerBatch(batches).map((b) => ({
    materialCode: b.materialCode,
    batchNumber: b.batchNumber,
    ...(b.manufacturingDate ? { manufacturingDate: b.manufacturingDate } : {}),
    ...(b.expiryDate ? { expiryDate: b.expiryDate } : {})
  }));
