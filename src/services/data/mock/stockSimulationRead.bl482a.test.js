// ─────────────────────────────────────────────────────────────────────────────
// BL-482a (CLO-8) — the waiting quantity through the stock simulation read and
// the real supplier call-off commands.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { callOffStore } from './stores/callOffStore';
import { sdcClock } from '../../sdc';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
/** @import { QueryScope, StockSimulationRow } from '../types' */
/** @import { StockSimulation } from '../../transitions/simulateSupplierStock' */

const reads = new MockProcurementService();
const commands = new MockCommandService();
const SUP = 'sup-007';
const MAT = 'PK-PETB-8801';

/** @type {QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const supplier = {
  personaType: 'supplier',
  supplierId: SUP,
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  sdcClock.reset();
  callOffStore.reset();
});

/** @returns {Promise<StockSimulation>} */
const simOf = async () => {
  const rows = (await reads.getStockSimulation(planner)).items;
  const row = /** @type {StockSimulationRow} */ (
    rows.find((r) => r.supplierId === SUP && r.materialCode === MAT)
  );
  if (!row?.simulation) throw new Error('no simulation row');
  return row.simulation;
};

describe('BL-482a · the waiting quantity through the read model', () => {
  it('AC-2 · confirming the released call-off clears waiting and subtracts it from free', async () => {
    const before = await simOf();
    expect(before.waitingForAnswer).toBe(15000);
    if (before.freeToCallOff === null) throw new Error('expected free to call off');
    const freeBefore = before.freeToCallOff;
    const calledBefore = before.calledOffNotShipped;

    const res = await commands.dispatch(supplier, {
      transitionId: 't_calloff_confirm',
      entity: 'callOff',
      entityId: 'co-0003',
      payload: {}
    });
    expect(res.status, res.reason).toBe('done');
    const after = await simOf();
    expect(after.waitingForAnswer).toBe(0);
    expect(after.calledOffNotShipped).toBe(calledBefore + 15000);
    expect(after.freeToCallOff).toBe(freeBefore - 15000);
  });

  it('AC-2 · rejecting the released call-off clears waiting and leaves free unchanged', async () => {
    const before = await simOf();
    expect(before.waitingForAnswer).toBe(15000);
    const freeBefore = before.freeToCallOff;
    const calledBefore = before.calledOffNotShipped;

    const res = await commands.dispatch(supplier, {
      transitionId: 't_calloff_reject',
      entity: 'callOff',
      entityId: 'co-0003',
      payload: { reason: 'Production line under maintenance' }
    });
    expect(res.status, res.reason).toBe('done');
    const after = await simOf();
    expect(after.waitingForAnswer).toBe(0);
    expect(after.freeToCallOff).toBe(freeBefore);
    expect(after.calledOffNotShipped).toBe(calledBefore);
  });
});
