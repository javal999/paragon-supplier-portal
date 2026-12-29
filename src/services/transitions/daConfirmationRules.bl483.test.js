// ─────────────────────────────────────────────────────────────────────────────
// BL-483 — the first publication of a weekly plan sets its deadline.
//
// A weekly plan is the publications that share one `planningWeek`. Its FIRST
// publication sets the deadline; a later publication of the same plan does not
// move it. Each new weekly plan has its own deadline and the page shows the
// earliest deadline that has not passed, else the last one. A supplier that
// never confirmed and misses a deadline is overdue; any confirmation covers it
// (carried forward to later plans, counted for earlier ones).
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import {
  daConfirmationDueAt,
  daDeadlinePublication,
  daOverduePlanWeeks
} from './daConfirmationRules';
import { hubWorkingCalendar, workingCalendarStore } from './workingCalendarStore';
import { hubSettingsStore } from './hubSettingsStore';

const DUE_8_SEP = '2026-09-08T16:59:00.000Z'; // Tue 8 Sep 23:59 WIB (Fri 4 Sep holiday)
const DUE_16_SEP = '2026-09-16T16:59:00.000Z'; // Wed 16 Sep 23:59 WIB
const DUE_23_SEP = '2026-09-23T16:59:00.000Z'; // Wed 23 Sep 23:59 WIB
const DUE_7_OCT = '2026-10-07T16:59:00.000Z'; // Wed 7 Oct 23:59 WIB
const DUE_14_OCT = '2026-10-14T16:59:00.000Z'; // Wed 14 Oct 23:59 WIB

/**
 * @param {string} id
 * @param {string} planningWeek
 * @param {string} publishedAt
 * @param {readonly string[]} [suppliers]
 */
const pub = (id, planningWeek, publishedAt, suppliers = ['sup-007']) => ({
  id,
  planningWeek,
  publishedAt,
  entries: suppliers.map((supplierId) => ({ supplierId }))
});

/**
 * The deadline a picked publication sets.
 * @param {{ readonly publishedAt: string } | null} picked
 * @param {import('@lib/workingCalendar').WorkingCalendar} calendar
 * @returns {string | null}
 */
const dueOf = (picked, calendar) =>
  picked === null ? null : daConfirmationDueAt(picked.publishedAt, calendar);

beforeEach(() => {
  hubSettingsStore.reset();
  workingCalendarStore.reset();
});

describe('BL-483 · the first publication of a weekly plan sets its deadline', () => {
  it('AC-1 · Friday 2 October then Monday 5 October: the deadline is Wednesday 7 October', () => {
    const calendar = hubWorkingCalendar();
    const friday = pub('p1', '2026-09-28', '2026-10-02T12:00:00.000Z');
    const monday = pub('p2', '2026-10-05', '2026-10-05T12:00:00.000Z');
    const now = '2026-10-05T12:00:00.000Z';
    expect(dueOf(daDeadlinePublication([friday, monday], now, calendar), calendar)).toBe(DUE_7_OCT);
    // Control of the old rule: measured from Monday's publication it moved to 14 Oct.
    expect(daConfirmationDueAt(monday.publishedAt, calendar)).toBe(DUE_14_OCT);
  });

  it('AC-2 · published Fri 2, Sat 3, Mon 5 and Tue 6 October: still Wednesday 7 October', () => {
    const calendar = hubWorkingCalendar();
    const publications = [
      pub('p1', '2026-09-28', '2026-10-02T12:00:00.000Z'),
      pub('p2', '2026-09-28', '2026-10-03T12:00:00.000Z'), // Sat correction of the same plan
      pub('p3', '2026-10-05', '2026-10-05T12:00:00.000Z'),
      pub('p4', '2026-10-05', '2026-10-06T12:00:00.000Z')
    ];
    const now = '2026-10-06T12:00:00.000Z';
    const picked = daDeadlinePublication(publications, now, calendar);
    expect(dueOf(picked, calendar)).toBe(DUE_7_OCT);
    // The Friday publication is the one that set the plan's deadline.
    expect(picked?.id).toBe('p1');
  });

  it('point 2 · a later publication of the same weekly plan does not move its deadline', () => {
    const calendar = hubWorkingCalendar();
    const first = pub('p1', '2026-09-28', '2026-10-02T12:00:00.000Z');
    const correction = pub('p2', '2026-09-28', '2026-10-05T12:00:00.000Z');
    const now = '2026-10-05T12:00:00.000Z';
    expect(dueOf(daDeadlinePublication([first, correction], now, calendar), calendar)).toBe(
      DUE_7_OCT
    );
    // Control: the correction's own publication date would set 14 Oct.
    expect(daConfirmationDueAt(correction.publishedAt, calendar)).toBe(DUE_14_OCT);
  });

  it('AC-3 · plans of 7 and 14 September: 8 Sep on 7-8 Sep, 16 Sep from 9 Sep until it passes, then 23 Sep', () => {
    const calendar = hubWorkingCalendar();
    const publications = [
      pub('p31', '2026-08-31', '2026-08-31T12:00:00.000Z'),
      pub('p07', '2026-09-07', '2026-09-07T12:00:00.000Z'),
      pub('p14', '2026-09-14', '2026-09-14T12:00:00.000Z')
    ];
    /** @param {string} now */
    const dueAt = (now) => dueOf(daDeadlinePublication(publications, now, calendar), calendar);
    expect(dueAt('2026-09-07T03:00:00.000Z')).toBe(DUE_8_SEP); // Mon 7 Sep 10:00 WIB
    expect(dueAt('2026-09-08T05:00:00.000Z')).toBe(DUE_8_SEP); // Tue 8 Sep 12:00 WIB
    expect(dueAt('2026-09-09T03:00:00.000Z')).toBe(DUE_16_SEP); // Wed 9 Sep 10:00 WIB
    expect(dueAt('2026-09-15T03:00:00.000Z')).toBe(DUE_16_SEP); // after the 14 Sep publication
    expect(dueAt('2026-09-17T00:00:00.000Z')).toBe(DUE_23_SEP); // after 16 Sep 23:59 WIB
    expect(dueAt('2026-09-24T03:00:00.000Z')).toBe(DUE_23_SEP); // every deadline passed: the last
  });

  it('AC-4 · the plan of 7 September is overdue at 17 September 00:00 WIB when never confirmed; an earlier confirmation is not overdue', () => {
    const calendar = hubWorkingCalendar();
    const publications = [
      pub('p31', '2026-08-31', '2026-08-31T12:00:00.000Z', ['sup-007']),
      pub('p07', '2026-09-07', '2026-09-07T12:00:00.000Z', ['sup-007']),
      pub('p14', '2026-09-14', '2026-09-14T12:00:00.000Z', ['sup-007'])
    ];
    const now = '2026-09-16T17:00:00.000Z'; // 17 Sep 00:00 WIB
    expect(daOverduePlanWeeks(publications, [], 'sup-007', now, calendar)).toEqual([
      '2026-08-31',
      '2026-09-07'
    ]);
    // Boundary: at 16 Sep 23:59 WIB (16:59Z) the deadline of 16 Sep has not passed.
    expect(
      daOverduePlanWeeks(publications, [], 'sup-007', '2026-09-16T16:59:00.000Z', calendar)
    ).toEqual(['2026-08-31']);
    // A supplier who confirmed the plan of 31 August: carried forward, not overdue.
    expect(
      daOverduePlanWeeks(
        publications,
        [{ supplierId: 'sup-007', week: '2026-08-31' }],
        'sup-007',
        now,
        calendar
      )
    ).toEqual([]);
    // Control: a plan that holds none of this supplier's materials is not overdue for it.
    expect(daOverduePlanWeeks(publications, [], 'sup-002', now, calendar)).toEqual([]);
  });

  it('AC-6 · a supplier only in the second publication has the same deadline as the others', () => {
    const calendar = hubWorkingCalendar();
    const first = pub('p1', '2026-09-28', '2026-10-02T12:00:00.000Z', ['sup-007']);
    const second = pub('p2', '2026-09-28', '2026-10-03T12:00:00.000Z', ['sup-002']);
    const now = '2026-10-05T03:00:00.000Z';
    const picked = daDeadlinePublication([first, second], now, calendar);
    expect(dueOf(picked, calendar)).toBe(DUE_7_OCT);
    // The deadline is the plan's first publication, whether or not it holds the supplier.
    expect(picked?.id).toBe('p1');
  });

  it('AC-8 · first confirmation on Tuesday 6 October for the newest plan: on 8 October nothing is overdue', () => {
    const calendar = hubWorkingCalendar();
    const publications = [
      pub('p1', '2026-09-28', '2026-10-02T12:00:00.000Z', ['sup-007']),
      pub('p2', '2026-10-05', '2026-10-05T12:00:00.000Z', ['sup-007'])
    ];
    const now = '2026-10-08T03:00:00.000Z'; // Thu 8 Oct 10:00 WIB
    // Control: without a confirmation the plan of 28 Sep (deadline 7 Oct) is overdue.
    expect(daOverduePlanWeeks(publications, [], 'sup-007', now, calendar)).toEqual(['2026-09-28']);
    // The one confirmation is for the newest plan (5 Oct); it also counts for
    // the earlier plan this supplier did not confirm.
    expect(
      daOverduePlanWeeks(
        publications,
        [{ supplierId: 'sup-007', week: '2026-10-05' }],
        'sup-007',
        now,
        calendar
      )
    ).toEqual([]);
  });
});
