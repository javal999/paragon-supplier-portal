// SupplierShipments — pure helpers (no React). Moved out of the page file
// unchanged; the closures that read page data now take it as parameters.

/** @import { AsnForCallOffCheck, CallOffView } from '@services/transitions/callOffRules' */
/** @import { AvailableBatch } from '@services/transitions/fulfilmentRules' */
/** @import { ASN, AsnBatchChange, CallOff, CallOffBatch, CallOffWarning, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { AsnLinesRead, LineEntry, OpenLine } from '../shipments/asnLines' */
/** @import { AsnForm } from './const' */
import { formatDate } from '@lib/format';
import {
  approvedDeliveries,
  approvedDeliveriesWithIds,
  asnCallOffWarnings,
  deliveryAsns,
  deliveryBatchesByLine,
  deliveryShippedQty,
  isConfirmedAndAccepted,
  shortfallDecisionFor
} from '@services/transitions/callOffRules';
import {
  callOffLines,
  deliveryLinesOf,
  deliveryMaterialQty,
  deliveryQuantity
} from '@services/transitions/callOffLines';
import { oneRowPerBatch, openBatches, poNumberOf } from '@services/transitions/callOffBatches';
import { storedBatchRefs } from '@services/transitions/asnBatchChange';
import { poRoute } from '@services/transitions/poDeliveryRoute';
import { asnPoNumbers } from '@services/transitions/fulfilmentRules';
import { carrierFor, defaultCarrier } from '../shipments/CarrierPicker';
import {
  EMPTY_LINE,
  batchLineEntry,
  filledBatch,
  openLinesFor,
  readLines,
  seedLines
} from '../shipments/asnLines';
import { EMPTY_FORM } from './const';

/**
 * A stored date as "31 Aug 2026" in English and "31 Agu 2026" in Indonesian,
 * or an em dash when there is none.
 * @param {string} s
 * @returns {string}
 */
export const fmtDate = (s) => formatDate(s);

/**
 * MR-6 BR-10 / BR-11 — the ASN as the call-off check reads it, from what the
 * form holds. Both submit paths build it this way, so the supplier sees the
 * warnings the verb will record.
 * @param {Pick<AsnForCallOffCheck, 'asnNumber' | 'poReference' | 'callOffId' | 'callOffFinal'>} base
 * @param {AsnLinesRead} read
 * @param {string} eta
 * @param {string} shipDate
 * @returns {AsnForCallOffCheck}
 */
export const asnForCheck = (base, read, eta, shipDate) => ({
  ...base,
  eta,
  ...(shipDate ? { shipDate } : {}),
  lineItems: read.lines
    .filter((l) => Number.isFinite(l.input.shippedQty))
    .map((l) => ({ materialCode: l.input.materialCode, shippedQty: l.input.shippedQty }))
});

/**
 * BL-303 (UL-05) — the logistics fields step 2 still needs, in the order the
 * form shows them; empty when the step may advance on its logistics. The same
 * list drives the step rule and the hint under the form, so the screen never
 * blocks **Next** without naming why.
 * @param {Pick<AsnForm, 'carrier' | 'trackingNumber' | 'shipDate' | 'eta'>} form
 * @returns {readonly ('carrier' | 'tracking' | 'shipDate' | 'eta' | 'etaBeforeShip')[]}
 */
export const missingLogistics = (form) => {
  /** @type {('carrier' | 'tracking' | 'shipDate' | 'eta' | 'etaBeforeShip')[]} */
  const out = [];
  if (form.carrier === '') out.push('carrier');
  if (form.trackingNumber === '') out.push('tracking');
  if (form.shipDate === '') out.push('shipDate');
  if (form.eta === '') out.push('eta');
  if (form.shipDate !== '' && form.eta !== '' && form.eta < form.shipDate)
    out.push('etaBeforeShip');
  return out;
};

/**
 * AIB-1 BR-04 (BL-348) / BL-474 — the inbound-upload field the supplier still
 * types, in the order the form shows it; empty when present. The sequence is
 * assigned by the hub at submit, so only the Surat Jalan (External ID) is
 * required from the supplier.
 * @param {Pick<AsnForm, 'externalId'>} form
 * @returns {readonly 'externalId'[]}
 */
export const missingInboundRefs = (form) => {
  /** @type {('externalId')[]} */
  const out = [];
  if (String(form.externalId ?? '').trim() === '') out.push('externalId');
  return out;
};

/**
 * A fresh ASN form, its carrier defaulted from the 3PL list in force.
 * @returns {AsnForm}
 */
export const newAsnForm = () => ({ ...EMPTY_FORM, ...defaultCarrier() });

/**
 * BL-462c — a line's material as a message names it: the PO is part of it on a
 * several-PO ASN (the same material can be on 2 POs).
 * @param {{ readonly materialCode: string; readonly poReference?: string }} line
 * @returns {string}
 */
const lineLabelOf = (line) =>
  line.poReference ? `${line.materialCode} (${line.poReference})` : line.materialCode;

/**
 * UCX-P3 (BL-364) / UCX-F8, UCX-F32 — EVERY field the details step still
 * needs, in the order the form shows them, as ONE list: the logistics fields,
 * the Surat Jalan (External ID), the batch of each line the form carries, and
 * BL-462b the reason of each changed batch.
 * (BL-474: the sequence is assigned by the hub at submit, not asked here.)
 * The step rule and the one message read this list, so the screen never blocks
 * **Next** without naming every gap (the two messages this replaces named one
 * group each).
 * `batch:<material>` entries name a line whose batch is blank;
 * `batchReason:<material>` entries a changed batch with no reason.
 * @param {Pick<AsnForm, 'carrier' | 'trackingNumber' | 'shipDate' | 'eta' | 'externalId'>} form
 * @param {Pick<AsnLinesRead, 'lines'>} read
 * @returns {readonly string[]}
 */
export const missingDeliveryFields = (form, read) => [
  ...missingLogistics(form),
  ...missingInboundRefs(form),
  ...read.lines
    .filter((l) => Number.isFinite(l.input.shippedQty) && !l.input.batchNumber)
    .map((l) => `batch:${lineLabelOf(l.line)}`),
  ...read.lines
    .filter((l) => l.batchChangeMissing === true)
    .map((l) => `batchReason:${lineLabelOf(l.line)}`)
];

/**
 * UCX-P3 (BL-364) — the wizard's form for a DRAFT ASN its call-off opened:
 * the values the draft stored (carrier, tracking, dates, Surat Jalan, lines)
 * with the fixture's em-dash placeholders read as empty. A draft carries no
 * sequence (BL-474); the hub assigns it at submit.
 * BL-462b — a material holds a list of entries (one per stored line/batch),
 * each with its manufacturing date and the reason recorded for a changed
 * batch.
 * @param {ASN} asn
 * @param {PurchaseOrder | undefined} po  The draft's PO, when the page can see it.
 * @returns {Partial<AsnForm>}
 */
export function draftForm(asn, po) {
  /** @param {string} v */
  const real = (v) => (v && v !== '—' ? v : '');
  /** @type {Record<string, LineEntry[]>} */
  const lines = {};
  const multiPo = asnPoNumbers(asn).length > 1;
  for (const li of asn.lineItems) {
    const batch = real(li.lotNumber);
    const poRef = li.poReference ?? asn.poReference;
    const change = (asn.batchChanges ?? []).find(
      (c) =>
        c.materialCode === li.materialCode &&
        (c.poReference ?? poRef) === poRef &&
        c.newBatch.batchNumber === batch
    );
    /** @type {LineEntry} */
    const entry = {
      qty: String(li.shippedQty),
      batch,
      manufacturingDate: li.manufacturingDate ?? '',
      expiry: li.expiryDate ?? '',
      // MR-6 BR-04 — a stored batch keeps how it was entered; a line stored
      // before the rule existed, with a batch, reads as typed.
      batchSource: li.batchSource ?? (batch ? 'typed' : 'declared'),
      changeReason: change?.reason ?? '',
      ...filledBatch(batch, li.manufacturingDate, li.expiryDate)
    };
    const key = multiPo ? `${poRef}|${li.materialCode}` : li.materialCode;
    lines[key] = [...(lines[key] ?? []), entry];
  }
  return {
    ...carrierFor(asn),
    ...(po ? { poId: po.id } : {}),
    trackingNumber: real(asn.trackingNumber),
    shipDate: real(asn.shipDate ?? ''),
    eta: real(asn.eta),
    externalId: real(asn.externalId ?? ''),
    lines,
    overShipReason: asn.overShipReason ?? '',
    ...(asn.callOffId ? { callOffId: asn.callOffId } : {}),
    ...(asn.deliveryId ? { deliveryId: asn.deliveryId } : {}),
    callOffFinal: asn.callOffFinal === true
  };
}

/**
 * BL-462a — the first delivery of a call-off that can still take an ASN: one
 * with no live ASN, else one the planner chose to wait for the rest on.
 * @param {CallOff} callOff
 * @param {readonly ASN[]} asns
 * @returns {string}
 */
export function firstOpenDeliveryId(callOff, asns) {
  const approved = approvedDeliveriesWithIds(callOff);
  const open = approved.find((d) => {
    const live = deliveryAsns(callOff.id, d.id, asns);
    if (live.length === 0) return true;
    const shipped = deliveryShippedQty(callOff, d.id, asns);
    return (
      shipped > 0 &&
      shipped < deliveryQuantity(d) &&
      shortfallDecisionFor(callOff, d.id)?.decision === 'wait'
    );
  });
  return open?.id ?? approved[0]?.id ?? '';
}

/**
 * BL-462a — the form patch for picking one delivery of a call-off: its date
 * becomes the arrival and each open line takes what the delivery still has to
 * ship of its material.
 * BL-462b — with batch data on the delivery the lines are filled from it: one
 * entry per open batch with its quantity, batch number, manufacturing date and
 * expiry date. Without batch data the quantity is the delivery's as before.
 * A blank `deliveryId` is the first delivery (a call-off with one delivery
 * names none on its ASN).
 * @param {CallOff} callOff
 * @param {string} deliveryId
 * @param {{ lines?: Record<string, readonly LineEntry[]> }} form
 * @param {readonly ASN[]} asns
 * @returns {Partial<AsnForm>}
 */
export function deliveryPatch(callOff, deliveryId, form, asns) {
  const did = String(deliveryId ?? '').trim() || 'd1';
  const seq = Number(did.replace(/^d/, '')) - 1;
  const delivery = approvedDeliveries(callOff)[seq];
  if (!delivery) return { deliveryId };
  // BL-462b — a call-off with one delivery keeps the lines the PO seed gave it
  // when the delivery has no batch data yet; with batch data, or with several
  // deliveries (BL-462a), the delivery fills them.
  const single = approvedDeliveries(callOff).length <= 1;
  const open = (deliveryBatchesByLine(callOff, did) ?? []).flatMap((line) => line.batches);
  const rows = oneRowPerBatch(open);
  const callOffLineList = callOffLines(callOff);
  const poNumberByPoId = new Map(callOffLineList.map((l) => [l.poId, l.poNumber]));
  const deliveryPoNumbers = [
    ...new Set(
      deliveryLinesOf(callOff, delivery)
        .map((l) => poNumberByPoId.get(l.poId) ?? '')
        .filter(Boolean)
    )
  ];
  // BL-462c — a delivery whose lines are on several POs keys each entry by PO
  // and material: the same material on PO A and PO B is 2 lines.
  if (deliveryPoNumbers.length > 1) {
    /** @type {Record<string, LineEntry[]>} */
    const lines = {};
    /** @type {{ key: string; poNumber: string; materialCode: string }[]} */
    const keys = [];
    for (const dl of deliveryLinesOf(callOff, delivery)) {
      const poNumber = poNumberByPoId.get(dl.poId) ?? '';
      const key = `${poNumber}|${dl.materialCode}`;
      if (!keys.some((k) => k.key === key)) {
        keys.push({ key, poNumber, materialCode: dl.materialCode });
      }
    }
    for (const { key, poNumber, materialCode } of keys) {
      const batches = rows.filter(
        (b) => (poNumberByPoId.get(b.poId) ?? '') === poNumber && b.materialCode === materialCode
      );
      if (batches.length > 0) {
        lines[key] = batches.map(batchLineEntry);
        continue;
      }
      const sent = deliveryAsns(callOff.id, did, asns)
        .filter((a) => a.status !== 'Draft')
        .flatMap((a) => a.lineItems)
        .filter((l) => l.materialCode === materialCode && (l.poReference ?? poNumber) === poNumber)
        .reduce((sum, l) => sum + (Number.isFinite(l.shippedQty) ? l.shippedQty : 0), 0);
      const lineQty = deliveryLinesOf(callOff, delivery)
        .filter(
          (l) => (poNumberByPoId.get(l.poId) ?? '') === poNumber && l.materialCode === materialCode
        )
        .reduce((sum, l) => sum + l.quantity, 0);
      const q = lineQty - sent;
      lines[key] = [
        {
          qty: q > 0 ? String(q) : '',
          batch: '',
          manufacturingDate: '',
          expiry: '',
          batchSource: /** @type {const} */ ('declared'),
          changeReason: ''
        }
      ];
    }
    for (const b of rows) {
      const poNumber = poNumberByPoId.get(b.poId) ?? '';
      const key = `${poNumber}|${b.materialCode}`;
      if (!lines[key]) lines[key] = [batchLineEntry(b)];
    }
    return { deliveryId, eta: delivery.date, lines };
  }
  /** @type {Map<string, CallOffBatch[]>} */
  const batchesByMaterial = new Map();
  for (const b of rows) {
    batchesByMaterial.set(b.materialCode, [...(batchesByMaterial.get(b.materialCode) ?? []), b]);
  }
  /** @type {Record<string, LineEntry[]>} */
  const lines = {};
  for (const [code, entries] of Object.entries(form.lines ?? {})) {
    const batches = batchesByMaterial.get(code);
    if (batches && batches.length > 0) {
      lines[code] = batches.map(batchLineEntry);
      continue;
    }
    if (single) {
      lines[code] = entries.length > 0 ? [...entries] : [EMPTY_LINE];
      continue;
    }
    const sent = deliveryAsns(callOff.id, did, asns)
      .filter((a) => a.status !== 'Draft')
      .flatMap((a) => a.lineItems)
      .filter((l) => l.materialCode === code)
      .reduce((sum, l) => sum + (Number.isFinite(l.shippedQty) ? l.shippedQty : 0), 0);
    const q = deliveryMaterialQty(callOff, delivery, code) - sent;
    const base = entries?.[0] ?? {
      qty: '',
      batch: '',
      manufacturingDate: '',
      expiry: '',
      batchSource: /** @type {const} */ ('declared'),
      changeReason: ''
    };
    lines[code] = [{ ...base, qty: q > 0 ? String(q) : '' }];
  }
  for (const [code, batches] of batchesByMaterial) {
    if (!lines[code]) lines[code] = batches.map(batchLineEntry);
  }
  return { deliveryId, eta: delivery.date, lines };
}

/**
 * The form patch for picking a PO at step 1: its open lines seeded, and no
 * call-off chosen yet. The PO card and an address naming the PO both use it.
 * `receipts`:  GR-1 / BL-71 — kept-open receipts reopen their missing quantity.
 * @param {PurchaseOrder} po
 * @param {readonly ASN[]} asns  Every ASN the supplier holds.
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [receipts]
 * @returns {Partial<AsnForm>}
 */
export const poSelection = (po, asns, receipts = []) => ({
  poId: po.id,
  lines: seedLines(openLinesFor(po, asns, undefined, receipts)),
  overShipReason: '',
  callOffId: '',
  deliveryId: '',
  callOffFinal: false
});

/**
 * The lines a draft is submitted with: its PO's lines (open quantity leaving
 * this draft out), plus any stored line whose material the PO does not carry.
 * @param {ASN} asn
 * @param {readonly PurchaseOrder[]} shippablePos  The POs an ASN may ship against.
 * @param {readonly ASN[]} asns  Every ASN the supplier holds.
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [receipts]
 * @returns {OpenLine[]}
 */
export function submitLinesFor(asn, shippablePos, asns, receipts = []) {
  const poNumbers = asnPoNumbers(asn);
  const multiPo = poNumbers.length > 1;
  const fromPos = poNumbers.flatMap((poNumber) => {
    const po = shippablePos.find((p) => p.poNumber === poNumber);
    if (!po) return [];
    const open = openLinesFor(po, asns, asn.asnNumber, receipts);
    return multiPo
      ? open.map((l) => ({
          ...l,
          key: `${poNumber}|${l.materialCode}`,
          poReference: poNumber
        }))
      : open;
  });
  const extra = asn.lineItems
    .filter(
      (li) =>
        !fromPos.some(
          (l) =>
            l.materialCode === li.materialCode &&
            (l.poReference ?? poNumbers[0]) === (li.poReference ?? asn.poReference)
        )
    )
    .map((li) => {
      const poNumber = li.poReference ?? asn.poReference;
      return {
        materialCode: li.materialCode,
        description: li.description,
        uom: li.uom ?? '',
        open: li.shippedQty,
        ...(multiPo ? { key: `${poNumber}|${li.materialCode}`, poReference: poNumber } : {})
      };
    });
  return [...fromPos, ...extra];
}

/**
 * @typedef {object} WizardRead
 * @property {PurchaseOrder | undefined} selectedPO  The PO picked at step 1.
 * @property {CallOff | undefined} selectedCallOff  BL-140 — the released call-off the form names, when one is picked.
 * @property {OpenLine[]} wizardOpenLines  That PO's open lines.
 * @property {AsnLinesRead} wizardRead  Every line through the one line rule (AR-11).
 * @property {CallOffWarning[]} wizardWarnings  What the confirm step warns about.
 * @property {(s: number) => boolean} isStepValid  Whether step `s` may advance.
 */

/**
 * The Create-ASN wizard's derived reads: the chosen PO, its lines through the
 * one line rule the verbs call, the call-off warnings and each step's validity.
 * `excludeAsn`:  UCX-P3 — the draft being completed, left out of its own open
 * quantity AND of the sequence peer check (its own sequence is not a clash).
 * @param {object} args
 * @param {AsnForm} args.form  The wizard's form state.
 * @param {readonly PurchaseOrder[]} args.shippablePos  The POs an ASN may ship against.
 * @param {readonly ASN[]} args.asns  Every ASN the supplier holds.
 * @param {Readonly<Record<string, readonly AvailableBatch[]>>} args.declaredBatches  Batch picker options by material.
 * @param {readonly Pick<CallOffView, 'callOff' | 'delivery'>[]} args.callOffViewList  The call-off projection.
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [args.receipts]  GR-1 / BL-71 — kept-open receipts.
 * @param {string} [args.excludeAsn]  UCX-P3 — the draft the wizard completes.
 * @param {readonly AsnBatchChange[]} [args.recordedChanges]  BL-462b — the changes already recorded on that draft.
 * @returns {WizardRead}
 */
export function readWizard({
  form,
  shippablePos,
  asns,
  declaredBatches,
  callOffViewList,
  receipts = [],
  excludeAsn,
  recordedChanges = []
}) {
  const selectedPO = shippablePos.find((p) => p.id === form.poId);
  // BL-140 — the released call-off the form names. A value-limit line is raised
  // against it; the form and the verbs read the same call-off (AR-11).
  const selectedCallOff = form.callOffId
    ? callOffViewList.find((v) => v.callOff.id === form.callOffId)?.callOff
    : undefined;
  // BL-462c — a delivery whose lines are on several POs shows each PO's open
  // lines, keyed by PO and material. A one-PO delivery keeps the material key.
  const did = String(form.deliveryId ?? '').trim() || 'd1';
  const callOffPoNumbers = selectedCallOff
    ? [
        ...new Set(
          deliveryLinesOf(
            selectedCallOff,
            approvedDeliveries(selectedCallOff)[Number(String(did).replace(/^d/, '')) - 1] ?? {
              quantity: 0,
              date: ''
            }
          )
            .map(
              (l) => callOffLines(selectedCallOff).find((c) => c.poId === l.poId)?.poNumber ?? ''
            )
            .filter(Boolean)
        )
      ]
    : [];
  const multiPo = callOffPoNumbers.length > 1;
  const openPos = (multiPo ? callOffPoNumbers : selectedPO ? [selectedPO.poNumber] : [])
    .map((poNumber) => shippablePos.find((p) => p.poNumber === poNumber))
    .filter((p) => p !== undefined);
  const wizardOpenLines = multiPo
    ? openPos.flatMap((po) =>
        openLinesFor(po, asns, excludeAsn, receipts).map((l) => ({
          ...l,
          key: `${po.poNumber}|${l.materialCode}`,
          poReference: po.poNumber
        }))
      )
    : selectedPO
      ? openLinesFor(selectedPO, asns, excludeAsn, receipts)
      : [];
  // BL-462b — the open batch data of the delivery: the old batch a changed
  // batch is compared with, through the one rule the command layer calls.
  const storedBatches = selectedCallOff
    ? storedBatchRefs(openBatches(selectedCallOff, did), poNumberOf(selectedCallOff))
    : [];
  // AR-11 — every line through the one line rule the verbs call.
  const wizardRead = readLines(form.lines, wizardOpenLines, {
    po: selectedPO,
    ...(openPos.length > 0 ? { pos: openPos } : {}),
    asns,
    ...(excludeAsn ? { excludeAsn } : {}),
    eta: form.eta,
    externalId: form.externalId,
    overShipReason: form.overShipReason,
    batches: declaredBatches,
    receipts,
    callOff: selectedCallOff,
    storedBatches,
    recordedChanges
  });
  // MR-6 BR-10 / BR-11 — what the confirm step warns about; never a block.
  const wizardWarnings = selectedPO
    ? asnCallOffWarnings(
        asnForCheck(
          {
            asnNumber: '',
            poReference: selectedPO.poNumber,
            ...(form.callOffId
              ? {
                  callOffId: form.callOffId,
                  callOffFinal: form.callOffFinal,
                  ...(form.deliveryId ? { deliveryId: form.deliveryId } : {})
                }
              : {})
          },
          wizardRead,
          form.eta,
          form.shipDate
        ),
        callOffViewList,
        asns
      )
    : [];
  // BL-475 — a callOffs PO takes an ASN only from a confirmed call-off.
  const callOffRequired = selectedPO
    ? poRoute(
        selectedPO,
        callOffViewList.map((v) => v.callOff)
      ) === 'callOffs'
    : false;
  const chosenCallOff = form.callOffId
    ? callOffViewList.find((v) => v.callOff.id === form.callOffId)?.callOff
    : undefined;
  const callOffChosen =
    chosenCallOff !== undefined &&
    selectedPO !== undefined &&
    callOffLines(chosenCallOff).some((l) => l.poId === selectedPO.id) &&
    isConfirmedAndAccepted(chosenCallOff);
  // BL-462a — a call-off with several deliveries needs the delivery named.
  const deliveryChosen =
    chosenCallOff === undefined ||
    approvedDeliveries(chosenCallOff).length <= 1 ||
    form.deliveryId !== '';
  const step1Valid = form.poId !== '' && (!callOffRequired || (callOffChosen && deliveryChosen));
  // BR-04 required fields; `complete` carries each line's refusal, including
  // BR-02's reason when a line ships above open. UCX-P3 — the same one list
  // the message renders decides whether Next may advance, so a blocked Next
  // and the named gaps cannot disagree.
  const step2Valid =
    missingDeliveryFields(form, wizardRead).length === 0 &&
    // AIB-1 BR-04 — the Surat Jalan and the line rules (BL-474: the hub assigns
    // the sequence at submit, so it is judged on the number it will assign).
    wizardRead.sequenceRead.ok &&
    // MR-6 BR-08 — a line short on shelf life does not stop the wizard: step 3
    // asks Quality for an exception instead of submitting.
    (wizardRead.complete || wizardRead.onlyShelfLife);
  const step3Valid =
    form.confirmed && (!wizardRead.onlyShelfLife || form.exceptionReason.trim() !== '');
  /**
   * @param {number} s
   * @returns {boolean}
   */
  const isStepValid = (s) => (s === 0 ? step1Valid : s === 1 ? step2Valid : step3Valid);
  return {
    selectedPO,
    selectedCallOff,
    wizardOpenLines,
    wizardRead,
    wizardWarnings,
    isStepValid
  };
}
