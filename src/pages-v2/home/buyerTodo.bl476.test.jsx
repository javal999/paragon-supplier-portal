// ────────────────────────────────────────────────────────────────────────────
// BL-476 · AC-6 — the planner gets a "Cancelled ASNs" row on My tasks while
// that call-off or PO has no new ASN; the row disappears when a new ASN for the
// same call-off or PO is submitted.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { callOffViews } from '@services/transitions/callOffRules';
import { markShippedDraft } from '@services/transitions/shipmentNotice';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { sdcClock } from '@services/sdc/clock';
import i18n from '@lib/i18n';
import { buyerTodoTasks } from './buyerTodo';
import BuyerHome from '../BuyerHome';

const svc = new MockCommandService();

/** @type {import('@services/data/types').QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
};

const PO = 'PO-2025-00107';
const SINGLE_PO = 'PO-2026-00127';
const MAT = 'PK-PETB-8801';

beforeEach(() => {
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  callOffStore.reset();
  // BL-475 — an ASN without a call-off needs a PO that is delivered once.
  purchaseOrderStore.update('po-027', (po) => ({ ...po, documentType: 'capex' }));
  i18n.changeLanguage('en');
});

/** @param {string} key */
const t = (key) => key;

const todoInput = () => ({
  t: /** @type {any} */ (t),
  role: /** @type {const} */ ('ALL'),
  holdsInboundAck: false,
  nowIso: sdcClock.now(),
  purchaseOrders: undefined,
  buyerInvoices: undefined,
  rfqs: undefined,
  requisitions: undefined,
  documents: undefined,
  goodsReceipts: undefined,
  asns: { items: asnStore.all() },
  chase: undefined,
  callOffViews: callOffViews(
    callOffStore.all(),
    asnStore.all(),
    goodsReceiptStore.all(),
    sdcClock.now()
  ),
  missingAsnChase: undefined,
  inventoryAlerts: undefined,
  capacityPlans: undefined,
  forecastLines: undefined,
  negotiationRounds: undefined,
  sapFailures: [],
  npdReviews: undefined,
  ropFisikPrs: undefined,
  tradeNames: undefined,
  registry: undefined
});

const cancelledRow = () =>
  buyerTodoTasks(/** @type {any} */ (todoInput())).find((task) => task.id === 'cancelled-asns');

/** @param {string} [callOffId] */
const createAsn = (callOffId) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: callOffId ? PO : SINGLE_PO,
      ...(callOffId ? { callOffId } : {}),
      // BL-462b — on co-0006 the ASN keeps the batch data's lot (LOT-476-B).
      lines: [
        {
          materialCode: MAT,
          shippedQty: 1_000,
          batchNumber: callOffId ? 'LOT-476-B' : 'B-476'
        }
      ]
    }
  });

/** @param {string} entityId @param {string} [externalId] */
const submitAsn = (entityId, externalId = 'SJ-476-6') =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'B 1 XY',
      eta: '2026-09-20',
      shipDate: '2026-09-18',
      externalId
    }
  });

/** @param {string} entityId */
const cancelAsn = (entityId) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_cancel',
    entity: 'advanceShipNotice',
    entityId,
    payload: { cancelReason: 'date' }
  });

describe('BL-476 · AC-6 — "Cancelled ASNs" on My tasks', () => {
  it('AC-6 — a PO-level cancelled ASN adds the row; a new submitted ASN for the PO removes it', async () => {
    const first = await createAsn();
    const firstId = /** @type {string} */ (first.entityId);
    expect((await submitAsn(firstId)).status).toBe('done');
    expect((await cancelAsn(firstId)).status).toBe('done');

    let row = cancelledRow();
    expect(row?.count).toBe(1);
    expect(row?.roles).toEqual(['MP']);
    expect(row?.label).toBe('hub.home.task.cancelledAsns');

    // A draft is not a submitted ASN yet.
    const draft = await createAsn();
    expect(cancelledRow()?.count).toBe(1);

    // Submitting the new ASN for the same PO clears the task.
    expect((await submitAsn(/** @type {string} */ (draft.entityId), 'SJ-476-6B')).status).toBe(
      'done'
    );
    row = cancelledRow();
    expect(row?.count).toBe(0);
  });

  it('AC-6 — a call-off cancelled ASN adds the row; a new submitted ASN for the same call-off removes it', async () => {
    const c = /** @type {import('@services/data/types').CallOff} */ (callOffStore.get('co-0006'));
    const shippedDate = '2026-08-31';
    const expectedArrival = c.needDate;
    const quantity = 10_000;
    // BL-463b — a call-off delivery ships only with batch data.
    expect(
      (
        await svc.dispatch(sup007, {
          transitionId: 't_calloff_batch',
          entity: 'callOff',
          entityId: c.id,
          payload: {
            deliveryId: 'd1',
            batches: [
              {
                poId: 'po-007',
                poLineId: 'li-007a',
                batchNumber: 'LOT-476-B',
                manufacturingDate: '2026-08-01',
                quantity
              }
            ]
          }
        })
      ).status
    ).toBe('done');
    await svc.dispatch(sup007, {
      transitionId: 't_calloff_dispatch',
      entity: 'callOff',
      entityId: c.id,
      payload: { shippedDate, expectedArrival, quantity }
    });
    const draft = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: markShippedDraft({ callOff: c, shippedDate, expectedArrival, quantity })
    });
    const id = /** @type {string} */ (draft.entityId);
    expect(
      (
        await svc.dispatch(sup007, {
          transitionId: 't_asn_submit',
          entity: 'advanceShipNotice',
          entityId: id,
          payload: {
            carrier: 'Sample Courier',
            trackingNumber: 'B 1 XY',
            eta: expectedArrival,
            shipDate: shippedDate,
            externalId: 'SJ-CALL-OFF-476',
            lines: [{ materialCode: MAT, shippedQty: quantity, batchNumber: 'LOT-476-B' }]
          }
        })
      ).status
    ).toBe('done');
    expect((await cancelAsn(id)).status).toBe('done');
    expect(cancelledRow()?.count).toBe(1);

    // A new ASN for the same call-off, submitted, clears the task.
    const replacement = await createAsn('co-0006');
    expect(
      (await submitAsn(/** @type {string} */ (replacement.entityId), 'SJ-CALL-OFF-476B')).status,
      'replacement submitted'
    ).toBe('done');
    expect(cancelledRow()?.count).toBe(0);
  });

  it('AC-6 — the row reads "Cancelled ASNs" on My tasks, and is gone once a new ASN is submitted', async () => {
    const first = await createAsn();
    const firstId = /** @type {string} */ (first.entityId);
    await submitAsn(firstId);
    await cancelAsn(firstId);

    const home = renderWithProviders(<BuyerHome />, { identity: BUYER, route: '/buyer/home' });
    expect(
      await screen.findByTestId('home-task-cancelled-asns', {}, { timeout: 8000 })
    ).toHaveTextContent('Cancelled ASNs');
    home.unmount();

    const replacement = await createAsn();
    await submitAsn(/** @type {string} */ (replacement.entityId), 'SJ-476-6C');
    renderWithProviders(<BuyerHome />, { identity: BUYER, route: '/buyer/home' });
    await screen.findByTestId('home-tasks', {}, { timeout: 8000 });
    expect(screen.queryByTestId('home-task-cancelled-asns')).toBeNull();
  });
});
