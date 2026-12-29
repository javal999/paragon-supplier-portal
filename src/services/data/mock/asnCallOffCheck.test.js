// ────────────────────────────────────────────────────────────────────────────
// MR-6 BR-10 to BR-13 through the REAL MockCommandService and read service:
// the ASN against its call-off (warnings stored at submit, never a block) and
// the `callOffNotCovered` alert (PTI-only). AC-05, AC-06 and AC-07 end in the
// store or the read the page makes.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { asnStore } from './stores/asnStore';
import { callOffStore } from './stores/callOffStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { inventoryDeclarationStore } from './stores/inventoryDeclarationStore';
import { inventoryAlertLedger } from './stores/inventoryHubStores';
/** @import { CallOff, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import {
  asnCallOffWarnings,
  approvedDeliveriesWithIds,
  callOffViews
} from '../../transitions/callOffRules';
import { deliveryLinesOf } from '../../transitions/callOffLines';
import { sdcClock } from '../../sdc';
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
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};

beforeEach(() => {
  asnStore.reset();
  callOffStore.reset();
  purchaseOrderStore.reset();
  inventoryDeclarationStore.reset();
  inventoryAlertLedger.reset();
});

// co-0006 — sup-007, PO-2025-00107 / li-007a, PK-PETB-8801, 10,000 PCS, Confirmed.
const CO = 'co-0006';
const needDate = () => /** @type {CallOff} */ (callOffStore.get(CO)).needDate;

/**
 * BL-463b — save batch data for co-0006 through the new verb when the delivery
 * has none open, bounded by what the line still has to ship.
 * @param {number} requestedQty
 */
const ensureBatch = async (requestedQty) => {
  const c = /** @type {CallOff} */ (callOffStore.get(CO));
  if ((c.batches ?? []).some((b) => b.deliveryId === 'd1' && !b.asnNumber)) return;
  const entry = approvedDeliveriesWithIds(c).find((d) => d.id === 'd1');
  if (!entry) return;
  const lines = deliveryLinesOf(c, entry);
  const batches = lines.map((line, i) => {
    const key = `${line.poId}|${line.poLineId}`;
    const left = (c.batches ?? [])
      .filter((b) => b.deliveryId === entry.id && `${b.poId}|${b.poLineId}` === key && b.asnNumber)
      .reduce((sum, b) => sum + b.quantity, 0);
    const cap = Math.max(0, line.quantity - left);
    return {
      poId: line.poId,
      poLineId: line.poLineId,
      batchNumber: `LOT-SEED-${i + 1}`,
      manufacturingDate: '2026-08-01',
      quantity: lines.length === 1 && requestedQty > 0 ? Math.min(requestedQty, cap) : cap
    };
  });
  const res = await svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: CO,
    payload: { deliveryId: 'd1', batches }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {Record<string, unknown>} payload */
const createAsn = async (payload) => {
  if (payload.callOffId) {
    const ask = Array.isArray(payload.lines)
      ? /** @type {{ shippedQty?: number }[]} */ (payload.lines).reduce(
          (sum, l) => sum + (Number(l.shippedQty) || 0),
          0
        )
      : 0;
    await ensureBatch(ask);
  }
  return svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: { poReference: 'PO-2025-00107', shipDate: needDate(), ...payload }
  });
};
/**
 * @param {string} asnNumber
 * @param {Record<string, unknown>} [payload]
 */
const submitAsn = (asnNumber, payload = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'B 1 XY',
      eta: needDate(),
      // AIB-1 BR-04 (BL-348) — the Surat Jalan. BL-474 — the hub assigns the sequence.
      externalId: `SJ-${asnNumber}`,
      ...payload
    }
  });
/** @param {number} qty */
const lines = (qty) => [{ materialCode: 'PK-PETB-8801', shippedQty: qty, batchNumber: 'LOT-1' }];
/** @param {string} asnNumber */
const plannerView = (asnNumber) =>
  asnCallOffWarnings(
    /** @type {import('../types').ASN} */ (asnStore.get(asnNumber)),
    callOffViews(callOffStore.all(), asnStore.all(), goodsReceiptStore.all(), sdcClock.now()),
    asnStore.all()
  );

describe('AC-05 — an ASN 10% over the call-off submits and shows the mismatch with figures (no tolerance, CLO-4 BR-06)', () => {
  it('fires: 11,000 against 10,000 is submitted, and the warning is stored and recomputed for the planner', async () => {
    const created = await createAsn({ callOffId: CO, lines: lines(11000) });
    expect(created.status).toBe('done');
    const res = await submitAsn(
      /** @type {NonNullable<typeof created.entityId>} */ (created.entityId)
    );
    expect(res.reason).toBeUndefined();
    expect(res.status).toBe('done');
    const stored = /** @type {import('../types').ASN} */ (
      asnStore.get(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
    );
    expect(stored.status).toBe('Submitted');
    const qtyOver = {
      kind: 'qtyOver',
      detail: { callOffNumber: 'CO-2026-0006', shipped: 11000, agreed: 10000, pct: 10 }
    };
    expect(stored.callOffWarnings).toEqual([qtyOver]);
    expect(
      plannerView(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
    ).toEqual([qtyOver]);
  });

  it('passes: 10,000 on the agreed date submits with no warning stored', async () => {
    const created = await createAsn({ callOffId: CO, lines: lines(10000) });
    await submitAsn(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId));
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
      ).callOffWarnings
    ).toBeUndefined();
    expect(
      plannerView(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
    ).toEqual([]);
  });

  it('edge case 6 — the planner sees the CURRENT comparison after the call-off changes; the record keeps what was shown', async () => {
    const created = await createAsn({ callOffId: CO, lines: lines(10000) });
    await submitAsn(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId));
    const co = /** @type {CallOff} */ (callOffStore.get(CO));
    callOffStore.update(CO, () => ({
      ...co,
      confirmation: {
        .../** @type {import('../types').CallOffConfirmation} */ (co.confirmation),
        deliveries: [{ quantity: 8000, date: co.needDate }]
      }
    }));
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
      ).callOffWarnings
    ).toBeUndefined();
    expect(
      plannerView(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId)).map(
        (w) => w.detail
      )
    ).toEqual([{ callOffNumber: 'CO-2026-0006', shipped: 10000, agreed: 8000, pct: 25 }]);
  });
});

describe('BR-10 date — a late ETA warns and still submits', () => {
  it('fires: an ETA 3 days after the agreed date', async () => {
    const created = await createAsn({ callOffId: CO, lines: lines(10000) });
    const eta = new Date(Date.parse(`${needDate()}T00:00:00.000Z`) + 3 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const res = await submitAsn(
      /** @type {NonNullable<typeof created.entityId>} */ (created.entityId),
      { eta }
    );
    expect(res.status).toBe('done');
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
      ).callOffWarnings
    ).toEqual([
      {
        kind: 'late',
        detail: { callOffNumber: 'CO-2026-0006', eta, agreedDate: needDate(), days: 3 }
      }
    ]);
  });
});

describe('BR-10 under — the "last ASN" mark is stored, and only then does a shortfall warn', () => {
  it('fires on the final ASN; the same quantity not marked final passes', async () => {
    const final = await createAsn({ callOffId: CO, lines: lines(9000), callOffFinal: true });
    await submitAsn(/** @type {NonNullable<typeof final.entityId>} */ (final.entityId));
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof final.entityId>} */ (final.entityId))
      )
    ).toMatchObject({
      callOffFinal: true,
      callOffWarnings: [{ kind: 'qtyUnder', detail: { shipped: 9000, agreed: 10000, pct: 10 } }]
    });
    asnStore.reset();
    const part = await createAsn({ callOffId: CO, lines: lines(9000) });
    await submitAsn(/** @type {NonNullable<typeof part.entityId>} */ (part.entityId));
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof part.entityId>} */ (part.entityId))
      ).callOffWarnings
    ).toBeUndefined();
  });

  it('the Submit drawer can clear the mark it set on the draft', async () => {
    const draft = await createAsn({ callOffId: CO, lines: lines(9000), callOffFinal: true });
    await submitAsn(/** @type {NonNullable<typeof draft.entityId>} */ (draft.entityId), {
      callOffFinal: false
    });
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof draft.entityId>} */ (draft.entityId))
      ).callOffFinal
    ).toBeUndefined();
  });
});

describe('BL-475 — an ASN with no call-off on a callOffs PO is refused (replaces the unlinked warning)', () => {
  it('refuses Create ASN without a call-off on PO-2025-00107 (mrp)', async () => {
    const res = await createAsn({ lines: lines(1000) });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/CALL_OFF_REQUIRED/);
  });

  it('passes: the same ASN linked to the call-off carries no unlinked warning', async () => {
    const created = await createAsn({ callOffId: CO, lines: lines(10000) });
    await submitAsn(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId));
    expect(
      /** @type {import('../types').ASN} */ (
        asnStore.get(/** @type {NonNullable<typeof created.entityId>} */ (created.entityId))
      ).callOffWarnings
    ).toBeUndefined();
  });
});

describe('AC-07 — callOffNotCovered: 1,000 due inside the lead time against SOH + production of 600', () => {
  // sup-002 × RM-STEAR-7300 has a 21-day lead time on record and no call-off.
  const now = () => sdcClock.now();
  /** @param {number} n */
  const dayFromNow = (n) => new Date(Date.parse(now()) + n * 86_400_000).toISOString().slice(0, 10);
  const declare = () =>
    inventoryDeclarationStore.add(
      /** @type {Parameters<typeof inventoryDeclarationStore.add>[0]} */ ({
        // The store's own id, so this is the latest record for the pair.
        id: inventoryDeclarationStore.nextNumber(),
        supplierId: 'sup-002',
        materialCode: 'RM-STEAR-7300',
        declaredAt: now(),
        totalQty: 400,
        uom: 'KG',
        inProductionQty: 200,
        productionCompletionDate: dayFromNow(3),
        channel: 'manual',
        provenance: { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' }
      })
    );
  /**
   * @param {number} quantity
   * @returns {CallOff}
   */
  const confirmedCallOff = (quantity) => ({
    .../** @type {CallOff} */ (callOffStore.get(CO)),
    id: 'co-t-stear',
    callOffNumber: 'CO-T-STEAR',
    poId: 'po-002',
    poNumber: 'PO-T-STEAR',
    poLineId: 'li-t-stear',
    lines: [
      {
        poId: 'po-002',
        poNumber: 'PO-T-STEAR',
        poLineId: 'li-t-stear',
        materialCode: 'RM-STEAR-7300',
        quantity
      }
    ],
    supplierId: 'sup-002',
    supplierName: 'PT Sample Specialty Fats',
    materialCode: 'RM-STEAR-7300',
    uom: 'KG',
    quantity,
    needDate: dayFromNow(10),
    status: 'Confirmed',
    confirmation: {
      kind: 'confirm',
      deliveries: [{ quantity, date: dayFromNow(10) }],
      confirmedAt: now(),
      approval: 'auto'
    },
    agreedDeliveries: undefined,
    dispatches: []
  });
  const KEY = 'callOffNotCovered|RM-STEAR-7300|sup-002';

  it('fires for PTI, with the days to the need date, and is never shown to the supplier', async () => {
    declare();
    callOffStore.add(confirmedCallOff(1000));
    const pti = (await reads.getInventoryAlerts(buyer)).items;
    expect(pti.find((a) => a.key === KEY)).toMatchObject({
      rule: 'callOffNotCovered',
      status: 'open',
      daysToImpact: 10
    });
    const own = (await reads.getInventoryAlerts(supplier('sup-002'))).items;
    expect(own.some((a) => a.rule === 'callOffNotCovered')).toBe(false);
    // Known-true: the supplier still reads its own other alerts.
    expect(own.length).toBeGreaterThan(0);
  });

  it('passes: a call-off of 600 is covered by the same 600', async () => {
    declare();
    callOffStore.add(confirmedCallOff(600));
    const pti = (await reads.getInventoryAlerts(buyer)).items;
    expect(pti.some((a) => a.key === KEY)).toBe(false);
  });
});
