// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the PO route reads the call-off's lines, not its single
// poId: a call-off whose second line covers PO B makes PO B a callOffs PO.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { poRoute, singleDeliveryFinished, switchToSingleRefusal } from './poDeliveryRoute';
import { withCallOffLines } from './callOffLines';
import { purchaseOrderStore } from '../data/mock/stores/purchaseOrderStore';
import { callOffStore } from '../data/mock/stores/callOffStore';
/** @import { CallOff } from '../data/types' */

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
});

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';

/** PO B without a document type, so the route rests on its call-offs alone. */
const untaggedPoB = () => {
  const row = purchaseOrderStore.get('po-024');
  if (!row) throw new Error('fixture po-024');
  return { ...row, documentType: undefined, deliveryRoute: undefined };
};

/** PO B as a callOffs PO (mrp), the kind Procurement may switch to one delivery. */
const mrpPoB = () => {
  const row = purchaseOrderStore.get('po-024');
  if (!row) throw new Error('fixture po-024');
  return { ...row, documentType: /** @type {const} */ ('mrp') };
};

/** A released call-off whose single fields name PO A and whose 2 lines cover A and B. */
const twoLineCallOff = () => {
  const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
  return withCallOffLines(
    {
      ...seed,
      id: 'co-route',
      callOffNumber: 'CO-2026-9100',
      status: /** @type {const} */ ('Confirmed')
    },
    [
      {
        poId: 'po-007',
        poNumber: PO_A,
        poLineId: 'li-007a',
        materialCode: 'PK-PETB-8801',
        quantity: 1200
      },
      {
        poId: 'po-024',
        poNumber: PO_B,
        poLineId: 'li-024a',
        materialCode: 'PK-PETB-8801',
        quantity: 800
      }
    ]
  );
};

describe('the PO route reads the lines of a call-off', () => {
  it('PO B is a callOffs PO through the call-off’s second line, not its single poId', () => {
    const poB = untaggedPoB();
    const callOff = twoLineCallOff();
    // The single field names PO A only; the lines win.
    expect(callOff.poId).toBe('po-007');
    expect(poRoute(poB, [callOff])).toBe('callOffs');
    expect(switchToSingleRefusal(mrpPoB(), [callOff])).toBe('callOffsReleased');
    expect(
      singleDeliveryFinished(
        poB,
        [callOff],
        [{ poNumber: PO_B, status: /** @type {const} */ ('Posted to SAP') }]
      )
    ).toBe(false);
  });

  it('a draft on PO B is a draftOpen reason, and no call-off on PO B leaves it single', () => {
    const poB = untaggedPoB();
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const draft = withCallOffLines(
      { ...seed, status: /** @type {const} */ ('Draft'), confirmation: undefined },
      [
        {
          poId: 'po-007',
          poNumber: PO_A,
          poLineId: 'li-007a',
          materialCode: 'PK-PETB-8801',
          quantity: 100
        },
        {
          poId: 'po-024',
          poNumber: PO_B,
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8801',
          quantity: 100
        }
      ]
    );
    expect(switchToSingleRefusal(mrpPoB(), [draft])).toBe('draftOpen');
    expect(poRoute(poB, [draft])).toBe('single');
  });
});
