// ─────────────────────────────────────────────────────────────────────────────
// BL-464 (task 14, CLO-5 BR-03, BR-05) — a draft of a series takes nothing from
// its PO lines; dismissing one draft changes no other draft and no remaining
// quantity; rejecting a released call-off gives its quantity back.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { asnStore } from './stores/asnStore';
import { umbrellaRemaining } from '../../transitions/callOffRules';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
/** @import { CallOff, POLineItem, PurchaseOrder, QueryScope } from '../types' */

const svc = new MockCommandService();

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

const PO_A = 'po-007';
const PO_LINE_A = 'li-007a';
const PO_B = 'po-024';
const PO_LINE_B = 'li-024a';

/** @param {string} poId @param {string} lineId @returns {POLineItem} */
const lineOf = (poId, lineId) => {
  const line = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(poId)).lineItems.find(
    (l) => l.id === lineId
  );
  if (!line) throw new Error(`fixture ${poId}/${lineId}`);
  return line;
};

/** @param {string} poId @param {string} lineId */
const remainingOn = (poId, lineId) =>
  Number(umbrellaRemaining(lineOf(poId, lineId), callOffStore.all()).remainingQty);

/** Sets the ordered quantity so that exactly `remaining` is left on the line. */
/** @param {string} poId @param {string} lineId @param {number} remaining */
const setRemaining = (poId, lineId, remaining) => {
  const released = Number(umbrellaRemaining(lineOf(poId, lineId), callOffStore.all()).releasedQty);
  purchaseOrderStore.update(poId, (p) => ({
    ...p,
    lineItems: p.lineItems.map((l) =>
      l.id === lineId ? { ...l, quantity: released + remaining } : l
    )
  }));
};

/**
 * @param {string} transitionId
 * @param {string} entityId
 * @param {Record<string, unknown>} [payload]
 * @param {QueryScope} [scope]
 */
const verb = (transitionId, entityId, payload = {}, scope = buyer) =>
  svc.dispatch(scope, { transitionId, entity: 'callOff', entityId, payload });

/**
 * @param {readonly { poId: string; poLineId: string; quantity: number }[]} lines
 * @param {string} needDate
 */
const createDraft = (lines, needDate) =>
  svc.dispatch(buyer, {
    transitionId: 't_calloff_draft',
    entity: 'callOff',
    payload: {
      lines,
      quantity: lines.reduce((sum, l) => sum + l.quantity, 0),
      needDate,
      type: 'forecast'
    }
  });

/** @param {unknown} result */
const idOf = (result) => {
  const r = /** @type {{ status: string; entityId?: string; reason?: string }} */ (result);
  if (r.status !== 'done' || !r.entityId) {
    throw new Error(`expected done, got ${r.status}: ${r.reason ?? ''}`);
  }
  return r.entityId;
};

/** @param {string} id @returns {CallOff} */
const stored = (id) => {
  const row = callOffStore.get(id);
  if (!row) throw new Error(`missing call-off ${id}`);
  return row;
};

beforeEach(() => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  asnStore.reset();
});

describe('BL-464 · AC-5 — drafts of a series take nothing; dismiss and reject give back', () => {
  it('AC-5: dismissing 1 draft of the series changes neither the other drafts nor what is left on the PO lines; rejecting a released call-off gives its quantity back', async () => {
    setRemaining(PO_A, PO_LINE_A, 3000);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const first = idOf(
      await createDraft([{ poId: PO_A, poLineId: PO_LINE_A, quantity: 2000 }], '2027-01-05')
    );
    const second = idOf(
      await createDraft(
        [
          { poId: PO_A, poLineId: PO_LINE_A, quantity: 1000 },
          { poId: PO_B, poLineId: PO_LINE_B, quantity: 1000 }
        ],
        '2027-01-12'
      )
    );
    const third = idOf(
      await createDraft([{ poId: PO_B, poLineId: PO_LINE_B, quantity: 1000 }], '2027-01-19')
    );
    // A draft takes nothing from a PO line.
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(3000);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(5000);
    const before = [first, second, third].map((id) => {
      const c = stored(id);
      return { status: c.status, quantity: c.quantity, needDate: c.needDate, lines: c.lines };
    });
    expect(before.map((c) => c.status)).toEqual(['Draft', 'Draft', 'Draft']);

    // Dismiss one draft: the others and the PO lines are as they were.
    const dismissed = await verb('t_calloff_dismiss', second, { reason: 'Plan changed' });
    expect(dismissed.status).toBe('done');
    expect(stored(second).status).toBe('Dismissed');
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(3000);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(5000);
    expect(
      [first, third].map((id) => {
        const c = stored(id);
        return { status: c.status, quantity: c.quantity, needDate: c.needDate, lines: c.lines };
      })
    ).toEqual([before[0], before[2]]);

    // Release one draft: its quantity leaves the PO line.
    const released = await verb('t_calloff_release_draft', first);
    expect(released.status).toBe('done');
    expect(stored(first).status).toBe('Awaiting Confirmation');
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(1000);

    // Rejecting the released call-off gives its quantity back.
    const rejected = await verb('t_calloff_reject', first, { reason: 'No resin' }, sup007);
    expect(rejected.status).toBe('done');
    expect(stored(first).status).toBe('Rejected');
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(3000);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(5000);
  });
});
