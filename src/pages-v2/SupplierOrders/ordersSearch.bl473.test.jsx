// ─────────────────────────────────────────────────────────────────────────────
// BL-473 — search by item on the supplier's Purchase orders (List view), with
// one box that finds a PO number and its items.
//   AC-1  a material code shows exactly the POs with that material, and the
//         row says which item matched
//   AC-2  part of a material name gives the same result as its code
//   AC-3  a PO number and the supplier's own trade name find their orders
//   AC-4  a supplier never finds another supplier's trade name or document
//   AC-5  a ticked order the search hides is no longer ticked; a visible
//         ticked order still confirms
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { materialNameStore } from '@services/data/mock/stores/materialNameStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { commandAuditSink } from '@services/data/mock/MockCommandService';
import { NO_PERSON } from '@context/noPerson';
import { POStatus } from '@services/data/types';
import { ordersNow } from '../orders/PoCollaboration';
import { poBulkEligible } from './bulkConfirm';
import SupplierOrders from './index';

const CODE = 'PK-PETB-8801';
const DESCRIPTION = 'PET Bottle 200ml Frosted — Wardah Series';
// Part of the material name above; appears in no other description.
const NAME_PART = 'rost';

const myPos = () => purchaseOrderStore.all().filter((p) => p.supplierId === SUPPLIER.supplierId);

const idsOf = (/** @type {readonly { id: string }[]} */ rows) => rows.map((p) => p.id).sort();

const posWithCode = () =>
  idsOf(myPos().filter((p) => p.lineItems.some((li) => li.materialCode === CODE)));

const posWithNamePart = () =>
  idsOf(
    myPos().filter((p) =>
      p.lineItems.some((li) => li.description.toLowerCase().includes(NAME_PART))
    )
  );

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
  callOffStore.reset();
  goodsReceiptStore.reset();
  commandAuditSink.clear();
};

beforeEach(() => {
  resetStores();
  i18n.changeLanguage('en');
});

afterEach(async () => {
  resetStores();
  await i18n.changeLanguage('en');
});

const searchBox = () => within(screen.getByTestId('supplier-orders-search')).getByRole('textbox');

/** Exactly the supplier's orders named by `expectedIds` are on screen. */
const expectOnlyOrders = (/** @type {readonly string[]} */ expectedIds) => {
  const expected = new Set(expectedIds);
  for (const po of myPos()) {
    const seen = screen.queryAllByText(po.poNumber).length > 0;
    if (expected.has(po.id)) expect(seen, `${po.poNumber} should show`).toBe(true);
    else expect(seen, `${po.poNumber} should be hidden`).toBe(false);
  }
};

const renderList = async () => {
  renderWithProviders(<SupplierOrders />, {
    identity: SUPPLIER,
    route: '/supplier/orders?view=list'
  });
  await screen.findByText('PO-2026-00121');
  return searchBox;
};

describe('BL-473 — supplier Purchase orders search', () => {
  it('AC-1 — a material code shows exactly the orders with that material, and the row names the item', async () => {
    await renderList();
    const expected = posWithCode();
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(myPos().length);

    fireEvent.change(searchBox(), { target: { value: CODE } });
    expectOnlyOrders(expected);

    const note = screen.getByTestId(`supplier-order-match-${expected[0]}`);
    expect(note.textContent).toContain(CODE);
    expect(note.textContent).toContain(DESCRIPTION);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.code'));
    expect(screen.getAllByTestId(/^supplier-order-match-/).length).toBe(expected.length);
  });

  it('AC-2 — part of a material name gives the same result as its code', async () => {
    await renderList();
    const byCode = posWithCode();
    const byName = posWithNamePart();
    expect(byCode.length).toBeGreaterThan(0);
    expect(byName).toEqual(byCode);

    fireEvent.change(searchBox(), { target: { value: NAME_PART } });
    expectOnlyOrders(byCode);
    const note = screen.getByTestId(`supplier-order-match-${byCode[0]}`);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.description'));
  });

  it('AC-3 — a PO number and the supplier’s own trade name find their orders', async () => {
    approveBottleName();
    await renderList();

    fireEvent.change(searchBox(), { target: { value: 'PO-2026-00125' } });
    const po = myPos().find((p) => p.poNumber === 'PO-2026-00125');
    expect(po).toBeTruthy();
    expectOnlyOrders([String(po?.id)]);
    // The PO number is in the row itself, so no item note is needed.
    expect(screen.queryByTestId(`supplier-order-match-${po?.id}`)).toBeNull();

    fireEvent.change(searchBox(), { target: { value: 'bottleone' } });
    await waitFor(() =>
      expect(screen.getAllByTestId(/^supplier-order-match-/).length).toBe(posWithCode().length)
    );
    expectOnlyOrders(posWithCode());
    for (const note of screen.getAllByTestId(/^supplier-order-match-/))
      expect(note.textContent).toContain(`matched your trade name 'BottleOne 500 (test)'`);
  });

  it('AC-4 — a supplier never finds another supplier’s trade name or document', async () => {
    await renderList();
    expect(searchBox()).toBeInTheDocument();
    expect(posWithCode().length).toBeGreaterThan(0);

    // Another supplier's approved trade name (sup-005 · RM-EMUL-3310).
    fireEvent.change(searchBox(), { target: { value: 'oleomul' } });
    expectOnlyOrders([]);

    // Another supplier's document number.
    const other = purchaseOrderStore
      .all()
      .find((p) => p.supplierId !== SUPPLIER.supplierId && p.poNumber !== '');
    expect(other).toBeTruthy();
    fireEvent.change(searchBox(), { target: { value: other?.poNumber ?? '' } });
    expectOnlyOrders([]);

    fireEvent.change(searchBox(), { target: { value: '' } });
    expectOnlyOrders(idsOf(myPos()));
  });

  it('AC-5 — a ticked order the search hides is no longer ticked, and a visible ticked order confirms', async () => {
    const nowIso = ordersNow();
    const [first, second] = myPos();
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    for (const po of [first, second]) {
      purchaseOrderStore.update(po.id, (p) => ({
        ...p,
        status: POStatus.SENT,
        orderDate: nowIso,
        responseRequestedAt: undefined,
        response: undefined,
        lineItems: p.lineItems.map((li) => {
          const { valueLimit: _valueLimit, ...rest } = li;
          return rest;
        })
      }));
    }
    const ticked = /** @type {typeof first} */ (
      purchaseOrderStore.all().find((p) => p.id === first.id)
    );
    const hidden = /** @type {typeof first} */ (
      purchaseOrderStore.all().find((p) => p.id === second.id)
    );
    expect(poBulkEligible(ticked, nowIso)).toBe(true);
    expect(poBulkEligible(hidden, nowIso)).toBe(true);

    renderWithProviders(<SupplierOrders />, {
      identity: SUPPLIER,
      route: '/supplier/orders?view=list'
    });
    const bar = await screen.findByTestId('orders-bulk-bar');
    const box = await waitFor(() => {
      const el = /** @type {HTMLInputElement} */ (screen.getByTestId(`po-bulk-tick-${ticked.id}`));
      if (el.disabled) throw new Error('order not tickable yet');
      return el;
    });
    fireEvent.click(box);
    expect(within(bar).getByTestId('orders-bulk-count')).toHaveTextContent('1 selected');

    // The search hides the ticked order: it is no longer ticked, and the bulk
    // bar has nothing to confirm.
    fireEvent.change(searchBox(), { target: { value: hidden.poNumber } });
    expectOnlyOrders([hidden.id]);
    expect(screen.queryByTestId(`po-bulk-tick-${ticked.id}`)).toBeNull();
    expect(within(bar).getByTestId('orders-bulk-count')).toHaveTextContent('0 selected');
    expect(within(bar).getByTestId('orders-bulk-open')).toBeDisabled();

    // Clearing the search brings the order back unticked.
    fireEvent.change(searchBox(), { target: { value: '' } });
    await screen.findByTestId(`po-bulk-tick-${ticked.id}`);
    expect(screen.getByTestId(`po-bulk-tick-${ticked.id}`)).not.toBeChecked();

    // A visible ticked order is still confirmed.
    fireEvent.click(screen.getByTestId(`po-bulk-tick-${ticked.id}`));
    fireEvent.change(searchBox(), { target: { value: ticked.poNumber } });
    expectOnlyOrders([ticked.id]);
    expect(within(bar).getByTestId('orders-bulk-count')).toHaveTextContent('1 selected');
    fireEvent.click(within(bar).getByTestId('orders-bulk-open'));
    const dialog = await screen.findByTestId('bulk-confirm-dialog', {}, { timeout: 8000 });
    fireEvent.click(within(dialog).getByTestId('bulk-confirm-submit'));
    await waitFor(() => expect(purchaseOrderStore.get(ticked.id)?.status).toBe(POStatus.CONFIRMED));
  });
});
