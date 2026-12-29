// ────────────────────────────────────────────────────────────────────────────
// BL-463a (CLO-4 BR-05) through the REAL MockCommandService: an answer that
// differs from the request waits for the planner, who can approve it or send
// it back; while it waits the supplier cannot ship or create its ASN.
// AC-2 and AC-3.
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

/**
 * @param {string} supplierId
 * @returns {QueryScope}
 */
const supplier = (supplierId) => ({
  personaType: 'supplier',
  supplierId,
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
});
const sup007 = supplier('sup-007');
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
});

// po-007 / li-007a: 15,000 PCS remain in the seed after the released call-offs.
const LINE = { poId: 'po-007', poLineId: 'li-007a' };

/** @returns {Promise<string>} */
const release = async () => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: { ...LINE, quantity: 2000, needDate: '2026-09-20', type: 'forecast' }
  });
  expect(res.status, res.reason).toBe('done');
  return /** @type {string} */ (res.entityId);
};

/**
 * @param {string} transitionId
 * @param {string} entityId
 * @param {Record<string, unknown>} [payload]
 * @param {QueryScope} [scope]
 */
const verb = (transitionId, entityId, payload = {}, scope = sup007) =>
  svc.dispatch(scope, { transitionId, entity: 'callOff', entityId, payload });

const CASES = /** @type {const} */ ([
  ['2,001', 't_calloff_confirm_changes', { confirmedQty: 2001 }, 'Confirmed with Changes'],
  ['1,999', 't_calloff_confirm_changes', { confirmedQty: 1999 }, 'Confirmed with Changes'],
  [
    'one day earlier',
    't_calloff_confirm_new_date',
    { confirmedDate: '2026-09-19' },
    'Confirmed with New Date'
  ]
]);

describe('AC-2 · the planner can approve or send back each waiting answer', () => {
  it('AC-2: 2,001; 1,999; and one day earlier each wait, and the planner approves or sends back each', async () => {
    for (const [label, transitionId, payload, toState] of CASES) {
      // Approve.
      const approvedId = await release();
      const answer = await verb(transitionId, approvedId, payload);
      expect(answer.status, label).toBe('done');
      const waiting = /** @type {CallOff} */ (callOffStore.get(approvedId));
      expect(waiting.status, label).toBe(toState);
      expect(waiting.confirmation?.approval, label).toBe('awaiting');
      const approved = await verb('t_calloff_approve', approvedId, {}, buyer);
      expect(approved.status, label).toBe('done');
      const afterApprove = /** @type {CallOff} */ (callOffStore.get(approvedId));
      expect(afterApprove.status, label).toBe(toState);
      expect(afterApprove.confirmation?.approval, label).toBe('approved');

      // Send back.
      const sentBackId = await release();
      const answer2 = await verb(transitionId, sentBackId, payload);
      expect(answer2.status, label).toBe('done');
      expect(
        /** @type {CallOff} */ (callOffStore.get(sentBackId)).confirmation?.approval,
        label
      ).toBe('awaiting');
      const sentBack = await verb(
        't_calloff_reject_confirmation',
        sentBackId,
        { reviewComment: 'Please confirm the requested quantity and date' },
        buyer
      );
      expect(sentBack.status, label).toBe('done');
      const afterSendBack = /** @type {CallOff} */ (callOffStore.get(sentBackId));
      expect(afterSendBack.status, label).toBe('Awaiting Confirmation');
      expect(afterSendBack.confirmation, label).toBeUndefined();
      expect(afterSendBack.notes[afterSendBack.notes.length - 1]?.action, label).toBe('returned');
    }
  });
});

describe('AC-3 · while an answer waits, the supplier cannot ship or create its ASN', () => {
  it('AC-3: no mark as shipped and no ASN while the answer of 2,001, 1,999 or one day earlier waits', async () => {
    for (const [label, transitionId, payload] of CASES) {
      const id = await release();
      const answer = await verb(transitionId, id, payload);
      expect(answer.status, label).toBe('done');
      const waiting = /** @type {CallOff} */ (callOffStore.get(id));
      expect(waiting.confirmation?.approval, label).toBe('awaiting');

      const ship = await verb('t_calloff_dispatch', id, {
        shippedDate: '2026-09-19',
        expectedArrival: '2026-09-20',
        quantity: 2000
      });
      expect(ship.status, label).toBe('failed');
      expect(ship.reason, label).toMatch(/CALL_OFF_NOT_CONFIRMED|awaiting approval/);

      const asn = await svc.dispatch(sup007, {
        transitionId: 't_asn_create',
        entity: 'advanceShipNotice',
        payload: { poReference: 'PO-2025-00107', callOffId: id }
      });
      expect(asn.status, label).toBe('failed');
      expect(asn.reason, label).toMatch(/CALL_OFF_NOT_CONFIRMED|awaiting approval/);
      expect(
        asnStore.all().filter((a) => a.callOffId === id),
        label
      ).toEqual([]);
      expect(/** @type {CallOff} */ (callOffStore.get(id)).dispatches, label).toEqual([]);
    }
  });
});
