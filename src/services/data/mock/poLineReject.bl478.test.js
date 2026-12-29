// ─────────────────────────────────────────────────────────────────────────────
// BL-478 — supplier rejects one line of a PO, through the real dispatcher.
//
// One test per acceptance criterion (AC-1 to AC-8), on the sample 2-line PO
// `po-029` / `PO-2026-00129` and the real `MockCommandService` + stores.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
/** @import { PurchaseOrder, QueryScope } from '../types' */
import { POStatus } from '../types';
import { SEEDED_SEAT_ROLES } from '../../transitions/businessRoles';
import { isAwaitingResponse } from '../poResponseProjection';
import { openQtyForLine } from '../../transitions/fulfilmentRules';
import { poCfot } from '../performanceRules';
import { sdcClock } from '../../sdc';
import { asRequestedConfirm } from '@pages-v2/SupplierOrders/bulkConfirm';

const svc = new MockCommandService();
const PO_ID = 'po-029';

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
const dispatch = (entityId, transitionId, payload, scope = supplier) =>
  svc.dispatch(scope, {
    transitionId,
    entity: 'purchaseOrder',
    entityId,
    payload
  });

/** @returns {PurchaseOrder} */
const twoLinePo = () => po();

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
});

describe('BL-478 · supplier rejects one line of a PO', () => {
  it('AC-1 · on a 2-line PO, approve line 1 and reject line 2: PO Confirmed, line 1 confirmed, line 2 qty 0 and waiting', async () => {
    const base = twoLinePo();
    const [line1, line2] = base.lineItems;
    const res = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, 0],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(res.status).not.toBe('failed');
    const after = po();
    expect(after.status).toBe(POStatus.CONFIRMED);
    expect(after.lineItems.find((l) => l.id === line1.id)?.confirmedQty).toBe(line1.quantity);
    expect(after.lineItems.find((l) => l.id === line2.id)?.confirmedQty).toBe(0);
    expect(after.lineItems.find((l) => l.id === line2.id)?.rejection).toMatchObject({
      reasonCode: 'capacity',
      rejectedAt: expect.any(String)
    });
  });

  it('AC-2 · a rejected line without a reason (or Other without a note) is refused by the command layer', async () => {
    const base = twoLinePo();
    const [line1, line2] = base.lineItems;
    const noReason = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, 0],
      rejectedLines: [{ lineId: line2.id }]
    });
    expect(noReason.status).toBe('failed');
    expect(String(noReason.reason)).toMatch(/reason/i);
    expect(po().status).toBe(POStatus.SENT);
    expect(po().lineItems[1].rejection).toBeUndefined();

    const otherNoNote = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, 0],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'other', note: '   ' }]
    });
    expect(otherNoNote.status).toBe('failed');
    expect(String(otherNoNote.reason)).toMatch(/note/i);
    expect(po().status).toBe(POStatus.SENT);

    const adjustNoReason = await dispatch(PO_ID, 't_po_adjust', {
      lineResponses: [
        { lineId: line1.id, reasonCode: 'capacity', counterQty: 5000, counterDate: '2026-09-20' }
      ],
      rejectedLines: [{ lineId: line2.id }]
    });
    expect(adjustNoReason.status).toBe('failed');
    expect(po().status).toBe(POStatus.SENT);
  });

  it('AC-3 · marking every line Cannot supply is refused by the command layer, including a 1-line PO', async () => {
    const base = twoLinePo();
    const [line1, line2] = base.lineItems;
    const all = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [0, 0],
      rejectedLines: [
        { lineId: line1.id, reasonCode: 'capacity' },
        { lineId: line2.id, reasonCode: 'material' }
      ]
    });
    expect(all.status).toBe('failed');
    expect(String(all.reason)).toMatch(/Reject order|every line/i);
    expect(po().status).toBe(POStatus.SENT);

    const single = await dispatch('po-008', 't_po_confirm', {
      confirmedQuantities: [0],
      rejectedLines: [{ lineId: 'li-008a', reasonCode: 'capacity' }]
    });
    expect(single.status).toBe('failed');
  });

  it('AC-4 · reject line 2 and adjust line 1: accepting the counter-offer keeps line 2 at qty 0 and waiting', async () => {
    const base = twoLinePo();
    const [line1, line2] = base.lineItems;
    const adjusted = await dispatch(PO_ID, 't_po_adjust', {
      lineResponses: [
        { lineId: line1.id, reasonCode: 'capacity', counterQty: 5000, counterDate: '2026-09-20' }
      ],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'material' }]
    });
    expect(adjusted.status).not.toBe('failed');
    expect(po().status).toBe(POStatus.ADJUSTED);
    expect(po().lineItems.find((l) => l.id === line2.id)).toMatchObject({
      confirmedQty: 0,
      rejection: { reasonCode: 'material' }
    });

    const accepted = await dispatch(PO_ID, 't_po_accept_counter', {}, buyer);
    expect(accepted.status).not.toBe('failed');
    expect(po().status).toBe(POStatus.CONFIRMED);
    expect(po().lineItems.find((l) => l.id === line1.id)?.confirmedQty).toBe(5000);
    expect(po().lineItems.find((l) => l.id === line2.id)?.confirmedQty).toBe(0);
    expect(po().lineItems.find((l) => l.id === line2.id)?.rejection).toMatchObject({
      reasonCode: 'material'
    });
  });

  it('AC-5 · no call-off and no ASN can use the rejected line, and the refusal names the line', async () => {
    const base = twoLinePo();
    const [line1, line2] = base.lineItems;
    const confirmed = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, 0],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(confirmed.status).not.toBe('failed');
    const after = po();
    expect(openQtyForLine(after, after.lineItems[1], [])).toBe(0);

    const callOff = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: PO_ID,
        poLineId: line2.id,
        quantity: 100,
        needDate: '2026-09-20',
        type: 'forecast'
      }
    });
    expect(callOff.status).toBe('failed');
    expect(String(callOff.reason)).toMatch(/rejected/i);
    expect(String(callOff.reason)).toContain(line2.id);
    expect(String(callOff.reason)).toContain(line2.materialCode);

    const asn = await svc.dispatch(supplier, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: after.poNumber,
        lines: [{ materialCode: line2.materialCode, shippedQty: 100 }]
      }
    });
    expect(asn.status).toBe('failed');
    expect(String(asn.reason)).toContain('LINE_REJECTED');
    expect(String(asn.reason)).toContain(line2.materialCode);
  });

  it('AC-6 · PTI sends the counter-offer back: the PO is open again and line 2 can be confirmed', async () => {
    const base = twoLinePo();
    const [line1, line2] = base.lineItems;
    const adjusted = await dispatch(PO_ID, 't_po_adjust', {
      lineResponses: [
        { lineId: line1.id, reasonCode: 'capacity', counterQty: 5000, counterDate: '2026-09-20' }
      ],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(adjusted.status).not.toBe('failed');
    expect(po().lineItems[1].rejection).toBeDefined();

    const sentBack = await dispatch(
      PO_ID,
      't_po_reject_counter',
      { reviewComment: 'We need line 2 confirmed too' },
      buyer
    );
    expect(sentBack.status).not.toBe('failed');
    expect(po().status).toBe(POStatus.SENT);
    expect(po().lineItems.find((l) => l.id === line2.id)?.rejection).toBeUndefined();

    const reconfirmed = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, line2.quantity]
    });
    expect(reconfirmed.status).not.toBe('failed');
    expect(po().status).toBe(POStatus.CONFIRMED);
    expect(po().lineItems.find((l) => l.id === line2.id)?.confirmedQty).toBe(line2.quantity);
  });

  it('AC-7 · Reject order for the whole PO, and bulk confirm, work as before', async () => {
    const rejected = await dispatch('po-008', 't_po_reject', { rejectionCauses: ['quantity'] });
    expect(rejected.status).not.toBe('failed');
    expect(purchaseOrderStore.get('po-008')?.status).toBe(POStatus.REJECTED);

    purchaseOrderStore.reset();
    const existing = purchaseOrderStore.get('po-008');
    if (!existing) throw new Error('po-008 is missing');
    const confirmPayload = asRequestedConfirm(existing);
    const confirmed = await dispatch('po-008', 't_po_confirm', confirmPayload);
    expect(confirmed.status).not.toBe('failed');
    const after = purchaseOrderStore.get('po-008');
    expect(after?.status).toBe(POStatus.CONFIRMED);
    expect(after?.lineItems.map((l) => l.confirmedQty)).toEqual(
      after?.lineItems.map((l) => l.quantity)
    );
  });

  it('AC-8 · sup-007 has one sample PO with 2 lines waiting for an answer', () => {
    const matches = purchaseOrderStore
      .all()
      .filter(
        (p) =>
          p.supplierId === 'sup-007' &&
          isAwaitingResponse(p) &&
          p.lineItems.length === 2 &&
          !p.response
      );
    expect(matches.map((p) => p.id)).toEqual(['po-029']);
    expect(matches[0].poNumber).toBe('PO-2026-00129');
  });
});

describe('BL-478 · a rejected PO line counts 0 in CFOT', () => {
  const REQUESTED_DATE = '2025-05-13';

  /** @returns {import('../performanceRules').PoCfot} */
  const cfotOf = () => {
    const result = poCfot(po(), sdcClock.now());
    if (!result) throw new Error(`${PO_ID} has no measurable CFOT`);
    return result;
  };

  /** @param {string} lineId */
  const counterLine1 = (lineId) => ({
    lineId,
    reasonCode: 'capacity',
    counterQty: 5000,
    counterDate: REQUESTED_DATE
  });

  it('directly after t_po_adjust: line 1 50%, rejected line 2 0%, PO 25%', async () => {
    const [line1, line2] = twoLinePo().lineItems;
    const res = await dispatch(PO_ID, 't_po_adjust', {
      lineResponses: [counterLine1(line1.id)],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(res.status).not.toBe('failed');
    const cfot = cfotOf();
    expect(cfot.rows.map((r) => r.pct)).toEqual([50, 0]);
    expect(cfot.pct).toBe(25);
  });

  it('after PTI accepts the counter-offer: the rejected line stays 0% and the PO stays 25%', async () => {
    const [line1, line2] = twoLinePo().lineItems;
    const adjusted = await dispatch(PO_ID, 't_po_adjust', {
      lineResponses: [counterLine1(line1.id)],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(adjusted.status).not.toBe('failed');
    const accepted = await dispatch(PO_ID, 't_po_accept_counter', {}, buyer);
    expect(accepted.status).not.toBe('failed');
    const cfot = cfotOf();
    expect(cfot.rows.map((r) => r.pct)).toEqual([50, 0]);
    expect(cfot.pct).toBe(25);
  });

  it('after t_po_confirm with line 1 in full and line 2 rejected: line 1 50% of the PO, line 2 0%', async () => {
    const [line1, line2] = twoLinePo().lineItems;
    const res = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, 0],
      confirmedDeliveryDate: REQUESTED_DATE,
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(res.status).not.toBe('failed');
    const cfot = cfotOf();
    expect(cfot.rows.map((r) => r.pct)).toEqual([100, 0]);
    expect(cfot.pct).toBe(50);
  });

  it('after PTI sends the counter-offer back and the supplier confirms both lines in full: CFOT is 100%', async () => {
    const [line1, line2] = twoLinePo().lineItems;
    const adjusted = await dispatch(PO_ID, 't_po_adjust', {
      lineResponses: [counterLine1(line1.id)],
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity' }]
    });
    expect(adjusted.status).not.toBe('failed');
    const sentBack = await dispatch(
      PO_ID,
      't_po_reject_counter',
      { reviewComment: 'Please confirm both lines' },
      buyer
    );
    expect(sentBack.status).not.toBe('failed');
    const confirmed = await dispatch(PO_ID, 't_po_confirm', {
      confirmedQuantities: [line1.quantity, line2.quantity],
      confirmedDeliveryDate: REQUESTED_DATE
    });
    expect(confirmed.status).not.toBe('failed');
    const cfot = cfotOf();
    expect(cfot.rows.map((r) => r.pct)).toEqual([100, 100]);
    expect(cfot.pct).toBe(100);
  });
});
