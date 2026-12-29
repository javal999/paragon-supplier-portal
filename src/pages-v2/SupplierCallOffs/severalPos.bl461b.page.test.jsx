// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the supplier side shows the lines with their PO numbers.
// BL-462c (task 13C) — shipping a call-off with lines on several POs is no
// longer blocked: "Mark as shipped" opens its draft ASN with the PO of each
// line (the old rule was a block notice and no button).
// ────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { withCallOffLines } from '@services/transitions/callOffLines';
/** @import { ASN, CallOff, QueryScope } from '@services/data/types' */
import SupplierCallOffs from './index';

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

/** @type {QueryScope} */
const supScope = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
};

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

/** Batch data for both delivery lines of co-supmulti (PO A and PO B). */
const seedBatch = async () => {
  const res = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: 'co-supmulti',
    payload: {
      deliveryId: 'd1',
      batches: [
        {
          poId: 'po-007',
          poLineId: 'li-007a',
          materialCode: 'PK-PETB-8801',
          batchNumber: 'LOT-A',
          manufacturingDate: '2026-08-10',
          quantity: 1200
        },
        {
          poId: 'po-024',
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8801',
          batchNumber: 'LOT-B',
          manufacturingDate: '2026-08-10',
          quantity: 800
        }
      ]
    }
  });
  expect(res.status, res.reason).toBe('done');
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

describe('shipping a call-off with lines on several POs uses one ASN (BL-462c)', () => {
  it('the mark-as-shipped step is offered, and Mark as shipped opens a draft ASN with each line’s PO', async () => {
    callOffStore.add(confirmedTwoLine());
    await seedBatch();
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs'
    });
    const row = await screen.findByTestId('supplier-calloff-row-co-supmulti');
    fireEvent.click(within(row).getByRole('button', { name: /View/ }));
    expect(panel().queryByTestId('supplier-calloff-dispatch-multi-po')).toBeNull();
    const mark = await panel().findByTestId('calloff-mark-shipped');
    fireEvent.click(mark);

    await waitFor(() => {
      expect(
        asnStore.all().some((a) => a.callOffId === 'co-supmulti' && a.status === 'Draft')
      ).toBe(true);
    });
    const draft = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === 'co-supmulti' && a.status === 'Draft')
    );
    expect(draft.poReference).toBe('PO-2025-00107');
    expect(draft.lineItems.map((l) => [l.poReference, l.shippedQty, l.lotNumber])).toEqual([
      ['PO-2025-00107', 1200, 'LOT-A'],
      ['PO-2026-00124', 800, 'LOT-B']
    ]);
  });
});
