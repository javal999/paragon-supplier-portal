// ────────────────────────────────────────────────────────────────────────────
// PO On Hold — "Suggest again" [Proposed]. A remainder an execution left on
// hold takes a NEW decision (round 2) through `t_poonhold_suggest`: one
// execution per decision, the old rows never change, the new round waits for
// its own last day to choose. BL-481c: a decision belongs to one PO line
// (PO-2025-00103 line li-003b, sup-003 FR-EMIN-4420, 300 open, end 2026-08-07),
// and "Suggest again" does not move the row's 14 days (first day 2026-08-08).
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, commandAuditSink } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { executePoOnHold } from './poOnHoldExecutor';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { osipParamStore } from './stores/osipParamStore';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { consumptionStore } from './stores/consumptionStore';
import { maxStockStore } from '../../transitions/maxStock';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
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
// BL-481c — one row per PO line.
const SMALL = {
  supplierId: 'sup-003',
  materialCode: 'FR-EMIN-4420',
  poLineId: 'li-003b',
  key: 'sup-003|FR-EMIN-4420|li-003b'
};

/** @param {typeof SMALL} p */
const live = async (p) =>
  (await reads.getPoOnHold(planner)).items.find((r) => r.key === p.key && !r.closed);
/** @param {Record<string, unknown>} payload */
const suggest = (payload) =>
  svc.dispatch(planner, {
    transitionId: 't_poonhold_suggest',
    entity: 'poOnHoldDecision',
    payload
  });
/** @param {string} id */
const execute = (id) =>
  svc.dispatch(
    { ...planner, businessRoles: ['automation'] },
    { transitionId: 't_poonhold_execute', entity: 'poOnHoldDecision', entityId: id, payload: {} }
  );
// BL-482d (CLO-8 BR-03) — PTI's max stock per material, entered by the planner.
/** @param {number} quantity */
const setPtiMax = (quantity) =>
  svc.dispatch(planner, {
    transitionId: 't_ptimaxstock_set',
    entity: 'ptiMaxStock',
    entityId: SMALL.materialCode,
    payload: { quantity, startDate: '2026-08-31', reason: 'FG cap test' }
  });
/** @param {string} param @param {number | boolean | null} value */
const setParam = (param, value) =>
  svc.dispatch(planner, {
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `${param}|${SMALL.supplierId}|${SMALL.materialCode}`,
    payload: { osipParamValue: value }
  });

/** Round 1: an FG absorb capped at 120 of 300, applied at once (grace 0 before the suggestion). */
async function roundOne() {
  maxStockStore.append({
    supplierId: SMALL.supplierId,
    materialCode: SMALL.materialCode,
    quantity: 100,
    previous: null,
    setBy: NO_PERSON,
    setAt: sdcClock.now()
  });
  const probe = await live(SMALL);
  const base = Math.min(100, probe?.sohSupplier ?? 0) - (probe?.sohPti ?? 0);
  await setPtiMax(120 - base);
  await setParam('grace', 0);
  expect((await suggest({ ...SMALL, option: 'fg' })).status).not.toBe('failed');
  const r = await live(SMALL);
  expect(r?.execution.status).toBe('executed');
  expect(r?.qty).toBe(180);
  return r;
}

beforeEach(() => {
  // BL-475 — PO-2025-00116 is a one-delivery PO in the sample data; these walks
  // keep it on the call-off route (mrp) so its balance stays as the PO On Hold
  // mechanics expect.
  purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
  purchaseOrderStore.update('po-003', (p) => ({ ...p, documentType: 'mrp' }));
  poOnHoldStore.reset();
  callOffStore.reset();
  osipParamStore.reset();
  consumptionStore.reset();
  maxStockStore.reset();
  ptiMaxStockStore.reset();
  commandAuditSink.clear();
  sdcClock.reset();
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

describe('Suggest again (PO On Hold remainder)', () => {
  it('a line with a decision that has not executed still refuses a second suggestion', async () => {
    expect((await suggest({ ...SMALL, option: 'fsOnly' })).status).not.toBe('failed');
    const second = await suggest({ ...SMALL, option: 'fg' });
    expect(second.status).toBe('failed');
    expect(second.reason).toContain('PO_ON_HOLD_ALREADY_SUGGESTED');
    expect(poOnHoldStore.all()).toHaveLength(1);
  });

  it('the remainder takes a new decision: round 2, naming round 1, which is left untouched; the row keeps its 14 days', async () => {
    const first = await roundOne();
    const oldId = first?.decision?.id ?? '';
    const oldDecision = JSON.stringify(poOnHoldStore.get(oldId));
    const oldExecution = JSON.stringify(poOnHoldStore.executionOf(oldId));
    await setParam('grace', 5);

    const again = await suggest({ ...SMALL, option: 'fg' });
    expect(again.status).not.toBe('failed');
    expect(poOnHoldStore.all()).toHaveLength(2);
    const next = poOnHoldStore.all()[1];
    expect(next).toMatchObject({ round: 2, previousId: oldId, state: 'Suggested' });
    expect(next?.id).not.toBe(oldId);
    // The old decision and its ledger row are byte-identical.
    expect(JSON.stringify(poOnHoldStore.get(oldId))).toBe(oldDecision);
    expect(JSON.stringify(poOnHoldStore.executionOf(oldId))).toBe(oldExecution);

    // The new round has its own last day to choose (the suggestion day is day
    // 1) and does not move the row's 14 days: the first day stays 2026-08-08.
    const r = await live(SMALL);
    expect(r).toMatchObject({ round: 2, qty: 180 });
    expect(r?.lastChoiceDay).toBe('2026-09-04'); // 2026-08-31 + 4 (grace 5)
    expect(r?.grace.firstDay).toBe('2026-08-08');
    expect(r?.leftoverState).toBe('onHold');
    expect(r?.execution.status).toBe('scheduled');
    expect(poOnHoldStore.executions()).toHaveLength(1);
    // Round 1 stays on the panel as a closed row.
    const all = (await reads.getPoOnHold(planner)).items;
    expect(all.some((x) => x.closed && x.decision?.id === oldId)).toBe(true);
  });

  it('a closed round row keeps the quantity that stayed on hold after it (BL-318)', async () => {
    const first = await roundOne();
    const oldId = first?.decision?.id ?? '';
    await setParam('grace', 5);
    await suggest({ ...SMALL, option: 'fg' });

    const all = (await reads.getPoOnHold(planner)).items;
    const closed = all.find((x) => x.closed && x.decision?.id === oldId);
    expect(closed?.execution.plan?.stayOnHoldQty).toBe(180);
    expect(closed?.qty).toBe(180);
  });

  it('execution is still blocked early and never repeats: old decision refused, new one waits for the day after its last day to choose', async () => {
    const first = await roundOne();
    const oldId = first?.decision?.id ?? '';
    await setParam('grace', 5);
    await suggest({ ...SMALL, option: 'fg' });
    const newId = poOnHoldStore.all()[1]?.id ?? '';

    const early = await execute(newId);
    expect(early.status).toBe('failed');
    expect(early.reason).toContain('PO_ON_HOLD_GRACE_RUNNING');
    const repeat = await execute(oldId);
    expect(repeat.status).toBe('failed');
    expect(executePoOnHold(oldId)).toBeNull();
    expect(poOnHoldStore.executions()).toHaveLength(1);
    // On the day after its last day to choose (2026-09-04) the new round applies.
    sdcClock.set('2026-09-05T12:00:00.000Z');
    const r = await live(SMALL);
    expect(r?.execution.status).toBe('executed');
    expect(poOnHoldStore.executions()).toHaveLength(2);
  });

  it('one execution per decision: round 2 runs once, under its own key, and leaves round 1 alone', async () => {
    const first = await roundOne();
    const oldId = first?.decision?.id ?? '';
    // Round 1 used all of the FG cap (120), and what an earlier round absorbed counts
    // against it (owner ruling 2026-11-17), so a round 2 on the same cap would absorb 0
    // and write no key. Raise Max PTI by 80 so round 2 has room and its own key to test.
    const current =
      Number(ptiMaxStockStore.forMaterial(SMALL.materialCode).slice(-1)[0]?.quantity ?? 0) + 80;
    await setPtiMax(current);
    // grace stays 0: the round applies at once.
    await suggest({ ...SMALL, option: 'fg' });
    const newId = poOnHoldStore.all()[1]?.id ?? '';
    const r = await live(SMALL);
    expect(r?.execution.status).toBe('executed');
    expect(poOnHoldStore.executions().map((e) => e.decisionId)).toEqual([oldId, newId]);
    expect(poOnHoldStore.executions()[1]?.lineKeys.length).toBeGreaterThan(0);
    const keys = poOnHoldStore.executions().flatMap((e) => e.lineKeys);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every((k) => k.startsWith(`${oldId}|`) || k.startsWith(`${newId}|`))).toBe(true);
    expect(executePoOnHold(newId)).toBeNull();
    expect(poOnHoldStore.executions().every((e) => e.actor === 'system')).toBe(true);
  });
});
