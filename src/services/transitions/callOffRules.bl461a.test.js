// ────────────────────────────────────────────────────────────────────────────
// BL-461a (task 11A) — remaining quantity on every sample PO line is the same
// before and after call-offs carry their lines. One test compares them all.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { callOffStore } from '../data/mock/stores/callOffStore';
import { purchaseOrderStore } from '../data/mock/stores/purchaseOrderStore';
/** @import { CallOff, POLineItem } from '../data/types' */
import { isReleased, umbrellaRemaining } from './callOffRules';

beforeEach(() => {
  callOffStore.reset();
  purchaseOrderStore.reset();
});

/**
 * The formula as it read BEFORE the change: a call-off's single `poLineId` and
 * `quantity` are the only facts it knows about its PO line.
 * @param {POLineItem} line
 * @param {readonly CallOff[]} callOffs
 */
const remainingBefore = (line, callOffs) => {
  const releasedQty = callOffs
    .filter((c) => c.poLineId === line.id && isReleased(c))
    .reduce((s, c) => s + c.quantity, 0);
  const orderedValue = line.valueLimit ?? line.quantity * line.unitPrice;
  const releasedValue = releasedQty * line.unitPrice;
  return {
    releasedQty,
    remainingQty: line.valueLimit === undefined ? line.quantity - releasedQty : null,
    remainingValue: orderedValue - releasedValue
  };
};

describe('AC-4 — remaining quantity on every sample PO line is the same before and after', () => {
  it('AC-4: every sample PO line has the same remaining quantity in both readings', () => {
    const callOffs = callOffStore.all();
    const pos = purchaseOrderStore.all();
    let lines = 0;
    for (const po of pos) {
      for (const line of po.lineItems) {
        const before = remainingBefore(line, callOffs);
        const after = umbrellaRemaining(line, callOffs);
        expect(after.releasedQty, `${po.id}/${line.id} released`).toBe(before.releasedQty);
        expect(after.remainingQty, `${po.id}/${line.id} remaining`).toBe(before.remainingQty);
        expect(after.remainingValue, `${po.id}/${line.id} remaining value`).toBe(
          before.remainingValue
        );
        lines += 1;
      }
    }
    expect(lines).toBeGreaterThan(0);
  });

  it('an old call-off record without lines takes the same quantity from its PO line', () => {
    const withLines = callOffStore.all().find((c) => c.id === 'co-0001');
    if (!withLines) throw new Error('co-0001 must be in the sample data');
    const { lines: _lines, ...rest } = withLines;
    const old = /** @type {CallOff} */ (rest);
    const line = purchaseOrderStore.get('po-007')?.lineItems[0];
    expect(line).toBeDefined();
    const lineItem = /** @type {POLineItem} */ (line);
    expect(umbrellaRemaining(lineItem, [old])).toEqual(umbrellaRemaining(lineItem, [withLines]));
  });
});
