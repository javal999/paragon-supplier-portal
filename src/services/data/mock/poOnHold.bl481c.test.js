// ────────────────────────────────────────────────────────────────────────────
// BL-481c — PO On Hold and its 14 days follow the PO end date, through the
// REAL read and command services on the hub's day (2026-08-31) and on the days
// the criteria name. The controlled scenario is PO-2026-00194 (sup-016,
// PK-CART-9910, line li-194a): a `callOffs` PO with no DA and no forecast line,
// so its plan has no figures and its whole open quantity is the leftover.
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, commandAuditSink } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { allPoOnHoldFigures } from './poOnHoldReadModel';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { osipParamStore } from './stores/osipParamStore';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { consumptionStore } from './stores/consumptionStore';
import { maxStockStore } from '../../transitions/maxStock';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
import { openSupplyIndex } from '../../transitions/supplyBelowDemandRules';
import { withCallOffLines } from '../../transitions/callOffLines';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { fulfilmentWindow } from '../../transitions/fulfilmentWindow';
import { sdcClock } from '../../sdc';
import { NO_PERSON } from '@context/noPerson';

const svc = new MockCommandService();
const reads = new MockProcurementService();

/** @type {import('../types').QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
/** @param {string} supplierId @returns {import('../types').QueryScope} */
const supplierSeat = (supplierId) => ({
  personaType: 'supplier',
  supplierId,
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
});
const sup7 = supplierSeat('sup-016'); // the supplier of PO-2026-00194

// PO-2026-00194: sup-016, PK-CART-9910, line li-194a, open 4,000, confirmed
// delivery 2026-07-20, validity end date 2026-08-10 (route callOffs).
const KEY = 'sup-016|PK-CART-9910|li-194a';
const LINE = { supplierId: 'sup-016', materialCode: 'PK-CART-9910', poLineId: 'li-194a' };

/** @param {string} day `YYYY-MM-DD` */
const setClock = (day) => sdcClock.set(`${day}T12:00:00.000Z`);

/** Update PO-2026-00194 (top-level fields and the line's quantity). */
/** @param {Record<string, unknown>} [patch] @param {Record<string, unknown>} [linePatch] */
const setPo194 = (patch = {}, linePatch = {}) =>
  purchaseOrderStore.update('po-194', (p) => ({
    ...p,
    ...patch,
    ...(Object.keys(linePatch).length > 0
      ? { lineItems: p.lineItems.map((l) => (l.id === 'li-194a' ? { ...l, ...linePatch } : l)) }
      : {})
  }));

/** @param {import('../types').QueryScope} [scope] */
const rows = async (scope = planner) => (await reads.getPoOnHold(scope)).items;
/** @param {string} key */
const rowOf = async (key = KEY, scope = planner) =>
  (await rows(scope)).find((r) => r.key === key && !r.closed);
/** @param {string} decisionId */
const closedOf = async (decisionId) =>
  (await rows()).find((r) => r.closed && r.decision?.id === decisionId);

/** @param {Record<string, unknown>} [payload] @param {import('../types').QueryScope} [scope] */
const suggest = (payload = {}, scope = planner) =>
  svc.dispatch(scope, {
    transitionId: 't_poonhold_suggest',
    entity: 'poOnHoldDecision',
    payload: { ...LINE, option: 'fsOnly', ...payload }
  });
/** @param {string} decisionId @param {string} option @param {import('../types').QueryScope} [scope] */
const choose = (decisionId, option, scope = sup7) =>
  svc.dispatch(scope, {
    transitionId: 't_poonhold_choose',
    entity: 'poOnHoldDecision',
    entityId: decisionId,
    payload: { option }
  });
/** @param {number} value grace setting of sup-016 PK-CART-9910 */
const setGrace = (value) =>
  svc.dispatch(planner, {
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: 'grace|sup-016|PK-CART-9910',
    payload: { osipParamValue: value }
  });
const made = () => callOffStore.all().filter((c) => c.origin === 'poOnHold');

beforeEach(() => {
  sdcClock.reset();
  poOnHoldStore.reset();
  callOffStore.reset();
  osipParamStore.reset();
  purchaseOrderStore.reset();
  consumptionStore.reset();
  maxStockStore.reset();
  ptiMaxStockStore.reset();
  commandAuditSink.clear();
});

afterEach(() => {
  sdcClock.reset();
  poOnHoldStore.reset();
  callOffStore.reset();
  osipParamStore.reset();
  purchaseOrderStore.reset();
  consumptionStore.reset();
  maxStockStore.reset();
  ptiMaxStockStore.reset();
  commandAuditSink.clear();
});

describe('BL-481c — the sample row and the 6-month PO (AC-2)', () => {
  it('the sample PO-2026-00194 is a PO On Hold row at once, with the validity end date as its end date', async () => {
    const r = await rowOf();
    expect(r).toMatchObject({
      poNumber: 'PO-2026-00194',
      endDate: '2026-08-10',
      endDateSource: 'validity',
      leftoverState: 'onHold',
      reconciliationDate: '2026-08-24',
      qty: 4000,
      planUsed: 0,
      planShort: false
    });
    expect(r?.grace.dueDay).toBe('2026-08-25');
  });

  it('AC-2: a PO that ends in 6 months with a plan that uses all of it by then has leftover 0 and no row', async () => {
    // Sample PO-2026-01910 (sup-007, 2000028400): ends 2027-03-01, open 296,496;
    // DA inside the lead time and LTP A after it cover it before the end date.
    setClock('2026-08-31');
    const all = await rows();
    expect(all.some((r) => r.poNumber === 'PO-2026-01910')).toBe(false);
    const fig = allPoOnHoldFigures().find((f) => f.key === 'sup-007|2000028400');
    expect(fig?.qty).toBe(0);
    expect(fig?.planUsedQty).toBe(fig?.ospo);
  });
});

describe('BL-481c — AC-4: the states across the end date and the reconciliation date', () => {
  beforeEach(() => {
    setPo194({
      confirmedDeliveryDate: '2026-12-31',
      requestedDeliveryDate: '2026-12-31',
      validityEndDate: undefined
    });
    setPo194({}, { quantity: 170_000 });
  });

  it('AC-4 end date 2026-12-31: Expected leftover on 2026-12-31; In grace on 2027-01-01 and 2027-01-14; PO On Hold on 2027-01-15; reconciliation date 2027-01-14 on all', async () => {
    const check = async (/** @type {string} */ day, /** @type {string} */ state) => {
      setClock(day);
      const r = await rowOf();
      expect(r?.leftoverState, day).toBe(state);
      expect(r?.reconciliationDate, day).toBe('2027-01-14');
      expect(r?.qty, day).toBe(170_000);
    };
    await check('2026-12-31', 'expected');
    await check('2027-01-01', 'inGrace');
    await check('2027-01-14', 'inGrace');
    await check('2027-01-15', 'onHold');
  });
});

describe('BL-481c — AC-5: an Expected leftover refuses a suggestion, naming the end date', () => {
  beforeEach(() => {
    setPo194({
      confirmedDeliveryDate: '2026-12-31',
      requestedDeliveryDate: '2026-12-31',
      validityEndDate: undefined
    });
  });

  it('AC-5 the command layer refuses a suggestion and the text names the end date', async () => {
    expect((await rowOf())?.leftoverState).toBe('expected');
    const res = await suggest();
    expect(res.status).toBe('failed');
    expect(String(res.reason)).toMatch(/PO_ON_HOLD_EXPECTED_LEFTOVER/);
    expect(String(res.reason)).toContain('2026-12-31');
    expect(poOnHoldStore.all()).toHaveLength(0);
  });
});

describe('BL-481c — AC-6: an old PO read for the first time counts its 14 days from its end date', () => {
  it('AC-6 end date 2026-08-10: all 15,000 open are PO On Hold at once, since 2026-08-25', async () => {
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: undefined
    });
    setPo194({}, { quantity: 15_000 });
    setClock('2026-08-31');
    const r = await rowOf();
    expect(r).toMatchObject({ qty: 15_000, leftoverState: 'onHold' });
    expect(r?.grace.dueDay).toBe('2026-08-25');
  });

  it('AC-6 end date 2026-08-21: the quantity is In grace until 2026-09-04', async () => {
    setPo194({
      confirmedDeliveryDate: '2026-08-21',
      requestedDeliveryDate: '2026-08-21',
      validityEndDate: undefined
    });
    setPo194({}, { quantity: 15_000 });
    setClock('2026-08-31');
    const r = await rowOf();
    expect(r).toMatchObject({ qty: 15_000, leftoverState: 'inGrace' });
    expect(r?.reconciliationDate).toBe('2026-09-04');
    expect(r?.grace.dueDay).toBe('2026-09-05');
  });
});

describe('BL-481c — AC-7, AC-8, AC-9: one state and one 14 days per PO line', () => {
  it('AC-7 a supplier with 2 PO lines: one ended 20 days ago, one ends in 2 months with a leftover → 2 rows; the end of the first takes nothing from the second', async () => {
    // Line 1: po-194, ended 2026-08-11 (20 days before the hub day), open 4,000.
    setPo194({
      confirmedDeliveryDate: '2026-08-11',
      requestedDeliveryDate: '2026-08-11',
      validityEndDate: undefined
    });
    // Line 2: another PO of the same supplier and material, ending in 2 months.
    purchaseOrderStore.update('po-131', (p) => ({
      ...p,
      id: 'po-131',
      poNumber: 'PO-2026-90002',
      documentType: 'mrp',
      supplierId: 'sup-016',
      supplierName: 'PT Sample Active Ingredient Indonesia (illustrative)',
      status: 'Confirmed',
      orderDate: '2026-08-01',
      requestedDeliveryDate: '2026-10-31',
      confirmedDeliveryDate: '2026-10-31',
      lineItems: [
        {
          id: 'li-900b',
          materialCode: 'PK-CART-9910',
          description: 'Shipper Box — Emina Bright Stuff Range (12-pack)',
          quantity: 7000,
          uom: 'PCS',
          unitPrice: 2500,
          confirmedQty: 7000
        }
      ]
    }));
    const pair = (await rows()).filter(
      (r) => !r.closed && r.key.startsWith('sup-016|PK-CART-9910|')
    );
    expect(pair).toHaveLength(2);
    const dates = (await rows()).filter(
      (r) => r.supplierId === 'sup-016' && r.materialCode === 'PK-CART-9910' && !r.closed
    );
    expect(dates.map((r) => [r.lineId, r.leftoverState, r.endDate]).sort()).toEqual([
      ['li-194a', 'onHold', '2026-08-11'],
      ['li-900b', 'expected', '2026-10-31']
    ]);
    // Grace 0 on the pair: the suggestion on the on-hold line applies at once.
    await setGrace(0);
    const res = await suggest({ poLineId: 'li-194a' });
    expect(res.status).not.toBe('failed');
    expect(made()).toHaveLength(1);
    expect(made()[0]?.lines?.map((l) => [l.poLineId, l.quantity])).toEqual([['li-194a', 4000]]);
    const second = (await rows()).find((r) => r.key === 'sup-016|PK-CART-9910|li-900b');
    expect(second).toMatchObject({ qty: 7000, leftoverState: 'expected', ospo: 7000 });
  });

  it('AC-8 a leftover in grace that goes to 0 on day 5 and comes back on day 9 is on day 9 of 14, not day 1', async () => {
    // End date 2026-08-10: day 1 is 2026-08-11, day 5 is 2026-08-15, day 9 is 2026-08-19.
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: undefined
    });
    setClock('2026-08-15');
    const day5 = await rowOf();
    expect(day5?.grace.firstDay).toBe('2026-08-11');
    expect(day5?.leftoverState).toBe('inGrace');
    // Leftover to 0 on day 5: the open quantity is gone, the row leaves the list.
    setPo194({}, { quantity: 0 });
    expect(await rowOf()).toBeUndefined();
    // Back on day 9.
    setPo194({}, { quantity: 4000 });
    setClock('2026-08-19');
    const day9 = await rowOf();
    expect(day9?.grace.firstDay).toBe('2026-08-11');
    expect(day9?.grace.dueDay).toBe('2026-08-25');
    expect(day9?.grace.daysLeft).toBe(6); // 14 − 6 + 1 = day 9
    expect(day9?.leftoverState).toBe('inGrace');
  });

  it('AC-9 a confirmed delivery date changed on day 5 of the grace does not move the end of the 14 days', async () => {
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: undefined
    });
    setClock('2026-08-15'); // day 5
    const before = await rowOf();
    expect(before).toMatchObject({
      grace: { firstDay: '2026-08-11', dueDay: '2026-08-25' },
      leftoverState: 'inGrace',
      reconciliationDate: '2026-08-24'
    });
    setPo194({ confirmedDeliveryDate: '2026-08-20', requestedDeliveryDate: '2026-08-20' });
    const after = await rowOf();
    expect(after?.grace.firstDay).toBe('2026-08-11');
    expect(after?.grace.dueDay).toBe('2026-08-25');
    expect(after?.reconciliationDate).toBe('2026-08-24');
    expect(after?.leftoverState).toBe('inGrace');
    // The supplier's window closes with the frozen 14 days, not with the new date.
    expect((await suggest()).status).not.toBe('failed');
    expect((await rowOf())?.lastChoiceDay).toBe('2026-08-24');
  });
});

describe('BL-481c — AC-10: an estimated end date', () => {
  it('AC-10 a PO without confirmed and requested delivery dates uses order date + lead time; the row says estimated', async () => {
    // PK-CART-9910 is a packaging material: the default lead time is 14 days.
    setPo194({
      requestedDeliveryDate: '',
      confirmedDeliveryDate: '',
      validityEndDate: undefined,
      orderDate: '2026-08-25'
    });
    const r = await rowOf();
    expect(r?.endDate).toBe('2026-09-08'); // 2026-08-25 + 14 days
    expect(r?.endDateSource).toBe('estimated');
    expect(r?.leftoverState).toBe('expected');
  });
});

describe('BL-481c — the plan not yet called off', () => {
  it('AC-11 call-offs that the end of the waiting period created count nothing as plan already called off', async () => {
    const before = allPoOnHoldFigures().find((f) => f.key === 'sup-007|PK-PETB-8801');
    const rowBefore = (await rows()).find((r) => r.key === 'sup-007|PK-PETB-8801|li-024a');
    expect(before?.daNotCalledOff).toBe(4300);
    expect(rowBefore?.planUsed).toBe(23_600);
    const entered = withCallOffLines(
      /** @type {import('../types').CallOff} */ (
        /** @type {unknown} */ ({
          ...callOffStore.nextIdentity(),
          supplierId: 'sup-007',
          supplierName: 'PT Sample Packaging Indonesia',
          description: 'PET Bottle 200ml',
          uom: 'PCS',
          unitPrice: 1600,
          currency: 'IDR',
          needDate: '2026-09-02', // the week of 2026-08-31
          type: 'forecast',
          status: 'Confirmed',
          origin: 'poOnHold',
          releasedAt: '2026-08-31T05:00:00.000Z',
          confirmation: {
            kind: 'confirm',
            deliveries: [{ quantity: 1000, date: '2026-09-02' }],
            comment: 'PO On Hold test',
            confirmedAt: '2026-08-31T05:00:00.000Z',
            approval: 'auto'
          },
          dispatches: [],
          notes: []
        })
      ),
      [
        {
          poId: 'po-024',
          poNumber: 'PO-2026-00124',
          poLineId: 'li-024a',
          materialCode: 'PK-PETB-8801',
          quantity: 1000
        }
      ]
    );
    callOffStore.add(entered);
    // The supply index does count it; the plan reading leaves it out.
    expect(openSupplyIndex([entered]).get('sup-007|PK-PETB-8801|2026-08-31')).toBe(1000);
    const after = allPoOnHoldFigures().find((f) => f.key === 'sup-007|PK-PETB-8801');
    expect(after?.daNotCalledOff).toBe(4300);
    const rowAfter = (await rows()).find((r) => r.key === 'sup-007|PK-PETB-8801|li-024a');
    expect(rowAfter?.planUsed).toBe(23_600);
  });

  it('point 14: the plan has no figures up to the end date: the hub uses the weeks it has and the row says so', async () => {
    const all = await rows();
    // A future-ended line with no DA and no forecast line: the plan has no figures.
    const noPlan = all.find((r) => r.key === 'sup-016|AI-PANTO-6640|li-193a');
    expect(noPlan?.planShort).toBe(true);
    expect(noPlan?.planThroughWeek).toBeNull();
    // An ended line has no plan week left: nothing to flag.
    const ended = all.find((r) => r.key === KEY);
    expect(ended?.planShort).toBe(false);
    expect(ended?.planThroughWeek).toBeNull();
    // A pair with DA and LTP figures shows the week the plan was compared through.
    const planRow = all.find((r) => r.key === 'sup-007|PK-PETB-8801|li-024a');
    expect(planRow?.planShort).toBe(false);
    expect(planRow?.planThroughWeek).toBe('2026-09-14');
  });
});

describe('BL-481c — AC-12: a rejected call-off returns to its PO line with no new 14 days', () => {
  it('AC-12 the quantity of a rejected execution call-off goes back to its PO line and keeps its 14 days', async () => {
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: undefined
    });
    setClock('2026-08-31');
    const res = await suggest();
    expect(res.status).not.toBe('failed');
    const decisionId = poOnHoldStore.all()[0]?.id ?? '';
    // The last day to choose is 2026-09-13; no choice, so it applies on 2026-09-14.
    setClock('2026-09-13');
    await rows();
    expect(made()).toHaveLength(0);
    setClock('2026-09-14');
    await rows(); // runDuePoOnHoldExecutions runs the decision
    expect(made()).toHaveLength(1);
    const co = made()[0];
    expect(co?.quantity).toBe(4000);
    expect(await rowOf()).toBeUndefined(); // the call-off took the whole open quantity
    expect(poOnHoldStore.executionOf(decisionId)).toBeDefined();
    // Days later the call-off is rejected and comes back to its PO line.
    setClock('2026-09-16');
    const changed = await svc.dispatch(planner, {
      transitionId: 't_calloff_change',
      entity: 'callOff',
      entityId: co?.id,
      payload: { reason: 'Need it back: supplier cannot ship' }
    });
    expect(changed.status).not.toBe('failed');
    const rejected = await svc.dispatch(sup7, {
      transitionId: 't_calloff_reject',
      entity: 'callOff',
      entityId: co?.id,
      payload: { reason: 'Cannot ship this quantity' }
    });
    expect(rejected.status).not.toBe('failed');
    const back = await rowOf();
    expect(back).toMatchObject({ qty: 4000, leftoverState: 'onHold' });
    // The same 14 days: day 1 is still 2026-08-11, not a new window from 2026-09-16.
    expect(back?.grace.firstDay).toBe('2026-08-11');
    expect(back?.grace.dueDay).toBe('2026-08-25');
  });
});

describe('BL-481c — the time to choose (AC-14 to AC-19, point 22)', () => {
  beforeEach(() => {
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: undefined
    });
    setPo194({}, { quantity: 15_000 });
  });

  it('AC-14 a suggestion on a PO On Hold row: last day to choose 2026-09-13; choice accepted on 09-13, refused on 09-14; nothing before 09-14 without a choice', async () => {
    setClock('2026-08-31');
    const res = await suggest();
    expect(res.status).not.toBe('failed');
    const row = await rowOf();
    expect(row?.leftoverState).toBe('onHold');
    expect(row?.lastChoiceDay).toBe('2026-09-13');
    expect(row?.status).toBe('awaitingSupplier');
    const decisionId = row?.decision?.id ?? '';
    setClock('2026-09-12');
    await rows();
    expect(made()).toHaveLength(0);
    setClock('2026-09-13');
    const ok = await choose(decisionId, 'fsOnly');
    expect(ok.status).not.toBe('failed');
    expect(made()).toHaveLength(1);
  });

  it('AC-14 a choice on 2026-09-14 is refused (the suggestion already applies)', async () => {
    setClock('2026-08-31');
    await suggest();
    const decisionId = (await rowOf())?.decision?.id ?? '';
    setClock('2026-09-14');
    const late = await choose(decisionId, 'fsSpread');
    expect(late.status).toBe('failed');
  });

  it('AC-15 without a choice the suggestion applies on 2026-09-14, marked no supplier response; its call-offs have no need date before 2026-09-14', async () => {
    setClock('2026-08-31');
    await suggest();
    const decisionId = (await rowOf())?.decision?.id ?? '';
    setClock('2026-09-13');
    await rows();
    expect(made()).toHaveLength(0);
    setClock('2026-09-14');
    await rows();
    const closed = await closedOf(decisionId);
    expect(closed?.execution.record).toMatchObject({ standing: 'noSupplierResponse' });
    expect(closed?.execution.record?.at.slice(0, 10)).toBe('2026-09-14');
    expect(made()).toHaveLength(1);
    const co = made()[0];
    expect(co?.needDate >= '2026-09-14').toBe(true);
    expect(co?.needDate).toBe(fulfilmentWindow('2026-09-14', closed?.leadTimeDays)?.by);
    expect(co?.confirmation?.confirmedAt.slice(0, 10)).toBe('2026-09-14');
  });

  it('AC-16 a suggestion on day 10 of the 14 days: the supplier can choose until day 14, not day 23; a choice on day 12 applies after day 14', async () => {
    setClock('2026-08-20'); // day 10: day 1 is 2026-08-11
    expect((await rowOf())?.leftoverState).toBe('inGrace');
    const res = await suggest();
    expect(res.status).not.toBe('failed');
    const asked = await rowOf();
    expect(asked?.lastChoiceDay).toBe('2026-08-24'); // day 14, not 2026-09-02
    const decisionId = asked?.decision?.id ?? '';
    setClock('2026-08-22'); // day 12
    const ok = await choose(decisionId, 'fsOnly');
    expect(ok.status).not.toBe('failed');
    const chosen = await rowOf();
    expect(chosen?.status).toBe('chosen');
    expect(chosen?.execution.status).toBe('scheduled');
    expect(chosen?.execution.runsOn).toBe('2026-08-25');
    expect(made()).toHaveLength(0);
    setClock('2026-08-24'); // day 14: still not applied
    await rows();
    expect(made()).toHaveLength(0);
    setClock('2026-08-25'); // day 15: applies after day 14
    await rows();
    expect(made()).toHaveLength(1);
    expect(made()[0]?.confirmation?.confirmedAt.slice(0, 10)).toBe('2026-08-25');
  });

  it('AC-17 a row on hold for 40 days without a suggestion: nothing applied, and a suggestion is accepted', async () => {
    setClock('2026-09-19'); // 40 days after the end date 2026-08-10
    const before = await rowOf();
    expect(before?.leftoverState).toBe('onHold');
    expect(before?.status).toBe('backToPlanner');
    expect(before?.decision).toBeNull();
    expect(made()).toHaveLength(0);
    const res = await suggest();
    expect(res.status).not.toBe('failed');
    expect((await rowOf())?.status).toBe('awaitingSupplier');
  });

  it('AC-18 "Suggest again" on 2026-10-01: the supplier can choose until 2026-10-14, and the row stays PO On Hold with the same end date', async () => {
    // Round 1: FS + spread with grace 0 applies at once, places 0 (no DA weeks)
    // and leaves the whole remainder on hold.
    setClock('2026-08-31');
    await setGrace(0);
    expect((await suggest({ option: 'fsSpread' })).status).not.toBe('failed');
    const after1 = await rowOf();
    expect(after1?.qty).toBe(15_000);
    expect(after1?.execution.status).toBe('executed');
    expect(after1?.round).toBe(1);
    await setGrace(14);
    setClock('2026-10-01');
    const again = await suggest({ option: 'fsSpread' });
    expect(again.status).not.toBe('failed');
    const r2 = await rowOf();
    expect(r2?.round).toBe(2);
    expect(r2?.status).toBe('awaitingSupplier');
    expect(r2?.lastChoiceDay).toBe('2026-10-14');
    expect(r2?.leftoverState).toBe('onHold');
    expect(r2?.endDate).toBe('2026-08-10');
    expect(r2?.grace.firstDay).toBe('2026-08-11');
  });

  it('AC-19 the supplier chooses on 2026-09-02: applies on 2026-09-02, no call-off has a need date before 2026-09-03, and a second choice is refused', async () => {
    setClock('2026-08-31');
    await suggest();
    const decisionId = (await rowOf())?.decision?.id ?? '';
    setClock('2026-09-02');
    const ok = await choose(decisionId, 'fsOnly');
    expect(ok.status).not.toBe('failed');
    expect(made()).toHaveLength(1);
    const co = made()[0];
    expect(co?.needDate >= '2026-09-03').toBe(true);
    expect(co?.confirmation?.confirmedAt.slice(0, 10)).toBe('2026-09-03');
    expect(made()[0]?.needDate).toBe(fulfilmentWindow('2026-09-03', 14)?.by);
    const closed = await closedOf(decisionId);
    expect(closed?.execution.record?.at.slice(0, 10)).toBe('2026-09-02');
    const second = await choose(decisionId, 'fsSpread');
    expect(second.status).toBe('failed');
  });

  it('point 22: with the grace setting 0 the suggestion applies at once (no supplier window)', async () => {
    setClock('2026-08-31');
    await setGrace(0);
    const res = await suggest();
    expect(res.status).not.toBe('failed');
    expect(made()).toHaveLength(1);
    expect(poOnHoldStore.all()[0]?.lastChoiceDay).toBe('2026-08-30');
    expect(poOnHoldStore.executions()).toHaveLength(1);
  });
});

describe('BL-481c — AC-13, AC-15, AC-16, AC-17, AC-20, AC-21 in the read model', () => {
  it('AC-13 the panel and the supplier’s page show the same quantity and state for a PO line; the 3 reconcile columns equal the sums of the panel’s rows', async () => {
    const all = (await rows(planner)).filter((r) => !r.closed);
    const own = (await rows(sup7)).filter((r) => !r.closed);
    const sample = all.find((r) => r.key === KEY);
    const same = own.find((r) => r.key === KEY);
    expect(same?.qty).toBe(sample?.qty);
    expect(same?.leftoverState).toBe(sample?.leftoverState);
    expect(own.every((r) => r.supplierId === 'sup-016')).toBe(true);
    // Reconcile figures: for every pair the columns are the sums of its PO lines.
    const figs = allPoOnHoldFigures();
    for (const fig of figs) {
      const lines = all.filter(
        (r) => r.supplierId === fig.supplierId && r.materialCode === fig.materialCode
      );
      const sum = (/** @type {string} */ s) =>
        lines.filter((r) => r.leftoverState === s).reduce((n, r) => n + r.qty, 0);
      expect(fig.expectedQty, fig.key).toBe(sum('expected'));
      expect(fig.inGraceQty, fig.key).toBe(sum('inGrace'));
      expect(fig.onHoldQty, fig.key).toBe(sum('onHold'));
    }
    // And the service's reconcile row reads those figures.
    const rec = (await reads.getFixedStockReconcile(planner)).items.find(
      (r) => r.key === 'sup-007|PK-PETB-8801'
    );
    const fig = figs.find((f) => f.key === 'sup-007|PK-PETB-8801');
    expect(rec).toMatchObject({
      expectedQty: fig?.expectedQty,
      inGraceQty: fig?.inGraceQty,
      onHoldQty: fig?.onHoldQty,
      planUsedQty: fig?.planUsedQty
    });
    expect(rec?.totalOspo).toBe(fig?.ospo);
    expect(
      (rec?.planUsedQty ?? 0) +
        (rec?.expectedQty ?? 0) +
        (rec?.inGraceQty ?? 0) +
        (rec?.onHoldQty ?? 0)
    ).toBe(fig?.ospo);
  });

  it('AC-20 a callOffs PO with delivery 2026-08-10 and validity end 2026-12-31: Expected leftover on 2026-08-31 and PO On Hold on 2027-01-15', async () => {
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: '2026-12-31'
    });
    setClock('2026-08-31');
    const before = await rowOf();
    expect(before).toMatchObject({
      endDate: '2026-12-31',
      endDateSource: 'validity',
      leftoverState: 'expected'
    });
    setClock('2027-01-15');
    const after = await rowOf();
    expect(after?.leftoverState).toBe('onHold');
  });

  it('AC-21 the same PO without a validity end date uses 2026-08-10 (delivery date); route single uses 2026-08-10 also with a validity end date', async () => {
    setClock('2026-08-31');
    setPo194({
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: undefined
    });
    const callOffs = await rowOf();
    expect(callOffs).toMatchObject({ endDate: '2026-08-10', endDateSource: 'delivery' });
    poOnHoldStore.reset();
    setPo194({
      documentType: 'capex',
      confirmedDeliveryDate: '2026-08-10',
      requestedDeliveryDate: '2026-08-10',
      validityEndDate: '2026-12-31'
    });
    const single = await rowOf();
    expect(single).toMatchObject({ endDate: '2026-08-10', endDateSource: 'delivery' });
  });

  it('a row shows the end date, the reconciliation date and up to which week the plan was compared', async () => {
    const r = (await rows()).find((x) => x.key === 'sup-007|PK-PETB-8801|li-024a');
    expect(r?.endDate).toBe('2026-09-16');
    expect(r?.reconciliationDate).toBe('2026-09-30');
    expect(r?.planThroughWeek).toBe('2026-09-14');
    expect(r?.qty).toBe(13_400);
    expect(r?.planUsed).toBe(23_600);
    expect(r?.ospo).toBe(37_000);
  });
});
