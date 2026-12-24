// BL-138 — a plain quantity on these five screens follows the interface
// language: "120,000" in English, "120.000" in Indonesian. Four of them grouped
// the English way (or the browser's) in both languages, and PTI's goods receipts
// the Indonesian way in both, so one receipt read two ways. The expected figures
// are written out, never taken from the formatter the pages use. Rupiah keeps the
// Indonesian grouping in both languages (BL-83).

import { screen, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { INVOICES } from '@services/data/mock/fixtures/invoices';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { invoiceStore } from '@services/data/mock/stores/invoiceStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import BuyerGoodsReceipt from './BuyerGoodsReceipt';
import SupplierGoodsReceipts from './SupplierGoodsReceipts';
import SupplierInvoices from './SupplierInvoices';
import SupplierOrders from './SupplierOrders';
import { InvoiceLinesSection } from './invoices/InvoiceCollaboration';

const resetStores = () => {
  goodsReceiptStore.reset();
  invoiceStore.reset();
  purchaseOrderStore.reset();
};

afterEach(async () => {
  resetStores();
  await i18n.changeLanguage('en');
});

describe.each([
  {
    lng: 'en',
    received: '120,000',
    short: '-1,050',
    open: '28,950 PCS',
    invoiced: '25,000 PCS',
    confirmed: '150,000'
  },
  {
    lng: 'id',
    received: '120.000',
    short: '-1.050',
    open: '28.950 PCS',
    invoiced: '25.000 PCS',
    confirmed: '150.000'
  }
])('BL-138 — quantities with the interface in $lng', (want) => {
  beforeEach(async () => {
    resetStores();
    await i18n.changeLanguage(want.lng);
  });

  it('supplier goods receipts: the row, and the signed difference in the panel', async () => {
    renderWithProviders(<SupplierGoodsReceipts />, { identity: SUPPLIER });
    const row = await screen.findByTestId('supplier-gr-row-gr-002');
    expect(within(row).getAllByText(want.received)).toHaveLength(2); // shipped, received
    // gr-015 arrived 1,050 short of its ASN.
    fireEvent.click(within(screen.getByTestId('supplier-gr-row-gr-015')).getByRole('button'));
    expect(within(await screen.findByRole('dialog')).getByText(want.short)).toBeInTheDocument();
  });

  it('PTI goods receipts: the same receipt reads the same in the panel', async () => {
    renderWithProviders(<BuyerGoodsReceipt />);
    fireEvent.click(await screen.findByText('GR-2026-002'));
    const panel = await screen.findByRole('dialog');
    expect(within(panel).getAllByText(want.received)).toHaveLength(2); // shipped, received
  });

  it('new invoice: the quantity still open to invoice', async () => {
    renderWithProviders(<SupplierInvoices />, { identity: SUPPLIER });
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('invoice.create.action') }));
    fireEvent.change(await screen.findByLabelText(i18n.t('supplierInvoices.new.poLabel')), {
      target: { value: 'PO-2026-00125' }
    });
    fireEvent.click(await screen.findByLabelText(/GR-2026-015/));
    expect(
      await screen.findByText(i18n.t('fc.inv.new.upTo', { qty: want.open }))
    ).toBeInTheDocument();
  });

  it('invoice detail: the line quantity moves, the rupiah price beside it does not', () => {
    const inv = /** @type {import('@services/data/types').Invoice} */ (
      INVOICES.find((i) => i.invoiceNumber === 'INV-2026-BRL-0064')
    );
    renderWithProviders(
      <InvoiceLinesSection
        lines={/** @type {NonNullable<typeof inv.lines>} */ (inv.lines)}
        invoiceDate={inv.invoiceDate ?? null}
        taxInvoiceFile={inv.taxInvoiceFile ?? null}
      />,
      { identity: SUPPLIER }
    );
    expect(screen.getByText(want.invoiced)).toBeInTheDocument();
    expect(screen.getByText('Rp 1.233')).toBeInTheDocument();
  });

  it('order confirmed: the confirmed total', async () => {
    renderWithProviders(<SupplierOrders />, {
      identity: SUPPLIER,
      route: '/supplier/orders?view=list'
    });
    const row = /** @type {HTMLTableRowElement} */ (
      (await screen.findByText('PO-2025-00108')).closest('tr')
    );
    fireEvent.click(
      within(row).getByRole('button', { name: i18n.t('supplierOrders.action.confirm') })
    );
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('po.confirm.action') }));
    expect(
      await screen.findByText(`${want.confirmed} ${i18n.t('supplierOrders.units')}`)
    ).toBeInTheDocument();
  });
});
