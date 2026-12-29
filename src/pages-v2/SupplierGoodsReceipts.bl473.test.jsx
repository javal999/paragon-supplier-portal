// ─────────────────────────────────────────────────────────────────────────────
// BL-473 — the supplier's Goods receipts search (BL-472) also finds items:
// the one search box finds GR, PO, ASN — and a material code, part of its
// name, or the supplier's own trade name.
//   AC-1  a material code shows exactly the receipts with that material, and
//         the row says which item matched
//   AC-2  part of a material name gives the same result as its code
//   AC-3  GR, PO and ASN numbers still find their receipts
//   AC-4  a supplier never finds another supplier's trade name or document
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { materialNameStore } from '@services/data/mock/stores/materialNameStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { NO_PERSON } from '@context/noPerson';
import SupplierGoodsReceipts from './SupplierGoodsReceipts';

const CODE = 'PK-PETB-8801';
const DESCRIPTION = 'PET Bottle 200ml Frosted — Wardah Series';
// Part of the material name above; appears in no other description.
const NAME_PART = 'rost';

const myGrs = () => goodsReceiptStore.all().filter((g) => g.supplierId === SUPPLIER.supplierId);

const grsWithCode = () =>
  myGrs()
    .filter((g) => g.inspectionResults.some((li) => li.materialCode === CODE))
    .map((g) => g.id)
    .sort();

const grsWithNamePart = () =>
  myGrs()
    .filter((g) =>
      g.inspectionResults.some((li) => li.description.toLowerCase().includes(NAME_PART))
    )
    .map((g) => g.id)
    .sort();

/** An approved trade name for sup-007's PK-PETB-8801. */
const approveBottleName = () => {
  const row = materialNameStore.insert({
    supplierId: 'sup-007',
    materialCode: CODE,
    tradeName: 'BottleOne 500 (test)',
    state: 'Awaiting approval',
    submittedBy: NO_PERSON,
    submittedAt: '2026-09-20T02:00:00.000Z'
  });
  materialNameStore.decide(row.id, 'Approved', {
    decidedBy: NO_PERSON,
    decidedAt: '2026-09-21T02:00:00.000Z'
  });
};

const resetStores = () => {
  goodsReceiptStore.reset();
  materialNameStore.reset();
  asnStore.reset();
};

beforeEach(() => {
  resetStores();
  i18n.changeLanguage('en');
});

afterEach(async () => {
  resetStores();
  await i18n.changeLanguage('en');
});

const searchBox = () => screen.getByRole('textbox', { name: i18n.t('fc.gr.search.placeholder') });

const rowIds = () =>
  screen
    .queryAllByTestId(/^supplier-gr-row-/)
    .map((row) => String(row.getAttribute('data-testid')).replace('supplier-gr-row-', ''));

const renderPage = async () => {
  renderWithProviders(<SupplierGoodsReceipts />, { identity: SUPPLIER });
  await screen.findByTestId('supplier-gr-row-gr-015');
};

describe('BL-473 — supplier Goods receipts search by item', () => {
  it('AC-1 — a material code shows exactly the receipts with that material, and the row names the item', async () => {
    await renderPage();
    const expected = grsWithCode();
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(myGrs().length);

    fireEvent.change(searchBox(), { target: { value: CODE } });
    expect(rowIds().sort()).toEqual(expected);

    const note = screen.getByTestId(`supplier-gr-match-${expected[0]}`);
    expect(note.textContent).toContain(CODE);
    expect(note.textContent).toContain(DESCRIPTION);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.code'));
    expect(screen.getAllByTestId(/^supplier-gr-match-/).length).toBe(expected.length);
  });

  it('AC-2 — part of a material name gives the same result as its code', async () => {
    await renderPage();
    const byCode = grsWithCode();
    expect(byCode.length).toBeGreaterThan(0);
    expect(grsWithNamePart()).toEqual(byCode);

    fireEvent.change(searchBox(), { target: { value: NAME_PART } });
    expect(rowIds().sort()).toEqual(byCode);
    const note = screen.getByTestId(`supplier-gr-match-${byCode[0]}`);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.description'));
  });

  it('AC-3 — GR, PO and ASN numbers still find their receipts', async () => {
    await renderPage();

    fireEvent.change(searchBox(), { target: { value: 'GR-2026-015' } });
    expect(rowIds()).toEqual(['gr-015']);
    expect(screen.queryByTestId('supplier-gr-match-gr-015')).toBeNull();

    const onPo = myGrs()
      .filter((g) => g.poNumber === 'PO-2026-00125')
      .map((g) => g.id)
      .sort();
    expect(onPo.length).toBeGreaterThan(1);
    fireEvent.change(searchBox(), { target: { value: 'PO-2026-00125' } });
    expect(rowIds().sort()).toEqual(onPo);

    fireEvent.change(searchBox(), { target: { value: 'asn-2025-00415' } });
    expect(rowIds()).toEqual(['gr-015']);
  });

  it('AC-4 — a supplier searches its own trade name and never another supplier’s, nor another supplier’s receipt', async () => {
    approveBottleName();
    await renderPage();
    const before = rowIds().sort();
    expect(before.length).toBeGreaterThan(0);

    fireEvent.change(searchBox(), { target: { value: 'bottleone' } });
    await waitFor(() => expect(rowIds().sort()).toEqual(grsWithCode()));
    for (const note of screen.getAllByTestId(/^supplier-gr-match-/))
      expect(note.textContent).toContain(`matched your trade name 'BottleOne 500 (test)'`);

    // Another supplier's approved trade name (sup-005 · RM-EMUL-3310).
    fireEvent.change(searchBox(), { target: { value: 'oleomul' } });
    expect(rowIds()).toEqual([]);

    // Another supplier's receipt number.
    const other = goodsReceiptStore.all().find((g) => g.supplierId !== SUPPLIER.supplierId);
    expect(other).toBeTruthy();
    fireEvent.change(searchBox(), { target: { value: other?.grNumber ?? '' } });
    expect(rowIds()).toEqual([]);

    fireEvent.change(searchBox(), { target: { value: '' } });
    expect(rowIds().sort()).toEqual(before);
  });
});
