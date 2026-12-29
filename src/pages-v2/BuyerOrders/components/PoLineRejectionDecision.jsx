/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
import { useState } from 'react';
import Button from '@components/ui-v2/Button';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import {
  usePurchaseOrderLineRejectionApprove,
  usePurchaseOrderLineRejectionRefuse
} from '@services/query/commandHooks';
import { LINE_REJECTION_REASON_MIN } from '@services/transitions/policies';

/**
 * BL-479 — Procurement's decision on a rejected PO line: approve it with a
 * reason of at least 15 characters (the line closes), or refuse it with a
 * comment (the line goes back to the supplier). BL-491 — the same form decides
 * a new supplier answer waiting for Procurement (`answerWaiting`): approve
 * opens the line at the approved quantity, refuse sends the answer back. A seat
 * that does not hold `po:review-response` reads the usual notice of who decides
 * instead.
 * @type {React.FC<{ poId: string; poNumber: string; lineId: string; lineMaterial: string; answerWaiting?: boolean; t: TFunction }>}
 */
const PoLineRejectionDecision = ({
  poId,
  poNumber,
  lineId,
  lineMaterial,
  answerWaiting = false,
  t
}) => {
  const availability = useVerbAvailability('po:review-response');
  const approve = usePurchaseOrderLineRejectionApprove();
  const refuse = usePurchaseOrderLineRejectionRefuse();
  const [text, setText] = useState('');
  const { toast } = useToast();
  const refusalText = useRefusalText();
  if (availability.kind !== 'held') {
    return (
      <HandoffNotice availability={availability} testId={`handoff-po-line-rejection-${lineId}`} />
    );
  }
  const trimmed = text.trim();
  const busy = approve.isPending || refuse.isPending;
  /** @param {string} title */
  const outcome = (title) => ({
    /** @param {{ status: string; reason?: string }} result */
    onSuccess: (result) => {
      if (result.status === 'failed') {
        toast({
          variant: 'error',
          title: t('oc.toast.reviewFailed.title', { poNumber }),
          description: refusalText(result.reason) ?? result.reason ?? ''
        });
        return;
      }
      toast({
        variant: 'success',
        title
      });
      setText('');
    },
    onError: () => toast({ variant: 'error', title: t('oc.toast.denied') })
  });
  return (
    <div className="mt-2 space-y-2" data-testid={`po-line-decision-${lineId}`}>
      <p className="text-xs text-text-secondary">{t('oc.lineDecision.hint')}</p>
      <textarea
        aria-label={t('oc.lineDecision.field')}
        className="w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action min-h-[56px]"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy || trimmed.length < LINE_REJECTION_REASON_MIN}
          onClick={() =>
            approve.mutate(
              { poId, lineId, reason: trimmed },
              outcome(
                t(answerWaiting ? 'oc.toast.answerApproved.title' : 'oc.toast.lineClosed.title', {
                  poNumber,
                  material: lineMaterial
                })
              )
            )
          }
        >
          {t(answerWaiting ? 'oc.lineAnswer.approve' : 'oc.lineDecision.approve')}
        </Button>
        <Button
          variant="secondary"
          disabled={busy || trimmed.length === 0}
          onClick={() =>
            refuse.mutate(
              { poId, lineId, comment: trimmed },
              outcome(
                t(answerWaiting ? 'oc.toast.answerRefused.title' : 'oc.toast.lineRefused.title', {
                  poNumber,
                  material: lineMaterial
                })
              )
            )
          }
        >
          {t(answerWaiting ? 'oc.lineAnswer.refuse' : 'oc.lineDecision.refuse')}
        </Button>
      </div>
    </div>
  );
};

export default PoLineRejectionDecision;
