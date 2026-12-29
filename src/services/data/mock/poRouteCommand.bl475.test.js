// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — the command layer and the reads for the two PO routes:
// `callOffs` (mrp / directMaterial) and `single` (one delivery, 1 ASN).
//
// The PO type is set on the store rows here so the spec states the route it
// exercises instead of relying on the sample fixtures' own types.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, applyPtiStockRefresh } from './MockCommandService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
import { allDemandAnticipation } from './demandAnticipationReadModel';
import { allDemandAnticipationWithSupply } from './supplyBelowDemandReadModel';
import { allPoOnHoldFigures } from './poOnHoldReadModel';
import { blanketBalances, supplyGapRows } from '../../transitions/supplyBelowDemandRules';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { sdcClock } from '../../sdc';
import { addDays, dayOf } from '../../engine/dates';
import { NO_PERSON } from '@context/noPerson';
import { POStatus } from '../types';
/** @import { QueryScope, PurchaseOrder } from '../types' */

const svc = new MockCommandService();

/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const procurement = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['procurement'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const planning = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
});

afterEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
});

/** @param {string} id @param {import('../types').PoDocumentType} documentType */
const typeOf = (id, documentType) =>
  purchaseOrderStore.update(id, (p) => ({ ...p, documentType, deliveryRoute: undefined }));

/** @param {string} poNumber @param {Record<string, unknown>} [patch] */
const createAsn = (poNumber, patch = {}) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: { poReference: poNumber, ...patch }
  });

/** @param {PurchaseOrder} po @param {string} asnNumber @param {number} received */
const addReceipt = (po, asnNumber, received) =>
  goodsReceiptStore.add({
    id: 'gr-bl475-1',
    grNumber: 'GR-2026-901',
    asnId: asnNumber,
    asnNumber,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    supplierName: po.supplierName,
    receivedDate: '2026-08-31',
    receivedBy: 'Warehouse Supervisor',
    status: 'Pending Inspection',
    inspectionResults: [
      {
        materialCode: 'PK-PETB-8801',
        description: 'PET Bottle 200ml Frosted — Wardah Series',
        qtyExpected: 15000,
        qtyReceived: received,
        qtyAccepted: 0,
        qtyRejected: 0,
        visualCheck: 'Pending',
        packagingCheck: 'Pending'
      }
    ],
    disposition: 'Pending'
  });

/** The next call-off date for a new draft/release. */
const soon = () => addDays(dayOf(sdcClock.now()), 3);

// ── AC-3 ─────────────────────────────────────────────────────────────────────
describe('AC-3 — an ASN without a call-off on a callOffs PO is refused by the command layer', () => {
  it('refuses Create ASN without a call-off on an mrp PO, and accepts one naming a confirmed call-off', async () => {
    typeOf('po-007', 'mrp');
    const refused = await createAsn('PO-2025-00107', {
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 1000, batchNumber: 'LOT-1' }]
    });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/PO-2025-00107/);
    expect(refused.reason).toMatch(/call-off/i);

    // BL-463b — the confirmed delivery needs its batch data before an ASN.
    const batched = await svc.dispatch(sup007, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: 'po-007',
            poLineId: 'li-007a',
            batchNumber: 'LOT-1',
            manufacturingDate: '2026-08-01',
            quantity: 10000
          }
        ]
      }
    });
    expect(batched.status, batched.reason).toBe('done');
    const accepted = await createAsn('PO-2025-00107', {
      callOffId: 'co-0006',
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 1000, batchNumber: 'LOT-1' }]
    });
    expect(accepted.status).toBe('done');
  });
});

// ── AC-5 ─────────────────────────────────────────────────────────────────────
describe('AC-5 — one active ASN on a single PO', () => {
  it('refuses a second active ASN, also with a kept-open receipt, and accepts one after the whole receipt is rejected', async () => {
    purchaseOrderStore.update('po-027', (p) => ({
      ...p,
      documentType: 'capex',
      lineItems: [
        {
          id: 'li-027a',
          materialCode: 'PK-PETB-8801',
          description: 'PET Bottle 200ml Frosted — Wardah Series',
          quantity: 15000,
          uom: 'PCS',
          unitPrice: 1600,
          confirmedQty: 15000
        }
      ]
    }));
    const first = await createAsn('PO-2026-00127', {
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 15000, batchNumber: 'LOT-1' }]
    });
    expect(first.status).toBe('done');
    const asnNumber = /** @type {string} */ (first.entityId);

    const second = await createAsn('PO-2026-00127', {
      overShipReason: 'test bypass of the quantity check',
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 7000, batchNumber: 'LOT-2' }]
    });
    expect(second.status).toBe('failed');
    expect(second.reason).toMatch(/PO-2026-00127/);

    // A receipt of 8,000 on 15,000 is kept open for the missing quantity.
    const po = /** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-027'));
    addReceipt(po, asnNumber, 8000);
    const third = await createAsn('PO-2026-00127', {
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 7000, batchNumber: 'LOT-2' }]
    });
    expect(third.status).toBe('failed');

    // PTI rejects the whole receipt: the supplier can send the goods again.
    goodsReceiptStore.update('gr-bl475-1', (g) => ({ ...g, status: 'Rejected' }));
    const fourth = await createAsn('PO-2026-00127', {
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 7000, batchNumber: 'LOT-2' }]
    });
    expect(fourth.status).toBe('done');
  });
});

// ── AC-6 ─────────────────────────────────────────────────────────────────────
describe('AC-6 — Procurement switches a callOffs PO to single', () => {
  it('switches a directMaterial PO without call-offs, and refuses one after a released call-off', async () => {
    typeOf('po-027', 'directMaterial');
    const noReason = await svc.dispatch(procurement, {
      transitionId: 't_po_switch_delivery_route',
      entity: 'purchaseOrder',
      entityId: 'po-027',
      payload: {}
    });
    expect(noReason.status).toBe('failed');

    const switched = await svc.dispatch(procurement, {
      transitionId: 't_po_switch_delivery_route',
      entity: 'purchaseOrder',
      entityId: 'po-027',
      payload: { reason: 'Delivered once, in one shipment' }
    });
    expect(switched.status).toBe('done');
    expect(/** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-027')).deliveryRoute).toBe(
      'single'
    );

    typeOf('po-024', 'directMaterial');
    const refused = await svc.dispatch(procurement, {
      transitionId: 't_po_switch_delivery_route',
      entity: 'purchaseOrder',
      entityId: 'po-024',
      payload: { reason: 'Try to switch after a call-off was released' }
    });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/PO-2026-00124/);
    expect(refused.reason).toMatch(/released call-off/i);
  });
});

// ── AC-9 ─────────────────────────────────────────────────────────────────────
describe('AC-9 — a one-delivery PO takes no call-off', () => {
  it('refuses a draft and a release of a call-off on a capex PO, naming the PO', async () => {
    typeOf('po-027', 'capex');
    const draftPayload = {
      poId: 'po-027',
      poLineId: 'li-027a',
      quantity: 1000,
      needDate: soon(),
      type: 'forecast'
    };
    const draft = await svc.dispatch(planning, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: draftPayload
    });
    expect(draft.status).toBe('failed');
    expect(draft.reason).toMatch(/PO-2026-00127/);
    expect(draft.reason).toMatch(/delivered once, with 1 ASN/i);

    const release = await svc.dispatch(planning, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: draftPayload
    });
    expect(release.status).toBe('failed');
    expect(release.reason).toMatch(/PO-2026-00127/);
    expect(release.reason).toMatch(/delivered once, with 1 ASN/i);
  });

  it('refuses a draft and a release on a directMaterial PO that Procurement switched to single', async () => {
    typeOf('po-027', 'directMaterial');
    const switched = await svc.dispatch(procurement, {
      transitionId: 't_po_switch_delivery_route',
      entity: 'purchaseOrder',
      entityId: 'po-027',
      payload: { reason: 'One shipment only' }
    });
    expect(switched.status).toBe('done');

    const draft = await svc.dispatch(planning, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: {
        poId: 'po-027',
        poLineId: 'li-027a',
        quantity: 1000,
        needDate: soon(),
        type: 'forecast'
      }
    });
    expect(draft.status).toBe('failed');
    expect(draft.reason).toMatch(/PO-2026-00127/);
    expect(draft.reason).toMatch(/delivered once, with 1 ASN/i);

    const release = await svc.dispatch(planning, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: 'po-027',
        poLineId: 'li-027a',
        quantity: 1000,
        needDate: soon(),
        type: 'forecast'
      }
    });
    expect(release.status).toBe('failed');
    expect(release.reason).toMatch(/PO-2026-00127/);
  });

  it('refuses an edit, a release of an open draft and a change of a call-off on a one-delivery PO', async () => {
    typeOf('po-024', 'capex');
    // co-0019 is a draft of exactly the 37,000 left on li-024a: releasing it is legal today.
    const released = await svc.dispatch(planning, {
      transitionId: 't_calloff_release_draft',
      entity: 'callOff',
      entityId: 'co-0019',
      payload: {}
    });
    expect(released.status).toBe('failed');
    expect(released.reason).toMatch(/PO-2026-00124/);
    expect(released.reason).toMatch(/delivered once, with 1 ASN/i);

    const edited = await svc.dispatch(planning, {
      transitionId: 't_calloff_edit_draft',
      entity: 'callOff',
      entityId: 'co-0019',
      payload: { quantity: 30000, reason: 'Smaller release' }
    });
    expect(edited.status).toBe('failed');
    expect(edited.reason).toMatch(/PO-2026-00124/);

    typeOf('po-007', 'capex');
    const changed = await svc.dispatch(planning, {
      transitionId: 't_calloff_change',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: { quantity: 9000, reason: 'Split delivery' }
    });
    expect(changed.status).toBe('failed');
    expect(changed.reason).toMatch(/PO-2025-00107/);
  });
});

// ── AC-10 ────────────────────────────────────────────────────────────────────
describe('AC-10 — new call-offs skip a one-delivery PO and use the next callOffs PO', () => {
  const MAT = 'RM-STEAR-7300';
  /** @returns {import('../types').CallOff[]} */
  const drafts = () =>
    callOffStore
      .all()
      .filter((c) => c.materialCode === MAT && c.origin === 'ropFisik' && c.status === 'Draft');

  it('the automatic draft uses the mrp PO when the oldest open PO is single', () => {
    // PO-2025-00116 is the oldest open PO of the pair; its receipt rejected as a
    // whole leaves it open. PO-2026-01933 is the next one.
    typeOf('po-016', 'capex');
    goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Rejected' }));
    typeOf('po-s3-1', 'mrp');
    applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 1010 }]);
    const made = drafts();
    expect(made.map((c) => c.poNumber)).toEqual(['PO-2026-01933']);
  });

  it('with only the single PO open, the automatic draft makes no draft', () => {
    typeOf('po-016', 'capex');
    goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Rejected' }));
    purchaseOrderStore.update('po-s3-1', (p) => ({ ...p, status: POStatus.CLOSED }));
    applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 1010 }]);
    expect(drafts()).toEqual([]);
  });
});

// ── AC-11 (command half) ─────────────────────────────────────────────────────
describe('AC-11 — a PO without a document type accepts its first call-off', () => {
  it('accepts a release on an untyped PO with no call-off yet', async () => {
    purchaseOrderStore.update('po-027', (p) => {
      const { documentType: _t, deliveryRoute: _r, ...rest } = p;
      return /** @type {PurchaseOrder} */ (rest);
    });
    const res = await svc.dispatch(planning, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: 'po-027',
        poLineId: 'li-027a',
        quantity: 1000,
        needDate: soon(),
        type: 'forecast'
      }
    });
    expect(res.status).toBe('done');
  });
});

// ── AC-12 ────────────────────────────────────────────────────────────────────
describe('AC-12 — the switch is refused while a draft call-off is open', () => {
  it('refuses with a text that says to dismiss the draft first, then works after the dismissal', async () => {
    typeOf('po-027', 'directMaterial');
    const drafted = await svc.dispatch(planning, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: {
        poId: 'po-027',
        poLineId: 'li-027a',
        quantity: 1000,
        needDate: soon(),
        type: 'forecast'
      }
    });
    expect(drafted.status).toBe('done');
    const draftId = /** @type {string} */ (drafted.entityId);

    const refused = await svc.dispatch(procurement, {
      transitionId: 't_po_switch_delivery_route',
      entity: 'purchaseOrder',
      entityId: 'po-027',
      payload: { reason: 'One shipment only' }
    });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/PO-2026-00127/);
    expect(refused.reason).toMatch(/dismiss/i);

    const dismissed = await svc.dispatch(planning, {
      transitionId: 't_calloff_dismiss',
      entity: 'callOff',
      entityId: draftId,
      payload: { reason: 'Not needed' }
    });
    expect(dismissed.status).toBe('done');

    const switched = await svc.dispatch(procurement, {
      transitionId: 't_po_switch_delivery_route',
      entity: 'purchaseOrder',
      entityId: 'po-027',
      payload: { reason: 'One shipment only' }
    });
    expect(switched.status).toBe('done');
    expect(/** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-027')).deliveryRoute).toBe(
      'single'
    );
  });
});

// ── AC-17 (command half) — a short ASN may still be submitted ────────────────
describe('AC-17 — the supplier can still submit a short ASN on a one-delivery PO', () => {
  it('accepts and submits an ASN of 8,000 on a 15,000 one-delivery PO', async () => {
    purchaseOrderStore.update('po-027', (p) => ({
      ...p,
      documentType: 'capex',
      deliveryRoute: undefined,
      lineItems: [{ ...p.lineItems[0], quantity: 15000, confirmedQty: 15000 }]
    }));
    const created = await createAsn('PO-2026-00127', {
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 8000, batchNumber: 'LOT-1' }]
    });
    expect(created.status).toBe('done');
    const submitted = await svc.dispatch(sup007, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: /** @type {string} */ (created.entityId),
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'B 1234 XY',
        eta: '2026-09-10',
        shipDate: '2026-09-05',
        externalId: 'SJ-BL475-2'
      }
    });
    expect(submitted.status).toBe('done');
  });
});

// ── AC-13 / AC-14 / AC-15 / AC-16 — open PO quantity on the reads ────────────
describe('the open PO quantity of a one-delivery PO after its receipt', () => {
  /** @param {string} supplierId @param {string} materialCode */
  const daRow = (supplierId, materialCode) =>
    allDemandAnticipation().find(
      (r) => r.supplierId === supplierId && r.materialCode === materialCode
    );
  /** @param {string} key */
  const pohFigure = (key) => allPoOnHoldFigures().find((f) => f.key === key);
  /** @param {string} materialCode */
  const gapRows = (materialCode) =>
    supplyGapRows(allDemandAnticipationWithSupply()).filter((g) => g.materialCode === materialCode);

  /** PO-2025-00116 becomes a one-delivery PO; the scenario PO on the same pair is closed. */
  const singleScenario = () => {
    purchaseOrderStore.update('po-016', (p) => ({
      ...p,
      documentType: 'generalGoods',
      deliveryRoute: undefined
    }));
    purchaseOrderStore.update('po-s3-1', (p) => ({ ...p, status: POStatus.CLOSED }));
  };

  it('AC-13 — a callOffs PO’s open PO quantity on Demand anticipation is the same as before', () => {
    typeOf('po-002', 'directMaterial');
    expect(daRow('sup-002', 'RM-EMUL-9410')?.today.ospo).toBe(6000);
    expect(pohFigure('sup-002|RM-EMUL-9410')?.ospo).toBe(6000);
  });

  it('AC-14 — with a receipt of 8,000 of 15,000, both lines are 0 open on Demand anticipation, PO On Hold and What to order', () => {
    singleScenario();
    expect(daRow('sup-002', 'RM-STEAR-7300')?.today.ospo).toBe(0);
    expect(pohFigure('sup-002|RM-STEAR-7300')?.ospo).toBe(0);
    expect(pohFigure('sup-002|RM-MYRST-7310')?.ospo).toBe(0);
    expect(
      blanketBalances(
        purchaseOrderStore.all(),
        callOffStore.all(),
        'sup-002',
        'RM-STEAR-7300',
        goodsReceiptStore.all()
      ).reduce((n, l) => n + l.balance, 0)
    ).toBe(0);
    expect(
      blanketBalances(
        purchaseOrderStore.all(),
        callOffStore.all(),
        'sup-002',
        'RM-MYRST-7310',
        goodsReceiptStore.all()
      ).reduce((n, l) => n + l.balance, 0)
    ).toBe(0);
    const gaps = gapRows('RM-STEAR-7300');
    expect(gaps.length).toBeGreaterThan(0);
    expect(
      gaps.every((g) => g.proposal.callOffs.every((c) => c.poNumber !== 'PO-2025-00116'))
    ).toBe(true);
    expect(gaps.some((g) => g.proposal.newPoQty > 0)).toBe(true);
  });

  it('AC-15 — a receipt waiting for QC is still finished; rejecting the whole receipt opens both lines again', () => {
    singleScenario();
    goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Under Inspection' }));
    expect(daRow('sup-002', 'RM-STEAR-7300')?.today.ospo).toBe(0);
    expect(pohFigure('sup-002|RM-STEAR-7300')?.ospo).toBe(0);
    expect(pohFigure('sup-002|RM-MYRST-7310')?.ospo).toBe(0);

    goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Rejected' }));
    expect(daRow('sup-002', 'RM-STEAR-7300')?.today.ospo).toBe(15000);
    expect(pohFigure('sup-002|RM-STEAR-7300')?.ospo).toBe(15000);
    expect(pohFigure('sup-002|RM-MYRST-7310')?.ospo).toBe(10000);
    // A one-delivery PO still takes no call-off, so What to order offers none.
    expect(
      gapRows('RM-STEAR-7300').every((g) =>
        g.proposal.callOffs.every((c) => c.poNumber !== 'PO-2025-00116')
      )
    ).toBe(true);
  });

  it('AC-16 — a callOffs PO with a receipt keeps its open quantity as before', () => {
    typeOf('po-017', 'mrp');
    expect(pohFigure('sup-008|PK-CART-9910')?.ospo).toBe(8000);
    expect(
      blanketBalances(
        purchaseOrderStore.all(),
        callOffStore.all(),
        'sup-008',
        'PK-CART-9910',
        goodsReceiptStore.all()
      ).reduce((n, l) => n + l.balance, 0)
    ).toBe(8000);
  });
});
