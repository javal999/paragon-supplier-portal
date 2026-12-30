/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { PoLineRejectionInput, PurchaseOrder } from '@services/data/types' */
/** @import { QtyRefusalReason } from '@lib/localeNumber' */
/** @import { PanelMode, RejectDraft } from '../const' */
/** @import { readConfirmedQty } from '../../orders/poConfirmModel' */
/** @import { useReasonLabel } from '../../admin/reasonCodeDisplay' */
/** @import { LineRejectionRefusal } from '@services/transitions/policies' */
import { Fragment } from 'react';
import Data from '@components/ui-v2/Data';
import { formatDate, formatNumber } from '@lib/format';
// GL-1 - the glossary destination for this surface's refusals.
import GlossaryTermChip from '@components/ui-v2/GlossaryTermChip';
import StatusPill from '@components/ui-v2/StatusPill';
import { lineRejectionState } from '@services/transitions/callOffRules';
import { poLineQuantityText } from '../../orders/poLineQuantity';
import { inputClass, labelClass } from '../const';
import TermLabel from '@components/ui-v2/TermLabel';
import LineAnswerForm from './LineAnswerForm';

// CP-0 · W1 · 2f-c — each refusal names what to type instead (the arc-wide
// copy discipline: "invalid input" teaches nothing to a buyer whose number
// reads correctly to them).
/** @type {Record<QtyRefusalReason, string>} */
const PO_QTY_REFUSAL_KEY = {
  EMPTY_QTY: 'supplierOrders.confirm.qty.refused.empty',
  NOT_NUMERIC: 'supplierOrders.confirm.qty.refused.notNumeric',
  AMBIGUOUS_QTY: 'supplierOrders.confirm.qty.refused.ambiguous'
};

/** BL-478 — the line-rejection courtesy mirror, same keys as the adjust refusal. */
/** @type {Record<LineRejectionRefusal, string>} */
const LINE_REJECTION_REFUSAL_KEY = {
  unknownLine: 'oc.adjust.refusal.unknownLine',
  reason: 'oc.adjust.refusal.reason',
  note: 'oc.adjust.refusal.note'
};

/**
 * @typedef {object} LineItemsSectionProps
 * @property {PurchaseOrder} selected  The PO open in the panel.
 * @property {PanelMode} effectivePanelMode  `editing` adds the Confirmed column.
 * @property {string[]} confirmedQtyRaws  The raw text of each confirm cell, by line index.
 * @property {React.Dispatch<React.SetStateAction<string[]>>} setConfirmedQtyRaws
 * @property {ReturnType<typeof readConfirmedQty>[]} lineReads  Each cell's parse.
 * @property {boolean[]} lineBounds  Each read cell is within its line's bound.
 * @property {Record<string, RejectDraft>} rejectDrafts  BL-478 — each line's Cannot supply draft.
 * @property {(lineId: string, patch: Partial<RejectDraft>) => void} updateRejectDraft
 * @property {readonly { lineId: string; read: PoLineRejectionInput; refusal: LineRejectionRefusal | null }[]} rejectedLines
 * @property {boolean} rejectAll
 * @property {string[]} adjustReasons  The active `poAdjust` reason codes.
 * @property {ReturnType<typeof useReasonLabel>} reasonLabel
 * @property {TFunction} t
 */

/**
 * The order panel's line-items table. In `editing` mode each line gets a
 * Confirmed cell (text input) with its parse refusal and glossary chip, or the
 * out-of-bounds mirror. BL-478: on a multi-line PO each line may be marked
 * Cannot supply with a `poAdjust` reason (Other needs a note). BL-479: the
 * rejection state, its reason, Procurement's comment, the history and the
 * Cannot-supply or new-answer controls sit in a full-width row under the line,
 * so the reason list and the reason are never cut at the right side.
 * Moved out of `SupplierOrders.jsx` by the Phase 5 page split.
 * @type {React.FC<LineItemsSectionProps>}
 */
const LineItemsSection = ({
  selected,
  effectivePanelMode,
  confirmedQtyRaws,
  setConfirmedQtyRaws,
  lineReads,
  lineBounds,
  rejectDrafts,
  updateRejectDraft,
  rejectedLines,
  rejectAll,
  adjustReasons,
  reasonLabel,
  t
}) => {
  const editing = effectivePanelMode === 'editing';
  // BL-478 AC-3 — a 1-line PO does not offer Cannot supply (Reject order is
  // the whole-order answer); the control is absent, not disabled.
  const canRejectLine = editing && selected.lineItems.length > 1;
  const columns = editing ? 3 : 2;
  return (
    <section>
      <h3 className="text-label text-text-tertiary uppercase mb-3">
        {editing ? t('supplierOrders.panel.lineItemsConfirm') : t('supplierOrders.panel.lineItems')}
      </h3>
      <div className="relative min-w-0 border border-border-subtle rounded-md overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-bg-hover text-text-tertiary uppercase tracking-wider">
            <tr>
              <th className="text-left px-3 py-2 font-semibold">
                {t('supplierOrders.panel.col.material')}
              </th>
              <th className="text-right px-3 py-2 font-semibold">
                <TermLabel term="orderedQty" />
              </th>
              {editing && (
                <th className="text-right px-3 py-2 font-semibold">
                  <TermLabel term="supConfirmed" />
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {selected.lineItems.map((li, idx) => {
              const rejectDraft = rejectDrafts[li.id] ?? {
                on: false,
                reasonCode: /** @type {''} */ (''),
                note: ''
              };
              const rejectOn = rejectDraft.on;
              const rejectRefusal = rejectedLines.find((l) => l.lineId === li.id)?.refusal ?? null;
              const state = lineRejectionState(li);
              const showRejectControls = canRejectLine && li.rejection === undefined;
              return (
                <Fragment key={li.id}>
                  <tr
                    data-testid={`po-line-row-${li.id}`}
                    className="border-t border-border-subtle align-top"
                  >
                    <td className="px-3 py-2">
                      <Data as="div" className="text-xs text-text-tertiary">
                        {li.materialCode}
                      </Data>
                      <div className="text-text-primary mt-0.5">
                        {/* i18n-defer: mock/sample data (fixture line-item description) */}
                        {li.description}
                      </div>
                      {/* BL-479 fix — the supplier's new answer to this line shows its own date. */}
                      {li.lineAnswer && (
                        <>
                          <div
                            className="mt-1 text-xs text-text-secondary"
                            data-testid={`supplier-po-line-answer-note-${li.id}`}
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
                              data-testid={`supplier-po-line-answer-decision-${li.id}`}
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
                    </td>
                    <td className="px-3 py-2 text-right text-text-secondary whitespace-nowrap">
                      <Data>{poLineQuantityText(t, li)}</Data>
                    </td>
                    {editing && (
                      <td className="px-3 py-2 text-right">
                        {/* Ruling 6.2: text + inputMode, never type="number" —
                            the browser must not adjudicate the separators
                            this cell's parser exists to adjudicate. min/max
                            were number-input affordances that never bound
                            anything; the bound is enforced by the policy and
                            mirrored below. */}
                        <input
                          type="text"
                          inputMode="decimal"
                          value={rejectOn ? '0' : (confirmedQtyRaws[idx] ?? '')}
                          disabled={rejectOn}
                          onChange={(e) => {
                            const v = e.target.value;
                            setConfirmedQtyRaws((prev) => {
                              const next = [...prev];
                              next[idx] = v;
                              return next;
                            });
                          }}
                          aria-label={`${t('supplierOrders.panel.col.confirmed')} ${li.materialCode}`}
                          aria-invalid={
                            rejectOn ? undefined : !(lineReads[idx]?.ok ?? true) || !lineBounds[idx]
                          }
                          // BL-84 — one cell, two refusals; the association follows
                          // the one on screen.
                          aria-describedby={
                            rejectOn
                              ? undefined
                              : lineReads[idx] && !lineReads[idx].ok
                                ? `po-confirm-refusal-${idx}`
                                : lineReads[idx]?.ok && !lineBounds[idx]
                                  ? `po-confirm-bounds-${idx}`
                                  : undefined
                          }
                          className={`${inputClass} text-right`}
                          style={{ width: 100, display: 'inline-block' }}
                        />
                        {/* Seeded cells: every blank is operator-cleared, so
                            a refusal shows whenever the cell does not read
                            (the GR-wizard display rule, not the 2e-a
                            untouched-blank rule). */}
                        {!rejectOn && lineReads[idx] && !lineReads[idx].ok && (
                          <div
                            id={`po-confirm-refusal-${idx}`}
                            role="alert"
                            data-testid={`po-confirm-refusal-${idx}`}
                            className="mt-1 text-[length:var(--fs-label-3)] text-danger text-right"
                          >
                            {t(
                              PO_QTY_REFUSAL_KEY[
                                /** @type {{ reason: QtyRefusalReason }} */ (lineReads[idx]).reason
                              ]
                            )}{' '}
                            <GlossaryTermChip
                              refTo={{
                                sourceType: 'QtyRefusalReason',
                                term: /** @type {{ reason: QtyRefusalReason }} */ (lineReads[idx])
                                  .reason
                              }}
                            />
                          </div>
                        )}
                        {/* The bounds mirror — courtesy, not law (see the
                            derivation block). Renders only for a READ number
                            the policy would refuse, in the operator's
                            language with the line's own bound. */}
                        {!rejectOn && lineReads[idx]?.ok && !lineBounds[idx] && (
                          <div
                            id={`po-confirm-bounds-${idx}`}
                            role="alert"
                            data-testid={`po-confirm-bounds-${idx}`}
                            className="mt-1 text-[length:var(--fs-label-3)] text-danger text-right"
                          >
                            {t('supplierOrders.confirm.qty.outOfBounds', {
                              ordered: li.quantity,
                              uom: li.uom
                            })}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                  {(li.rejection !== undefined ||
                    (li.rejectionHistory && li.rejectionHistory.length > 0) ||
                    (li.lineAnswerHistory && li.lineAnswerHistory.length > 0) ||
                    showRejectControls) && (
                    <tr className="border-t border-border-subtle">
                      <td colSpan={columns} className="px-3 py-2">
                        {li.rejection && (
                          <div
                            className="space-y-1"
                            data-testid={`supplier-po-line-rejection-${li.id}`}
                          >
                            <StatusPill variant={state === 'closed' ? 'neutral' : 'warning'}>
                              {t(
                                state === 'closed'
                                  ? 'oc.lineReject.closed'
                                  : state === 'refused'
                                    ? 'oc.lineReject.refused'
                                    : state === 'answerPending'
                                      ? 'oc.lineAnswer.waiting'
                                      : 'oc.lineReject.waiting'
                              )}
                            </StatusPill>
                            <div className="text-xs text-text-secondary">
                              {reasonLabel('poAdjust', li.rejection.reasonCode)}
                              {li.rejection.note ? ` — ${li.rejection.note}` : ''}
                            </div>
                            {li.rejection.decision && (
                              <div className="text-xs text-text-secondary">
                                {t('oc.lineReject.procurementComment', {
                                  comment: li.rejection.decision.comment
                                })}
                              </div>
                            )}
                            {state === 'refused' && (
                              <LineAnswerForm
                                poId={selected.id}
                                poNumber={selected.poNumber}
                                line={li}
                                defaultDate={selected.requestedDeliveryDate}
                                adjustReasons={adjustReasons}
                                reasonLabel={reasonLabel}
                                t={t}
                              />
                            )}
                          </div>
                        )}
                        {((li.rejectionHistory && li.rejectionHistory.length > 0) ||
                          (li.lineAnswerHistory && li.lineAnswerHistory.length > 0)) && (
                          <div
                            className="mt-1 space-y-1"
                            data-testid={`supplier-po-line-rejection-history-${li.id}`}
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
                        {showRejectControls && (
                          <div data-testid={`po-line-cannot-supply-${li.id}`}>
                            <label className="flex items-center gap-2 text-xs text-text-primary">
                              <input
                                type="checkbox"
                                checked={rejectOn}
                                aria-label={t('oc.lineReject.toggle')}
                                onChange={(e) => updateRejectDraft(li.id, { on: e.target.checked })}
                              />
                              <span>{t('oc.lineReject.toggle')}</span>
                            </label>
                            {rejectOn && (
                              <div className="mt-2 space-y-2">
                                <div>
                                  <label className={labelClass} htmlFor={`rej-reason-${li.id}`}>
                                    {t('oc.adjust.reason')}
                                  </label>
                                  <select
                                    id={`rej-reason-${li.id}`}
                                    className={inputClass}
                                    value={rejectDraft.reasonCode}
                                    onChange={(e) =>
                                      updateRejectDraft(li.id, {
                                        reasonCode:
                                          /** @type {import('@services/data/types').PoReasonCode | ''} */ (
                                            e.target.value
                                          )
                                      })
                                    }
                                  >
                                    <option value="">{t('oc.adjust.reasonPlaceholder')}</option>
                                    {adjustReasons.map((code) => (
                                      <option key={code} value={code}>
                                        {reasonLabel('poAdjust', code)}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                {rejectDraft.reasonCode === 'other' && (
                                  <div>
                                    <label className={labelClass} htmlFor={`rej-note-${li.id}`}>
                                      {t('oc.adjust.note')}
                                    </label>
                                    <input
                                      id={`rej-note-${li.id}`}
                                      type="text"
                                      className={inputClass}
                                      value={rejectDraft.note}
                                      onChange={(e) =>
                                        updateRejectDraft(li.id, { note: e.target.value })
                                      }
                                    />
                                  </div>
                                )}
                                {rejectRefusal && (
                                  <div
                                    role="alert"
                                    data-testid={`po-line-reject-refusal-${li.id}`}
                                    className="text-[length:var(--fs-label-3)] text-danger"
                                  >
                                    {t(LINE_REJECTION_REFUSAL_KEY[rejectRefusal])}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {rejectAll && (
        <p role="alert" data-testid="po-reject-all-lines" className="mt-2 text-xs text-danger">
          {t('oc.lineReject.allLines')}
        </p>
      )}
    </section>
  );
};

export default LineItemsSection;
