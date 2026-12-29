// ─────────────────────────────────────────────────────────────────────────────
// BL-479 — the My tasks rows for a rejected PO line: Procurement's decision
// row ("Rejected order lines to decide") and the Planner's information row
// ("Order lines closed"). AC-5.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { buyerTodoTasks } from './buyerTodo';
import { withSeverity } from './severityDisplay';
import { POStatus } from '@services/data/types';
/** @import { TFunction } from 'i18next' */
/** @import { BuyerTodoInput } from './buyerTodo' */

const NOW = '2026-09-01T12:00:00.000Z';
/** @type {TFunction} */
const t = /** @type {TFunction} */ (
  /** @type {unknown} */ (/** @type {(key: string) => string} */ ((key) => key))
);

/** @param {object} [line] */
const poWith = (line = {}) => ({
  items: [
    {
      id: 'po-029',
      poNumber: 'PO-2026-00129',
      supplierId: 'sup-007',
      supplierName: 'PT Sample Packaging Indonesia',
      status: POStatus.CONFIRMED,
      channel: 'Web',
      currency: 'IDR',
      totalValue: 1,
      orderDate: '2026-08-01',
      requestedDeliveryDate: '2026-09-25',
      confirmedDeliveryDate: '2026-09-25',
      daysOverdue: 0,
      acknowledgmentTimeHours: 18,
      lineItems: [
        {
          id: 'li-029a',
          materialCode: 'PK-PETB-8801',
          description: 'PET Bottle 200ml Frosted',
          quantity: 10000,
          uom: 'PCS',
          unitPrice: 1600,
          confirmedQty: 10000
        },
        {
          id: 'li-029b',
          materialCode: 'PK-PETB-8802',
          description: 'PET Bottle 100ml Clear',
          quantity: 10000,
          uom: 'PCS',
          unitPrice: 1233,
          confirmedQty: 0,
          ...line
        }
      ]
    }
  ]
});

/** @param {object} [line] @returns {BuyerTodoInput} */
const input = (line) =>
  /** @type {BuyerTodoInput} */ (
    /** @type {unknown} */ ({
      t,
      role: 'ALL',
      holdsInboundAck: false,
      nowIso: NOW,
      purchaseOrders: poWith(line),
      callOffViews: [],
      sapFailures: []
    })
  );

const rowOf = (/** @type {BuyerTodoInput} */ i, /** @type {string} */ id) =>
  buyerTodoTasks(i).find((r) => r.id === id);

describe('BL-479 · My tasks — rejected and closed PO lines (AC-5)', () => {
  it('AC-5 · a rejection waiting for Procurement shows the decision row for BUY and no planner row', () => {
    const pending = {
      rejection: { reasonCode: 'capacity', rejectedAt: '2026-09-01T09:00:00.000Z' }
    };
    const i = { ...input(pending), role: /** @type {const} */ ('BUY') };
    const decision = rowOf(i, 'rejected-po-lines');
    expect(decision).toMatchObject({
      act: 'po:review-response',
      count: 1,
      label: 'hub.home.task.rejectedLineDecisions',
      to: '/buyer/orders?po=po-029'
    });
    expect(rowOf(i, 'closed-po-lines')).toBeUndefined();
    const planner = { ...input(pending), role: /** @type {const} */ ('MP') };
    expect(rowOf(planner, 'rejected-po-lines')).toBeUndefined();
    expect(rowOf(planner, 'closed-po-lines')?.count).toBe(0);
  });

  it('AC-5 · after approval the decision row disappears and the planner row names PO, material and quantity', () => {
    const closed = {
      rejection: {
        reasonCode: 'capacity',
        rejectedAt: '2026-09-01T09:00:00.000Z',
        decision: {
          result: 'approved',
          comment: 'Capacity is fully booked',
          decidedAt: '2026-09-01T10:00:00.000Z'
        }
      }
    };
    const buyer = { ...input(closed), role: /** @type {const} */ ('BUY') };
    expect(rowOf(buyer, 'rejected-po-lines')?.count).toBe(0);
    expect(rowOf(buyer, 'closed-po-lines')).toBeUndefined();

    const planner = { ...input(closed), role: /** @type {const} */ ('MP') };
    const closedRow = rowOf(planner, 'closed-po-lines');
    expect(closedRow).toMatchObject({
      count: 1,
      label: 'hub.home.task.closedPoLines',
      to: '/buyer/po-changes'
    });
    // BL-480 — the row now asks for the planner's follow-up on PO changes.
    expect(closedRow?.act).toBe('pochange:decide');
    const shown = withSeverity([/** @type {any} */ (closedRow)], NOW, t)[0];
    expect(shown.detail).toContain('PO-2026-00129');
    expect(shown.detail).toContain('PK-PETB-8802');
    expect(shown.detail).toContain('10,000');
  });

  it('AC-5 · a refusal shows neither row: the decision is made and the line is not closed', () => {
    const refused = {
      rejection: {
        reasonCode: 'capacity',
        rejectedAt: '2026-09-01T09:00:00.000Z',
        decision: {
          result: 'refused',
          comment: 'Please supply what you can',
          decidedAt: '2026-09-01T10:00:00.000Z'
        }
      }
    };
    expect(rowOf(input(refused), 'rejected-po-lines')?.count).toBe(0);
    expect(rowOf(input(refused), 'closed-po-lines')?.count).toBe(0);
  });
});
