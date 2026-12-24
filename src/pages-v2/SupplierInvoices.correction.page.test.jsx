// The correct-and-resubmit form of a returned invoice, and the quantity field it
// shares with the new-invoice form.
//
// 1. The new-invoice form states an amount per line (BL-75). The correction form
//    takes one total (!130-1) and used to send those old line amounts back, so
//    CR-12 held an exact correction for an amount the supplier could not see.
// 2. A quantity that reads differently in Indonesian and English ("28.950") is
//    refused by design; the field said "greater than zero", which is not why.

import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { invoiceStore } from '@services/data/mock/stores/invoiceStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { checkInvoicePrices } from '@services/transitions';
import SupplierInvoices from './SupplierInvoices';

/** @import { Invoice } from '@services/data/types' */

const resetStores = () => {
  goodsReceiptStore.reset();
  invoiceStore.reset();
  purchaseOrderStore.reset();
};
beforeEach(resetStores);
afterEach(async () => {
  resetStores();
  await i18n.changeLanguage('en');
});

const ID = 'inv-brl-0061';
const stored = () => /** @type {Invoice} */ (invoiceStore.get(ID));
const panel = () => within(screen.getByRole('dialog'));
const quantity = () => panel().getByLabelText(/^Invoiced quantity for/);

/**
 * Finance returned an invoice for 10,000 pieces at the contract price of
 * Rp 1.600, with the line amount the new-invoice form stated; open its form.
 * @param {number} billed  The amount stated for the line, and the invoice total.
 */
const openCorrection = async (billed) => {
  invoiceStore.update(ID, (i) => ({
    ...i,
    status: 'Disputed',
    returnReason: 'Please correct',
    amount: billed,
    lines: (i.lines ?? []).map((l) => ({ ...l, billedAmount: billed }))
  }));
  expect(stored().lines).toMatchObject([
    { quantity: 10_000, unitPrice: 1_600, contractNumber: 'CTR-2025-018', billedAmount: billed }
  ]);
  renderWithProviders(<SupplierInvoices />, { identity: SUPPLIER });
  const row = /** @type {HTMLTableRowElement} */ (
    (await screen.findByText('INV-2026-BRL-0061')).closest('tr')
  );
  fireEvent.click(within(row).getByRole('button', { name: 'Correct and resubmit' }));
};

/** @param {{ quantity?: string; amount?: string }} typed */
const resubmit = async (typed) => {
  if (typed.quantity) fireEvent.change(quantity(), { target: { value: typed.quantity } });
  if (typed.amount) {
    fireEvent.change(panel().getByLabelText(/^Amount/), { target: { value: typed.amount } });
  }
  fireEvent.click(panel().getByRole('button', { name: 'Resubmit invoice' }));
  await waitFor(() => expect(stored().status).not.toBe('Disputed'));
};

describe('a corrected invoice is checked on what the correction states', () => {
  it('an exact quantity correction matches', async () => {
    await openCorrection(16_000_000);
    await resubmit({ quantity: '9000', amount: '14400000' });
    expect(stored()).toMatchObject({ amount: 14_400_000, matchStatus: 'Matched' });
    expect(stored().lines?.[0].quantity).toBe(9_000);
  });

  it('an exact amount correction matches', async () => {
    await openCorrection(16_500_000);
    await resubmit({ amount: '16000000' });
    expect(stored()).toMatchObject({ amount: 16_000_000, matchStatus: 'Matched' });
  });

  it('a total that is still wrong is held, at the total the supplier entered', async () => {
    await openCorrection(16_000_000);
    await resubmit({ quantity: '9000', amount: '15000000' });
    expect(stored().matchStatus).toBe('Price Variance');
    expect(checkInvoicePrices(stored())).toMatchObject({
      lines: [{ expected: 14_400_000, billed: 15_000_000, held: true }],
      unsplit: null
    });
  });
});

describe.each([
  {
    lng: 'en',
    label: /^Invoiced quantity for/,
    twoWays: /^This can be read two ways .* Type it without separators: 1500\.$/,
    zero: 'Enter a quantity greater than zero.'
  },
  {
    lng: 'id',
    label: /^Kuantitas ditagih untuk/,
    twoWays: /^Ini bisa dibaca dua cara .* Ketik tanpa pemisah: 1500\.$/,
    zero: 'Isi kuantitas lebih dari nol.'
  }
])('the invoiced quantity says why it is refused, in $lng', ({ lng, label, twoWays, zero }) => {
  it.each(['28.950', '28,950'])('%s can be read two ways', async (typed) => {
    await i18n.changeLanguage(lng);
    renderWithProviders(<SupplierInvoices />, { identity: SUPPLIER });
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('invoice.create.action') }));
    fireEvent.change(await screen.findByLabelText(i18n.t('supplierInvoices.new.poLabel')), {
      target: { value: 'PO-2026-00125' }
    });
    fireEvent.click(await screen.findByLabelText(/GR-2026-015/));
    const field = await screen.findByLabelText(label);

    fireEvent.change(field, { target: { value: typed } });
    expect(field).toHaveAccessibleDescription(twoWays);
    expect(screen.queryByText(zero)).not.toBeInTheDocument();

    fireEvent.change(field, { target: { value: '0' } });
    expect(field).toHaveAccessibleDescription(zero);
  });
});
