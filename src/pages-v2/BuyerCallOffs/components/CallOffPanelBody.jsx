/** @import React from 'react' */
/** @import { CallOffCommandVars } from '@services/query/commandHooks' */
/** @import { useVerbAvailability } from '@hooks/useVerbAvailability' */
/** @import { CallOffView, ReleaseCheck } from '@services/transitions/callOffRules' */
/** @import { CallOffForm, FormRefusals, LinkedAsn } from '../utils' */
/** @import { CallOffLine } from '@services/data/types' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import {
  LTP_DROPPED_CODE,
  delayProposalRefusal,
  isConfirmedAndAccepted
} from '@services/transitions/callOffRules';
import { callOffLines } from '@services/transitions/callOffLines';
import { useActiveReasonCodes, useReasonLabel } from '../../admin/reasonCodeDisplay';
import { quantityRefusal, qty } from '../../callOffs/callOffDisplay';
import { RopFisikFigures } from '../../callOffs/ropFisikTrigger';
import { releaseWithheld } from '../utils';
import CallOffFacts from './CallOffFacts';
import BatchDataRead from './BatchDataRead';
import CallOffHistory from './CallOffHistory';
import ChangeSection from './ChangeSection';
import DraftSection from './DraftSection';
import EngineOriginMarker from './EngineOriginMarker';
import ReviewSection from './ReviewSection';

/**
 * @typedef {object} PanelBodyProps
 * @property {CallOffView} view
 * @property {readonly LinkedAsn[]} linkedAsns -  The call-off's ASNs, each with the current comparison (edge case 6).
 * @property {readonly import('@services/data/types').ASN[]} cancelledAsns -  BL-476 — the call-off's cancelled ASNs, with reason and time.
 * @property {CallOffForm} form
 * @property {(f: PanelBodyProps['form']) => void} setForm
 * @property {boolean} busy
 * @property {boolean} planHeld
 * @property {boolean} reviewHeld
 * @property {ReturnType<typeof useVerbAvailability>} planAvailability
 * @property {ReturnType<typeof useVerbAvailability>} reviewAvailability
 * @property {string} today
 * @property {(vars: CallOffCommandVars, success: string, close?: boolean) => Promise<boolean>} run
 * @property {(raw: string) => number} numberOf
 * @property {(quantity: number) => ReleaseCheck | null} checkRelease -  The release check for this call-off's own PO line at a given quantity (CR-04 / BL-49).
 * @property {readonly { line: CallOffLine; poNumber: string; check: ReleaseCheck }[]} draftChecks BL-461b — each line of a draft against what remains on its PO line.
 * @property {(line: CallOffLine) => readonly { poId: string; poLineId: string; poNumber: string; materialCode: string }[]} lineOptionFor BL-461b — the open PO lines a draft line may move to.
 * @property {readonly CallOffView['callOff'][]} otherDrafts BL-461b — other drafts of the same supplier that may be combined into this one.
 */

/**
 * The body of one call-off's side panel: its markers and facts, its history
 * (confirmation, rejection, delays, heads-ups, notes), and the one action
 * section its state allows — review (awaiting approval), draft actions, or a
 * change. Owns the change's reason code, so it survives the change section
 * unmounting while the panel stays open. Moved out of `BuyerCallOffs.jsx` by
 * the Phase 5 page split (no behaviour change).
 * @type {React.FC<PanelBodyProps>}
 */
const CallOffPanelBody = ({
  view,
  form,
  setForm,
  busy,
  planHeld,
  reviewHeld,
  planAvailability,
  reviewAvailability,
  today,
  run,
  numberOf,
  checkRelease,
  draftChecks,
  lineOptionFor,
  otherDrafts,
  linkedAsns,
  cancelledAsns
}) => {
  // BL-32 / DRC-5 (BL-191) — the coded reason of a change; "LTP dropped" makes
  // a later need date a delay the supplier must approve.
  const changeCodes = useActiveReasonCodes('callOffChange');
  const reasonLabel = useReasonLabel();
  const { t } = useTranslation();
  const [reasonCode, setReasonCode] = useState('');
  const c = view.callOff;
  const isDraft = c.status === 'Draft';
  const awaitingApproval = view.confirmation === 'Awaiting Approval';
  const changeable =
    !isDraft &&
    !awaitingApproval &&
    (isConfirmedAndAccepted(c) || c.status === 'Rejected') &&
    view.headsUps.length === 0;
  const reason = form.reason.trim();
  // The field opens on the call-off's own quantity. Left as it was, it changes
  // nothing, so it is never refused — not even 12.345, which reads two ways.
  const qtyTyped = form.quantity.trim() !== String(c.quantity);
  const changedQty = qtyTyped ? numberOf(form.quantity) : c.quantity;
  // CR-04 / BL-49 — releasing a draft uses the draft's OWN quantity; changing a
  // released call-off uses the quantity being typed. Both run the same check.
  const draftBlocked = draftChecks.some((x) => x.check.exceeds);
  const withheld = releaseWithheld(c);
  const changeRelease = checkRelease(changedQty);
  // BL-461b — the draft's PO line choices: a changed choice is in the edits.
  const sourceLines = callOffLines(c);
  const lineChoices =
    form.lines ?? sourceLines.map((l) => ({ poId: l.poId, poLineId: l.poLineId }));
  const linesChanged =
    isDraft &&
    (lineChoices.length !== sourceLines.length ||
      lineChoices.some(
        (ch, i) => ch.poId !== sourceLines[i].poId || ch.poLineId !== sourceLines[i].poLineId
      ));
  const chosenLines = lineChoices.map((ch, i) => ({
    poId: ch.poId,
    poLineId: ch.poLineId,
    quantity: sourceLines[i]?.quantity ?? 0
  }));
  // BL-457 — every field that differs is in the edits, also when its value cannot
  // be used: the form says why and holds the send, and the verb refuses it too.
  // Leaving such a field out sent the rest and reported success.
  const edits = {
    ...(changedQty !== c.quantity ? { quantity: changedQty } : {}),
    ...(form.needDate !== c.needDate ? { needDate: form.needDate } : {}),
    ...(linesChanged ? { lines: chosenLines } : {})
  };
  /** @type {FormRefusals} */
  const refusals = {
    quantity: qtyTyped ? quantityRefusal(form.quantity) : null,
    needDate: form.needDate === '' ? 'co.date.missing' : null
  };
  // DRC-5 — the verb's own rule, read as a courtesy before sending.
  const delay = reasonCode === LTP_DROPPED_CODE;
  const delayRefused = delay ? delayProposalRefusal(c, edits) : null;

  return (
    <div className="space-y-6">
      {withheld && <EngineOriginMarker testId="calloff-panel-origin-engine" />}
      {/* BL-199 (DRC-13) — the figures behind a draft the hub made at ROP Fisik. */}
      <RopFisikFigures callOff={c} />
      <CallOffFacts view={view} />
      {/* BL-463b (task 12B) — the batch data the planner reads before shipment. */}
      <BatchDataRead view={view} />

      {/* BL-462a (AC-5) — a delivery shipped short: the planner sees the open
          quantity and chooses Wait for the rest or Close the rest. BL-492 — the
          supplier does not wait, so the rest can ship at any time; "Wait for the
          rest" only says "seen, I wait" and clears the heads-up, and its button
          shows as long as the heads-up is open (also with batch data or a draft).
          "Close the rest" works as today, also after waiting. */}
      {isConfirmedAndAccepted(c) &&
        view.deliveries
          .filter((d) => d.shippedQty > 0 && d.remainingQty > 0)
          .map((d) => (
            <section key={d.id} className="space-y-2" data-testid="calloff-shortfall">
              <h3 className="text-label text-text-tertiary uppercase">{t('co.shortfall.title')}</h3>
              <p className="text-sm text-text-secondary" data-testid={`calloff-shortfall-${d.id}`}>
                {t('co.shortfall.open', {
                  quantity: qty(d.remainingQty),
                  uom: c.uom,
                  n: d.seq + 1
                })}
              </p>
              {planHeld ? (
                <div className="flex gap-2 justify-end">
                  <Button
                    variant="secondary"
                    data-testid={`calloff-shortfall-close-${d.id}`}
                    disabled={busy}
                    onClick={() =>
                      void run(
                        { verb: 'shortfallClose', id: c.id, deliveryId: d.id },
                        t('co.toast.shortfallClose'),
                        false
                      )
                    }
                  >
                    {t('co.shortfall.close')}
                  </Button>
                  {d.shortfallHeadsUp && (
                    <Button
                      variant="outline"
                      data-testid={`calloff-shortfall-wait-${d.id}`}
                      disabled={busy}
                      onClick={() =>
                        void run(
                          { verb: 'shortfallWait', id: c.id, deliveryId: d.id },
                          t('co.toast.shortfallWait'),
                          false
                        )
                      }
                    >
                      {t('co.shortfall.wait')}
                    </Button>
                  )}
                </div>
              ) : (
                <HandoffNotice availability={planAvailability} testId="handoff-calloff-shortfall" />
              )}
            </section>
          ))}

      <CallOffHistory view={view} linkedAsns={linkedAsns} cancelledAsns={cancelledAsns} />

      {/* Planner review of a confirmation outside tolerance (BR-04). */}
      {awaitingApproval && (
        <ReviewSection
          c={c}
          form={form}
          setForm={setForm}
          busy={busy}
          reviewHeld={reviewHeld}
          reviewAvailability={reviewAvailability}
          run={run}
        />
      )}

      {/* Draft: edit (with reason), release, dismiss (with reason). */}
      {isDraft && (
        <DraftSection
          c={c}
          form={form}
          setForm={setForm}
          busy={busy}
          planHeld={planHeld}
          planAvailability={planAvailability}
          today={today}
          run={run}
          reason={reason}
          edits={edits}
          refusals={refusals}
          draftChecks={draftChecks}
          draftBlocked={draftBlocked}
          lineOptionFor={lineOptionFor}
          otherDrafts={otherDrafts}
          withheld={withheld}
        />
      )}

      {/* Change a call-off the supplier already answered: back to Awaiting Confirmation. */}
      {changeable && (
        <ChangeSection
          c={c}
          form={form}
          setForm={setForm}
          busy={busy}
          planHeld={planHeld}
          planAvailability={planAvailability}
          today={today}
          run={run}
          reason={reason}
          edits={edits}
          refusals={refusals}
          changeRelease={changeRelease}
          changeCodes={changeCodes}
          reasonLabel={reasonLabel}
          reasonCode={reasonCode}
          setReasonCode={setReasonCode}
          delay={delay}
          delayRefused={delayRefused}
        />
      )}
    </div>
  );
};

export default CallOffPanelBody;
