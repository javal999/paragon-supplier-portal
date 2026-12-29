// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — the supplier's Shipments & ASN page: the awaiting-ASN list offers
// Go to call-offs for a callOffs PO (AC-1), the Create-ASN wizard cannot go on
// without a confirmed call-off on a callOffs PO (AC-7), and a short ASN on a
// one-delivery PO says what will not be used (AC-17).
// ─────────────────────────────────────────────────────────────────────────────

import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import SupplierShipments from './index';

/** @param {string} id @param {import('@services/data/types').PoDocumentType} documentType */
const typeOf = (id, documentType) =>
  purchaseOrderStore.update(id, (p) => ({ ...p, documentType, deliveryRoute: undefined }));

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
});

describe('AC-1 — the awaiting-ASN list offers Go to call-offs for a callOffs PO', () => {
  it('shows Go to call-offs and no Create ASN for a confirmed mrp PO with no ASN', async () => {
    typeOf('po-027', 'mrp');
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments'
    });
    const row = await screen.findByTestId('pending-asn-po-027');
    expect(within(row).getByRole('button', { name: 'Go to call-offs' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Create ASN/ })).toBeNull();
  });
});

describe('AC-7 — a callOffs PO cannot go on with “Not for a call-off”', () => {
  it('keeps Next disabled until a confirmed call-off is chosen', async () => {
    typeOf('po-007', 'mrp');
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments?tab=create&po=po-007'
    });
    const next = await screen.findByRole('button', { name: 'Next' });
    expect(screen.getByTestId('asn-calloff-required')).toHaveTextContent(/confirmed call-off/i);
    expect(next).toBeDisabled();

    fireEvent.change(await screen.findByLabelText(/Call-off/), { target: { value: 'co-0006' } });
    await waitFor(() => expect(next).not.toBeDisabled());
  });
});

describe('AC-17 — a short ASN on a one-delivery PO says what will not be used', () => {
  it('shows 7,000 will not be used and no second ASN is possible, and hides it for the full quantity', async () => {
    purchaseOrderStore.update('po-027', (p) => ({
      ...p,
      documentType: 'capex',
      deliveryRoute: undefined,
      lineItems: [{ ...p.lineItems[0], quantity: 15000, confirmedQty: 15000 }]
    }));
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments?tab=create&po=po-027'
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    const qtyInput = await screen.findByLabelText(/Shipped quantity for PK-PETB-8801/);
    fireEvent.change(qtyInput, { target: { value: '8000' } });
    const notice = await screen.findByTestId('asn-single-shortfall');
    expect(notice).toHaveTextContent('7,000');
    expect(notice).toHaveTextContent(/will not be used/i);
    expect(notice).toHaveTextContent(/no second ASN is possible/i);

    fireEvent.change(qtyInput, { target: { value: '15000' } });
    await waitFor(() => expect(screen.queryByTestId('asn-single-shortfall')).toBeNull());
  });
});
