/** @import React from 'react' */
/** @import { CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { AsnLinesRead } from '../../shipments/asnLines' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import { formatNumber } from '@lib/format';
import { singleDeliveryShortfall } from '@services/transitions/poDeliveryRoute';

/**
 * BL-475 — before a short ASN on a one-delivery PO is submitted, the form says
 * which quantity will not be used and that no second ASN is possible. Never a
 * block: the supplier can still submit. Renders nothing for any other PO or a
 * full ASN.
 * @type {React.FC<{
 *   po: PurchaseOrder | undefined;
 *   callOffs: readonly CallOff[];
 *   read: AsnLinesRead;
 * }>}
 */
const SingleDeliveryShortfallNotice = ({ po, callOffs, read }) => {
  const { t } = useTranslation();
  const lines = po
    ? singleDeliveryShortfall(
        po,
        callOffs,
        read.lines.map((l) => ({
          materialCode: l.line.materialCode,
          shippedQty: l.input.shippedQty
        }))
      )
    : [];
  if (lines.length === 0) return null;
  return (
    <div
      data-testid="asn-single-shortfall"
      className="bg-warning-soft border-l-2 border-warning rounded px-4 py-3 text-sm text-text-primary"
    >
      <ul className="space-y-1">
        {lines.map((l) => (
          <li key={l.materialCode} data-testid={`asn-single-not-used-${l.materialCode}`}>
            <Data>{l.materialCode}</Data> ·{' '}
            {t('asn.single.notUsed', {
              qty: formatNumber(l.notUsed),
              uom: l.uom,
              material: l.materialCode
            })}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-text-secondary">{t('asn.single.noSecondAsn')}</p>
    </div>
  );
};

export default SingleDeliveryShortfallNotice;
