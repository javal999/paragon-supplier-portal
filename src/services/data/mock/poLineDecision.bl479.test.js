// ─────────────────────────────────────────────────────────────────────────────
// BL-479 — Procurement decides on a rejected PO line, through the real
// dispatcher. AC-2, AC-3, AC-4, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12,
// AC-13 (selectors), AC-16 and AC-18 (command layer), plus point 6.
// Page half: `BuyerOrders/lineDecision.bl479.test.jsx`,
// `SupplierOrders/lineDecision.bl479.test.jsx`,
// `BuyerCallOffs/lineRejection.bl479.test.jsx`,
// `SupplierShipments/components/AsnLinesEditor.lineRejection.bl479.test.jsx`,
// `home/lineRejectionTasks.bl479.test.js`.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, applyPtiStockRefresh } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
/** @import { PurchaseOrder, QueryScope } from '../types' */
import { POStatus } from '../types';
import { SEEDED_SEAT_ROLES } from '../../transitions/businessRoles';
import { sdcClock } from '../../sdc';
import { poCfot, cfotAggregate } from '../performanceRules';
import { allDemandAnticipation } from './demandAnticipationReadModel';
import { allBlanketPoRunOuts } from './inventoryReadModel';
import { allPoOnHold } from './poOnHoldReadModel';
import { runningOut } from '../../transitions/blanketPoRules';
import { blanketBalances, proposeForGaps } from '../../transitions/supplyBelowDemandRules';
import { umbrellaLineFor } from '@pages-v2/orderPlan/orderPlanRelease';
import { agreementLineFor } from '@pages-v2/inventory/stockSimulationDisplay';
import { firstOrder } from '../../transitions/osipRopRules';
import {
  countsAsSupply,
  isLineClosed,
  isLineOpen,
  isLineRejectionRefused
} from '../../transitions/callOffRules';

const svc = new MockCommandService();
const procurement = new MockProcurementService();
const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const REASON_15 = '123456789012345';
const REASON_14 = '12345678901234';
const COMMENT = 'Please supply what you can';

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

/** Supplier confirms line 1 in full and rejects line 2 (PK-PETB-8802). */
const confirmAndRejectLine2 = async () => {
  const [line1, line2] = po().lineItems;
  const res = await dispatch(
    PO_ID,
    't_po_confirm',
    {
      confirmedQuantities: [line1.quantity, 0],
      confirmedDeliveryDate: po().requestedDeliveryDate,
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity', note: 'Line down' }]
    },
    supplier
  );
  if (res.status === 'failed') throw new Error(String(res.reason));
  return { line1, line2 };
};

/** @param {string} lineId */
const approve = (lineId, reason = REASON_15) =>
  dispatch(PO_ID, 't_po_line_rejection_approve', { lineId, reason });
/** @param {string} lineId */
const refuse = (lineId, comment = COMMENT) =>
  dispatch(PO_ID, 't_po_line_rejection_refuse', { lineId, comment });
/**
 * @param {string} lineId
 * @param {number} confirmedQty
 * @param {string} confirmedDate
 */
const confirmLine = (lineId, confirmedQty, confirmedDate) =>
  dispatch(
    PO_ID,
    't_po_line_answer',
    { lineId, answer: 'confirm', confirmedQty, confirmedDate },
    supplier
  );

/** @param {string} supplierId @param {string} materialCode */
const daRow = (supplierId, materialCode) =>
  allDemandAnticipation(sdcClock.now()).find(
    (r) => r.supplierId === supplierId && r.materialCode === materialCode
  );

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  poOnHoldStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
  // BL-475 — the sample PO is delivered once; these walks need the call-off route.
  purchaseOrderStore.update(PO_ID, (p) => ({ ...p, documentType: 'mrp' }));
});

describe('BL-479 · Procurement decides on a rejected PO line', () => {
  it('AC-2 · an approval reason of 14 characters is refused and 15 is accepted, by the command layer', async () => {
    const { line2 } = await confirmAndRejectLine2();
    const short = await approve(line2.id, REASON_14);
    expect(short.status).toBe('failed');
    expect(po().lineItems[1].rejection?.decision).toBeUndefined();
    expect(isLineClosed(po().lineItems[1])).toBe(false);

    const ok = await approve(line2.id, REASON_15);
    expect(ok.status).toBe('done');
    expect(po().lineItems[1].rejection?.decision).toMatchObject({
      result: 'approved',
      comment: REASON_15,
      decidedAt: expect.any(String)
    });
    expect(isLineClosed(po().lineItems[1])).toBe(true);
  });

  it('AC-6 · deciding twice on the same rejection is refused, after an approval and after a refusal', async () => {
    const { line2 } = await confirmAndRejectLine2();
    expect((await approve(line2.id, REASON_15)).status).toBe('done');
    expect((await approve(line2.id, REASON_15)).status).toBe('failed');
    expect((await refuse(line2.id, COMMENT)).status).toBe('failed');

    purchaseOrderStore.reset();
    callOffStore.reset();
    const fresh = await confirmAndRejectLine2();
    expect((await refuse(fresh.line2.id, COMMENT)).status).toBe('done');
    expect((await refuse(fresh.line2.id, COMMENT)).status).toBe('failed');
    expect((await approve(fresh.line2.id, REASON_15)).status).toBe('failed');
  });

  it('AC-1 · a planner-only seat cannot decide; a wrong role is refused by the command layer', async () => {
    const { line2 } = await confirmAndRejectLine2();
    const denied = await dispatch(
      PO_ID,
      't_po_line_rejection_approve',
      { lineId: line2.id, reason: REASON_15 },
      planner
    );
    expect(denied.status).toBe('failed');
    expect(String(denied.reason)).toMatch(/ROLE_NOT_PERMITTED/);
    const deniedRefuse = await dispatch(
      PO_ID,
      't_po_line_rejection_refuse',
      { lineId: line2.id, comment: COMMENT },
      planner
    );
    expect(deniedRefuse.status).toBe('failed');
    expect(String(deniedRefuse.reason)).toMatch(/ROLE_NOT_PERMITTED/);
    // A refusal needs a comment.
    const blank = await refuse(line2.id, '   ');
    expect(blank.status).toBe('failed');
  });

  it('AC-3 · after approval the line is closed; call-off, ASN and receipt on it are refused by the command layer', async () => {
    const { line2 } = await confirmAndRejectLine2();
    expect((await approve(line2.id, REASON_15)).status).toBe('done');
    const closed = po().lineItems[1];
    expect(isLineClosed(closed)).toBe(true);
    expect(isLineOpen(closed)).toBe(false);
    expect(countsAsSupply(closed)).toBe(false);

    const callOff = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID,
        poLineId: line2.id,
        quantity: 100,
        needDate: '2026-10-20',
        type: 'forecast'
      }
    });
    expect(callOff.status).toBe('failed');
    expect(String(callOff.reason)).toMatch(/closed/i);
    expect(String(callOff.reason)).not.toMatch(/waiting for Procurement/i);

    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: line2.materialCode, shippedQty: 100 }]
      }
    });
    expect(asn.status).toBe('failed');
    expect(String(asn.reason)).toMatch(/closed/i);

    // A receipt on the closed line is refused by the command layer. The ASN
    // declared the material before the line closed.
    const asnNumber = 'ASN-BL479-CLOSED';
    asnStore.add(
      /** @type {import('../types').ASN} */ (
        /** @type {unknown} */ ({
          asnNumber,
          supplierId: 'sup-007',
          poReference: PO_NUMBER,
          status: 'Submitted',
          carrier: 'Sample Courier',
          trackingNumber: 'TRK-BL479',
          eta: '2026-10-01',
          details: {},
          lineItems: [
            {
              materialCode: line2.materialCode,
              description: line2.description,
              orderedQty: 100,
              shippedQty: 100,
              lotNumber: 'LOT-1'
            }
          ]
        })
      )
    );
    const gr = await svc.dispatch(buyer, {
      transitionId: 't_gr_create',
      entity: 'goodsReceipt',
      payload: {
        asnReference: asnNumber,
        receivedDate: '2026-10-01',
        receivedBy: 'QC Inspector',
        inspectionResults: [
          {
            materialCode: line2.materialCode,
            description: line2.description,
            qtyExpected: 100,
            qtyReceived: 100,
            qtyAccepted: 100,
            qtyRejected: 0,
            visualCheck: 'Pass',
            packagingCheck: 'Pass'
          }
        ]
      }
    });
    expect(gr.status).toBe('failed');
    expect(String(gr.reason)).toMatch(/closed/i);
  });

  it('AC-4 · after a refusal the supplier confirms the line with the ordered quantity on the asked date; it is then open for call-off and ASN', async () => {
    const { line2 } = await confirmAndRejectLine2();
    const refused = await refuse(line2.id, COMMENT);
    expect(refused.status).toBe('done');
    const back = po().lineItems[1];
    expect(back.rejection?.decision).toMatchObject({ result: 'refused', comment: COMMENT });
    expect(isLineRejectionRefused(back)).toBe(true);
    expect(isLineOpen(back)).toBe(false);
    expect(countsAsSupply(back)).toBe(true);

    const requested = po().requestedDeliveryDate;
    // BL-491 point 12 — an answer with another quantity or date waits for
    // Procurement; the ordered quantity on the asked date opens the line at once.
    const answered = await confirmLine(line2.id, line2.quantity, requested);
    expect(answered.status).toBe('done');
    const line = po().lineItems[1];
    expect(line.rejection).toBeUndefined();
    expect(line.confirmedQty).toBe(10000);
    // BL-479 fix — the answer stays on this line; the PO-wide date is untouched.
    expect(po().confirmedDeliveryDate).toBe(requested);
    expect(line.lineAnswer).toMatchObject({
      quantity: 10000,
      date: requested,
      answeredAt: expect.any(String)
    });
    expect(isLineOpen(line)).toBe(true);

    const callOff = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID,
        poLineId: line2.id,
        quantity: 100,
        needDate: '2026-10-20',
        type: 'forecast'
      }
    });
    expect(callOff.status).not.toBe('failed');

    // BL-475 — an ASN without a call-off is the one-delivery route.
    purchaseOrderStore.update(PO_ID, (p) => ({ ...p, documentType: 'generalGoods' }));
    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: line2.materialCode, shippedQty: 100 }]
      }
    });
    expect(asn.status).not.toBe('failed');
  });

  it('AC-7 · CFOT is 50% before and after the approval (10,000 confirmed on line 1, 10,000 closed on line 2)', async () => {
    const { line2 } = await confirmAndRejectLine2();
    const before = poCfot(po(), sdcClock.now());
    expect(before?.rows.map((r) => r.pct)).toEqual([100, 0]);
    expect(before?.pct).toBe(50);

    expect((await approve(line2.id, REASON_15)).status).toBe('done');
    const after = poCfot(po(), sdcClock.now());
    expect(after?.rows.map((r) => r.pct)).toEqual([100, 0]);
    expect(after?.pct).toBe(50);
  });

  it('AC-8 · a PO with a released call-off of 10,000 on line 1 in full and on time: CFOT is still 50%', async () => {
    const { line1, line2 } = await confirmAndRejectLine2();
    const requested = po().requestedDeliveryDate;
    const released = [
      /** @type {import('../types').CallOff} */ (
        /** @type {unknown} */ ({
          id: 'co-bl479-1',
          callOffNumber: 'CO-BL479-1',
          poId: PO_ID,
          poNumber: PO_NUMBER,
          poLineId: line1.id,
          supplierId: 'sup-007',
          supplierName: po().supplierName,
          materialCode: line1.materialCode,
          description: line1.description,
          uom: line1.uom,
          unitPrice: line1.unitPrice,
          currency: 'IDR',
          quantity: line1.quantity,
          needDate: requested,
          type: 'forecast',
          status: 'Confirmed',
          confirmation: {
            kind: 'confirm',
            confirmedAt: `${requested}T09:00:00.000Z`,
            deliveries: [{ quantity: line1.quantity, date: requested }]
          },
          releasedAt: `${requested}T08:00:00.000Z`,
          dispatches: [],
          notes: []
        })
      )
    ];
    const nowIso = '2026-09-30T12:00:00.000Z';
    const before = cfotAggregate(released, [po()], '90d', nowIso);
    expect(before.pct).toBe(50);

    expect((await approve(line2.id, REASON_15)).status).toBe('done');
    const after = cfotAggregate(released, [po()], '90d', nowIso);
    expect(after.pct).toBe(50);
    expect(after.rows.map((r) => r.pct).sort()).toEqual([0, 100]);
  });

  it('AC-9 · refuse, confirm: the history keeps the first reason and the comment; a call-off on a closed line says closed', async () => {
    const { line2 } = await confirmAndRejectLine2();
    expect((await refuse(line2.id, COMMENT)).status).toBe('done');
    // BL-491 point 12 — the ordered quantity on the asked date opens the line.
    expect((await confirmLine(line2.id, line2.quantity, po().requestedDeliveryDate)).status).toBe(
      'done'
    );
    const line = po().lineItems[1];
    expect(line.rejection).toBeUndefined();
    expect(line.rejectionHistory).toHaveLength(1);
    expect(line.rejectionHistory?.[0]).toMatchObject({
      reasonCode: 'capacity',
      note: 'Line down',
      decision: { result: 'refused', comment: COMMENT }
    });

    purchaseOrderStore.reset();
    callOffStore.reset();
    const fresh = await confirmAndRejectLine2();
    expect((await approve(fresh.line2.id, REASON_15)).status).toBe('done');
    const callOff = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID,
        poLineId: fresh.line2.id,
        quantity: 100,
        needDate: '2026-10-20',
        type: 'forecast'
      }
    });
    expect(callOff.status).toBe('failed');
    expect(String(callOff.reason)).toMatch(/closed/i);
    expect(String(callOff.reason)).not.toMatch(/waiting for Procurement/i);
  });

  it('AC-10 · supplier rejects line 2: Demand anticipation open PO 38,000, gap 45,900, PR from ROP Order 0', async () => {
    const before = daRow('sup-007', 'PK-PETB-8802');
    expect(before?.today.pr).toBe(0);
    await confirmAndRejectLine2();
    const row = daRow('sup-007', 'PK-PETB-8802');
    expect(row?.today.totalDa).toBe(83_900);
    expect(row?.today.ospo).toBe(38_000);
    expect(row?.today.gap).toBe(45_900);
    expect(row?.today.pr).toBe(0);
  });

  it('AC-11 · PO On Hold has no row, Blanket POs running out omits PO-2026-00129, feedstock ordered 370,000 and open 38,000', async () => {
    await confirmAndRejectLine2();
    const now = sdcClock.now();
    expect(
      allPoOnHold(now).filter(
        (r) => r.supplierId === 'sup-007' && r.materialCode === 'PK-PETB-8802'
      )
    ).toEqual([]);
    const runs = runningOut(allBlanketPoRunOuts(now)).filter(
      (g) => g.last.supplierId === 'sup-007' && g.last.materialCode === 'PK-PETB-8802'
    );
    const poNumbers = runs.flatMap((g) => [g.last.poNumber, ...g.earlier.map((e) => e.poNumber)]);
    expect(poNumbers).not.toContain(PO_NUMBER);

    const rows = (await procurement.getFixedStockReconcile(buyer)).items;
    const row = rows.find((r) => r.key === 'sup-007|PK-PETB-8802');
    expect(row).toMatchObject({ poOrdered: 370_000, totalOspo: 38_000 });
  });

  it('AC-12 · a refusal counts the line as supply again at once; an approval keeps the AC-10 and AC-11 figures', async () => {
    const { line2 } = await confirmAndRejectLine2();
    expect((await refuse(line2.id, COMMENT)).status).toBe('done');
    const refusedRow = daRow('sup-007', 'PK-PETB-8802');
    expect(refusedRow?.today.ospo).toBe(48_000);
    expect(refusedRow?.today.gap).toBe(35_900);

    purchaseOrderStore.reset();
    callOffStore.reset();
    poOnHoldStore.reset();
    const fresh = await confirmAndRejectLine2();
    expect((await approve(fresh.line2.id, REASON_15)).status).toBe('done');
    const approvedRow = daRow('sup-007', 'PK-PETB-8802');
    expect(approvedRow?.today.ospo).toBe(38_000);
    expect(approvedRow?.today.gap).toBe(45_900);
    const now = sdcClock.now();
    expect(
      allPoOnHold(now).filter(
        (r) => r.supplierId === 'sup-007' && r.materialCode === 'PK-PETB-8802'
      )
    ).toEqual([]);
  });

  it('AC-13 · no selector picks a rejected line for a call-off, after the rejection and after a refusal, until the supplier confirms', async () => {
    const { line2 } = await confirmAndRejectLine2();
    const iso = () => [po()];
    const callOffs = () => callOffStore.all();
    expect(agreementLineFor(iso(), callOffs(), 'sup-007', 'PK-PETB-8802').state).toBe('none');
    expect(umbrellaLineFor(iso(), 'sup-007', 'PK-PETB-8802')).toBeNull();
    expect(blanketBalances(iso(), callOffs(), 'sup-007', 'PK-PETB-8802')).toEqual([]);

    expect((await refuse(line2.id, COMMENT)).status).toBe('done');
    const balances = blanketBalances(iso(), callOffs(), 'sup-007', 'PK-PETB-8802');
    expect(balances.map((b) => b.lineId)).toEqual([line2.id]);
    const gap = proposeForGaps([{ week: '2026-09-07', gap: 5000 }], balances).get('2026-09-07');
    expect(gap?.callOffs).toEqual([]);
    expect(gap?.newPoQty).toBe(5000);
    expect(agreementLineFor(iso(), callOffs(), 'sup-007', 'PK-PETB-8802').state).toBe('none');
    expect(umbrellaLineFor(iso(), 'sup-007', 'PK-PETB-8802')).toBeNull();

    expect((await confirmLine(line2.id, 10_000, po().requestedDeliveryDate)).status).toBe('done');
    expect(agreementLineFor(iso(), callOffs(), 'sup-007', 'PK-PETB-8802').state).toBe('line');
    expect(umbrellaLineFor(iso(), 'sup-007', 'PK-PETB-8802')?.line.id).toBe(line2.id);
    const after = blanketBalances(iso(), callOffs(), 'sup-007', 'PK-PETB-8802');
    expect(
      proposeForGaps([{ week: '2026-09-07', gap: 5000 }], after).get('2026-09-07')?.callOffs?.[0]
        ?.lineId
    ).toBe(line2.id);
  });

  it('AC-13 · the automatic draft does not draft on a rejected line', async () => {
    const target = purchaseOrderStore
      .all()
      .find((p) => p.lineItems.some((l) => l.materialCode === 'RM-STEAR-7300'));
    if (!target) throw new Error('RM-STEAR-7300 PO missing');
    purchaseOrderStore.update(target.id, (p) => ({
      ...p,
      lineItems: p.lineItems.map((l) =>
        l.materialCode === 'RM-STEAR-7300'
          ? { ...l, rejection: { reasonCode: 'capacity', rejectedAt: sdcClock.now() } }
          : l
      )
    }));
    const rejectedIds = purchaseOrderStore
      .all()
      .filter((p) =>
        p.lineItems.some((l) => l.materialCode === 'RM-STEAR-7300' && l.rejection !== undefined)
      )
      .flatMap((p) => p.lineItems.filter((l) => l.rejection !== undefined).map((l) => l.id));
    ptiStockStore.reset();
    callOffTriggerStore.reset();
    applyPtiStockRefresh([{ materialCode: 'RM-STEAR-7300', plant: 'J6', ptiSoh: 900 }]);
    const drafts = callOffStore
      .all()
      .filter(
        (c) =>
          c.materialCode === 'RM-STEAR-7300' &&
          c.origin === 'ropFisik' &&
          rejectedIds.includes(c.poLineId)
      );
    expect(drafts).toEqual([]);
  });

  it('AC-16 · a PO with the same material on 2 lines and the first rejected: the command layer accepts an ASN for the second', async () => {
    purchaseOrderStore.update(PO_ID, (p) => ({
      ...p,
      // BL-475 — an ASN without a call-off is the one-delivery route.
      documentType: 'generalGoods',
      status: POStatus.CONFIRMED,
      response: { option: 'approve', respondedAt: sdcClock.now() },
      lineItems: [
        {
          ...p.lineItems[0],
          id: 'li-029a',
          materialCode: 'PK-PETB-8801',
          quantity: 5000,
          confirmedQty: 0,
          rejection: { reasonCode: 'capacity', rejectedAt: sdcClock.now() }
        },
        {
          ...p.lineItems[1],
          id: 'li-029b',
          materialCode: 'PK-PETB-8801',
          quantity: 5000,
          confirmedQty: 5000
        }
      ]
    }));
    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 100 }]
      }
    });
    expect(asn.status).not.toBe('failed');
  });

  it('AC-18 · an ASN on the rejected line is refused with LINE_REJECTED, also with an over-ship reason; one answer cannot adjust and reject the same line', async () => {
    const { line2 } = await confirmAndRejectLine2();
    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: line2.materialCode, shippedQty: 999_999 }],
        overShipReason: 'Rush order'
      }
    });
    expect(asn.status).toBe('failed');
    expect(String(asn.reason)).toContain('LINE_REJECTED');

    purchaseOrderStore.reset();
    callOffStore.reset();
    const [l1, l2] = po().lineItems;
    expect(l1.id).toBe('li-029a');
    const both = await dispatch(
      PO_ID,
      't_po_adjust',
      {
        lineResponses: [
          {
            lineId: l2.id,
            reasonCode: 'capacity',
            counterQty: 5000,
            counterDate: po().requestedDeliveryDate
          }
        ],
        rejectedLines: [{ lineId: l2.id, reasonCode: 'material' }]
      },
      supplier
    );
    expect(both.status).toBe('failed');
    expect(String(both.reason)).toMatch(/also adjusted/i);
  });
});

describe('BL-479 fix · the new answer of one line keeps the date of the other lines', () => {
  /** Supplier confirms line 1 in full on the requested date; Procurement refuses line 2's rejection. */
  const refuseLine2 = async () => {
    const { line2 } = await confirmAndRejectLine2();
    expect((await refuse(line2.id, COMMENT)).status).toBe('done');
    return line2;
  };

  it('line 1 keeps its date and its CFOT after line 2 is confirmed again for a later date', async () => {
    const line2 = await refuseLine2();
    const requested = po().requestedDeliveryDate;
    const later = '2026-10-09';
    expect(later > requested).toBe(true);
    expect((await confirmLine(line2.id, 5000, later)).status).toBe('done');
    expect(po().confirmedDeliveryDate).toBe(requested);
    expect(po().lineItems[0].lineAnswer).toBeUndefined();
    expect(po().lineItems[0].confirmedQty).toBe(po().lineItems[0].quantity);
    const cfot = poCfot(po(), sdcClock.now());
    expect(cfot?.rows.map((r) => r.pct)).toEqual([100, 0]);
    expect(cfot?.pct).toBe(50);
  });

  it('line 2 confirmed for less on the requested date counts only that quantity', async () => {
    const line2 = await refuseLine2();
    const requested = po().requestedDeliveryDate;
    expect((await confirmLine(line2.id, 6000, requested)).status).toBe('done');
    const cfot = poCfot(po(), sdcClock.now());
    expect(cfot?.rows.map((r) => r.pct)).toEqual([100, 60]);
    expect(cfot?.rows[1]?.confirmedQty).toBe(6000);
    expect(cfot?.pct).toBe(80);
    expect(po().confirmedDeliveryDate).toBe(requested);
  });

  it('line 2 confirmed later counts 0 and leaves line 1 at 100%', async () => {
    const line2 = await refuseLine2();
    expect((await confirmLine(line2.id, 6000, '2026-10-09')).status).toBe('done');
    const cfot = poCfot(po(), sdcClock.now());
    expect(cfot?.rows.map((r) => r.pct)).toEqual([100, 0]);
    expect(cfot?.rows[1]?.confirmedQty).toBe(0);
    expect(cfot?.pct).toBe(50);
  });
});

describe('BL-479 · a closed line leaves the PO totals and fulfilment status (point 6)', () => {
  const lineOf = (/** @type {boolean} */ closed, /** @type {number} */ quantity) => ({
    poNumber: 'PO-X',
    orderDate: '2026-06-01',
    status: 'Confirmed',
    quantity,
    valueOnly: false,
    ...(closed ? { closed: true } : {})
  });
  const receiptOf = (/** @type {number} */ qtyAccepted) => ({
    poNumber: 'PO-X',
    receivedDate: '2026-07-01',
    status: 'Posted to SAP',
    qtyAccepted
  });

  it('a PO whose other lines are all received counts as complete; a closed line does not keep it open', () => {
    // Closed line 1,000 + open line 2,000: the 2,000 received completes the order.
    const fo = firstOrder([lineOf(true, 1000), lineOf(false, 2000)], [receiptOf(2000)]);
    expect(fo).toMatchObject({
      firstPo: 'PO-X',
      ordered: 2000,
      received: 2000,
      fulfilledOn: '2026-07-01'
    });
    // Without a closed line it is the same answer: the closed line changes nothing.
    const plain = firstOrder([lineOf(false, 2000)], [receiptOf(2000)]);
    expect(plain).toEqual(fo);
  });
});
