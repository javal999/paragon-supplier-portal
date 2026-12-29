// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — one call-off with lines from several POs, through the
// real MockCommandService and the real stores: the per-line limit at draft and
// at release, giving quantity back, combining drafts, changing a draft's PO
// line, re-allocating a change, and the command layer checking the lines.
// ────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { asnStore } from './stores/asnStore';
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

/** @param {'t_calloff_release' | 't_calloff_draft'} transitionId @param {Record<string, unknown>} payload */
const create = (transitionId, payload) =>
  svc.dispatch(buyer, { transitionId, entity: 'callOff', payload });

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
  /** @type {number} */ (umbrellaRemaining(lineOf(poId, lineId), callOffStore.all()).remainingQty);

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

/** @param {readonly [string, string, number][]} rows */
const linesOf = (rows) => rows.map(([poId, poLineId, quantity]) => ({ poId, poLineId, quantity }));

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

describe('AC-1 — one released call-off with 2 lines, one per PO', () => {
  it('AC-1: lines win over the single fields: 2,000 → 1,200 on PO A and 800 on PO B', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const res = await create('t_calloff_release', {
      poId: PO_A,
      poLineId: PO_LINE_A,
      quantity: 999,
      lines: linesOf([
        [PO_A, PO_LINE_A, 1200],
        [PO_B, PO_LINE_B, 800]
      ]),
      needDate: '2026-09-20',
      type: 'forecast'
    });
    const row = stored(idOf(res));
    expect(row.status).toBe('Awaiting Confirmation');
    expect(row.lines).toEqual([
      {
        poId: PO_A,
        poNumber: 'PO-2025-00107',
        poLineId: PO_LINE_A,
        materialCode: 'PK-PETB-8801',
        quantity: 1200
      },
      {
        poId: PO_B,
        poNumber: 'PO-2026-00124',
        poLineId: PO_LINE_B,
        materialCode: 'PK-PETB-8801',
        quantity: 800
      }
    ]);
    expect(row).toMatchObject({
      quantity: 2000,
      poId: PO_A,
      poNumber: 'PO-2025-00107',
      poLineId: PO_LINE_A,
      materialCode: 'PK-PETB-8801',
      supplierId: 'sup-007'
    });
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(0);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(4200);
  });

  it('a call-off created without single fields from 2 lines finds its owner and is stored', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const res = await create('t_calloff_release', {
      lines: linesOf([
        [PO_A, PO_LINE_A, 100],
        [PO_B, PO_LINE_B, 100]
      ]),
      needDate: '2026-09-20',
      type: 'forecast'
    });
    const row = stored(idOf(res));
    expect(row.supplierId).toBe('sup-007');
    expect(row.quantity).toBe(200);
    expect(row.lines).toHaveLength(2);
  });

  it('a call-off belongs to 1 supplier: lines of 2 suppliers are refused with a text, not an exception', async () => {
    const before = callOffStore.all().length;
    const res = await create('t_calloff_release', {
      lines: linesOf([
        [PO_A, PO_LINE_A, 100],
        ['po-017', 'li-017a', 100]
      ]),
      needDate: '2026-09-20',
      type: 'forecast'
    });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/1 supplier/);
    expect(callOffStore.all()).toHaveLength(before);
  });
});

describe('AC-3 — a line beyond its PO line left quantity is refused at draft and at release', () => {
  it('AC-3: a line of 1,201 on PO A (1,200 left) is refused at draft and at release, naming the PO line and the 1,200', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const before = callOffStore.all().length;
    const payload = {
      lines: linesOf([[PO_A, PO_LINE_A, 1201]]),
      needDate: '2026-09-20',
      type: 'forecast'
    };
    for (const transitionId of /** @type {const} */ (['t_calloff_draft', 't_calloff_release'])) {
      const res = await create(transitionId, payload);
      expect(res.status, transitionId).toBe('failed');
      expect(res.reason, transitionId).toMatch(/EXCEEDS_REMAINING: 1201 PCS/);
      expect(res.reason, transitionId).toMatch(/1200 PCS remaining/);
      expect(res.reason, transitionId).toMatch(/PO-2025-00107 line PK-PETB-8801/);
    }
    expect(callOffStore.all()).toHaveLength(before);
  });
});

describe('AC-4 — rejecting gives back each line, a draft takes nothing', () => {
  it('AC-4: a draft takes nothing and dismissing changes no remaining; rejecting gives 1,200 to A and 800 to B', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    // Draft: takes nothing.
    const draftId = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([
          [PO_A, PO_LINE_A, 1200],
          [PO_B, PO_LINE_B, 800]
        ]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(1200);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(5000);
    expect((await verb('t_calloff_dismiss', draftId, { reason: 'Not needed' })).status).toBe(
      'done'
    );
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(1200);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(5000);

    // Released, then rejected: both lines come back.
    const id = idOf(
      await create('t_calloff_release', {
        lines: linesOf([
          [PO_A, PO_LINE_A, 1200],
          [PO_B, PO_LINE_B, 800]
        ]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(0);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(4200);
    expect((await verb('t_calloff_reject', id, { reason: 'No resin' }, sup007)).status).toBe(
      'done'
    );
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(1200);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(5000);
  });
});

describe('AC-5 — two drafts that both want the last 1,200 of PO A', () => {
  it('AC-5: the first release passes and the second is refused', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const first = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 1200]]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    const second = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 1200]]),
        needDate: '2026-09-21',
        type: 'forecast'
      })
    );
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(1200);
    expect((await verb('t_calloff_release_draft', first, {})).status).toBe('done');
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(0);
    const refused = await verb('t_calloff_release_draft', second, {});
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/EXCEEDS_REMAINING/);
    expect(refused.reason).toMatch(/PO-2025-00107/);
    expect(refused.reason).toMatch(/0 PCS remaining/);
    expect(stored(second).status).toBe('Draft');
  });
});

describe('AC-6 — combining drafts of one supplier', () => {
  it('AC-6: combining 2 drafts with need dates 5 and 12 January gives 1 draft dated 5 January', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const jan5 = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 100]]),
        needDate: '2027-01-05',
        type: 'forecast'
      })
    );
    const jan12 = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_B, PO_LINE_B, 200]]),
        needDate: '2027-01-12',
        type: 'forecast'
      })
    );
    const countBefore = callOffStore.all().length;
    const res = await verb('t_calloff_combine_drafts', jan12, { draftIds: [jan5] });
    expect(res.status).toBe('done');
    expect(res.entityId).toBe(jan12);
    const row = stored(jan12);
    expect(row.status).toBe('Draft');
    expect(row.needDate).toBe('2027-01-05');
    expect(row.quantity).toBe(300);
    expect(row.lines).toHaveLength(2);
    expect(row.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ poId: PO_A, poLineId: PO_LINE_A, quantity: 100 }),
        expect.objectContaining({ poId: PO_B, poLineId: PO_LINE_B, quantity: 200 })
      ])
    );
    expect(callOffStore.get(jan5)).toBeUndefined();
    expect(callOffStore.all()).toHaveLength(countBefore - 1);
  });

  it('AC-6: drafts of 2 suppliers cannot be combined', async () => {
    const sup007Draft = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 50]]),
        needDate: '2027-01-05',
        type: 'forecast'
      })
    );
    const sup008Draft = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([['po-017', 'li-017a', 50]]),
        needDate: '2027-01-06',
        type: 'forecast'
      })
    );
    const res = await verb('t_calloff_combine_drafts', sup007Draft, {
      draftIds: [sup008Draft]
    });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/supplier/i);
    expect(callOffStore.get(sup007Draft)?.status).toBe('Draft');
    expect(callOffStore.get(sup008Draft)?.status).toBe('Draft');
  });
});

describe('review of 30 December — combine and release keep to the open PO lines', () => {
  it('a draft named twice is refused, so its quantity never counts twice', async () => {
    const a = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 100]]),
        needDate: '2027-01-05',
        type: 'forecast'
      })
    );
    const b = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 200]]),
        needDate: '2027-01-12',
        type: 'forecast'
      })
    );
    const res = await verb('t_calloff_combine_drafts', a, { draftIds: [b, b] });
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/named twice/);
    expect(stored(a).quantity).toBe(100);
  });

  it('AC-8: a draft is not released when its PO line was rejected after the draft was made', async () => {
    const id = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 100]]),
        needDate: '2027-01-05',
        type: 'forecast'
      })
    );
    purchaseOrderStore.update(PO_A, (p) => ({
      ...p,
      lineItems: p.lineItems.map((l) =>
        l.id === PO_LINE_A
          ? /** @type {POLineItem} */ (
              /** @type {unknown} */ ({
                ...l,
                rejection: { reason: 'No capacity', rejectedAt: '2026-08-31T03:00:00.000Z' }
              })
            )
          : l
      )
    }));
    const res = await verb('t_calloff_release_draft', id);
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/rejected by the supplier/);
    expect(stored(id).status).toBe('Draft');
  });
});

describe('AC-9 — a call-off never holds a quantity no open PO line covers', () => {
  it('AC-9: with no open quantity left, no call-off is created by any payload', async () => {
    setRemaining(PO_A, PO_LINE_A, 0);
    setRemaining(PO_B, PO_LINE_B, 0);
    setRemaining('po-s1-8801', 'li-po-s1-8801', 0);
    const before = callOffStore.all().length;
    const single = {
      poId: PO_A,
      poLineId: PO_LINE_A,
      quantity: 500,
      needDate: '2026-09-20',
      type: 'forecast'
    };
    for (const transitionId of /** @type {const} */ (['t_calloff_draft', 't_calloff_release'])) {
      const res = await create(transitionId, single);
      expect(res.status, transitionId).toBe('failed');
      expect(res.reason, transitionId).toMatch(/EXCEEDS_REMAINING/);
      const withLines = await create(transitionId, {
        needDate: '2026-09-20',
        type: 'forecast',
        lines: linesOf([[PO_A, PO_LINE_A, 500]])
      });
      expect(withLines.status, transitionId).toBe('failed');
      expect(withLines.reason, transitionId).toMatch(/EXCEEDS_REMAINING/);
      const empty = await create(transitionId, {
        needDate: '2026-09-20',
        type: 'forecast',
        lines: []
      });
      expect(empty.status, transitionId).toBe('failed');
    }
    expect(callOffStore.all()).toHaveLength(before);
  });
});

describe('AC-15 — the command layer checks the lines, not the single quantity', () => {
  it('AC-15: 999,000 on a line with 38,000 left is refused even with a single quantity of 2,000; nothing is stored', async () => {
    expect(remainingOn('po-s1-8801', 'li-po-s1-8801')).toBe(38000);
    const before = callOffStore.all().length;
    const refused = await create('t_calloff_release', {
      poId: 'po-s1-8801',
      poLineId: 'li-po-s1-8801',
      quantity: 2000,
      lines: linesOf([['po-s1-8801', 'li-po-s1-8801', 999000]]),
      needDate: '2026-09-20',
      type: 'forecast'
    });
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/EXCEEDS_REMAINING: 999000 PCS/);
    expect(refused.reason).toMatch(/38000 PCS remaining/);
    expect(refused.reason).toMatch(/PO-2026-01930/);
    expect(callOffStore.all()).toHaveLength(before);

    // Control: a fitting line wins over a single quantity that would not fit.
    const ok = await create('t_calloff_release', {
      poId: 'po-s1-8801',
      poLineId: 'li-po-s1-8801',
      quantity: 999000,
      lines: linesOf([['po-s1-8801', 'li-po-s1-8801', 2000]]),
      needDate: '2026-09-20',
      type: 'forecast'
    });
    expect(ok.status).toBe('done');
    expect(stored(idOf(ok)).quantity).toBe(2000);
  });
});

describe('AC-17 — a change keeps the total and the lines equal, oldest PO first', () => {
  it('AC-17: a change of the quantity of the AC-1 call-off to 1,500 gives 1,200 on A and 300 on B', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const id = idOf(
      await create('t_calloff_release', {
        lines: linesOf([
          [PO_A, PO_LINE_A, 1200],
          [PO_B, PO_LINE_B, 800]
        ]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    expect((await verb('t_calloff_confirm', id, {}, sup007)).status).toBe('done');
    const res = await verb('t_calloff_change', id, { quantity: 1500, reason: 'Smaller truck' });
    expect(res.status).toBe('done');
    const row = stored(id);
    expect(row.quantity).toBe(1500);
    expect(row.lines).toEqual([
      {
        poId: PO_A,
        poNumber: 'PO-2025-00107',
        poLineId: PO_LINE_A,
        materialCode: 'PK-PETB-8801',
        quantity: 1200
      },
      {
        poId: PO_B,
        poNumber: 'PO-2026-00124',
        poLineId: PO_LINE_B,
        materialCode: 'PK-PETB-8801',
        quantity: 300
      }
    ]);
    expect((row.lines ?? []).reduce((s, l) => s + l.quantity, 0)).toBe(row.quantity);
    expect(remainingOn(PO_A, PO_LINE_A)).toBe(0);
    expect(remainingOn(PO_B, PO_LINE_B)).toBe(4700);
  });
});

describe('changing a draft: its PO line with a reason, or its quantity re-allocated', () => {
  it('a draft’s PO line changes with a reason and the single fields follow', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const id = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([[PO_A, PO_LINE_A, 1000]]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    expect(
      (
        await verb('t_calloff_edit_draft', id, {
          lines: linesOf([[PO_B, PO_LINE_B, 1000]])
        })
      ).reason
    ).toMatch(/MISSING_FIELDS:reason/);
    const res = await verb('t_calloff_edit_draft', id, {
      reason: 'Use the later PO line',
      lines: linesOf([[PO_B, PO_LINE_B, 1000]])
    });
    expect(res.status).toBe('done');
    expect(stored(id)).toMatchObject({
      status: 'Draft',
      poId: PO_B,
      poNumber: 'PO-2026-00124',
      poLineId: PO_LINE_B,
      quantity: 1000
    });
    expect(stored(id).lines).toEqual([
      {
        poId: PO_B,
        poNumber: 'PO-2026-00124',
        poLineId: PO_LINE_B,
        materialCode: 'PK-PETB-8801',
        quantity: 1000
      }
    ]);
  });

  it('a draft quantity edit re-allocates over its own lines, oldest PO first', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const id = idOf(
      await create('t_calloff_draft', {
        lines: linesOf([
          [PO_A, PO_LINE_A, 1200],
          [PO_B, PO_LINE_B, 800]
        ]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    const res = await verb('t_calloff_edit_draft', id, {
      quantity: 1500,
      reason: 'Smaller truck'
    });
    expect(res.status).toBe('done');
    const row = stored(id);
    expect(row.quantity).toBe(1500);
    expect((row.lines ?? []).map((l) => [l.poNumber, l.quantity])).toEqual([
      ['PO-2025-00107', 1200],
      ['PO-2026-00124', 300]
    ]);
  });
});

describe('shipping a call-off with lines on several POs uses one ASN (BL-462c)', () => {
  it('dispatch and ASN creation are accepted; the draft carries the lines of both POs', async () => {
    setRemaining(PO_A, PO_LINE_A, 1200);
    setRemaining(PO_B, PO_LINE_B, 5000);
    const id = idOf(
      await create('t_calloff_release', {
        lines: linesOf([
          [PO_A, PO_LINE_A, 1200],
          [PO_B, PO_LINE_B, 800]
        ]),
        needDate: '2026-09-20',
        type: 'forecast'
      })
    );
    expect((await verb('t_calloff_confirm', id, {}, sup007)).status).toBe('done');
    const batch = await svc.dispatch(sup007, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: id,
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: PO_A,
            poLineId: PO_LINE_A,
            materialCode: 'PK-PETB-8801',
            batchNumber: 'LOT-A',
            manufacturingDate: '2026-08-10',
            quantity: 1200
          },
          {
            poId: PO_B,
            poLineId: PO_LINE_B,
            materialCode: 'PK-PETB-8801',
            batchNumber: 'LOT-B',
            manufacturingDate: '2026-08-10',
            quantity: 800
          }
        ]
      }
    });
    expect(batch.status, batch.reason).toBe('done');
    const dispatch = await verb(
      't_calloff_dispatch',
      id,
      {
        deliveryId: 'd1',
        shippedDate: '2026-09-01',
        expectedArrival: '2026-09-05',
        quantity: 2000
      },
      sup007
    );
    expect(dispatch.status, dispatch.reason).toBe('done');
    const asn = await svc.dispatch(sup007, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: 'PO-2025-00107',
        callOffId: id,
        deliveryId: 'd1',
        shipDate: '2026-09-01',
        eta: '2026-09-05',
        lines: [
          {
            poReference: 'PO-2025-00107',
            materialCode: 'PK-PETB-8801',
            shippedQty: 1200,
            batchNumber: 'LOT-A',
            manufacturingDate: '2026-08-10'
          },
          {
            poReference: 'PO-2026-00124',
            materialCode: 'PK-PETB-8801',
            shippedQty: 800,
            batchNumber: 'LOT-B',
            manufacturingDate: '2026-08-10'
          }
        ]
      }
    });
    expect(asn.status, asn.reason).toBe('done');
    expect(asnStore.get(/** @type {string} */ (asn.entityId))?.lineItems).toEqual([
      expect.objectContaining({ poReference: 'PO-2025-00107', shippedQty: 1200 }),
      expect.objectContaining({ poReference: 'PO-2026-00124', shippedQty: 800 })
    ]);
  });
});
