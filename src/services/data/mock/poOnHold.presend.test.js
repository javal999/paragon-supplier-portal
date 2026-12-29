// ────────────────────────────────────────────────────────────────────────────
// PO On Hold — the room each option has left BEFORE the planner sends a round
// (BL-323, accepted as a follow-up on 2026-11-17, MR !145 call 5).
//
// The read exposes `noRoomByOption`, derived at read and never stored: the plan
// each option would run, judged by the one `planHasNoRoom` predicate, so the
// line the picker shows before the send and the line the preview shows after it
// cannot disagree. The line informs; it does not block — a no-room round still
// runs and places 0.
//
// Fixtures replayed by name (D1, 2026-11-17): sup-007 PK-PETB-8801, week of
// 31 Aug 2026 holds DA 39,300, of which 35,000 is regular call-offs; round 1
// fills the 4,300 left, so FS + spread has no room from round 2 on. FG:
// sup-003 FR-EMIN-4420, 300 on hold, the cap set to 120.
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, commandAuditSink } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { osipParamStore } from './stores/osipParamStore';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { consumptionStore } from './stores/consumptionStore';
import { maxStockStore } from '../../transitions/maxStock';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
import { planHasNoRoom } from '../../transitions/poOnHoldExecution';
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

/** The line D1 was found on: PO-2025-00107 (li-007a) of sup-007 PK-PETB-8801, 15,000 open. */
const D1 = { supplierId: 'sup-007', materialCode: 'PK-PETB-8801', poLineId: 'li-007a' };
/** 300 on hold; the FG fixtures of `poOnHold.resuggest.test.js`. PO-2025-00103 (li-003b). */
const SMALL = { supplierId: 'sup-003', materialCode: 'FR-EMIN-4420', poLineId: 'li-003b' };

/** @param {{supplierId: string; materialCode: string; poLineId: string}} p */
const live = async (p) =>
  (await reads.getPoOnHold(planner)).items.find(
    (r) =>
      !r.closed &&
      r.supplierId === p.supplierId &&
      r.materialCode === p.materialCode &&
      r.lineId === p.poLineId
  );
/** @param {{supplierId: string; materialCode: string}} p @param {string} option */
const suggest = (p, option) =>
  svc.dispatch(planner, {
    transitionId: 't_poonhold_suggest',
    entity: 'poOnHoldDecision',
    payload: { ...p, option }
  });
/** @param {string} param @param {{supplierId: string; materialCode: string}} p @param {number} value */
// BL-482d (CLO-8 BR-03) — PTI's max stock per material, entered by the planner.
/** @param {{ materialCode: string }} p @param {number} quantity */
const setPtiMax = (p, quantity) =>
  svc.dispatch(planner, {
    transitionId: 't_ptimaxstock_set',
    entity: 'ptiMaxStock',
    entityId: p.materialCode,
    payload: { quantity, startDate: '2026-08-31', reason: 'FG cap test' }
  });
/** @param {string} param @param {{ supplierId: string; materialCode: string }} p @param {number | boolean | null} value */
const setParam = (param, p, value) =>
  svc.dispatch(planner, {
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `${param}|${p.supplierId}|${p.materialCode}`,
    payload: { osipParamValue: value }
  });

/** D1 round 1: grace 0 so the suggestion runs at once; FS + spread takes the week's 4,300. */
async function d1RoundOne() {
  await setParam('grace', D1, 0);
  expect((await suggest(D1, 'fsSpread')).status).not.toBe('failed');
  const r = await live(D1);
  expect(r?.execution.status).toBe('executed');
  expect(r?.execution.plan).toMatchObject({ placedQty: 4300 });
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
});

describe('the room per option before the send (BL-323)', () => {
  it('known good: a line with room says FS + spread can run, and the preview agrees at the same instant', async () => {
    const start = await live(D1);
    expect(start?.noRoomByOption).toEqual({ fsOnly: false, fsSpread: false, fg: false });

    // The same figures through the preview of the round just suggested: the
    // predicate the post-send line uses says the same thing as the pre-send flag.
    expect((await suggest(D1, 'fsSpread')).status).not.toBe('failed');
    const suggested = await live(D1);
    const plan = suggested?.execution.plan;
    if (!plan) throw new Error('no preview plan for the suggested round');
    expect(planHasNoRoom(plan)).toBe(false);
    expect(suggested?.noRoomByOption.fsSpread).toBe(false);
  });

  it('known bad FS + spread: once an earlier round filled the week, the picker is told before any send', async () => {
    await d1RoundOne();
    // Round 2 gets a grace period, so it stays suggested and its preview exists.
    await setParam('grace', D1, 5);
    const beforeSend = await live(D1);
    expect(beforeSend?.noRoomByOption).toEqual({ fsOnly: false, fsSpread: true, fg: false });
    // Known-good arm in the same state: FS only places the whole remainder.
    expect(beforeSend?.noRoomByOption.fsOnly).toBe(false);

    // What the picker says before the send is what the round does after it:
    // still sent, placed 0, the remainder stays on hold (nothing is refused).
    expect((await suggest(D1, 'fsSpread')).status).not.toBe('failed');
    const preview = await live(D1);
    const plan = preview?.execution.plan;
    if (!plan) throw new Error('no preview plan for round 2');
    expect(planHasNoRoom(plan)).toBe(true);
    expect(preview?.noRoomByOption.fsSpread).toBe(true);

    // The apply day is the day after the last day to choose (2026-09-05).
    sdcClock.set('2026-09-05T12:00:00.000Z');
    const executed = await live(D1);
    expect(executed?.execution.status).toBe('executed');
    expect(executed?.execution.plan).toMatchObject({ placedQty: 0, stayOnHoldQty: 10700 });
    // And the next round is told the same thing.
    expect(executed?.noRoomByOption.fsSpread).toBe(true);
  });

  it('known bad FG: with the cap used up by an earlier round, fg has no room before the send', async () => {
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
    await setPtiMax(SMALL, 120 - base);
    const before = await live(SMALL);
    expect(before?.cap).toBe(120);
    expect(before?.noRoomByOption.fg).toBe(false);

    // Grace 0 before the suggestion: it applies at once (BL-481c point 22).
    await setParam('grace', SMALL, 0);
    expect((await suggest(SMALL, 'fg')).status).not.toBe('failed');
    const after = await live(SMALL);
    expect(after?.execution.status).toBe('executed');
    expect(after?.cap).toBe(0);
    expect(after?.noRoomByOption.fg).toBe(true);
    // FS only is never out of room: it places the whole remainder.
    expect(after?.noRoomByOption.fsOnly).toBe(false);
  });
});
