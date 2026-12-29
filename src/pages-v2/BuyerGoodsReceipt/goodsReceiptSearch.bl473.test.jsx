// ─────────────────────────────────────────────────────────────────────────────
// BL-473 — search by item on PTI's Goods receipts page: the existing search
// box also finds a material code, part of its name, or the supplier's trade
// name, for that supplier's material only.
//   AC-1  a material code shows exactly the receipts with that material, and
//         the row says which item matched
//   AC-2  part of a material name gives the same result as its code
//   AC-3  GR, ASN, PO and supplier searches still work
//   AC-4  a trade name matches only its own supplier's receipts and says so
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders } from '@test/test-utils';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { materialNameStore } from '@services/data/mock/stores/materialNameStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { NO_PERSON } from '@context/noPerson';
import BuyerGoodsReceipt from './index';

const CODE = 'PK-PETB-8801';
const DESCRIPTION = 'PET Bottle 200ml Frosted — Wardah Series';
// Part of the material name above; appears in no other description.
const NAME_PART = 'rost';

const allGrs = () => goodsReceiptStore.all();

const grsWithCode = () =>
  allGrs()
    .filter((g) => g.inspectionResults.some((li) => li.materialCode === CODE))
    .map((g) => g.id)
    .sort();

const grsWithNamePart = () =>
  allGrs()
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

const searchBox = () =>
  screen.getByRole('textbox', { name: i18n.t('goodsReceipt.search.placeholder') });

/** The receipts table (the one whose header starts "GR / Refs"). */
const receiptsTable = () => {
  const head = screen.getByRole('columnheader', { name: i18n.t('goodsReceipt.table.col.grRefs') });
  return /** @type {HTMLTableElement} */ (head.closest('table'));
};

/** The ids of the receipts in the table, from the GR numbers each row shows. */
const shownGrIds = () =>
  Array.from(receiptsTable().querySelectorAll('tbody tr'))
    .map((row) => {
      const text = row.textContent ?? '';
      return allGrs().find((g) => text.includes(g.grNumber))?.id;
    })
    .filter((id) => id !== undefined)
    .sort();

const renderPage = async () => {
  renderWithProviders(<BuyerGoodsReceipt />);
  await screen.findByText('GR-2026-015');
};

describe('BL-473 — PTI Goods receipts search by item', () => {
  it('AC-1 — a material code shows exactly the receipts with that material, and the row names the item', async () => {
    await renderPage();
    const expected = grsWithCode();
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(allGrs().length);

    fireEvent.change(searchBox(), { target: { value: CODE } });
    expect(shownGrIds()).toEqual(expected);

    const note = screen.getByTestId(`buyer-gr-match-${expected[0]}`);
    expect(note.textContent).toContain(CODE);
    expect(note.textContent).toContain(DESCRIPTION);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.code'));
    expect(screen.getAllByTestId(/^buyer-gr-match-/).length).toBe(expected.length);
  });

  it('AC-2 — part of a material name gives the same result as its code', async () => {
    await renderPage();
    const byCode = grsWithCode();
    expect(byCode.length).toBeGreaterThan(0);
    expect(grsWithNamePart()).toEqual(byCode);

    fireEvent.change(searchBox(), { target: { value: NAME_PART } });
    expect(shownGrIds()).toEqual(byCode);
    const note = screen.getByTestId(`buyer-gr-match-${byCode[0]}`);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.description'));
  });

  it('AC-3 — GR, ASN, PO and supplier searches still work', async () => {
    await renderPage();
    const expectedFor = (/** @type {string} */ q) =>
      allGrs()
        .filter((g) =>
          [g.grNumber, g.asnNumber ?? '', g.poNumber, g.supplierName].some((v) =>
            v.toLowerCase().includes(q.toLowerCase())
          )
        )
        .map((g) => g.id)
        .sort();
    const queries = [
      'GR-2026-015',
      'ASN-2025-00415',
      'PO-2025-00107',
      'PT Sample Packaging Indonesia'
    ];
    for (const q of queries) {
      const expected = expectedFor(q);
      expect(expected.length).toBeGreaterThan(0);
      fireEvent.change(searchBox(), { target: { value: q } });
      expect(shownGrIds()).toEqual(expected);
    }
    fireEvent.change(searchBox(), { target: { value: 'GR-2026-015' } });
    expect(screen.queryByTestId('buyer-gr-match-gr-015')).toBeNull();
  });

  it('AC-4 — a trade name matches that supplier’s receipts only and says so', async () => {
    approveBottleName();
    await renderPage();

    const expected = allGrs()
      .filter(
        (g) =>
          g.supplierId === 'sup-007' && g.inspectionResults.some((li) => li.materialCode === CODE)
      )
      .map((g) => g.id)
      .sort();
    expect(expected.length).toBeGreaterThan(0);
    expect(expected).toEqual(grsWithCode());

    fireEvent.change(searchBox(), { target: { value: 'bottleone' } });
    await waitFor(() => expect(shownGrIds()).toEqual(expected));
    for (const id of expected) {
      const note = screen.getByTestId(`buyer-gr-match-${id}`);
      expect(note.textContent).toContain(
        `matched trade name 'BottleOne 500 (test)' (PT Sample Packaging Indonesia)`
      );
    }

    // Another supplier's approved trade name (sup-005 · RM-EMUL-3310) finds nothing here.
    fireEvent.change(searchBox(), { target: { value: 'oleomul' } });
    expect(shownGrIds()).toEqual([]);
  });
});
