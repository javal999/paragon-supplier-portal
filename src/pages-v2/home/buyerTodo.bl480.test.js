// ─────────────────────────────────────────────────────────────────────────────
// BL-480 — the planner's "Order lines closed" task row counts only the closed
// lines with no follow-up yet, opens PO changes, and is gone at zero. AC-3.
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

/**
 * @param {object} [over]
 * @returns {any}
 */
const closedLine = (over = {}) => ({
  id: 'li-029b',
  materialCode: 'PK-PETB-8802',
  description: 'PET Bottle 100ml Clear',
  quantity: 10000,
  uom: 'PCS',
  unitPrice: 1233,
  confirmedQty: 0,
  rejection: {
    reasonCode: 'capacity',
    rejectedAt: '2026-09-01T09:00:00.000Z',
    decision: {
      result: 'approved',
      comment: 'Capacity is fully booked',
      decidedAt: '2026-09-01T10:00:00.000Z'
    }
  },
  ...over
});

/** @param {readonly object[]} lines @returns {BuyerTodoInput} */
const input = (lines) =>
  /** @type {BuyerTodoInput} */ (
    /** @type {unknown} */ ({
      t,
      role: 'MP',
      holdsInboundAck: false,
      nowIso: NOW,
      purchaseOrders: {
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
            acknowledgmentTimeHours: 0,
            lineItems: lines
          }
        ]
      },
      callOffViews: [],
      sapFailures: []
    })
  );

const rowOf = (/** @type {BuyerTodoInput} */ i, /** @type {string} */ id) =>
  buyerTodoTasks(i).find((r) => r.id === id);

describe('BL-480 · My tasks — the planner’s closed PO lines row (AC-3)', () => {
  it('AC-3 · counts only undecided closed lines, opens PO changes, and keeps one row', () => {
    const decided = closedLine({
      id: 'li-029a',
      rejection: {
        ...closedLine().rejection,
        followUps: [
          {
            choice: 'newPo',
            note: 'Cover from the PR',
            decidedAt: '2026-09-01T11:00:00.000Z'
          }
        ]
      }
    });
    const i = input([closedLine(), decided]);
    const row = rowOf(i, 'closed-po-lines');
    expect(row).toMatchObject({
      act: 'pochange:decide',
      roles: ['MP'],
      label: 'hub.home.task.closedPoLines',
      count: 1,
      to: '/buyer/po-changes'
    });
    // The detail line names only the line still to decide.
    expect(row?.subjectsLine).toContain('PO-2026-00129');
    expect(row?.subjectsLine).toContain('PK-PETB-8802');
    expect(row?.subjectsLine).toContain('10,000');
    // One row opens PO changes; the decided line does not get a row of its own.
    expect(buyerTodoTasks(i).filter((r) => r.to === '/buyer/po-changes')).toHaveLength(1);
    expect(buyerTodoTasks(i).filter((r) => r.label === 'hub.home.task.closedPoLines')).toHaveLength(
      1
    );
  });

  it('AC-3 · a line with no follow-up is still counted; at zero the row is gone', () => {
    const undecided = input([closedLine()]);
    expect(rowOf(undecided, 'closed-po-lines')?.count).toBe(1);

    const decided = input([
      closedLine({
        rejection: {
          ...closedLine().rejection,
          followUps: [{ choice: 'noAction', decidedAt: '2026-09-01T11:00:00.000Z' }]
        }
      })
    ]);
    const zero = rowOf(decided, 'closed-po-lines');
    expect(zero?.count).toBe(0);
    expect(withSeverity(zero ? [zero] : [], NOW, t)).toEqual([]);
  });

  it('AC-3 · a line still waiting for Procurement does not count', () => {
    const pending = closedLine({
      rejection: { reasonCode: 'capacity', rejectedAt: '2026-09-01T09:00:00.000Z' }
    });
    expect(rowOf(input([pending]), 'closed-po-lines')?.count).toBe(0);
  });
});
