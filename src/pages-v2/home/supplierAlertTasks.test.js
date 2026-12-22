import { describe, expect, it } from 'vitest';
import { ALERT_ROWS, supplierAlertTasks } from './supplierAlertTasks';
import { withSeverity } from './severityDisplay';
import { groupTasksByLane } from './TaskList';
/** @import { InventoryAlert, InventoryAlertRule } from '@services/data/types' */

// ─────────────────────────────────────────────────────────────────────────────
// The supplier's inventory alerts as rows of the To do lanes: one row per rule
// (count = open alerts), no row for the stale-figure alert (the weekly stock
// rows already say it), the chip COMPUTED by `withSeverity`, and an urgent
// stock-out row sorted by the day the stock runs out (owner ruling D2).
// ─────────────────────────────────────────────────────────────────────────────

const NOW = '2026-12-22T03:00:00.000Z';

/** @type {import('i18next').TFunction} */
const t = /** @type {never} */ (
  (/** @type {string} */ key, /** @type {Record<string, unknown> | undefined} */ opts) =>
    opts ? `${key}:${JSON.stringify(opts)}` : key
);

/**
 * @param {InventoryAlertRule} rule
 * @param {string} subject
 * @param {'open' | 'closed'} [status]
 * @returns {InventoryAlert}
 */
const alert = (rule, subject, status = 'open') =>
  /** @type {InventoryAlert} */ (
    /** @type {unknown} */ ({
      key: `${rule}|${subject}|sup-007`,
      rule,
      supplierId: 'sup-007',
      supplierName: 'Supplier',
      subject,
      subjectLabel: subject,
      riskClass: 'high',
      riskBasis: { kind: 'rule' },
      daysToImpact: 0,
      status
    })
  );

const SHORT_COVER = [{ daysOfCover: 5, leadTimeDays: 21 }];
const LONG_COVER = [{ daysOfCover: 60, leadTimeDays: 21 }];

/**
 * @param {readonly InventoryAlert[]} alerts
 * @param {(codes: readonly string[]) => { daysOfCover: number; leadTimeDays: number }[]} [coverOf]
 */
const rows = (alerts, coverOf = () => []) =>
  supplierAlertTasks({ alerts, t, coverOf, groupLabel: (id) => `Group ${id}` });

describe('supplierAlertTasks — one row per rule, in the lane it belongs to', () => {
  it('groups open alerts by rule, counts them, and files each row in its lane', () => {
    const out = rows([
      alert('supplierBelowRop', 'RM-1042'),
      alert('supplierBelowRop', 'RM-3310'),
      alert('coverage', 'RM-2207'),
      alert('capacityBelowDemand', 'MG-01'),
      alert('commitmentBelowForecast', 'RM-3310')
    ]);
    expect(out.map((r) => [r.id, r.lane, r.count])).toEqual([
      ['alert-supplierBelowRop', 'stock', 2],
      ['alert-coverage', 'stock', 1],
      ['alert-capacityBelowDemand', 'stock', 1],
      ['alert-commitmentBelowForecast', 'forecast', 1]
    ]);
    expect(out[0]?.subjectsLine).toBe('RM-1042, RM-3310');
    // A capacity alert names its planning group by label, not by id.
    expect(out[2]?.subjectsLine).toBe('Group MG-01');
  });

  it('KNOWN-BAD twin — the stale-figure alert, closed alerts and unknown rules get no row', () => {
    const out = rows([
      alert('staleData', 'RM-1042'),
      alert('coverage', 'RM-2207', 'closed'),
      alert('ptiBelowRop', 'RM-9')
    ]);
    expect(out).toEqual([]);
  });

  it('opens the one alert when a row counts one, the page when it counts several', () => {
    const [one] = rows([alert('capacityBelowDemand', 'MG-01')]);
    expect(one?.to).toBe('/supplier/capacity?group=MG-01');
    const [many] = rows([alert('supplierBelowRop', 'RM-1'), alert('supplierBelowRop', 'RM-2')]);
    expect(many?.to).toBe('/supplier/inventory');
  });

  it('only a stock rule carries cover figures; capacity and commitment never do', () => {
    const asked = /** @type {string[][]} */ ([]);
    rows(
      [
        alert('coverage', 'RM-2207'),
        alert('capacityBelowDemand', 'MG-01'),
        alert('commitmentBelowForecast', 'RM-3310')
      ],
      (codes) => {
        asked.push([...codes]);
        return SHORT_COVER;
      }
    );
    expect(asked).toEqual([['RM-2207']]);
    expect(Object.entries(ALERT_ROWS).filter(([, r]) => r?.cover).length).toBe(2);
  });
});

describe('alert rows are rated by withSeverity, never assigned', () => {
  it('a stock-out before a reorder could arrive is urgent, with its cover as the reason', () => {
    const [row] = withSeverity(
      rows([alert('coverage', 'RM-2207')], () => SHORT_COVER),
      NOW,
      t
    );
    expect(row?.severity).toBe('critical');
    expect(row?.detail).toContain('RM-2207');
    expect(row?.detail).toContain('inv.basis.cover');
    // D2 — it sorts by the day the stock runs out: 22 Dec + 5 days.
    expect(row?.deadline).toBe('2026-12-27');
  });

  it('KNOWN-BAD twin — ample cover, or no cover figure, reads "To review" and has no invented date', () => {
    for (const cover of [LONG_COVER, []]) {
      const [row] = withSeverity(
        rows([alert('coverage', 'RM-2207')], () => cover),
        NOW,
        t
      );
      // Outside the urgency ranking, never the "Upcoming" a dated grey row gets.
      expect(row?.severity).toBe('none');
      expect(row?.chipLabel).toBeUndefined();
      expect(row?.deadline).toBeNull();
    }
    const [cap] = withSeverity(rows([alert('capacityBelowDemand', 'MG-01')]), NOW, t);
    expect(cap?.severity).toBe('none');
    // The line names the group, not "No deadline on record".
    expect(cap?.detail).toBe('Group MG-01');
  });
});

describe('an urgent stock-out row sorts by its stock-out day (D2)', () => {
  const lanes = [{ id: 'stock', label: 'Stock' }];
  /** @param {string} id @param {string} deadline */
  const dated = (id, deadline) => ({
    id,
    label: id,
    count: 1,
    deadlines: [deadline],
    lane: 'stock',
    to: '/'
  });

  it('goes before a dated row whose deadline is later, and after one that is earlier', () => {
    const tasks = withSeverity(
      [
        dated('later', '2026-12-30'),
        dated('earlier', '2026-12-24'),
        ...rows([alert('coverage', 'RM-2207')], () => SHORT_COVER)
      ],
      NOW,
      t
    );
    expect(groupTasksByLane(tasks, lanes)[0]?.tasks.map((r) => r.id)).toEqual([
      'earlier',
      'alert-coverage',
      'later'
    ]);
  });

  it('KNOWN-BAD twin — a grey alert row with no date still sorts after every dated row', () => {
    const tasks = withSeverity(
      [dated('later', '2026-12-30'), ...rows([alert('coverage', 'RM-2207')], () => LONG_COVER)],
      NOW,
      t
    );
    expect(groupTasksByLane(tasks, lanes)[0]?.tasks.map((r) => r.id)).toEqual([
      'later',
      'alert-coverage'
    ]);
  });
});

describe('one label, one colour on the chips (withSeverity)', () => {
  const dated = (/** @type {string} */ id, /** @type {string} */ deadline) => ({
    id,
    label: id,
    count: 1,
    deadlines: [deadline],
    to: '/'
  });

  it('a grey row with a deadline that has not passed reads "Upcoming", never "Due soon"', () => {
    const [row] = withSeverity([dated('later', '2026-12-30')], NOW, t);
    expect(row?.severity).toBe('info');
    expect(row?.chipLabel).toBe('hub.home.severity.upcoming');
  });

  it('KNOWN-BAD twin — a passed deadline keeps its red or amber chip and its own label', () => {
    const [row] = withSeverity([dated('late', '2026-12-10')], NOW, t);
    expect(row?.severity).toBe('critical');
    expect(row?.chipLabel).toBeUndefined();
  });
});
