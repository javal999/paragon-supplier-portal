/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
/** @import { ASN } from '@services/data/types' */
import { callOffWarningText } from '../../shipments/CallOffWarnings';
import { fmtDate } from '../utils';
import { formatDateTime } from '@lib/format';
import { qty } from '../../callOffs/callOffDisplay';
import { useReasonLabel } from '../../admin/reasonCodeDisplay';
import { batchLabelText } from '../../shipments/batchChangeText';
import { asnPoSequences } from '@services/transitions/fulfilmentRules';

/**
 * The expanded ASN's shipment-details card: origin, warehouse, cartons,
 * weight, temperature, ship date, packing list, any over-ship reason, and the
 * call-off warnings recorded at submit.
 * @type {React.FC<{ asn: ASN }>}
 */
const AsnDetailFacts = ({ asn }) => {
  const { t } = useTranslation();
  const reasonLabel = useReasonLabel();
  const sequences = asnPoSequences(asn);
  return (
    <div className="bg-bg-surface border border-border-subtle rounded-md p-4">
      <div className="text-label text-text-tertiary uppercase mb-3">
        {t('supplierShipments.detail.heading')}
      </div>
      <dl className="grid grid-cols-[160px_1fr] gap-y-1.5 text-xs">
        <dt className="text-text-tertiary">{t('supplierShipments.detail.origin')}</dt>
        {/* i18n-defer: mock/sample data (origin city) */}
        <dd className="text-text-primary">{asn.details.originCity}</dd>
        <dt className="text-text-tertiary">{t('supplierShipments.detail.destinationWarehouse')}</dt>
        {/* i18n-defer: mock/sample data (warehouse name) */}
        <dd className="text-text-primary">{asn.details.destinationWarehouse}</dd>
        <dt className="text-text-tertiary">{t('supplierShipments.detail.totalCartons')}</dt>
        <dd className="text-text-primary">
          <Data>{asn.details.totalCartons ? qty(asn.details.totalCartons) : '—'}</Data>
        </dd>
        <dt className="text-text-tertiary">{t('supplierShipments.detail.grossWeight')}</dt>
        <dd className="text-text-primary">
          <Data>{asn.details.grossWeightKg ? `${qty(asn.details.grossWeightKg)} kg` : '—'}</Data>
        </dd>
        <dt className="text-text-tertiary">{t('supplierShipments.detail.temperature')}</dt>
        {/* i18n-defer: mock/sample data (temperature requirement) */}
        <dd className="text-text-primary">{asn.details.temperatureRequirement}</dd>
        <dt className="text-text-tertiary">{t('fc.asn.detail.shipDate')}</dt>
        <dd className="text-text-primary">
          <Data>{asn.shipDate ? fmtDate(asn.shipDate) : t('fc.asn.detail.none')}</Data>
        </dd>
        {/* AIB-1 BR-03 / BR-04 (BL-348) — the inbound-upload identity. */}
        <dt className="text-text-tertiary">{t('fc.asn.sequence')}</dt>
        <dd className="text-text-primary">
          <Data>
            {sequences.length > 0
              ? sequences
                  .map((s) => (sequences.length > 1 ? `${s.poNumber} · ${s.sequence}` : s.sequence))
                  .join(', ')
              : t('fc.asn.detail.none')}
          </Data>
        </dd>
        <dt className="text-text-tertiary">{t('fc.asn.externalId')}</dt>
        <dd className="text-text-primary">
          <Data>{asn.externalId ?? t('fc.asn.detail.none')}</Data>
        </dd>
        {/* AIB-2 BR-02 / BR-05 (BL-350) — the Expeditor's acknowledgment, as
            recorded; the supplier sees it without acting on it (BR-04). */}
        <dt className="text-text-tertiary">{t('inbound.ack.label')}</dt>
        <dd className="text-text-primary" data-testid={`asn-acknowledgment-${asn.asnNumber}`}>
          {asn.inboundAcknowledgment
            ? t('inbound.ack.by', {
                name: t(`roles.owner.${asn.inboundAcknowledgment.seatRoles[0] ?? 'expeditor'}`),
                at: formatDateTime(asn.inboundAcknowledgment.acknowledgedAt)
              })
            : t('inbound.ack.none')}
        </dd>
        <dt className="text-text-tertiary">{t('fc.asn.detail.packingList')}</dt>
        <dd className="text-text-primary">{asn.packingListFile ?? t('fc.asn.detail.none')}</dd>
        {asn.overShipReason && (
          <>
            <dt className="text-text-tertiary">{t('fc.asn.detail.overShipReason')}</dt>
            <dd className="text-text-primary">{asn.overShipReason}</dd>
          </>
        )}
        {/* BL-476 — why and when the supplier cancelled it. */}
        {asn.cancelReason && (
          <>
            <dt className="text-text-tertiary">{t('fc.asn.detail.cancelReason')}</dt>
            <dd className="text-text-primary" data-testid={`asn-cancel-reason-${asn.asnNumber}`}>
              {reasonLabel('asnCancel', asn.cancelReason, 'record')}
              {asn.cancelNote ? ` — ${asn.cancelNote}` : ''}
            </dd>
            <dt className="text-text-tertiary">{t('fc.asn.detail.cancelledAt')}</dt>
            <dd className="text-text-primary">
              <Data>{formatDateTime(asn.cancelledAt)}</Data>
            </dd>
          </>
        )}
        {/* MR-6 BR-12 — the warnings shown at submit, as recorded. */}
        {asn.callOffWarnings && asn.callOffWarnings.length > 0 ? (
          <>
            <dt className="text-text-tertiary">{t('co.asn.warn.recorded')}</dt>
            <dd
              className="text-warning-hover"
              data-testid={`asn-recorded-warnings-${asn.asnNumber}`}
            >
              {asn.callOffWarnings.map((w) => callOffWarningText(t, w)).join(' · ')}
            </dd>
          </>
        ) : null}
        {/* BL-462b (CLO-4 BR-04) — every batch the supplier changed against the
            call-off's batch data: the old batch, the new batch and the reason.
            Visible to this supplier and to PTI only (the ASN is scoped). */}
        {asn.batchChanges && asn.batchChanges.length > 0 ? (
          <>
            <dt className="text-text-tertiary">{t('fc.asn.batchChanges.title')}</dt>
            <dd className="text-text-primary" data-testid={`asn-batch-changes-${asn.asnNumber}`}>
              {asn.batchChanges.map((c) => (
                <div
                  key={`${c.poReference ?? ''}|${c.materialCode}|${c.oldBatch?.batchNumber ?? ''}|${c.newBatch.batchNumber}|${c.reason}`}
                >
                  {t('fc.asn.batchChanges.entry', {
                    material: c.poReference
                      ? `${c.materialCode} (${c.poReference})`
                      : c.materialCode,
                    old: c.oldBatch ? batchLabelText(t, c.oldBatch) : t('fc.asn.batch.noStored'),
                    next: batchLabelText(t, c.newBatch),
                    reason: c.reason
                  })}
                </div>
              ))}
            </dd>
          </>
        ) : null}
      </dl>
    </div>
  );
};

export default AsnDetailFacts;
