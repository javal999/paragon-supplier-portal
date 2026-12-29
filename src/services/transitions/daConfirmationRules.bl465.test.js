// ─────────────────────────────────────────────────────────────────────────────
// BL-465 (CLO-6) — stock is due Tuesday 23:59 WIB; the weekly plan
// confirmation keeps its Wednesday 23:59 WIB deadline (`daConfirmationDueAt`).
// Stock keeps `updateCycleFor` as the one cycle calculation.
// ─────────────────────────────────────────────────────────────────────────────

import { beforeEach, describe, expect, it } from 'vitest';
import { updateCycleFor, inCycle } from './updateCycle';
import { updateCycleSettings } from './inventoryConfig';
import { hubWorkingCalendar, workingCalendarStore } from './workingCalendarStore';
import { daConfirmationDueAt } from './daConfirmationRules';
import { hubSettingsStore } from './hubSettingsStore';

beforeEach(() => {
  hubSettingsStore.reset();
  workingCalendarStore.reset();
});

const withHoliday = (/** @type {string} */ date) => {
  const base = hubWorkingCalendar();
  return { ...base, holidays: new Set([...base.holidays, date]) };
};

describe('BL-465 · the weekly deadlines', () => {
  it('AC-1 · Monday 31 August: stock is due Tuesday 1 September 23:59 WIB; the weekly plan confirmation uses its Wednesday deadline', () => {
    const calendar = hubWorkingCalendar();
    const settings = updateCycleSettings();
    expect(settings.cutoffDay).toBe(2);
    const stock = updateCycleFor('2026-08-31T12:00:00.000Z', calendar, settings).cutoff;
    expect(stock).toBe('2026-09-01T16:59:00.000Z');
    // The sample weekly publication is stamped Monday 31 Aug and the sample
    // calendar has the plant shutdown on Wed 2 Sep and the seeded ruling on
    // Fri 4 Sep. Reusing the weekly plan deadline therefore lands on Tue 8 Sep;
    // a separate Wednesday calculation would contradict the weekly plan page.
    const publication = '2026-08-31T12:00:00.000Z';
    expect(daConfirmationDueAt(publication, calendar)).toBe('2026-09-08T16:59:00.000Z');
  });

  it('AC-3 · a stock update Tuesday 23:59 WIB counts this week; one minute later counts next week', () => {
    const calendar = hubWorkingCalendar();
    const settings = updateCycleSettings();
    const atCutoff = '2026-09-01T16:59:00.000Z';
    const thisWeek = updateCycleFor(atCutoff, calendar, settings);
    expect(thisWeek.cutoff).toBe(atCutoff);
    expect(inCycle(atCutoff, thisWeek)).toBe(true);
    const justAfter = '2026-09-01T17:00:00.000Z';
    const nextWeek = updateCycleFor(justAfter, calendar, settings);
    expect(nextWeek.start).toBe(atCutoff);
    expect(nextWeek.cutoff).toBe('2026-09-08T16:59:00.000Z');
    expect(inCycle(justAfter, thisWeek)).toBe(false);
    expect(inCycle(justAfter, nextWeek)).toBe(true);
  });

  it('AC-5 · a Tuesday holiday moves stock to Monday; a Wednesday holiday moves the plan confirmation to Tuesday', () => {
    const calendar = hubWorkingCalendar();
    const settings = updateCycleSettings();
    // Control: the ordinary Tuesday deadline.
    expect(updateCycleFor('2026-08-31T03:00:00.000Z', calendar, settings).cutoff).toBe(
      '2026-09-01T16:59:00.000Z'
    );
    // Tuesday 1 September ruled non-working: stock moves back to Monday 31 Aug.
    expect(
      updateCycleFor('2026-08-31T03:00:00.000Z', withHoliday('2026-09-01'), settings).cutoff
    ).toBe('2026-08-31T16:59:00.000Z');
    // Plan confirmation: a Friday publication is due Wednesday 16 Sep normally; a
    // Wednesday 16 Sep holiday moves it back to Tuesday 15 Sep.
    const publication = '2026-09-11T12:00:00.000Z';
    expect(daConfirmationDueAt(publication, calendar)).toBe('2026-09-16T16:59:00.000Z');
    expect(daConfirmationDueAt(publication, withHoliday('2026-09-16'))).toBe(
      '2026-09-15T16:59:00.000Z'
    );
  });

  it('AC-6 · a Friday cutoff changes the stock deadline; the plan confirmation stays on the Wednesday deadline', () => {
    const calendar = hubWorkingCalendar();
    const monday = '2026-09-07T03:00:00.000Z';
    const tuesday = updateCycleSettings();
    const friday = { ...tuesday, cutoffDay: 5 };
    expect(updateCycleFor(monday, calendar, tuesday).cutoff).toBe('2026-09-08T16:59:00.000Z');
    expect(updateCycleFor(monday, calendar, friday).cutoff).toBe('2026-09-11T16:59:00.000Z');
    // `daConfirmationDueAt` takes no stock setting, so the plan deadline does not move.
    const publication = '2026-09-11T12:00:00.000Z';
    expect(daConfirmationDueAt(publication, calendar)).toBe('2026-09-16T16:59:00.000Z');
  });
});
