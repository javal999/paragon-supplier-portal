// ────────────────────────────────────────────────────────────────────────────
// Supplier user test — the moderator's two PTI setups (Script S4.P1 and S8.P1),
// applied at startup so a participant can open the portal on their own device.
//
// Dispatched through `t_calloff_change`, the verb the manual setup uses, so the
// policies run and the audit trail records both changes. No fixture is edited.
// Runs at every startup (`main.jsx`); the participant's own work is replayed
// after it on a reload (`withCommandLog.js`).
// ────────────────────────────────────────────────────────────────────────────

import { NO_PERSON } from '@context/noPerson';
import { LTP_DROPPED_CODE } from '../../transitions/callOffRules';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
/** @import { QueryScope } from '../types' */

/** @type {QueryScope} */
const PLANNER = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

const SETUPS = Object.freeze([
  {
    // S4.P1 — a delay the supplier approves or rejects.
    entityId: 'co-0017',
    payload: {
      reason: 'LTP turun, mohon geser tanggal pengiriman.',
      reasonCode: LTP_DROPPED_CODE,
      needDate: '2026-09-21'
    }
  },
  {
    // S8.P1 — PTI needs more than the supplier already confirmed.
    entityId: 'co-0015',
    payload: { reason: 'Kebutuhan Foresight lebih besar.', quantity: 8000 }
  }
]);

/** The state a setup changes FROM; anything else means it is already applied. */
const UNTOUCHED = 'Confirmed with Changes';

/**
 * Apply both setups. Idempotent.
 * @param {MockCommandService} [commands]
 * @returns {Promise<{ refused: { entityId: string; reason?: string }[] }>}
 */
export async function seedUserTestSetup(commands = new MockCommandService()) {
  /** @type {{ entityId: string; reason?: string }[]} */
  const refused = [];
  for (const { entityId, payload } of SETUPS) {
    const row = callOffStore.get(entityId);
    if (row && row.status !== UNTOUCHED) continue;
    const result = await commands.dispatch(PLANNER, {
      transitionId: 't_calloff_change',
      entity: 'callOff',
      entityId,
      payload
    });
    if (result.status === 'failed') refused.push({ entityId, reason: result.reason });
  }
  return { refused };
}
