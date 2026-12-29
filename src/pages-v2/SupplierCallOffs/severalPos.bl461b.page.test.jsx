// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the supplier side shows the lines with their PO numbers,
// and shipping a call-off with lines on several POs is blocked with a clear
// text (the ASN for it comes in task 13C).
// ────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { withCallOffLines } from '@services/transitions/callOffLines';
import SupplierCallOffs from './index';
/** @import { CallOff } from '@services/data/types' */

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

const confirmedTwoLine = () => {
  const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
  return withCallOffLines(
    {
      ...seed,
      id: 'co-supmulti',
      callOffNumber: 'CO-2026-9300',
      status: /** @type {const} */ ('Confirmed'),
      needDate: '2026-09-25',
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 2000, date: '2026-09-25' }],
        confirmedAt: '2026-08-30T00:00:00.000Z',
        approval: /** @type {const} */ ('auto')
      },
      dispatches: []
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

describe('the supplier side shows the lines with their PO numbers', () => {
  it('a 2-line call-off shows both PO numbers on the row and each line in the panel', async () => {
    callOffStore.add(confirmedTwoLine());
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs'
    });
    const row = await screen.findByTestId('supplier-calloff-row-co-supmulti');
    expect(row).toHaveTextContent('PO-2025-00107');
    expect(row).toHaveTextContent('PO-2026-00124');
    fireEvent.click(within(row).getByRole('button', { name: /View/ }));
    const lines = await panel().findByTestId('supplier-calloff-lines');
    expect(lines).toHaveTextContent('PO-2025-00107');
    expect(lines).toHaveTextContent('PO-2026-00124');
    expect(lines).toHaveTextContent('1,200');
    expect(lines).toHaveTextContent('800');
  });
});

describe('shipping a call-off with lines on several POs is blocked with a clear text', () => {
  it('the mark-as-shipped step says it cannot be shipped yet and shows no button', async () => {
    callOffStore.add(confirmedTwoLine());
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs'
    });
    const row = await screen.findByTestId('supplier-calloff-row-co-supmulti');
    fireEvent.click(within(row).getByRole('button', { name: /View/ }));
    const note = await panel().findByTestId('supplier-calloff-dispatch-multi-po');
    expect(note).toHaveTextContent(/several POs/);
    expect(note).toHaveTextContent('PO-2025-00107');
    expect(note).toHaveTextContent('PO-2026-00124');
    expect(panel().queryByTestId('calloff-mark-shipped')).toBeNull();
  });
});
