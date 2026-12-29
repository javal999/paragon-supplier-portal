/** @import React from 'react' */
/** @import { FieldNeedDate } from '../hooks/useNeedDates' */
import { useTranslation } from 'react-i18next';
import { formatDate } from '@lib/format';
import { isCallOffDate } from '@services/transitions/callOffRules';
import { inputClass, labelClass } from '../../inventory/inventoryDisplay';
import { needDateBasisText } from '../../callOffs/needDateDefaults';
import { weekLabel } from '../utils';

/**
 * Whether the draft verb takes this need date: a real date, today or later
 * (the hub refuses a past one, `CALLOFF_LINE_VALID`).
 * @param {string} value
 * @param {string} today Hub date `YYYY-MM-DD`.
 */
export const canDraftOn = (value, today) => isCallOffDate(value) && value >= today;

/**
 * @typedef {object} DraftNeedDateProps
 * @property {string} testId The field's test id; the sentence is `<testId>-basis`.
 * @property {FieldNeedDate} date The date in the field and how its default was found.
 * @property {(value: string) => void} onChange
 * @property {string} today The earliest need date (`min`).
 * @property {string} materialCode
 * @property {string} week The row's week, its Monday.
 * @property {string} poNumber The PO the draft lands on.
 */

/**
 * BL-460 — the need date beside one "Create draft call-off" button on What to
 * order, and the sentence that says which date is the default (the Monday of
 * the row's week, or the date from ROP Fisik) or which figure is missing. The
 * label a screen reader hears names the material, the week and the PO: one
 * material and week can have more than one draft button.
 * @type {React.FC<DraftNeedDateProps>}
 */
const DraftNeedDate = ({ testId, date, onChange, today, materialCode, week, poNumber }) => {
  const { t } = useTranslation();
  const { week: usedWeek, info } = date.basis;
  return (
    <div className="mb-2 max-w-[16rem]">
      <label htmlFor={testId} className={labelClass}>
        {t('co.field.needDate')}
      </label>
      <input
        id={testId}
        type="date"
        min={today}
        className={inputClass}
        value={date.value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t('co.needDate.fieldAria', {
          material: materialCode,
          week: weekLabel(week),
          po: poNumber
        })}
        aria-describedby={`${testId}-basis`}
        data-testid={testId}
      />
      <p
        id={`${testId}-basis`}
        className="mt-1 text-xs text-text-tertiary"
        data-testid={`${testId}-basis`}
      >
        {usedWeek === null
          ? needDateBasisText(t, info)
          : t('co.needDate.weekMonday', {
              monday: formatDate(usedWeek),
              date: formatDate(info.needDate)
            })}
      </p>
    </div>
  );
};

export default DraftNeedDate;
