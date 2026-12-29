import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { refusalDetailOf } from '@services/transitions/refusalMessage';
/** @import { ASN, CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { AvailableBatch } from '@services/transitions/fulfilmentRules' */
/** @import { useAdvanceShipNoticeRequestException, useAdvanceShipNoticeSubmit } from '@services/query/commandHooks' */
/** @import { LineEntry } from '../../shipments/asnLines' */
/** @import { AsnSubmitForm } from '../const' */
import { asnBatchChanges, storedBatchRefs } from '@services/transitions/asnBatchChange';
import { openBatches, poNumberOf } from '@services/transitions/callOffBatches';
import { EMPTY_LINE, filledBatch, readLines } from '../../shipments/asnLines';
import { carrierFor } from '../../shipments/CarrierPicker';
import { deliveryPatch, submitLinesFor } from '../utils';

/**
 * The Submit drawer's state and its one commit: which Draft is open, the form
 * filled from it, the drawer's lines through the one line rule, and
 * `doSubmitAsn` — `t_asn_submit`, or the shelf-life exception request when
 * shelf life is the one thing wrong. The mutations are the page's own
 * instances, passed in so the page holds one of each.
 * @param {object} args
 * @param {readonly ASN[]} args.asns  Every ASN the supplier holds.
 * @param {readonly PurchaseOrder[]} args.shippablePos  The POs an ASN may ship against.
 * @param {Readonly<Record<string, readonly AvailableBatch[]>>} args.declaredBatches  Batch picker options by material.
 * @param {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]} [args.receipts]  GR-1 / BL-71 — kept-open receipts.
 * @param {readonly CallOff[]} [args.callOffs]  BL-140 — every call-off, so the drawer reads the one the draft names.
 * @param {ReturnType<typeof useAdvanceShipNoticeSubmit>} args.submitAsnMutation
 * @param {ReturnType<typeof useAdvanceShipNoticeRequestException>} args.requestExceptionMutation
 */
export function useAsnSubmitDrawer({
  asns,
  shippablePos,
  declaredBatches,
  receipts = [],
  callOffs = [],
  submitAsnMutation,
  requestExceptionMutation
}) {
  const { t } = useTranslation();
  const refusalText = useRefusalText();
  const { toast } = useToast();
  const [submitTarget, setSubmitTarget] = useState(/** @type {ASN | null} */ (null));
  const [submitForm, setSubmitForm] = useState(
    /** @type {AsnSubmitForm} */ ({
      // BL-51 — replaced from the draft when the drawer opens (`carrierFor`).
      threePlId: '',
      carrier: '',
      trackingNumber: '',
      eta: '',
      shipDate: '',
      externalId: '',
      lines: /** @type {Record<string, LineEntry[]>} */ ({}),
      overShipReason: '',
      callOffFinal: false,
      /** MR-6 BR-08 — the supplier's reason when shelf life blocks the submission. */
      exceptionReason: '',
      batchDataNotice: false
    })
  );

  // The lines a draft is submitted with: its PO's lines (open quantity leaving
  // this draft out), plus any stored line whose material the PO does not carry.
  /** @param {ASN} asn */
  const submitLinesForAsn = (asn) => submitLinesFor(asn, shippablePos, asns, receipts);

  /**
   * The recorded reason of a stored draft line, when the draft changed the
   * batch against the call-off's batch data.
   * @param {ASN} asn
   * @param {string} materialCode
   * @param {string} batch
   * @param {string} [poNumber]
   * @returns {string}
   */
  const recordedReason = (asn, materialCode, batch, poNumber) =>
    (asn.batchChanges ?? []).find(
      (c) =>
        c.materialCode === materialCode &&
        (c.poReference ?? poNumber ?? asn.poReference) === (poNumber ?? asn.poReference) &&
        c.newBatch.batchNumber === batch
    )?.reason ?? '';

  // Open the submit drawer for a Draft ASN — the required fields (carrier,
  // tracking, ETA) are collected here before dispatch. Fixture drafts store '—'
  // placeholders; normalize those to empty so the form starts genuinely blank.
  // BL-462b — a material holds one entry per stored line (batch); when the
  // call-off's batch data moved under the draft (a change with no reason on the
  // draft), the lines are filled from the current batch data and the drawer
  // says so — the draft never submits the old batch data without a notice.
  /** @param {string} asnNumber */
  const openSubmitForm = (asnNumber) => {
    const asn = asns.find((a) => a.asnNumber === asnNumber);
    if (!asn) return;
    /** @param {string} v */
    const real = (v) => (v && v !== '—' ? v : '');
    setSubmitTarget(asn);
    /** @type {Record<string, LineEntry[]>} */
    const entries = {};
    for (const l of submitLinesForAsn(asn)) {
      const key = l.key ?? l.materialCode;
      const poNumber = l.poReference ?? asn.poReference;
      const stored = asn.lineItems.filter(
        (li) =>
          li.materialCode === l.materialCode && (li.poReference ?? asn.poReference) === poNumber
      );
      entries[key] =
        stored.length > 0
          ? stored.map((li) => {
              const batch = real(li.lotNumber);
              return {
                qty: String(li.shippedQty),
                batch,
                manufacturingDate: li.manufacturingDate ?? '',
                expiry: li.expiryDate ?? '',
                // MR-6 BR-04 — a stored batch keeps how it was entered; a line stored
                // before the rule existed, with a batch, reads as typed.
                batchSource: li.batchSource ?? (batch ? 'typed' : 'declared'),
                changeReason: recordedReason(asn, li.materialCode, batch, poNumber),
                ...filledBatch(batch, li.manufacturingDate, li.expiryDate)
              };
            })
          : [{ ...EMPTY_LINE, qty: l.open > 0 ? String(l.open) : '' }];
    }
    let form = /** @type {AsnSubmitForm} */ ({
      ...carrierFor(asn),
      trackingNumber: real(asn.trackingNumber),
      eta: real(asn.eta),
      shipDate: asn.shipDate ?? '',
      externalId: real(asn.externalId ?? ''),
      lines: entries,
      overShipReason: asn.overShipReason ?? '',
      callOffFinal: asn.callOffFinal === true,
      exceptionReason: '',
      batchDataNotice: false
    });
    const callOff = asn.callOffId ? callOffs.find((c) => c.id === asn.callOffId) : undefined;
    if (callOff) {
      const storedBatches = openBatches(callOff, asn.deliveryId || 'd1');
      if (storedBatches.length > 0) {
        const draftLines = asn.lineItems.map((li) => ({
          materialCode: li.materialCode,
          ...(li.poReference ? { poReference: li.poReference } : {}),
          lotNumber: li.lotNumber,
          manufacturingDate: li.manufacturingDate,
          expiryDate: li.expiryDate,
          batchChangeReason: recordedReason(
            asn,
            li.materialCode,
            real(li.lotNumber),
            li.poReference ?? asn.poReference
          )
        }));
        const { changes } = asnBatchChanges(
          draftLines,
          storedBatchRefs(storedBatches, poNumberOf(callOff)),
          asn.batchChanges ?? []
        );
        if (changes.some((c) => c.reason === '')) {
          const patch = deliveryPatch(callOff, asn.deliveryId ?? '', form, asns);
          form = {
            ...form,
            ...(patch.lines ? { lines: patch.lines } : {}),
            batchDataNotice: true
          };
        }
      }
    }
    setSubmitForm(form);
  };

  // The drawer's lines read by the one line rule (AR-11), leaving the draft
  // out of its own open quantity. BL-140 — the call-off the draft names bounds
  // a value-limit line, the same rule the verb reads. BL-462b — the call-off's
  // batch data is the old batch of a changed batch.
  /** @param {ASN} asn */
  const readSubmitLines = (asn) => {
    const callOff = asn.callOffId ? callOffs.find((c) => c.id === asn.callOffId) : undefined;
    return readLines(submitForm.lines, submitLinesForAsn(asn), {
      po: shippablePos.find((p) => p.poNumber === asn.poReference),
      asns,
      excludeAsn: asn.asnNumber,
      eta: submitForm.eta,
      externalId: submitForm.externalId,
      overShipReason: submitForm.overShipReason,
      batches: declaredBatches,
      receipts,
      callOff,
      storedBatches: callOff
        ? storedBatchRefs(openBatches(callOff, asn.deliveryId || 'd1'), poNumberOf(callOff))
        : [],
      pos: shippablePos,
      recordedChanges: asn.batchChanges ?? []
    });
  };

  // t_asn_submit (Draft → Submitted) with the collected fields. The dispatcher
  // is the source of truth: an incomplete form is honestly rejected (the
  // requiredFields enforcement), surfaced as a human-readable message.
  const doSubmitAsn = () => {
    if (!submitTarget) return;
    const asnNumber = submitTarget.asnNumber;
    const read = readSubmitLines(submitTarget);
    const vars = {
      asnNumber,
      carrier: submitForm.carrier,
      // BL-51 — '' clears a 3PL the draft named (a carrier typed by name).
      threePlId: submitForm.threePlId,
      trackingNumber: submitForm.trackingNumber,
      eta: submitForm.eta,
      externalId: submitForm.externalId.trim(),
      ...(submitForm.shipDate ? { shipDate: submitForm.shipDate } : {}),
      ...(read.lines.length > 0 ? { lines: read.lines.map((l) => l.input) } : {}),
      ...(submitForm.overShipReason.trim()
        ? { overShipReason: submitForm.overShipReason.trim() }
        : {})
    };
    // MR-6 BR-08 — the second submit path: when shelf life is the one thing
    // wrong, the drawer asks Quality instead of submitting.
    if (read.onlyShelfLife) {
      requestExceptionMutation.mutate(
        { ...vars, reason: submitForm.exceptionReason.trim() },
        {
          onSuccess: (res) => {
            if (res.status === 'failed') {
              toast({
                variant: 'warning',
                title: t('fc.asn.shelfLife.request.failed', { asnNumber }),
                description: refusalText(res.reason) ?? res.reason ?? ''
              });
              return;
            }
            setSubmitTarget(null);
            toast({
              variant: 'success',
              title: t('fc.asn.shelfLife.request.success', { asnNumber })
            });
          },
          onError: () =>
            toast({
              variant: 'error',
              title: t('asn.denied.title'),
              description: t('asn.denied.desc')
            })
        }
      );
      return;
    }
    submitAsnMutation.mutate(
      { ...vars, ...(submitTarget.callOffId ? { callOffFinal: submitForm.callOffFinal } : {}) },
      {
        onSuccess: (res) => {
          if (res.status === 'failed') {
            const missing = (res.reason ?? '').startsWith('MISSING_FIELDS');
            const incomplete = (res.reason ?? '').includes('INCOMPLETE_ASN');
            toast({
              variant: 'warning',
              title: t('asn.submit.failed.title', { asnNumber }),
              description: missing
                ? t('asn.submit.missingFields', { code: refusalDetailOf(res.reason) })
                : incomplete
                  ? `${t('fc.asn.submit.required')} (${refusalDetailOf(res.reason)})`
                  : (refusalText(res.reason) ??
                    t('asn.submit.failed.desc', { reason: res.reason ?? '' }))
            });
            return;
          }
          setSubmitTarget(null);
          toast({
            variant: 'success',
            title: t('asn.submit.success.title', { asnNumber })
          });
        },
        onError: () =>
          toast({
            variant: 'error',
            title: t('asn.denied.title'),
            description: t('asn.denied.desc')
          })
      }
    );
  };

  return {
    submitTarget,
    setSubmitTarget,
    submitForm,
    setSubmitForm,
    openSubmitForm,
    submitLinesForAsn,
    readSubmitLines,
    doSubmitAsn
  };
}
