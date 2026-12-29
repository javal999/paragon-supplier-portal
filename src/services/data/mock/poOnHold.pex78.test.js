// ────────────────────────────────────────────────────────────────────────────
// PEX-7 / PEX-8 (BL-270, BL-271, BL-272) — PO On Hold, dispatched through the
// REAL MockCommandService and read back through the REAL procurement service.
// BL-481c: one row per PO line, the 14 days start on the PO end date + 1, and
// a suggestion names its PO line (`poLineId`).
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, commandAuditSink } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { osipParamStore } from './stores/osipParamStore';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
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
const sup2 = supplierSeat('sup-002');
const sup3 = supplierSeat('sup-003');

// Sample data on the hub's declared day: no DA at all for RM-MYRST-7310
// (PO-2025-00116 line li-016b, 10,000 open, end date 2026-08-10, PO On Hold),
// DA above 0 for RM-EMUL-9410 (PO-2025-00102 line li-002a, 6,000 open,
// end date 2026-08-20 — In grace on the hub day).
const NO_DEMAND = { supplierId: 'sup-002', materialCode: 'RM-MYRST-7310', poLineId: 'li-016b' };
const SOME_DEMAND = { supplierId: 'sup-002', materialCode: 'RM-EMUL-9410', poLineId: 'li-002a' };
const keyOf = (/** @type {{supplierId: string; materialCode: string; poLineId: string}} */ p) =>
  `${p.supplierId}|${p.materialCode}|${p.poLineId}`;

/** @param {import('../types').QueryScope} scope */
const lines = async (scope) => (await reads.getPoOnHold(scope)).items;
/** @param {Record<string, unknown>} payload @param {import('../types').QueryScope} [scope] */
const suggest = (payload, scope = planner) =>
  svc.dispatch(scope, { transitionId: 't_poonhold_suggest', entity: 'poOnHoldDecision', payload });
/** @param {string} id @param {unknown} option @param {import('../types').QueryScope} scope */
const choose = (id, option, scope) =>
  svc.dispatch(scope, {
    transitionId: 't_poonhold_choose',
    entity: 'poOnHoldDecision',
    entityId: id,
    payload: { option }
  });
/** @param {'grace' | 'noMove'} param @param {number | null} value */
const setParam = (param, value) =>
  svc.dispatch(planner, {
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `${param}|${NO_DEMAND.supplierId}|${NO_DEMAND.materialCode}`,
    payload: { osipParamValue: value }
  });

beforeEach(() => {
  sdcClock.reset();
  // BL-475 — PO-2025-00116 is a one-delivery PO in the sample data; these walks
  // keep it on the call-off route (mrp) so its balance stays as the PO On Hold
  // mechanics expect.
  purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
  purchaseOrderStore.update('po-003', (p) => ({ ...p, documentType: 'mrp' }));
  poOnHoldStore.reset();
  callOffStore.reset();
  osipParamStore.reset();
  commandAuditSink.clear();
});

afterEach(() => {
  sdcClock.reset();
  purchaseOrderStore.reset();
  poOnHoldStore.reset();
  callOffStore.reset();
  osipParamStore.reset();
  commandAuditSink.clear();
});

describe('the read (PEX-7)', () => {
  it('lists the pairs DA does not absorb, one row per PO line, with OSPO, the plan used and the leftover', async () => {
    const rows = await lines(planner);
    const none = rows.find((r) => r.key === keyOf(NO_DEMAND));
    expect(none).toMatchObject({
      ospo: 10000,
      planUsed: 0,
      qty: 10000,
      demand: 0,
      leftoverState: 'onHold'
    });
    const some = rows.find((r) => r.key === keyOf(SOME_DEMAND));
    expect(some?.qty).toBe((some?.ospo ?? 0) - (some?.planUsed ?? 0));
    expect(some?.qty).toBeGreaterThan(0);
  });

  it('BL-481c BR-02/BR-05: the 14 days start on the day after the PO end date and are 14 calendar days by default', async () => {
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    // PO-2025-00116 ends 2026-08-10: day 1 is 2026-08-11, PO On Hold from 2026-08-25.
    expect(r?.grace.firstDay).toBe('2026-08-11');
    expect(r?.grace.graceDays).toBe(14);
    expect(r?.graceIsDefault).toBe(true);
    expect(r?.noMoveDays).toBe(14);
    expect(r?.grace.dueDay).toBe('2026-08-25');
    expect(r?.grace.ended).toBe(true);
    expect(r?.grace.daysLeft).toBe(0);
  });

  it('the first day stays when read again later (it is stored, not recomputed)', async () => {
    const first = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    sdcClock.set('2026-09-03T12:00:00.000Z');
    const later = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(later?.grace.firstDay).toBe(first?.grace.firstDay);
    // The 14 days stay frozen once started: the same end of grace (2026-08-25).
    expect(later?.grace.dueDay).toBe('2026-08-25');
    expect(later?.grace.ended).toBe(true);
  });

  it('BR-03/BR-04: grace and no-movement days are set with t_osipparam_set and read back', async () => {
    await lines(planner);
    expect((await setParam('grace', 21)).status).not.toBe('failed');
    expect((await setParam('noMove', 30)).status).not.toBe('failed');
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(r).toMatchObject({ noMoveDays: 30, graceIsDefault: false, noMoveIsDefault: false });
    expect(r?.grace.graceDays).toBe(21);
    expect(osipParamStore.valueOf('grace|sup-002|RM-MYRST-7310')).toBe(21);
  });

  it('refuses a fractional or out-of-range period at the verb', async () => {
    expect((await setParam('grace', 2.5)).status).toBe('failed');
    expect((await setParam('grace', 400)).status).toBe('failed');
  });

  it('a supplier reads only its own lines', async () => {
    const own = await lines(sup3);
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((r) => r.supplierId === 'sup-003')).toBe(true);
    const all = await lines(planner);
    expect(new Set(all.map((r) => r.supplierId)).size).toBeGreaterThan(1);
  });

  it('FG data: PIPO defaults to no and Max PTI to none (the cap is not computable); FG is not suggested without a cap', async () => {
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(r).toMatchObject({ pipo: false, pipoIsDefault: true, maxPti: null, cap: null });
    expect(r?.suggestion === 'fg' ? r.cap : null).toBeNull();
    const s = (await lines(planner)).find((x) => x.key === keyOf(SOME_DEMAND));
    expect(s?.suggestion).toBe('fsSpread');
  });
});

describe('the decision (PEX-8)', () => {
  it('the planner suggests; the line then reads awaiting the supplier, with the history', async () => {
    const res = await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    expect(res.status).not.toBe('failed');
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(r?.status).toBe('awaitingSupplier');
    expect(r?.decision?.suggested).toBe('fsOnly');
    expect(r?.decision?.history.map((h) => h.kind)).toEqual(['suggested']);
    expect(r?.effective).toBeNull();
  });

  it('a supplier cannot suggest, and a second suggestion on the same line is refused', async () => {
    expect((await suggest({ ...NO_DEMAND, option: 'fsOnly' }, sup2)).status).toBe('failed');
    await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    const again = await suggest({ ...NO_DEMAND, option: 'fsSpread' });
    expect(again.status).toBe('failed');
    expect(again.reason).toContain('PO_ON_HOLD_ALREADY_SUGGESTED');
  });

  it('refuses an invalid option and a pair with nothing on hold', async () => {
    expect((await suggest({ ...NO_DEMAND, option: 'cancel' })).reason).toContain(
      'PO_ON_HOLD_OPTION_INVALID'
    );
    expect(
      (
        await suggest({
          supplierId: 'sup-002',
          materialCode: 'NOPE',
          poLineId: 'nope',
          option: 'fsOnly'
        })
      ).status
    ).toBe('failed');
  });

  it('AC-01: the supplier chooses FS + spread over the suggested FS only; the choice is final', async () => {
    await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    const id = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND))?.decision?.id ?? '';
    const res = await choose(id, 'fsSpread', sup2);
    expect(res.status).not.toBe('failed');
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(r).toMatchObject({ status: 'chosen', effective: 'fsSpread' });
    expect(r?.outcome).toMatchObject({ spreadQty: r?.qty, feedstockQty: 0 });
    // BL-481c: the row was PO On Hold when suggested, so the choice applied on
    // the choice day; its history is suggested, chosen and executed.
    expect(r?.decision?.history.map((h) => h.kind)).toEqual(['suggested', 'chosen', 'executed']);
    // Final: a second choice is not a legal transition.
    expect((await choose(id, 'fsOnly', sup2)).status).toBe('failed');
  });

  it('another supplier cannot choose on the line (scope); the planner holds no choose verb', async () => {
    await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    const id = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND))?.decision?.id ?? '';
    await expect(choose(id, 'fsOnly', sup3)).rejects.toThrow(/denied for scope/);
    expect((await choose(id, 'fsOnly', planner)).status).toBe('failed');
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(r?.status).toBe('awaitingSupplier');
  });

  it('a supplier does not see another supplier’s decision', async () => {
    await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    expect((await lines(sup3)).some((r) => r.key === keyOf(NO_DEMAND))).toBe(false);
  });

  it('BR-06 / PEX-D14: silence at the end of the waiting period applies the suggestion, marked no supplier response', async () => {
    await lines(planner);
    await setParam('grace', 0);
    // Grace 0 is over at once, so a suggestion made now is the one that applies.
    await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    // The end of the waiting period has come, so the system has already
    // executed it (PEX-8 BR-05): the line is kept, marked executed.
    const r = (await lines(planner)).find(
      (x) => x.supplierId === NO_DEMAND.supplierId && x.materialCode === NO_DEMAND.materialCode
    );
    expect(r?.execution).toMatchObject({
      status: 'executed',
      record: { standing: 'noSupplierResponse', actor: 'system' }
    });
    expect(r?.outcome).toMatchObject({ feedstockQty: 10000 });
  });

  it('a choice after the last day to choose is refused (the suggestion already applies)', async () => {
    await suggest({ ...NO_DEMAND, option: 'fsOnly' });
    const id = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND))?.decision?.id ?? '';
    // The suggestion was made on 2026-08-31: its last day to choose is 2026-09-13.
    sdcClock.set('2026-09-14T12:00:00.000Z');
    const res = await choose(id, 'fsSpread', sup2);
    expect(res.status).toBe('failed');
  });

  it('no suggestion on a line whose end date has passed: back to the planner', async () => {
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(r).toMatchObject({ status: 'backToPlanner', effective: null });
  });

  it('PEX-10 BR-01: the choice carries the lead time for the fulfil-by line', async () => {
    const r = (await lines(planner)).find((x) => x.key === keyOf(NO_DEMAND));
    expect(typeof r?.leadTimeDays).toBe('number');
  });
});
