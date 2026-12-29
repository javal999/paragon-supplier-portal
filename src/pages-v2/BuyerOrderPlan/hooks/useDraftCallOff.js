import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { useCallOffCommand } from '@services/query/commandHooks';
/** @import { Recommendation } from '@services/engine/orderSizing' */
/** @import { UmbrellaLine } from '../components/RecActionCell' */
/** @import { NeedDateFor } from '../../callOffs/needDateDefaults' */
/** @import { FieldNeedDate } from './useNeedDates' */
import { keyOf } from '../utils';
import { laterOfRopAndWeek, useNeedDates } from './useNeedDates';

/**
 * BR-05 — the planner's act on a recommendation: draft a call-off on the
 * supplier's open umbrella line with the EXISTING `draft` verb
 * (with the engine as its origin) and the need date in the row's field (the
 * later of the date from ROP Fisik and the Monday of the recommended week, or
 * the date the planner typed; CLO-1 BR-02, BL-460), then toast the outcome.
 * Holds which recommendations this page has drafted, by `keyOf` key, with the
 * id of the call-off each one created (IA-B13: the row links to that draft on
 * Call-offs).
 *
 * @param {boolean} releaseWithheld X-03: the success toast says release will refuse the draft.
 * @param {NeedDateFor} needDateFor The default need date from ROP Fisik for a supplier × material.
 * @param {(supplierId: string, materialCode: string, quantity: number) => { lines: readonly import('@services/data/types').CallOffLine[]; covered: number; missing: number }} allocate
 *   BL-461b — the open PO lines the quantity goes to, oldest PO first.
 * @returns {{
 *   drafted: ReadonlyMap<string, string>;
 *   pending: boolean;
 *   needDateOf: (r: Recommendation) => FieldNeedDate;
 *   setNeedDate: (r: Recommendation, value: string) => void;
 *   createDraft: (r: Recommendation, line: UmbrellaLine) => Promise<void>;
 * }}
 */
export const useDraftCallOff = (releaseWithheld, needDateFor, allocate) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const refusalText = useRefusalText();
  const command = useCallOffCommand();
  const [drafted, setDrafted] = useState(/** @type {ReadonlyMap<string, string>} */ (new Map()));
  const { dateFor, setDate } = useNeedDates();

  /** @param {Recommendation} r */
  const needDateOf = (r) =>
    dateFor(
      keyOf(r),
      laterOfRopAndWeek(needDateFor(r.supplierId ?? '', r.materialCode), r.weekStart)
    );

  /**
   * @param {Recommendation} r
   * @param {UmbrellaLine} line
   */
  const createDraft = async (r, line) => {
    try {
      const allocation = allocate(r.supplierId ?? line.po.supplierId, r.materialCode, r.quantity);
      const res = await command.mutateAsync(
        allocation.lines.length > 0
          ? {
              verb: 'draft',
              lines: allocation.lines.map((l) => ({
                poId: l.poId,
                poLineId: l.poLineId,
                quantity: l.quantity
              })),
              quantity: allocation.covered,
              needDate: needDateOf(r).value,
              type: 'forecast',
              origin: 'engine'
            }
          : {
              verb: 'draft',
              poId: line.po.id,
              poLineId: line.line.id,
              quantity: r.quantity,
              needDate: needDateOf(r).value,
              type: 'forecast',
              origin: 'engine'
            }
      );
      if (res.status === 'failed') {
        toast({
          variant: 'warning',
          title: t('op.toast.refused'),
          description: refusalText(res.reason) ?? res.reason ?? ''
        });
        return;
      }
      setDrafted((prev) => new Map(prev).set(keyOf(r), res.entityId ?? ''));
      toast({
        variant: 'success',
        title: t('op.toast.drafted'),
        description: t(releaseWithheld ? 'op.toast.draftedDescWithheld' : 'op.toast.draftedDesc')
      });
    } catch {
      toast({ variant: 'error', title: t('op.toast.refused') });
    }
  };

  return {
    drafted,
    pending: command.isPending,
    needDateOf,
    setNeedDate: (r, value) => setDate(keyOf(r), value),
    createDraft
  };
};
