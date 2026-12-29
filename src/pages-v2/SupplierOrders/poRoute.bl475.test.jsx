// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — the supplier's order controls follow the PO's delivery route:
// callOffs POs show "Go to call-offs" and never Create ASN; single POs show
// Create ASN until one active ASN, then View ASN, and a one-delivery PO
// finishes after its first goods receipt. AC-1, AC-2, AC-4, AC-8, AC-11,
// AC-14 (order) and AC-15 (Create ASN comes back).
// ─────────────────────────────────────────────────────────────────────────────

import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { sdcClock } from '@services/sdc';
import { addDays, dayOf } from '@services/engine/dates';
import { NO_PERSON } from '@context/noPerson';
/** @import { PurchaseOrder, QueryScope } from '@services/data/types' */
import SupplierOrders from './index';

const svc = new MockCommandService();
/** @type {QueryScope} */
const supplierScope = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const planningScope = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

const soon = () => addDays(dayOf(sdcClock.now()), 3);

/** PO-2025-00116 (two lines, 15,000 and 10,000) belongs to sup-002. */
const SUP002 = {
  ...SUPPLIER,
  supplierId: 'sup-002',
  supplierName: 'PT Sample Specialty Fats'
};

const LocationProbe = () => {
  const loc = useLocation();
  return <div data-testid="location">{`${loc.pathname}${loc.search}`}</div>;
};

/** @param {typeof SUPPLIER} [identity] */
const renderOrders = (identity = SUPPLIER) =>
  renderWithProviders(
    <>
      <SupplierOrders />
      <LocationProbe />
    </>,
    { identity, route: '/supplier/orders?view=list' }
  );

/** @param {string} id @param {import('@services/data/types').PoDocumentType} documentType */
const typeOf = (id, documentType) =>
  purchaseOrderStore.update(id, (p) => ({ ...p, documentType, deliveryRoute: undefined }));

/** @param {string} id */
const untyped = (id) =>
  purchaseOrderStore.update(id, (p) => {
    const { documentType: _t, deliveryRoute: _r, ...rest } = p;
    return /** @type {PurchaseOrder} */ (rest);
  });

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
});

describe('AC-1 / AC-2 — a callOffs PO shows Go to call-offs, never Create ASN', () => {
  it('the Orders row and the order panel offer Go to call-offs, and it opens Call-offs filtered to that PO', async () => {
    typeOf('po-007', 'mrp');
    renderOrders();
    const cell = await screen.findByText('PO-2025-00107');
    const row = /** @type {HTMLTableRowElement} */ (cell.closest('tr'));
    const rowGo = within(row).getByRole('button', { name: 'Go to call-offs' });
    expect(within(row).queryByRole('button', { name: /Create ASN/ })).toBeNull();
    expect(rowGo).toBeInTheDocument();
    // the other confirmed route (capex) still offers Create ASN
    const single = /** @type {HTMLTableRowElement} */ (
      (await screen.findByText('PO-2026-00127')).closest('tr')
    );
    expect(within(single).getByRole('button', { name: 'Create ASN' })).toBeInTheDocument();

    fireEvent.click(cell);
    const panelGo = (await screen.findAllByRole('button', { name: 'Go to call-offs' })).filter(
      (b) => !b.closest('tr')
    );
    expect(panelGo).toHaveLength(1);
    expect(
      screen.getAllByRole('button', { name: /Create ASN/ }).filter((b) => !b.closest('tr'))
    ).toHaveLength(0);
    fireEvent.click(panelGo[0]);
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/supplier/call-offs?po=po-007&from=po'
    );
  });
});

describe('AC-4 — a single PO shows Create ASN, then View ASN, then Create ASN after cancelling', () => {
  it('the button goes after the ASN is submitted and returns after that ASN is cancelled', async () => {
    typeOf('po-027', 'capex');
    const first = renderOrders();
    const rowOf = async () =>
      /** @type {HTMLTableRowElement} */ ((await screen.findByText('PO-2026-00127')).closest('tr'));
    expect(within(await rowOf()).getByRole('button', { name: 'Create ASN' })).toBeInTheDocument();
    first.unmount();

    const created = await svc.dispatch(supplierScope, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: 'PO-2026-00127',
        lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 1000, batchNumber: 'LOT-1' }]
      }
    });
    expect(created.status).toBe('done');
    const asnNumber = /** @type {string} */ (created.entityId);
    const submitted = await svc.dispatch(supplierScope, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'B 1234 XY',
        eta: '2026-09-10',
        shipDate: '2026-09-05',
        externalId: 'SJ-BL475-1'
      }
    });
    expect(submitted.status).toBe('done');

    const second = renderOrders();
    const row = await rowOf();
    expect(within(row).getByRole('button', { name: 'View ASN' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Create ASN/ })).toBeNull();
    second.unmount();

    const cancelled = await svc.dispatch(supplierScope, {
      transitionId: 't_asn_cancel',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: { cancelReason: 'transport' }
    });
    expect(cancelled.status).toBe('done');

    renderOrders();
    expect(within(await rowOf()).getByRole('button', { name: 'Create ASN' })).toBeInTheDocument();
  });
});

describe('AC-8 — a PO without a document type and without a released call-off still shows Create ASN', () => {
  it('shows Create ASN on the row for the untyped PO', async () => {
    untyped('po-027');
    renderOrders();
    const row = /** @type {HTMLTableRowElement} */ (
      (await screen.findByText('PO-2026-00127')).closest('tr')
    );
    expect(within(row).getByRole('button', { name: 'Create ASN' })).toBeInTheDocument();
  });
});

describe('AC-11 — a PO without a document type accepts its first call-off and then shows Go to call-offs', () => {
  it('shows Go to call-offs and no Create ASN after the first call-off is released', async () => {
    untyped('po-027');
    const released = await svc.dispatch(planningScope, {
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
    expect(released.status).toBe('done');
    renderOrders();
    const row = /** @type {HTMLTableRowElement} */ (
      (await screen.findByText('PO-2026-00127')).closest('tr')
    );
    expect(within(row).getByRole('button', { name: 'Go to call-offs' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Create ASN/ })).toBeNull();
  });
});

describe('AC-14 / AC-15 — a one-delivery PO finishes after its first receipt', () => {
  it('the order shows Finished after 1 delivery and the not-used quantity per line, and no Create ASN', async () => {
    typeOf('po-016', 'generalGoods');
    renderOrders(SUP002);
    const row = /** @type {HTMLTableRowElement} */ (
      (await screen.findByText('PO-2025-00116')).closest('tr')
    );
    expect(within(row).queryByRole('button', { name: /Create ASN/ })).toBeNull();
    fireEvent.click(screen.getByText('PO-2025-00116'));
    const facts = await screen.findByTestId('po-single-delivery-finished');
    expect(facts).toHaveTextContent('Finished after 1 delivery');
    expect(screen.getByTestId('po-not-used-li-016a')).toHaveTextContent('7,000');
    expect(screen.getByTestId('po-not-used-li-016b')).toHaveTextContent('10,000');
  });

  it('a receipt waiting for QC is still finished; rejecting the whole receipt brings Create ASN back', async () => {
    typeOf('po-016', 'generalGoods');
    goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Under Inspection' }));
    const first = renderOrders(SUP002);
    await screen.findByText('PO-2025-00116');
    const row = /** @type {HTMLTableRowElement} */ (
      screen.getByText('PO-2025-00116').closest('tr')
    );
    expect(within(row).queryByRole('button', { name: /Create ASN/ })).toBeNull();
    first.unmount();

    goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Rejected' }));
    renderOrders(SUP002);
    const back = /** @type {HTMLTableRowElement} */ (
      (await screen.findByText('PO-2025-00116')).closest('tr')
    );
    await waitFor(() =>
      expect(within(back).getByRole('button', { name: 'Create ASN' })).toBeInTheDocument()
    );
  });
});
