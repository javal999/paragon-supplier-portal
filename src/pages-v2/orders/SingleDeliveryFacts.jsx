/** @import React from 'react' */
/** @import { CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import { formatNumber } from '@lib/format';
import { singleDeliveryNotUsed } from '@services/transitions/poDeliveryRoute';

/**
 * BL-475 — what a finished one-delivery PO shows on the order (both personas):
 * "Finished after 1 delivery" and the quantity of each line that is not used.
 * Renders nothing for any PO that is not a finished one-delivery PO.
 * @type {React.FC<{
 *   po: PurchaseOrder;
 *   callOffs?: readonly CallOff[];
 *   receipts?: readonly Pick<GoodsReceipt, 'poNumber' | 'status' | 'inspectionResults'>[];
 * }>}
 */
const SingleDeliveryFacts = ({ po, callOffs = [], receipts = [] }) => {
  const { t } = useTranslation();
  const lines = singleDeliveryNotUsed(po, callOffs, receipts);
  if (lines.length === 0) return null;
  return (
    <section
      data-testid="po-single-delivery-finished"
      className="bg-bg-hover border-l-2 border-border-subtle rounded px-4 py-3"
    >
      <h3 className="text-label text-text-tertiary uppercase mb-1">
        {t('oc.singleDelivery.finished')}
      </h3>
      <p className="text-xs text-text-secondary mb-2">{t('oc.singleDelivery.desc')}</p>
      <ul className="space-y-1 text-sm text-text-primary">
        {lines.map((l) => (
          <li key={l.lineId} data-testid={`po-not-used-${l.lineId}`}>
            <Data>{l.materialCode}</Data> ·{' '}
            {t('oc.singleDelivery.notUsed', {
              qty: formatNumber(l.notUsed),
              uom: l.uom
            })}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SingleDeliveryFacts;
