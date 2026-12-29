// ─────────────────────────────────────────────────────────────────────────────
// BL-473 — PTI's Purchase orders search (List view) reads the supplier's
// approved trade name, and every search that worked there before still works.
//   AC-6  a trade name shows exactly the orders with that material, bound to
//         its own supplier; PO, supplier, code and description still work
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { materialNameStore } from '@services/data/mock/stores/materialNameStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { NO_PERSON } from '@context/noPerson';
import BuyerOrders from './index';

const CODE = 'PK-PETB-8801';
// Part of the material name "PET Bottle 200ml Frosted — Wardah Series".
const NAME_PART = 'rost';

const allPos = () => purchaseOrderStore.all();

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
  purchaseOrderStore.reset();
  materialNameStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  callOffStore.reset();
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
  screen.getByRole('textbox', { name: i18n.t('buyerOrders.search.placeholder') });

/** The worklist table (the one whose header starts "PO #"). */
const ordersTable = () => {
  const head = screen.getByRole('columnheader', { name: i18n.t('buyerOrders.table.col.po') });
  return /** @type {HTMLTableElement} */ (head.closest('table'));
};

/** The ids of the orders in the table, from the PO number each row shows. */
const shownPoIds = () =>
  Array.from(ordersTable().querySelectorAll('tbody tr'))
    .map((row) => {
      const text = row.textContent ?? '';
      return allPos().find((p) => text.includes(p.poNumber))?.id;
    })
    .filter((id) => id !== undefined)
    .sort();

const renderPage = async () => {
  renderWithProviders(<BuyerOrders />, { route: '/buyer/orders?view=list' });
  await screen.findByText('PO-2026-00121');
};

/** The search PTI's worklist had before BL-473: PO, supplier, code, description. */
const legacyMatches = (/** @type {string} */ query) => {
  const q = query.toLowerCase();
  return allPos()
    .filter((po) => {
      const matMatch = po.lineItems.some(
        (li) =>
          li.materialCode.toLowerCase().includes(q) || li.description.toLowerCase().includes(q)
      );
      const hay = `${po.poNumber} ${po.supplierName}`.toLowerCase();
      return hay.includes(q) || matMatch;
    })
    .map((po) => po.id)
    .sort();
};

describe('BL-473 — PTI Purchase orders search', () => {
  it('AC-6 — a trade name shows exactly the orders with that material, for that supplier only', async () => {
    approveBottleName();
    await renderPage();

    const expected = allPos()
      .filter(
        (po) => po.supplierId === 'sup-007' && po.lineItems.some((li) => li.materialCode === CODE)
      )
      .map((po) => po.id)
      .sort();
    expect(expected.length).toBeGreaterThan(0);

    fireEvent.change(searchBox(), { target: { value: 'bottleone 500' } });
    await waitFor(() => expect(shownPoIds()).toEqual(expected));

    // Another supplier's approved trade name (sup-005 · RM-EMUL-3310) finds no order.
    expect(
      allPos().some((po) => po.lineItems.some((li) => li.materialCode === 'RM-EMUL-3310'))
    ).toBe(false);
    fireEvent.change(searchBox(), { target: { value: 'oleomul' } });
    await waitFor(() => expect(shownPoIds()).toEqual([]));
  });

  it('AC-6 — every search that worked before still works: PO number, supplier, material code, description', async () => {
    await renderPage();
    const queries = ['PO-2026-00121', 'PT Sample Packaging Indonesia', CODE, NAME_PART];
    for (const q of queries) {
      const expected = legacyMatches(q);
      expect(expected.length).toBeGreaterThan(0);
      fireEvent.change(searchBox(), { target: { value: q } });
      expect(shownPoIds()).toEqual(expected);
    }
  });
});
