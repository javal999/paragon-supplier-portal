/** @import React from 'react' */
/** @import { ReleaseCadence } from '@services/delivery/types' */
/** @import { SeriesForm, SeriesRow } from '../utils' */
/** @import { CallOffNeedDateDefault } from '@services/transitions/callOffNeedDate' */
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import { CALL_OFF_CADENCES } from '@services/transitions/callOffRules';
import {
  FieldRefusal,
  inputClass,
  labelClass,
  refusedField,
  typedQuantityRefusal
} from '../../callOffs/callOffDisplay';
import SeriesPreview from './SeriesPreview';
import { needDateBasisText } from '../../callOffs/needDateDefaults';

/**
 * @typedef {object} SeriesFieldsProps
 * @property {SeriesForm} series The series form (page state).
 * @property {(s: SeriesForm) => void} setSeries
 * @property {SeriesRow[]} seriesRows The previewed rows (page state).
 * @property {(rows: SeriesRow[]) => void} setSeriesRows
 * @property {string} today The earliest first need date (`min`).
 * @property {() => void} previewSeries Generates the rows from the form.
 * @property {CallOffNeedDateDefault | null} [needDateInfo] The default need-date explanation (BL-460).
 */

/**
 * REQ-E09-01 — the series form of the new call-off panel: total, quantity per
 * call-off, cadence and first need date, the Preview button, and the editable
 * preview. Renders a fragment, so its elements sit in the panel as before.
 * Moved out of `BuyerCallOffs.jsx` by the Phase 5 page split (no behaviour
 * change).
 * @type {React.FC<SeriesFieldsProps>}
 */
const SeriesFields = ({
  series,
  setSeries,
  seriesRows,
  setSeriesRows,
  today,
  previewSeries,
  needDateInfo = null
}) => {
  const { t } = useTranslation();
  // BL-457 — a quantity that cannot be used gave an empty preview without a word.
  const totalRefusal = typedQuantityRefusal(series.total);
  const eachRefusal = typedQuantityRefusal(series.perCallOff);
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="co-series-total" className={labelClass}>
            {t('co.series.total')}
          </label>
          <input
            id="co-series-total"
            inputMode="numeric"
            className={inputClass}
            value={series.total}
            onChange={(e) => setSeries({ ...series, total: e.target.value })}
            {...refusedField('co-series-total-refusal', totalRefusal)}
          />
          <FieldRefusal id="co-series-total-refusal" refusal={totalRefusal} />
        </div>
        <div>
          <label htmlFor="co-series-per" className={labelClass}>
            {t('co.series.perCallOff')}
          </label>
          <input
            id="co-series-per"
            inputMode="numeric"
            className={inputClass}
            value={series.perCallOff}
            onChange={(e) => setSeries({ ...series, perCallOff: e.target.value })}
            {...refusedField('co-series-per-refusal', eachRefusal)}
          />
          <FieldRefusal id="co-series-per-refusal" refusal={eachRefusal} />
        </div>
        <div>
          <label htmlFor="co-series-cadence" className={labelClass}>
            {t('co.series.cadence')}
          </label>
          <select
            id="co-series-cadence"
            className={inputClass}
            value={series.cadence}
            onChange={(e) =>
              setSeries({
                ...series,
                cadence: /** @type {ReleaseCadence} */ (e.target.value)
              })
            }
          >
            {CALL_OFF_CADENCES.map((c) => (
              <option key={c} value={c}>
                {t(`co.cadence.${c}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="co-series-first" className={labelClass}>
            {t('co.series.firstDate')}
          </label>
          <input
            id="co-series-first"
            type="date"
            min={today}
            className={inputClass}
            value={series.firstDate}
            onChange={(e) => setSeries({ ...series, firstDate: e.target.value })}
          />
          {needDateInfo && (
            <p className="mt-1 text-xs text-text-tertiary" data-testid="calloff-need-date-basis">
              {needDateBasisText(t, needDateInfo)}
            </p>
          )}
        </div>
      </div>
      <Button
        variant="secondary"
        disabled={totalRefusal !== null || eachRefusal !== null}
        onClick={previewSeries}
      >
        {t('co.series.preview')}
      </Button>
      <p className="text-xs text-text-tertiary">{t('co.series.hint')}</p>
      <SeriesPreview seriesRows={seriesRows} setSeriesRows={setSeriesRows} />
    </>
  );
};

export default SeriesFields;
