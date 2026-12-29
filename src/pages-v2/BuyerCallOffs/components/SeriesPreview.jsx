/** @import React from 'react' */
/** @import { SeriesRow } from '../utils' */
/** @import { CallOffSeriesRow } from '@services/transitions/callOffRules' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import {
  FieldRefusal,
  inputClass,
  quantityRefusal,
  qty,
  refusedField
} from '../../callOffs/callOffDisplay';

/**
 * @typedef {object} SeriesPreviewProps
 * @property {SeriesRow[]} seriesRows The previewed rows (page state).
 * @property {(rows: SeriesRow[]) => void} setSeriesRows
 * @property {readonly CallOffSeriesRow[]} [planRows] BL-464 — each row allocated over the open PO lines.
 * @property {string} [uom]
 */

/**
 * The previewed series: one editable row (quantity, need date) per call-off,
 * with the call-off quantity and PO lines it will be created for (BL-464) and
 * the quantity that no PO covers. A row no open PO covers is not created and
 * is not listed. Renders nothing before a preview. The rows are page state
 * (`seriesRows`), so they survive the panel re-rendering. Moved out of
 * `BuyerCallOffs.jsx` by the Phase 5 page split (no behaviour change).
 * @type {React.FC<SeriesPreviewProps>}
 */
const SeriesPreview = ({ seriesRows, setSeriesRows, planRows = [], uom = '' }) => {
  const { t } = useTranslation();
  // A row is shown when the open PO lines cover it, or while its typed
  // quantity cannot be read (so the planner can fix the value in place).
  const visible = seriesRows
    .map((row, index) => ({ row, index, plan: planRows[index] }))
    .filter(
      ({ row, plan }) => (plan ? plan.created : false) || quantityRefusal(row.quantity) !== null
    );
  if (!(visible.length > 0)) return null;
  return (
    <table className="w-full text-xs" data-testid="calloff-series-preview">
      <thead>
        <tr className="text-text-tertiary uppercase">
          <th className="text-left py-1">#</th>
          <th className="text-left py-1">{t('co.col.quantity')}</th>
          <th className="text-left py-1">{t('co.series.col.callOff')}</th>
          <th className="text-left py-1">{t('co.col.needDate')}</th>
          <th className="text-left py-1">{t('co.series.col.lines')}</th>
        </tr>
      </thead>
      <tbody>
        {visible.map(({ row, index, plan }, n) => (
          <tr key={row.id} className="border-t border-border-subtle">
            <td className="py-1.5 pr-2">
              <Data>{n + 1}</Data>
            </td>
            <td className="py-1.5 pr-2">
              <input
                aria-label={t('co.series.rowQty', { n: n + 1 })}
                className={inputClass}
                value={row.quantity}
                onChange={(e) =>
                  setSeriesRows(
                    seriesRows.map((r, j) => (j === index ? { ...r, quantity: e.target.value } : r))
                  )
                }
                {...refusedField(`co-series-row-${row.id}-refusal`, quantityRefusal(row.quantity))}
              />
              <FieldRefusal
                id={`co-series-row-${row.id}-refusal`}
                refusal={quantityRefusal(row.quantity)}
              />
            </td>
            <td className="py-1.5 pr-2 align-top" data-testid={`calloff-series-calloff-${n + 1}`}>
              <Data>
                {t('co.series.callOffValue', { quantity: qty(plan?.quantity ?? 0), uom })}
              </Data>
            </td>
            <td className="py-1.5 align-top">
              <input
                type="date"
                aria-label={t('co.series.rowDate', { n: n + 1 })}
                className={inputClass}
                value={row.date}
                onChange={(e) =>
                  setSeriesRows(
                    seriesRows.map((r, j) => (j === index ? { ...r, date: e.target.value } : r))
                  )
                }
              />
            </td>
            <td className="py-1.5 align-top" data-testid={`calloff-series-lines-${n + 1}`}>
              <ul className="space-y-0.5">
                {(plan?.lines ?? []).map((l) => (
                  <li key={`${l.poId}|${l.poLineId}`}>
                    <Data>
                      {t('co.new.line', {
                        poNumber: l.poNumber,
                        quantity: qty(l.quantity),
                        uom
                      })}
                    </Data>
                  </li>
                ))}
              </ul>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default SeriesPreview;
