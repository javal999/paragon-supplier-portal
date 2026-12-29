/** @import React from 'react' */
/** @import { CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { VerbAvailability } from '@services/transitions/handoff' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { usePurchaseOrderSwitchDeliveryRoute } from '@services/query/commandHooks';
import { switchToSingleRefusal } from '@services/transitions/poDeliveryRoute';

const inputClass =
  'w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action';
const labelClass = 'block text-label text-text-tertiary uppercase mb-1';

/**
 * The Procurement switch of a callOffs PO to one delivery (BL-475, OAG-1
 * BR-03): a reason and the verb, or the refusal text when a released call-off
 * or an open draft blocks it. A seat without `po:review-response` reads the
 * existing handoff notice instead of the action.
 * @type {React.FC<{
 *   po: PurchaseOrder;
 *   callOffs: readonly CallOff[];
 *   availability: VerbAvailability;
 * }>}
 */
const PoDeliveryRouteSwitch = ({ po, callOffs, availability }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const refusalText = useRefusalText();
  const mutation = usePurchaseOrderSwitchDeliveryRoute();
  const [reason, setReason] = useState('');
  const switchableType = po.documentType === 'mrp' || po.documentType === 'directMaterial';
  if (!switchableType || po.deliveryRoute === 'single') return null;
  if (availability.kind !== 'held') {
    return <HandoffNotice availability={availability} testId="handoff-po-delivery-route" />;
  }
  const refusal = switchToSingleRefusal(po, callOffs);
  if (refusal !== null) {
    const key =
      refusal === 'callOffsReleased'
        ? 'buyerOrders.route.switch.callOffsReleased'
        : refusal === 'draftOpen'
          ? 'buyerOrders.route.switch.draftOpen'
          : 'buyerOrders.route.switch.notSwitchable';
    return (
      <section
        data-testid="po-route-switch-refusal"
        className="bg-warning-soft border-l-2 border-warning rounded px-4 py-3 text-sm text-warning-hover"
      >
        {t(key, { poNumber: po.poNumber })}
      </section>
    );
  }
  const submit = () => {
    const text = reason.trim();
    if (!text) return;
    mutation.mutate(
      { poId: po.id, reason: text },
      {
        onSuccess: (res) => {
          if (res.status === 'failed') {
            toast({
              variant: 'warning',
              title: t('buyerOrders.route.switch.refused'),
              description: refusalText(res.reason) ?? res.reason ?? ''
            });
            return;
          }
          toast({ variant: 'success', title: t('buyerOrders.route.switch.done') });
        },
        onError: () => toast({ variant: 'error', title: t('oc.toast.denied') })
      }
    );
  };
  return (
    <section>
      <h3 className="text-label text-text-tertiary uppercase mb-1">
        {t('buyerOrders.route.switch.title')}
      </h3>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[14rem] flex-1">
          <label className={labelClass} htmlFor="po-route-switch-reason">
            {t('buyerOrders.route.switch.reason')}
          </label>
          <input
            id="po-route-switch-reason"
            data-testid="po-route-switch-reason"
            className={inputClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          data-testid="po-route-switch-action"
          disabled={mutation.isPending || reason.trim() === ''}
          onClick={submit}
        >
          {t('buyerOrders.route.switch.action')}
        </Button>
      </div>
    </section>
  );
};

export default PoDeliveryRouteSwitch;
