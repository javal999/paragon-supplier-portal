/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
/** @import { AvailableBatch } from '@services/transitions/fulfilmentRules' */
/** @import { LineEntry } from '../../shipments/asnLines' */
import { batchModeOf } from '../../shipments/asnLines';
import { TYPE_BATCH, inputClass } from '../const';
import { fmtDate } from '../utils';
import { qty } from '../../callOffs/callOffDisplay';

/**
 * MR-6 BR-01 to BR-04 — the batch field. With declared batches on offer it is
 * a picker showing batch, available quantity and expiry, and picking one fills
 * the expiry (and the manufacturing date when the batch carries one); the
 * supplier may still type a batch instead (edge case 4). Without any, it is
 * free text, marked as not in declared stock. BL-462b — with several batches
 * of one material (`multi`), the label names the batch row (`batchNo`).
 * @type {React.FC<{ materialCode: string; entry: LineEntry; options: readonly AvailableBatch[]; onChange: (patch: Partial<LineEntry>) => void; disabled?: boolean; multi?: boolean; batchNo?: number; }>}
 */
const BatchCell = ({
  materialCode,
  entry,
  options,
  onChange,
  disabled = false,
  multi = false,
  batchNo = 1
}) => {
  const { t } = useTranslation();
  const mode = batchModeOf(entry, options);
  const batchLabel = multi
    ? t('fc.asn.batchForN', { material: materialCode, n: batchNo })
    : t('fc.asn.batchFor', { material: materialCode });
  const typedLabel =
    options.length > 0
      ? multi
        ? t('fc.asn.batch.typedForN', { material: materialCode, n: batchNo })
        : t('fc.asn.batch.typedFor', { material: materialCode })
      : batchLabel;
  const typed = (
    <>
      <input
        type="text"
        aria-label={typedLabel}
        value={entry.batch}
        disabled={disabled}
        onChange={(ev) => onChange({ batch: ev.target.value, batchSource: 'typed' })}
        placeholder={t('supplierShipments.placeholder.batch')}
        className={`${inputClass} min-w-[110px] ${options.length > 0 ? 'mt-1' : ''}`}
      />
      <div className="mt-1 text-[length:var(--fs-label-3)] text-text-tertiary">
        {t('fc.asn.batch.notDeclaredNote')}
      </div>
    </>
  );
  if (options.length === 0) return typed;
  /** @param {string} value */
  const pick = (value) => {
    if (value === TYPE_BATCH) {
      onChange({ batch: '', batchSource: 'typed' });
      return;
    }
    const o = options.find((x) => x.batchNumber === value);
    onChange({
      batch: value,
      batchSource: 'declared',
      expiry: o?.expiryDate ?? '',
      manufacturingDate: o?.manufacturingDate ?? ''
    });
  };
  return (
    <>
      <select
        aria-label={batchLabel}
        value={mode === 'declared' ? entry.batch.trim() : TYPE_BATCH}
        disabled={disabled}
        onChange={(ev) => pick(ev.target.value)}
        className={`${inputClass} min-w-[160px]`}
      >
        <option value="">{t('fc.asn.batch.choose')}</option>
        {options.map((o) => (
          <option key={o.batchNumber} value={o.batchNumber}>
            {o.expiryDate
              ? t('fc.asn.batch.option', {
                  batch: o.batchNumber,
                  available: qty(o.available),
                  expiry: fmtDate(o.expiryDate)
                })
              : t('fc.asn.batch.optionNoExpiry', {
                  batch: o.batchNumber,
                  available: qty(o.available)
                })}
          </option>
        ))}
        <option value={TYPE_BATCH}>{t('fc.asn.batch.typeOther')}</option>
      </select>
      {mode === 'typed' ? typed : null}
    </>
  );
};

export default BatchCell;
