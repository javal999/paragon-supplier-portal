// ────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — THE SAFETY-ORDER CHOICE TARGET.
//
// `entityId` IS the ledger key (`safetyOrderChoice|<planningWeek>|<supplierId>|<materialCode>`).
//   · `readState` answers `Maintained` for a well-formed key whose supplier and
//     material the masters resolve; any other key is NOT_FOUND.
//   · `readScopeOwner` is null: the choice is PTI's Material Planning team's, so
//     a supplier seat is denied at SCOPE on every key, real or not.
//   · `applyTransition` APPENDS a row; `setAt` (hub clock) and `setBy` (the
//     session's actor) are assigned here, never read from the payload.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CommandTarget } from '../../../transitions' */
import { mockSuppliers } from '@data/mockSuppliers';
import { bindPolicyHook, POLICY_HOOKS } from '../../../transitions';
import {
  parseSafetyOrderChoiceKey,
  safetyOrderChoiceFor,
  safetyOrderChoiceRefusal
} from '../../../transitions/safetyOrderChoiceRules';
import { hubWeeks } from '../../../transitions/demandAnticipationRules';
import { isKnownMaterial, materialEntry, sdcClock } from '../../../sdc';
import { NO_PERSON } from '@context/noPerson';
import { safetyOrderChoiceStore } from '../stores/safetyOrderChoiceStore';
import { allDemandAnticipation } from '../demandAnticipationReadModel';

/** @param {string} id */
function resolved(id) {
  const k = parseSafetyOrderChoiceKey(id);
  if (!k) return null;
  if (!isKnownMaterial(k.materialCode)) return null;
  if (!mockSuppliers.some((s) => s.id === k.supplierId)) return null;
  return k;
}

/** @param {string} id */
function calculatedFor(id) {
  const k = parseSafetyOrderChoiceKey(id);
  if (!k) return null;
  const row = allDemandAnticipation(sdcClock.now()).find(
    (r) => r.supplierId === k.supplierId && r.materialCode === k.materialCode
  );
  return row ? row.today.safetyOrder : null;
}

/** @param {string} id @param {Record<string, unknown>} payload */
const refusalOf = (id, payload) => {
  const k = parseSafetyOrderChoiceKey(id);
  if (!k)
    return 'SAFETY_ORDER_CHOICE_UNKNOWN: the key is not a planning week, supplier and material';
  return safetyOrderChoiceRefusal({
    key: id,
    payload,
    currentWeek: hubWeeks(sdcClock.now(), 1)[0],
    uom: materialEntry(k.materialCode)?.canonicalUom ?? null,
    calculated: calculatedFor(id)
  });
};

/** @type {CommandTarget} */
export const safetyOrderChoiceTarget = {
  readState: (id) => (resolved(id) ? 'Maintained' : null),
  readScopeOwner: () => null,
  readEntity: (id) => {
    const k = resolved(id);
    if (!k) return null;
    return {
      key: id,
      choice: safetyOrderChoiceFor(
        safetyOrderChoiceStore.all(),
        k.planningWeek,
        k.supplierId,
        k.materialCode
      )
    };
  },
  applyTransition: (id, _toState, payload, scope) => {
    const k = resolved(id);
    if (!k || refusalOf(id, payload) !== null) return;
    const latest = safetyOrderChoiceFor(
      safetyOrderChoiceStore.all(),
      k.planningWeek,
      k.supplierId,
      k.materialCode
    );
    const reason =
      typeof payload.safetyOrderChoiceReason === 'string'
        ? payload.safetyOrderChoiceReason.trim() || null
        : null;
    safetyOrderChoiceStore.append({
      key: id,
      planningWeek: k.planningWeek,
      supplierId: k.supplierId,
      materialCode: k.materialCode,
      value: /** @type {number} */ (payload.safetyOrderChoiceValue),
      reason,
      previous: latest ? latest.value : null,
      setAt: sdcClock.now(),
      setBy: scope.actor ?? NO_PERSON
    });
  }
};

bindPolicyHook(POLICY_HOOKS.SAFETY_ORDER_CHOICE_VALID, ({ entityId, payload }) => {
  const refusal = refusalOf(entityId, payload);
  return refusal ? { ok: false, reason: refusal } : { ok: true };
});
