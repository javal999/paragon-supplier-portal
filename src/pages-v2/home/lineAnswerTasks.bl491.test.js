// ─────────────────────────────────────────────────────────────────────────────
// BL-491 point 12 — the My tasks rows for a new supplier line answer:
// Procurement's "Rejected order lines to decide" and the planner's
// "Order lines closed". AC-37, AC-43 and AC-44.
//
// Uses the real dispatcher over the sample PO-2026-00129: the supplier confirms
// line 1 and rejects line 2 (10,000 of PK-PETB-8802, asked for 25 September
// 2026); Procurement refuses the rejection.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { sdcClock } from '@services/sdc';
import { buyerTodoTasks } from './buyerTodo';
/** @import { TFunction } from 'i18next' */
/** @import { BuyerTodoInput } from './buyerTodo' */
/** @import { QueryScope } from '@services/data/types' */

const svc = new MockCommandService();
const PO_ID = 'po-029';
const LINE_2 = 'li-029b';
const ASKED_DATE = '2026-09-25';
const REASON_15 = '123456789012345';
const COMMENT = 'Please supply what you can';
const ANSWER_COMMENT = 'Please supply at least 8,000 pieces';

/** @type {TFunction} */
const t = /** @type {TFunction} */ (
  /** @type {unknown} */ (/** @type {(key: string) => string} */ ((key) => key))
);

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

/**
 * @param {string} transitionId
 * @param {Record<string, unknown>} payload
 * @param {QueryScope} [scope]
 */
const dispatch = (transitionId, payload, scope = buyer) =>
  svc.dispatch(scope, { transitionId, entity: 'purchaseOrder', entityId: PO_ID, payload });

/** Supplier confirms line 1 in full and rejects line 2; Procurement refuses the rejection. */
const refusedLine2 = async () => {
  const row = purchaseOrderStore.get(PO_ID);
  if (!row) throw new Error(`${PO_ID} is missing from the sample POs`);
  const [line1, line2] = row.lineItems;
  const confirm = await dispatch(
    't_po_confirm',
    {
      confirmedQuantities: [line1.quantity, 0],
      confirmedDeliveryDate: row.requestedDeliveryDate,
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity', note: 'Line down' }]
    },
    supplier
  );
  expect(confirm.status).toBe('done');
  const refused = await dispatch('t_po_line_rejection_refuse', {
    lineId: line2.id,
    comment: COMMENT
  });
  expect(refused.status).toBe('done');
  return line2;
};

/**
 * @param {number} qty
 * @param {string} date
 */
const answer = (qty, date) =>
  dispatch(
    't_po_line_answer',
    { lineId: LINE_2, answer: 'confirm', confirmedQty: qty, confirmedDate: date },
    supplier
  );

/** @param {'BUY' | 'MP'} role @returns {BuyerTodoInput} */
const input = (role) =>
  /** @type {BuyerTodoInput} */ (
    /** @type {unknown} */ ({
      t,
      role,
      holdsInboundAck: false,
      nowIso: sdcClock.now(),
      purchaseOrders: { items: purchaseOrderStore.all() },
      callOffViews: [],
      sapFailures: []
    })
  );

/** @param {'BUY' | 'MP'} role @param {string} id */
const rowOf = (role, id) => buyerTodoTasks(input(role)).find((r) => r.id === id);

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
});

describe('BL-491 point 12 · My tasks for a new line answer', () => {
  it('AC-37 · an answer with the ordered quantity on the asked date shows no task for Procurement or the planner', async () => {
    await refusedLine2();
    expect((await answer(10000, ASKED_DATE)).status).toBe('done');
    expect(rowOf('BUY', 'rejected-po-lines')?.count ?? 0).toBe(0);
    expect(rowOf('MP', 'closed-po-lines')?.count ?? 0).toBe(0);
  });

  it('AC-43 · "Rejected order lines to decide" counts the waiting answer, and it ends after the decision', async () => {
    const line2 = await refusedLine2();
    expect((await answer(6000, ASKED_DATE)).status).toBe('done');
    expect(rowOf('BUY', 'rejected-po-lines')?.count).toBe(1);

    expect(
      (await dispatch('t_po_line_rejection_approve', { lineId: line2.id, reason: REASON_15 }))
        .status
    ).toBe('done');
    expect(rowOf('BUY', 'rejected-po-lines')?.count ?? 0).toBe(0);

    // After a refusal of the answer the row ends too.
    purchaseOrderStore.reset();
    callOffStore.reset();
    const fresh = await refusedLine2();
    expect((await answer(6000, ASKED_DATE)).status).toBe('done');
    expect(
      (await dispatch('t_po_line_rejection_refuse', { lineId: fresh.id, comment: ANSWER_COMMENT }))
        .status
    ).toBe('done');
    expect(rowOf('BUY', 'rejected-po-lines')?.count ?? 0).toBe(0);
  });

  it('AC-44 · the planner task row counts the approved answer until the planner records a choice', async () => {
    const line2 = await refusedLine2();
    expect((await answer(6000, ASKED_DATE)).status).toBe('done');
    expect(
      (await dispatch('t_po_line_rejection_approve', { lineId: line2.id, reason: REASON_15 }))
        .status
    ).toBe('done');

    const row = rowOf('MP', 'closed-po-lines');
    expect(row?.count).toBe(1);
    expect(row?.subjectsLine).toContain('PO-2026-00129');
    expect(row?.subjectsLine).toContain('PK-PETB-8802');

    const followUp = await dispatch(
      't_po_line_followup',
      { lineId: line2.id, choice: 'moveDemand', note: 'Cover from the next PO' },
      planner
    );
    expect(followUp.status).toBe('done');
    expect(rowOf('MP', 'closed-po-lines')?.count ?? 0).toBe(0);

    // After a refusal, the planner task row does not count the line.
    purchaseOrderStore.reset();
    callOffStore.reset();
    const fresh = await refusedLine2();
    expect((await answer(6000, ASKED_DATE)).status).toBe('done');
    expect(
      (await dispatch('t_po_line_rejection_refuse', { lineId: fresh.id, comment: ANSWER_COMMENT }))
        .status
    ).toBe('done');
    expect(rowOf('MP', 'closed-po-lines')?.count ?? 0).toBe(0);
  });
});
