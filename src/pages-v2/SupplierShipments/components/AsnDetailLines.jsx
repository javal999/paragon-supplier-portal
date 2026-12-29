/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import TermLabel from '@components/ui-v2/TermLabel';
import Data from '@components/ui-v2/Data';
/** @import { ASN } from '@services/data/types' */
import { PicCell, PicHeader } from '../../materials/picDisplay';
import { BlockedStockMarker, approvedIntoBlockedStock } from '../../shipments/ShelfLifeParts';
import { fmtDate } from '../utils';
import { qty } from '../../callOffs/callOffDisplay';

/**
 * The expanded ASN's line-items card: material, PIC, ordered and shipped
 * quantity (short shipments in warning text), lot, manufacturing date (BL-462b)
 * and expiry, with the blocked-stock marker on a line approved into blocked
 * stock. A material with several batches shows one row per batch.
 * @type {React.FC<{ asn: ASN }>}
 */
const AsnDetailLines = ({ asn }) => {
  const { t } = useTranslation();
  return (
    <div className="bg-bg-surface border border-border-subtle rounded-md p-4">
      <div className="text-label text-text-tertiary uppercase mb-3">
        {t('supplierShipments.detail.lineItems', {
          count: asn.lineItems.length
        })}
      </div>
      {asn.lineItems.length === 0 ? (
        <div className="text-xs text-text-tertiary">
          {t('supplierShipments.detail.noLineItems')}
        </div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary uppercase">
              <th className="text-left py-1">{t('supplierShipments.lineItems.col.material')}</th>
              <th className="text-left py-1">
                <PicHeader />
              </th>
              <th className="text-right py-1">
                <TermLabel term="asnLineOrdered" />
              </th>
              <th className="text-right py-1">
                <TermLabel term="asnLineShipped" />
              </th>
              <th className="text-right py-1">{t('supplierShipments.lineItems.col.lot')}</th>
              <th className="text-right py-1">{t('fc.asn.col.mfgShort')}</th>
              <th className="text-right py-1">{t('fc.asn.col.expiryShort')}</th>
            </tr>
          </thead>
          <tbody>
            {asn.lineItems.map((li, i) => {
              const short = li.shippedQty < li.orderedQty;
              return (
                <tr
                  key={`${li.poReference ?? ''}|${li.materialCode}|${li.lotNumber}|${li.manufacturingDate ?? ''}|${li.expiryDate ?? ''}`}
                  className="border-t border-border-subtle"
                >
                  <td className="py-1.5">
                    <Data as="div" className="text-[length:var(--fs-caption-1)] text-text-tertiary">
                      {li.materialCode}
                    </Data>
                    {li.poReference ? (
                      <Data
                        as="div"
                        className="text-[length:var(--fs-caption-1)] text-text-tertiary"
                        data-testid={`asn-line-po-${asn.asnNumber}-${li.materialCode}${i > 0 ? `-${i + 1}` : ''}`}
                      >
                        {li.poReference}
                      </Data>
                    ) : null}
                    {/* i18n-defer: mock/sample data (material description) */}
                    <div className="text-text-primary">{li.description}</div>
                  </td>
                  <td className="py-1.5">
                    <PicCell
                      value={li.mrpController}
                      testId={`asn-line-pic-${asn.asnNumber}-${li.materialCode}${i > 0 ? `-${i + 1}` : ''}`}
                    />
                  </td>
                  <td className="py-1.5 text-right text-text-secondary">
                    <Data>{qty(li.orderedQty)}</Data>
                  </td>
                  <td
                    className={`py-1.5 text-right font-semibold ${short ? 'text-warning-hover' : 'text-text-primary'}`}
                  >
                    <Data>{qty(li.shippedQty)}</Data>
                  </td>
                  <td className="py-1.5 text-right text-text-tertiary">
                    <Data>{li.lotNumber}</Data>
                  </td>
                  <td className="py-1.5 text-right text-text-tertiary">
                    <Data
                      data-testid={`asn-line-mfg-${asn.asnNumber}-${li.materialCode}${i > 0 ? `-${i + 1}` : ''}`}
                    >
                      {li.manufacturingDate ? fmtDate(li.manufacturingDate) : '—'}
                    </Data>
                  </td>
                  <td className="py-1.5 text-right text-text-tertiary">
                    <Data>{li.expiryDate ? fmtDate(li.expiryDate) : '—'}</Data>
                    {approvedIntoBlockedStock(asn, li) ? (
                      <div className="mt-1">
                        <BlockedStockMarker
                          testId={`asn-line-blocked-${asn.asnNumber}-${li.materialCode}${i > 0 ? `-${i + 1}` : ''}`}
                        />
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default AsnDetailLines;
