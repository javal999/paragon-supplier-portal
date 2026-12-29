// ────────────────────────────────────────────────────────────────────────────
// PTI's maximum stock per material — CLO-8 BR-03 (BL-482d), owner ruling
// 2026-12-28/29.
//
// THE PRECEDENT IS `t_maxstock_set` (the supplier's maximum stock, kept by
// Procurement), FOLLOWED:
//   · A DEGENERATE SINGLE-STATE MACHINE. A maximum stock has no lifecycle; it
//     has a LEDGER of changes (each with a start date and a reason).
//   · THE ENTITY IS the material code — ONE value per material. A change is a
//     new row with the value before it, who made it and when; nothing is
//     overwritten or deleted.
//   · `previous`, `setAt` and `setBy` are store-assigned; the payload carries
//     `quantity`, `startDate` and `reason`.
//
// ── ⚠️ `ptimaxstock:set` IS A `planning` ATOM ──────────────────────────────
// The owner ruled (CLO-Q5, 2026-12-29) that the Material Planner maintains
// PTI's maximum stock; the supplier's maximum stock stays Procurement's own
// (`maxstock:set`) on the feedstock reconcile.
// ────────────────────────────────────────────────────────────────────────────

/** @import { FlowDefinition } from '../schema' */
import { POLICY_HOOKS } from '../policyHooks';

/** @type {FlowDefinition} */
export const ptiMaxStockFlow = {
  entity: 'ptiMaxStock',
  version: 1,
  states: ['Maintained'],
  initial: 'Maintained',
  /** `t_ptimaxstock_set` is statePreserving, so nothing ever leaves it. */
  terminals: ['Maintained'],
  transitions: [
    {
      // WIRED (CLO-8 BR-03). The Material Planner enters or changes PTI's
      // maximum stock of one material, with a start date and a reason.
      id: 't_ptimaxstock_set',
      from: ['Maintained'],
      to: 'Maintained',
      statePreserving: true,
      trigger: 'user',
      requiredRole: 'ptimaxstock:set',
      requiredFields: [],
      policyHooks: [POLICY_HOOKS.PTI_MAX_STOCK_VALID],
      surfaceable: { surfaced: true },
      version: 1
    }
  ]
};
