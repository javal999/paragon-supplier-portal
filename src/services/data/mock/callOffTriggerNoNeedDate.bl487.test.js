// ─────────────────────────────────────────────────────────────────────────────
// BL-487 — a PO line the hub cannot give a need date gets a message, not a
// silent gap [Owner, 2026-12-29]. REAL stores and the REAL command service: an
// SOH update enters through the eWM refresh seam (`applyPtiStockRefresh`).
//
// RM-STEAR-7300: ROP Fisik 1,400. BL-482d: the calculated Max is 2,800; the
// planner enters 1,400 (a lower value that is still saved and counts), so an
// SOH of 1,010 leaves a room of 390, below the 1,400 minimum delivery. Its one
// source is sup-002. sup-003 is no source of it: here it gets a later PO line
// of the material and loses its country, so its replenishment cycle f, and with
// it the need date, is missing.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockSuppliers } from '@data/mockSuppliers';
import { NO_PERSON } from '@context/noPerson';
import { MockCommandService, applyPtiStockRefresh } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
import { CALL_OFF_TRIGGER_RULES } from '../../transitions/callOffTriggerRules';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { addDays, dayOf } from '../../engine/dates';
import { sdcClock } from '../../sdc';
import { POStatus } from '../types';
/** @import { QueryScope } from '../types' */

const MAT = 'RM-STEAR-7300';
const LINE = 'li-bl487';
const svc = new MockCommandService();
const reads = new MockProcurementService();

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const supplier = {
  personaType: 'supplier',
  supplierId: 'sup-003',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

/** @type {(() => void)[]} */
let restore = [];

/** @param {string} supplierId */
const dropCountry = (supplierId) => {
  const s = /** @type {{ country?: string }} */ (mockSuppliers.find((x) => x.id === supplierId));
  const was = s.country;
  restore.push(() => {
    s.country = was;
  });
  delete s.country;
};

/** @param {string} poNumber */
const poOf = (poNumber) => {
  const po = purchaseOrderStore.all().find((p) => p.poNumber === poNumber);
  if (!po) throw new Error(`${poNumber} missing from the seed`);
  return po;
};
/** @param {string} poNumber */
const closePo = (poNumber) =>
  purchaseOrderStore.update(poOf(poNumber).id, (p) => ({ ...p, status: POStatus.CLOSED }));
/**
 * A later line of the material on sup-003's PO-2026-00128.
 * @param {number} quantity
 * @param {string} [id]
 */
const addLaterLine = (quantity, id = LINE) =>
  purchaseOrderStore.update(poOf('PO-2026-00128').id, (p) => ({
    ...p,
    lineItems: [
      ...p.lineItems,
      {
        ...poOf('PO-2025-00116').lineItems[0],
        id,
        quantity,
        confirmedQty: quantity
      }
    ]
  }));
/**
 * Leaves `balance` on PO-2025-00116's line. 10,000 KG is called off there and
 * counts as received (the seeded receipt GR-2026-014), so nothing is on the
 * way; the ordered quantity stays above what was received, so ROP Fisik stands.
 * @param {number} balance
 */
const firstLineHolds = async (balance) => {
  const po = poOf('PO-2025-00116');
  purchaseOrderStore.update(po.id, (p) => ({
    ...p,
    lineItems: p.lineItems.map((l) =>
      l.materialCode === MAT ? { ...l, quantity: 10_000 + balance } : l
    )
  }));
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      poId: po.id,
      poLineId: 'li-016a',
      quantity: 10_000,
      needDate: addDays(dayOf(sdcClock.now()), 2),
      type: 'forecast'
    }
  });
  expect(res.status).toBe('done');
};

/** The only open PO line is sup-003's, and it has no need date. */
const onlyUndatedLine = (quantity = 20_000) => {
  addLaterLine(quantity);
  closePo('PO-2025-00116');
  closePo('PO-2026-01933');
  dropCountry('sup-003');
};
/**
 * sup-002's line gets a date; what it cannot give falls on sup-003's line.
 * @param {number} balance
 */
const oneDatedOneNot = async (balance) => {
  addLaterLine(20_000);
  await firstLineHolds(balance);
  closePo('PO-2026-01933');
  dropCountry('sup-003');
};

// BL-482d: enter PTI's max stock 1,400 for RM-STEAR-7300 (the planner's verb).
beforeEach(async () => {
  // BL-475 — the sample PO-2025-00116 is a one-delivery PO with a receipt; this
  // spec walks the call-off trigger on it, so it stands as an mrp call-offs PO.
  purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
  const res = await svc.dispatch(
    {
      personaType: 'buyer',
      supplierId: null,
      businessRoles: ['planning'],
      actor: NO_PERSON
    },
    {
      transitionId: 't_ptimaxstock_set',
      entity: 'ptiMaxStock',
      entityId: MAT,
      payload: { quantity: 1_400, startDate: '2026-08-31', reason: 'BL-487 fixture' }
    }
  );
  expect(res.status, res.reason).toBe('done');
});

afterEach(() => {
  for (const undo of restore) undo();
  restore = [];
  callOffStore.reset();
  purchaseOrderStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
  goodsReceiptStore.reset();
  ptiMaxStockStore.reset();
});

/**
 * @param {number} soh
 * @param {typeof CALL_OFF_TRIGGER_RULES} [rules]
 */
const setSoh = (soh, rules) =>
  applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: soh }], rules);
const B37 = { ...CALL_OFF_TRIGGER_RULES, reArm: /** @type {const} */ ('aboveRopFisik') };

const triggered = () =>
  callOffStore.all().filter((c) => c.materialCode === MAT && c.origin === 'ropFisik');
const last = () => callOffTriggerStore.lastFor(MAT);
const messages = async () => (await reads.getRopFisikPrRecommendations(buyer)).noNeedDate;
const prs = async () =>
  (await reads.getRopFisikPrRecommendations(buyer)).items.map((r) => [r.materialCode, r.prQty]);

/** The planner's own call-off on sup-003's line, with a typed date. */
const plannerCallOff = async (quantity = 390) => {
  const res = await svc.dispatch(buyer, {
    transitionId: 't_calloff_draft',
    entity: 'callOff',
    payload: {
      poId: poOf('PO-2026-00128').id,
      poLineId: LINE,
      quantity,
      needDate: addDays(dayOf(sdcClock.now()), 14),
      type: 'forecast'
    }
  });
  expect(res.reason).toBeUndefined();
  expect(res.status).toBe('done');
};

describe('rules 1 and 2 — no line has a need date', () => {
  it('makes no draft, records noNeedDate with a drafted quantity of 0, and says which line and why', async () => {
    onlyUndatedLine();
    setSoh(1010);
    expect(triggered()).toEqual([]);
    expect(last()).toMatchObject({ state: 'noNeedDate', callOffIds: [] });
    expect(last()?.figures.value).toMatchObject({ room: 390, quantity: 0 });
    expect(await messages()).toEqual([
      expect.objectContaining({
        materialCode: MAT,
        uom: 'KG',
        supplierId: 'sup-003',
        supplierName: 'Sample Fragrance House Indonesia',
        poNumber: 'PO-2026-00128',
        lineId: LINE,
        quantity: 390,
        reason: 'missingF'
      })
    ]);
  });

  it('known-good: with the country back, the same line is drafted and no message opens', async () => {
    addLaterLine(20_000);
    closePo('PO-2025-00116');
    closePo('PO-2026-01933');
    setSoh(1010);
    expect(triggered().map((c) => [c.poLineId, c.quantity])).toEqual([[LINE, 390]]);
    expect(last()?.state).toBe('drafted');
    expect(await messages()).toEqual([]);
  });
});

describe('rule 3 — one line has a need date and another does not', () => {
  it('drafts the dated line, names the other, and counts only the draft that exists', async () => {
    await oneDatedOneNot(200);
    setSoh(1010);
    const drafts = triggered();
    expect(drafts.map((c) => [c.poNumber, c.quantity])).toEqual([['PO-2025-00116', 200]]);
    expect(last()).toMatchObject({ state: 'drafted', callOffIds: [drafts[0]?.id] });
    expect(last()?.figures.value.quantity).toBe(200);
    // The minimum delivery is 1,400; the first line gives 200 of it.
    expect((await messages()).map((m) => [m.lineId, m.quantity])).toEqual([[LINE, 1200]]);
  });
});

describe('rule 4 — the PR recommendation', () => {
  it('noNeedDate leaves an open recommendation open', async () => {
    closePo('PO-2025-00116');
    closePo('PO-2026-01933');
    setSoh(1010);
    expect(await prs()).toEqual([[MAT, 390]]);
    addLaterLine(20_000);
    dropCountry('sup-003');
    setSoh(1000);
    expect(last()?.state).toBe('noNeedDate');
    expect(await prs()).toEqual([[MAT, 390]]);
  });

  it('a PR quantity from the same check is a recommendation beside the message', async () => {
    onlyUndatedLine(100);
    setSoh(1010);
    expect(last()?.state).toBe('noNeedDate');
    expect((await messages()).map((m) => m.quantity)).toEqual([100]);
    expect(await prs()).toEqual([[MAT, 290]]);
  });
});

describe('rule 5 — a check that made no draft does not use up the trigger', () => {
  it("'aboveRopFisik' stays armed, and drafts once the date can be calculated", () => {
    onlyUndatedLine();
    setSoh(1010, B37);
    expect(last()).toMatchObject({ state: 'noNeedDate', armed: true });
    for (const undo of restore) undo();
    setSoh(1000, B37);
    expect(triggered()).toHaveLength(1);
    expect(last()).toMatchObject({ state: 'drafted', armed: false });
  });
});

describe('rule 6 — each way a message closes', () => {
  it('stock is above ROP Fisik again', async () => {
    onlyUndatedLine();
    setSoh(1010);
    expect(await messages()).toHaveLength(1);
    setSoh(1450);
    expect(await messages()).toEqual([]);
  });

  it('released call-offs cover the need', async () => {
    await oneDatedOneNot(1300);
    setSoh(1010);
    // 1,300 of the 1,400 minimum delivery is drafted; 100 has no date.
    expect((await messages()).map((m) => m.quantity)).toEqual([100]);
    const draft = triggered()[0];
    const res = await svc.dispatch(buyer, {
      transitionId: 't_calloff_release_draft',
      entity: 'callOff',
      entityId: draft?.id,
      payload: {}
    });
    expect(res.status).toBe('done');
    expect(await messages()).toHaveLength(1);
    setSoh(1000);
    expect(last()?.state).toBe('covered');
    expect(await messages()).toEqual([]);
  });

  it('a later check drafts the line', async () => {
    onlyUndatedLine();
    setSoh(1010);
    for (const undo of restore) undo();
    setSoh(1000);
    expect(triggered().map((c) => c.poLineId)).toEqual([LINE]);
    expect(await messages()).toEqual([]);
  });

  it('a new call-off exists on that PO line, and an older one there does not count', async () => {
    onlyUndatedLine();
    await plannerCallOff(50);
    const before = callOffStore.all().find((c) => c.poLineId === LINE);
    await svc.dispatch(buyer, {
      transitionId: 't_calloff_dismiss',
      entity: 'callOff',
      entityId: before?.id,
      payload: { reason: 'Not needed' }
    });
    setSoh(1010);
    expect(await messages()).toHaveLength(1);
    await plannerCallOff();
    expect(await messages()).toEqual([]);
  });

  it('the planner’s call-off on the line, dismissed: the next check says it again', async () => {
    onlyUndatedLine();
    setSoh(1010);
    await plannerCallOff();
    const own = callOffStore.all().find((c) => c.poLineId === LINE);
    await svc.dispatch(buyer, {
      transitionId: 't_calloff_dismiss',
      entity: 'callOff',
      entityId: own?.id,
      payload: { reason: 'Not needed' }
    });
    setSoh(1010);
    expect(await messages()).toHaveLength(1);
  });
});

describe('rule 7 — a further update with the same result', () => {
  it('adds no second message and no second history row', async () => {
    onlyUndatedLine();
    setSoh(1010);
    const rows = callOffTriggerStore.all().length;
    setSoh(1010);
    expect(await messages()).toHaveLength(1);
    expect(callOffTriggerStore.all()).toHaveLength(rows);
  });

  it('a lower stock keeps one message, with the new quantity', async () => {
    onlyUndatedLine();
    setSoh(1010);
    setSoh(1000);
    expect((await messages()).map((m) => m.quantity)).toEqual([400]);
  });

  it('a line the later check no longer needs loses its message', async () => {
    onlyUndatedLine(300);
    addLaterLine(20_000, 'li-bl487b');
    setSoh(1010);
    expect((await messages()).map((m) => [m.lineId, m.quantity])).toEqual([
      [LINE, 300],
      ['li-bl487b', 90]
    ]);
    setSoh(1100);
    expect((await messages()).map((m) => [m.lineId, m.quantity])).toEqual([[LINE, 300]]);
  });
});

describe('who reads it, and what does not change', () => {
  it('a supplier reads no message', async () => {
    onlyUndatedLine();
    setSoh(1010);
    expect((await reads.getRopFisikPrRecommendations(supplier)).noNeedDate).toEqual([]);
  });

  it('the only source without a country is still noRop: no message', async () => {
    dropCountry('sup-002');
    setSoh(1010);
    expect(last()?.state).toBe('noRop');
    expect(triggered()).toEqual([]);
    expect(await messages()).toEqual([]);
  });

  it('the sample data drafts as before, with no message', async () => {
    setSoh(1010);
    expect(triggered().map((c) => [c.poNumber, c.quantity])).toEqual([['PO-2025-00116', 1400]]);
    expect(await messages()).toEqual([]);
  });
});
