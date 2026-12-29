// ─────────────────────────────────────────────────────────────────────────────
// BL-475 AC-2 — "Go to call-offs" opens the supplier's Call-offs page with only
// that PO's call-offs.
// ─────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import SupplierCallOffs from './index';

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
});

describe('AC-2 — the Call-offs page filtered to one PO', () => {
  it('lists only that PO’s call-offs and says which order it is filtered to', async () => {
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs?po=po-007&from=po'
    });
    expect(await screen.findByTestId('supplier-calloff-row-co-0001')).toBeInTheDocument();
    expect(screen.getByTestId('supplier-calloff-row-co-0006')).toBeInTheDocument();
    // another PO's confirmed call-off (po-024) is not listed
    expect(screen.queryByTestId('supplier-calloff-row-co-0014')).toBeNull();
    expect(screen.getByTestId('po-filter-statement')).toHaveTextContent('PO-2025-00107');
  });
});
