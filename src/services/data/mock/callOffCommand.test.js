// ────────────────────────────────────────────────────────────────────────────
// Call-off verbs (REQ-E09-01, REQ-E09-03, REQ-E09-04) dispatched through the
// REAL MockCommandService against the real stores. Every rule is probed both
// ways — a known-good input that passes and a known-bad one refused BY NAME —
// and every walk ends in the store.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
/** @import { QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES, rolesHolding } from '../../transitions/businessRoles';
import { headsUpsFor, umbrellaRemaining } from '../../transitions/callOffRules';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();
const reads = new MockProcurementService();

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
const sup008 = supplier('sup-008');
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

// po-007 / li-007a: 200,000 PCS; the seed releases 185,000, so 15,000 remain.
const LINE = { poId: 'po-007', poLineId: 'li-007a' };
/**
 * @param {string} transitionId
 * @param {string} entityId
 * @param {Record<string, unknown>} [payload]
 * @param {QueryScope} [scope]
 */
const verb = (transitionId, entityId, payload = {}, scope = sup007) =>
  svc.dispatch(scope, { transitionId, entity: 'callOff', entityId, payload });

/**
 * BL-463b — the batch data a confirmed delivery needs before shipping: one
 * batch covering co-0006 (10,000 PCS on po-007 / li-007a), through the verb.
 * @param {string} id
 * @param {number} quantity
 */
const giveBatch = (id, quantity) =>
  verb('t_calloff_batch', id, {
    deliveryId: 'd1',
    batches: [
      {
        poId: 'po-007',
        poLineId: 'li-007a',
        batchNumber: 'LOT-6',
        manufacturingDate: '2026-08-01',
        quantity
      }
    ]
  });
/**
 * @param {Record<string, unknown>} payload
 * @param {QueryScope} [scope]
 */
const release = (payload, scope = buyer) =>
  svc.dispatch(scope, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: { ...LINE, needDate: '2026-09-20', type: 'forecast', ...payload }
  });
const remaining = () => {
  const line = /** @type {import('../types').PurchaseOrder} */ (purchaseOrderStore.get('po-007'))
    .lineItems[0];
  return umbrellaRemaining(line, callOffStore.all()).remainingQty;
};

describe('roles (bilateral): the planner plans and reviews, the supplier answers and ships', () => {
  it('each call-off atom sits in exactly one lane on the right side', () => {
    expect(rolesHolding('calloff:plan')).toEqual(['planning']);
    expect(rolesHolding('calloff:review')).toEqual(['planning']);
    expect(rolesHolding('calloff:confirm')).toEqual(['fulfilment']);
    expect(rolesHolding('calloff:dispatch')).toEqual(['fulfilment']);
  });
});

describe('release (REQ-E09-01 BR-04 / AC-03) — blocked beyond what remains, by policy', () => {
  it('known-good: exactly the remaining 15,000 is released, awaiting the supplier', async () => {
    expect(remaining()).toBe(15000);
    const res = await release({ quantity: 15000 });
    expect(res.status).toBe('done');
    const row = /** @type {import('../types').CallOff} */ (
      callOffStore.get(/** @type {NonNullable<typeof res.entityId>} */ (res.entityId))
    );
    expect(row).toMatchObject({
      status: 'Awaiting Confirmation',
      supplierId: 'sup-007',
      materialCode: 'PK-PETB-8801',
      quantity: 15000
    });
    expect(row.releasedAt).toBeTruthy();
    expect(remaining()).toBe(0);
  });

  it('known-bad: 15,001 is refused and nothing is stored', async () => {
    const before = callOffStore.all().length;
    const res = await release({ quantity: 15001 });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/POLICY_REJECTED:calloff_within_remaining:EXCEEDS_REMAINING/);
    expect(callOffStore.all()).toHaveLength(before);
  });

  it('BL-49: the refusal is on remaining QUANTITY and names both figures', async () => {
    const res = await release({ quantity: 15001 });
    expect(res.reason).toMatch(
      /EXCEEDS_REMAINING: 15001 PCS is more than the 15000 PCS remaining on PO-2025-00107/
    );
    expect(res.reason).not.toMatch(/EXCEEDS_REMAINING_VALUE/);
  });

  // OLD RULE: a draft could be planned beyond remaining and release refused it.
  // NEW RULE (BL-461b, CLO-2 BR-03): a line never exceeds what is left on its PO
  // line, checked at draft (creation) and again at release.
  it('a draft beyond remaining is refused at draft too, and a draft within it releases', async () => {
    const before = callOffStore.all().length;
    const refused = await svc.dispatch(buyer, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: { ...LINE, quantity: 20000, needDate: '2026-09-25', type: 'jit' }
    });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/EXCEEDS_REMAINING: 20000 PCS/);
    expect(refused.reason).toMatch(/15000 PCS remaining/);
    expect(callOffStore.all()).toHaveLength(before);

    const drafted = await svc.dispatch(buyer, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: { ...LINE, quantity: 15000, needDate: '2026-09-25', type: 'jit' }
    });
    expect(drafted.status).toBe('done');
    const released = await verb(
      't_calloff_release_draft',
      /** @type {NonNullable<typeof drafted.entityId>} */ (drafted.entityId),
      {},
      buyer
    );
    expect(released.status).toBe('done');
    expect(
      /** @type {import('../types').CallOff} */ (
        callOffStore.get(/** @type {NonNullable<typeof drafted.entityId>} */ (drafted.entityId))
      ).status
    ).toBe('Awaiting Confirmation');
  });

  it('the umbrella PO must be approved and open, and the need date real and not past', async () => {
    const onSent = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: 'po-008',
        poLineId: 'li-008a',
        quantity: 10,
        needDate: '2026-09-20',
        type: 'jit'
      }
    });
    expect(onSent.reason).toMatch(/calloff_line_valid:PO PO-2025-00108 is not approved and open/);
    expect((await release({ quantity: 10, needDate: '2026-08-01' })).reason).toMatch(
      /need date is in the past/
    );
    expect((await release({ quantity: 10, type: 'weekly' })).reason).toMatch(
      /type must be JIT or forecast-based/
    );
  });

  it('only the planner releases: a supplier is refused', async () => {
    const res = await release({ quantity: 10 }, sup007);
    expect(res.reason).toMatch(/ROLE_NOT_PERMITTED/);
  });
});

describe('drafts — edit and dismiss need a reason (REQ-E09-01 BR-03)', () => {
  it('edit: refused without a reason; with one, the change and its reason are kept', async () => {
    expect(
      (await verb('t_calloff_edit_draft', 'co-0012', { quantity: 12000 }, buyer)).reason
    ).toMatch(/MISSING_FIELDS:reason/);
    expect(
      (await verb('t_calloff_edit_draft', 'co-0012', { quantity: 12000, reason: '   ' }, buyer))
        .status
    ).toBe('failed');
    const ok = await verb(
      't_calloff_edit_draft',
      'co-0012',
      { quantity: 12000, reason: 'Full pallets' },
      buyer
    );
    expect(ok.status).toBe('done');
    const row = /** @type {import('../types').CallOff} */ (callOffStore.get('co-0012'));
    expect(row).toMatchObject({ status: 'Draft', quantity: 12000 });
    expect(row.notes[row.notes.length - 1]).toMatchObject({ action: 'edit', text: 'Full pallets' });
  });

  it('dismiss: refused without a reason; with one, the draft is Dismissed', async () => {
    expect((await verb('t_calloff_dismiss', 'co-0012', {}, buyer)).status).toBe('failed');
    expect(
      (await verb('t_calloff_dismiss', 'co-0012', { reason: 'Promotion cancelled' }, buyer)).status
    ).toBe('done');
    expect(/** @type {import('../types').CallOff} */ (callOffStore.get('co-0012')).status).toBe(
      'Dismissed'
    );
  });

  it('a supplier never sees a draft', async () => {
    const mine = await reads.getCallOffs(sup007);
    expect(mine.items.map((c) => c.id)).not.toContain('co-0012');
    expect(mine.items.every((c) => c.supplierId === 'sup-007')).toBe(true);
    expect((await reads.getCallOffs(buyer)).items.map((c) => c.id)).toContain('co-0012');
  });
});

describe('supplier confirmation, no tolerance (REQ-E09-03 BR-02..BR-04, CLO-4 BR-05, AC-01, AC-02)', () => {
  // co-0003: sup-007, forecast-based, 15,000, awaiting confirmation.
  it('confirm as requested → Confirmed, accepted automatically', async () => {
    expect((await verb('t_calloff_confirm', 'co-0003')).status).toBe('done');
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Confirmed',
      confirmation: { approval: 'auto' }
    });
  });

  // ⚠️ PREMISE CHANGED AT BL-463a (CLO-4 BR-05, owner 2026-12-28): CR-05 and
  // its tolerance are retired. Exact quantity on the need date is accepted
  // automatically; any other quantity or date — higher or lower, earlier or
  // later — waits for the planner.
  it('forecast-based: exactly +5% now waits for the planner', async () => {
    await verb('t_calloff_confirm_changes', 'co-0003', { confirmedQty: 15750 });
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Confirmed with Changes',
      confirmation: { approval: 'awaiting', deliveries: [{ quantity: 15750 }] }
    });
  });

  it('forecast-based: one unit beyond +5% waits for the planner', async () => {
    await verb('t_calloff_confirm_changes', 'co-0003', { confirmedQty: 15751 });
    expect(
      /** @type {import('../types').CallOff} */ (callOffStore.get('co-0003')).confirmation?.approval
    ).toBe('awaiting');
  });

  it('JIT: any difference waits too — +5% waits and beyond it waits', async () => {
    const atLimit = await release({ quantity: 1000, type: 'jit' });
    await verb(
      't_calloff_confirm_changes',
      /** @type {NonNullable<typeof atLimit.entityId>} */ (atLimit.entityId),
      { confirmedQty: 1050 }
    );
    expect(
      /** @type {import('../types').CallOff} */ (
        callOffStore.get(/** @type {NonNullable<typeof atLimit.entityId>} */ (atLimit.entityId))
      ).confirmation?.approval
    ).toBe('awaiting');
    const beyond = await release({ quantity: 1000, type: 'jit' });
    await verb(
      't_calloff_confirm_changes',
      /** @type {NonNullable<typeof beyond.entityId>} */ (beyond.entityId),
      { confirmedQty: 1051 }
    );
    expect(
      /** @type {import('../types').CallOff} */ (
        callOffStore.get(/** @type {NonNullable<typeof beyond.entityId>} */ (beyond.entityId))
      ).confirmation?.approval
    ).toBe('awaiting');
  });

  it('a shortfall waits for the planner — a partial delivery that stays pending', async () => {
    await verb('t_calloff_confirm_changes', 'co-0003', { confirmedQty: 9000 });
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Confirmed with Changes',
      confirmation: { approval: 'awaiting', deliveries: [{ quantity: 9000 }] }
    });
  });

  it('a later date always goes to approval — one day later is enough', async () => {
    const needDate = /** @type {import('../types').CallOff} */ (callOffStore.get('co-0003'))
      .needDate;
    const nextDay = new Date(Date.parse(`${needDate}T00:00:00.000Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    await verb('t_calloff_confirm_new_date', 'co-0003', { confirmedDate: nextDay });
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Confirmed with New Date',
      confirmation: { approval: 'awaiting' }
    });
  });

  it('an earlier date goes to approval (no early allowance; CLO-4 BR-05)', async () => {
    const needDate = /** @type {import('../types').CallOff} */ (callOffStore.get('co-0003'))
      .needDate;
    const dayBefore = new Date(Date.parse(`${needDate}T00:00:00.000Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    await verb('t_calloff_confirm_new_date', 'co-0003', { confirmedDate: dayBefore });
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Confirmed with New Date',
      confirmation: { approval: 'awaiting' }
    });
  });

  it('a malformed answer is refused by name and leaves the call-off unanswered', async () => {
    expect(
      (
        await verb('t_calloff_confirm_new_date', 'co-0003', {
          confirmedDate: /** @type {import('../types').CallOff} */ (callOffStore.get('co-0003'))
            .needDate
        })
      ).reason
    ).toMatch(/calloff_confirmation_valid:confirmation: sameDate/);
    expect(
      (
        await verb('t_calloff_confirm_partial', 'co-0003', {
          deliveries: [{ quantity: 1, date: '2026-09-09' }]
        })
      ).reason
    ).toMatch(/splitTotal/);
    expect(/** @type {import('../types').CallOff} */ (callOffStore.get('co-0003')).status).toBe(
      'Awaiting Confirmation'
    );
  });

  it('partially confirm in 2 deliveries with 2 dates → Partially Confirmed', async () => {
    const res = await verb('t_calloff_confirm_partial', 'co-0003', {
      deliveries: [
        { quantity: 10000, date: '2026-09-07' },
        { quantity: 5000, date: '2026-09-14' }
      ]
    });
    expect(res.status).toBe('done');
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Partially Confirmed',
      confirmation: { approval: 'awaiting' }
    });
  });

  it('reject needs a reason', async () => {
    expect((await verb('t_calloff_reject', 'co-0003', { reason: '' })).reason).toMatch(
      /MISSING_FIELDS:reason/
    );
    expect((await verb('t_calloff_reject', 'co-0003', { reason: 'No resin' })).status).toBe('done');
    expect(callOffStore.get('co-0003')).toMatchObject({
      status: 'Rejected',
      rejectionReason: 'No resin'
    });
  });

  it("only the call-off's own supplier answers; the planner cannot answer for it", async () => {
    await expect(verb('t_calloff_confirm', 'co-0003', {}, sup008)).rejects.toMatchObject({
      code: 'SCOPE_DENIED'
    });
    expect((await verb('t_calloff_confirm', 'co-0003', {}, buyer)).reason).toMatch(
      /ROLE_NOT_PERMITTED/
    );
  });
});

describe('planner review (BR-04) and change (edge case)', () => {
  // co-0004: new date awaiting approval.
  it('approve keeps the confirmation state and accepts it', async () => {
    expect((await verb('t_calloff_approve', 'co-0004', {}, buyer)).status).toBe('done');
    expect(callOffStore.get('co-0004')).toMatchObject({
      status: 'Confirmed with New Date',
      confirmation: { approval: 'approved' }
    });
    // Nothing is waiting any more, so a second approval is refused.
    expect((await verb('t_calloff_approve', 'co-0004', {}, buyer)).reason).toMatch(
      /NOT_AWAITING_APPROVAL/
    );
  });

  it('reject needs a comment and returns the call-off to Awaiting Confirmation', async () => {
    expect(
      (await verb('t_calloff_reject_confirmation', 'co-0004', { reviewComment: ' ' }, buyer)).status
    ).toBe('failed');
    expect(
      (
        await verb(
          't_calloff_reject_confirmation',
          'co-0004',
          { reviewComment: 'Line stops on the 12th' },
          buyer
        )
      ).status
    ).toBe('done');
    const row = /** @type {import('../types').CallOff} */ (callOffStore.get('co-0004'));
    expect(row.status).toBe('Awaiting Confirmation');
    expect(row.confirmation).toBeUndefined();
    expect(row.notes[row.notes.length - 1]).toMatchObject({
      action: 'returned',
      text: 'Line stops on the 12th'
    });
  });

  it('an auto-accepted confirmation cannot be "approved" again', async () => {
    expect((await verb('t_calloff_approve', 'co-0006', {}, buyer)).reason).toMatch(
      /ILLEGAL_TRANSITION|NOT_AWAITING_APPROVAL/
    );
  });

  it('changing a confirmed call-off returns it to Awaiting Confirmation, with a reason', async () => {
    expect((await verb('t_calloff_change', 'co-0006', { quantity: 9000 }, buyer)).reason).toMatch(
      /MISSING_FIELDS:reason/
    );
    expect(
      (
        await verb(
          't_calloff_change',
          'co-0006',
          { quantity: 9000, reason: 'Demand dropped' },
          buyer
        )
      ).status
    ).toBe('done');
    const row = /** @type {import('../types').CallOff} */ (callOffStore.get('co-0006'));
    expect(row).toMatchObject({ status: 'Awaiting Confirmation', quantity: 9000 });
    expect(row.confirmation).toBeUndefined();
  });

  it('a change is refused once the call-off has shipped, and beyond remaining', async () => {
    expect(
      (await verb('t_calloff_change', 'co-0002', { quantity: 1, reason: 'x' }, buyer)).reason
    ).toMatch(/ALREADY_DISPATCHED/);
    expect(
      (await verb('t_calloff_change', 'co-0006', { quantity: 25001, reason: 'x' }, buyer)).reason
    ).toMatch(/EXCEEDS_REMAINING/);
  });
});

describe('dispatch heads-up (REQ-E09-04) and ASN gating (REQ-E09-03 BR-06)', () => {
  const HEADS_UP = { shippedDate: '2026-09-01', expectedArrival: '2026-09-03', quantity: 10000 };

  it('known-good: a heads-up on a confirmed call-off is recorded (partial dispatch allowed)', async () => {
    // BL-463b — batch data first.
    expect((await giveBatch('co-0006', 10000)).status).toBe('done');
    expect(
      (await verb('t_calloff_dispatch', 'co-0006', { ...HEADS_UP, quantity: 6000 })).status
    ).toBe('done');
    expect(
      (await verb('t_calloff_dispatch', 'co-0006', { ...HEADS_UP, quantity: 4000 })).status
    ).toBe('done');
    expect(
      /** @type {import('../types').CallOff} */ (callOffStore.get('co-0006')).dispatches.map(
        (d) => d.quantity
      )
    ).toEqual([6000, 4000]);
  });

  it('refused on an unconfirmed call-off, and on one still awaiting approval', async () => {
    expect((await verb('t_calloff_dispatch', 'co-0003', HEADS_UP)).reason).toMatch(
      /ILLEGAL_TRANSITION/
    );
    expect((await verb('t_calloff_dispatch', 'co-0004', HEADS_UP)).reason).toMatch(
      /CALL_OFF_NOT_CONFIRMED/
    );
    expect(
      /** @type {import('../types').CallOff} */ (callOffStore.get('co-0004')).dispatches
    ).toEqual([]);
  });

  it('refused with arrival before shipping', async () => {
    expect((await giveBatch('co-0006', 10000)).status).toBe('done');
    expect(
      (await verb('t_calloff_dispatch', 'co-0006', { ...HEADS_UP, expectedArrival: '2026-08-30' }))
        .reason
    ).toMatch(/expected arrival is before the shipped date/);
  });

  /** @param {Record<string, unknown>} payload */
  const createAsn = (payload) =>
    svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: { poReference: 'PO-2025-00107', ...payload }
    });

  it('an ASN for an unconfirmed call-off is refused; for a confirmed one it is created and linked', async () => {
    const refused = await createAsn({ callOffId: 'co-0003' });
    expect(refused.reason).toMatch(/POLICY_REJECTED:asn_calloff_confirmed:CALL_OFF_NOT_CONFIRMED/);
    expect((await createAsn({ callOffId: 'co-0004' })).reason).toMatch(/awaiting approval/);
    expect((await createAsn({ callOffId: 'co-0007' })).reason).toMatch(/is not on PO-2025-00107/);

    expect((await giveBatch('co-0006', 10000)).status).toBe('done');
    const ok = await createAsn({ callOffId: 'co-0006' });
    expect(ok.status).toBe('done');
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof ok.entityId>} */ (ok.entityId))
      ).callOffId
    ).toBe('co-0006');
  });

  it('a submitted ASN for the call-off counts as its heads-up — the supplier does not report twice', async () => {
    expect((await giveBatch('co-0006', 10000)).status).toBe('done');
    const created = await createAsn({
      callOffId: 'co-0006',
      // BL-462b — the batch data's lot (LOT-6); another lot would be a change.
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 10000, batchNumber: 'LOT-6' }],
      shipDate: '2026-09-01'
    });
    const asnNumber = /** @type {NonNullable<typeof created.entityId>} */ (created.entityId);
    expect(
      headsUpsFor(
        /** @type {import('../types').CallOff} */ (callOffStore.get('co-0006')),
        asnStore.all()
      )
    ).toEqual([]); // a draft has not shipped
    const submitted = await svc.dispatch(sup007, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'B 1 XY',
        eta: '2026-09-02',
        shipDate: '2026-09-01',
        // AIB-1 BR-04 (BL-348) — the Surat Jalan; BL-474 — the hub assigns the sequence.
        externalId: 'SJ-TEST-37'
      }
    });
    expect(submitted.reason).toBeUndefined();
    expect(submitted.status).toBe('done');
    expect(
      headsUpsFor(
        /** @type {import('../types').CallOff} */ (callOffStore.get('co-0006')),
        asnStore.all()
      ).map((h) => h.ref)
    ).toEqual([asnNumber]);
    // …and a change is now refused because it has shipped.
    expect(
      (await verb('t_calloff_change', 'co-0006', { quantity: 1, reason: 'x' }, buyer)).reason
    ).toMatch(/ALREADY_DISPATCHED/);
  });

  it('BL-475 — a PO-level ASN (no call-off named) is refused on a callOffs PO', async () => {
    // PREMISE CHANGED BY BL-475 (OAG-1 BR-05): PO-2025-00107 is an mrp PO, and
    // a callOffs PO takes an ASN only from a confirmed call-off.
    const res = await createAsn({});
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/CALL_OFF_REQUIRED/);
  });
});

describe('BL-47 / BL-49 demo rows, walked through the real verbs', () => {
  it('the planner approves the +5.1% answer (CO-2026-0014) and the earlier-date answer (CO-2026-0016)', async () => {
    expect((await verb('t_calloff_approve', 'co-0014', {}, buyer)).status).toBe('done');
    expect(callOffStore.get('co-0014')).toMatchObject({
      status: 'Confirmed with Changes',
      confirmation: { approval: 'approved' }
    });
    expect((await verb('t_calloff_approve', 'co-0016', {}, buyer)).status).toBe('done');
    expect(callOffStore.get('co-0016')).toMatchObject({
      status: 'Confirmed with New Date',
      confirmation: { approval: 'approved' }
    });
  });

  it('the accepted partial (CO-2026-0015) is not waiting, so there is nothing to approve', async () => {
    expect((await verb('t_calloff_approve', 'co-0015', {}, buyer)).reason).toMatch(
      /NOT_AWAITING_APPROVAL/
    );
  });

  it('li-024a: draft CO-2026-0018 (45,000 of 37,000 remaining) is refused on quantity; CO-2026-0019 (exactly 37,000) releases', async () => {
    const refused = await verb('t_calloff_release_draft', 'co-0018', {}, buyer);
    expect(refused.reason).toMatch(
      /EXCEEDS_REMAINING: 45000 PCS is more than the 37000 PCS remaining on PO-2026-00124/
    );
    expect(/** @type {import('../types').CallOff} */ (callOffStore.get('co-0018')).status).toBe(
      'Draft'
    );
    expect((await verb('t_calloff_release_draft', 'co-0019', {}, buyer)).status).toBe('done');
    expect(/** @type {import('../types').CallOff} */ (callOffStore.get('co-0019')).status).toBe(
      'Awaiting Confirmation'
    );
  });

  it('li-028a has no quantity: a release is checked on remaining VALUE, both sides of the boundary', async () => {
    /** @param {number} quantity */
    const onValueLine = (quantity) =>
      svc.dispatch(buyer, {
        transitionId: 't_calloff_release',
        entity: 'callOff',
        payload: {
          poId: 'po-028',
          poLineId: 'li-028a',
          quantity,
          needDate: '2026-09-20',
          type: 'forecast'
        }
      });
    // 280,000,000 remains; 127 KG = 279,400,000 fits, 128 KG = 281,600,000 does not.
    const over = await onValueLine(128);
    expect(over.reason).toMatch(
      /EXCEEDS_REMAINING_VALUE: 281600000 is more than the 280000000 remaining on PO-2026-00128/
    );
    const fits = await onValueLine(127);
    expect(fits.status).toBe('done');
    expect(
      callOffStore.get(/** @type {NonNullable<typeof fits.entityId>} */ (fits.entityId))
    ).toMatchObject({ poLineId: 'li-028a', quantity: 127, status: 'Awaiting Confirmation' });
    // Draft CO-2026-0021 (150 KG = 330,000,000) is refused on value too.
    expect((await verb('t_calloff_release_draft', 'co-0021', {}, buyer)).reason).toMatch(
      /EXCEEDS_REMAINING_VALUE/
    );
  });
});
