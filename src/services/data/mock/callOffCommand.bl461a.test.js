// ────────────────────────────────────────────────────────────────────────────
// BL-461a (task 11A) — the call-off commands keep their behaviour, a new
// call-off carries 1 line, and a create command with 2 lines is refused.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
/** @import { CallOff, POLineItem, PurchaseOrder, QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { umbrellaRemaining } from '../../transitions/callOffRules';
import { NO_PERSON } from '@context/noPerson';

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

/**
 * @param {string} transitionId
 * @param {string} entityId
 * @param {Record<string, unknown>} [payload]
 * @param {QueryScope} [scope]
 */
const verb = (transitionId, entityId, payload = {}, scope = buyer) =>
  svc.dispatch(scope, { transitionId, entity: 'callOff', entityId, payload });

beforeEach(() => {
  callOffStore.reset();
  purchaseOrderStore.reset();
});

const poLine = (/** @type {string} */ id) => {
  const line = /** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-007')).lineItems[0];
  expect(line.id).toBe(id);
  return /** @type {POLineItem} */ (line);
};
const remainingOn = (/** @type {string} */ id) =>
  /** @type {number} */ (umbrellaRemaining(poLine(id), callOffStore.all()).remainingQty);

describe('AC-5 — release, edit, dismiss, reject and change work as before', () => {
  it('AC-5: release, edit, dismiss, reject and change work as before and give the quantity back as before', async () => {
    const baseline = remainingOn('li-007a');
    expect(baseline).toBe(15000);

    // Draft: takes nothing from the PO line.
    const draft = await svc.dispatch(buyer, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: {
        poId: 'po-007',
        poLineId: 'li-007a',
        quantity: 5000,
        needDate: '2026-09-20',
        type: 'forecast'
      }
    });
    expect(draft.status).toBe('done');
    const id = /** @type {string} */ (draft.entityId);
    expect(remainingOn('li-007a')).toBe(baseline);

    // Edit the draft: still takes nothing.
    expect(
      (await verb('t_calloff_edit_draft', id, { quantity: 4000, reason: 'Pallets' })).status
    ).toBe('done');
    expect(remainingOn('li-007a')).toBe(baseline);

    // Release the draft: takes the edited quantity.
    expect((await verb('t_calloff_release_draft', id, {})).status).toBe('done');
    expect(remainingOn('li-007a')).toBe(baseline - 4000);

    // Confirmed, then changed: the old quantity is given back and the new taken.
    expect((await verb('t_calloff_confirm', id, {}, sup007)).status).toBe('done');
    expect((await verb('t_calloff_change', id, { quantity: 3000, reason: 'Less' })).status).toBe(
      'done'
    );
    expect(remainingOn('li-007a')).toBe(baseline - 3000);

    // Reject: the whole quantity is given back.
    expect((await verb('t_calloff_reject', id, { reason: 'No resin' }, sup007)).status).toBe(
      'done'
    );
    expect(remainingOn('li-007a')).toBe(baseline);

    // Dismiss a draft: takes nothing, gives nothing back.
    const second = await svc.dispatch(buyer, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: {
        poId: 'po-007',
        poLineId: 'li-007a',
        quantity: 2000,
        needDate: '2026-09-20',
        type: 'forecast'
      }
    });
    expect(second.status).toBe('done');
    expect(
      (
        await verb('t_calloff_dismiss', /** @type {string} */ (second.entityId), {
          reason: 'Cancelled'
        })
      ).status
    ).toBe('done');
    expect(remainingOn('li-007a')).toBe(baseline);
  });
});

describe('AC-6 — BL-461b supersedes the old rule: a create command with 2 lines is accepted', () => {
  /** @type {readonly { poId: string; poNumber: string; poLineId: string; materialCode: string; quantity: number }[]} */
  const twoLines = [
    {
      poId: 'po-007',
      poNumber: 'PO-2025-00107',
      poLineId: 'li-007a',
      materialCode: 'PK-PETB-8801',
      quantity: 100
    },
    {
      poId: 'po-024',
      poNumber: 'PO-2026-00124',
      poLineId: 'li-024a',
      materialCode: 'PK-PETB-8801',
      quantity: 100
    }
  ];

  // OLD RULE (BL-461a): a create command with 2 lines was refused (/1 PO line/).
  // NEW RULE (BL-461b, CLO-2 BR-01): a call-off has 1 or more lines; the lines
  // win over the single fields and the total is their sum.
  it('AC-6: a create command with 2 lines is accepted and stores both lines', async () => {
    const release = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: 'po-007',
        poLineId: 'li-007a',
        quantity: 100,
        needDate: '2026-09-20',
        type: 'forecast',
        lines: twoLines
      }
    });
    expect(release.status).toBe('done');
    const releasedRow = /** @type {CallOff} */ (
      callOffStore.get(/** @type {string} */ (release.entityId))
    );
    expect(releasedRow.lines).toEqual(twoLines);
    expect(releasedRow.quantity).toBe(200);

    const draft = await svc.dispatch(buyer, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: {
        poId: 'po-007',
        poLineId: 'li-007a',
        quantity: 100,
        needDate: '2026-09-20',
        type: 'forecast',
        lines: twoLines
      }
    });
    expect(draft.status).toBe('done');
    const draftedRow = /** @type {CallOff} */ (
      callOffStore.get(/** @type {string} */ (draft.entityId))
    );
    expect(draftedRow.status).toBe('Draft');
    expect(draftedRow.lines).toEqual(twoLines);
    expect(draftedRow.quantity).toBe(200);
  });

  it('a new call-off holds exactly 1 line, and its single fields are written from it', async () => {
    const res = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release',
      entity: 'callOff',
      payload: {
        poId: 'po-007',
        poLineId: 'li-007a',
        quantity: 1000,
        needDate: '2026-09-20',
        type: 'forecast'
      }
    });
    expect(res.status).toBe('done');
    const row = /** @type {CallOff} */ (callOffStore.get(/** @type {string} */ (res.entityId)));
    expect(row.lines).toEqual([
      {
        poId: 'po-007',
        poNumber: 'PO-2025-00107',
        poLineId: 'li-007a',
        materialCode: 'PK-PETB-8801',
        quantity: 1000
      }
    ]);
    expect(row).toMatchObject({
      poId: 'po-007',
      poNumber: 'PO-2025-00107',
      poLineId: 'li-007a',
      materialCode: 'PK-PETB-8801',
      quantity: 1000
    });
  });
});
