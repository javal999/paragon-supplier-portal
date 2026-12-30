/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { PurchaseOrder } from '@services/data/types' */
import Data from '@components/ui-v2/Data';
import StatusPill from '@components/ui-v2/StatusPill';
import { formatDate, formatIDR, formatNumber } from '@lib/format';
import { lineRejectionState } from '@services/transitions/callOffRules';
import { poLineQuantityText } from '../../orders/poLineQuantity';
import { lineTotal } from '../utils';
import { useReasonLabel } from '../../admin/reasonCodeDisplay';
import PoLineRejectionDecision from './PoLineRejectionDecision';

/**
 * @typedef {object} PoLineItemsProps
 * @property {PurchaseOrder} selectedPO  The PO whose lines are listed.
 * @property {TFunction} t
 */

/**
 * The state word of a rejected line in the buyer's panel (BL-479, BL-491).
 * @param {import('@services/data/types').POLineItem} line
 * @returns {'oc.lineReject.closed' | 'oc.lineReject.refused' | 'oc.lineReject.waiting' | 'oc.lineAnswer.waiting'}
 */
const stateKeyOf = (line) => {
  const state = lineRejectionState(line);
  if (state === 'closed') return 'oc.lineReject.closed';
  if (state === 'refused') return 'oc.lineReject.refused';
  if (state === 'answerPending') return 'oc.lineAnswer.waiting';
  return 'oc.lineReject.waiting';
};

/**
 * The panel's line-items table: material, quantity, unit price and line total
 * per line, and the PO total in the footer. BL-479 — a rejected line shows its
 * state, its reason, Procurement's decision (or the decision controls for a
 * seat that holds `po:review-response`) and the line's rejection history.
 * Moved out of `BuyerOrders.jsx` by the Phase 5 page split (no behaviour change).
 * @type {React.FC<PoLineItemsProps>}
 */
const PoLineItems = ({ selectedPO, t }) => {
  const reasonLabel = useReasonLabel();
  return (
    <section>
      <h3 className="text-label text-text-tertiary uppercase mb-3">
        {t('buyerOrders.panel.lineItems')}
      </h3>
      <div className="relative min-w-0 border border-border-subtle rounded-md overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-bg-hover text-text-tertiary uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2 font-semibold">
                {t('buyerOrders.lines.col.material')}
              </th>
              <th className="text-right px-3 py-2 font-semibold">
                {t('buyerOrders.lines.col.qty')}
              </th>
              <th className="text-right px-3 py-2 font-semibold">
                {t('buyerOrders.lines.col.unit')}
              </th>
              <th className="text-right px-3 py-2 font-semibold">
                {t('buyerOrders.lines.col.lineTotal')}
              </th>
            </tr>
          </thead>
          <tbody>
            {selectedPO.lineItems.map((li) => (
              <tr key={li.id} className="border-t border-border-subtle align-top">
                <td className="px-3 py-2">
                  <Data as="div" className="text-xs text-text-tertiary">
                    {li.materialCode}
                  </Data>
                  <div className="text-text-primary mt-0.5">{li.description}</div>
                  {/* BL-479 fix — the supplier's new answer to this line shows its own date. */}
                  {li.lineAnswer && (
                    <>
                      <div
                        className="mt-1 text-xs text-text-secondary"
                        data-testid={`po-line-answer-note-${li.id}`}
                      >
                        {t('oc.lineAnswer.answered', {
                          qty: formatNumber(li.lineAnswer.quantity),
                          uom: li.uom,
                          date: formatDate(li.lineAnswer.date)
                        })}
                      </div>
                      {li.lineAnswer.decision && (
                        <div
                          className="mt-1 text-xs text-text-secondary"
                          data-testid={`po-line-answer-decision-${li.id}`}
                        >
                          {t(
                            li.lineAnswer.decision.result === 'approved'
                              ? 'oc.lineDecision.approvedWith'
                              : 'oc.lineDecision.refusedWith',
                            { comment: li.lineAnswer.decision.comment }
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {li.rejection && (
                    <div className="mt-2 space-y-1" data-testid={`po-line-rejection-${li.id}`}>
                      <StatusPill
                        variant={lineRejectionState(li) === 'closed' ? 'neutral' : 'warning'}
                      >
                        {t(stateKeyOf(li))}
                      </StatusPill>
                      <div className="text-xs text-text-secondary">
                        {reasonLabel('poAdjust', li.rejection.reasonCode)}
                        {li.rejection.note ? ` — ${li.rejection.note}` : ''}
                      </div>
                      {li.rejection.decision && (
                        <div className="text-xs text-text-secondary">
                          {t(
                            li.rejection.decision.result === 'approved'
                              ? 'oc.lineDecision.approvedWith'
                              : 'oc.lineDecision.refusedWith',
                            { comment: li.rejection.decision.comment }
                          )}
                        </div>
                      )}
                      {(lineRejectionState(li) === 'pending' ||
                        lineRejectionState(li) === 'answerPending') && (
                        <PoLineRejectionDecision
                          poId={selectedPO.id}
                          poNumber={selectedPO.poNumber}
                          lineId={li.id}
                          lineMaterial={li.materialCode}
                          answerWaiting={lineRejectionState(li) === 'answerPending'}
                          t={t}
                        />
                      )}
                    </div>
                  )}
                  {((li.rejectionHistory && li.rejectionHistory.length > 0) ||
                    (li.lineAnswerHistory && li.lineAnswerHistory.length > 0)) && (
                    <div
                      className="mt-2 space-y-1"
                      data-testid={`po-line-rejection-history-${li.id}`}
                    >
                      <div className="text-xs text-text-tertiary uppercase">
                        {t('oc.lineReject.history')}
                      </div>
                      {(li.rejectionHistory ?? []).map((h) => (
                        <div
                          key={`${h.rejectedAt}|${h.reasonCode}`}
                          className="text-xs text-text-secondary"
                        >
                          {reasonLabel('poAdjust', h.reasonCode)}
                          {h.note ? ` — ${h.note}` : ''}
                          {h.decision && (
                            <span>
                              {' · '}
                              {t('oc.lineReject.procurementComment', {
                                comment: h.decision.comment
                              })}
                            </span>
                          )}
                        </div>
                      ))}
                      {(li.lineAnswerHistory ?? []).map((a) => (
                        <div
                          key={`${a.answeredAt}|${a.quantity}|${a.date}`}
                          className="text-xs text-text-secondary"
                        >
                          {t('oc.lineAnswer.answered', {
                            qty: formatNumber(a.quantity),
                            uom: li.uom,
                            date: formatDate(a.date)
                          })}
                          {a.decision && (
                            <span>
                              {' · '}
                              {t('oc.lineReject.procurementComment', {
                                comment: a.decision.comment
                              })}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2 text-right text-text-secondary whitespace-nowrap">
                  <Data>{poLineQuantityText(t, li)}</Data>
                </td>
                <td className="px-3 py-2 text-right text-text-secondary whitespace-nowrap">
                  <Data>{formatIDR(li.unitPrice)}</Data>
                </td>
                <td className="px-3 py-2 text-right font-semibold text-text-primary whitespace-nowrap">
                  <Data>{formatIDR(lineTotal(li))}</Data>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border-subtle bg-bg-hover">
              <td
                className="px-3 py-2 text-right font-semibold text-text-tertiary uppercase tracking-wider"
                colSpan={3}
              >
                {t('buyerOrders.lines.total')}
              </td>
              <td className="px-3 py-2 text-right font-semibold text-text-primary whitespace-nowrap">
                <Data>{formatIDR(selectedPO.totalValue)}</Data>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};

export default PoLineItems;
