// ────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — AC-1: confirming a call-off asks only for quantity and
// date, never for a batch. Through the REAL MockCommandService and stores.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
/** @import { CallOff, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
});

describe('BL-463b AC-1 — confirming without a batch', () => {
  it('AC-1: confirming 2,000 on the requested date without a batch is accepted at once', async () => {
    const released = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: 'po-007',
        poLineId: 'li-007a',
        quantity: 2000,
        needDate: '2026-09-10',
        type: 'forecast'
      }
    });
    expect(released.status, released.reason).toBe('done');
    const id = /** @type {string} */ (released.entityId);
    const confirmed = await svc.dispatch(sup007, {
      transitionId: 't_calloff_confirm',
      entity: 'callOff',
      entityId: id,
      payload: {}
    });
    expect(confirmed.status, confirmed.reason).toBe('done');
    const c = /** @type {CallOff} */ (callOffStore.get(id));
    expect(c.status).toBe('Confirmed');
    expect(c.confirmation?.approval).toBe('auto');
    expect(c.confirmation?.deliveries).toEqual([
      expect.objectContaining({ quantity: 2000, date: '2026-09-10' })
    ]);
    // No batch data was asked for or stored.
    expect(c.batches ?? []).toEqual([]);
  });
});
