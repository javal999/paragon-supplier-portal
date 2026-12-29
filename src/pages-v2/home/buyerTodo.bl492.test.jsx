// ─────────────────────────────────────────────────────────────────────────────
// BL-492 — the planner's "Short shipments" row on My tasks (AC-4, AC-5, AC-6,
// AC-7): the heads-up a short shipment gives PTI, and the seats that see it.
// ─────────────────────────────────────────────────────────────────────────────

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes, useLocation } from 'react-router-dom';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { setHubRole } from '@components/layout-v2/hubRole';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { reasonCodeStore } from '@services/transitions/reasonCodes';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { callOffViews } from '@services/transitions/callOffRules';
import { NO_PERSON } from '@context/noPerson';
import BuyerHome from '../BuyerHome';
import SupplierHome from '../SupplierHome';
import { buyerTodoTasks } from './buyerTodo';
/** @import { CallOff, QueryScope } from '@services/data/types' */
/** @import { TFunction } from 'i18next' */

vi.setConfig({ testTimeout: 20000 });

const svc = new MockCommandService();
const NOW = '2026-08-31T12:00:00.000Z';
const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const PO_ID = 'po-007';
const LINE_ID = 'li-007a';

/** @type {TFunction} */
const t = /** @type {TFunction} */ (
  /** @type {unknown} */ (
    /** @type {(key: string, params?: Record<string, unknown>) => string} */ (
      (key, params) => (params ? `${key} ${Object.values(params).join(' ')}` : key)
    )
  )
);

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  reasonCodeStore.reset();
  setHubRole('ALL');
});
afterEach(() => {
  cleanup();
  setHubRole('ALL');
});

/**
 * @param {Record<string, unknown>} [over]
 * @returns {Promise<string>}
 */
const release = async (over = {}) => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 1000 }],
      needDate: '2027-01-12',
      type: 'forecast',
      ...over
    }
  });
  expect(res.status, res.reason).toBe('done');
  return /** @type {string} */ (res.entityId);
};

/** @param {string} id */
const confirm = (id) =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_confirm',
    entity: 'callOff',
    entityId: id,
    payload: {}
  });

/**
 * @param {string} id
 * @param {number} quantity
 * @param {string} [batchNumber]
 */
const saveBatch = (id, quantity, batchNumber = 'LOT-1') =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: id,
    payload: {
      deliveryId: 'd1',
      batches: [
        {
          poId: PO_ID,
          poLineId: LINE_ID,
          materialCode: MAT,
          batchNumber,
          manufacturingDate: '2026-08-01',
          quantity
        }
      ]
    }
  });

/** @param {string} id @param {number} qty */
const createAsn = (id, qty) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId: id,
      deliveryId: 'd1',
      lines: [{ materialCode: MAT, shippedQty: qty }]
    }
  });

/**
 * @param {string} asnNumber
 * @param {number} qty
 * @param {string} [batchNumber]
 */
const submitAsn = (asnNumber, qty, batchNumber = 'LOT-1') =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: `TRK-492-${asnNumber}`,
      eta: '2027-01-12',
      shipDate: '2027-01-08',
      externalId: `SJ-492-${asnNumber}`,
      lines: [{ materialCode: MAT, shippedQty: qty, batchNumber }]
    }
  });

/** @param {string} id @param {'wait' | 'close'} decision */
const decide = (id, decision) =>
  svc.dispatch(buyer, {
    transitionId: 't_calloff_shortfall_decision',
    entity: 'callOff',
    entityId: id,
    payload: { deliveryId: 'd1', decision }
  });

/**
 * A new call-off of 1,000 with 800 shipped (and no batch data for the rest).
 * @returns {Promise<{ id: string; callOffNumber: string }>}
 */
const shortShipped = async () => {
  const id = await release();
  expect((await confirm(id)).status).toBe('done');
  expect((await saveBatch(id, 800)).status).toBe('done');
  const first = await createAsn(id, 800);
  expect(first.status, first.reason).toBe('done');
  const sub = await submitAsn(/** @type {string} */ (first.entityId), 800);
  expect(sub.status, sub.reason).toBe('done');
  return { id, callOffNumber: /** @type {CallOff} */ (callOffStore.get(id)).callOffNumber };
};

/** @returns {readonly import('@services/transitions/callOffRules').CallOffView[]} */
const viewsNow = () =>
  callOffViews(callOffStore.all(), asnStore.all(), goodsReceiptStore.all(), NOW);

/**
 * The My tasks rows for the current stores, as buyerTodoTasks derives them.
 * @param {readonly import('@services/transitions/callOffRules').CallOffView[]} views
 */
const shortRow = (views) =>
  buyerTodoTasks({
    t,
    role: 'ALL',
    holdsInboundAck: false,
    nowIso: NOW,
    purchaseOrders: undefined,
    buyerInvoices: undefined,
    rfqs: undefined,
    requisitions: undefined,
    documents: undefined,
    goodsReceipts: undefined,
    asns: undefined,
    chase: undefined,
    callOffViews: views,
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
  }).find((row) => row.id === 'calloffs-short-shipments');

/** @returns {readonly import('@services/transitions/callOffRules').CallOffView[]} */
const viewsOf = () => viewsNow();

const Probe = () => {
  const l = useLocation();
  return <output data-testid="probe">{l.pathname + l.search}</output>;
};

describe('BL-492 · My tasks — the planner’s short shipments heads-up', () => {
  it('AC-4: after the short ASN the planner’s My tasks shows "Short shipments" with 1; a supplier seat and a PTI seat without the planner’s atom do not see it', async () => {
    const { id, callOffNumber } = await shortShipped();
    renderWithProviders(
      <Routes>
        <Route path="/buyer/home" element={<BuyerHome />} />
        <Route path="*" element={<Probe />} />
      </Routes>,
      { identity: BUYER, route: '/buyer/home' }
    );
    const row = await screen.findByTestId(
      'home-task-calloffs-short-shipments',
      {},
      { timeout: 8000 }
    );
    expect(row.textContent?.trimStart().startsWith('1')).toBe(true);
    expect(row).toHaveTextContent('Short shipments');
    expect(screen.getByTestId('home-task-detail-calloffs-short-shipments')).toHaveTextContent(
      callOffNumber
    );
    fireEvent.click(row);
    expect(screen.getByTestId('probe')).toHaveTextContent(`/buyer/call-offs?highlight=${id}`);
    cleanup();

    // A PTI seat without the planner's atom (procurement, no planning lane).
    renderWithProviders(<BuyerHome />, {
      identity: { ...BUYER, businessRoles: ['procurement'] },
      route: '/buyer/home'
    });
    await screen.findByTestId('home-task-requisitions-to-approve', {}, { timeout: 8000 });
    expect(screen.queryByTestId('home-task-calloffs-short-shipments')).toBeNull();
    cleanup();

    // A supplier seat never gets the planner's row.
    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    await screen.findByTestId('home-task-confirm-orders', {}, { timeout: 8000 });
    expect(screen.queryByTestId('home-task-calloffs-short-shipments')).toBeNull();
  });

  it('the row counts deliveries and names their call-off numbers; several call-offs open the call-offs page on short shipments', async () => {
    const a = await shortShipped();
    const b = await shortShipped();
    const row = shortRow(viewsNow());
    expect(row).toMatchObject({
      count: 2,
      act: 'calloff:plan',
      roles: ['MP'],
      label: 'hub.home.task.callOffsShortShipments',
      to: '/buyer/call-offs?status=shortfall'
    });
    expect(row?.subjectsLine).toContain(a.callOffNumber);
    expect(row?.subjectsLine).toContain(b.callOffNumber);
  });

  it('AC-5: the row stays after the supplier saves batch data for the rest, and after a draft ASN', async () => {
    const { id, callOffNumber } = await shortShipped();
    let row = shortRow(viewsOf());
    expect(row?.count).toBe(1);
    expect(row?.subjectsLine).toContain(callOffNumber);

    expect((await saveBatch(id, 200, 'LOT-2')).status).toBe('done');
    row = shortRow(viewsOf());
    expect(row?.count).toBe(1);
    expect(row?.subjectsLine).toContain(callOffNumber);

    const draft = await createAsn(id, 200);
    expect(draft.status, draft.reason).toBe('done');
    row = shortRow(viewsOf());
    expect(row?.count).toBe(1);
    expect(row?.subjectsLine).toContain(callOffNumber);
  });

  it('AC-6: the row goes away after Wait for the rest, after Close the rest, and after the rest is shipped', async () => {
    // Wait for the rest.
    const a = await shortShipped();
    expect(shortRow(viewsOf())?.count).toBe(1);
    expect((await decide(a.id, 'wait')).status).toBe('done');
    expect(shortRow(viewsOf())?.count).toBe(0);

    // Close the rest.
    const b = await shortShipped();
    expect(shortRow(viewsOf())?.count).toBe(1);
    expect((await decide(b.id, 'close')).status).toBe('done');
    expect(shortRow(viewsOf())?.count).toBe(0);

    // The rest is shipped.
    const c = await shortShipped();
    expect(shortRow(viewsOf())?.count).toBe(1);
    expect((await saveBatch(c.id, 200, 'LOT-2')).status).toBe('done');
    const rest = await createAsn(c.id, 200);
    expect(rest.status, rest.reason).toBe('done');
    expect((await submitAsn(/** @type {string} */ (rest.entityId), 200, 'LOT-2')).status).toBe(
      'done'
    );
    expect(shortRow(viewsOf())?.count).toBe(0);
  });

  it('AC-7: after Wait for the rest (200 open), an ASN of 150 gives the row again, for 50', async () => {
    const { id, callOffNumber } = await shortShipped();
    expect((await decide(id, 'wait')).status).toBe('done');
    expect(shortRow(viewsOf())?.count).toBe(0);

    expect((await saveBatch(id, 200, 'LOT-2')).status).toBe('done');
    const second = await createAsn(id, 150);
    expect(second.status, second.reason).toBe('done');
    expect((await submitAsn(/** @type {string} */ (second.entityId), 150, 'LOT-2')).status).toBe(
      'done'
    );
    const view = viewsNow().find((v) => v.callOff.id === id);
    expect(view?.deliveries[0]).toMatchObject({
      shippedQty: 950,
      remainingQty: 50,
      shortfallHeadsUp: true
    });
    const row = shortRow(viewsOf());
    expect(row?.count).toBe(1);
    expect(row?.subjectsLine).toContain(callOffNumber);
  });
});
