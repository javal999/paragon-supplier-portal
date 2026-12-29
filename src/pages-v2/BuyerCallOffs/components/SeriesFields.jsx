/** @import React from 'react' */
/** @import { ReleaseCadence } from '@services/delivery/types' */
/** @import { SeriesForm, SeriesResult, SeriesResultItem, SeriesRow } from '../utils' */
/** @import { CallOffSeriesAllocation } from '@services/transitions/callOffRules' */
/** @import { CallOffNeedDateDefault } from '@services/transitions/callOffNeedDate' */
/** @import { RollingDaFigure } from '@services/transitions/demandAnticipationRules' */
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import { formatDate } from '@lib/format';
import { CALL_OFF_CADENCES } from '@services/transitions/callOffRules';
import {
  FieldRefusal,
  inputClass,
  labelClass,
  qty,
  refusedField,
  typedQuantityRefusal
} from '../../callOffs/callOffDisplay';
import NewPoSuggestion from './NewPoSuggestion';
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
 * @property {CallOffSeriesAllocation} [seriesAllocation] BL-464 — the previewed series allocated over the open PO lines in date order.
 * @property {SeriesResult | null} [seriesResult] BL-464 — which call-offs were saved and which were not.
 * @property {string} [supplierId]
 * @property {string} [materialCode]
 * @property {string} [uom]
 * @property {RollingDaFigure | null} [daPlan] BL-461b — the Demand anticipation figure in force, or null.
 */

/**
 * REQ-E09-01 — the series form of the new call-off panel: total, quantity per
 * call-off, cadence and first need date, the Preview button, and the editable
 * preview. BL-464 adds the PO lines of each call-off, the quantity no open PO
 * covers with the NewPoSuggestion once for the whole series, and which
 * call-offs were saved and which were not when one is refused. Renders a
 * fragment, so its elements sit in the panel as before.
 * @type {React.FC<SeriesFieldsProps>}
 */
const SeriesFields = ({
  series,
  setSeries,
  seriesRows,
  setSeriesRows,
  today,
  previewSeries,
  needDateInfo = null,
  seriesAllocation = { rows: [], missing: 0 },
  seriesResult = null,
  supplierId = '',
  materialCode = '',
  uom = '',
  daPlan = null
}) => {
  const { t } = useTranslation();
  // BL-457 — a quantity that cannot be used gave an empty preview without a word.
  const totalRefusal = typedQuantityRefusal(series.total);
  const eachRefusal = typedQuantityRefusal(series.perCallOff);
  /** @param {SeriesResultItem} item */
  const itemText = (item) =>
    t('co.series.item', {
      n: item.n,
      date: formatDate(item.date),
      quantity: qty(item.quantity),
      uom
    });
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
      <SeriesPreview
        seriesRows={seriesRows}
        setSeriesRows={setSeriesRows}
        planRows={seriesAllocation.rows}
        uom={uom}
      />
      {/* BL-464 — the quantity no open PO covers, with the new-PO suggestion
          of BL-461b shown once for the whole series. */}
      {seriesRows.length > 0 && seriesAllocation.missing > 0 ? (
        <NewPoSuggestion
          missing={seriesAllocation.missing}
          supplierId={supplierId}
          materialCode={materialCode}
          plan={daPlan}
        />
      ) : null}
      {/* BL-464 — when one call-off is refused, which were saved and which were not. */}
      {seriesResult && seriesResult.notSaved.length > 0 ? (
        <div role="status" className="space-y-1 text-sm" data-testid="calloff-series-result">
          <p className="text-text-primary" data-testid="calloff-series-saved">
            {seriesResult.saved.length > 0
              ? t('co.series.savedList', { items: seriesResult.saved.map(itemText).join(', ') })
              : t('co.series.savedNone')}
          </p>
          <p className="text-warning-hover" data-testid="calloff-series-not-saved">
            {t('co.series.notSavedList', { items: seriesResult.notSaved.map(itemText).join(', ') })}
          </p>
        </div>
      ) : null}
    </>
  );
};

export default SeriesFields;
