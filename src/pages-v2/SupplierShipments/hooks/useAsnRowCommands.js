/** @import React from 'react' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { useNavigate } from 'react-router-dom';
import { createAsnHref } from '../../shipments/asnWizardEntry';
import { asnCancelRefusal, isValueLimitLine } from '@services/transitions/fulfilmentRules';
/** @import { PurchaseOrder } from '@services/data/types' */
/** @import { useAdvanceShipNoticeCancel, useAdvanceShipNoticeCreate } from '@services/query/commandHooks' */
/** @import { StatusFilter, TabKey } from '../const' */

/**
 * The list's two row-level commands: create an ASN from a confirmed PO in the
 * "awaiting ASN" panel (`t_asn_create`), and cancel one through its confirm
 * drawer (`t_asn_cancel`, with the drawer's `cancelTarget` state). A PO that
 * carries a value-limit line opens the Create-ASN wizard instead, because its
 * ASN must name a released call-off and the list action cannot (BL-140).
 * drawer (`t_asn_cancel`, with the drawer's `cancelTarget` state). A created
 * ASN clears the status filter and returns to the list tab.
 * @param {object} args
 * @param {readonly PurchaseOrder[]} args.confirmedPos  The confirmed POs the create row offers.
 * @param {React.Dispatch<React.SetStateAction<StatusFilter>>} args.setStatusFilter
 * @param {React.Dispatch<React.SetStateAction<TabKey>>} args.setTab
 * @param {ReturnType<typeof useAdvanceShipNoticeCreate>} args.createAsnMutation
 * @param {ReturnType<typeof useAdvanceShipNoticeCancel>} args.cancelAsnMutation
 */
export function useAsnRowCommands({
  confirmedPos,
  setStatusFilter,
  setTab,
  createAsnMutation,
  cancelAsnMutation
}) {
  const { t } = useTranslation();
  const refusalText = useRefusalText();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [cancelTarget, setCancelTarget] = useState(/** @type {string | null} */ (null));
  // BL-476 — the cancel drawer's reason (from the `asnCancel` list) and its note.
  const [cancelReason, setCancelReason] = useState('');
  const [cancelNote, setCancelNote] = useState('');
  // The verb's own rule, as the form's pre-check.
  const cancelRefusal = asnCancelRefusal(cancelReason, cancelNote);

  /** @param {string} asnNumber */
  const openCancel = (asnNumber) => {
    setCancelTarget(asnNumber);
    setCancelReason('');
    setCancelNote('');
  };
  const closeCancel = () => {
    setCancelTarget(null);
    setCancelReason('');
    setCancelNote('');
  };

  // t_asn_cancel — a Draft or Submitted ASN withdrawn before receipt, with a
  // reason. The form refuses what the command layer would refuse.
  const doCancelAsn = () => {
    if (!cancelTarget) return;
    if (cancelRefusal !== null) return;
    const asnNumber = cancelTarget;
    const note = cancelNote.trim();
    cancelAsnMutation.mutate(
      { asnNumber, cancelReason, ...(note ? { cancelNote: note } : {}) },
      {
        onSuccess: (res) => {
          if (res.status === 'failed') {
            toast({
              variant: 'warning',
              title: t('fc.asn.cancel.failed', { asnNumber }),
              description: refusalText(res.reason) ?? res.reason ?? ''
            });
            return;
          }
          closeCancel();
          toast({ variant: 'success', title: t('fc.asn.cancel.success', { asnNumber }) });
        },
        onError: () =>
          toast({
            variant: 'error',
            title: t('asn.denied.title'),
            description: t('asn.denied.desc')
          })
      }
    );
  };

  // t_asn_create (creation) from a confirmed PO. Store assigns the number; the
  // list + "awaiting ASN" panel re-derive from the invalidated query.
  /** @param {string} poId */
  const createAsnForPO = (poId) => {
    const po = confirmedPos.find((p) => p.id === poId);
    if (!po) return;
    // BL-140 — a value-limit PO line commits a value and carries no quantity,
    // so its ASN is raised against the released call-off that covers it. The
    // list action cannot name one; the wizard's first step can. Drafting here
    // would create an ASN the submit refuses.
    if (po.lineItems.some(isValueLimitLine)) {
      navigate(createAsnHref({ poId: po.id }));
      return;
    }
    createAsnMutation.mutate(
      { poReference: po.poNumber },
      {
        onSuccess: (res) => {
          if (res.status === 'failed') {
            toast({
              variant: 'error',
              title: t('asn.create.failed.title'),
              description:
                refusalText(res.reason) ?? t('asn.create.failed.desc', { reason: res.reason ?? '' })
            });
            return;
          }
          toast({
            variant: 'success',
            title: t('asn.create.success.title', { asnNumber: res.entityId ?? '' }),
            description: t('asn.create.success.desc', { poNumber: po.poNumber })
          });
          setStatusFilter('All');
          setTab('shipments');
        },
        onError: () =>
          toast({
            variant: 'error',
            title: t('asn.denied.title'),
            description: t('asn.denied.desc')
          })
      }
    );
  };

  return {
    cancelTarget,
    setCancelTarget,
    openCancel,
    closeCancel,
    cancelReason,
    setCancelReason,
    cancelNote,
    setCancelNote,
    cancelRefusal,
    doCancelAsn,
    createAsnForPO
  };
}
