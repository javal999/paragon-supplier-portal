// ─────────────────────────────────────────────────────────────────────────────
// BL-482d — AC-9: the supplier's max stock on Feedstock reconcile does not
// change. Procurement keeps it through `t_maxstock_set`; PTI's max stock (the
// planner's verb `t_ptimaxstock_set`) is a different value and leaves it alone.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { maxStockStore } from '../../transitions/maxStock';
import { NO_PERSON } from '@context/noPerson';
/** @import { QueryScope } from '../types' */

const svc = new MockCommandService();
const reads = new MockProcurementService();

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning', 'procurement'],
  actor: NO_PERSON
};
const PAIR = 'sup-007|PK-PETB-8801';
const rowOf = async () => {
  const row = (await reads.getFixedStockReconcile(buyer)).items.find((r) => r.key === PAIR);
  if (!row) throw new Error(`feedstock reconcile row ${PAIR} missing`);
  return row;
};

beforeEach(() => {
  maxStockStore.reset();
});

describe('AC-9 — the supplier’s max stock on Feedstock reconcile does not change', () => {
  it('entering PTI’s max stock leaves the supplier’s max stock alone, and Procurement’s verb still sets it', async () => {
    expect((await rowOf()).maxStock).toBeNull();
    // PTI's max stock, through its new verb (before the change: the verb is unknown and nothing moves).
    await svc.dispatch(
      { ...buyer, businessRoles: ['planning'] },
      {
        transitionId: 't_ptimaxstock_set',
        entity: 'ptiMaxStock',
        entityId: 'PK-PETB-8801',
        payload: { quantity: 5_000, startDate: '2026-08-31', reason: 'Monthly check' }
      }
    );
    expect((await rowOf()).maxStock).toBeNull();
    expect(maxStockStore.changes()).toHaveLength(0);

    // The supplier's max stock keeps its own verb and store (Procurement).
    const res = await svc.dispatch(
      { ...buyer, businessRoles: ['procurement'] },
      {
        transitionId: 't_maxstock_set',
        entity: 'maxStock',
        entityId: PAIR,
        payload: { quantity: 90_000, setBy: NO_PERSON }
      }
    );
    expect(res.status, res.reason).toBe('done');
    expect((await rowOf()).maxStock).toBe(90_000);
  });
});
