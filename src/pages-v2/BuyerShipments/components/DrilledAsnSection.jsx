/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { ASN, CallOffWarning } from '@services/data/types' */
import Data from '@components/ui-v2/Data';
import StatusPill from '@components/ui-v2/StatusPill';
import TrackingNumber from '@components/ui-v2/TrackingNumber';
import { AsnPlannerMarkers } from '../../shipments/CallOffWarnings';
import { BlockedStockMarker, approvedIntoBlockedStock } from '../../shipments/ShelfLifeParts';
import { batchLabelText } from '../../shipments/batchChangeText';
import { asnLinesForPo } from '@services/transitions/fulfilmentRules';

/**
 * @typedef {object} DrilledAsnSectionProps
 * @property {readonly ASN[]} drilledAsns  The PO's ASNs — the records the summary's ASN cell counted (BR-09).
 * @property {Map<string, { asn: ASN; warnings: CallOffWarning[] }>} asnByNumber
 *   Each ASN with its CURRENT call-off warnings (MR-6 BR-12).
 * @property {TFunction} t
 * @property {string} [title]  The section heading; the drilled PO's by default.
 * @property {string} [emptyText]  What an empty list says; the drilled PO's by default.
 * @property {string} [testId]  The section's test id; `drill-asn-section` by default.
 * @property {string} [poNumber]  BL-462c — the drilled PO: a several-PO ASN shows that PO's lines only.
 */

/**
 * Whether a drilled ASN shows its lines: the one open record, or (BL-462c) an
 * ASN that covers several POs, where the drilled PO's own lines are the answer.
 * @param {ASN} a
 * @param {number} count
 * @param {string | undefined} poNumber
 */
const showsLines = (a, count, poNumber) =>
  count === 1 || (poNumber !== undefined && a.lineItems.some((li) => li.poReference));

/**
 * The drilled PO's ASN list (REQ-E07-03), shown only while the page is
 * filtered to one PO. A single ASN arrives OPEN with its lines (AC-03). Moved
 * out of `BuyerShipments.jsx` by the Phase 5 page split (no behaviour change).
 * @type {React.FC<DrilledAsnSectionProps>}
 */
const DrilledAsnSection = ({ drilledAsns, asnByNumber, t, title, emptyText, testId, poNumber }) => (
  <section
    className="border border-border-subtle rounded-lg bg-bg-surface mb-6 overflow-x-auto"
    data-testid={testId ?? 'drill-asn-section'}
    aria-label={title ?? t('oc.drill.asnSection')}
  >
    <h2 className="text-sm font-semibold text-text-primary px-4 py-3 border-b border-border-subtle">
      {title ?? t('oc.drill.asnSection')}
    </h2>
    {drilledAsns.length === 0 ? (
      <p className="px-4 py-4 text-sm text-text-tertiary">
        {emptyText ?? t('oc.summary.empty.asns.why')}
      </p>
    ) : (
      <ul className="divide-y divide-border-subtle">
        {drilledAsns.map((a) => (
          <li
            key={a.asnNumber}
            data-testid={`drill-asn-${a.asnNumber}`}
            /* AC-03 — exactly one record arrives OPEN, not as a list of one. */
            data-open={drilledAsns.length === 1 ? 'true' : 'false'}
            className="px-4 py-3 flex flex-wrap items-center gap-3 text-sm"
          >
            <Data className="font-semibold">{a.asnNumber}</Data>
            <StatusPill>{a.status}</StatusPill>
            <span className="text-text-secondary">{a.carrier}</span>
            {/* BL-51 — the tracking number links to the 3PL's page, or is plain. */}
            <TrackingNumber
              threePlId={a.threePlId}
              trackingNumber={a.trackingNumber}
              className="text-text-secondary"
              // Not `drill-asn-…`: that prefix names the ROWS, and a sweep counts them.
              testId={`asn-tracking-drill-${a.asnNumber}`}
            />
            <Data className="text-text-secondary">{a.eta}</Data>
            {/* MR-6 BR-12 / FU-7 — Mismatch and "not in declared stock" on every row;
                a record that shows its lines has the batch marker on them instead. */}
            <div className="w-full">
              <AsnPlannerMarkers
                asn={showsLines(a, drilledAsns.length, poNumber) ? { ...a, lineItems: [] } : a}
                warnings={asnByNumber.get(a.asnNumber)?.warnings ?? []}
              />
            </div>
            {showsLines(a, drilledAsns.length, poNumber) && (
              <DrilledAsnLines a={a} t={t} poNumber={poNumber} />
            )}
          </li>
        ))}
      </ul>
    )}
  </section>
);

/**
 * The open ASN's lines: material, quantity, batch, manufacturing date
 * (BL-462b), expiry and the MR-6 markers for a typed batch (BR-04) and for
 * receipt into blocked stock (BR-09); then every batch the supplier changed
 * against the call-off's batch data, with the old batch, the new batch and the
 * reason (BL-462b, CLO-4 BR-04).
 * BL-462c — with `poNumber`, the drilled PO's lines only.
 * @type {React.FC<{ a: ASN; t: TFunction; poNumber?: string }>}
 */
const DrilledAsnLines = ({ a, t, poNumber }) => (
  <>
    <ul className="w-full mt-2 space-y-1">
      {(poNumber ? asnLinesForPo(a, poNumber) : a.lineItems).map((li, i) => (
        <li
          key={`${li.poReference ?? ''}|${li.materialCode}|${li.lotNumber}|${li.manufacturingDate ?? ''}|${li.expiryDate ?? ''}`}
          className="text-text-secondary"
        >
          <Data>{li.materialCode}</Data> — {li.description} · <Data>{li.shippedQty}</Data>{' '}
          {li.uom ?? ''}
          {li.lotNumber ? (
            <>
              {' · '}
              {t('fc.asn.col.batch')} <Data>{li.lotNumber}</Data>
            </>
          ) : null}
          {li.manufacturingDate ? (
            <span
              data-testid={`asn-line-mfg-${a.asnNumber}-${li.materialCode}${i > 0 ? `-${i + 1}` : ''}`}
            >
              {' · '}
              {t('fc.asn.col.mfgShort')} <Data>{li.manufacturingDate}</Data>
            </span>
          ) : null}
          {li.expiryDate ? (
            <>
              {' · '}
              {t('fc.asn.col.expiryShort')} <Data>{li.expiryDate}</Data>
            </>
          ) : null}
          {/* MR-6 BR-04 — PTI sees a batch the supplier typed rather than picked. */}
          {li.batchSource === 'typed' ? (
            <span
              data-testid={`asn-batch-not-declared-${a.asnNumber}-${li.materialCode}${i > 0 ? `-${i + 1}` : ''}`}
              className="ml-2 inline-block px-1.5 py-0.5 rounded border border-warning bg-warning-soft text-[length:var(--fs-label-3)] text-warning-hover"
            >
              {t('fc.asn.batch.notDeclared')}
            </span>
          ) : null}
          {/* MR-6 BR-09 — an approved shelf-life exception is received into blocked stock. */}
          {approvedIntoBlockedStock(a, li) ? (
            <span className="ml-2">
              <BlockedStockMarker testId={`asn-line-blocked-${a.asnNumber}-${li.materialCode}`} />
            </span>
          ) : null}
        </li>
      ))}
    </ul>
    {a.batchChanges && a.batchChanges.length > 0 ? (
      <div className="w-full mt-2 text-xs" data-testid={`asn-batch-changes-${a.asnNumber}`}>
        <div className="text-text-tertiary uppercase">{t('fc.asn.batchChanges.title')}</div>
        {a.batchChanges.map((c) => (
          <div
            key={`${c.poReference ?? ''}|${c.materialCode}|${c.oldBatch?.batchNumber ?? ''}|${c.newBatch.batchNumber}|${c.reason}`}
            className="text-text-primary"
          >
            {t('fc.asn.batchChanges.entry', {
              material: c.poReference ? `${c.materialCode} (${c.poReference})` : c.materialCode,
              old: c.oldBatch ? batchLabelText(t, c.oldBatch) : t('fc.asn.batch.noStored'),
              next: batchLabelText(t, c.newBatch),
              reason: c.reason
            })}
          </div>
        ))}
      </div>
    ) : null}
  </>
);

export default DrilledAsnSection;
