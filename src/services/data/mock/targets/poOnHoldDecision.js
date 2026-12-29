// ────────────────────────────────────────────────────────────────────────────
// PEX-8 · THE PO ON HOLD DECISION TARGET (`supplierAsk`'s shape).
//
// `entityId` is the decision id (`poh-0001`, minted by the store).
//   · `readScopeOwner` NAMES THE SUPPLIER of the line, so a supplier seat can
//     choose only on its own lines (§86). `creationOwner` is the supplier the
//     payload names, resolved against the supplier master.
//   · `create` inserts the decision with the planner's suggestion; time (hub
//     clock) and actor are assigned here. `applyTransition` appends the
//     supplier's choice. No earlier step is changed (PEX-8 BR-05).
//   · BL-481c — a decision belongs to ONE PO LINE (`poId`, `poLineId`). It
//     carries its own `lastChoiceDay` (day 1 = the suggestion day; for a row
//     In grace, the last day of its grace) and whether the row was already
//     PO On Hold when suggested: a choice on such a row applies on the choice
//     day, and "Suggest again" does not move the row's 14 days.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CommandTarget } from '../../../transitions' */
import { bindPolicyHook, POLICY_HOOKS } from '../../../transitions';
import {
  PO_ON_HOLD_RULES,
  decisionApplyDay,
  lastChoiceDayFor,
  poOnHoldExpectedRefusal,
  poOnHoldOptionRefusal
} from '../../../transitions/poOnHold';
import { sdcClock } from '../../../sdc';
import { NO_PERSON } from '@context/noPerson';
import { poOnHoldStore } from '../stores/poOnHoldStore';
import { poOnHoldFor } from '../poOnHoldReadModel';
import { executePoOnHold } from '../poOnHoldExecutor';
import { isKnownSupplier } from '../supplierMaster';

/**
 * @param {unknown} v
 * @returns {string}
 */
const str = (v) => (typeof v === 'string' ? v.trim() : '');

const todayDay = () => sdcClock.now().slice(0, 10);

/** @type {CommandTarget} */
export const poOnHoldDecisionTarget = {
  readState: (id) => poOnHoldStore.get(id)?.state ?? null,
  readScopeOwner: (id) => poOnHoldStore.get(id)?.supplierId ?? null,
  readEntity: (id) => poOnHoldStore.get(id) ?? null,
  applyTransition: (id, toState, payload, scope) => {
    // PEX-8 — the end of the grace period: the system runs the option that stands.
    if (toState === 'Executed') {
      executePoOnHold(id);
      return;
    }
    // The policy hook has already refused every payload this could not store.
    const option = /** @type {import('../../../transitions/poOnHold').PoOnHoldOption} */ (
      str(payload.option)
    );
    poOnHoldStore.append(id, 'Chosen', option, {
      kind: 'chosen',
      option,
      at: sdcClock.now(),
      actor: scope.actor ?? NO_PERSON
    });
  },
  requireCreationOwner: true,
  creationOwner: (payload) => {
    const sid = str(payload.supplierId);
    return isKnownSupplier(sid) ? sid : null;
  },
  create: (payload, _toState, scope) => {
    const supplierId = str(payload.supplierId);
    const materialCode = str(payload.materialCode);
    const poLineId = str(payload.poLineId);
    const line = poOnHoldFor(supplierId, materialCode, poLineId);
    const option = /** @type {import('../../../transitions/poOnHold').PoOnHoldOption} */ (
      str(payload.option)
    );
    // [Proposed] "Suggest again": the line's decision already ran and left a
    // remainder on hold, so this is a new round — a new decision, never a
    // second row on the old one. BL-481c: the new round gets its own last day
    // to choose (day 1 = today) and does not move the row's 14 days.
    const previous = line?.decision ? poOnHoldStore.get(line.decision.id) : undefined;
    const today = todayDay();
    const graceDays = line?.grace.graceDays ?? PO_ON_HOLD_RULES.graceDays;
    const onHoldAtSuggestion = line?.leftoverState === 'onHold';
    const lastChoiceDay = lastChoiceDayFor({
      suggestionDay: today,
      inGrace: line?.leftoverState === 'inGrace',
      // The 14 days are frozen once they start (point 11), so the window closes
      // with them and not with an end date that changed afterwards.
      firstDay: line?.grace.firstDay ?? today,
      graceDays
    });
    const row = poOnHoldStore.insert({
      supplierId,
      materialCode,
      poId: line?.poId,
      poLineId,
      poNumber: line?.poNumber,
      firstDay: line?.grace.firstDay ?? today,
      ...(previous ? { round: (previous.round ?? 1) + 1, previousId: previous.id } : {}),
      qty: line?.qty ?? 0,
      state: 'Suggested',
      suggested: option,
      chosen: null,
      lastChoiceDay,
      onHoldAtSuggestion,
      history: [{ kind: 'suggested', option, at: sdcClock.now(), actor: scope.actor ?? NO_PERSON }]
    });
    return { entityId: row.id };
  }
};

// PEX-8 BR-01 — the planner suggests on a PO line that is on hold, once per
// round: a line whose decision already executed and left a remainder takes a
// new one ("Suggest again", [Proposed]); any other line with a decision is
// refused. BL-481c: an Expected leftover (end date today or later) refuses
// every suggestion, naming the end date; nothing waits before it.
bindPolicyHook(POLICY_HOOKS.PO_ON_HOLD_SUGGESTABLE, ({ payload }) => {
  const refusal = poOnHoldOptionRefusal(payload.option);
  if (refusal) return { ok: false, reason: refusal };
  const poLineId = str(payload.poLineId);
  if (!poLineId)
    return {
      ok: false,
      reason: 'PO_ON_HOLD_NO_LINE: the suggestion must name the PO line (poLineId)'
    };
  const line = poOnHoldFor(str(payload.supplierId), str(payload.materialCode), poLineId);
  if (!line)
    return {
      ok: false,
      reason:
        'PO_ON_HOLD_NO_LINE: nothing is on hold for this supplier and material on this PO line'
    };
  if (line.leftoverState === 'expected')
    return { ok: false, reason: poOnHoldExpectedRefusal(line.endDate) };
  if (line.decision && line.execution.status !== 'executed')
    return {
      ok: false,
      reason: 'PO_ON_HOLD_ALREADY_SUGGESTED: this line already has a suggestion'
    };
  return { ok: true };
});

// PEX-8 BR-01 — the supplier chooses up to and including the decision's own
// last day to choose (BL-481c).
bindPolicyHook(POLICY_HOOKS.PO_ON_HOLD_CHOOSABLE, ({ entityId, payload }) => {
  const refusal = poOnHoldOptionRefusal(payload.option);
  if (refusal) return { ok: false, reason: refusal };
  const d = poOnHoldStore.get(entityId);
  const line = d ? poOnHoldFor(d.supplierId, d.materialCode, d.poLineId ?? '') : undefined;
  if (!line || line.decision?.id !== entityId)
    return { ok: false, reason: 'PO_ON_HOLD_NO_LINE: this line is no longer on hold' };
  const today = todayDay();
  if (!d?.lastChoiceDay || today > d.lastChoiceDay)
    return {
      ok: false,
      reason:
        'PO_ON_HOLD_GRACE_ENDED: the last day to choose has passed; the planner’s suggestion applies'
    };
  return { ok: true };
});

// PEX-8 BR-02/BR-05 — the execution runs when the line is still on hold, the
// decision's day to apply has come (its last day to choose is over, or the
// supplier chose on a row that was PO On Hold), an option stands and the facts
// it needs are on record.
bindPolicyHook(POLICY_HOOKS.PO_ON_HOLD_EXECUTABLE, ({ entityId }) => {
  const d = poOnHoldStore.get(entityId);
  const line = d ? poOnHoldFor(d.supplierId, d.materialCode, d.poLineId ?? '') : undefined;
  if (!line || line.decision?.id !== entityId)
    return { ok: false, reason: 'PO_ON_HOLD_NO_LINE: this line is no longer on hold' };
  const chosen = d?.history.find((h) => h.kind === 'chosen');
  const applyDay = d?.lastChoiceDay
    ? decisionApplyDay({
        onHoldAtSuggestion: d.onHoldAtSuggestion === true,
        chosenDay: chosen ? chosen.at.slice(0, 10) : null,
        lastChoiceDay: d.lastChoiceDay
      })
    : null;
  if (applyDay === null || todayDay() < applyDay)
    return { ok: false, reason: 'PO_ON_HOLD_GRACE_RUNNING: the time to choose has not ended' };
  if (line.effective === null)
    return {
      ok: false,
      reason: 'PO_ON_HOLD_NO_OPTION: no option stands; the line is with the planner'
    };
  if (line.execution.plan?.blocked)
    return {
      ok: false,
      reason: `PO_ON_HOLD_BLOCKED: ${line.execution.plan.blocked === 'noCap' ? 'the FG cap cannot be computed' : 'no lead time on record'}`
    };
  return { ok: true };
});
