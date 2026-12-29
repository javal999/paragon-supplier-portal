// ─────────────────────────────────────────────────────────────────────────────
// BL-480 — the PO changes list derivation: closed lines only, newest first,
// searchable by PO, supplier and item, and the one follow-up link.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import './index';
import {
  FOLLOWUP_CHOICES,
  closedLineRows,
  closingRoleOf,
  currentFollowUp,
  isFollowUpChoice,
  matchesPoChange,
  needsFollowUp,
  prLinkOf
} from './poChangesRules';
/** @import { POLineItem, PurchaseOrder } from '../data/types' */

/**
 * @param {object} over
 * @returns {POLineItem}
 */
const line = (over) =>
  /** @type {POLineItem} */ ({
    id: 'li-a',
    materialCode: 'PK-PETB-8802',
    description: 'PET Bottle 100ml Clear',
    quantity: 10000,
    uom: 'PCS',
    unitPrice: 1233,
    confirmedQty: 0,
    ...over
  });

/**
 * @param {object} over
 * @returns {PurchaseOrder}
 */
const po = (over) =>
  /** @type {PurchaseOrder} */ ({
    id: 'po-a',
    poNumber: 'PO-2026-00901',
    supplierId: 'sup-007',
    supplierName: 'Fallback Supplier Name',
    status: 'Confirmed',
    channel: 'Web',
    currency: 'IDR',
    totalValue: 1,
    orderDate: '2026-08-01',
    requestedDeliveryDate: '2026-09-25',
    confirmedDeliveryDate: '2026-09-25',
    daysOverdue: 0,
    acknowledgmentTimeHours: 0,
    lineItems: [],
    ...over
  });

/** @param {string} decidedAt */
const approved = (decidedAt) => ({
  result: /** @type {const} */ ('approved'),
  comment: 'Capacity is fully booked',
  decidedAt
});

describe('BL-480 · PO changes list derivation', () => {
  const pendingPo = po({
    id: 'po-c',
    poNumber: 'PO-2026-00903',
    lineItems: [
      line({
        id: 'li-c',
        rejection: { reasonCode: 'capacity', rejectedAt: '2026-09-01T09:00:00.000Z' }
      })
    ]
  });
  const openPo = po({ id: 'po-d', poNumber: 'PO-2026-00904', lineItems: [line({ id: 'li-d' })] });
  const olderPo = po({
    id: 'po-a',
    poNumber: 'PO-2026-00901',
    lineItems: [
      line({
        id: 'li-a',
        rejection: {
          reasonCode: 'capacity',
          note: 'Line down',
          rejectedAt: '2026-09-01T09:00:00.000Z',
          decision: approved('2026-09-01T10:00:00.000Z'),
          followUps: [{ choice: 'moveDemand', decidedAt: '2026-09-02T01:00:00.000Z' }]
        }
      })
    ]
  });
  const newerPo = po({
    id: 'po-b',
    poNumber: 'PO-2026-00902',
    requestedDeliveryDate: '2026-10-01',
    lineItems: [
      line({
        id: 'li-b',
        materialCode: 'RM-COCO-8200',
        description: 'Coconut Fatty Acid Distillate',
        quantity: 25000,
        uom: 'KG',
        rejection: {
          reasonCode: 'material',
          rejectedAt: '2026-09-02T09:00:00.000Z',
          decision: approved('2026-09-03T10:00:00.000Z')
        }
      })
    ]
  });

  it('lists only closed lines, newest first, with PO, supplier, material, quantity, need date and closing facts', () => {
    const rows = closedLineRows(
      [openPo, pendingPo, olderPo, newerPo],
      [{ id: 'sup-007', name: 'PT Sample Packaging Indonesia' }]
    );
    expect(rows.map((r) => r.lineId)).toEqual(['li-b', 'li-a']);
    expect(rows.every((r) => r.source === 'closed')).toBe(true);
    expect(rows[0]).toMatchObject({
      poId: 'po-b',
      poNumber: 'PO-2026-00902',
      supplierId: 'sup-007',
      supplierName: 'PT Sample Packaging Indonesia',
      lineId: 'li-b',
      materialCode: 'RM-COCO-8200',
      description: 'Coconut Fatty Acid Distillate',
      quantity: 25000,
      uom: 'KG',
      needDate: '2026-10-01',
      reasonCode: 'material',
      closedAt: '2026-09-03T10:00:00.000Z',
      closedComment: 'Capacity is fully booked',
      closedByRole: 'procurement'
    });
    expect(rows[1]).toMatchObject({
      lineId: 'li-a',
      reasonCode: 'capacity',
      reasonNote: 'Line down',
      needDate: '2026-09-25',
      closedAt: '2026-09-01T10:00:00.000Z'
    });
    expect(rows[1].followUps).toHaveLength(1);
    expect(currentFollowUp(rows[1].followUps)).toMatchObject({ choice: 'moveDemand' });
    // A supplier not in the master falls back to the order's own name.
    expect(closedLineRows([newerPo], [])[0].supplierName).toBe('Fallback Supplier Name');
  });

  it('search matches the PO, the supplier and the item (code or description)', () => {
    const row = closedLineRows(
      [olderPo],
      [{ id: 'sup-007', name: 'PT Sample Packaging Indonesia' }]
    )[0];
    expect(matchesPoChange(row, 'PO-2026-00901')).toBe(true);
    expect(matchesPoChange(row, 'packaging')).toBe(true);
    expect(matchesPoChange(row, 'pk-petb-8802')).toBe(true);
    expect(matchesPoChange(row, 'PET Bottle 100ml')).toBe(true);
    expect(matchesPoChange(row, 'zzqx')).toBe(false);
    expect(matchesPoChange(row, '   ')).toBe(true);
  });

  it('needsFollowUp is true only for a closed line with no follow-up yet', () => {
    const closedUndecided = newerPo.lineItems[0];
    const baseRejection = /** @type {import('../data/types').PoLineRejection} */ (
      closedUndecided.rejection
    );
    const closedDecided = {
      ...closedUndecided,
      rejection: {
        ...baseRejection,
        followUps: [
          { choice: /** @type {const} */ ('newPo'), decidedAt: '2026-09-02T01:00:00.000Z' }
        ]
      }
    };
    expect(needsFollowUp(closedUndecided)).toBe(true);
    expect(needsFollowUp(closedDecided)).toBe(false);
    expect(needsFollowUp(pendingPo.lineItems[0])).toBe(false);
    expect(needsFollowUp(openPo.lineItems[0])).toBe(false);
  });

  it('the choices, the closing role and the PR link are derived and pinned', () => {
    expect(FOLLOWUP_CHOICES).toEqual(['newPo', 'moveDemand', 'noAction']);
    expect(isFollowUpChoice('newPo')).toBe(true);
    expect(isFollowUpChoice('orderAgain')).toBe(false);
    expect(closingRoleOf()).toBe('procurement');
    expect(prLinkOf({ supplierId: 'sup-007', materialCode: 'PK-PETB-8802' })).toBe(
      '/buyer/demand-anticipation?supplier=sup-007&material=PK-PETB-8802'
    );
  });
});
