/** @import React from 'react' */
/** @import { CallOffView } from '@services/transitions/callOffRules' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import { formatDate, formatDateTime } from '@lib/format';
import { callOffLines } from '@services/transitions/callOffLines';
import { isConfirmedAndAccepted } from '@services/transitions/callOffRules';
import {
  ConfirmationPill,
  DeliveryPill,
  DeliveryStatePill,
  qty
} from '../../callOffs/callOffDisplay';

/**
 * The facts at the top of one call-off's panel: supplier, PO, material, type,
 * quantity, need date, confirmation (and its deadline while awaited), delivery
 * and OTIF once measured. Moved out of `BuyerCallOffs.jsx` by the Phase 5 page
 * split (no behaviour change).
 * @type {React.FC<{ view: CallOffView }>}
 */
const CallOffFacts = ({ view }) => {
  const { t } = useTranslation();
  const c = view.callOff;
  const lines = callOffLines(c);
  const line = lines[0];
  const multi = lines.length > 1;
  return (
    <>
      <dl className="grid grid-cols-[150px_1fr] gap-y-2 text-sm">
        <dt className="text-text-tertiary">{t('co.col.supplier')}</dt>
        <dd className="text-text-primary">{c.supplierName}</dd>
        <dt className="text-text-tertiary">{t('co.col.po')}</dt>
        <dd>
          <Data>{multi ? lines.map((l) => l.poNumber).join(', ') : (line?.poNumber ?? '')}</Data>
        </dd>
        <dt className="text-text-tertiary">{t('co.col.material')}</dt>
        <dd>
          <Data className="text-text-tertiary">{c.materialCode}</Data> {c.description}
        </dd>
        <dt className="text-text-tertiary">{t('co.col.type')}</dt>
        <dd>{t(`co.type.${c.type}`)}</dd>
        <dt className="text-text-tertiary">{t('co.col.quantity')}</dt>
        <dd>
          <Data>{`${qty(c.quantity)} ${c.uom}`}</Data>
        </dd>
        <dt className="text-text-tertiary">{t('co.col.needDate')}</dt>
        <dd>
          <Data>{formatDate(c.needDate)}</Data>
        </dd>
        <dt className="text-text-tertiary">{t('co.col.confirmation')}</dt>
        <dd>
          <ConfirmationPill status={view.confirmation} />
        </dd>
        {view.deadline && c.status === 'Awaiting Confirmation' && (
          <>
            <dt className="text-text-tertiary">{t('co.col.confirmBy')}</dt>
            <dd>
              <Data>{formatDateTime(view.deadline.toISOString())}</Data>
            </dd>
          </>
        )}
        <dt className="text-text-tertiary">{t('co.col.delivery')}</dt>
        <dd>
          <DeliveryPill status={view.delivery} />
        </dd>
        {view.otif !== null && (
          <>
            <dt className="text-text-tertiary">{t('co.col.otif')}</dt>
            <dd data-testid="calloff-otif">
              {t(view.otif === 1 ? 'co.otif.met' : 'co.otif.missed')}
            </dd>
          </>
        )}
      </dl>
      {/* BL-461b — several PO lines show their PO numbers and quantities; a
        1-line call-off looks as it does today. */}
      {(view.deliveries.length > 1 || isConfirmedAndAccepted(c)) && view.deliveries.length > 0 && (
        <section className="space-y-1" data-testid="calloff-deliveries">
          <h4 className="text-label text-text-tertiary uppercase">{t('co.deliveries.title')}</h4>
          <ul className="text-sm space-y-1">
            {view.deliveries.map((d, i) => (
              <li
                key={d.id}
                data-testid={`calloff-delivery-${d.id}`}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="text-text-tertiary">{t('co.deliveries.line', { n: i + 1 })}</span>
                <Data>{`${qty(d.quantity)} ${c.uom}`}</Data> · <Data>{formatDate(d.date)}</Data>
                <DeliveryStatePill state={d.state} />
                {d.asns
                  .filter((a) => a.status !== 'Draft')
                  .map((a) => (
                    <Data key={a.asnNumber}>{a.asnNumber}</Data>
                  ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      {multi && (
        <section className="space-y-1" data-testid="calloff-lines">
          <h4 className="text-label text-text-tertiary uppercase">{t('co.lines.title')}</h4>
          <ul className="text-sm space-y-0.5">
            {lines.map((l, i) => (
              <li key={`${l.poId}|${l.poLineId}`} data-testid={`calloff-line-${i}`}>
                <Data>
                  {t('co.lines.line', {
                    poNumber: l.poNumber,
                    materialCode: l.materialCode,
                    quantity: qty(l.quantity),
                    uom: c.uom
                  })}
                </Data>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

export default CallOffFacts;
