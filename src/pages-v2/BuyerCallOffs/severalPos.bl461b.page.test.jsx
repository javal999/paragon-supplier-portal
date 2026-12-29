// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the buyer Call-offs page: a call-off for a quantity
// larger than one PO line's remainder spreads over open PO lines (AC-2), shows
// the missing quantity and the new PO quantity from ROP Order (AC-2, AC-9,
// AC-13), creates nothing with no open PO line, and shows the lines with their
// PO numbers.
// ────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { umbrellaRemaining } from '@services/transitions/callOffRules';
import { withCallOffLines } from '@services/transitions/callOffLines';
import { qty } from '../callOffs/callOffDisplay';
import { allDemandAnticipation } from '@services/data/mock/demandAnticipationReadModel';
import BuyerCallOffs from './index';
/** @import { CallOff, PurchaseOrder } from '@services/data/types' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const ROUTE = '/buyer/call-offs?tab=all';

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

/** @param {string} poId @param {string} lineId @param {number} remaining */
const setRemaining = (poId, lineId, remaining) => {
  const po = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(poId));
  const line = po.lineItems.find((l) => l.id === lineId);
  if (!line) throw new Error(`fixture ${poId}/${lineId}`);
  const released = Number(umbrellaRemaining(line, callOffStore.all()).releasedQty);
  purchaseOrderStore.update(poId, (p) => ({
    ...p,
    lineItems: p.lineItems.map((l) =>
      l.id === lineId ? { ...l, quantity: released + remaining } : l
    )
  }));
};

beforeEach(async () => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

/** @param {string} poId @param {string} lineId @param {string} quantity */
const openNewCallOff = async (poId, lineId, quantity) => {
  renderWithProviders(<BuyerCallOffs />, { identity: PLANNER, route: ROUTE });
  const section = await screen.findByTestId(`calloff-umbrella-${poId}-${lineId}`);
  fireEvent.click(within(section).getByRole('button', { name: 'New call-off' }));
  fireEvent.change(panel().getByLabelText('Quantity (PCS)'), { target: { value: quantity } });
};

// sup-012 × PK-PETB-8801: PO-2026-01932 (po-s2-12) is the only open PO line;
// its Demand anticipation PR quantity is 8,105 on the sample data.
const PO_ID = 'po-s2-12';
const LINE_ID = 'li-po-s2-12';
const PO_NO = 'PO-2026-01932';

describe('AC-2 — 1,200 left on the only PO: 1 line for 1,200, 800 not covered, new PO from ROP Order', () => {
  it('AC-2: a call-off of 2,000 makes 1 line for 1,200, says 800 is not covered and shows the ROP Order figure, not 800', async () => {
    setRemaining(PO_ID, LINE_ID, 1200);
    await openNewCallOff(PO_ID, LINE_ID, '2000');
    const lines = panel().getByTestId('calloff-new-lines');
    expect(lines).toHaveTextContent(PO_NO);
    expect(lines).toHaveTextContent(qty(1200));
    expect(panel().getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 800'
    );
    const da = allDemandAnticipation().find(
      (r) => r.supplierId === 'sup-012' && r.materialCode === 'PK-PETB-8801'
    );
    if (!da) throw new Error('fixture DA row');
    expect(da.plan.pr).not.toBe(800);
    expect(panel().getByTestId('calloff-new-po-qty')).toHaveTextContent(
      `New PO needed: ${qty(da.plan.pr)}`
    );

    fireEvent.click(panel().getByRole('button', { name: 'Release to supplier' }));
    await waitFor(() => {
      const made = callOffStore
        .all()
        .find((c) => c.status === 'Awaiting Confirmation' && c.poId === PO_ID);
      expect(made).toBeTruthy();
    });
    const made = /** @type {CallOff} */ (
      callOffStore.all().find((c) => c.status === 'Awaiting Confirmation' && c.poId === PO_ID)
    );
    expect(made.quantity).toBe(1200);
    expect(made.lines).toEqual([
      {
        poId: PO_ID,
        poNumber: PO_NO,
        poLineId: LINE_ID,
        materialCode: 'PK-PETB-8801',
        quantity: 1200
      }
    ]);
  });
});

describe('AC-9 — no open PO line: no call-off is created by the form', () => {
  it('AC-9: with no open quantity left, the form says what is not covered and shows the new PO, and creates nothing', async () => {
    setRemaining(PO_ID, LINE_ID, 0);
    const before = callOffStore.all().length;
    await openNewCallOff(PO_ID, LINE_ID, '500');
    expect(panel().getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 500'
    );
    const da = allDemandAnticipation().find(
      (r) => r.supplierId === 'sup-012' && r.materialCode === 'PK-PETB-8801'
    );
    if (!da) throw new Error('fixture DA row');
    expect(panel().getByTestId('calloff-new-po-qty')).toHaveTextContent(
      `New PO needed: ${qty(da.plan.pr)}`
    );
    expect(panel().getByRole('button', { name: 'Save as draft' })).toBeDisabled();
    expect(panel().getByRole('button', { name: 'Release to supplier' })).toBeDisabled();
    expect(callOffStore.all()).toHaveLength(before);
  });
});

describe('AC-13 — the form shows the same quantity as Demand anticipation', () => {
  it('AC-13: for the same supplier and material the form and Demand anticipation show the same PR quantity', async () => {
    await openNewCallOff(PO_ID, LINE_ID, '25000');
    const da = allDemandAnticipation().find(
      (r) => r.supplierId === 'sup-012' && r.materialCode === 'PK-PETB-8801'
    );
    if (!da) throw new Error('fixture DA row');
    expect(panel().getByTestId('calloff-new-po-qty')).toHaveTextContent(
      `New PO needed: ${qty(da.plan.pr)}`
    );
    expect(panel().getByTestId('calloff-new-po-link').getAttribute('href')).toBe(
      '/buyer/demand-anticipation?supplier=sup-012&material=PK-PETB-8801'
    );
  });
});

describe('the panel shows the lines with their PO numbers', () => {
  it('a 2-line call-off shows both PO numbers and each line quantity; a 1-line call-off looks as before', async () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    /** @type {CallOff} */
    const multi = withCallOffLines(
      {
        ...seed,
        id: 'co-multi7',
        callOffNumber: 'CO-2026-9007',
        status: /** @type {const} */ ('Confirmed'),
        needDate: '2026-09-25'
      },
      [
        {
          poId: 'po-007',
          poNumber: 'PO-2025-00107',
          poLineId: 'li-007a',
          materialCode: 'PK-PETB-8801',
          quantity: 1200
        },
        {
          poId: 'po-024',
          poNumber: 'PO-2026-00124',
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8801',
          quantity: 800
        }
      ]
    );
    callOffStore.add(multi);
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER, route: ROUTE });
    const rows = await screen.findAllByTestId('calloff-row-co-multi7');
    fireEvent.click(within(rows[0]).getByRole('button', { name: /View/ }));
    const lines = await panel().findByTestId('calloff-lines');
    expect(lines).toHaveTextContent('PO-2025-00107');
    expect(lines).toHaveTextContent('PO-2026-00124');
    expect(lines).toHaveTextContent(qty(1200));
    expect(lines).toHaveTextContent(qty(800));
    // The quantity shown is the call-off's total.
    expect(panel().getByText('2,000 PCS')).toBeInTheDocument();
  });

  it('a single-line call-off has no lines block (it looks as today)', async () => {
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER, route: ROUTE });
    const row = await screen.findByTestId('calloff-row-co-0006');
    fireEvent.click(within(row).getByRole('button', { name: /View/ }));
    expect(panel().queryByTestId('calloff-lines')).toBeNull();
    expect(panel().getByText('PO-2025-00107')).toBeInTheDocument();
  });
});
