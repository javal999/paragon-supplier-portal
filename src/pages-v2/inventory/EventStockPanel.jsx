/** @import React from 'react' */
/** @import { InventoryPosition } from '@services/data/types' */
import { useTranslation } from 'react-i18next';
import Table from '@components/ui-v2/Table';
import TableHeader, { TableHeaderCell } from '@components/ui-v2/TableHeader';
import TableRow from '@components/ui-v2/TableRow';
import TableCell from '@components/ui-v2/TableCell';
import Data from '@components/ui-v2/Data';
import StatusPill from '@components/ui-v2/StatusPill';
import { formatDate } from '@lib/format';
import { qtyOf } from '../materialPlan/planDisplay';

// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — the event stock the supplier keeps, on its own stock
// page: the event, its dates and the quantity to keep, for its own materials
// only (the rows are the supplier's own). Before a CNY or Typhoon window
// starts the quantity includes the Material Buffer part and is marked
// "Expected"; while the event runs it is the supplier's part of the strategic
// buffer shown. Every figure is the read's (`InventoryPosition.eventStock`,
// `supplierEventStock`); none is computed here. Renders nothing when no split
// has a running or upcoming window.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @type {React.FC<{ rows: readonly InventoryPosition[] }>}
 */
export const SupplierEventStock = ({ rows }) => {
  const { t } = useTranslation();
  const items = rows.flatMap((p) => (p.eventStock ?? []).map((e) => ({ p, e })));
  if (items.length === 0) return null;
  return (
    <section
      className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm p-4 mb-5"
      data-testid="sup-event-stock"
    >
      <h2 className="text-section text-text-primary">{t('inv.eventStock.title')}</h2>
      <p className="text-xs text-text-tertiary mb-3">{t('inv.eventStock.intro')}</p>
      <Table>
        <TableHeader>
          <TableHeaderCell>{t('inv.eventStock.col.material')}</TableHeaderCell>
          <TableHeaderCell>{t('inv.eventStock.col.event')}</TableHeaderCell>
          <TableHeaderCell>{t('inv.eventStock.col.dates')}</TableHeaderCell>
          <TableHeaderCell className="text-right">
            {t('inv.eventStock.col.quantity')}
          </TableHeaderCell>
        </TableHeader>
        <tbody>
          {items.map(({ p, e }) => (
            <TableRow
              key={`${p.materialCode}-${e.kind}`}
              data-testid={`sup-event-stock-${p.materialCode}-${e.kind}`}
            >
              <TableCell>
                <Data className="text-xs font-bold text-text-primary">{p.materialCode}</Data>
                <div className="text-sm text-text-primary">{p.materialLabel}</div>
              </TableCell>
              <TableCell>
                <span className="text-sm text-text-primary">{t(`eventStock.kind.${e.kind}`)}</span>
                {e.expected ? (
                  <span
                    className="ml-2"
                    data-testid={`sup-event-stock-expected-${p.materialCode}-${e.kind}`}
                  >
                    <StatusPill variant="info">{t('inv.eventStock.expected')}</StatusPill>
                  </span>
                ) : null}
              </TableCell>
              <TableCell>
                <span className="text-sm text-text-secondary">
                  {t('inv.eventStock.dates', {
                    from: formatDate(e.startsOn),
                    to: formatDate(e.endsOn)
                  })}
                </span>
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
                {e.quantity === null ? (
                  <span className="text-xs text-text-tertiary">
                    {t('inv.eventStock.noQuantity')}
                  </span>
                ) : (
                  <>
                    <Data>{`${qtyOf(e.quantity, /** @type {any} */ (p.uom))} ${p.uom}`}</Data>
                    <span className="block text-xs text-text-tertiary">
                      {t('inv.eventStock.share', { pct: e.pct })}
                    </span>
                  </>
                )}
              </TableCell>
            </TableRow>
          ))}
        </tbody>
      </Table>
    </section>
  );
};

export default SupplierEventStock;
