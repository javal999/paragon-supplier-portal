// ────────────────────────────────────────────────────────────────────────────
// The ASN form's line model (REQ-E07-04, MR-6 BR-01 to BR-04).
//
// The form keeps what the supplier typed as text, and reads it once here into
// the shape the verbs read. Every check on a line is `asnLineRefusal`, the same
// function both ASN policy hooks call (AR-11), so the form cannot drift from
// the verb. Nothing here re-derives a rule.
// ────────────────────────────────────────────────────────────────────────────

import { normalizeQty } from '@lib/localeNumber';
import { nextFreeSequence } from '@services/transitions/shipmentNotice';
import { lineRejectionState } from '@services/transitions/callOffRules';
import { asnBatchChanges } from '@services/transitions/asnBatchChange';
/** @import { AsnBatchChange, CallOffBatch } from '@services/data/types' */
/** @import { AsnBatchSource, AsnLineCheck, AsnLineInput, AvailableBatch } from '@services/transitions/fulfilmentRules' */
import {
  asnLineRefusal,
  asnMaterialQty,
  asnPoSequences,
  asnSequenceRead,
  availableBatches,
  batchAboveAvailable,
  onlyShelfLifeRefused,
  openQtyForLine,
  shelfLifeLineView
} from '@services/transitions/fulfilmentRules';
/** @import { ASN, CallOff, InventoryPosition, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */

/** One line as the supplier types it (REQ-E07-04 BR-04): text, parsed once. */
/**
 * `manufacturingDate`:  BL-462b — the batch's manufacturing date, filled from the call-off's batch data (YYYY-MM-DD).
 * `changeReason`:  BL-462b — why the supplier changed the batch from the call-off's batch data.
 * @typedef {object} LineEntry
 * @property {string} qty
 * @property {string} batch
 * @property {string} manufacturingDate
 * @property {string} expiry
 * @property {AsnBatchSource} batchSource -  MR-6 BR-04 — whether the supplier is picking from declared stock or typing.
 * @property {string} changeReason
 * @property {{ readonly batch: string; readonly manufacturingDate: string; readonly expiry: string }} [filled] -  BL-462b — the batch the entry was filled with, and its dates.
 */

/** @type {LineEntry} */
export const EMPTY_LINE = {
  qty: '',
  batch: '',
  manufacturingDate: '',
  expiry: '',
  batchSource: 'declared',
  changeReason: ''
};

/**
 * BL-462b — what an entry was filled with, so its dates stay with their batch.
 * @param {string} batch
 * @param {string | undefined} manufacturingDate
 * @param {string | undefined} expiryDate
 * @returns {Pick<LineEntry, 'filled'>}
 */
export const filledBatch = (batch, manufacturingDate, expiryDate) =>
  batch === ''
    ? {}
    : {
        filled: { batch, manufacturingDate: manufacturingDate ?? '', expiry: expiryDate ?? '' }
      };

/**
 * BL-462b — the patch for a typed batch number. The filled dates belong to the
 * filled batch: another number clears them (a date the supplier typed stays),
 * and the filled number brings them back.
 * @param {LineEntry} entry
 * @param {string} batch
 * @returns {Partial<LineEntry>}
 */
export function typedBatchPatch(entry, batch) {
  const { filled } = entry;
  /** @type {Partial<LineEntry>} */
  const patch = { batch, batchSource: 'typed' };
  if (!filled) return patch;
  const back = batch.trim() === filled.batch;
  /** @param {'manufacturingDate' | 'expiry'} field */
  const next = (field) => {
    if (back) return entry[field] === '' ? filled[field] : entry[field];
    return entry[field] === filled[field] ? '' : entry[field];
  };
  return { ...patch, manufacturingDate: next('manufacturingDate'), expiry: next('expiry') };
}

/**
 * BL-462b — one line entry prefilled from one batch of the call-off's batch
 * data: its quantity, batch number, manufacturing date and expiry date.
 * @param {Pick<CallOffBatch, 'batchNumber' | 'quantity' | 'manufacturingDate' | 'expiryDate' | 'source'>} b
 * @returns {LineEntry}
 */
export const batchLineEntry = (b) => ({
  qty: String(b.quantity),
  batch: b.batchNumber,
  manufacturingDate: b.manufacturingDate ?? '',
  expiry: b.expiryDate ?? '',
  batchSource: b.source,
  changeReason: '',
  ...filledBatch(b.batchNumber, b.manufacturingDate, b.expiryDate)
});

/**
 * `key`:  BL-462c — the form entry key (`<PO>|<material>` on a several-PO ASN; the material code otherwise).
 * `poReference`:  BL-462c — the PO of the line on a several-PO ASN; absent on a one-PO form.
 * @typedef {object} OpenLine
 * @property {string} materialCode
 * @property {string} [key]
 * @property {string} [poReference]
 * @property {string} description
 * @property {string} uom
 * @property {number} open
 * @property {'open' | 'pending' | 'refused' | 'answerPending' | 'closed'} [state] -  BL-479 — the line's rejection state; not open means the ASN fields are disabled. BL-491 adds `answerPending`.
 * @property {number} [valueLimit] -  BL-140 — an SAP value-limit line (BL-49): it commits this value and carries no quantity.
 */

/**
 * A typed quantity, read by the one legal parser; NaN when unreadable.
 * @param {string} raw
 * @returns {number}
 */
export const readQty = (raw) => {
  const r = normalizeQty(raw);
  return r.ok ? r.value : Number.NaN;
};

/**
 * The PO's lines with their open quantity (BR-02), leaving one ASN out.
 * `receipts`:  GR-1 / BL-71 — a kept-open receipt reopens its missing quantity.
 * @param {PurchaseOrder} po
 * @param {readonly ASN[]} asns
 * @param {string} [excludeAsn]
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [receipts]
 * @returns {OpenLine[]}
 */
export const openLinesFor = (po, asns, excludeAsn, receipts = []) =>
  po.lineItems.map((li) => ({
    materialCode: li.materialCode,
    description: li.description,
    uom: li.uom,
    open: openQtyForLine(po, li, asns, excludeAsn, receipts),
    state: lineRejectionState(li),
    ...(li.valueLimit !== undefined ? { valueLimit: li.valueLimit } : {})
  }));

/**
 * Seed the line entries: each open line proposes its open quantity. BL-462b —
 * a material holds a list of entries, one per batch (one to start with).
 * @param {readonly OpenLine[]} lines
 * @returns {Record<string, LineEntry[]>}
 */
export const seedLines = (lines) =>
  Object.fromEntries(
    lines.map((l) => [l.materialCode, [{ ...EMPTY_LINE, qty: l.open > 0 ? String(l.open) : '' }]])
  );

/**
 * MR-6 BR-01 / BR-02 — the declared batches the supplier can still ship from,
 * per material, read from its own stock positions (the read model narrows them
 * to the supplier, MAT-R4).
 * @param {string} supplierId
 * @param {readonly Pick<InventoryPosition, 'supplierId' | 'materialCode' | 'lastUpdatedAt' | 'batches'>[]} positions
 * @param {readonly ASN[]} asns
 * @returns {Record<string, AvailableBatch[]>}
 */
export const batchesByMaterial = (supplierId, positions, asns) => {
  /** @type {Record<string, AvailableBatch[]>} */
  const out = {};
  for (const p of positions) {
    if (p.supplierId !== supplierId || p.lastUpdatedAt === null) continue;
    const list = availableBatches(supplierId, p.materialCode, asns, {
      declaredAt: p.lastUpdatedAt,
      batches: p.batches
    });
    if (list.length > 0) out[p.materialCode] = list;
  }
  return out;
};

/**
 * How a line's batch is being entered. With declared batches on offer, the
 * supplier picks one (`declared`) or chooses to type one (`typed`, edge case 4).
 * With none on offer, it is always typed (BR-04). A declared pick that is no
 * longer on offer reads as typed, never as declared.
 * @param {{ readonly batch: string; readonly batchSource: AsnBatchSource }} entry
 * @param {readonly AvailableBatch[]} options
 * @returns {AsnBatchSource}
 */
export const batchModeOf = (entry, options) =>
  options.length > 0 &&
  entry.batchSource === 'declared' &&
  (entry.batch.trim() === '' || options.some((o) => o.batchNumber === entry.batch.trim()))
    ? 'declared'
    : 'typed';

/** What the form knows around its lines. */
/**
 * @typedef {object} AsnLinesContext
 * @property {Pick<PurchaseOrder, 'poNumber' | 'lineItems'> | undefined} po
 * @property {readonly Pick<PurchaseOrder, 'poNumber' | 'lineItems'>[]} [pos] -  BL-462c — every PO of a several-PO ASN (the line's PO is looked up by `poReference`).
 * @property {readonly ASN[]} asns
 * @property {string} [excludeAsn] -  The draft being submitted, left out of its own open quantity.
 * @property {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [receipts] -  GR-1 / BL-71 — kept-open receipts reopen their missing quantity.
 * @property {string} eta
 * @property {string} [externalId] -  AIB-1 BR-04 (BL-348) — the Surat Jalan (SJ) the form holds.
 * @property {string} overShipReason
 * @property {Readonly<Record<string, readonly AvailableBatch[]>>} batches -  Declared batches on offer, per material.
 * @property {Pick<CallOff, 'materialCode' | 'quantity'>} [callOff] -  BL-140 — the released call-off the ASN names; a value-limit line is raised against it.
 * @property {readonly import('@services/transitions/asnBatchChange').StoredBatchRef[]} [storedBatches] -  BL-462b — the open batch data of the call-off delivery; the old batch against which a changed batch is read.
 * @property {readonly AsnBatchChange[]} [recordedChanges] -  BL-462b — changes already recorded on the draft (their reasons stand).
 */

/**
 * The entered lines as the verb reads them, with what the form can see about
 * them. BL-462b — `entries` holds a list per material (one entry per batch);
 * a changed batch (against `ctx.storedBatches`) needs a reason, read through
 * the one rule the command layer calls.
 * @param {Record<string, readonly LineEntry[]>} entries
 * @param {readonly OpenLine[]} open
 * @param {AsnLinesContext} ctx
 */
export const readLines = (entries, open, ctx) => {
  const po = ctx.po ?? { poNumber: '', lineItems: [] };
  /** @type {ReturnType<typeof readOne>[]} */
  const lines = [];
  /**
   * What the ASN ships of one material of ONE PO, over all its batches.
   * @param {string} poReference
   * @param {string} materialCode
   */
  const materialQtyOf = (poReference, materialCode) =>
    asnMaterialQty(
      open
        .filter(
          (l) => l.materialCode === materialCode && (l.poReference ?? po.poNumber) === poReference
        )
        .flatMap((l) =>
          (entries[l.key ?? l.materialCode] ?? []).map((e) => ({
            materialCode: l.materialCode,
            shippedQty: readQty(e?.qty ?? '')
          }))
        ),
      materialCode,
      poReference
    );
  for (const l of open) {
    const list = entries[l.key ?? l.materialCode] ?? [];
    const poReference = l.poReference ?? po.poNumber;
    // Several batches ship together against the line's open quantity, per PO.
    const materialQty = materialQtyOf(poReference, l.materialCode);
    const linePo = ctx.pos?.find((p) => p.poNumber === poReference) ?? po;
    list.forEach((e, entryIndex) => {
      if (!e || e.qty.trim() === '') return;
      lines.push(readOne(l, e, entryIndex, ctx, linePo, materialQty));
    });
  }
  const stored = ctx.storedBatches ?? [];
  // BL-462b — with no batch data (a PO-level ASN, or a delivery still waiting
  // for it) there is no old batch, so no batch counts as changed.
  const { changes } =
    stored.length > 0
      ? asnBatchChanges(
          lines.map((x) => ({
            materialCode: x.input.materialCode,
            ...(x.input.poReference ? { poReference: x.input.poReference } : {}),
            lotNumber: x.input.batchNumber,
            manufacturingDate: x.input.manufacturingDate,
            expiryDate: x.input.expiryDate,
            batchChangeReason: x.input.batchChangeReason
          })),
          stored,
          ctx.recordedChanges ?? []
        )
      : { changes: [] };
  for (const change of changes) {
    const line = lines[change.lineIndex];
    if (!line) continue;
    line.batchChange = change;
    line.batchChangeMissing = change.reason === '';
  }
  // AIB-1 BR-03 / BR-04 (BL-348) — the 4 ZWME021 sequence rules through the
  // SAME function the submit policy hook calls, so the form cannot drift from
  // the verb (AR-11). BL-474 — the hub assigns the sequence at submit, so the
  // read judges the number the hub will assign, never a typed one.
  // BL-462c — a several-PO ASN gets one sequence per PO of the lines it sends.
  const enteredPos = [
    ...new Set(lines.map((l) => l.input.poReference ?? po.poNumber).filter(Boolean))
  ];
  const multiPo = enteredPos.length > 1;
  const sequenceSource = {
    poReference: enteredPos[0] ?? po.poNumber,
    lineItems: lines.map((l) => ({ poReference: l.input.poReference ?? po.poNumber }))
  };
  const nextSequence = nextFreeSequence(ctx.asns);
  const sequenceLines = lines.map((l) => ({
    materialCode: l.line.materialCode,
    ...(l.input.poReference ? { poReference: l.input.poReference } : {})
  }));
  const peers = ctx.asns
    .filter((a) => a.status !== 'Cancelled' && a.asnNumber !== ctx.excludeAsn)
    .flatMap((a) =>
      asnPoSequences(a).map((sq) => ({
        asnNumber: a.asnNumber,
        sequence: sq.sequence,
        externalId: a.externalId,
        poReference: sq.poNumber,
        eta: a.eta
      }))
    );
  return {
    lines,
    overCount: lines.filter((l) => l.over).length,
    aboveAvailable: lines.filter((l) => l.aboveAvailable !== null),
    complete: lines.length > 0 && lines.every((l) => l.refusal === null && !l.batchChangeMissing),
    // MR-6 BR-08 — shelf life is the one thing wrong: the supplier may ask for
    // an exception instead of submitting (the verb's own test).
    onlyShelfLife:
      !lines.some((l) => l.batchChangeMissing) && onlyShelfLifeRefused(lines.map((l) => l.refusal)),
    sequenceRead: asnSequenceRead({
      ...(multiPo
        ? { sequences: asnPoSequences(sequenceSource, nextSequence) }
        : { sequence: nextSequence }),
      externalId: ctx.externalId,
      poReference: po.poNumber,
      deliveryDate: ctx.eta,
      lines: sequenceLines,
      peers
    })
  };
};

/**
 * One entered batch line read through the one line rule.
 * @param {OpenLine} l
 * @param {LineEntry} e
 * @param {number} entryIndex
 * @param {AsnLinesContext} ctx
 * @param {Pick<PurchaseOrder, 'poNumber' | 'lineItems'>} po
 * @param {number} materialQty  What the ASN ships of the material over all its batches.
 */
function readOne(l, e, entryIndex, ctx, po, materialQty) {
  const shippedQty = readQty(e.qty);
  const batch = e.batch.trim();
  const mfg = (e.manufacturingDate ?? '').trim();
  const options = ctx.batches[l.materialCode] ?? [];
  const batchSource = batchModeOf(e, options);
  /** @type {AsnLineCheck} */
  const check = {
    materialCode: l.materialCode,
    shippedQty,
    lotNumber: batch,
    ...(l.poReference !== undefined ? { poReference: l.poReference } : {}),
    ...(mfg ? { manufacturingDate: mfg } : {}),
    ...(e.expiry ? { expiryDate: e.expiry } : {}),
    ...(ctx.eta ? { eta: ctx.eta } : {})
  };
  // As drafted (is it above open?) and as submitted (is it complete?).
  const drafted = asnLineRefusal(check, po, ctx.asns, {
    excludeAsn: ctx.excludeAsn,
    requireBatch: false,
    receipts: ctx.receipts,
    callOff: ctx.callOff,
    materialQty
  });
  const submitted = asnLineRefusal(check, po, ctx.asns, {
    excludeAsn: ctx.excludeAsn,
    overShipReason: ctx.overShipReason,
    requireBatch: true,
    receipts: ctx.receipts,
    callOff: ctx.callOff,
    materialQty
  });
  const picked =
    batchSource === 'declared' ? options.find((o) => o.batchNumber === batch) : undefined;
  const reason = (e.changeReason ?? '').trim();
  return {
    line: l,
    entryIndex,
    input: /** @type {AsnLineInput} */ ({
      materialCode: l.materialCode,
      ...(l.poReference !== undefined ? { poReference: l.poReference } : {}),
      shippedQty,
      batchNumber: batch,
      ...(mfg ? { manufacturingDate: mfg } : {}),
      ...(e.expiry ? { expiryDate: e.expiry } : {}),
      ...(reason ? { batchChangeReason: reason } : {}),
      ...(batch ? { batchSource } : {})
    }),
    refusal: submitted,
    qtyOk: drafted !== 'quantity',
    over: drafted === 'overOpen',
    batchSource,
    // MR-6 BR-03 — a warning only; it never blocks.
    aboveAvailable: picked && batchAboveAvailable(check, options) ? picked.available : null,
    // MR-6 d step 4 — "Expiry <date> · <n> months left at ETA".
    shelfLife: shelfLifeLineView(check),
    batchChange: /** @type {AsnBatchChange | null} */ (null),
    batchChangeMissing: false
  };
}

/** @typedef {ReturnType<typeof readLines>} AsnLinesRead */
