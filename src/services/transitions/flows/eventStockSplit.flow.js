// ────────────────────────────────────────────────────────────────────────────
// Event stock split per supplier × material × kind of event — CLO-8 BR-04
// (BL-482c), owner rulings 2026-12-28/29.
//
// THE PRECEDENT IS `t_osipparam_set`, FOLLOWED:
//   · A DEGENERATE SINGLE-STATE MACHINE. A split has no lifecycle; it has a
//     LEDGER of changes. The latest row of a key is in force; an earlier split
//     is never overwritten.
//   · THE ENTITY IS the ledger key (`eventStockSplitKey`):
//     `<kind>|<supplierId>|<materialCode>`. The kind is CNY, Typhoon or
//     Ramadan to Lebaran; a split belongs to the kind, not to a window.
//   · `previous`, `setAt` and `setBy` are target-assigned; the payload carries
//     `pct` (0 to 100) and `reason`.
//
// ── `eventstocksplit:set` IS A `planning` ATOM ─────────────────────────────
// The owner ruled that the Material Planner sets the split per material
// (CLO-8 BR-04). No supplier lane holds it, and the target denies every
// supplier at SCOPE.
// ────────────────────────────────────────────────────────────────────────────

/** @import { FlowDefinition } from '../schema' */
import { POLICY_HOOKS } from '../policyHooks';

/** @type {FlowDefinition} */
export const eventStockSplitFlow = {
  entity: 'eventStockSplit',
  version: 1,
  states: ['Maintained'],
  initial: 'Maintained',
  /** `t_eventstocksplit_set` is statePreserving, so nothing ever leaves it. */
  terminals: ['Maintained'],
  transitions: [
    {
      // WIRED (CLO-8 BR-04). The Material Planner records the share of the
      // strategic buffer PTI keeps for one kind of event, supplier and
      // material, with a reason.
      id: 't_eventstocksplit_set',
      from: ['Maintained'],
      to: 'Maintained',
      statePreserving: true,
      trigger: 'user',
      requiredRole: 'eventstocksplit:set',
      requiredFields: [],
      policyHooks: [POLICY_HOOKS.EVENT_STOCK_SPLIT_VALID],
      surfaceable: { surfaced: true },
      version: 1
    }
  ]
};
