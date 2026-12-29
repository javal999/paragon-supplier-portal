// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — EVENT STOCK SPLIT through the REAL command layer,
// stores and read models.
//
//   AC-1  the sample pair sup-007 × PK-PETB-8802 in the CNY window over
//         31 August 2026: strategic buffer 80,900, 50% → PTI 40,450 and
//         supplier 40,450; 0% → supplier keeps all, ROP Fisik unchanged (AC-3).
//   AC-2  during the event ROP Fisik is raised, max stock stays where it was,
//         the warning fires; in the hub week after the event both are back.
//   AC-4  no split recorded: every pair's figures are the baseline.
//   AC-5  ROP Order is the same before and after a split.
//   AC-6  outside the event a stock above ROP Fisik drafts nothing; with the
//         event running the hub drafts a call-off through applyPtiStockRefresh.
//   AC-7  the command layer refuses what the form refuses, and refuses a
//         supplier and a Procurement-only seat.
//   AC-8  one part missing holds the other; no part adds nothing; the split is
//         still recorded.
//   AC-9  the sample overlap week of 8 February 2027: the highest percentage
//         counts once.
//   AC-10 the Ramadan split raises ROP Fisik from the week of 8 February 2027
//         to the week of 8 March 2027 and not after it.
//   AC-11 every read path gives the same raised ROP Fisik; a call-off drafted
//         earlier keeps the figure of its own moment.
//   AC-12 on 31 August 2026 with 50% for typhoon sup-007 sees 40,450 of
//         PK-PETB-8802 marked Expected; ROP Fisik does not change yet.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, applyPtiStockRefresh } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { eventStockSplitStore } from './stores/eventStockSplitStore';
import { eventCalendarStore } from '../../transitions/eventCalendarStore';
import { osipParamStore } from './stores/osipParamStore';
import { ltpInputStore } from './stores/ltpInputStore';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffStore } from './stores/callOffStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { ropOrderAuditStore } from './stores/ropOrderAuditStore';
import { osipSafetyInputs } from './osipSafetyReadModel';
import { osipRopInputs, systemRopFigures } from './osipRopReadModel';
import { ptiMaxStockOf } from './ptiMaxStockReadModel';
import { supplierEventStock } from './eventStockSplitReadModel';
import { eventStockSplitTarget } from './targets/eventStockSplit';
import { eventKey } from '../../transitions/eventCalendarRules';
import { eventStockSplitKey } from '../../transitions/eventStockSplitRules';
import { osipSafety } from '../../transitions/osipSafetyRules';
import { OSIP_ROP_READ, osipRops } from '../../transitions/osipRopRules';
import { supplierRopInputs } from '../../transitions/callOffNeedDate';
import { sohCheck } from '../../transitions/callOffTriggerRules';
import { sdcClock } from '../../sdc';
import { dayOf } from '../../engine/dates';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
import { DataError } from '../types';
/** @import { QueryScope } from '../types' */
/** @import { EventStockEventKind } from '../../transitions/eventStockSplitRules' */

const svc = new MockCommandService();
const reads = new MockProcurementService();
const MAT = 'PK-PETB-8802';
const SUP = 'sup-007';

/** @type {QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const admin = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['admin'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const procurementOnly = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['procurement'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const buyerAll = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @param {string} supplierId @returns {QueryScope} */
const supplierSeat = (supplierId) => ({
  personaType: 'supplier',
  supplierId,
  businessRoles: [...PERSONA_SYSTEM_ROLES.supplier],
  actor: NO_PERSON
});

const resetAll = () => {
  eventStockSplitStore.reset();
  eventCalendarStore.reset();
  osipParamStore.reset();
  ltpInputStore.reset();
  ptiMaxStockStore.reset();
  ptiStockStore.reset();
  callOffStore.reset();
  callOffTriggerStore.reset();
  goodsReceiptStore.reset();
  purchaseOrderStore.reset();
  ropOrderAuditStore.reset();
  sdcClock.reset();
};
beforeEach(resetAll);
afterEach(() => {
  resetAll();
  sdcClock.reset();
});

/**
 * Record a split through the real verb.
 * @param {EventStockEventKind} kind
 * @param {number} pct
 * @param {string} [reason]
 * @param {string} [supplierId]
 * @param {string} [materialCode]
 */
const setSplit = (
  kind,
  pct,
  reason = 'Season cover agreed',
  supplierId = SUP,
  materialCode = MAT
) =>
  svc.dispatch(planner, {
    transitionId: 't_eventstocksplit_set',
    entity: 'eventStockSplit',
    entityId: eventStockSplitKey(kind, supplierId, materialCode),
    payload: { pct, reason }
  });

/**
 * Add or replace an event-calendar window through the real admin verb.
 * @param {string} kind
 * @param {string} startsOn
 * @param {string} endsOn
 * @param [string] reason
 */
const addWindow = (kind, startsOn, endsOn, reason = 'Sample window') =>
  svc.dispatch(admin, {
    transitionId: 't_eventcalendar_set',
    entity: 'eventCalendar',
    entityId: eventKey(/** @type {any} */ (kind), startsOn),
    payload: { kind, startsOn, endsOn, reason, setBy: NO_PERSON }
  });

/** The sample CNY window that runs in the hub week of 31 August 2026. */
const addCnyOverToday = () => addWindow('CNY', '2026-08-31', '2026-09-13', 'CNY window over today');

/** @param {string} [supplierId] @param {string} [materialCode] */
const figOf = (supplierId = SUP, materialCode = MAT) =>
  /** @type {import('../../transitions/osipRopRules').OsipRopFigures} */ (
    systemRopFigures().get(`${supplierId}|${materialCode}`)
  );

/** Every pair's figures at the hub clock, keyed supplierId|materialCode. */
const allFigures = () => systemRopFigures();

// ── AC-1 / AC-3 — the sample pair in the CNY window ──────────────────────────
describe('AC-1 / AC-3 — the split of the sample strategic buffer 80,900', () => {
  it('AC-1 · with the CNY window over 31 August 2026 and 50%, PTI keeps 40,450 and the supplier 40,450', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    const res = await setSplit('CNY', 50, 'Shared festive cover');
    expect(res.status, res.reason).toBe('done');
    const fig = figOf();
    expect(fig.buffers.strategic.value).toBe(80_900);
    expect(fig.eventStock).toMatchObject({
      kind: 'CNY',
      pct: 50,
      total: 80_900,
      pti: 40_450,
      supplier: 40_450,
      available: true
    });
    expect(fig.ropFisik.base).toBe(14_000);
    expect(fig.ropFisik.value).toBe(54_450);
  });

  it('AC-3 · at 0% ROP Fisik does not change and the supplier keeps the whole buffer', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 0, 'Supplier keeps it all')).status).toBe('done');
    const fig = figOf();
    expect(fig.ropFisik.value).toBe(14_000);
    expect(fig.eventStock).toMatchObject({ pti: 0, supplier: 80_900, total: 80_900 });
  });

  it('without a split recorded ROP Fisik is as today, even in the window', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    const fig = figOf();
    expect(fig.eventStock).toMatchObject({ kind: null, pct: null, pti: 0 });
    expect(fig.ropFisik.value).toBe(14_000);
  });
});

// ── AC-2 — raised ROP Fisik, unchanged max stock, the warning on and off ────
describe('AC-2 — during the event ROP Fisik rises and max stock stays; after it both are back', () => {
  it('the raised ROP Fisik is 54,450; max stock (calculated and entered) stays; in the week after the event no PTI part is added, the week’s base ROP Fisik stands and the warning is gone', async () => {
    const calcBefore = ptiMaxStockOf(MAT);
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50)).status).toBe('done');

    const during = figOf();
    expect(during.ropFisik.value).toBe(54_450);
    // Max (DRC-10) on osipRops did not move, and the calculated PTI max stock
    // does not count PTI's event part either.
    expect(during.max.value).toBe(calcBefore.calculated);
    expect(ptiMaxStockOf(MAT).value).toBe(calcBefore.value);
    expect(ptiMaxStockOf(MAT).calculated).toBe(calcBefore.calculated);

    // Enter PTI max stock 50,000: above the normal ROP Fisik, below the raised one.
    const entered = await svc.dispatch(planner, {
      transitionId: 't_ptimaxstock_set',
      entity: 'ptiMaxStock',
      entityId: MAT,
      payload: { quantity: 50_000, startDate: dayOf(sdcClock.now()), reason: 'Monthly review' }
    });
    expect(entered.status).toBe('done');
    expect(ptiMaxStockOf(MAT).value).toBe(50_000);
    expect(during.ropFisik.value).toBeGreaterThan(50_000);

    // The hub week after the event (window ends Sunday 13 September 2026): no
    // PTI part is added; the base ROP Fisik of that week stands and is below
    // the entered max stock 50,000, so the warning is gone.
    sdcClock.set('2026-09-21T12:00:00.000Z');
    const after = figOf();
    expect(after.eventStock.pti).toBe(0);
    expect(after.eventStock.kind).toBeNull();
    expect(after.ropFisik.value).toBe(after.ropFisik.base ?? 0);
    expect(after.ropFisik.value).toBeLessThan(50_000);
    expect(ptiMaxStockOf(MAT).value).toBe(50_000);
  });
});

// ── AC-5 — ROP Order is the same before and after a split ────────────────────
describe('AC-5 — ROP Order does not change with a split', () => {
  it('ROP Order of every pair is the same before and after recording 50% for CNY', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    /** @param {Map<string, import('../../transitions/osipRopRules').OsipRopFigures>} figs */
    const orders = (figs) => Object.fromEntries([...figs].map(([k, f]) => [k, f.ropOrder.value]));
    const before = orders(allFigures());
    expect((await setSplit('CNY', 50)).status).toBe('done');
    expect(orders(allFigures())).toEqual(before);
    // And the strategic figure the split divides is still inside ROP Order once.
    const fig = figOf();
    expect(fig.ropOrder.strategic).toBe(80_900);
  });
});

// ── AC-6 — the hub drafts a call-off while the event runs, not outside it ────
describe('AC-6 — the trigger drafts at the raised ROP Fisik during the event and not outside it', () => {
  const TRIG = 'RM-STEAR-7300';
  const TRIG_SUP = 'sup-002';

  it('at stock 1,100 against ROP Fisik 1,145 the check is at or below; against 1,000 it is not', () => {
    const records = [{ materialCode: 'M-X', plant: /** @type {const} */ ('J6'), ptiSoh: 1_100 }];
    expect(sohCheck(records, 1_145).atOrBelow).toBe(true);
    expect(sohCheck(records, 1_000).atOrBelow).toBe(false);
  });

  it('RM-STEAR-7300: stock 2,000 drafts nothing outside the event and one call-off inside it', async () => {
    // BL-475 — the sample PO-2025-00116 is a one-delivery PO with a receipt;
    // stand it as an mrp call-offs PO, as callOffTrigger.test.js does.
    purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
    const max = await svc.dispatch(planner, {
      transitionId: 't_ptimaxstock_set',
      entity: 'ptiMaxStock',
      entityId: TRIG,
      payload: { quantity: 5_000, startDate: dayOf(sdcClock.now()), reason: 'Monthly review' }
    });
    expect(max.status, max.reason).toBe('done');
    expect((await setSplit('Typhoon', 50, 'Pre-landfall cover', TRIG_SUP, TRIG)).status).toBe(
      'done'
    );
    /** @returns {import('../types').CallOff[]} */
    const triggered = () =>
      callOffStore
        .all()
        .filter((c) => c.materialCode === TRIG && c.origin === 'ropFisik' && c.status === 'Draft');

    // Outside the event: the typhoon window (28 Sep – 12 Oct) has not started.
    const base = figOf(TRIG_SUP, TRIG);
    expect(base.ropFisik.value).toBe(1_400);
    expect(base.eventStock.pti).toBe(0);
    applyPtiStockRefresh([{ materialCode: TRIG, plant: 'J6', ptiSoh: 2_000 }]);
    expect(triggered()).toHaveLength(0);

    // With a CNY window over 31 August 2026 the event runs: PTI's part is added
    // and the same stock 2,000 is now at or below the raised ROP Fisik.
    expect((await addCnyOverToday()).status).toBe('done');
    expect(
      (await setSplit('CNY', 50, 'Late surge cover', TRIG_SUP, TRIG)).status,
      'CNY split'
    ).toBe('done');
    const raised = figOf(TRIG_SUP, TRIG);
    expect(raised.eventStock.pti).toBeGreaterThan(0);
    expect(raised.ropFisik.value).toBe(1_400 + raised.eventStock.pti);
    expect(raised.ropFisik.value).toBeGreaterThanOrEqual(2_000);

    applyPtiStockRefresh([{ materialCode: TRIG, plant: 'J6', ptiSoh: 2_000 }]);
    const drafts = triggered();
    expect(drafts).toHaveLength(1);
    expect(drafts[0].quantity).toBe(1_400);
    expect(drafts[0].trigger?.value.ropFisik).toBe(raised.ropFisik.value);
    expect(drafts[0].trigger?.value.eventStock).toEqual([
      { supplierId: TRIG_SUP, kind: 'CNY', pti: raised.eventStock.pti }
    ]);
  });
});

// ── AC-7 — refusals by the command layer ─────────────────────────────────────
describe('AC-7 — the command layer refuses what the form refuses; roles', () => {
  it.each([
    [-1, 'Season cover', 'EVENT_STOCK_SPLIT_PCT_INVALID'],
    [101, 'Season cover', 'EVENT_STOCK_SPLIT_PCT_INVALID'],
    [50, '   ', 'EVENT_STOCK_SPLIT_REASON_REQUIRED']
  ])('pct %s and reason %j is refused with %s and nothing is stored', async (pct, reason, code) => {
    const res = await setSplit('CNY', pct, reason);
    expect(res.status).toBe('failed');
    expect(res.reason).toContain(code);
    expect(eventStockSplitStore.all()).toHaveLength(0);
  });

  it('a missing percentage is refused', async () => {
    const res = await svc.dispatch(planner, {
      transitionId: 't_eventstocksplit_set',
      entity: 'eventStockSplit',
      entityId: eventStockSplitKey('CNY', SUP, MAT),
      payload: { reason: 'Season cover' }
    });
    expect(res.status).toBe('failed');
    expect(res.reason).toContain('EVENT_STOCK_SPLIT_PCT_INVALID');
    expect(eventStockSplitStore.all()).toHaveLength(0);
  });

  it('a Procurement-only seat cannot record a split', async () => {
    const res = await svc.dispatch(procurementOnly, {
      transitionId: 't_eventstocksplit_set',
      entity: 'eventStockSplit',
      entityId: eventStockSplitKey('CNY', SUP, MAT),
      payload: { pct: 50, reason: 'Season cover' }
    });
    expect(res.status).toBe('failed');
    expect(eventStockSplitStore.all()).toHaveLength(0);
  });

  it('a supplier seat cannot record a split', async () => {
    // The dispatcher's supplier arm throws SCOPE_DENIED on an owner-less row (§86).
    let refused = false;
    try {
      const role = await svc.dispatch(supplierSeat(SUP), {
        transitionId: 't_eventstocksplit_set',
        entity: 'eventStockSplit',
        entityId: eventStockSplitKey('CNY', SUP, MAT),
        payload: { pct: 50, reason: 'Season cover' }
      });
      refused = role.status === 'failed';
    } catch (e) {
      refused = e instanceof DataError;
    }
    expect(refused).toBe(true);
    expect(eventStockSplitStore.all()).toHaveLength(0);
    // and the target's scope denies a supplier too (owner-less target, §86).
    expect(eventStockSplitTarget.readScopeOwner(eventStockSplitKey('CNY', SUP, MAT))).toBeNull();
  });

  it('the Material Planner records it and the row keeps the percentage, reason, time and who', async () => {
    expect((await setSplit('CNY', 50, 'First split')).status).toBe('done');
    const at = sdcClock.now();
    expect((await setSplit('CNY', 70, 'Second split')).status).toBe('done');
    const rows = eventStockSplitStore.forKey(eventStockSplitKey('CNY', SUP, MAT));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      pct: 50,
      reason: 'First split',
      setAt: at,
      setBy: NO_PERSON
    });
    expect(rows[1]).toMatchObject({
      pct: 70,
      previous: 50,
      reason: 'Second split',
      setAt: at,
      setBy: NO_PERSON
    });
    // the latest row is in force; the earlier row is never overwritten
    expect(eventStockSplitStore.inForce(eventStockSplitKey('CNY', SUP, MAT))?.pct).toBe(70);
  });

  it('an unknown supplier or material is not an addressable entity', async () => {
    let refused = false;
    try {
      const res = await svc.dispatch(planner, {
        transitionId: 't_eventstocksplit_set',
        entity: 'eventStockSplit',
        entityId: eventStockSplitKey('CNY', 'sup-999', MAT),
        payload: { pct: 50, reason: 'Season cover' }
      });
      refused = res.status === 'failed';
    } catch (e) {
      refused = e instanceof DataError;
    }
    expect(refused).toBe(true);
    expect(eventStockSplitStore.all()).toHaveLength(0);
  });
});

// ── AC-8 — a missing part and no part at all ─────────────────────────────────
describe('AC-8 — a missing strategic part holds the other; with no part the split is still recorded', () => {
  it('with the CNY window over 31 August 2026 and LTP Festive not uploaded, the quantity holds the material part and names festive', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50)).status).toBe('done');
    const fig = figOf();
    // LTP Festive is not uploaded for any sample material.
    expect(fig.buffers.strategic.missing).toContain('festive');
    expect(fig.eventStock).toMatchObject({
      available: true,
      total: 80_900,
      pti: 40_450,
      supplier: 40_450,
      missing: ['festive']
    });
  });

  it('with no part available (Ramadan week, festive missing, Material Buffer off) the split is recorded and adds nothing', async () => {
    // The week of 8 March 2027 is Ramadan to Lebaran, after the sample CNY
    // window (ends 14 February 2027): the Material Buffer is off that week.
    sdcClock.set('2027-03-08T12:00:00.000Z');
    const res = await setSplit('Ramadan', 50, 'Lebaran cover');
    expect(res.status, res.reason).toBe('done');
    expect(eventStockSplitStore.forKey(eventStockSplitKey('Ramadan', SUP, MAT))).toHaveLength(1);
    const fig = figOf();
    expect(fig.eventStock.kind).toBe('Ramadan');
    expect(fig.eventStock.available).toBe(false);
    expect(fig.eventStock.missing).toContain('festive');
    expect(fig.eventStock.pti).toBe(0);
    expect(fig.ropFisik.value).toBe(fig.ropFisik.base);
  });

  it('the planner records a split on 31 August 2026 with no event running and no part available', async () => {
    expect(
      eventCalendarStore
        .inForce()
        .some((e) => e.startsOn <= '2026-09-06' && e.endsOn >= '2026-08-31')
    ).toBe(false);
    const res = await setSplit('CNY', 50, 'Decided early');
    expect(res.status, res.reason).toBe('done');
    const fig = figOf();
    expect(fig.eventStock.available).toBe(false);
    expect(fig.ropFisik.value).toBe(14_000);
  });
});

// ── AC-9 — the sample overlap week of 8 February 2027 ────────────────────────
describe('AC-9 — 50% CNY and 30% Ramadan in the week of 8 February 2027: the highest counts once', () => {
  it('PTI’s part is 50% of the week’s strategic buffer, once', async () => {
    sdcClock.set('2027-02-08T12:00:00.000Z');
    expect((await setSplit('CNY', 50, 'CNY split')).status).toBe('done');
    expect((await setSplit('Ramadan', 30, 'Ramadan split')).status).toBe('done');
    const fig = figOf();
    const total = fig.buffers.strategic.value ?? 0;
    expect(total).toBeGreaterThan(0);
    expect(fig.eventStock.kind).toBe('CNY');
    expect(fig.eventStock.pct).toBe(50);
    const once = Math.ceil((total * 50) / 100);
    expect(fig.eventStock.pti).toBe(once);
    expect(fig.ropFisik.value).toBe((fig.ropFisik.base ?? 0) + once);
    expect(fig.eventStock.supplier).toBe(total - once);
    // Not PTI's 50% plus its 30% of the same buffer.
    expect(fig.eventStock.pti).toBeLessThan(
      Math.ceil((total * 50) / 100) + Math.ceil((total * 30) / 100)
    );
  });
});

// ── AC-10 — the Ramadan weeks with the sample calendar ───────────────────────
describe('AC-10 — Ramadan raises ROP Fisik from the week of 8 February 2027 to the week of 8 March 2027', () => {
  /** @param {string} iso */
  const at = (iso) => {
    sdcClock.set(iso);
    return figOf();
  };

  it('raised in the weeks of 8 February 2027 and 8 March 2027, not in the week before nor the week after', async () => {
    expect((await setSplit('Ramadan', 50, 'Lebaran cover')).status).toBe('done');
    const before = at('2027-02-01T12:00:00.000Z');
    expect(before.eventStock.kind).toBeNull();
    expect(before.ropFisik.value).toBe(before.ropFisik.base ?? 0);
    const first = at('2027-02-08T12:00:00.000Z');
    expect(first.eventStock.kind).toBe('Ramadan');
    expect(first.ropFisik.value).toBe((first.ropFisik.base ?? 0) + first.eventStock.pti);
    expect(first.eventStock.pti).toBeGreaterThan(0);
    const last = at('2027-03-08T12:00:00.000Z');
    expect(last.eventStock.kind).toBe('Ramadan');
    expect(last.ropFisik.value).toBe((last.ropFisik.base ?? 0) + last.eventStock.pti);
    const after = at('2027-03-15T12:00:00.000Z');
    expect(after.eventStock.kind).toBeNull();
    expect(after.ropFisik.value).toBe(after.ropFisik.base ?? 0);
  });
});

// ── AC-11 — every reader gives the same figure; a draft keeps its own ────────
describe('AC-11 — every read path gives the same raised ROP Fisik; a draft keeps its own moment', () => {
  it('systemRopFigures, osipSafetyInputs + osipRops, supplierRopInputs and the safety stock read agree', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50)).status).toBe('done');
    const raised = figOf();
    expect(raised.ropFisik.value).toBe(54_450);
    expect(raised.eventStock.pti).toBe(40_450);

    // The read the Safety stock targets page and the call-off need date use.
    const osip = osipSafetyInputs();
    const m = osip.get(MAT);
    const s = m?.suppliers.find((x) => x.supplierId === SUP);
    const rop = osipRopInputs([MAT]).get(MAT);
    expect(s?.eventStockPct).toBe(50);
    expect(s?.eventStockKind).toBe('CNY');
    const npd = /** @type {any} */ (rop).npd[OSIP_ROP_READ.npdRule].npd;
    const shop = osipRops(
      /** @type {any} */ (s),
      osipSafety(/** @type {any} */ ({ ...s, npd })),
      /** @type {any} */ (rop).level.level
    );
    expect(shop.ropFisik.value).toBe(raised.ropFisik.value);
    expect(shop.eventStock).toEqual(raised.eventStock);

    // supplierRopInputs (the call-off draft and the default need date read it).
    const bases = supplierRopInputs(/** @type {any} */ (m), /** @type {any} */ (rop));
    const sup = bases.find((b) => b.supplierId === SUP);
    expect(sup?.ropFisik).toBe(54_450);
    expect(sup?.eventStock).toEqual(raised.eventStock);

    // The safety stock read the planner page renders.
    const ss = await reads.getSafetyStock(buyerAll);
    const row = ss?.materials.find((x) => x.materialCode === MAT);
    const pageSup = row?.osip.suppliers.find((x) => x.supplierId === SUP);
    const pageFig = osipRops(
      /** @type {any} */ (pageSup),
      osipSafety(/** @type {any} */ ({ ...pageSup, npd })),
      /** @type {any} */ (row).rop.level.level
    );
    expect(pageFig.ropFisik.value).toBe(54_450);
  });

  it('a call-off drafted during the event keeps the figure of its own moment after the event', async () => {
    purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
    const TRIG = 'RM-STEAR-7300';
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50, 'Late surge cover', 'sup-002', TRIG)).status).toBe('done');
    const raised = figOf('sup-002', TRIG);
    expect(raised.eventStock.pti).toBeGreaterThan(0);
    applyPtiStockRefresh([{ materialCode: TRIG, plant: 'J6', ptiSoh: 1010 }]);
    const draft = callOffStore
      .all()
      .find((c) => c.materialCode === TRIG && c.origin === 'ropFisik' && c.status === 'Draft');
    expect(draft?.trigger?.value.ropFisik).toBe(raised.ropFisik.value);
    expect(draft?.trigger?.value.eventStock).toEqual([
      { supplierId: 'sup-002', kind: 'CNY', pti: raised.eventStock.pti }
    ]);

    // The hub week after the event: live ROP Fisik is back; the draft keeps its figure.
    sdcClock.set('2026-09-21T12:00:00.000Z');
    expect(figOf('sup-002', TRIG).ropFisik.value).toBe(1_400);
    expect(draft?.trigger?.value.ropFisik).toBe(raised.ropFisik.value);
  });
});

// ── AC-12 — the supplier sees the upcoming typhoon window, Expected ──────────
describe('AC-12 — on 31 August 2026 the typhoon window has not started', () => {
  it('with 50% for typhoon sup-007 sees 40,450 of PK-PETB-8802 marked Expected, and ROP Fisik does not change yet', async () => {
    expect((await setSplit('Typhoon', 50, 'Pre-landfall cover')).status).toBe('done');
    const byMaterial = supplierEventStock(SUP, [MAT]);
    const items = byMaterial.get(MAT) ?? [];
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'Typhoon',
      startsOn: '2026-09-28',
      endsOn: '2026-10-12',
      status: 'upcoming',
      expected: true,
      pct: 50,
      quantity: 40_450,
      total: 80_900,
      available: true
    });
    // ROP Fisik does not change yet.
    expect(figOf().ropFisik.value).toBe(14_000);
    expect(figOf().eventStock.pti).toBe(0);
  });

  it('the supplier inventory read carries it on the supplier’s own rows only', async () => {
    expect((await setSplit('Typhoon', 50, 'Pre-landfall cover')).status).toBe('done');
    expect(
      (await setSplit('Typhoon', 50, 'Other supplier', 'sup-002', 'RM-STEAR-7300')).status
    ).toBe('done');
    const page = await reads.getInventory(supplierSeat(SUP));
    const row = page.items.find((p) => p.materialCode === MAT);
    expect(row?.eventStock).toEqual([
      expect.objectContaining({ kind: 'Typhoon', expected: true, quantity: 40_450 })
    ]);
    expect(
      page.items.some(
        (p) => p.eventStock?.some((e) => e.kind === 'Typhoon') && p.materialCode !== MAT
      )
    ).toBe(false);
    // Another supplier's split is not this supplier's.
    expect(supplierEventStock('sup-002', [MAT]).get(MAT)).toBeUndefined();
  });

  it('the supplier view shows the running event without Expected, and nothing for a past window', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50, 'CNY cover')).status).toBe('done');
    const items = supplierEventStock(SUP, [MAT]).get(MAT) ?? [];
    const cny = items.find((i) => i.kind === 'CNY');
    expect(cny).toMatchObject({
      status: 'running',
      expected: false,
      startsOn: '2026-08-31',
      endsOn: '2026-09-13'
    });
    expect(cny?.quantity).toBe(40_450);
    // The typhoon window is still upcoming at the same time.
    expect(items.find((i) => i.kind === 'Typhoon')).toBeUndefined();
  });
});

// ── The split stays with the kind when the administrator moves a window ──────
describe('BL-482c — a split belongs to the kind of event, so it stays when the window moves', () => {
  it('replacing the CNY window dates keeps the CNY split in force', async () => {
    expect((await addWindow('CNY', '2026-08-31', '2026-09-06', 'First window')).status).toBe(
      'done'
    );
    expect((await setSplit('CNY', 50, 'CNY cover')).status).toBe('done');
    expect(figOf().eventStock).toMatchObject({ kind: 'CNY', pti: 40_450 });
    // The administrator moves the end date of the same window (same kind and start).
    expect((await addWindow('CNY', '2026-08-31', '2026-09-20', 'Moved end')).status).toBe('done');
    const fig = figOf();
    expect(fig.eventStock).toMatchObject({ kind: 'CNY', pti: 40_450 });
    expect(fig.ropFisik.value).toBe(54_450);
    // The supplier view shows the moved window dates.
    expect(supplierEventStock(SUP, [MAT]).get(MAT)?.[0]).toMatchObject({
      kind: 'CNY',
      endsOn: '2026-09-20'
    });
  });

  it('the same split applies to a later window of the same kind', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50, 'CNY cover')).status).toBe('done');
    // The sample CNY window of February 2027 runs the same split, five months later.
    sdcClock.set('2027-02-08T12:00:00.000Z');
    const fig = figOf();
    expect(fig.eventStock.kind).toBe('CNY');
    expect(fig.eventStock.pti).toBe(Math.ceil(((fig.buffers.strategic.value ?? 0) * 50) / 100));
  });
});
