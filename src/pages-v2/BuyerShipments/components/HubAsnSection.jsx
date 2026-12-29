/** @import React from 'react' */
/** @import { ASN, Supplier } from '@services/data/types' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import StatusPill from '@components/ui-v2/StatusPill';
import TrackingNumber from '@components/ui-v2/TrackingNumber';
import { formatDateTime } from '@lib/format';
import { useReasonLabel } from '../../admin/reasonCodeDisplay';
import { HUB_ASN_STATUS_VARIANT } from '../const';

/**
 * BL-476 — the ASNs held in the hub's ASN store that a supplier submitted or
 * cancelled (the sample shipments table stays the sample set). An ASN already
 * in the sample shipments is not listed here again — the caller leaves it out.
 * @type {React.FC<{ asns: readonly ASN[]; supplierById: Map<string, Supplier> }>}
 */
const HubAsnSection = ({ asns, supplierById }) => {
  const { t } = useTranslation();
  const reasonLabel = useReasonLabel();
  return (
    <section
      className="border border-border-subtle rounded-lg bg-bg-surface mb-6 overflow-x-auto"
      data-testid="hub-asn-section"
      aria-label={t('shipments.hubAsns.title')}
    >
      <h2 className="text-sm font-semibold text-text-primary px-4 py-3 border-b border-border-subtle">
        {t('shipments.hubAsns.title')}
      </h2>
      <p className="px-4 pt-3 text-xs text-text-tertiary">{t('shipments.hubAsns.hint')}</p>
      {asns.length === 0 ? (
        <p className="px-4 py-4 text-sm text-text-tertiary">{t('shipments.hubAsns.empty')}</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {asns.map((a) => (
            <li
              key={a.asnNumber}
              data-testid={`hub-asn-${a.asnNumber}`}
              className="px-4 py-3 flex flex-wrap items-center gap-3 text-sm"
            >
              <Data className="font-semibold text-text-primary">{a.asnNumber}</Data>
              <StatusPill variant={HUB_ASN_STATUS_VARIANT[a.status]}>{a.status}</StatusPill>
              <Data className="text-text-secondary">{a.poReference}</Data>
              <span className="text-text-secondary">
                {supplierById.get(a.supplierId)?.name ?? a.supplierId}
              </span>
              {a.carrier && a.carrier !== '—' && (
                <span className="text-text-secondary">{a.carrier}</span>
              )}
              <TrackingNumber
                threePlId={a.threePlId}
                trackingNumber={a.trackingNumber}
                className="text-text-secondary"
                testId={`hub-asn-tracking-${a.asnNumber}`}
              />
              {a.eta && <Data className="text-text-secondary">{a.eta}</Data>}
              {a.cancelReason && (
                <div className="w-full text-xs" data-testid={`hub-asn-cancelled-${a.asnNumber}`}>
                  <span className="text-danger">
                    {t('shipments.hubAsns.cancelled', {
                      reason: reasonLabel('asnCancel', a.cancelReason, 'record'),
                      time: formatDateTime(a.cancelledAt)
                    })}
                  </span>
                  {a.cancelNote && (
                    <span className="text-text-secondary">
                      {' '}
                      · {t('shipments.hubAsns.note', { note: a.cancelNote })}
                    </span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default HubAsnSection;
