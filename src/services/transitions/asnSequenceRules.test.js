// AIB-1 (BL-348) — the 4 ZWME021 sequence rules, probed both ways: a known-GOOD
// ASN passes before each known-BAD line is refused BY NAME, and the compare
// itself is exercised through the real dispatcher on the submit verb.
import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from '../data/mock/MockCommandService';
import { asnStore } from '../data/mock/stores/asnStore';
import { callOffStore } from '../data/mock/stores/callOffStore';
import { purchaseOrderStore } from '../data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '../data/mock/stores/goodsReceiptStore';
import { PERSONA_SYSTEM_ROLES } from './businessRoles';
import { asnSequenceRead } from './fulfilmentRules/asnSequence';
import { nextFreeSequence } from './shipmentNotice';
import { NO_PERSON } from '@context/noPerson';
/** @import { QueryScope } from '../data/types' */

const svc = new MockCommandService();
/** @type {QueryScope} */
const sup = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
});

const PO = 'PO-2025-00108';
const MAT = 'PK-PETB-8802';
const ETA = '2026-09-20';

// PO-2025-00108 carries one line (PK-PETB-8802 × 150,000), so the verb probes
// submit one line; the AC-02 to AC-04 line pairs are the PURE probes below,
// which is where a second line's differing value belongs.
const LINES = [{ materialCode: MAT, shippedQty: 1_000 }];

/** @param {Record<string, unknown>} patch */
const read = (patch = {}) =>
  asnSequenceRead({
    sequence: '1',
    externalId: 'SURAT JALAN 1',
    poReference: 'PO-1',
    deliveryDate: '2026-08-21',
    lines: [{ materialCode: 'MAT-A' }, { materialCode: 'MAT-B' }],
    ...patch
  });

describe('AC-01 — the slide’s 2 lines pass', () => {
  it('one PO, one delivery date, one External ID and a sequence is accepted', () => {
    const res = read();
    expect(res.ok).toBe(true);
    expect(res.sequenceMissing).toBe(false);
    expect(res.externalIdMissing).toBe(false);
    expect(res.lines).toEqual([]);
  });
});

describe('AC-02 — two POs in one sequence are refused, naming BOTH numbers', () => {
  it('the second line carries its own PO and the error names both', () => {
    const res = read({
      lines: [
        { materialCode: 'MAT-A', poReference: '4200000113' },
        { materialCode: 'MAT-B', poReference: '4200000199' }
      ]
    });
    expect(res.ok).toBe(false);
    expect(res.lines).toEqual([
      { materialCode: 'MAT-B', code: 'po', value: '4200000199', expected: '4200000113' }
    ]);
  });

  it('the same two POs still pass when the lines agree (the known-GOOD control)', () => {
    expect(
      read({
        lines: [
          { materialCode: 'MAT-A', poReference: '4200000113' },
          { materialCode: 'MAT-B', poReference: '4200000113' }
        ]
      }).lines
    ).toEqual([]);
  });
});

describe('AC-03 — two delivery dates in one sequence are refused', () => {
  it('names the line’s date and the sequence’s date', () => {
    const res = read({
      lines: [
        { materialCode: 'MAT-A', deliveryDate: '2026-08-21' },
        { materialCode: 'MAT-B', deliveryDate: '2026-08-22' }
      ]
    });
    expect(res.ok).toBe(false);
    expect(res.lines).toEqual([
      { materialCode: 'MAT-B', code: 'deliveryDate', value: '2026-08-22', expected: '2026-08-21' }
    ]);
  });
});

describe('AC-04 — two External IDs in one sequence are refused', () => {
  it('names the line’s External ID and the sequence’s', () => {
    const res = read({
      lines: [
        { materialCode: 'MAT-A', externalId: 'SURAT JALAN 1' },
        { materialCode: 'MAT-B', externalId: 'SURAT JALAN 2' }
      ]
    });
    expect(res.ok).toBe(false);
    expect(res.lines).toEqual([
      {
        materialCode: 'MAT-B',
        code: 'externalId',
        value: 'SURAT JALAN 2',
        expected: 'SURAT JALAN 1'
      }
    ]);
  });
});

describe('AC-05 — a blank sequence is refused, and so is a blank SJ', () => {
  it('a blank sequence fails the read', () => {
    const res = read({ sequence: '   ' });
    expect(res.ok).toBe(false);
    expect(res.sequenceMissing).toBe(true);
  });

  it('a blank External ID (Surat Jalan) fails the read', () => {
    const res = read({ externalId: '' });
    expect(res.ok).toBe(false);
    expect(res.externalIdMissing).toBe(true);
  });

  it('the blank checks do not blame individual lines — the field is the failure', () => {
    expect(read({ sequence: '' }).lines).toEqual([]);
  });
});

describe('one sequence = one ASN (AIB-D1) — the peer check', () => {
  const PEER = (patch = {}) => ({
    asnNumber: 'ASN-2026-9001',
    sequence: '1',
    poReference: 'PO-1',
    eta: '2026-08-21',
    externalId: 'SURAT JALAN 1',
    ...patch
  });

  it('a peer on the same sequence with a different PO is refused, naming both POs', () => {
    const res = read({ peers: [PEER({ poReference: 'PO-9' })] });
    expect(res.ok).toBe(false);
    expect(res.lines[0]).toMatchObject({ code: 'po', value: 'PO-1', expected: 'PO-9' });
  });

  it('a peer with the same values is the same sequence twice — refused by name', () => {
    const res = read({ peers: [PEER()] });
    expect(res.ok).toBe(false);
    expect(res.alreadyUsedBy).toBe('ASN-2026-9001');
  });

  it('a DIFFERENT sequence is not a peer; a cancelled ASN is not filtered here (the caller does)', () => {
    expect(read({ peers: [PEER({ sequence: '2' })] }).ok).toBe(true);
  });
});

// ── The verb — the same rule below the surface (AR-11) ──────────────────────
describe('submit — the hub assigns the sequence while the SJ and line rules still block', () => {
  const confirmPo = () =>
    svc.dispatch(sup, {
      transitionId: 't_po_confirm',
      entity: 'purchaseOrder',
      entityId: 'po-008',
      payload: { confirmedQuantities: [150000] }
    });

  const nextNumber = () =>
    nextFreeSequence(asnStore.all().filter((a) => a.supplierId === 'sup-007'));

  /** BL-463b — batch data for co-0013's delivery, through the new verb. */
  const seedBatch = async () => {
    const c = callOffStore.get('co-0013');
    if ((c?.batches ?? []).some((b) => b.deliveryId === 'd1' && !b.asnNumber)) return;
    const res = await svc.dispatch(sup, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: 'co-0013',
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: 'po-008',
            poLineId: 'li-008a',
            batchNumber: 'BATCH-1',
            manufacturingDate: '2026-08-01',
            quantity: 1000
          }
        ]
      }
    });
    expect(res.status, res.reason).toBe('done');
  };

  /** @param {Record<string, unknown>} patch */
  const create = async (patch = {}) => {
    await confirmPo();
    await seedBatch();
    return svc.dispatch(sup, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO,
        // BL-475 — PO-2025-00108 is a directMaterial PO on the call-off route.
        callOffId: 'co-0013',
        carrier: 'Sample Courier',
        trackingNumber: 'SMPL-1',
        eta: ETA,
        shipDate: '2026-09-18',
        lines: LINES,
        ...patch
      }
    });
  };

  /** @param {string} asnNumber @param {Record<string, unknown>} patch */
  const submit = (asnNumber, patch = {}) =>
    svc.dispatch(sup, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'SMPL-1',
        eta: ETA,
        shipDate: '2026-09-18',
        lines: LINES.map((l) => ({ ...l, batchNumber: 'BATCH-1' })),
        ...patch
      }
    });

  it('a submission with no sequence is accepted and the hub assigns the next number', async () => {
    const expected = nextNumber();
    const created = await create({ externalId: 'SJ-HUB-1' });
    expect(created.status).toBe('done');
    const res = await submit(/** @type {string} */ (created.entityId));
    expect(res.status, res.reason).toBe('done');
    const stored = asnStore.get(/** @type {string} */ (created.entityId));
    expect(stored?.status).toBe('Submitted');
    expect(stored?.sequence).toBe(expected);
  });

  it('a blank SJ is refused by name', async () => {
    const created = await create();
    const res = await submit(/** @type {string} */ (created.entityId), { externalId: '  ' });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/Surat Jalan/);
  });

  it('a caller-sent sequence used on another PO is ignored and the hub number is stored', async () => {
    // ASN-2025-00211 is sup-007's seeded In-Transit ASN with sequence 1 on
    // PO-2025-00107; the new ASN is on PO-2025-00108. BL-474 — the caller's
    // '1' is ignored and the hub's next number is stored instead.
    const expected = nextNumber();
    const created = await create({ externalId: 'SJ-71' });
    const res = await submit(/** @type {string} */ (created.entityId), {
      sequence: '1',
      externalId: 'SJ-71'
    });
    expect(res.status, res.reason).toBe('done');
    const stored = asnStore.get(/** @type {string} */ (created.entityId));
    expect(stored?.sequence).toBe(expected);
    expect(stored?.sequence).not.toBe('1');
  });

  it('two submits sending the same sequence get two different hub numbers', async () => {
    const first = await create({ externalId: 'SJ-72' });
    // Both drafts open first: once one ships short, the next ASN waits for the
    // planner's decision on the rest (BL-462a).
    const second = await create({ externalId: 'SJ-72B' });
    const firstSubmit = await submit(/** @type {string} */ (first.entityId), { sequence: '72' });
    expect(firstSubmit.status, firstSubmit.reason).toBe('done');
    const secondSubmit = await submit(/** @type {string} */ (second.entityId), { sequence: '72' });
    expect(secondSubmit.status, secondSubmit.reason).toBe('done');
    const s1 = asnStore.get(/** @type {string} */ (first.entityId))?.sequence;
    const s2 = asnStore.get(/** @type {string} */ (second.entityId))?.sequence;
    expect(s1).not.toBe('72');
    expect(s2).not.toBe('72');
    expect(s2).not.toBe(s1);
  });

  it('a complete submission with the SJ is accepted and stores the hub number', async () => {
    const expected = nextNumber();
    const created = await create({ externalId: 'SJ-73' });
    const res = await submit(/** @type {string} */ (created.entityId));
    expect(res.status, res.reason).toBe('done');
    const stored = asnStore.get(/** @type {string} */ (created.entityId));
    expect(stored?.status).toBe('Submitted');
    expect(stored?.sequence).toBe(expected);
    expect(stored?.externalId).toBe('SJ-73');
  });
});
