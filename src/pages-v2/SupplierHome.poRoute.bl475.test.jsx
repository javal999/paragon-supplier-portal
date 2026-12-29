// ─────────────────────────────────────────────────────────────────────────────
// BL-475 AC-1 — the supplier's Home tasks split by route: a confirmed
// callOffs PO is a "Go to call-offs" row, not a "create the ASN" row.
// ─────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { POStatus } from '@services/data/types';
import SupplierHome from './SupplierHome';

/** @param {string} id @param {import('@services/data/types').PoDocumentType} documentType */
const typeOf = (id, documentType) =>
  purchaseOrderStore.update(id, (p) => ({ ...p, documentType, deliveryRoute: undefined }));

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
});

/** @param {HTMLElement} el */
const leadingCount = (el) => Number((el.textContent ?? '').match(/^\s*(\d+)/)?.[1] ?? NaN);

describe('AC-1 — the supplier Home tasks for a callOffs PO', () => {
  it('offers Go to call-offs for the two callOffs POs and counts only the single PO under Create ASN', async () => {
    typeOf('po-007', 'mrp');
    typeOf('po-024', 'directMaterial');
    typeOf('po-027', 'capex');
    // Keep only these three confirmed sup-007 POs: the seeded scenario and
    // walkthrough orders are closed for this spec.
    for (const po of [...purchaseOrderStore.all()]) {
      if (
        po.supplierId === 'sup-007' &&
        po.status === POStatus.CONFIRMED &&
        !['po-007', 'po-024', 'po-027'].includes(po.id)
      ) {
        purchaseOrderStore.update(po.id, (p) => ({ ...p, status: POStatus.CLOSED }));
      }
    }
    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    const createAsn = await screen.findByTestId('home-task-create-asn', {}, { timeout: 8000 });
    expect(leadingCount(createAsn)).toBe(1);
    const goToCallOffs = await screen.findByTestId(
      'home-task-go-to-calloffs',
      {},
      { timeout: 8000 }
    );
    expect(goToCallOffs).toHaveTextContent('Go to call-offs');
    expect(leadingCount(goToCallOffs)).toBe(2);
  });
});
