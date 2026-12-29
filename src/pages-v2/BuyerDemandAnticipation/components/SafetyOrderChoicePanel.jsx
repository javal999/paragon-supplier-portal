/** @import React from 'react' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import Button from '@components/ui-v2/Button';
import { formatNumber } from '@lib/format';
import { useSafetyOrderChoiceCommand } from '@services/query/commandHooks';
import {
  isPieceUom,
  safetyOrderChoiceKey,
  safetyOrderChoiceRefusal
} from '@services/transitions/safetyOrderChoiceRules';
/** @import { DemandAnticipationRow } from '@services/transitions/demandAnticipationRules' */
import { inputClass, labelClass } from '../../inventory/inventoryDisplay';
import { weekLabel } from '../display';

// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the planner's safety-order choice for DA week 1: keep,
// change or remove it for the current planning week with a reason. The
// calculated value stays the input of ROP Order, ROP Fisik and max stock; only
// DA week 1 uses the choice. The last 4 published planning weeks are shown.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The translated form message for a refusal code returned by the shared rule.
 * @param {import('i18next').TFunction} t
 * @param {string} reason
 * @returns {string}
 */
function refusalText(t, reason) {
  if (reason.startsWith('SAFETY_ORDER_CHOICE_REASON_REQUIRED'))
    return t('demandAnt.safety.refusal.reason');
  if (reason.startsWith('SAFETY_ORDER_CHOICE_NEGATIVE'))
    return t('demandAnt.safety.refusal.negative');
  if (reason.startsWith('SAFETY_ORDER_CHOICE_DECIMAL'))
    return t('demandAnt.safety.refusal.decimal');
  if (reason.startsWith('SAFETY_ORDER_CHOICE_NOT_NUMBER'))
    return t('demandAnt.safety.refusal.number');
  if (
    reason.startsWith('SAFETY_ORDER_CHOICE_WEEK_MISMATCH') ||
    reason.startsWith('SAFETY_ORDER_CHOICE_STALE_WEEK')
  )
    return t('demandAnt.safety.refusal.week');
  if (reason.startsWith('SAFETY_ORDER_CHOICE_NO_PLAN')) return t('demandAnt.safety.refusal.noPlan');
  return t('demandAnt.safety.refusal.failed');
}

/**
 * @type {React.FC<{
 *   row: DemandAnticipationRow;
 *   rowKey: string;
 *   currentWeek: string;
 *   held: boolean;
 * }>}
 */
const SafetyOrderChoicePanel = ({ row, rowKey, currentWeek, held }) => {
  const { t } = useTranslation();
  const choice = useSafetyOrderChoiceCommand();
  const info = row.safetyOrderChoice ?? {
    calculated: row.today.safetyOrder,
    used: row.today.safetyOrderUsed,
    value: null,
    reason: null,
    setAt: null,
    setBy: null
  };
  const [rawValue, setRawValue] = useState(String(info.used));
  const [reason, setReason] = useState(info.reason ?? '');
  const [error, setError] = useState('');
  const editable = held && row.planningWeek === currentWeek;
  const differs = info.used !== info.calculated;
  const history = row.safetyOrderHistory ?? [];

  /** @param {React.FormEvent} e */
  const submit = async (e) => {
    e.preventDefault();
    const value = rawValue.trim() === '' ? '' : Number(rawValue);
    const key = safetyOrderChoiceKey(row.planningWeek, row.supplierId, row.materialCode);
    const refusal = safetyOrderChoiceRefusal({
      key,
      payload: {
        planningWeek: row.planningWeek,
        safetyOrderChoiceValue: value,
        safetyOrderChoiceReason: reason
      },
      currentWeek,
      uom: row.uom,
      calculated: info.calculated
    });
    if (refusal) {
      setError(refusalText(t, refusal));
      return;
    }
    setError('');
    const result = await choice.mutateAsync({
      planningWeek: row.planningWeek,
      supplierId: row.supplierId,
      materialCode: row.materialCode,
      value: /** @type {number} */ (value),
      reason
    });
    if (result.status === 'failed') {
      setError(refusalText(t, result.reason ?? ''));
      return;
    }
    // BL-481a — a saved choice clears the reason, so a second change needs its own.
    setReason('');
  };

  return (
    <section
      className="px-4 py-3 border-t border-border-subtle"
      data-testid={`dant-safety-choice-${rowKey}`}
      aria-label={t('demandAnt.safety.title')}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-1">
        <h3 className="text-sm font-semibold text-text-primary">{t('demandAnt.safety.title')}</h3>
        <span className="text-sm text-text-primary" data-testid={`dant-safety-figures-${rowKey}`}>
          {differs
            ? t('demandAnt.safety.diff', {
                calculated: formatNumber(info.calculated),
                used: formatNumber(info.used)
              })
            : t('demandAnt.safety.calculated', { calculated: formatNumber(info.calculated) })}
        </span>
      </div>
      {differs && info.reason !== null && (
        <p
          className="text-xs text-text-secondary mb-2"
          data-testid={`dant-safety-reason-${rowKey}`}
        >
          {t('demandAnt.safety.reason', { reason: info.reason })}
        </p>
      )}
      <div
        className="text-xs text-text-tertiary mb-2"
        data-testid={`dant-safety-history-${rowKey}`}
      >
        <span>{t('demandAnt.safety.history')}</span>
        <ul className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
          {history.map((h) => (
            <li key={h.week} data-testid={`dant-safety-history-${rowKey}-${h.week}`}>
              {weekLabel(h.week)}:{' '}
              <Data>
                {h.safety === null ? t('demandAnt.safety.notPublished') : formatNumber(h.safety)}
              </Data>
            </li>
          ))}
        </ul>
      </div>
      {editable ? (
        <form className="flex flex-wrap items-end gap-3" noValidate onSubmit={submit}>
          <label className="block">
            <span className={labelClass}>{t('demandAnt.safety.inputLabel')}</span>
            <input
              type="number"
              min="0"
              step={isPieceUom(row.uom) ? '1' : 'any'}
              className={`${inputClass} w-32 font-mono`}
              data-testid={`dant-safety-value-${rowKey}`}
              value={rawValue}
              onChange={(e) => {
                setRawValue(e.target.value);
                setError('');
              }}
            />
          </label>
          <label className="block min-w-[16rem] flex-1">
            <span className={labelClass}>{t('demandAnt.safety.reasonLabel')}</span>
            <input
              type="text"
              className={inputClass}
              placeholder={t('demandAnt.safety.reasonPlaceholder')}
              data-testid={`dant-safety-reason-input-${rowKey}`}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
            />
          </label>
          <Button
            type="submit"
            variant="outline"
            disabled={choice.isPending}
            data-testid={`dant-safety-save-${rowKey}`}
          >
            {t('demandAnt.safety.save')}
          </Button>
          {error !== '' && (
            <p
              role="alert"
              className="w-full text-xs text-danger"
              data-testid={`dant-safety-refusal-${rowKey}`}
            >
              {error}
            </p>
          )}
        </form>
      ) : held ? (
        <p className="text-xs text-text-tertiary" data-testid={`dant-safety-readonly-${rowKey}`}>
          {t('demandAnt.safety.onlyCurrent')}
        </p>
      ) : null}
    </section>
  );
};

export default SafetyOrderChoicePanel;
