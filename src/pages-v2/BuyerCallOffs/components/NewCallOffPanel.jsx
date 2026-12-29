/** @import React from 'react' */
/* eslint-disable react/no-array-index-key -- BL-462a delivery rows carry no id; two blank rows may exist before typing */
/** @import { CallOffLine, CallOffType } from '@services/data/types' */
/** @import { CallOffForm, Panel, SeriesForm, SeriesResult, SeriesRow, UmbrellaLine } from '../utils' */
/** @import { CallOffSeriesAllocation } from '@services/transitions/callOffRules' */
/** @import { CallOffNeedDateDefault } from '@services/transitions/callOffNeedDate' */
/** @import { RollingDaFigure } from '@services/transitions/demandAnticipationRules' */
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import SidePanel from '@components/ui-v2/SidePanel';
import { formatIDR } from '@lib/format';
import { CALL_OFF_TYPES } from '@services/transitions/callOffRules';
import {
  FieldRefusal,
  inputClass,
  labelClass,
  numberOf,
  qty,
  quantityRefusal,
  refusedField,
  typedQuantityRefusal
} from '../../callOffs/callOffDisplay';
import NewPoSuggestion from './NewPoSuggestion';
import SeriesFields from './SeriesFields';
import { needDateBasisText } from '../../callOffs/needDateDefaults';
import { formTotalQty } from '../utils';

/**
 * @typedef {object} NewCallOffPanelProps
 * @property {Panel} panel Which panel is open: `new` or `series` shows this one.
 * @property {UmbrellaLine | null} panelLine The umbrella line the panel is for; `null` keeps the panel closed.
 * @property {() => void} onClose
 * @property {boolean} planHeld Whether the seat holds `calloff:plan`; otherwise the footer has no actions.
 * @property {boolean} busy A call-off command is in flight.
 * @property {CallOffForm} form The call-off form (page state, so the highlight and prefill links can fill it).
 * @property {(f: CallOffForm) => void} setForm
 * @property {SeriesForm} series
 * @property {(s: SeriesForm) => void} setSeries
 * @property {SeriesRow[]} seriesRows
 * @property {(rows: SeriesRow[]) => void} setSeriesRows
 * @property {string} today The earliest need date (`min`).
 * @property {() => void} previewSeries
 * @property {() => Promise<void>} createSeries Drafts every previewed row, in order.
 * @property {(verb: 'release' | 'draft') => void} createOne Saves the new call-off as a draft or releases it.
 * @property {{ lines: readonly CallOffLine[]; covered: number; missing: number }} allocation BL-461b — where the typed quantity goes over the open PO lines, oldest first.
 * @property {RollingDaFigure | null} daPlan BL-461b — the Demand anticipation figure in force for the supplier and material, or null.
 * @property {CallOffNeedDateDefault | null} needDateInfo The default need-date explanation (BL-460).
 * @property {CallOffSeriesAllocation} [seriesAllocation] BL-464 — the previewed series allocated over the open PO lines in date order.
 * @property {SeriesResult | null} [seriesResult] BL-464 — which call-offs of the series were saved and which were not.
 */

/**
 * REQ-E09-01 — the side panel that creates call-offs on one umbrella line:
 * one call-off (save as draft or release, checked against what remains) or a
 * series of drafts. Moved out of `BuyerCallOffs.jsx` by the Phase 5 page split
 * (no behaviour change).
 * @type {React.FC<NewCallOffPanelProps>}
 */
const NewCallOffPanel = ({
  panel,
  panelLine,
  onClose,
  planHeld,
  busy,
  form,
  setForm,
  series,
  setSeries,
  seriesRows,
  setSeriesRows,
  today,
  previewSeries,
  createSeries,
  createOne,
  allocation,
  daPlan,
  needDateInfo,
  seriesAllocation = { rows: [], missing: 0 },
  seriesResult = null
}) => {
  const { t } = useTranslation();
  // BL-457 — a typed quantity that cannot be used is said on the field, and a
  // row of the series that cannot be drafted holds the whole series.
  const qtyRefusal = typedQuantityRefusal(form.quantity);
  const rowRefused = seriesRows.some((r) => quantityRefusal(r.quantity) !== null);
  // BL-462a — the new call-off opens with 1 delivery; the planner can add more.
  const multi = Array.isArray(form.deliveries) && form.deliveries.length > 0;
  const total = formTotalQty(form, numberOf);
  const uom = panelLine?.line.uom ?? '';
  const deliveryRefused = multi
    ? (form.deliveries ?? []).some((d) => d.date === '' || !(numberOf(d.quantity) > 0))
    : qtyRefusal !== null;
  const showAllocation = multi
    ? !deliveryRefused
    : form.quantity.trim() !== '' && qtyRefusal === null;
  /** @param {{ date?: string; quantity?: string }} patch */
  const setDelivery = (/** @type {number} */ index, patch) => {
    setForm({
      ...form,
      deliveries: (form.deliveries ?? []).map((d, i) => (i === index ? { ...d, ...patch } : d))
    });
  };
  const addDelivery = () => {
    setForm({
      ...form,
      deliveries: multi
        ? [...(form.deliveries ?? []), { date: '', quantity: '' }]
        : [
            { date: form.needDate, quantity: form.quantity },
            { date: '', quantity: '' }
          ]
    });
  };
  /** @param {number} index */
  const removeDelivery = (index) => {
    if (!form.deliveries) return;
    const next = form.deliveries.filter((_, i) => i !== index);
    if (next.length <= 1) {
      setForm({
        ...form,
        deliveries: undefined,
        needDate: next[0]?.date ?? form.needDate,
        quantity: next[0]?.quantity ?? form.quantity
      });
    } else {
      setForm({ ...form, deliveries: next });
    }
  };
  // BL-464 — how many call-offs the preview creates: a row no open PO covers
  // is not created. A row whose typed quantity cannot be read stays listed
  // while the planner fixes it, and still counts in the button's label.
  const seriesCreated = seriesRows.filter((row, i) => {
    const plan = seriesAllocation.rows[i];
    return (plan ? plan.created : false) || quantityRefusal(row.quantity) !== null;
  }).length;
  return (
    <SidePanel
      open={panelLine !== null}
      onClose={onClose}
      title={
        panelLine
          ? t(panel?.kind === 'series' ? 'co.series.title' : 'co.new.title', {
              poNumber: panelLine.po.poNumber
            })
          : ''
      }
      footerActions={
        panelLine && planHeld ? (
          panel?.kind === 'series' ? (
            <Button
              variant="outline"
              disabled={busy || seriesCreated === 0 || rowRefused}
              onClick={() => void createSeries()}
            >
              {t('co.series.create', { count: seriesCreated })}
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                disabled={busy || deliveryRefused || allocation.lines.length === 0}
                onClick={() => createOne('draft')}
              >
                {t('co.new.saveDraft')}
              </Button>
              <Button
                variant="outline"
                disabled={busy || deliveryRefused || allocation.lines.length === 0}
                onClick={() => createOne('release')}
              >
                {t('co.new.release')}
              </Button>
            </>
          )
        ) : undefined
      }
    >
      {panelLine && (
        <div className="space-y-4">
          {/* BL-49 — what the release will be checked against, said before the
                planner types a quantity. */}
          <p className="text-sm text-text-secondary" data-testid="calloff-new-remaining">
            {panelLine.remaining.remainingQty === null
              ? t('co.new.remainingValue', {
                  value: formatIDR(panelLine.remaining.remainingValue)
                })
              : t('co.new.remaining', {
                  quantity: qty(panelLine.remaining.remainingQty),
                  uom: panelLine.line.uom,
                  value: formatIDR(panelLine.remaining.remainingValue)
                })}
          </p>
          <div>
            <label htmlFor="co-type" className={labelClass}>
              {t('co.field.type')}
            </label>
            <select
              id="co-type"
              className={inputClass}
              value={form.type}
              onChange={(e) =>
                setForm({ ...form, type: /** @type {CallOffType} */ (e.target.value) })
              }
            >
              {CALL_OFF_TYPES.map((ty) => (
                <option key={ty} value={ty}>
                  {t(`co.type.${ty}`)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-text-tertiary">{t(`co.type.hint.${form.type}`)}</p>
          </div>
          {panel?.kind === 'new' ? (
            <>
              <div data-testid="calloff-deliveries" className="space-y-3">
                <p className={labelClass}>{t('co.new.deliveries')}</p>
                {multi ? (
                  <div className="space-y-2">
                    {(form.deliveries ?? []).map((d, i) => (
                      <div
                        key={i}
                        data-testid={`calloff-delivery-${i + 1}`}
                        className="border border-border-subtle rounded-md p-2 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-text-tertiary">
                            {t('co.deliveries.line', { n: i + 1 })}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeDelivery(i)}
                            data-testid={`calloff-remove-delivery-${i + 1}`}
                            className="text-xs text-action-hover hover:underline"
                          >
                            {t('co.new.removeDelivery')}
                          </button>
                        </div>
                        <div>
                          <label htmlFor={`co-delivery-${i + 1}-date`} className={labelClass}>
                            {t('co.new.deliveryDate', { n: i + 1 })}
                          </label>
                          <input
                            id={`co-delivery-${i + 1}-date`}
                            type="date"
                            min={today}
                            className={inputClass}
                            value={d.date}
                            onChange={(e) => setDelivery(i, { date: e.target.value })}
                          />
                        </div>
                        <div>
                          <label htmlFor={`co-delivery-${i + 1}-qty`} className={labelClass}>
                            {t('co.new.deliveryQty', { n: i + 1, uom })}
                          </label>
                          <input
                            id={`co-delivery-${i + 1}-qty`}
                            inputMode="numeric"
                            className={inputClass}
                            value={d.quantity}
                            onChange={(e) => setDelivery(i, { quantity: e.target.value })}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div data-testid="calloff-delivery-1" className="space-y-3">
                    <div>
                      <label htmlFor="co-qty" className={labelClass}>
                        {t('co.field.quantity', { uom: panelLine.line.uom })}
                      </label>
                      <input
                        id="co-qty"
                        inputMode="numeric"
                        className={inputClass}
                        value={form.quantity}
                        onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                        {...refusedField('co-qty-refusal', qtyRefusal)}
                      />
                      <FieldRefusal id="co-qty-refusal" refusal={qtyRefusal} />
                    </div>
                    <div>
                      <label htmlFor="co-date" className={labelClass}>
                        {t('co.field.needDate')}
                      </label>
                      <input
                        id="co-date"
                        type="date"
                        min={today}
                        className={inputClass}
                        value={form.needDate}
                        onChange={(e) => setForm({ ...form, needDate: e.target.value })}
                      />
                      {needDateInfo && (
                        <p
                          className="mt-1 text-xs text-text-tertiary"
                          data-testid="calloff-need-date-basis"
                        >
                          {needDateBasisText(t, needDateInfo)}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="secondary"
                    data-testid="calloff-add-delivery"
                    onClick={addDelivery}
                  >
                    {t('co.new.addDelivery')}
                  </Button>
                  {multi && (
                    <span
                      className="text-xs text-text-tertiary"
                      data-testid="calloff-delivery-total"
                    >
                      {t('co.new.deliveryTotal', { quantity: qty(total), uom })}
                    </span>
                  )}
                </div>
              </div>
              {showAllocation && (
                <div className="space-y-2" data-testid="calloff-new-allocation">
                  {allocation.lines.length > 0 && (
                    <div data-testid="calloff-new-lines">
                      <p className={labelClass}>{t('co.new.lines')}</p>
                      <ul className="text-sm space-y-0.5">
                        {allocation.lines.map((l, i) => (
                          <li key={`${l.poId}|${l.poLineId}`} data-testid={`calloff-new-line-${i}`}>
                            <Data>
                              {t('co.new.line', {
                                poNumber: l.poNumber,
                                quantity: qty(l.quantity),
                                uom: panelLine.line.uom
                              })}
                            </Data>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <NewPoSuggestion
                    missing={allocation.missing}
                    supplierId={panelLine.po.supplierId}
                    materialCode={panelLine.line.materialCode}
                    plan={daPlan}
                  />
                </div>
              )}
            </>
          ) : (
            <SeriesFields
              series={series}
              setSeries={setSeries}
              seriesRows={seriesRows}
              setSeriesRows={setSeriesRows}
              today={today}
              previewSeries={previewSeries}
              needDateInfo={needDateInfo}
              seriesAllocation={seriesAllocation}
              seriesResult={seriesResult}
              supplierId={panelLine.po.supplierId}
              materialCode={panelLine.line.materialCode}
              uom={panelLine.line.uom}
              daPlan={daPlan}
            />
          )}
        </div>
      )}
    </SidePanel>
  );
};

export default NewCallOffPanel;
