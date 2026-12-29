/** @import React from 'react' */
/** @import { MaterialSafetyStockView } from '@services/data/types' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { usePtiMaxStockSet } from '@services/query/commandHooks';
import { ptiMaxStockRefusal } from '@services/transitions/ptiMaxStockRules';
/** @import { ActorAttribution } from '@lib/enforcement' */
/** @import { Uom } from '@services/sdc/types' */
import { inputClass, labelClass } from '../inventory/inventoryDisplay';

// ─────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — PTI's max stock for the material, on Safety stock
// targets: ONE value per material, entered by the Material Planner with a start
// date and a reason; every change is a new row in the history.
//   · the value in force: the entered row with the latest start date up to
//     today; until one is in force the calculated value (ROP Fisik + 1 minimum
//     delivery) is used and marked "Calculated, not yet set";
//   · the warning when the entered value is below ROP Fisik + 1 minimum
//     delivery — the value is still saved and counts;
//   · the form calls the same `ptiMaxStockRefusal` the command layer calls; a
//     seat without the planner's atom reads the notice, not the form.
// ─────────────────────────────────────────────────────────────────────────────

const fieldClass = `${inputClass} w-full`;

/**
 * The portal's fixed label for an act no person can be named for (C10 §6.2).
 * @param {(k: string) => string} t
 * @param {ActorAttribution} a
 */
const byLabel = (t, a) =>
  a.kind === 'RESOLVED' ? a.person.displayName : t('sst.ptiMax.history.unattributed');

/**
 * @type {React.FC<{
 *   materialCode: string;
 *   uom: Uom;
 *   ptiMax: MaterialSafetyStockView['ptiMax'];
 * }>}
 */
export const PtiMaxStockPanel = ({ materialCode, uom, ptiMax }) => {
  const { t } = useTranslation();
  const availability = useVerbAvailability('ptimaxstock:set');
  const toast = useToast().toast;
  const refusalText = useRefusalText();
  const setMax = usePtiMaxStockSet();
  const [quantity, setQuantity] = useState('');
  const [startDate, setStartDate] = useState('');
  const [reason, setReason] = useState('');

  const parsed = quantity.trim() === '' ? NaN : Number(quantity.trim());
  const refusal = ptiMaxStockRefusal({ quantity: parsed, startDate, reason });
  const invalid = quantity.trim() !== '' || startDate !== '' || reason.trim() !== '';

  const save = async () => {
    if (refusal !== null) return;
    const result = await setMax.mutateAsync({
      materialCode,
      quantity: parsed,
      startDate,
      reason
    });
    if (result.status === 'failed') {
      toast({
        variant: 'error',
        title: t('sst.ptiMax.refused', {
          reason: refusalText(result.reason) ?? result.reason ?? ''
        })
      });
      return;
    }
    toast({
      variant: 'success',
      title: t('sst.ptiMax.saved', {
        material: materialCode,
        qty: formatNumber(parsed),
        uom
      })
    });
    setQuantity('');
    setStartDate('');
    setReason('');
  };

  return (
    <section
      className="mt-4 border-t border-border-subtle pt-4"
      data-testid={`sst-pti-max-${materialCode}`}
    >
      <h3 className="text-sm font-semibold text-text-primary mb-1">{t('sst.ptiMax.title')}</h3>
      <p className="text-xs text-text-tertiary mb-2">{t('sst.ptiMax.intro')}</p>
      <div className="flex flex-wrap items-baseline gap-2 mb-2">
        {ptiMax.value === null ? (
          <span
            className="text-xs text-text-tertiary"
            data-testid={`sst-pti-max-value-${materialCode}`}
          >
            {t('sst.ptiMax.unavailable')}
          </span>
        ) : (
          <Data data-testid={`sst-pti-max-value-${materialCode}`}>
            {`${formatNumber(ptiMax.value)} ${uom}`}
          </Data>
        )}
        {ptiMax.source === 'calculated' && ptiMax.value !== null ? (
          <span
            className="text-xs text-text-tertiary"
            data-testid={`sst-pti-max-source-${materialCode}`}
          >
            {t('sst.ptiMax.calculated')}
          </span>
        ) : null}
      </div>
      {ptiMax.source === 'entered' && ptiMax.inForce !== null ? (
        <p
          className="text-xs text-text-secondary mb-2"
          data-testid={`sst-pti-max-inforce-${materialCode}`}
        >
          {t('sst.ptiMax.inForce', {
            date: formatDate(ptiMax.inForce.startDate),
            reason: ptiMax.inForce.reason
          })}
        </p>
      ) : null}
      {ptiMax.warning ? (
        <p
          className="text-sm text-warning-hover mb-2"
          role="status"
          data-testid={`sst-pti-max-warning-${materialCode}`}
        >
          {t('sst.ptiMax.warning', {
            floor: formatNumber(ptiMax.threshold ?? 0),
            uom
          })}
        </p>
      ) : null}
      {availability.kind === 'held' ? (
        <div className="space-y-2" data-testid={`sst-pti-max-form-${materialCode}`}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className={labelClass}>{t('sst.ptiMax.label.quantity', { uom })}</span>
              <input
                className={fieldClass}
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                data-testid={`sst-pti-max-input-${materialCode}`}
              />
            </label>
            <label className="block">
              <span className={labelClass}>{t('sst.ptiMax.label.startDate')}</span>
              <input
                className={fieldClass}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                data-testid={`sst-pti-max-start-${materialCode}`}
              />
            </label>
            <label className="block">
              <span className={labelClass}>{t('sst.ptiMax.label.reason')}</span>
              <input
                className={fieldClass}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                data-testid={`sst-pti-max-reason-${materialCode}`}
              />
            </label>
          </div>
          {refusal !== null && invalid ? (
            <p
              className="text-sm text-danger"
              role="alert"
              data-testid={`sst-pti-max-invalid-${materialCode}`}
            >
              {t('sst.ptiMax.invalid')}
            </p>
          ) : null}
          <Button
            variant="outline"
            disabled={refusal !== null || setMax.isPending}
            aria-describedby={
              refusal !== null && invalid ? `sst-pti-max-invalid-${materialCode}` : undefined
            }
            onClick={() => void save()}
            data-testid={`sst-pti-max-save-${materialCode}`}
          >
            {t('sst.ptiMax.save')}
          </Button>
        </div>
      ) : (
        <HandoffNotice availability={availability} testId="handoff-pti-max" />
      )}
      <div className="mt-4" data-testid={`sst-pti-max-history-${materialCode}`}>
        <h4 className="text-label uppercase text-text-tertiary mb-1">
          {t('sst.ptiMax.history.title')}
        </h4>
        {ptiMax.history.length === 0 ? (
          <p className="text-xs text-text-tertiary" data-testid="sst-pti-max-history-empty">
            {t('sst.ptiMax.history.empty')}
          </p>
        ) : (
          <ul className="space-y-3">
            {ptiMax.history.map((c, i) => (
              <li
                // append-only record: the fixed position is the stable key.
                // eslint-disable-next-line react/no-array-index-key -- append-only record: index i is the entry's fixed position
                key={`${c.setAt}-${i}`}
                data-testid="sst-pti-max-history-row"
                className="text-sm"
              >
                <div className="text-text-secondary">
                  <span className="text-text-tertiary">{t('sst.ptiMax.history.before')} </span>
                  {c.previous === null ? (
                    <span className="text-text-tertiary">
                      {t('sst.ptiMax.history.calculatedBefore')}
                    </span>
                  ) : (
                    <Data>{`${formatNumber(c.previous)} ${uom}`}</Data>
                  )}
                  {' → '}
                  <span className="text-text-tertiary">{t('sst.ptiMax.history.after')} </span>
                  <Data>{`${formatNumber(c.quantity)} ${uom}`}</Data>
                  {' · '}
                  <span className="text-text-tertiary">{t('sst.ptiMax.history.start')} </span>
                  <Data>{formatDate(c.startDate)}</Data>
                </div>
                <div className="text-xs text-text-secondary">{c.reason}</div>
                <div className="flex items-baseline justify-between gap-2 text-xs text-text-tertiary">
                  <span>{t('sst.ptiMax.history.by', { by: byLabel(t, c.setBy) })}</span>
                  <Data className="whitespace-nowrap">{formatDateTime(c.setAt)}</Data>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default PtiMaxStockPanel;
