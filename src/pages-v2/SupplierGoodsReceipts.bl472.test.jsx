// ─────────────────────────────────────────────────────────────────────────────
// BL-472 — search on the supplier's Goods receipts page.
//
// One test per acceptance criterion:
//   AC-1  a full GR number shows only that receipt
//   AC-2  a PO number shows every receipt of that PO and no other
//   AC-3  with "Awaiting your answer" on, a search never shows an answered receipt
//   AC-4  no match shows the no-match text; clearing the box brings all rows back
//   AC-5  the chip count and the warning banner do not change while searching
//   AC-6  an open receipt panel stays open while the user types
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import SupplierGoodsReceipts from './SupplierGoodsReceipts';

beforeEach(() => goodsReceiptStore.reset());
afterEach(async () => {
  goodsReceiptStore.reset();
  await i18n.changeLanguage('en');
});

/** The ids of the visible receipt rows, in DOM order. */
const rowIds = () =>
  screen
    .queryAllByTestId(/^supplier-gr-row-/)
    .map((row) => String(row.getAttribute('data-testid')).replace('supplier-gr-row-', ''));

/** The search box, by its accessible name. */
const searchBox = () => screen.getByRole('textbox', { name: i18n.t('fc.gr.search.placeholder') });

/**
 * The ids of this supplier's receipts on a PO, from the seeded store the page
 * reads.
 * @param {string} poNumber
 */
const goodsReceiptsOnPo = (poNumber) =>
  goodsReceiptStore
    .all()
    .filter((g) => g.supplierId === SUPPLIER.supplierId && g.poNumber === poNumber)
    .map((g) => g.id)
    .sort();

const renderPage = async () => {
  renderWithProviders(<SupplierGoodsReceipts />, { identity: SUPPLIER });
  await screen.findByTestId('supplier-gr-row-gr-015');
};

describe('BL-472 — supplier Goods receipts search', () => {
  it('AC-1 — typing a full GR number shows only that receipt', async () => {
    await renderPage();
    expect(rowIds().length).toBeGreaterThan(1);

    // Case does not matter, and spaces around the text are ignored.
    fireEvent.change(searchBox(), { target: { value: '  gr-2026-015  ' } });
    expect(rowIds()).toEqual(['gr-015']);

    // Part of a number is enough.
    fireEvent.change(searchBox(), { target: { value: '2026-015' } });
    expect(rowIds()).toEqual(['gr-015']);
  });

  it('AC-2 — typing a PO number shows every receipt of that PO and no other', async () => {
    await renderPage();
    const expected = goodsReceiptsOnPo('PO-2025-00108');
    expect(expected.length).toBeGreaterThan(1);

    fireEvent.change(searchBox(), { target: { value: 'PO-2025-00108' } });
    expect(rowIds().sort()).toEqual(expected);
  });

  it('AC-3 — with "Awaiting your answer" on, a search never shows a receipt that is already answered', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('radio', { name: /Awaiting your answer/ }));
    // gr-015 awaits the supplier's answer; gr-016 shares its PO but is answered.
    expect(rowIds()).toContain('gr-015');
    expect(rowIds()).not.toContain('gr-016');

    fireEvent.change(searchBox(), { target: { value: 'PO-2026-00125' } });
    expect(rowIds()).toEqual(['gr-015']);

    fireEvent.change(searchBox(), { target: { value: 'GR-2026-016' } });
    expect(rowIds()).toEqual([]);
  });

  it('AC-4 — a search with no match shows the no-match text, and clearing brings all rows back', async () => {
    await renderPage();
    const before = rowIds();
    expect(before.length).toBeGreaterThan(1);

    fireEvent.change(searchBox(), { target: { value: 'NO-SUCH-RECEIPT-999' } });
    expect(rowIds()).toEqual([]);
    expect(screen.getByText(i18n.t('goodsReceipt.table.empty'))).toBeInTheDocument();
    expect(searchBox()).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('ui.clearSearch') }));
    expect(rowIds().sort()).toEqual([...before].sort());
    expect(screen.queryByText(i18n.t('goodsReceipt.table.empty'))).toBeNull();
  });

  it('AC-5 — the count on the chip and the warning banner do not change while the user searches', async () => {
    await renderPage();
    const chip = () => screen.getByRole('radio', { name: /Awaiting your answer/ }).textContent;
    const banner = () => screen.getByTestId('supplier-gr-discrepancy-banner').textContent;
    const chipBefore = chip();
    const bannerBefore = banner();
    expect(bannerBefore).toBeTruthy();
    expect(chipBefore).toMatch(/\d/);

    fireEvent.change(searchBox(), { target: { value: 'GR-2026-002' } });
    expect(chip()).toBe(chipBefore);
    expect(banner()).toBe(bannerBefore);

    fireEvent.change(searchBox(), { target: { value: 'NO-SUCH-RECEIPT-999' } });
    expect(chip()).toBe(chipBefore);
    expect(banner()).toBe(bannerBefore);
  });

  it('AC-6 — a receipt panel that is open stays open while the user types', async () => {
    await renderPage();
    const row = screen.getByTestId('supplier-gr-row-gr-015');
    fireEvent.click(within(row).getByRole('button'));

    const panel = await screen.findByRole('dialog');
    expect(within(panel).getByText('Goods receipt GR-2026-015')).toBeInTheDocument();

    fireEvent.change(searchBox(), { target: { value: 'GR-2026-002' } });
    expect(rowIds()).toEqual(['gr-002']);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).getByText('Goods receipt GR-2026-015')
    ).toBeInTheDocument();
  });

  it('search — an ASN number finds its receipt, and receipts with no ASN do not break the search', async () => {
    await renderPage();
    expect(rowIds()).toContain('gr-018'); // a receipt without an ASN

    fireEvent.change(searchBox(), { target: { value: 'asn-2025-00415' } });
    expect(rowIds()).toEqual(['gr-015']);

    fireEvent.change(searchBox(), { target: { value: 'gr-2026-018' } });
    expect(rowIds()).toEqual(['gr-018']);
  });

  it('search — a receipt with no asnNumber does not break the search', async () => {
    goodsReceiptStore.update('gr-015', (g) => {
      const next = { ...g };
      delete next.asnNumber;
      return next;
    });
    await renderPage();

    fireEvent.change(searchBox(), { target: { value: 'po-2026-00125' } });
    expect(rowIds().sort()).toEqual(['gr-015', 'gr-016']);
  });
});
