/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import {
  approvedDeliveriesWithIds,
  isConfirmedAndAccepted
} from '@services/transitions/callOffRules';
import { poRoute } from '@services/transitions/poDeliveryRoute';
import { callOffLines } from '@services/transitions/callOffLines';
/** @import { ASN, CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { AsnForm } from '../const' */
import { deliveryPatch, firstOpenDeliveryId, fmtDate } from '../utils';
import { qty } from '../../callOffs/callOffDisplay';
import CallOffFinalToggle from './CallOffFinalToggle';
import WizardPoCard from './WizardPoCard';

/**
 * Wizard step 1 — pick the PO to ship against, then (REQ-E09-03 BR-06)
 * optionally the confirmed call-off on it this ASN ships.
 * `receipts`:  GR-1 / BL-71 — kept-open receipts reopen their missing quantity.
 * @type {React.FC<{ shippablePos: readonly PurchaseOrder[]; asns: readonly ASN[]; receipts?: readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'inspectionResults' | 'status'>[]; form: AsnForm; updateForm: (patch: Partial<AsnForm>) => void; selectedPO: PurchaseOrder | undefined; callOffs: readonly CallOff[] }>}
 */
const WizardSelectStep = ({
  shippablePos,
  asns,
  receipts = [],
  form,
  updateForm,
  selectedPO,
  callOffs
}) => {
  const { t } = useTranslation();
  const callOffRequired = selectedPO ? poRoute(selectedPO, callOffs) === 'callOffs' : false;
  const selectedCallOff = form.callOffId
    ? callOffs.find((c) => c.id === form.callOffId)
    : undefined;
  // BL-462a — a call-off with several deliveries names the delivery this ASN is for.
  const deliveries = selectedCallOff ? approvedDeliveriesWithIds(selectedCallOff) : [];
  const multiDelivery = deliveries.length > 1;
  /** @param {string} id */
  const onCallOffChange = (id) => {
    const c = callOffs.find((x) => x.id === id);
    if (!c) {
      updateForm({ callOffId: '', deliveryId: '', callOffFinal: false });
      return;
    }
    if (approvedDeliveriesWithIds(c).length > 1) {
      const deliveryId = firstOpenDeliveryId(c, asns);
      updateForm({
        callOffId: id,
        callOffFinal: false,
        ...deliveryPatch(c, deliveryId, form, asns),
        deliveryId
      });
    } else {
      // BL-462b — the one delivery's date and batch data fill the form too.
      updateForm({
        callOffId: id,
        deliveryId: '',
        callOffFinal: false,
        ...deliveryPatch(c, '', form, asns)
      });
    }
  };
  return (
    <div className="flex flex-col gap-3">
      {shippablePos.length === 0 ? (
        <div className="bg-bg-hover border border-border-subtle rounded-md py-8 px-4 text-center text-sm text-text-tertiary">
          {t('supplierShipments.wizard.select.empty')}
        </div>
      ) : (
        shippablePos.map((po) => (
          <WizardPoCard
            key={po.id}
            po={po}
            asns={asns}
            receipts={receipts}
            selected={form.poId === po.id}
            updateForm={updateForm}
          />
        ))
      )}
      {selectedPO && (
        <div>
          <label
            htmlFor="asn-calloff"
            className="block text-label text-text-tertiary uppercase mb-1"
          >
            {t('co.asn.callOff')}
          </label>
          <select
            id="asn-calloff"
            value={form.callOffId}
            onChange={(e) => onCallOffChange(e.target.value)}
            className="w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action"
          >
            <option value="" disabled={callOffRequired}>
              {t('co.asn.noCallOff')}
            </option>
            {callOffs
              .filter(
                (c) =>
                  callOffLines(c).some((l) => l.poId === selectedPO.id) && isConfirmedAndAccepted(c)
              )
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {`${c.callOffNumber} · ${qty(c.quantity)} ${c.uom} · ${fmtDate(c.needDate)}`}
                </option>
              ))}
          </select>
          <p className="mt-1 text-xs text-text-tertiary">{t('co.asn.callOffHint')}</p>
          {selectedCallOff && multiDelivery && (
            <div className="mt-3">
              <label
                htmlFor="asn-delivery"
                className="block text-label text-text-tertiary uppercase mb-1"
              >
                {t('co.asn.delivery')}
              </label>
              <select
                id="asn-delivery"
                data-testid="asn-delivery"
                value={form.deliveryId}
                onChange={(e) => {
                  const deliveryId = e.target.value;
                  updateForm({
                    ...deliveryPatch(selectedCallOff, deliveryId, form, asns),
                    deliveryId
                  });
                }}
                className="w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action"
              >
                {deliveries.map((d, i) => (
                  <option key={d.id} value={d.id}>
                    {t('co.asn.deliveryOption', {
                      n: i + 1,
                      quantity: qty(d.quantity),
                      uom: selectedCallOff.uom,
                      date: fmtDate(d.date)
                    })}
                  </option>
                ))}
              </select>
            </div>
          )}
          {callOffRequired ? (
            <p className="mt-1 text-xs text-warning-hover" data-testid="asn-calloff-required">
              {t('co.asn.callOffRequired')}
            </p>
          ) : null}
          {form.callOffId ? (
            <CallOffFinalToggle
              id="asn-wizard-calloff-final"
              checked={form.callOffFinal}
              onChange={(v) => updateForm({ callOffFinal: v })}
            />
          ) : null}
        </div>
      )}
    </div>
  );
};

export default WizardSelectStep;
