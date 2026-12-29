// ────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the planner's safety-order choice for DA week 1.
//
// THE PRECEDENT IS `t_osipparam_set`, FOLLOWED: a degenerate single-state
// ledger, statePreserving, append-only. `entityId` IS the key
// (`safetyOrderChoice|<planningWeek>|<supplierId>|<materialCode>`). A changed or
// removed value needs a reason; a choice counts only for its own planning week.
// ────────────────────────────────────────────────────────────────────────────

/** @import { FlowDefinition } from '../schema' */
import { POLICY_HOOKS } from '../policyHooks';

/** @type {FlowDefinition} */
export const safetyOrderChoiceFlow = {
  entity: 'safetyOrderChoice',
  version: 1,
  states: ['Maintained'],
  initial: 'Maintained',
  /** `t_safetyorderchoice_set` is statePreserving, so nothing ever leaves it. */
  terminals: ['Maintained'],
  transitions: [
    {
      id: 't_safetyorderchoice_set',
      from: ['Maintained'],
      to: 'Maintained',
      statePreserving: true,
      trigger: 'user',
      requiredRole: 'safetyorderchoice:set',
      requiredFields: [],
      policyHooks: [POLICY_HOOKS.SAFETY_ORDER_CHOICE_VALID],
      surfaceable: { surfaced: true },
      version: 1
    }
  ]
};
