/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { POLineItem } from '@services/data/types' */
/** @import { PoLineAnswerVars } from '@services/query/commandHooks' */
/** @import { useReasonLabel } from '../../admin/reasonCodeDisplay' */
import { useState } from 'react';
import Button from '@components/ui-v2/Button';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { isIsoDate } from '@services/transitions/policies';
import { usePurchaseOrderLineAnswer } from '@services/query/commandHooks';
import { readConfirmedQty } from '../../orders/poConfirmModel';
import { inputClass, labelClass } from '../const';

/**
 * BL-479 — the supplier's new answer to a line Procurement refused: confirm a
 * quantity and a date, or reject the line again with a reason. The prior
 * rejection moves to the line's history when the verb lands.
 * @type {React.FC<{ poId: string; poNumber: string; line: POLineItem; defaultDate: string; adjustReasons: readonly string[]; reasonLabel: ReturnType<typeof useReasonLabel>; t: TFunction }>}
 */
const LineAnswerForm = ({ poId, poNumber, line, defaultDate, adjustReasons, reasonLabel, t }) => {
  const answer = usePurchaseOrderLineAnswer();
  const { toast } = useToast();
  const refusalText = useRefusalText();
  const [qtyRaw, setQtyRaw] = useState(String(line.quantity));
  const [date, setDate] = useState(defaultDate);
  const [rejectAgain, setRejectAgain] = useState(false);
  const [reasonCode, setReasonCode] = useState(/** @type {string} */ (''));
  const [note, setNote] = useState('');

  const qty = readConfirmedQty(qtyRaw);
  const qtyOk = qty.ok && qty.value > 0 && qty.value <= line.quantity;
  const dateOk = isIsoDate(date);
  const reasonOk = reasonCode !== '' && (reasonCode !== 'other' || note.trim() !== '');

  /** @param {PoLineAnswerVars} vars */
  const send = (vars) => {
    answer.mutate(vars, {
      onSuccess: (result) => {
        if (result.status === 'failed') {
          toast({
            variant: 'error',
            title: t('oc.toast.failed.title', { poNumber }),
            description: refusalText(result.reason) ?? result.reason ?? ''
          });
          return;
        }
        toast({
          variant: 'success',
          title: t('oc.toast.lineAnswered.title', { poNumber, material: line.materialCode })
        });
      },
      onError: () => toast({ variant: 'error', title: t('oc.toast.denied') })
    });
  };

  return (
    <div className="mt-2 space-y-2" data-testid={`po-line-answer-${line.id}`}>
      <p className="text-xs text-text-secondary">{t('oc.lineAnswer.returned')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className={labelClass} htmlFor={`ans-qty-${line.id}`}>
            {t('oc.lineAnswer.qty')}
          </label>
          <input
            id={`ans-qty-${line.id}`}
            type="text"
            inputMode="decimal"
            className={inputClass}
            value={qtyRaw}
            onChange={(e) => setQtyRaw(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor={`ans-date-${line.id}`}>
            {t('oc.lineAnswer.date')}
          </label>
          <input
            id={`ans-date-${line.id}`}
            type="date"
            className={inputClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          disabled={answer.isPending || !qtyOk || !dateOk}
          onClick={() =>
            send({
              poId,
              lineId: line.id,
              answer: 'confirm',
              confirmedQty: qty.ok ? qty.value : 0,
              confirmedDate: date
            })
          }
        >
          {t('oc.lineAnswer.confirm')}
        </Button>
      </div>
      <label className="flex items-center gap-2 text-xs text-text-primary">
        <input
          type="checkbox"
          checked={rejectAgain}
          onChange={(e) => setRejectAgain(e.target.checked)}
        />
        <span>{t('oc.lineAnswer.rejectAgain')}</span>
      </label>
      {rejectAgain && (
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className={labelClass} htmlFor={`ans-reason-${line.id}`}>
              {t('oc.adjust.reason')}
            </label>
            <select
              id={`ans-reason-${line.id}`}
              className={inputClass}
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value)}
            >
              <option value="">{t('oc.adjust.reasonPlaceholder')}</option>
              {adjustReasons.map((code) => (
                <option key={code} value={code}>
                  {reasonLabel('poAdjust', code)}
                </option>
              ))}
            </select>
          </div>
          {reasonCode === 'other' && (
            <div>
              <label className={labelClass} htmlFor={`ans-note-${line.id}`}>
                {t('oc.adjust.note')}
              </label>
              <input
                id={`ans-note-${line.id}`}
                type="text"
                className={inputClass}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          )}
          <Button
            variant="secondary"
            disabled={answer.isPending || !reasonOk}
            onClick={() =>
              send({
                poId,
                lineId: line.id,
                answer: 'reject',
                reasonCode,
                ...(note.trim() ? { note: note.trim() } : {})
              })
            }
          >
            {t('oc.lineAnswer.sendRejection')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default LineAnswerForm;
