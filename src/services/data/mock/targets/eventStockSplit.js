// ────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — THE EVENT STOCK SPLIT TARGET.
//
// `entityId` IS the ledger key (`<kind>|<supplierId>|<materialCode>`,
// `eventStockSplitKey`); the payload carries `pct` (0 to 100) and `reason`.
//
//   · `readState` answers `Maintained` for a well-formed key whose supplier
//     and material the masters resolve; any other key is NOT_FOUND, never a
//     silently created row (the `osipParam` shape).
//   · `readScopeOwner` is null: the split is PTI's Material Planning team's, so
//     a supplier seat is denied at SCOPE on every key, real or not (§86).
//   · `applyTransition` APPENDS a row; `previous`, `setAt` (hub clock) and
//     `setBy` (the session's actor) are assigned here, never read from the
//     payload. An earlier split is never overwritten.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CommandTarget } from '../../../transitions' */
import { mockSuppliers } from '@data/mockSuppliers';
import { bindPolicyHook, POLICY_HOOKS } from '../../../transitions';
import {
  eventStockSplitRefusal,
  parseEventStockSplitKey
} from '../../../transitions/eventStockSplitRules';
import { isKnownMaterial, sdcClock } from '../../../sdc';
import { NO_PERSON } from '@context/noPerson';
import { eventStockSplitStore } from '../stores/eventStockSplitStore';

/** @param {string} id */
function resolved(id) {
  const k = parseEventStockSplitKey(id);
  if (!k) return null;
  if (!isKnownMaterial(k.materialCode)) return null;
  if (!mockSuppliers.some((s) => s.id === k.supplierId)) return null;
  return k;
}

/** @type {CommandTarget} */
export const eventStockSplitTarget = {
  readState: (id) => (resolved(id) ? 'Maintained' : null),
  readScopeOwner: () => null,
  readEntity: (id) => (resolved(id) ? (eventStockSplitStore.inForce(id) ?? { id }) : null),
  applyTransition: (id, _toState, payload, scope) => {
    const k = resolved(id);
    // The policy hook has already refused every payload this could reject.
    if (!k || eventStockSplitRefusal({ pct: payload.pct, reason: payload.reason }) !== null) return;
    eventStockSplitStore.append({
      key: id,
      kind: k.kind,
      supplierId: k.supplierId,
      materialCode: k.materialCode,
      pct: /** @type {number} */ (payload.pct),
      previous: eventStockSplitStore.inForce(id)?.pct ?? null,
      reason: String(payload.reason).trim(),
      setAt: sdcClock.now(),
      setBy: scope.actor ?? NO_PERSON
    });
  }
};

// The same predicate the page's form calls (`eventStockSplitRefusal`).
bindPolicyHook(POLICY_HOOKS.EVENT_STOCK_SPLIT_VALID, ({ entityId, payload }) => {
  if (!parseEventStockSplitKey(entityId))
    return { ok: false, reason: 'EVENT_STOCK_SPLIT_KEY_INVALID' };
  const refusal = eventStockSplitRefusal({ pct: payload.pct, reason: payload.reason });
  return refusal ? { ok: false, reason: refusal } : { ok: true };
});
