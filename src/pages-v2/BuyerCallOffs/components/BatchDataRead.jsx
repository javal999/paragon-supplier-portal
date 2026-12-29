/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import { formatDate } from '@lib/format';
/** @import { CallOffView } from '@services/transitions/callOffRules' */
import { isConfirmedAndAccepted } from '@services/transitions/callOffRules';
import { batchLinesOf } from '@services/transitions/callOffBatches';
import { qty } from '../../callOffs/callOffDisplay';

/**
 * BL-463b (task 12B) — the planner reads the batch data of a confirmed
 * call-off before the goods leave: the batch number, the manufacturing date
 * and the expiry date per delivery line, the "not in declared stock" marker
 * on a typed batch, and the quantity still missing when fewer goods are
 * batched than the delivery asks for.
 * @type {React.FC<{ view: CallOffView }>}
 */
const BatchDataRead = ({ view }) => {
  const { t } = useTranslation();
  const c = view.callOff;
  if (!isConfirmedAndAccepted(c)) return null;
  const withBatches = view.deliveries.filter((d) =>
    (c.batches ?? []).some((b) => b.deliveryId === d.id)
  );
  if (withBatches.length === 0) return null;
  return (
    <section className="space-y-2" data-testid="calloff-batches">
      <h4 className="text-label text-text-tertiary uppercase">{t('co.batch.title')}</h4>
      {withBatches.map((d) => {
        const positions = batchLinesOf(c, d, d.id);
        const missing = positions.reduce((sum, p) => sum + (p.open.length > 0 ? p.missing : 0), 0);
        return (
          <div key={d.id} data-testid={`calloff-batch-${d.id}`} className="space-y-1 text-sm">
            <div className="text-xs text-text-tertiary">
              {t('co.batch.delivery', { n: d.seq + 1 })}
            </div>
            <ul className="space-y-1">
              {positions.flatMap((p, lineIndex) =>
                p.batches.map((b, i) => (
                  // eslint-disable-next-line react/no-array-index-key -- stored batches carry no id; two rows may share a batch number
                  <li key={`${p.key}|${b.batchNumber}|${i}`}>
                    {positions.length > 1 && (
                      <span className="text-text-tertiary">
                        {t('co.batch.lineTitle', {
                          n: lineIndex + 1,
                          material: p.line.materialCode,
                          quantity: qty(p.line.quantity),
                          uom: c.uom
                        })}{' '}
                        ·{' '}
                      </span>
                    )}
                    <Data>{b.batchNumber}</Data> ·{' '}
                    {b.manufacturingDate && (
                      <>{t('co.batch.made', { date: formatDate(b.manufacturingDate) })} · </>
                    )}
                    {b.expiryDate
                      ? t('co.batch.expires', { date: formatDate(b.expiryDate) })
                      : t('co.batch.noExpiry')}{' '}
                    · <Data>{`${qty(b.quantity)} ${c.uom}`}</Data>
                    {b.source === 'typed' && <> · {t('fc.asn.batch.notDeclared')}</>}
                    {b.asnNumber && (
                      <>
                        {' '}
                        · <Data>{b.asnNumber}</Data>
                      </>
                    )}
                  </li>
                ))
              )}
            </ul>
            {missing > 0 && (
              <p
                data-testid={`calloff-batch-missing-${d.id}`}
                className="text-xs text-warning-hover"
              >
                {t('co.batch.missing', { quantity: qty(missing), uom: c.uom })}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
};

export default BatchDataRead;
