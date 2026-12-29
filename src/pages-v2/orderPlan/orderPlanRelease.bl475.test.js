// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — the draft from What to order skips a one-delivery PO and takes the
// next open PO of route callOffs. AC-10.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { umbrellaLineFor } from './orderPlanRelease';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { allDemandAnticipationWithSupply } from '@services/data/mock/supplyBelowDemandReadModel';
import { supplyGapRows } from '@services/transitions/supplyBelowDemandRules';
import { POStatus } from '@services/data/types';
/** @import { PurchaseOrder } from '@services/data/types' */

beforeEach(() => {
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
});

afterEach(() => {
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
});

/** The oldest open PO of sup-002 × RM-STEAR-7300 becomes single; the next one is mrp. */
const scenario = () => {
  purchaseOrderStore.update('po-016', (p) => ({
    ...p,
    documentType: 'capex',
    deliveryRoute: undefined
  }));
  // A whole-rejected receipt does not finish the single PO, so it stays open.
  goodsReceiptStore.update('gr-005', (g) => ({ ...g, status: 'Rejected' }));
  purchaseOrderStore.update('po-s3-1', (p) => ({
    ...p,
    documentType: 'mrp',
    deliveryRoute: undefined
  }));
};

describe('AC-10 — the draft from What to order uses the next callOffs PO', () => {
  it('umbrellaLineFor skips the oldest single PO and picks the mrp PO', () => {
    scenario();
    const line = umbrellaLineFor(
      /** @type {readonly PurchaseOrder[]} */ (purchaseOrderStore.all()),
      'sup-002',
      'RM-STEAR-7300'
    );
    expect(line?.po.id).toBe('po-s3-1');
  });

  it('umbrellaLineFor returns null when only the single PO is open', () => {
    scenario();
    purchaseOrderStore.update('po-s3-1', (p) => ({ ...p, status: POStatus.CLOSED }));
    expect(
      umbrellaLineFor(
        /** @type {readonly PurchaseOrder[]} */ (purchaseOrderStore.all()),
        'sup-002',
        'RM-STEAR-7300'
      )
    ).toBeNull();
  });

  it('the below-demand proposal does not offer the single PO', () => {
    scenario();
    purchaseOrderStore.update('po-s3-1', (p) => ({ ...p, status: POStatus.CLOSED }));
    const gaps = supplyGapRows(allDemandAnticipationWithSupply()).filter(
      (g) => g.materialCode === 'RM-STEAR-7300'
    );
    expect(gaps.length).toBeGreaterThan(0);
    expect(
      gaps.every((g) => g.proposal.callOffs.every((c) => c.poNumber !== 'PO-2025-00116'))
    ).toBe(true);
    expect(gaps.some((g) => g.proposal.newPoQty > 0)).toBe(true);
  });
});
