// ─────────────────────────────────────────────────────────────────────────────
// BL-491 point 12 — Procurement decides on a new supplier answer (AC-37 to
// AC-45), through the real dispatcher.
//
// Start of every criterion: the supplier `sup-007` confirms line 1 of
// PO-2026-00129 and rejects line 2, which is 10,000 of PK-PETB-8802 asked for
// 25 September 2026. Procurement refuses the rejection.
//
// Page half: `BuyerOrders/lineAnswerApproval.bl491.test.jsx`,
// `SupplierOrders/lineAnswerApproval.bl491.test.jsx`,
// `BuyerPoChanges.bl491.test.jsx`, `home/lineAnswerTasks.bl491.test.js`.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
/** @import { PurchaseOrder, QueryScope } from '../types' */
import { SEEDED_SEAT_ROLES } from '../../transitions/businessRoles';
import { sdcClock } from '../../sdc';
import { poCfot } from '../performanceRules';
import { allDemandAnticipation } from './demandAnticipationReadModel';
import { countsAsSupply, isLineOpen, lineRejectionState } from '../../transitions/callOffRules';

const svc = new MockCommandService();
const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const LINE_2 = 'li-029b';
const MATERIAL_2 = 'PK-PETB-8802';
const ASKED_DATE = '2026-09-25';
const REASON_15 = '123456789012345';
const REASON_14 = '12345678901234';
const COMMENT = 'Please supply what you can';
const ANSWER_COMMENT = 'Please supply at least 8,000 pieces';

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
 * @param {string} transitionId
 * @param {Record<string, unknown>} payload
 * @param {QueryScope} [scope]
 */
const dispatch = (transitionId, payload, scope = buyer) =>
  svc.dispatch(scope, { transitionId, entity: 'purchaseOrder', entityId: PO_ID, payload });

const resetStores = () => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  poOnHoldStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
};

/** Supplier confirms line 1 in full and rejects line 2 (PK-PETB-8802). */
const confirmAndRejectLine2 = async () => {
  const [line1, line2] = po().lineItems;
  const res = await dispatch(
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
  dispatch('t_po_line_rejection_approve', { lineId, reason });
/** @param {string} lineId */
const refuse = (lineId, comment = COMMENT) =>
  dispatch('t_po_line_rejection_refuse', { lineId, comment });
/**
 * @param {string} lineId
 * @param {number} confirmedQty
 * @param {string} confirmedDate
 */
const answerLine = (lineId, confirmedQty, confirmedDate) =>
  dispatch(
    't_po_line_answer',
    { lineId, answer: 'confirm', confirmedQty, confirmedDate },
    supplier
  );

/** The setup: line 2 rejected by the supplier and the rejection refused by Procurement. */
const refusedLine2 = async () => {
  const { line2 } = await confirmAndRejectLine2();
  const res = await refuse(line2.id, COMMENT);
  if (res.status === 'failed') throw new Error(String(res.reason));
  return line2;
};

/** @param {number} [qty] @param {string} [date] */
const waitingLine2 = async (qty = 6000, date = ASKED_DATE) => {
  const line2 = await refusedLine2();
  const res = await answerLine(line2.id, qty, date);
  if (res.status === 'failed') throw new Error(String(res.reason));
  return line2;
};

/** The Demand anticipation row of sup-007 for PK-PETB-8802. */
const daRow = () =>
  allDemandAnticipation(sdcClock.now()).find(
    (r) => r.supplierId === 'sup-007' && r.materialCode === MATERIAL_2
  );

/** An ASN on line 2's material, declared before the answer waits (for the GR check). */
const addAsnOnLine2 = (/** @type {string} */ asnNumber) => {
  const line2 = po().lineItems[1];
  asnStore.add(
    /** @type {import('../types').ASN} */ (
      /** @type {unknown} */ ({
        asnNumber,
        supplierId: 'sup-007',
        poReference: PO_NUMBER,
        status: 'Submitted',
        carrier: 'Sample Courier',
        trackingNumber: 'TRK-BL491',
        eta: '2026-10-01',
        details: {},
        lineItems: [
          {
            materialCode: line2.materialCode,
            description: line2.description,
            orderedQty: 6000,
            shippedQty: 6000,
            lotNumber: 'LOT-1'
          }
        ]
      })
    )
  );
};

beforeEach(resetStores);

describe('BL-491 point 12 · Procurement decides on a new line answer', () => {
  it('AC-37 · an answer with the ordered quantity on the asked date opens the line at once', async () => {
    const line2 = await refusedLine2();
    expect(po().requestedDeliveryDate).toBe(ASKED_DATE);

    const res = await answerLine(line2.id, line2.quantity, ASKED_DATE);
    expect(res.status).toBe('done');
    const line = po().lineItems[1];
    expect(line.rejection).toBeUndefined();
    expect(lineRejectionState(line)).toBe('open');
    expect(isLineOpen(line)).toBe(true);
    expect(countsAsSupply(line)).toBe(true);
    expect(line.confirmedQty).toBe(10000);
    expect(line.lineAnswer).toMatchObject({
      quantity: 10000,
      date: ASKED_DATE,
      answeredAt: expect.any(String)
    });
    expect(line.lineAnswer?.decision).toBeUndefined();
    expect(line.rejectionHistory).toHaveLength(1);
    expect(line.rejectionHistory?.[0]).toMatchObject({
      reasonCode: 'capacity',
      note: 'Line down',
      decision: { result: 'refused', comment: COMMENT }
    });
  });

  it('AC-38 · an answer with another quantity or date waits for Procurement', async () => {
    /** @type {{ qty: number; date: string; label: string }[]} */
    const cases = [
      { qty: 6000, date: ASKED_DATE, label: 'a lower quantity on the asked date' },
      { qty: 10000, date: '2026-10-02', label: 'the ordered quantity on a later date' },
      { qty: 10000, date: '2026-09-18', label: 'the ordered quantity on an earlier date' }
    ];
    for (const c of cases) {
      resetStores();
      const line2 = await refusedLine2();
      const res = await answerLine(line2.id, c.qty, c.date);
      expect(res.status, c.label).toBe('done');
      const line = po().lineItems[1];
      expect(line.rejection, c.label).toBeDefined();
      expect(line.rejection?.decision?.result, c.label).toBe('refused');
      expect(lineRejectionState(line), c.label).toBe('answerPending');
      expect(isLineOpen(line), c.label).toBe(false);
      expect(countsAsSupply(line), c.label).toBe(true);
      expect(line.confirmedQty, c.label).toBe(0);
      expect(line.lineAnswer, c.label).toMatchObject({
        quantity: c.qty,
        date: c.date,
        answeredAt: expect.any(String)
      });
      expect(line.lineAnswer?.decision, c.label).toBeUndefined();
    }
  });

  it('AC-39 · a waiting answer blocks an ASN and a goods receipt; open PO 48,000, gap 35,900, CFOT 80%', async () => {
    const line2 = await waitingLine2(6000, ASKED_DATE);
    const line = po().lineItems[1];
    expect(lineRejectionState(line)).toBe('answerPending');
    expect(line.id).toBe(LINE_2);

    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: MATERIAL_2, shippedQty: 6000 }]
      }
    });
    expect(asn.status).toBe('failed');
    expect(String(asn.reason)).toMatch(/waiting for Procurement/i);

    const asnNumber = 'ASN-BL491-WAITING';
    addAsnOnLine2(asnNumber);
    const gr = await svc.dispatch(buyer, {
      transitionId: 't_gr_create',
      entity: 'goodsReceipt',
      payload: {
        asnReference: asnNumber,
        receivedDate: '2026-10-01',
        receivedBy: 'QC Inspector',
        inspectionResults: [
          {
            materialCode: MATERIAL_2,
            description: line2.description,
            qtyExpected: 6000,
            qtyReceived: 6000,
            qtyAccepted: 6000,
            qtyRejected: 0,
            visualCheck: 'Pass',
            packagingCheck: 'Pass'
          }
        ]
      }
    });
    expect(gr.status).toBe('failed');
    expect(String(gr.reason)).toMatch(/waiting for Procurement/i);

    const row = daRow();
    expect(row?.today.totalDa).toBe(83_900);
    expect(row?.today.ospo).toBe(48_000);
    expect(row?.today.gap).toBe(35_900);
    expect(poCfot(po(), sdcClock.now())?.pct).toBe(80);
  });

  it('AC-39 · a waiting answer blocks a call-off on a PO that uses call-offs', async () => {
    purchaseOrderStore.update(PO_ID, (p) => ({ ...p, documentType: 'mrp' }));
    const line2 = await waitingLine2(6000, ASKED_DATE);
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
    expect(String(callOff.reason)).toMatch(/waiting for Procurement/i);
  });

  it('AC-40 · Procurement approves the 6,000: 14 characters refused, 15 accepted; ASN 6,000 accepted, 6,001 asks for a reason; open PO 44,000, gap 39,900', async () => {
    const line2 = await waitingLine2(6000, ASKED_DATE);

    const short = await approve(line2.id, REASON_14);
    expect(short.status).toBe('failed');
    expect(lineRejectionState(po().lineItems[1])).toBe('answerPending');

    const ok = await approve(line2.id, REASON_15);
    expect(ok.status).toBe('done');
    const line = po().lineItems[1];
    expect(lineRejectionState(line)).toBe('open');
    expect(isLineOpen(line)).toBe(true);
    expect(line.rejection).toBeUndefined();
    expect(line.confirmedQty).toBe(6000);
    expect(line.lineAnswer).toMatchObject({
      quantity: 6000,
      date: ASKED_DATE,
      decision: { result: 'approved', comment: REASON_15, decidedAt: expect.any(String) }
    });
    expect(line.rejectionHistory).toHaveLength(1);
    expect(line.rejectionHistory?.[0]).toMatchObject({
      reasonCode: 'capacity',
      decision: { result: 'refused', comment: COMMENT }
    });

    // An ASN over the approved quantity asks for a reason; 6,000 is accepted.
    const over = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: MATERIAL_2, shippedQty: 6001 }]
      }
    });
    expect(over.status).toBe('failed');
    expect(String(over.reason)).toMatch(/OVER_OPEN_QUANTITY/);
    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: PO_NUMBER,
        lines: [{ materialCode: MATERIAL_2, shippedQty: 6000 }]
      }
    });
    expect(asn.status).not.toBe('failed');
    // The ASN line reads the approved quantity, so a full 6,000 is not marked short.
    const sent = asnStore
      .all()
      .filter((x) => x.poReference === PO_NUMBER)
      .flatMap((x) => x.lineItems)
      .find((l) => l.materialCode === MATERIAL_2 && l.shippedQty === 6000);
    expect(sent?.orderedQty).toBe(6000);

    const row = daRow();
    expect(row?.today.totalDa).toBe(83_900);
    expect(row?.today.ospo).toBe(44_000);
    expect(row?.today.gap).toBe(39_900);
  });

  it('AC-41 · Procurement refuses the 6,000 with a comment: the history keeps the 6,000 and both comments; the supplier answers again; open PO 48,000, gap 35,900, CFOT 50%', async () => {
    const line2 = await waitingLine2(6000, ASKED_DATE);

    const refused = await refuse(line2.id, ANSWER_COMMENT);
    expect(refused.status).toBe('done');
    const line = po().lineItems[1];
    expect(lineRejectionState(line)).toBe('refused');
    expect(isLineOpen(line)).toBe(false);
    expect(countsAsSupply(line)).toBe(true);
    expect(line.lineAnswer).toBeUndefined();
    expect(line.rejection?.decision).toEqual({
      result: 'refused',
      comment: ANSWER_COMMENT,
      decidedAt: expect.any(String)
    });
    // The history keeps the first rejection with its refusal comment, and the
    // refused 6,000 with the new comment.
    expect(line.rejectionHistory).toHaveLength(1);
    expect(line.rejectionHistory?.[0]).toMatchObject({
      reasonCode: 'capacity',
      note: 'Line down',
      decision: { result: 'refused', comment: COMMENT }
    });
    expect(line.lineAnswerHistory).toHaveLength(1);
    expect(line.lineAnswerHistory?.[0]).toMatchObject({
      quantity: 6000,
      date: ASKED_DATE,
      answeredAt: expect.any(String),
      decision: { result: 'refused', comment: ANSWER_COMMENT, decidedAt: expect.any(String) }
    });

    const row = daRow();
    expect(row?.today.ospo).toBe(48_000);
    expect(row?.today.gap).toBe(35_900);
    expect(poCfot(po(), sdcClock.now())?.pct).toBe(50);

    // A second decision on the same (refused) answer is refused.
    expect((await approve(line2.id, REASON_15)).status).toBe('failed');
    expect((await refuse(line2.id, COMMENT)).status).toBe('failed');

    // The supplier can answer again.
    const again = await answerLine(line2.id, 8000, ASKED_DATE);
    expect(again.status).toBe('done');
    expect(lineRejectionState(po().lineItems[1])).toBe('answerPending');
    expect(po().lineItems[1].lineAnswer).toMatchObject({ quantity: 8000, date: ASKED_DATE });
  });

  it('AC-42 · a planner-only seat and a supplier cannot approve or refuse the waiting answer; a second decision is refused', async () => {
    const line2 = await waitingLine2(6000, ASKED_DATE);
    for (const seat of [planner, supplier]) {
      const a = await dispatch(
        't_po_line_rejection_approve',
        { lineId: line2.id, reason: REASON_15 },
        seat
      );
      expect(a.status).toBe('failed');
      expect(String(a.reason)).toMatch(/ROLE_NOT_PERMITTED/);
      const r = await dispatch(
        't_po_line_rejection_refuse',
        { lineId: line2.id, comment: COMMENT },
        seat
      );
      expect(r.status).toBe('failed');
      expect(String(r.reason)).toMatch(/ROLE_NOT_PERMITTED/);
    }
    expect(lineRejectionState(po().lineItems[1])).toBe('answerPending');

    expect((await approve(line2.id, REASON_15)).status).toBe('done');
    expect((await approve(line2.id, REASON_15)).status).toBe('failed');
    expect((await refuse(line2.id, COMMENT)).status).toBe('failed');

    // After a refusal of the answer, a second decision is refused too.
    resetStores();
    const fresh = await waitingLine2(6000, ASKED_DATE);
    expect((await refuse(fresh.id, ANSWER_COMMENT)).status).toBe('done');
    expect((await refuse(fresh.id, ANSWER_COMMENT)).status).toBe('failed');
    expect((await approve(fresh.id, REASON_15)).status).toBe('failed');
  });

  it('AC-45 · on a PO that uses call-offs, after approval of 6,000 a call-off of 6,001 is refused with EXCEEDS_REMAINING', async () => {
    purchaseOrderStore.update(PO_ID, (p) => ({ ...p, documentType: 'mrp' }));
    const line2 = await waitingLine2(6000, ASKED_DATE);
    expect((await approve(line2.id, REASON_15)).status).toBe('done');

    const before = callOffStore.all().length;
    const over = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID,
        poLineId: line2.id,
        quantity: 6001,
        needDate: '2026-10-20',
        type: 'forecast'
      }
    });
    expect(over.status).toBe('failed');
    expect(String(over.reason)).toMatch(/EXCEEDS_REMAINING/);
    expect(callOffStore.all().length).toBe(before);

    // 6,000, the approved quantity, is accepted.
    const ok = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID,
        poLineId: line2.id,
        quantity: 6000,
        needDate: '2026-10-20',
        type: 'forecast'
      }
    });
    expect(ok.status).not.toBe('failed');
  });
});
