// ────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — PTI'S MAX STOCK TARGET.
//
// `entityId` IS the material code — one value per material, in whole units,
// with a start date and a reason.
//   · `readState` answers `Maintained` for a material the master holds; any
//     other id is NOT_FOUND, never a silently created row.
//   · `readScopeOwner` is null: PTI's maximum stock is the Material Planning
//     team's, so a supplier seat is denied at SCOPE on every material.
//   · `applyTransition` APPENDS a row; `previous` (the entered value in force
//     before this row), `setAt` (hub clock) and `setBy` (the session's actor)
//     are assigned here, never read from the payload.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CommandTarget } from '../../../transitions' */
import { bindPolicyHook, POLICY_HOOKS } from '../../../transitions';
import {
  parsePtiMaxStockEntityId,
  ptiMaxStockChangeFrom,
  ptiMaxStockInForce,
  ptiMaxStockRefusal
} from '../../../transitions/ptiMaxStockRules';
import { isKnownMaterial, sdcClock } from '../../../sdc';
import { dayOf } from '../../../engine/dates';
import { NO_PERSON } from '@context/noPerson';
import { ptiMaxStockStore } from '../stores/ptiMaxStockStore';

/** @param {string} id @returns {string | null} */
function resolved(id) {
  const materialCode = parsePtiMaxStockEntityId(id);
  return materialCode && isKnownMaterial(materialCode) ? materialCode : null;
}

/** @param {string} id @param {Record<string, unknown>} payload */
const refusalOf = (id, payload) => {
  if (!resolved(id)) return `PTI_MAX_STOCK_UNKNOWN: '${id}' is not a material the master holds`;
  if (!('quantity' in payload)) return 'PTI_MAX_STOCK_QUANTITY: a number is expected';
  return ptiMaxStockRefusal({
    quantity: payload.quantity,
    startDate: payload.startDate,
    reason: payload.reason
  });
};

/** @type {CommandTarget} */
export const ptiMaxStockTarget = {
  readState: (id) => (resolved(id) ? 'Maintained' : null),
  readScopeOwner: () => null,
  readEntity: (id) => {
    const code = resolved(id);
    if (!code) return null;
    const rows = ptiMaxStockStore.forMaterial(code);
    return rows.length > 0 ? rows[rows.length - 1] : null;
  },
  applyTransition: (id, _toState, payload, scope) => {
    const code = resolved(id);
    if (!code || refusalOf(id, payload) !== null) return;
    const at = sdcClock.now();
    const today = dayOf(at);
    const previous =
      ptiMaxStockInForce(ptiMaxStockStore.forMaterial(code), today)?.quantity ?? null;
    const change = ptiMaxStockChangeFrom(id, payload, scope.actor ?? NO_PERSON, at, previous);
    if (change) ptiMaxStockStore.append(change);
  }
};

// The same predicate the page's form calls (`ptiMaxStockRefusal`).
bindPolicyHook(POLICY_HOOKS.PTI_MAX_STOCK_VALID, ({ entityId, payload }) => {
  const refusal = refusalOf(entityId, payload);
  return refusal ? { ok: false, reason: refusal } : { ok: true };
});
