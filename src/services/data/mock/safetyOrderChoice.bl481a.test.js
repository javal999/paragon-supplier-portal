// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the safety-order choice through the REAL command service,
// read model, publication and supplier view.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { MockCommandService } from './MockCommandService';
import { allDemandAnticipation, supplierDemandAnticipation } from './demandAnticipationReadModel';
import { demandAnticipationStore } from './stores/demandAnticipationStore';
import { safetyOrderChoiceStore } from './stores/safetyOrderChoiceStore';
import { osipParamStore } from './stores/osipParamStore';
import { ltpInputStore } from './stores/ltpInputStore';
import { safetyOrderChoiceKey } from '../../transitions/safetyOrderChoiceRules';
import { osipParamKey } from '../../transitions/osipParams';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { sdcClock } from '../../sdc';
/** @import { QueryScope } from '../types' */

const cmd = new MockCommandService();
/** @type {QueryScope} */
const planning = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const procurement = { ...planning, businessRoles: ['procurement'] };
/** @type {QueryScope} */
const supplier = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};
const SUP = 'sup-007';
const MAT = 'PK-PETB-8802';
const WEEK = '2026-08-31';

beforeEach(() => {
  sdcClock.reset();
  ltpInputStore.reset();
  osipParamStore.reset();
  safetyOrderChoiceStore.reset();
  demandAnticipationStore.reset();
  // Seed the sample publication before any choice is made.
  demandAnticipationStore.all();
});
afterEach(() => {
  ltpInputStore.reset();
  osipParamStore.reset();
  safetyOrderChoiceStore.reset();
  demandAnticipationStore.reset();
  sdcClock.reset();
});

/** @param {QueryScope} [scope] @param {{ value?: unknown; reason?: string; week?: string }} [over] */
const choose = (scope = planning, over = {}) =>
  cmd.dispatch(scope, {
    transitionId: 't_safetyorderchoice_set',
    entity: 'safetyOrderChoice',
    entityId: safetyOrderChoiceKey(over.week ?? WEEK, SUP, MAT),
    payload: {
      planningWeek: over.week ?? WEEK,
      safetyOrderChoiceValue: over.value === undefined ? 0 : over.value,
      safetyOrderChoiceReason: over.reason ?? 'Planner removes it'
    }
  });

const rowOf = () =>
  allDemandAnticipation().find((r) => r.supplierId === SUP && r.materialCode === MAT);

const mustRow = () => {
  const row = rowOf();
  if (!row) throw new Error('no DA row');
  return row;
};

const publish = () =>
  cmd.dispatch(planning, {
    transitionId: 't_demandanticipation_publish',
    entity: 'demandAnticipation',
    payload: { planningWeek: WEEK, agreedFirstOutside: [] }
  });

describe('BL-481a · safety order choice through the command layer', () => {
  it('AC-3 · the command refuses no reason, a negative, text, and a piece decimal; a valid choice is stored with value, reason, time and who', async () => {
    const missing = await choose(planning, { value: 0, reason: '' });
    expect(missing.status).toBe('failed');
    expect(missing.reason).toMatch(/REASON_REQUIRED|reason/i);
    const negative = await choose(planning, { value: -1, reason: 'Negative test' });
    expect(negative.status).toBe('failed');
    expect(negative.reason).toMatch(/NEGATIVE|negative/i);
    const text = await choose(planning, { value: 'abc', reason: 'Text test' });
    expect(text.status).toBe('failed');
    expect(text.reason).toMatch(/NOT_NUMBER|number/i);
    const decimal = await choose(planning, { value: 12.5, reason: 'Decimal test' });
    expect(decimal.status).toBe('failed');
    expect(decimal.reason).toMatch(/DECIMAL|whole number|pieces/i);
    expect(safetyOrderChoiceStore.all()).toHaveLength(0);

    const ok = await choose(planning, { value: 0, reason: 'No call this week' });
    expect(ok.status, ok.reason).toBe('done');
    expect(safetyOrderChoiceStore.all()).toHaveLength(1);
    expect(safetyOrderChoiceStore.all()[0]).toMatchObject({
      planningWeek: WEEK,
      supplierId: SUP,
      materialCode: MAT,
      value: 0,
      reason: 'No call this week',
      setAt: sdcClock.now(),
      setBy: NO_PERSON
    });
    const again = await choose(planning, { value: 100, reason: 'Changed after review' });
    expect(again.status, again.reason).toBe('done');
    expect(safetyOrderChoiceStore.all()).toHaveLength(2);
    expect(safetyOrderChoiceStore.all()[0].value).toBe(0);
    expect(safetyOrderChoiceStore.all()[1].value).toBe(100);
  });

  it('AC-4 · a past planning week and a payload week that does not match the key are refused', async () => {
    const past = await pathPast();
    expect(past.status).toBe('failed');
    expect(past.reason).toMatch(/STALE_WEEK|current planning week/i);
    const mismatch = await cmd.dispatch(planning, {
      transitionId: 't_safetyorderchoice_set',
      entity: 'safetyOrderChoice',
      entityId: safetyOrderChoiceKey(WEEK, SUP, MAT),
      payload: {
        planningWeek: '2026-09-07',
        safetyOrderChoiceValue: 0,
        safetyOrderChoiceReason: 'Another week'
      }
    });
    expect(mismatch.status).toBe('failed');
    expect(mismatch.reason).toMatch(/WEEK_MISMATCH|week/i);
    expect(safetyOrderChoiceStore.all()).toHaveLength(0);
  });

  it('AC-1 · DA uses 0 in week 1: total DA drops by the calculated safety order; further weeks unchanged', async () => {
    const before = mustRow();
    const calculated = before.today.safetyOrder;
    expect(calculated).toBeGreaterThan(0);
    const beforeTotal = before.today.totalDa;
    const beforeWeeks = before.today.weeks.map((w) => w.da);
    expect((await choose(planning, { value: 0, reason: 'No call this week' })).status).toBe('done');
    const after = mustRow();
    expect(after.today.safetyOrder).toBe(calculated);
    expect(after.today.safetyOrderUsed).toBe(0);
    expect(after.today.weeks[0].safety).toBe(0);
    expect(after.today.totalDa).toBe(beforeTotal - calculated);
    expect(after.today.weeks.slice(1).map((w) => w.da)).toEqual(beforeWeeks.slice(1));
    expect(after.safetyOrderChoice).toMatchObject({
      calculated,
      used: 0,
      value: 0,
      reason: 'No call this week'
    });
  });

  it('AC-2 · ROP Order is the same before and after the choice', async () => {
    const before = mustRow();
    expect((await choose(planning, { value: 0, reason: 'No call this week' })).status).toBe('done');
    const after = mustRow();
    expect(after.today.ropOrder).toBe(before.today.ropOrder);
    expect(after.today.cycleStock).toBe(before.today.cycleStock);
    expect(after.today.safetyOrder).toBe(before.today.safetyOrder);
  });

  it('AC-5 · the next planning week starts from the calculated value, while the 4-week list shows last week’s 0', async () => {
    expect((await choose(planning, { value: 0, reason: 'No call this week' })).status).toBe('done');
    expect((await publish()).status).toBe('done');
    sdcClock.set('2026-09-08T03:00:00.000Z');
    const next = mustRow();
    expect(next.planningWeek).toBe('2026-09-07');
    expect(next.today.safetyOrderUsed).toBe(next.today.safetyOrder);
    expect(next.today.weeks[0].safety).toBe(next.today.safetyOrder);
    expect(next.safetyOrderChoice.value).toBeNull();
    const lastWeek = next.safetyOrderHistory.find((h) => h.week === WEEK);
    expect(lastWeek?.safety).toBe(0);
  });

  it('AC-6 · after a published week, a changed safety order alone is enough to publish again', async () => {
    const beforeCount = demandAnticipationStore.all().length;
    expect((await choose(planning, { value: 0, reason: 'No call this week' })).status).toBe('done');
    const res = await publish();
    expect(res.status, res.reason).toBe('done');
    expect(demandAnticipationStore.all().length).toBe(beforeCount + 1);
    const published = mustRow();
    expect(published.planSource).toBe('published');
    expect(published.plan.weeks[0].safety).toBe(0);
    expect(published.plan.safetyOrderUsed).toBe(0);
  });

  it('AC-7 · procurement-only and supplier seats cannot change it, and the supplier sees a choice only after publication', async () => {
    const before = mustRow();
    const calculated = before.today.safetyOrder;
    const procurementRes = await choose(procurement, { value: 0, reason: 'Not allowed' });
    expect(procurementRes.status).toBe('failed');
    expect(procurementRes.reason).toMatch(/safetyorderchoice:set|role|ROLE/i);
    await expect(choose(supplier, { value: 0, reason: 'Not allowed' })).rejects.toMatchObject({
      code: 'SCOPE_DENIED'
    });
    expect(safetyOrderChoiceStore.all()).toHaveLength(0);

    expect((await choose(planning, { value: 0, reason: 'No call this week' })).status).toBe('done');
    const supplierBeforePublish = supplierDemandAnticipation().find(
      (r) => r.supplierId === SUP && r.materialCode === MAT
    );
    expect(supplierBeforePublish?.weeks[0].safety).toBe(calculated);
    expect((await publish()).status).toBe('done');
    const supplierAfterPublish = supplierDemandAnticipation().find(
      (r) => r.supplierId === SUP && r.materialCode === MAT
    );
    expect(supplierAfterPublish?.weeks[0].safety).toBe(0);
  });

  it('AC-8 · with safetyStockOn off, calculated is 0 and used is 0 as today', () => {
    osipParamStore.append({
      key: osipParamKey('safetyStockOn', { materialCode: MAT }),
      param: 'safetyStockOn',
      value: false,
      previous: true,
      reason: 'Supplier audit pending',
      setAt: sdcClock.now(),
      setBy: NO_PERSON
    });
    const row = mustRow();
    expect(row.today.safetyOrder).toBe(0);
    expect(row.today.safetyOrderUsed).toBe(0);
    expect(row.today.weeks[0].safety).toBe(0);
    expect(row.safetyOrderChoice.calculated).toBe(0);
  });
});

/** A choice for the past planning week (2026-08-24) while the hub is on 2026-08-31. */
async function pathPast() {
  return cmd.dispatch(planning, {
    transitionId: 't_safetyorderchoice_set',
    entity: 'safetyOrderChoice',
    entityId: safetyOrderChoiceKey('2026-08-24', SUP, MAT),
    payload: {
      planningWeek: '2026-08-24',
      safetyOrderChoiceValue: 0,
      safetyOrderChoiceReason: 'Past week'
    }
  });
}
