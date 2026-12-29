// ────────────────────────────────────────────────────────────────────────────
// BL-474 — the hub assigns the ASN sequence number: the supplier cannot type
// or see a list of numbers in use on either form.
// ────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import SupplierShipments from './index';

beforeEach(() => {
  purchaseOrderStore.reset();
  asnStore.reset();
  callOffStore.reset();
  goodsReceiptStore.reset();
});

describe('BL-474 — the supplier cannot type a sequence number', () => {
  it('AC-1 — no form has a sequence input, and no form lists the numbers in use', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });

    // The Submit drawer, on the seeded Draft ASN-2025-00215.
    expect(await screen.findByText('ASN-2025-00215')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).queryByRole('textbox', { name: /sequence/i })).toBeNull();
    expect(within(drawer).queryByLabelText(/sequence/i)).toBeNull();
    expect(within(drawer).getByText('Assigned when you submit')).toBeInTheDocument();
    expect(within(drawer).queryByText(/in use:/i)).toBeNull();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close panel' }));

    // The Create-ASN wizard, step 2.
    fireEvent.click(screen.getByRole('tab', { name: /Create ASN/ }));
    fireEvent.click(await screen.findByRole('button', { name: /PO-2025-00107/ }));
    // BL-475 — a callOffs PO (PO-2025-00107 is mrp) needs a confirmed call-off to go on.
    const picker = await screen.findByLabelText('Call-off (optional)');
    await waitFor(() => expect(picker.querySelector('option[value="co-0006"]')).not.toBeNull());
    fireEvent.change(picker, { target: { value: 'co-0006' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByLabelText(/Surat Jalan/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /sequence/i })).toBeNull();
    expect(screen.queryByLabelText(/sequence/i)).toBeNull();
    expect(screen.getByText('Assigned when you submit')).toBeInTheDocument();
    expect(screen.queryByTestId('asn-wizard-sequence-in-use')).toBeNull();
    expect(screen.queryByText(/in use:/i)).toBeNull();
  });
});
