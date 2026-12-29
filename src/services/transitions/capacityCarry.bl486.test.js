// ─────────────────────────────────────────────────────────────────────────────
// BL-486 — a new capacity week takes the supplier's last figure.
//
// Owner's rule (2026-12-29): each week the hub takes the supplier's last
// capacity figure and compares it with the demand PTI needs. The supplier
// updates capacity only when it changes. A horizon week after the last week of
// the latest submission carries that last week's `allocated` and `upside`,
// derived at call time — nothing is stored, and a new submission replaces it.
// The reason, the note and `upsideConfirmed` stay with the week they were
// stated for, and a last figure of 0 is carried as 0.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
/** @import { CapacityPlan, CapacitySubmission, ForecastCommitmentLine, PlanningGroupEvent, QueryScope } from '../data/types' */
/** @import { InventoryDeclaration, MaterialMasterEntry } from '../sdc/types' */
/** @import { SimulationQuery, SimulationWorld, StockSimulation } from './simulateSupplierStock' */
import {
  alertGapWeeks,
  buildCapacityPlans,
  gapWeeks,
  horizonWeeks,
  isCurrentPlan,
  isGapWeek,
  isUpsideConfirmed,
  ltpCapacityLevel,
  planStatus
} from './capacityRules';
import { addDays } from './inventoryRules';
import { isSimulationRefusal, simulateSupplierStock } from './simulateSupplierStock';
import { MockCommandService } from '../data/mock/MockCommandService';
import { MockProcurementService } from '../data/mock/MockProcurementService';
import { requirementResponseStore } from '../data/mock/stores/requirementResponseStore';
import { forecastVersionStore, forecastViewStore } from '../data/mock/stores/forecastHubStores';
import { capacityStore, inventoryAlertLedger } from '../data/mock/stores/inventoryHubStores';
import { PERSONA_SYSTEM_ROLES } from './businessRoles';
import { sdcClock } from '../sdc';
import { NO_PERSON } from '@context/noPerson';

const SUP = 'sup-X';
const GROUP = 'pg-1';
const FIRST = '2026-08-31'; // the Monday the example starts on
const LAST_SUBMITTED = '2026-11-23'; // 13th week of the 31 August submission
const NEW_WEEK = '2026-11-30'; // the week that enters on 7 September
const ON_7_SEP = '2026-09-07T03:00:00.000Z';

/**
 * The 13 weekly buckets from `first` (Mondays).
 * @param {string} first
 * @param {(i: number) => Partial<CapacitySubmission['weeks'][number]>} [extra]
 * @returns {CapacitySubmission['weeks'][number][]}
 */
const thirteenWeeks = (first, extra = () => ({})) =>
  Array.from({ length: 13 }, (_, i) => ({
    week: addDays(first, i * 7),
    allocated: 100,
    ...extra(i)
  }));

/**
 * The example: 100 for each of the 13 weeks from 31 August 2026 (last week 23
 * November), with the last week overridable.
 * @param {Partial<CapacitySubmission['weeks'][number]>} [last]
 * @returns {CapacitySubmission}
 */
const exampleSubmission = (last = {}) => ({
  id: 'cap-example',
  supplierId: SUP,
  planningGroupId: GROUP,
  submittedAt: '2026-08-31T02:00:00.000Z',
  weeks: thirteenWeeks(FIRST, (i) => (i === 12 ? last : {}))
});

/** @param {string} code @returns {MaterialMasterEntry} */
const masterEntry = (code) =>
  /** @type {MaterialMasterEntry} */ (
    /** @type {unknown} */ ({
      materialCode: code,
      label: code,
      materialGroup: 'MG-01',
      materialType: 'VERP',
      canonicalUom: 'KG',
      planningGroupId: GROUP
    })
  );

/**
 * @param {string} week
 * @param {number} qty
 * @returns {Pick<ForecastCommitmentLine, 'supplierId' | 'materialCode' | 'periodStart' | 'periodEnd' | 'forecastQty'>}
 */
const weeklyLine = (week, qty) => ({
  supplierId: SUP,
  materialCode: 'M-1',
  periodStart: week,
  periodEnd: addDays(week, 6),
  forecastQty: qty
});

/**
 * @param {{
 *   submissions?: readonly CapacitySubmission[];
 *   ltpLines?: readonly ReturnType<typeof weeklyLine>[];
 *   moves?: readonly Extract<PlanningGroupEvent, { kind: 'moved' }>[];
 * }} [opts]
 * @returns {import('./capacityRules').CapacityInputs}
 */
const input = ({ submissions = [exampleSubmission()], ltpLines = [], moves = [] } = {}) => ({
  assignments: [{ supplierId: SUP, materialCode: 'M-1' }],
  master: masterEntry,
  supplierName: () => 'Supplier X',
  submissions,
  ltpLines,
  moves
});

/**
 * @param {string} nowIso
 * @param {Parameters<typeof input>[0]} [opts]
 * @returns {CapacityPlan}
 */
const planAt = (nowIso, opts) => {
  const [plan] = buildCapacityPlans(input(opts), nowIso);
  return plan;
};

/**
 * @param {CapacityPlan} plan
 * @param {string} week
 * @returns {CapacityPlan['weeks'][number]}
 */
const weekOf = (plan, week) => {
  const w = plan.weeks.find((x) => x.week === week);
  if (!w) throw new Error(`the plan holds no week ${week}`);
  return w;
};

describe('BL-486 — the carried week in the plan', () => {
  it('the example, demand 80: on 7 September the week of 30 November carries 100 from 23 November and the group is confirmed', () => {
    const plan = planAt(ON_7_SEP, { ltpLines: [weeklyLine(NEW_WEEK, 80)] });
    const carried = weekOf(plan, NEW_WEEK);
    expect(carried.entry).toEqual({ week: NEW_WEEK, allocated: 100, carriedFrom: LAST_SUBMITTED });
    expect(carried.demand).toBe(80);
    expect(isGapWeek(carried)).toBe(false);
    expect(isCurrentPlan(plan)).toBe(true);
    expect(planStatus(plan)).toBe('confirmed');
    // The weeks the supplier stated keep their own entries, unmarked.
    const stated = weekOf(plan, LAST_SUBMITTED);
    expect(stated.entry).toEqual({ week: LAST_SUBMITTED, allocated: 100 });
    expect(stated.entry?.carriedFrom).toBeUndefined();
  });

  it('the example, demand 120: the carried week is a gap of 20, and PTI sees the gap and its alert', () => {
    const plan = planAt(ON_7_SEP, { ltpLines: [weeklyLine(NEW_WEEK, 120)] });
    const carried = weekOf(plan, NEW_WEEK);
    expect(carried.entry).toEqual({ week: NEW_WEEK, allocated: 100, carriedFrom: LAST_SUBMITTED });
    expect(isGapWeek(carried)).toBe(true);
    expect(gapWeeks(plan).map((w) => [w.week, w.demand - (w.entry?.allocated ?? 0)])).toEqual([
      [NEW_WEEK, 20]
    ]);
    expect(ltpCapacityLevel(carried.demand, carried.entry)).toBe('cannotSupply');
    expect(alertGapWeeks(plan).map((w) => w.week)).toEqual([NEW_WEEK]);
    expect(planStatus(plan)).toBe('gap');
  });

  it('carries allocated and upside only: the reason, the note and the confirmation stay with their own week', () => {
    const submission = exampleSubmission({
      allocated: 100,
      upside: 30,
      upsideConfirmed: true,
      reason: 'capacity',
      note: 'line stop'
    });
    const plan = planAt(ON_7_SEP, {
      submissions: [submission],
      ltpLines: [weeklyLine(NEW_WEEK, 120)]
    });
    const carried = weekOf(plan, NEW_WEEK);
    expect(carried.entry).toEqual({
      week: NEW_WEEK,
      allocated: 100,
      upside: 30,
      carriedFrom: LAST_SUBMITTED
    });
    expect(carried.entry).not.toHaveProperty('reason');
    expect(carried.entry).not.toHaveProperty('note');
    expect(carried.entry).not.toHaveProperty('upsideConfirmed');
    // 120 against 100 allocated and 30 additional capacity: amber, unconfirmed.
    expect(ltpCapacityLevel(carried.demand, carried.entry)).toBe('needsAdditional');
    expect(isUpsideConfirmed('needsAdditional', carried.entry)).toBe(false);
  });

  it('5 weeks after the last submitted week carry the last figure (100), not an older one', () => {
    // A submission that stated 40 until its last week, 100.
    const submission = {
      ...exampleSubmission(),
      weeks: thirteenWeeks(FIRST, (i) => ({ allocated: i === 12 ? 100 : 40 }))
    };
    const on5Oct = '2026-10-05T03:00:00.000Z';
    expect(horizonWeeks(on5Oct).filter((w) => w > LAST_SUBMITTED)).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28'
    ]);
    const plan = planAt(on5Oct, { submissions: [submission] });
    for (const week of ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']) {
      expect(weekOf(plan, week).entry).toEqual({
        week,
        allocated: 100,
        carriedFrom: LAST_SUBMITTED
      });
    }
    // The weeks the submission states keep their own figure.
    expect(weekOf(plan, '2026-10-05').entry).toEqual({ week: '2026-10-05', allocated: 40 });
    expect(planStatus(plan)).toBe('confirmed');
  });

  it('a last figure of 0 is carried as 0, not replaced by an older figure', () => {
    const submission = {
      ...exampleSubmission(),
      weeks: thirteenWeeks(FIRST, (i) => ({ allocated: i === 12 ? 0 : 100 }))
    };
    const plan = planAt(ON_7_SEP, {
      submissions: [submission],
      ltpLines: [weeklyLine(NEW_WEEK, 25)]
    });
    const carried = weekOf(plan, NEW_WEEK);
    expect(carried.entry).toEqual({ week: NEW_WEEK, allocated: 0, carriedFrom: LAST_SUBMITTED });
    expect(isGapWeek(carried)).toBe(true);
    expect(carried.demand - (carried.entry?.allocated ?? 0)).toBe(25);
  });

  it('no submission at all: every week has no figure, the group is Not started, and nothing is carried', () => {
    const plan = planAt(ON_7_SEP, { submissions: [] });
    expect(plan.latest).toBeNull();
    expect(plan.weeks.every((w) => w.entry === null)).toBe(true);
    expect(planStatus(plan)).toBe('notStarted');
  });

  it('a group whose materials moved stays Update needed, carried week included', () => {
    /** @type {Extract<PlanningGroupEvent, { kind: 'moved' }>} */
    const move = {
      kind: 'moved',
      groupId: GROUP,
      fromGroupIds: ['pg-0'],
      materialCodes: ['M-1'],
      at: '2026-09-02T03:00:00.000Z',
      by: NO_PERSON
    };
    const plan = planAt(ON_7_SEP, { moves: [move] });
    const carried = weekOf(plan, NEW_WEEK);
    expect(carried.entry?.carriedFrom).toBe(LAST_SUBMITTED);
    expect(carried.needsReEntry).toBe(true);
    expect(isCurrentPlan(plan)).toBe(false);
    expect(planStatus(plan)).toBe('outdated');
  });

  it('a new submission replaces the carried figure', () => {
    const replacement = {
      id: 'cap-replacement',
      supplierId: SUP,
      planningGroupId: GROUP,
      submittedAt: '2026-09-07T02:00:00.000Z',
      weeks: thirteenWeeks('2026-09-07', (i) =>
        i === 12 ? { allocated: 130 } : { allocated: 110 }
      )
    };
    // Before the new submission the week of 30 November carries 100.
    expect(weekOf(planAt(ON_7_SEP), NEW_WEEK).entry).toEqual({
      week: NEW_WEEK,
      allocated: 100,
      carriedFrom: LAST_SUBMITTED
    });
    const plan = planAt(ON_7_SEP, { submissions: [exampleSubmission(), replacement] });
    expect(plan.latest?.id).toBe('cap-replacement');
    const entry = weekOf(plan, NEW_WEEK).entry;
    expect(entry).toEqual({ week: NEW_WEEK, allocated: 130 });
    expect(entry?.carriedFrom).toBeUndefined();
  });
});

describe('BL-486 — the stock simulation reads the carried figure', () => {
  /**
   * @param {string} [completion]
   * @returns {InventoryDeclaration}
   */
  const declaration = (completion = '2026-12-02') =>
    /** @type {InventoryDeclaration} */ (
      /** @type {unknown} */ ({
        id: 'inv-0100',
        supplierId: SUP,
        materialCode: 'M-1',
        declaredAt: '2026-09-01T02:00:00.000Z',
        totalQty: 0,
        uom: 'KG',
        inProductionQty: 3200,
        productionCompletionDate: completion, // 2 December is in the week of 30 November
        provenance: {
          source: 'SUPPLIER',
          liveness: 'SIMULATED',
          planState: 'committed'
        }
      })
    );

  /** @returns {SimulationQuery} */
  const query = () => ({
    supplierId: SUP,
    materialCode: 'M-1',
    checkDate: '2026-09-07',
    overrides: []
  });

  /**
   * @param {Partial<SimulationWorld>} [over]
   * @returns {SimulationWorld}
   */
  const world = (over = {}) => ({
    nowIso: ON_7_SEP,
    declarations: [declaration()],
    asns: [],
    shipments: [],
    callOffViews: [],
    capacitySubmissions: [exampleSubmission()],
    planningGroupOf: () => GROUP,
    relationships: [],
    ...over
  });

  /**
   * @param {SimulationWorld} [w]
   * @param {Partial<SimulationQuery>} [queryOver]
   * @returns {StockSimulation}
   */
  const run = (w = world(), queryOver = {}) => {
    const r = simulateSupplierStock({ ...query(), ...queryOver }, w);
    if (isSimulationRefusal(r)) throw new Error(`refused: ${r.refusal}`);
    return r;
  };

  it('caps production in the carried week at the same figure the capacity plan shows', () => {
    const plan = planAt(ON_7_SEP);
    const carried = weekOf(plan, NEW_WEEK);
    expect(carried.entry).toEqual({ week: NEW_WEEK, allocated: 100, carriedFrom: LAST_SUBMITTED });
    const r = run();
    // Production completing 2 December falls in the week of 30 November.
    const prod = r.weekly
      .find((w) => w.weekStart === NEW_WEEK)
      ?.events.find((e) => e.kind === 'inProduction');
    expect(prod).toMatchObject({ qty: carried.entry?.allocated, uncappedQty: 3200 });
    expect(prod?.qty).toBe(100);
    expect(r.flags).toContainEqual({ code: 'cappedByCapacity', week: NEW_WEEK });
  });

  it('a week after the 13-week horizon stays as today: no carried figure, no cap, flagged', () => {
    // Completion on 6 January 2027 (week of 4 January) — past the horizon end, 30 November.
    const r = run(world({ declarations: [declaration('2027-01-06')] }), {
      checkDate: '2027-01-06'
    });
    const prod = r.weekly
      .find((w) => w.weekStart === '2027-01-04')
      ?.events.find((e) => e.kind === 'inProduction');
    expect(prod?.qty).toBe(3200);
    expect(r.flags).toContainEqual({ code: 'noCapacityConfirmed', week: '2027-01-04' });
    expect(r.flags.some((f) => f.code === 'cappedByCapacity')).toBe(false);
  });
});

describe('BL-486 — through the real command service and the sample data', () => {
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
  const sup002 = {
    personaType: 'supplier',
    supplierId: 'sup-002',
    businessRoles: PERSONA_SYSTEM_ROLES.supplier,
    actor: NO_PERSON
  };

  beforeEach(() => {
    requirementResponseStore.reset();
    forecastVersionStore.reset();
    forecastViewStore.reset();
    capacityStore.reset();
    inventoryAlertLedger.reset();
    sdcClock.reset();
  });

  /**
   * @param {QueryScope} scope
   * @param {string} materialCode
   * @param {string} period
   * @returns {Promise<ForecastCommitmentLine>}
   */
  const lineOf = async (scope, materialCode, period) => {
    const line = (await reads.getForecastCommitments(scope)).items.find(
      (l) => l.materialCode === materialCode && l.periodBucket === period
    );
    if (!line) throw new Error(`no line ${materialCode} ${period}`);
    return line;
  };

  /**
   * @param {QueryScope} scope
   * @param {ForecastCommitmentLine} l
   * @param {number} qty
   * @returns {Promise<string>}
   */
  const draft = async (scope, l, qty) => {
    const res = await svc.dispatch(scope, {
      transitionId: 't_requirementresponse_submit',
      entity: 'requirementResponse',
      payload: {
        publicationId: l.publicationId,
        planVersion: l.planVersion,
        supplierId: l.supplierId,
        materialCode: l.materialCode,
        periodBucket: l.periodBucket,
        confirmedQty: qty,
        confirmedQtyRaw: String(qty),
        committedDate: l.periodStart
      }
    });
    expect(res.status, res.reason).toBe('done');
    return /** @type {NonNullable<typeof res.entityId>} */ (res.entityId);
  };

  /**
   * @param {QueryScope} scope
   * @param {string} id
   */
  const promote = (scope, id) =>
    svc.dispatch(scope, {
      transitionId: 't_requirementresponse_promote',
      entity: 'requirementResponse',
      entityId: id,
      payload: {}
    });

  it('an LTP commitment touching the carried week is accepted; one for a supplier without any submission is refused CAPACITY_NOT_CONFIRMED', async () => {
    // Control — sup-002's stearic acid group (MG-10) has no submission at all.
    const mg10 = async () =>
      (await reads.getCapacityPlans(sup002)).items.find((p) => p.planningGroupId === 'pg-MG-10');
    expect((await mg10())?.latest).toBeNull();
    const firm = await lineOf(sup002, 'RM-STEAR-7300', '2026-09-07');
    expect(firm.zone).toBe('firm');
    const refused = await promote(sup002, await draft(sup002, firm, firm.forecastQty));
    expect(refused.status).toBe('failed');
    expect(refused.reason).toMatch(/CAPACITY_NOT_CONFIRMED/);

    // Confirm MG-10 on 31 August — the 13 weeks end on 23 November.
    const seeded = await svc.dispatch(sup002, {
      transitionId: 't_capacity_submit',
      entity: 'capacitySubmission',
      payload: {
        supplierId: 'sup-002',
        planningGroupId: 'pg-MG-10',
        weeks: horizonWeeks('2026-08-31T12:00:00.000Z').map((week) => ({ week, allocated: 5000 }))
      }
    });
    expect(seeded.status, seeded.reason).toBe('done');

    // On 19 October the newest horizon week, 30 November, carries 5,000 from 23 November.
    sdcClock.set('2026-10-19T03:00:00.000Z');
    const carried = (await mg10())?.weeks.find((w) => w.week === NEW_WEEK)?.entry;
    expect(carried).toEqual({ week: NEW_WEEK, allocated: 5000, carriedFrom: LAST_SUBMITTED });

    // A fresh raw-material version: its firm weeks now reach 30 November.
    const published = await svc.dispatch(buyer, {
      transitionId: 't_forecastversion_publish',
      entity: 'forecastVersion',
      payload: { stream: 'rawMaterial' }
    });
    expect(published.status, published.reason).toBe('done');
    const touching = await lineOf(sup002, 'RM-STEAR-7300', NEW_WEEK);
    expect(touching.zone).toBe('firm');
    const accepted = await promote(sup002, await draft(sup002, touching, touching.forecastQty));
    expect(accepted.status, accepted.reason).toBe('done');
  });

  it('reading stores nothing, and a new submission replaces the carried figure', async () => {
    sdcClock.set(ON_7_SEP);
    const mg02 = async () =>
      (await reads.getCapacityPlans(sup002)).items.find((p) => p.planningGroupId === 'pg-MG-02');
    const before = await mg02();
    expect(before?.weeks.find((w) => w.week === NEW_WEEK)?.entry).toEqual({
      week: NEW_WEEK,
      allocated: 1200,
      carriedFrom: LAST_SUBMITTED
    });
    // No submission in the store states 30 November — the carry was read, not written.
    expect(capacityStore.all().some((s) => s.weeks.some((w) => w.week === NEW_WEEK))).toBe(false);

    const saved = await svc.dispatch(sup002, {
      transitionId: 't_capacity_submit',
      entity: 'capacitySubmission',
      payload: {
        supplierId: 'sup-002',
        planningGroupId: 'pg-MG-02',
        weeks: horizonWeeks(sdcClock.now()).map((week) => ({
          week,
          allocated: week === NEW_WEEK ? 1500 : 1200
        }))
      }
    });
    expect(saved.status, saved.reason).toBe('done');
    const after = await mg02();
    const entry = after?.weeks.find((w) => w.week === NEW_WEEK)?.entry;
    expect(entry).toEqual({ week: NEW_WEEK, allocated: 1500 });
    expect(entry?.carriedFrom).toBeUndefined();
  });

  it('sample data one week on: the three groups that were only Update needed for the new week are confirmed; gaps and alerts are unchanged', async () => {
    sdcClock.set('2026-09-07T12:00:00.000Z');
    const plans = (await reads.getCapacityPlans(buyer)).items;
    /** @param {string} supplierId @param {string} group */
    const status = (supplierId, group) =>
      planStatus(
        /** @type {CapacityPlan} */ (
          plans.find((p) => p.supplierId === supplierId && p.planningGroupId === group)
        )
      );
    // Before BL-486 these three were Update needed only because 30 November had no figure.
    expect(status('sup-002', 'pg-MG-02')).toBe('confirmed');
    expect(status('sup-007', 'pg-walkthrough-sstp')).toBe('confirmed');
    expect(status('sup-012', 'pg-MG-20')).toBe('confirmed');
    // A gap the supplier stated stays a gap; a group without a submission stays Not started.
    expect(status('sup-007', 'pg-MG-20')).toBe('gap');
    expect(status('sup-005', 'pg-MG-02')).toBe('gap');
    expect(status('sup-007', 'pg-MG-21')).toBe('notStarted');
    // The carried week is compared with demand like any other: no new gaps appeared.
    for (const p of plans) {
      for (const w of p.weeks.filter((x) => x.entry?.carriedFrom === LAST_SUBMITTED)) {
        expect(
          w.entry?.allocated,
          `${p.supplierId} ${p.planningGroupId} ${w.week}`
        ).toBeGreaterThanOrEqual(w.demand);
      }
    }
    const alerts = (await reads.getInventoryAlerts(buyer)).items
      .filter((a) => a.rule === 'capacityBelowDemand')
      .map((a) => a.key)
      .sort();
    expect(alerts).toEqual([
      'capacityBelowDemand|pg-MG-02|sup-005',
      'capacityBelowDemand|pg-MG-20|sup-007'
    ]);
  });
});
