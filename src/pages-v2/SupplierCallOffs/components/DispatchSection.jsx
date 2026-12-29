/** @import React from 'react' */
/** @import { useVerbAvailability } from '@hooks/useVerbAvailability' */
/** @import { useAsnWizardAvailability } from '../../shipments/asnWizardEntry' */
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Truck } from 'lucide-react';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { formatDate } from '@lib/format';
import { callOffLines } from '@services/transitions/callOffLines';
/** @import { CallOffView } from '@services/transitions/callOffRules' */
import {
  FieldRefusal,
  inputClass,
  labelClass,
  numberOf,
  qty,
  refusedField,
  typedQuantityRefusal
} from '../../callOffs/callOffDisplay';
import { createAsnHref } from '../../shipments/asnWizardEntry';
import { DECLARED_PRESENT } from '@services/data/fixturePresent';
/** @import { EMPTY } from '../const' */
import { isMarkable, markDefaults } from '../utils';

/**
 * @typedef {object} DispatchSectionProps
 * @property {CallOffView} selected  The call-off open in the panel (confirmed and accepted).
 * @property {typeof EMPTY} form  The page's response-and-mark form, prefilled from the call-off.
 * @property {(f: typeof EMPTY) => void} setForm  Its setter.
 * @property {boolean} busy  A verb this section fires is in flight.
 * @property {ReturnType<typeof useVerbAvailability>} dispatchAvailability  Whether this user holds `calloff:dispatch`.
 * @property {ReturnType<typeof useAsnWizardAvailability>} asnWizard  Whether this user holds both ASN atoms (IA-S04).
 * @property {(v: CallOffView, form: typeof EMPTY) => Promise<void>} markShipped  UCX-P3 — send the notice and open the draft.
 */

/**
 * The draft waiting for its step 2, for one delivery (UCX-P3; BL-462a names
 * the delivery when the call-off has several).
 * @type {React.FC<{ selected: CallOffView; d: CallOffView['deliveries'][number]; n: number; multi: boolean }>}
 */
const DraftBlock = ({ selected, d, n, multi }) => {
  const { t } = useTranslation();
  const draft = d.asns.find((a) => a.status === 'Draft');
  if (!draft) return null;
  return (
    <div
      className="space-y-2"
      data-testid={multi ? `supplier-calloff-draft-${d.id}` : 'supplier-calloff-draft'}
    >
      <p className="text-sm text-success" role="status">
        {t('co.markShipped.sent', { number: selected.callOff.callOffNumber })}
      </p>
      <div className="border border-dashed border-border-input rounded-md px-3 py-2 space-y-2">
        <p className="text-sm text-text-secondary">
          {t('co.markShipped.draftWaiting', { asn: draft.asnNumber })}
        </p>
        <Link
          to={createAsnHref({
            poId: callOffLines(selected.callOff)[0]?.poId ?? '',
            callOffId: selected.callOff.id,
            deliveryId: d.id,
            draft: draft.asnNumber
          })}
          data-testid={multi ? `calloff-complete-details-${d.id}` : 'calloff-complete-details'}
          className="inline-flex items-center gap-1.5 text-sm text-action-hover hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-action rounded"
        >
          <Truck size={14} aria-hidden="true" />
          {t('co.markShipped.complete')}
          {multi ? ` · ${t('co.deliveries.line', { n })}` : ''}
        </Link>
      </div>
    </div>
  );
};

/**
 * UCX-P3 (BL-364) — the ONE shipment step for a confirmed and accepted
 * call-off. It replaces the dispatch-notice form and the "Create the ASN for
 * this call-off" link with one act named "Mark as shipped" (UCX-D28): the
 * notice PTI reads and the draft ASN the warehouse completes are the same
 * report, sent once (UCX-F10; goal UCX-SG7).
 *
 *   · the values start from the call-off (its need date and agreed quantity),
 *     all editable — never the PO's open quantity (UCX-F9);
 *   · while a draft for this call-off is open, the step shows its step 2
 *     ("Complete the delivery details") instead of offering a second mark;
 *   · a seat missing either verb reads the wait instead (one notice per verb).
 *
 * BL-462a — with several deliveries the step names the delivery it is for:
 * the supplier picks the delivery, each delivery has its own draft ASN, and
 * "Mark as shipped" carries that delivery's quantity and date.
 * @type {React.FC<DispatchSectionProps>}
 */
const DispatchSection = ({
  selected,
  form,
  setForm,
  busy,
  dispatchAvailability,
  asnWizard,
  markShipped
}) => {
  const { t } = useTranslation();
  // One step, two verbs: dispatch + create. A seat short of either reads the
  // notice for the atom it must gain first (the wizard's own precedent).
  const held = dispatchAvailability.kind === 'held' && asnWizard.held;
  const availability =
    dispatchAvailability.kind === 'held' ? asnWizard.notice : dispatchAvailability;
  // BL-457 — the button stayed off without saying why a quantity is refused.
  const qtyRefusal = typedQuantityRefusal(form.dispatchQty);
  // BL-461b — the ASN for a call-off with lines on several POs comes in task
  // 13C; until then shipping it is blocked with a clear text.
  const lines = callOffLines(selected.callOff);
  const poNumbers = [...new Set(lines.map((l) => l.poNumber).filter(Boolean))];
  const materials = new Set(lines.map((l) => l.materialCode).filter(Boolean));
  const multiPo = poNumbers.length > 1 || materials.size > 1;
  // BL-462a — the deliveries of the call-off and where each one stands.
  const deliveries = selected.deliveries;
  const multi = deliveries.length > 1;
  const openDeliveries = deliveries.filter(isMarkable);
  const formChosen = deliveries.find((d) => d.id === form.deliveryId);
  const chosen =
    formChosen && isMarkable(formChosen)
      ? formChosen
      : (openDeliveries[0] ?? formChosen ?? deliveries[0]);
  // BL-462a — after one delivery is shipped the form moves on to the next
  // delivery still waiting for an ASN, with that delivery's values.
  // BL-463b — the mark opens with the quantity of the batches, and follows it
  // when the supplier saves a changed batch quantity. The effect runs only when
  // the chosen delivery or its batch quantity moves, not on every keystroke.
  const shownKey =
    chosen && isMarkable(chosen) ? `${chosen.id}|${chosen.batchQty}|${chosen.state}` : '';
  const lastShownKey = useRef('');
  useEffect(() => {
    if (!shownKey || shownKey === lastShownKey.current) return;
    lastShownKey.current = shownKey;
    if (!chosen || !isMarkable(chosen)) return;
    const { quantity, expectedArrival } = markDefaults(selected.callOff, chosen);
    setForm({
      ...form,
      deliveryId: multi ? chosen.id : '',
      shippedDate: DECLARED_PRESENT,
      expectedArrival,
      dispatchQty: String(quantity)
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey]);
  /** @param {string} id */
  const pickDelivery = (id) => {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return;
    const { quantity, expectedArrival } = markDefaults(selected.callOff, d);
    setForm({
      ...form,
      deliveryId: d.id,
      shippedDate: DECLARED_PRESENT,
      expectedArrival,
      dispatchQty: String(quantity)
    });
  };
  const firstDraft = deliveries[0]?.asns.find((a) => a.status === 'Draft');
  const showForm = chosen !== undefined && isMarkable(chosen);
  const waitsForPti = deliveries.some((d) => d.state === 'shortfall');
  // BL-463b — a delivery without batch data asks for it first (BatchDataSection),
  // and the mark step says so rather than offering "Mark as shipped".
  const firstNeedsBatch = deliveries.find(
    (d) => d.state === 'awaitingBatch' || d.state === 'waitingRest'
  );
  const needsBatch = firstNeedsBatch !== undefined;
  // The date the mark is compared with: the chosen delivery's own date.
  const agreedDate = multi && chosen ? chosen.date : selected.dueDate;
  return (
    <section className="space-y-3" data-testid="supplier-calloff-dispatch">
      <h3 className="text-label text-text-tertiary uppercase">{t('co.markShipped.title')}</h3>
      {selected.headsUps.length > 0 && (
        <ul className="text-sm space-y-1">
          {selected.headsUps.map((h) => (
            <li key={h.ref}>
              <Data>{`${qty(h.quantity)} ${selected.callOff.uom}`}</Data> ·{' '}
              {t('co.headsUp.line', {
                shipped: formatDate(h.shippedDate),
                arrival: formatDate(h.expectedArrival)
              })}
              {h.source === 'asn' && (
                <>
                  {' '}
                  · <Data>{h.ref}</Data>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {needsBatch && (
        <p
          role="note"
          className="text-sm text-text-secondary"
          data-testid="calloff-mark-needs-batch"
        >
          {t('co.markShipped.needsBatch', { n: (firstNeedsBatch?.seq ?? 0) + 1 })}
        </p>
      )}
      {multiPo ? (
        <p
          role="note"
          className="text-sm text-text-secondary"
          data-testid="supplier-calloff-dispatch-multi-po"
        >
          {t('co.markShipped.multiPo', { pos: poNumbers.join(', ') })}
        </p>
      ) : !multi && firstDraft ? (
        // The mark landed: PTI has the heads-up and the draft waits for step 2.
        <DraftBlock selected={selected} d={deliveries[0]} n={1} multi={false} />
      ) : held ? (
        <>
          {showForm && <p className="text-xs text-text-tertiary">{t('co.markShipped.intro')}</p>}
          {waitsForPti && (
            <p className="text-sm text-text-secondary" data-testid="calloff-mark-waits-pti">
              {t('co.markShipped.waitsForPti')}
            </p>
          )}
          {!showForm &&
            !waitsForPti &&
            !needsBatch &&
            !deliveries.some((d) => d.state === 'draft') && (
              <p className="text-sm text-text-secondary" data-testid="calloff-mark-done">
                {t('co.markShipped.allShipped')}
              </p>
            )}
          {multi && (
            <>
              {showForm && (
                <div>
                  <label htmlFor="co-mark-delivery" className={labelClass}>
                    {t('co.markShipped.delivery')}
                  </label>
                  <select
                    id="co-mark-delivery"
                    data-testid="calloff-mark-delivery"
                    className={inputClass}
                    value={chosen?.id ?? ''}
                    onChange={(e) => pickDelivery(e.target.value)}
                  >
                    {openDeliveries.map((d) => (
                      <option key={d.id} value={d.id}>
                        {t('co.markShipped.deliveryOption', {
                          n: deliveries.indexOf(d) + 1,
                          quantity: qty(d.remainingQty),
                          uom: selected.callOff.uom,
                          date: formatDate(d.date)
                        })}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {deliveries.map((d, i) => (
                <DraftBlock key={d.id} selected={selected} d={d} n={i + 1} multi={multi} />
              ))}
            </>
          )}
          {showForm && (
            <>
              {multi && chosen && (
                <p className="text-sm text-text-secondary" data-testid="calloff-mark-for">
                  {t('co.markShipped.forDelivery', {
                    n: deliveries.indexOf(chosen) + 1
                  })}
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="co-mark-shipped-date" className={labelClass}>
                    {t('co.markShipped.shippedDate')}
                  </label>
                  <input
                    id="co-mark-shipped-date"
                    type="date"
                    className={inputClass}
                    value={form.shippedDate}
                    onChange={(e) => setForm({ ...form, shippedDate: e.target.value })}
                  />
                  <p className="mt-1 text-xs text-text-tertiary">{t('co.markShipped.today')}</p>
                </div>
                <div>
                  <label htmlFor="co-mark-arrival" className={labelClass}>
                    {t('co.markShipped.expectedArrival')}
                  </label>
                  <input
                    id="co-mark-arrival"
                    type="date"
                    className={inputClass}
                    value={form.expectedArrival}
                    onChange={(e) => setForm({ ...form, expectedArrival: e.target.value })}
                  />
                  <p className="mt-1 text-xs text-text-tertiary">
                    {t('co.markShipped.arrivalFromCallOff')}
                  </p>
                </div>
                <div>
                  <label htmlFor="co-mark-qty" className={labelClass}>
                    {t('co.markShipped.quantity', { uom: selected.callOff.uom })}
                  </label>
                  <input
                    id="co-mark-qty"
                    inputMode="decimal"
                    className={inputClass}
                    value={form.dispatchQty}
                    onChange={(e) => setForm({ ...form, dispatchQty: e.target.value })}
                    {...refusedField('co-mark-qty-refusal', qtyRefusal)}
                  />
                  <FieldRefusal id="co-mark-qty-refusal" refusal={qtyRefusal} />
                  <p className="mt-1 text-xs text-text-tertiary">
                    {t('co.markShipped.quantityFromCallOff')}
                  </p>
                </div>
              </div>
              {form.expectedArrival !== '' && form.expectedArrival > agreedDate && (
                <p role="alert" className="text-xs text-warning-hover">
                  {t('co.markShipped.lateWarning')}
                </p>
              )}
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  data-testid="calloff-mark-shipped"
                  disabled={
                    busy ||
                    form.shippedDate === '' ||
                    form.expectedArrival === '' ||
                    !(numberOf(form.dispatchQty) > 0)
                  }
                  onClick={() => void markShipped(selected, form)}
                >
                  {t('co.markShipped.action')}
                </Button>
              </div>
            </>
          )}
        </>
      ) : (
        <HandoffNotice availability={availability} testId="handoff-calloff-mark-shipped" />
      )}
    </section>
  );
};

export default DispatchSection;
