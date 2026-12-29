/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { PoLineRejectionInput, PoLineResponse, PoReasonCode, PurchaseOrder } from '@services/data/types' */
/** @import { CounterOfferRefusal, LineRejectionRefusal } from '@services/transitions/policies' */
/** @import { useReasonLabel } from '../../admin/reasonCodeDisplay' */
/** @import { AdjustDraft, RejectDraft } from '../const' */
import Data from '@components/ui-v2/Data';
import { readConfirmedQty } from '../../orders/poConfirmModel';
import { poLineQuantityText } from '../../orders/poLineQuantity';
import { inputClass, labelClass } from '../const';

/** @type {Record<CounterOfferRefusal, string>} */
const ADJUST_REFUSAL_KEY = {
  unknownLine: 'oc.adjust.refusal.unknownLine',
  reason: 'oc.adjust.refusal.reason',
  note: 'oc.adjust.refusal.note',
  quantity: 'oc.adjust.refusal.quantity',
  date: 'oc.adjust.refusal.date'
};

/** BL-478 — the line-rejection courtesy mirror, same keys as the adjust refusal. */
/** @type {Record<LineRejectionRefusal, string>} */
const LINE_REJECTION_REFUSAL_KEY = {
  unknownLine: 'oc.adjust.refusal.unknownLine',
  reason: 'oc.adjust.refusal.reason',
  note: 'oc.adjust.refusal.note'
};

/**
 * @typedef {object} AdjustFormProps
 * @property {PurchaseOrder} selected  The PO open in the panel.
 * @property {Record<string, AdjustDraft>} adjustDrafts  Each line's adjust draft, by line id.
 * @property {{ lineId: string; read: Partial<PoLineResponse>; refusal: CounterOfferRefusal | null }[]} adjustLines
 *   The ticked lines, read, with the policy's refusal (the courtesy mirror).
 * @property {(lineId: string, patch: Partial<AdjustDraft>) => void} updateDraft
 * @property {Record<string, RejectDraft>} rejectDrafts  BL-478 — each line's Cannot supply draft.
 * @property {(lineId: string, patch: Partial<RejectDraft>) => void} updateRejectDraft
 * @property {readonly { lineId: string; read: PoLineRejectionInput; refusal: LineRejectionRefusal | null }[]} rejectedLines
 * @property {boolean} rejectAll
 * @property {string[]} adjustReasons  The active `poAdjust` reason codes (BL-32).
 * @property {ReturnType<typeof useReasonLabel>} reasonLabel
 * @property {string} responseComment  The optional comment sent with the answer.
 * @property {(v: string) => void} setResponseComment
 * @property {TFunction} t
 */

/**
 * The adjust form (REQ-E07-02): one card per line with a toggle and, when on,
 * the reason, the note for `other`, the counter quantity and date, and the
 * line's refusal; then the optional comment. BL-478 adds Cannot supply per
 * line (reason required, Other needs a note) on a multi-line PO; a line marked
 * Cannot supply is stored as a line rejection instead of a counter-offer.
 * Rendered in `adjusting` mode.
 * @type {React.FC<AdjustFormProps>}
 */
const AdjustForm = ({
  selected,
  adjustDrafts,
  adjustLines,
  updateDraft,
  rejectDrafts,
  updateRejectDraft,
  rejectedLines,
  rejectAll,
  adjustReasons,
  reasonLabel,
  responseComment,
  setResponseComment,
  t
}) => (
  <section data-testid="po-adjust-form">
    <h3 className="text-label text-text-tertiary uppercase mb-2">{t('oc.adjust.title')}</h3>
    <p className="text-xs text-text-secondary mb-3">{t('oc.adjust.hint')}</p>
    <div className="space-y-3">
      {selected.lineItems.map((li) => {
        const d = adjustDrafts[li.id];
        if (!d) return null;
        const rejectDraft = rejectDrafts[li.id] ?? {
          on: false,
          reasonCode: /** @type {''} */ (''),
          note: ''
        };
        const rejectOn = rejectDraft.on;
        const rejectRefusal = rejectedLines.find((l) => l.lineId === li.id)?.refusal ?? null;
        const canRejectLine = selected.lineItems.length > 1;
        const refusal = adjustLines.find((l) => l.lineId === li.id)?.refusal ?? null;
        // "70.000" is refused because it reads two ways, not because of the bound.
        const qtyRead = readConfirmedQty(d.qty);
        const readsTwoWays =
          refusal === 'quantity' && !qtyRead.ok && qtyRead.reason === 'AMBIGUOUS_QTY';
        return (
          <div key={li.id} className="border border-border-subtle rounded-md p-3">
            <label className="flex items-center gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={d.on}
                onChange={(e) => updateDraft(li.id, { on: e.target.checked })}
              />
              <span>{t('oc.adjust.lineToggle')}</span>
              <Data>{li.materialCode}</Data>
              <span className="text-text-tertiary">
                (<Data>{poLineQuantityText(t, li)}</Data>)
              </span>
            </label>
            {canRejectLine && (
              <label className="flex items-center gap-2 text-sm text-text-primary mt-2">
                <input
                  type="checkbox"
                  checked={rejectOn}
                  aria-label={t('oc.lineReject.toggle')}
                  onChange={(e) => updateRejectDraft(li.id, { on: e.target.checked })}
                />
                <span>{t('oc.lineReject.toggle')}</span>
                <Data>{li.materialCode}</Data>
              </label>
            )}
            {rejectOn && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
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
                        reasonCode: /** @type {PoReasonCode | ''} */ (e.target.value)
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
                      onChange={(e) => updateRejectDraft(li.id, { note: e.target.value })}
                    />
                  </div>
                )}
                {rejectRefusal && (
                  <div
                    role="alert"
                    data-testid={`po-line-reject-refusal-${li.id}`}
                    className="sm:col-span-2 text-[length:var(--fs-label-3)] text-danger"
                  >
                    {t(LINE_REJECTION_REFUSAL_KEY[rejectRefusal])}
                  </div>
                )}
              </div>
            )}
            {d.on && !rejectOn && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className={labelClass} htmlFor={`adj-reason-${li.id}`}>
                    {t('oc.adjust.reason')}
                  </label>
                  <select
                    id={`adj-reason-${li.id}`}
                    className={inputClass}
                    value={d.reasonCode}
                    onChange={(e) =>
                      updateDraft(li.id, {
                        reasonCode: /** @type {PoReasonCode | ''} */ (e.target.value)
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
                {d.reasonCode === 'other' && (
                  <div>
                    <label className={labelClass} htmlFor={`adj-note-${li.id}`}>
                      {t('oc.adjust.note')}
                    </label>
                    <input
                      id={`adj-note-${li.id}`}
                      type="text"
                      className={inputClass}
                      value={d.note}
                      onChange={(e) => updateDraft(li.id, { note: e.target.value })}
                    />
                  </div>
                )}
                <div>
                  <label className={labelClass} htmlFor={`adj-qty-${li.id}`}>
                    {t('oc.adjust.qty')}
                  </label>
                  <input
                    id={`adj-qty-${li.id}`}
                    type="text"
                    inputMode="decimal"
                    className={inputClass}
                    value={d.qty}
                    // BL-84 — the line's refusal is announced with its fields.
                    aria-invalid={refusal ? true : undefined}
                    aria-describedby={refusal ? `po-adjust-refusal-${li.id}` : undefined}
                    onChange={(e) => updateDraft(li.id, { qty: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`adj-date-${li.id}`}>
                    {t('oc.adjust.date')}
                  </label>
                  <input
                    id={`adj-date-${li.id}`}
                    type="date"
                    className={inputClass}
                    value={d.date}
                    aria-invalid={refusal ? true : undefined}
                    aria-describedby={refusal ? `po-adjust-refusal-${li.id}` : undefined}
                    onChange={(e) => updateDraft(li.id, { date: e.target.value })}
                  />
                </div>
                {refusal && (
                  <div
                    id={`po-adjust-refusal-${li.id}`}
                    role="alert"
                    data-testid={`po-adjust-refusal-${li.id}`}
                    className="sm:col-span-2 text-[length:var(--fs-label-3)] text-danger"
                  >
                    {t(
                      readsTwoWays
                        ? 'supplierOrders.confirm.qty.refused.ambiguous'
                        : ADJUST_REFUSAL_KEY[refusal],
                      { ordered: li.quantity, uom: li.uom }
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
    {adjustLines.length === 0 && !rejectAll && (
      <p className="mt-2 text-xs text-text-secondary">{t('oc.adjust.needLine')}</p>
    )}
    {rejectAll && (
      <p role="alert" data-testid="po-reject-all-lines" className="mt-2 text-xs text-danger">
        {t('oc.lineReject.allLines')}
      </p>
    )}
    <label className={`${labelClass} mt-3`} htmlFor="po-response-comment">
      {t('oc.response.commentOptional')}
    </label>
    <textarea
      id="po-response-comment"
      className={`${inputClass} min-h-[72px] resize-y`}
      value={responseComment}
      onChange={(e) => setResponseComment(e.target.value)}
    />
  </section>
);

export default AdjustForm;
