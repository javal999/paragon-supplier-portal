// ────────────────────────────────────────────────────────────────────────────
// BL-474 — the hub assigns the ASN sequence number.
//
// The number is set by the command layer when the ASN is submitted (or when a
// shelf-life exception is requested), never typed by the supplier. The next
// number is the highest the supplier has ever used, plus one; cancelled ASNs
// count. A draft has no number.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { materialOverlayStore } from './stores/materialOverlayStore';
/** @import { QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { approvedDeliveriesWithIds } from '../../transitions/callOffRules';
import { deliveryLinesOf } from '../../transitions/callOffLines';
import { nextFreeSequence } from '../../transitions/shipmentNotice';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();

/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const quality = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['compliance'],
  actor: NO_PERSON
};

// PO-2025-00107 (po-007) — sup-007, Confirmed, one line PK-PETB-8801 × 200,000.
const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const ETA = '2026-10-15';
const SHORT = '2027-03-15';
const EXACT = '2027-04-15';

const shelfLifeOn = () =>
  materialOverlayStore.append({
    materialCode: MAT,
    shelfLifeRelevant: true,
    setAt: '2026-09-29T00:00:00.000Z',
    setBy: 'test'
  });

/**
 * BL-463b — save batch data for a call-off delivery through the new verb when
 * it has none open, bounded by what the line still has to ship.
 * @param {string} callOffId
 * @param {number} requestedQty
 * @param {{ batchNumber?: string; expiryDate?: string }} [batch]
 */
const ensureBatchFor = async (callOffId, requestedQty, batch = {}) => {
  const c = /** @type {import('../types').CallOff | undefined} */ (callOffStore.get(callOffId));
  if (!c) return;
  if ((c.batches ?? []).some((b) => b.deliveryId === 'd1' && !b.asnNumber)) return;
  const entry = approvedDeliveriesWithIds(c).find((d) => d.id === 'd1');
  if (!entry) return;
  const lines = deliveryLinesOf(c, entry);
  const batches = lines.map((line) => {
    const key = `${line.poId}|${line.poLineId}`;
    const left = (c.batches ?? [])
      .filter((b) => b.deliveryId === entry.id && `${b.poId}|${b.poLineId}` === key && b.asnNumber)
      .reduce((sum, b) => sum + b.quantity, 0);
    const cap = Math.max(0, line.quantity - left);
    return {
      poId: line.poId,
      poLineId: line.poLineId,
      batchNumber: batch.batchNumber ?? 'PET-S1',
      manufacturingDate: '2026-08-01',
      expiryDate: batch.expiryDate ?? '2027-08-31',
      quantity: lines.length === 1 && requestedQty > 0 ? Math.min(requestedQty, cap) : cap
    };
  });
  const res = await svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: callOffId,
    payload: { deliveryId: 'd1', batches }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {Record<string, unknown>} [patch] */
const createAsn = async (patch = {}) => {
  const callOffId = typeof patch.callOffId === 'string' ? patch.callOffId : 'co-0006';
  const ask = Array.isArray(patch.lines)
    ? /** @type {{ shippedQty?: number }[]} */ (patch.lines).reduce(
        (sum, l) => sum + (Number(l.shippedQty) || 0),
        0
      )
    : 1_000;
  const firstLine = Array.isArray(patch.lines)
    ? /** @type {{ batchNumber?: string; expiryDate?: string }[]} */ (patch.lines)[0]
    : undefined;
  await ensureBatchFor(callOffId, ask, firstLine ?? {});
  return svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId: 'co-0006',
      lines: [{ materialCode: MAT, shippedQty: 1_000, batchNumber: 'PET-S1' }],
      ...patch
    }
  });
};

/**
 * @param {string} entityId
 * @param {Record<string, unknown>} [patch]
 */
const submitAsn = (entityId, patch = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'B 1234 XY',
      eta: ETA,
      shipDate: '2026-10-10',
      externalId: 'SJ-SUBMIT',
      ...patch
    }
  });

/** @param {string} entityId @param {Record<string, unknown>} [patch] */
const requestException = (entityId, patch = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_request_exception',
    entity: 'advanceShipNotice',
    entityId,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'B 1234 XY',
      eta: ETA,
      shipDate: '2026-10-10',
      externalId: 'SJ-EXC',
      reason: 'Only batch available before the Ramadan run',
      ...patch
    }
  });

/** @param {string} entityId */
const approveException = (entityId) =>
  svc.dispatch(quality, {
    transitionId: 't_asn_approve_exception',
    entity: 'advanceShipNotice',
    entityId,
    payload: {}
  });

/**
 * @param {string} entityId
 * @returns {string}
 */
const sequenceOf = (entityId) => {
  const asn = asnStore.get(entityId);
  return String(asn && asn.sequence ? asn.sequence : '');
};

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  materialOverlayStore.reset();
});

describe('BL-474 — the hub assigns the ASN sequence at submit', () => {
  it('AC-2 — submitting 2 ASNs one after the other gives 2 different numbers', async () => {
    const first = await createAsn();
    expect(first.status, first.reason).toBe('done');
    const firstId = /** @type {string} */ (first.entityId);
    expect((await submitAsn(firstId, { externalId: 'SJ-A' })).status).toBe('done');

    // BL-462a (task 13A) — a delivery has its own ASN and an open shortfall
    // waits for the planner, so the second ASN is raised on another call-off.
    const second = await createAsn({ callOffId: 'co-0002' });
    expect(second.status, second.reason).toBe('done');
    const secondId = /** @type {string} */ (second.entityId);
    expect((await submitAsn(secondId, { externalId: 'SJ-B' })).status).toBe('done');

    const s1 = sequenceOf(firstId);
    const s2 = sequenceOf(secondId);
    expect(s1).not.toBe('');
    expect(s2).not.toBe('');
    expect(s2).not.toBe(s1);
    expect(Number(s2)).toBeGreaterThan(Number(s1));
  });

  it('AC-3 — submit an ASN, cancel it, submit a new one: the new number is higher than the cancelled one', async () => {
    const first = await createAsn();
    const firstId = /** @type {string} */ (first.entityId);
    expect((await submitAsn(firstId, { externalId: 'SJ-C1' })).status).toBe('done');
    const cancelledSequence = sequenceOf(firstId);
    expect(cancelledSequence).not.toBe('');

    const cancel = await svc.dispatch(sup007, {
      transitionId: 't_asn_cancel',
      entity: 'advanceShipNotice',
      entityId: firstId,
      payload: { cancelReason: 'transport' }
    });
    expect(cancel.status).toBe('done');
    expect(asnStore.get(firstId)?.status).toBe('Cancelled');

    const second = await createAsn();
    const secondId = /** @type {string} */ (second.entityId);
    expect((await submitAsn(secondId, { externalId: 'SJ-C2' })).status).toBe('done');
    const nextSequence = sequenceOf(secondId);
    expect(nextSequence).not.toBe('');
    expect(Number(nextSequence)).toBeGreaterThan(Number(cancelledSequence));
  });

  it('AC-4 — a submit command that carries its own sequence value is stored with the hub’s number, not with that value', async () => {
    const before = nextFreeSequence(asnStore.all().filter((a) => a.supplierId === 'sup-007'));
    const created = await createAsn();
    const id = /** @type {string} */ (created.entityId);
    const res = await submitAsn(id, { sequence: '999', externalId: 'SJ-999' });
    expect(res.status, res.reason).toBe('done');
    const stored = asnStore.get(id);
    expect(stored?.sequence).toBe(before);
    expect(stored?.sequence).not.toBe('999');
  });

  it('AC-6 — a draft has no number, and a draft that is cancelled uses none', async () => {
    const expectedNext = nextFreeSequence(asnStore.all().filter((a) => a.supplierId === 'sup-007'));
    // A caller-sent sequence is ignored; a draft has no number.
    const created = await createAsn({ sequence: '77' });
    expect(created.status, created.reason).toBe('done');
    const id = /** @type {string} */ (created.entityId);
    expect(asnStore.get(id)?.status).toBe('Draft');
    expect(sequenceOf(id)).toBe('');

    const cancel = await svc.dispatch(sup007, {
      transitionId: 't_asn_cancel',
      entity: 'advanceShipNotice',
      entityId: id,
      payload: { cancelReason: 'transport' }
    });
    expect(cancel.status).toBe('done');
    const cancelled = asnStore.get(id);
    expect(cancelled?.status).toBe('Cancelled');
    expect(sequenceOf(id)).toBe('');

    // The cancelled draft consumed no number.
    const next = await createAsn();
    const nextId = /** @type {string} */ (next.entityId);
    expect((await submitAsn(nextId, { externalId: 'SJ-NEXT' })).status).toBe('done');
    expect(sequenceOf(nextId)).toBe(expectedNext);
  });

  it('AC-5 — an ASN keeps its number when it moves from Awaiting exception to Submitted', async () => {
    shelfLifeOn();
    const created = await createAsn({
      lines: [{ materialCode: MAT, shippedQty: 1_000, batchNumber: 'PET-S1', expiryDate: SHORT }]
    });
    expect(created.status, created.reason).toBe('done');
    const id = /** @type {string} */ (created.entityId);

    const requested = await requestException(id);
    expect(requested.status, requested.reason).toBe('done');
    expect(asnStore.get(id)?.status).toBe('Awaiting exception');
    const assigned = sequenceOf(id);
    expect(assigned).not.toBe('');

    const approved = await approveException(id);
    expect(approved.status, approved.reason).toBe('done');
    expect(asnStore.get(id)?.status).toBe('Submitted');
    expect(sequenceOf(id)).toBe(assigned);
  });

  it('AC-7 — submitting without a Surat Jalan number is still refused', async () => {
    const created = await createAsn();
    expect(created.status, created.reason).toBe('done');
    const id = /** @type {string} */ (created.entityId);
    const res = await submitAsn(id, { sequence: '999', externalId: '   ' });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/Surat Jalan/);
    expect(asnStore.get(id)?.status).toBe('Draft');
  });

  it('a number assigned to a rejected shelf-life exception is never used again', async () => {
    shelfLifeOn();
    const first = await createAsn({
      lines: [{ materialCode: MAT, shippedQty: 1_000, batchNumber: 'PET-S1', expiryDate: SHORT }]
    });
    const firstId = /** @type {string} */ (first.entityId);
    expect((await requestException(firstId)).status).toBe('done');
    const assigned = sequenceOf(firstId);
    expect(assigned).not.toBe('');

    const rejected = await svc.dispatch(quality, {
      transitionId: 't_asn_reject_exception',
      entity: 'advanceShipNotice',
      entityId: firstId,
      payload: { reason: 'Five months is too short for this SKU' }
    });
    expect(rejected.status, rejected.reason).toBe('done');
    expect(asnStore.get(firstId)?.status).toBe('Draft');
    expect(sequenceOf(firstId)).toBe('');

    // BL-462b — another batch than the batch data's PET-S1: a changed batch
    // with its reason.
    const next = await createAsn({
      lines: [
        {
          materialCode: MAT,
          shippedQty: 1_000,
          batchNumber: 'PET-S2',
          expiryDate: EXACT,
          batchChangeReason: 'The first batch does not meet the shelf life'
        }
      ]
    });
    const nextId = /** @type {string} */ (next.entityId);
    expect((await submitAsn(nextId, { externalId: 'SJ-AFTER-REJECT' })).status).toBe('done');
    expect(Number(sequenceOf(nextId))).toBeGreaterThan(Number(assigned));
    expect(sequenceOf(nextId)).not.toBe(assigned);
  });
});
