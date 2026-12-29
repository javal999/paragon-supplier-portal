// ────────────────────────────────────────────────────────────────────────────
// BL-463b (CLO-4, task 12B) — the batch data between a call-off delivery's
// confirmation and its ASN. PURE: every input is handed in.
//
// A call-off has 1 or more deliveries; batch data belongs to ONE delivery and
// to ONE line of it. Two lines of a delivery can carry the same material, so
// the line key is poId + poLineId, never the material code.
//
// A batch is OPEN (still to ship, editable) while it carries no `asnNumber`.
// When an ASN is submitted its delivery's open batches are linked to it
// (`asnNumber`), so they do not count for the rest after a short shipment; when
// that ASN is cancelled the link is cleared and the batch data is in use again.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CallOff, CallOffBatch, CallOffDelivery, CallOffDeliveryLine } from '../data/types' */
/** @import { CallOffLineSource } from './callOffLines' */
import { callOffLines, deliveryLinesOf } from './callOffLines';

/** A call-off's stored batches plus the fields that read its lines. */
/** @typedef {Pick<CallOff, 'batches'> & CallOffLineSource} BatchSource */
import { shelfLifeRuleFor } from './fulfilmentConfig';
import { isCalendarDate } from './fulfilmentRules/shared';

/**
 * The key of a delivery line: its PO and PO line.
 * @param {Pick<CallOffDeliveryLine, 'poId' | 'poLineId'>} line
 * @returns {string}
 */
export const batchLineKey = (line) => `${line.poId}|${line.poLineId}`;

/**
 * One batch's own line key.
 * @param {Pick<CallOffBatch, 'poId' | 'poLineId'>} batch
 * @returns {string}
 */
const batchKey = (batch) => batchLineKey(batch);

/**
 * The quantity a set of batches carries (0 for anything not a finite number).
 * @param {readonly Pick<CallOffBatch, 'quantity'>[]} batches
 * @returns {number}
 */
export const batchQty = (batches) =>
  batches.reduce((sum, b) => sum + (Number.isFinite(b.quantity) ? b.quantity : 0), 0);

/**
 * Every stored batch of one delivery (open and shipped), in stored order.
 * @param {BatchSource} callOff
 * @param {string} deliveryId
 * @returns {readonly CallOffBatch[]}
 */
export const deliveryBatches = (callOff, deliveryId) =>
  (callOff.batches ?? []).filter((b) => b.deliveryId === deliveryId);

/**
 * The open (not yet shipped) batches of one delivery: the ones the supplier can
 * still change and the next ASN will carry.
 * @param {BatchSource} callOff
 * @param {string} deliveryId
 * @returns {readonly CallOffBatch[]}
 */
export const openBatches = (callOff, deliveryId) =>
  deliveryBatches(callOff, deliveryId).filter((b) => !b.asnNumber);

/**
 * BL-462c — the PO number of a batch's PO (`poId` → `poNumber` through the
 * call-off's lines). One place, so batch pairing can compare a stored batch
 * with an ASN line (whose PO is `poReference`).
 * @param {import('./callOffLines').CallOffLineSource} callOff
 * @returns {(poId: string) => string | undefined}
 */
export function poNumberOf(callOff) {
  const map = new Map(callOffLines(callOff).map((l) => [l.poId, l.poNumber]));
  return (poId) => map.get(poId);
}

/**
 * BL-462b — the batches an ASN is filled from: one row per material and batch
 * number, with the quantities added. The same batch can be stored twice, for 2
 * lines of a delivery with the same material, and an ASN names a batch once.
 * BL-462c — the same material and batch number on 2 POs stay 2 rows: the PO
 * (`poId`) is part of the key.
 * @param {readonly CallOffBatch[]} batches
 * @returns {CallOffBatch[]}
 */
export function oneRowPerBatch(batches) {
  /** @type {CallOffBatch[]} */
  const out = [];
  for (const b of batches) {
    const i = out.findIndex(
      (o) =>
        (o.poId ?? '') === (b.poId ?? '') &&
        o.materialCode === b.materialCode &&
        o.batchNumber.trim() === b.batchNumber.trim()
    );
    if (i >= 0) out[i] = { ...out[i], quantity: out[i].quantity + b.quantity };
    else out.push(b);
  }
  return out;
}

/**
 * One line of a delivery with its batch position.
 * `batches`:  Every stored batch of the line (open and shipped).
 * `open`:  The open batches of the line.
 * `left`:  What already left on submitted ASNs: the quantity of the line's batches carrying `asnNumber`.
 * `remaining`:  The line quantity less what left (never below 0): what batch data still has to cover.
 * `batched`:  The open batch quantity of the line.
 * `missing`:  `remaining` less `batched` (never below 0): the shortfall the planner sees.
 *
 * @typedef {{
 *   readonly key: string;
 *   readonly line: CallOffDeliveryLine;
 *   readonly batches: readonly CallOffBatch[];
 *   readonly open: readonly CallOffBatch[];
 *   readonly left: number;
 *   readonly remaining: number;
 *   readonly batched: number;
 *   readonly missing: number;
 * }} BatchLinePosition
 */

/**
 * The batch position of every line of one delivery, in delivery-line order.
 * @param {BatchSource} callOff
 * @param {CallOffDelivery} delivery
 * @param {string} deliveryId
 * @returns {BatchLinePosition[]}
 */
export function batchLinesOf(callOff, delivery, deliveryId) {
  return deliveryLinesOf(callOff, delivery).map((line) => batchLineOf(callOff, line, deliveryId));
}

/**
 * One delivery line's batch position.
 * @param {BatchSource} callOff
 * @param {CallOffDeliveryLine} line
 * @param {string} deliveryId
 * @returns {BatchLinePosition}
 */
function batchLineOf(callOff, line, deliveryId) {
  const key = batchLineKey(line);
  const batches = deliveryBatches(callOff, deliveryId).filter((b) => batchKey(b) === key);
  const open = batches.filter((b) => !b.asnNumber);
  const left = batchQty(batches.filter((b) => b.asnNumber));
  const remaining = Math.max(0, line.quantity - left);
  const batched = batchQty(open);
  return {
    key,
    line,
    batches,
    open,
    left,
    remaining,
    batched,
    missing: Math.max(0, remaining - batched)
  };
}

/**
 * Whether a delivery has batch data for every line it still has to ship: at
 * least one open batch on each. The quantity may be lower than the line's (a
 * partial batch is saved as the lower quantity). When the planner lowers the
 * delivery below its batches, the data no longer fits and has to be changed.
 * @param {BatchSource} callOff
 * @param {CallOffDelivery} delivery
 * @param {string} deliveryId
 * @returns {boolean}
 */
export function deliveryHasBatchData(callOff, delivery, deliveryId) {
  const toShip = batchLinesOf(callOff, delivery, deliveryId).filter((p) => p.remaining > 0);
  return toShip.length > 0 && toShip.every((p) => p.open.length > 0 && p.batched <= p.remaining);
}

/**
 * A shipped slice's batch fields: the ASN's batch when the ASN changed it,
 * the stored batch's own otherwise.
 * @typedef {{
 *   readonly batchNumber: string;
 *   readonly manufacturingDate?: string;
 *   readonly expiryDate?: string;
 *   readonly source: 'declared' | 'typed';
 * }} BatchSliceLabel
 */

/**
 * @param {BatchSliceLabel} a
 * @param {BatchSliceLabel} b
 * @returns {boolean}
 */
const sameSliceLabel = (a, b) =>
  a.batchNumber === b.batchNumber &&
  (a.manufacturingDate ?? '') === (b.manufacturingDate ?? '') &&
  (a.expiryDate ?? '') === (b.expiryDate ?? '') &&
  a.source === b.source;

/**
 * The batches of a call-off after an ASN of one delivery is submitted: the
 * quantity the ASN ships leaves with it, the rest of a batch stays open. The
 * ASN names materials, not PO lines, so its quantity is taken from the open
 * batches of that material: the batch the ASN names first, then in stored
 * order. When the ASN ships more than was batched, its last batch carries the
 * difference, so what left always equals what the ASN shipped.
 *
 * BL-462b — a batch the ASN changed against the stored batch data (a new
 * batch number, with a reason on the ASN) ships under the ASN's batch number
 * and dates: the shipped slice takes the ASN's batch fields, so the call-off
 * shows what left. A batch the ASN kept keeps its stored number and dates (a
 * date the ASN gives for the same number replaces the stored one). On cancel
 * `batchesBackFrom` clears the link, and the batch data is filled again from
 * those same values (AC-4).
 * @param {readonly CallOffBatch[]} batches
 * @param {string} deliveryId
 * @param {{ readonly asnNumber: string; readonly poReference?: string; readonly lineItems: readonly { readonly materialCode: string; readonly shippedQty: number; readonly lotNumber?: string; readonly manufacturingDate?: string; readonly expiryDate?: string; readonly batchSource?: 'declared' | 'typed'; readonly poReference?: string }[] }} asn
 * @param {(poId: string) => string | undefined} [poNumberOf] BL-462c — the PO number of a batch's PO; with it, pairing is per PO as well as per material and batch number.
 * @returns {CallOffBatch[]}
 */
export function batchesShippedOn(batches, deliveryId, asn, poNumberOf) {
  /** @type {Map<number, { quantity: number; label: BatchSliceLabel }[]>} */
  const slices = new Map();
  /** @param {number} i */
  const takenQty = (i) => (slices.get(i) ?? []).reduce((sum, s) => sum + s.quantity, 0);
  /** @param {{ readonly poReference?: string }} item */
  const linePo = (item) =>
    poNumberOf === undefined ? '' : (item.poReference ?? asn.poReference ?? '').trim();
  /** @param {CallOffBatch} b */
  const batchPo = (b) =>
    poNumberOf === undefined ? '' : String(poNumberOf(b.poId) ?? b.poId ?? '').trim();
  /** @param {string} materialCode @param {{ readonly poReference?: string }} item */
  const openFor = (materialCode, item) =>
    batches
      .map((_b, i) => i)
      .filter(
        (i) =>
          batches[i].deliveryId === deliveryId &&
          !batches[i].asnNumber &&
          batches[i].materialCode === materialCode &&
          (poNumberOf === undefined || batchPo(batches[i]) === linePo(item))
      );
  /** @param {{ readonly materialCode: string; readonly lotNumber?: string; readonly poReference?: string }} item */
  const namesStored = (item) => {
    const lot = (item.lotNumber ?? '').trim();
    return (
      lot !== '' &&
      openFor(item.materialCode, item).some((i) => batches[i].batchNumber.trim() === lot)
    );
  };
  // A line that names a stored batch takes it first, whatever the line order,
  // so a changed batch only takes what no other line of the ASN names.
  const items = [
    ...asn.lineItems.filter(namesStored),
    ...asn.lineItems.filter((item) => !namesStored(item))
  ];
  for (const item of items) {
    let need = Number.isFinite(item.shippedQty) ? Math.max(0, item.shippedQty) : 0;
    if (need <= 0) continue;
    const lot = (item.lotNumber ?? '').trim();
    const mine = openFor(item.materialCode, item);
    // A batch number the stored data does not have for this material (and PO)
    // is the changed batch: the slices it takes ship under the ASN's fields.
    const changed = lot !== '' && !mine.some((i) => batches[i].batchNumber.trim() === lot);
    const ordered = [
      ...mine.filter((i) => lot !== '' && batches[i].batchNumber.trim() === lot),
      ...mine.filter((i) => lot === '' || batches[i].batchNumber.trim() !== lot)
    ];
    /** @param {number} i @returns {BatchSliceLabel} */
    const labelFor = (i) => {
      const b = batches[i];
      if (lot === '') {
        return {
          batchNumber: b.batchNumber,
          ...(b.manufacturingDate ? { manufacturingDate: b.manufacturingDate } : {}),
          ...(b.expiryDate ? { expiryDate: b.expiryDate } : {}),
          source: b.source
        };
      }
      if (changed) {
        return {
          batchNumber: lot,
          ...(item.manufacturingDate ? { manufacturingDate: item.manufacturingDate } : {}),
          ...(item.expiryDate ? { expiryDate: item.expiryDate } : {}),
          source: item.batchSource ?? b.source
        };
      }
      if (b.batchNumber.trim() !== lot) {
        return {
          batchNumber: b.batchNumber,
          ...(b.manufacturingDate ? { manufacturingDate: b.manufacturingDate } : {}),
          ...(b.expiryDate ? { expiryDate: b.expiryDate } : {}),
          source: b.source
        };
      }
      const mfg = item.manufacturingDate || b.manufacturingDate;
      const expiry = item.expiryDate || b.expiryDate;
      return {
        batchNumber: b.batchNumber,
        ...(mfg ? { manufacturingDate: mfg } : {}),
        ...(expiry ? { expiryDate: expiry } : {}),
        source: item.batchSource ?? b.source
      };
    };
    /** @param {number} i @param {number} quantity */
    const take = (i, quantity) => {
      const list = slices.get(i) ?? [];
      const label = labelFor(i);
      const prev = list[list.length - 1];
      if (prev && sameSliceLabel(prev.label, label)) prev.quantity += quantity;
      else list.push({ quantity, label });
      slices.set(i, list);
    };
    /** @type {number | null} */
    let last = null;
    for (const i of ordered) {
      const room = batches[i].quantity - takenQty(i);
      const qty = Math.min(need, Math.max(0, room));
      if (qty <= 0) continue;
      take(i, qty);
      need -= qty;
      last = i;
    }
    if (need > 0 && last !== null) take(last, need);
  }
  return batches.flatMap((b, i) => {
    const list = slices.get(i);
    if (!list || list.length === 0) return [b];
    const shippedTotal = list.reduce((sum, s) => sum + s.quantity, 0);
    const shipped = list.map(({ quantity, label }) => {
      const {
        batchNumber: _batchNumber,
        manufacturingDate: _manufacturingDate,
        expiryDate: _expiryDate,
        source: _source,
        ...rest
      } = b;
      return {
        ...rest,
        batchNumber: label.batchNumber,
        // A changed batch with no date keeps none: the old batch's date is not its own.
        ...(label.manufacturingDate ? { manufacturingDate: label.manufacturingDate } : {}),
        ...(label.expiryDate ? { expiryDate: label.expiryDate } : {}),
        source: label.source,
        quantity,
        asnNumber: asn.asnNumber
      };
    });
    const remainder = b.quantity - shippedTotal;
    return remainder > 0 ? [...shipped, { ...b, quantity: remainder }] : shipped;
  });
}

/**
 * The batches of a call-off after an ASN is cancelled: what left on it is open
 * again. A part that was split off at the shipment joins its batch again.
 * @param {readonly CallOffBatch[]} batches
 * @param {string} asnNumber
 * @returns {CallOffBatch[]}
 */
export function batchesBackFrom(batches, asnNumber) {
  /** @type {CallOffBatch[]} */
  const out = [];
  for (const b of batches) {
    const { asnNumber: left, ...open } = b;
    /** @type {CallOffBatch} */
    const next = left === asnNumber ? open : b;
    const i = next.asnNumber
      ? -1
      : out.findIndex(
          (o) =>
            !o.asnNumber &&
            o.deliveryId === next.deliveryId &&
            batchKey(o) === batchKey(next) &&
            o.batchNumber === next.batchNumber &&
            o.manufacturingDate === next.manufacturingDate &&
            o.expiryDate === next.expiryDate
        );
    if (i >= 0) out[i] = { ...out[i], quantity: out[i].quantity + next.quantity };
    else out.push(next);
  }
  return out;
}

/** The refusal codes of the batch rule. */
/** @typedef {| 'BATCH_REQUIRED'
 *   | 'BATCH_LINE_UNKNOWN'
 *   | 'BATCH_NUMBER_REQUIRED'
 *   | 'BATCH_MFG_REQUIRED'
 *   | 'BATCH_MFG_FUTURE'
 *   | 'BATCH_EXPIRY_REQUIRED'
 *   | 'BATCH_EXPIRY_INVALID'
 *   | 'BATCH_EXPIRY_BEFORE_MFG'
 *   | 'BATCH_QTY_REQUIRED'
 *   | 'BATCH_OVER_LINE'} BatchRefusalCode */

/**
 * Why a set of batch data is refused, as structured facts the form and the
 * command layer both read (and name the line through).
 * `lineNo`:  The 1-based line of the delivery the refusal is about.
 * `deliveryNo`:  The 1-based delivery number.
 * `sum` / `cap`:  For `BATCH_OVER_LINE`: what the batches total, and what is still to ship on the line.
 *
 * @typedef {{
 *   readonly code: BatchRefusalCode;
 *   readonly deliveryNo?: number;
 *   readonly lineNo?: number;
 *   readonly materialCode?: string;
 *   readonly batchNumber?: string;
 *   readonly sum?: number;
 *   readonly cap?: number;
 *   readonly today?: string;
 * }} BatchRefusal
 */

/**
 * Why a set of batch data for one delivery is refused, or null. The supplier's
 * form and the `t_calloff_batch` policy hook both call this one function.
 *
 * Rules (BL-463b):
 *   · every line that still has goods to ship needs at least 1 batch;
 *   · each batch needs a batch number, a manufacturing date (not after the
 *     hub's today, `today`) and a quantity above zero;
 *   · a shelf-life material needs an expiry date; an expiry date is after the
 *     manufacturing date;
 *   · the batch quantities of a line may fall short of its quantity (fewer
 *     goods ready) but never exceed what the line still has to ship (its
 *     quantity less the batches that already left on a submitted ASN).
 *
 * @param {{
 *   readonly deliveryNo: number;
 *   readonly lines: readonly CallOffDeliveryLine[];
 *   readonly storedBatches?: readonly CallOffBatch[];
 *   readonly batches: unknown;
 *   readonly today: string;
 * }} input
 * @returns {BatchRefusal | null}
 */
export function callOffBatchRefusal({ deliveryNo, lines, storedBatches = [], batches, today }) {
  if (!Array.isArray(batches)) {
    return { code: 'BATCH_REQUIRED', deliveryNo };
  }
  /** @type {readonly Record<string, unknown>[]} */
  const rows = batches.filter((b) => b !== null && typeof b === 'object');
  const lineByKey = new Map(lines.map((line, i) => [batchLineKey(line), { line, lineNo: i + 1 }]));
  for (const raw of rows) {
    const key = `${String(raw.poId ?? '')}|${String(raw.poLineId ?? '')}`;
    if (!lineByKey.has(key)) {
      const batchNumber = typeof raw.batchNumber === 'string' ? raw.batchNumber.trim() : '';
      return { code: 'BATCH_LINE_UNKNOWN', deliveryNo, batchNumber: batchNumber || '?' };
    }
  }
  for (const [key, { line, lineNo }] of lineByKey) {
    const mine = rows.filter(
      (raw) => `${String(raw.poId ?? '')}|${String(raw.poLineId ?? '')}` === key
    );
    const left = batchQty(storedBatches.filter((b) => b.asnNumber && batchKey(b) === key));
    const cap = Math.max(0, line.quantity - left);
    if (mine.length === 0) {
      if (cap === 0) continue;
      return {
        code: 'BATCH_REQUIRED',
        deliveryNo,
        lineNo,
        materialCode: line.materialCode
      };
    }
    let sum = 0;
    for (const raw of mine) {
      const batchNumber = typeof raw.batchNumber === 'string' ? raw.batchNumber.trim() : '';
      if (batchNumber === '') {
        return {
          code: 'BATCH_NUMBER_REQUIRED',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode
        };
      }
      const mfg = typeof raw.manufacturingDate === 'string' ? raw.manufacturingDate.trim() : '';
      if (!isCalendarDate(mfg)) {
        return {
          code: 'BATCH_MFG_REQUIRED',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode
        };
      }
      if (mfg > today) {
        return {
          code: 'BATCH_MFG_FUTURE',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode,
          batchNumber,
          today
        };
      }
      const expiry = typeof raw.expiryDate === 'string' ? raw.expiryDate.trim() : '';
      const rule = shelfLifeRuleFor(line.materialCode);
      if (rule?.relevant && expiry === '') {
        return {
          code: 'BATCH_EXPIRY_REQUIRED',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode
        };
      }
      if (expiry !== '' && !isCalendarDate(expiry)) {
        return {
          code: 'BATCH_EXPIRY_INVALID',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode
        };
      }
      if (expiry !== '' && expiry <= mfg) {
        return {
          code: 'BATCH_EXPIRY_BEFORE_MFG',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode,
          batchNumber
        };
      }
      const quantity = raw.quantity;
      if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) {
        return {
          code: 'BATCH_QTY_REQUIRED',
          deliveryNo,
          lineNo,
          materialCode: line.materialCode
        };
      }
      sum += quantity;
    }
    if (sum > cap) {
      return {
        code: 'BATCH_OVER_LINE',
        deliveryNo,
        lineNo,
        materialCode: line.materialCode,
        sum,
        cap
      };
    }
  }
  return null;
}

/**
 * The command-layer text of a batch refusal. The form renders its own words
 * from the same structured refusal, in the reader's language, naming the line.
 * @param {BatchRefusal} refusal
 * @returns {string}
 */
export function batchRefusalMessage(refusal) {
  const line = `line ${refusal.lineNo ?? 1} (${refusal.materialCode ?? ''})`;
  switch (refusal.code) {
    case 'BATCH_REQUIRED':
      return refusal.lineNo === undefined
        ? `BATCH_REQUIRED: delivery ${refusal.deliveryNo ?? 1} needs batch data`
        : `BATCH_REQUIRED: ${line} of delivery ${refusal.deliveryNo ?? 1} needs at least 1 batch`;
    case 'BATCH_LINE_UNKNOWN':
      return `BATCH_LINE_UNKNOWN: batch ${refusal.batchNumber ?? '?'} is not on a line of delivery ${refusal.deliveryNo ?? 1}`;
    case 'BATCH_NUMBER_REQUIRED':
      return `BATCH_NUMBER_REQUIRED: ${line} needs a batch number`;
    case 'BATCH_MFG_REQUIRED':
      return `BATCH_MFG_REQUIRED: ${line} needs a manufacturing date (YYYY-MM-DD)`;
    case 'BATCH_MFG_FUTURE':
      return `BATCH_MFG_FUTURE: ${line} batch ${refusal.batchNumber ?? ''} has a manufacturing date after today (${refusal.today ?? ''})`;
    case 'BATCH_EXPIRY_REQUIRED':
      return `BATCH_EXPIRY_REQUIRED: ${line} needs an expiry date for a shelf-life material`;
    case 'BATCH_EXPIRY_INVALID':
      return `BATCH_EXPIRY_INVALID: ${line} has an expiry date that is not a date (YYYY-MM-DD)`;
    case 'BATCH_EXPIRY_BEFORE_MFG':
      return `BATCH_EXPIRY_BEFORE_MFG: ${line} batch ${refusal.batchNumber ?? ''} has an expiry date that is not after its manufacturing date`;
    case 'BATCH_QTY_REQUIRED':
      return `BATCH_QTY_REQUIRED: ${line} needs a quantity above zero`;
    case 'BATCH_OVER_LINE':
      return `BATCH_OVER_LINE: ${line} of delivery ${refusal.deliveryNo ?? 1} has batches totalling ${refusal.sum ?? 0}, above the ${refusal.cap ?? 0} still to ship`;
  }
}
