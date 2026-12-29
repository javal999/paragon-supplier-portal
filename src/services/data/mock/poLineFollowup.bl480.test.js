// ─────────────────────────────────────────────────────────────────────────────
// BL-480 — the planner's follow-up on a closed PO line, through the real
// dispatcher and stores. The page half is
// `src/pages-v2/BuyerPoChanges.bl480.test.jsx`; the rules half is
// `src/services/transitions/poChangesRules.bl480.test.js`; the task row half
// is `src/pages-v2/home/buyerTodo.bl480.test.js`.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { callOffStore } from './stores/callOffStore';
import { POStatus } from '../types';
import { getTransition } from '../../transitions';
import { rolesHolding, SEEDED_SEAT_ROLES, SYSTEM_ROLES } from '../../transitions/businessRoles';
import { nextActFor } from '../../transitions/nextAct';
import { waitingLineVerbs } from '../../transitions/callOffRules';
import { sdcClock } from '../../sdc';
/** @import { PurchaseOrder, QueryScope } from '../types' */

const svc = new MockCommandService();
const PO_ID = 'po-029';
const REASON = 'Capacity is fully booked';

/** @type {QueryScope} */
const supplier = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: SEEDED_SEAT_ROLES.supplier
};
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: SEEDED_SEAT_ROLES.buyer
};
/** @type {QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning']
};
/** @type {QueryScope} */
const procurementOnly = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['procurement']
};

/** @returns {PurchaseOrder} */
const po = () => {
  const row = purchaseOrderStore.get(PO_ID);
  if (!row) throw new Error(`${PO_ID} is missing from the sample POs`);
  return row;
};

/**
 * @param {string} entityId
 * @param {string} transitionId
 * @param {Record<string, unknown>} payload
 * @param {QueryScope} [scope]
 */
const dispatch = (entityId, transitionId, payload, scope = buyer) =>
  svc.dispatch(scope, { transitionId, entity: 'purchaseOrder', entityId, payload });

/**
 * @param {string} lineId
 * @param {string} choice
 * @param {string} [note]
 * @param {QueryScope} [scope]
 */
const followUp = (lineId, choice, note, scope = planner) =>
  dispatch(
    PO_ID,
    't_po_line_followup',
    { lineId, choice, ...(note !== undefined ? { note } : {}) },
    scope
  );

/** Supplier confirms line 1 and rejects line 2; Procurement approves the rejection. */
const closedLine2 = async () => {
  const [line1, line2] = po().lineItems;
  const confirm = await dispatch(
    PO_ID,
    't_po_confirm',
    {
      confirmedQuantities: [line1.quantity, 0],
      confirmedDeliveryDate: po().requestedDeliveryDate,
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity', note: 'Line down' }]
    },
    supplier
  );
  if (confirm.status === 'failed') throw new Error(String(confirm.reason));
  const approve = await dispatch(PO_ID, 't_po_line_rejection_approve', {
    lineId: line2.id,
    reason: REASON
  });
  if (approve.status === 'failed') throw new Error(String(approve.reason));
  return { line1, line2 };
};

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  sdcClock.reset();
});

afterEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  sdcClock.reset();
});

describe('BL-480 · the purchase order follow-up verb', () => {
  it('the verb is state-preserving, on exception, and its atom sits in the planning lane', () => {
    const def = getTransition('t_po_line_followup');
    expect(def).toMatchObject({
      id: 't_po_line_followup',
      statePreserving: true,
      onException: true,
      trigger: 'user',
      requiredRole: 'pochange:decide'
    });
    expect(def?.requiredFields).toEqual(['lineId', 'choice']);
    expect(SYSTEM_ROLES.planning).toContain('pochange:decide');
    expect(rolesHolding('pochange:decide')).toEqual(['planning']);
  });

  it('onException: a Confirmed PO without a waiting line is not the planner’s move', () => {
    expect(nextActFor('purchaseOrder', POStatus.CONFIRMED, ['planning']).kind).not.toBe('mine');
    expect(waitingLineVerbs(po())).not.toContain('t_po_line_followup');
  });

  it('the planner records New PO on a closed line: the follow-up is appended with its time', async () => {
    const { line2 } = await closedLine2();
    sdcClock.set('2026-09-02T03:00:00.000Z');
    const res = await followUp(line2.id, 'newPo', 'Cover from the new PR');
    expect(res.status).toBe('done');
    // State-preserving: the order stays where it was.
    expect(po().status).toBe(POStatus.CONFIRMED);
    expect(po().lineItems[1].rejection?.followUps).toEqual([
      { choice: 'newPo', note: 'Cover from the new PR', decidedAt: '2026-09-02T03:00:00.000Z' }
    ]);
  });

  it('a changed follow-up is appended: the earlier one keeps its time and the last one counts', async () => {
    const { line2 } = await closedLine2();
    sdcClock.set('2026-09-02T03:00:00.000Z');
    expect((await followUp(line2.id, 'moveDemand', 'Shift it to next week')).status).toBe('done');
    sdcClock.set('2026-09-03T04:00:00.000Z');
    expect((await followUp(line2.id, 'newPo')).status).toBe('done');
    const followUps = po().lineItems[1].rejection?.followUps ?? [];
    expect(followUps).toHaveLength(2);
    expect(followUps[0]).toEqual({
      choice: 'moveDemand',
      note: 'Shift it to next week',
      decidedAt: '2026-09-02T03:00:00.000Z'
    });
    // No note given: the note key is not invented.
    expect(followUps[1]).toEqual({ choice: 'newPo', decidedAt: '2026-09-03T04:00:00.000Z' });
  });

  it('No action is accepted too, with and without a note', async () => {
    const { line2 } = await closedLine2();
    expect((await followUp(line2.id, 'noAction', 'Source elsewhere')).status).toBe('done');
    expect((await followUp(line2.id, 'noAction', '   ')).status).toBe('done');
    const followUps = po().lineItems[1].rejection?.followUps ?? [];
    expect(followUps.map((f) => f.choice)).toEqual(['noAction', 'noAction']);
    expect(followUps[0].note).toBe('Source elsewhere');
    expect(followUps[1].note).toBeUndefined();
  });

  it('a line still waiting for Procurement, a refusal, and an open line are refused', async () => {
    await closedLine2();
    purchaseOrderStore.reset();
    const [line1, line2] = po().lineItems;
    await dispatch(
      PO_ID,
      't_po_confirm',
      {
        confirmedQuantities: [line1.quantity, 0],
        confirmedDeliveryDate: po().requestedDeliveryDate,
        rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
      },
      supplier
    );
    // Pending: waiting for Procurement, not closed.
    const pending = await followUp(line2.id, 'newPo');
    expect(pending.status).toBe('failed');
    expect(String(pending.reason)).toMatch(/POLICY_REJECTED/);
    expect(po().lineItems[1].rejection?.followUps).toBeUndefined();
    // Open line: no rejection at all.
    const open = await followUp(line1.id, 'newPo');
    expect(open.status).toBe('failed');
    expect(String(open.reason)).toMatch(/POLICY_REJECTED/);
    // Refused rejection: back with the supplier, not closed.
    await dispatch(PO_ID, 't_po_line_rejection_refuse', {
      lineId: line2.id,
      comment: 'Please supply what you can'
    });
    const refused = await followUp(line2.id, 'moveDemand');
    expect(refused.status).toBe('failed');
    expect(String(refused.reason)).toMatch(/POLICY_REJECTED/);
  });

  it('a choice outside the three, a missing field and an unknown line are refused', async () => {
    const { line2 } = await closedLine2();
    const badChoice = await followUp(line2.id, 'orderAgain');
    expect(badChoice.status).toBe('failed');
    expect(String(badChoice.reason)).toMatch(/POLICY_REJECTED/);
    const missing = await dispatch(PO_ID, 't_po_line_followup', { lineId: line2.id }, planner);
    expect(missing.status).toBe('failed');
    expect(String(missing.reason)).toMatch(/MISSING_FIELDS/);
    const unknown = await followUp('li-does-not-exist', 'newPo');
    expect(unknown.status).toBe('failed');
    expect(String(unknown.reason)).toMatch(/POLICY_REJECTED/);
    expect(po().lineItems[1].rejection?.followUps).toBeUndefined();
  });

  it('a Procurement-only seat and a supplier cannot record the planner’s follow-up', async () => {
    const { line2 } = await closedLine2();
    const byProcurement = await followUp(line2.id, 'newPo', undefined, procurementOnly);
    expect(byProcurement.status).toBe('failed');
    expect(String(byProcurement.reason)).toMatch(/ROLE_NOT_PERMITTED/);
    const bySupplier = await followUp(line2.id, 'newPo', undefined, supplier);
    expect(bySupplier.status).toBe('failed');
    expect(String(bySupplier.reason)).toMatch(/ROLE_NOT_PERMITTED/);
    expect(po().lineItems[1].rejection?.followUps).toBeUndefined();
  });
});
