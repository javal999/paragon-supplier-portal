// ─────────────────────────────────────────────────────────────────────────────
// BL-483 — the read models use the one deadline: the first publication of a
// weekly plan sets it, and a later publication of the same plan does not move
// it. `supplierDemandAnticipation` (the DA page) and `supplierWeeklyPublication`
// (the weekly page) read the same due date.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sdcClock } from '../../sdc';
import { NO_PERSON } from '@context/noPerson';
import { hubWorkingCalendar, workingCalendarStore } from '../../transitions/workingCalendarStore';
import { hubSettingsStore } from '../../transitions/hubSettingsStore';
import { daConfirmationDueAt } from '../../transitions/daConfirmationRules';
import { demandAnticipationStore } from './stores/demandAnticipationStore';
import { daConfirmationStore } from './stores/daConfirmationStore';
import { supplierWeeklyPublication } from './daConfirmationReadModel';
import { supplierDemandAnticipation } from './demandAnticipationReadModel';
/** @import { DemandAnticipationEntry } from '../../transitions/demandAnticipationRules' */

const DUE_8_SEP = '2026-09-08T16:59:00.000Z'; // Tue 8 Sep 23:59 WIB (Fri 4 Sep holiday)
const DUE_7_OCT = '2026-10-07T16:59:00.000Z'; // Wed 7 Oct 23:59 WIB
const DUE_14_OCT = '2026-10-14T16:59:00.000Z'; // Wed 14 Oct 23:59 WIB

/** The sample publication's entries (all pairs). */
const seedEntries = () => {
  const seed = demandAnticipationStore.all()[0];
  if (!seed) throw new Error('the sample publication is missing');
  return seed.entries;
};

/**
 * Append a publication with the sample publication's shape.
 * @param {string} planningWeek
 * @param {string} publishedAt
 * @param {readonly DemandAnticipationEntry[]} [entries]
 */
const addPublication = (planningWeek, publishedAt, entries = seedEntries()) => {
  const seed = demandAnticipationStore.all()[0];
  return demandAnticipationStore.add({
    publishedAt,
    actor: seed.actor,
    source: 'publish',
    planningWeek,
    agreedFirstOutside: [],
    entries,
    ...(seed.ledgerMark ? { ledgerMark: seed.ledgerMark } : {})
  });
};

/**
 * Add the weekly plans of 7 and 14 September after the sample plan of 31 August.
 * @returns {void}
 */
const addSeptemberPlans = () => {
  addPublication('2026-09-07', '2026-09-07T12:00:00.000Z');
  addPublication('2026-09-14', '2026-09-14T12:00:00.000Z');
};

/**
 * Insert a confirmation record through the store.
 * @param {string} week
 * @param {string} [publicationId]
 * @param {string} [recordedAt]
 */
const confirmWeek = (week, publicationId = 'dap-0001', recordedAt = '2026-09-01T03:00:00.000Z') =>
  daConfirmationStore.insert({
    supplierId: 'sup-007',
    week,
    publicationId,
    soh: [{ materialCode: 'PK-PETB-8802', soh: 22000 }],
    changedFields: [],
    recordedAt,
    recordedBy: NO_PERSON
  });

beforeEach(() => {
  sdcClock.reset();
  hubSettingsStore.reset();
  workingCalendarStore.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
});

afterEach(() => {
  sdcClock.reset();
});

describe('BL-483 · one deadline across the supplier pages', () => {
  it('AC-5 · published once only: every sample supplier keeps the same deadline as before, holidays included', () => {
    const calendar = hubWorkingCalendar();
    const seed = demandAnticipationStore.all()[0];
    if (!seed) throw new Error('the sample publication is missing');
    const expected = daConfirmationDueAt(seed.publishedAt, calendar);
    // The Friday 4 September holiday moved the Wednesday 9 Sep deadline back to Tue 8 Sep.
    expect(expected).toBe(DUE_8_SEP);

    const rows = supplierDemandAnticipation();
    const suppliers = [...new Set(rows.map((r) => r.supplierId))];
    expect(suppliers.length).toBeGreaterThan(1);
    for (const supplierId of suppliers) {
      const own = rows.filter((r) => r.supplierId === supplierId);
      expect(own.length, supplierId).toBeGreaterThan(0);
      for (const row of own) expect(row.confirmation.dueAt, supplierId).toBe(expected);
      const weekly = supplierWeeklyPublication(supplierId);
      expect(weekly, supplierId).not.toBe(null);
      expect(weekly?.publishedAt, supplierId).toBe(seed.publishedAt);
      expect(daConfirmationDueAt(weekly?.publishedAt ?? '', calendar), supplierId).toBe(expected);
    }
  });

  it('AC-6 · a supplier only in the second publication has the same deadline as the others', () => {
    const entries = seedEntries();
    addPublication(
      '2026-09-28',
      '2026-10-02T12:00:00.000Z',
      entries.filter((e) => e.supplierId === 'sup-007')
    );
    addPublication(
      '2026-09-28',
      '2026-10-03T12:00:00.000Z',
      entries.filter((e) => e.supplierId === 'sup-002')
    );
    sdcClock.set('2026-10-05T03:00:00.000Z'); // Mon 5 Oct 10:00 WIB

    const rows = supplierDemandAnticipation();
    const dueOf = (/** @type {string} */ supplierId) => [
      ...new Set(rows.filter((r) => r.supplierId === supplierId).map((r) => r.confirmation.dueAt))
    ];
    expect(dueOf('sup-007')).toEqual([DUE_7_OCT]);
    expect(dueOf('sup-002')).toEqual([DUE_7_OCT]);
    expect(supplierWeeklyPublication('sup-007')?.dueAt).toBe(DUE_7_OCT);
    expect(supplierWeeklyPublication('sup-002')?.dueAt).toBe(DUE_7_OCT);
  });

  it('AC-4 · the never-confirmed supplier is overdue for the plan of 7 September; an earlier confirmation is carried forward', () => {
    addSeptemberPlans();
    sdcClock.set('2026-09-16T17:00:00.000Z'); // 17 Sep 00:00 WIB

    const before = supplierWeeklyPublication('sup-007');
    expect(before?.overdueWeek).toBe('2026-09-07');
    expect(before?.carriedFromWeek).toBe(null);

    confirmWeek('2026-08-31');
    const after = supplierWeeklyPublication('sup-007');
    expect(after?.overdueWeek).toBe(null);
    expect(after?.carriedFromWeek).toBe('2026-08-31');
  });

  it('AC-8 · first confirmation on Tuesday 6 October for the newest plan: on 8 October nothing is overdue', () => {
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    const second = addPublication('2026-10-05', '2026-10-05T12:00:00.000Z');
    sdcClock.set('2026-10-08T03:00:00.000Z'); // Thu 8 Oct 10:00 WIB

    // Control: before confirming, the plan of 28 September (deadline 7 Oct) is overdue.
    expect(supplierWeeklyPublication('sup-007')?.overdueWeek).toBe('2026-09-28');

    confirmWeek('2026-10-05', second.id, '2026-10-06T03:00:00.000Z');
    expect(supplierWeeklyPublication('sup-007')?.overdueWeek).toBe(null);
  });

  it('point 6 · plan updated on a later publication before the shown deadline passes; not after it passes', () => {
    const seed = demandAnticipationStore.all()[0];
    if (!seed) throw new Error('the sample publication is missing');
    // A second publication of the sample weekly plan at the same instant.
    addPublication('2026-08-31', seed.publishedAt);
    sdcClock.set('2026-08-31T12:00:00.000Z');

    const updated = supplierWeeklyPublication('sup-007');
    expect(updated?.dueAt).toBe(DUE_8_SEP);
    expect(updated?.planUpdatedAt).toBe(seed.publishedAt);

    // After the shown deadline has passed the page keeps the last deadline and
    // no longer says the plan was updated before it.
    sdcClock.set('2026-09-09T03:00:00.000Z');
    const after = supplierWeeklyPublication('sup-007');
    expect(after?.dueAt).toBe(DUE_8_SEP);
    expect(after?.planUpdatedAt).toBe(null);
  });

  it('point 2 · the Monday publication of a new plan does not move the Wednesday of Friday’s plan', () => {
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    addPublication('2026-10-05', '2026-10-05T12:00:00.000Z');
    sdcClock.set('2026-10-05T03:00:00.000Z');

    const weekly = supplierWeeklyPublication('sup-007');
    expect(weekly?.dueAt).toBe(DUE_7_OCT);
    const da = supplierDemandAnticipation();
    expect(da.find((r) => r.supplierId === 'sup-007')?.confirmation.dueAt).toBe(DUE_7_OCT);
    // Control: Monday's own publication would set 14 Oct.
    expect(daConfirmationDueAt('2026-10-05T12:00:00.000Z', hubWorkingCalendar())).toBe(DUE_14_OCT);
  });

  it('point 7 · a confirmation given before the second publication is treated as today', () => {
    const recordedAt = '2026-09-01T03:00:00.000Z';
    confirmWeek('2026-08-31', 'dap-0001', recordedAt);
    sdcClock.set('2026-09-02T03:00:00.000Z');
    expect(supplierWeeklyPublication('sup-007')?.confirmedAt).toBe(recordedAt);

    // A correction of the same weekly plan on Saturday 5 September.
    addPublication('2026-08-31', '2026-09-05T12:00:00.000Z');
    sdcClock.set('2026-09-05T03:00:00.000Z');
    const after = supplierWeeklyPublication('sup-007');
    // The confirmation stays in force, the deadline does not move, and the
    // page says the plan was updated before that deadline.
    expect(after?.confirmedAt).toBe(recordedAt);
    expect(after?.dueAt).toBe(DUE_8_SEP);
    expect(after?.planUpdatedAt).toBe('2026-09-05T12:00:00.000Z');
    expect(after?.overdueWeek).toBe(null);
    expect(after?.carriedFromWeek).toBe(null);
    // Control: the correction's own date would set Wednesday 16 September.
    expect(daConfirmationDueAt('2026-09-05T12:00:00.000Z', hubWorkingCalendar())).toBe(
      '2026-09-16T16:59:00.000Z'
    );
  });
});
