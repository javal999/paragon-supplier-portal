/** @import { TFunction } from 'i18next' */
import { formatDate } from '@lib/format';
import { taskSeverities } from './taskSeverity';
/** @import { HomeTask } from './TaskList' */
/** @import { SeverityInput, TaskSeverity } from './taskSeverity' */
/** @import { FlagSeverity } from '@components/ui-v2/ExpandableWidget' */

// ─────────────────────────────────────────────────────────────────────────────
// Home task rows with their computed severity (SC-01) — shared by Buyer Home and
// Supplier Home so both say the same thing the same way: the stripe and chip from
// `taskSeverities`, and one line under the label saying why (the passed deadline,
// cover against lead time, or the due date).
// ─────────────────────────────────────────────────────────────────────────────

/** @type {Record<TaskSeverity, FlagSeverity>} */
const FLAG = { urgent: 'critical', dueSoonAmber: 'warning', dueSoonGrey: 'info' };

/**
 * A task before its severity is known: what it counts, and the dates that decide it.
 * `subjectsLine`:  What the row is about (the materials or group), put before the reason
 *   line. When the row has no deadline and no stock-out to name, it is the whole line:
 *   "No deadline on record" says nothing about an alert.
 * `reviewWhenGrey`:  A row that is not late shows "To review" outside the urgency ranking, not
 *   "Upcoming": it is a condition to look at, not a task with a date (an inventory alert).
 * `preferDue`:  BL-242 (U-06) — the detail line names the due date, not the cover,
 *   whenever the task has a deadline (a commitment task: the supplier expects its
 *   deadline). The cover still counts toward the severity; only the line changes.
 * `dueLabel`:  A task's own formatted due date (date and time), used in place of
 *   the date-only `formatDate`. The row still sorts on its deadline day.
 * @typedef {Omit<HomeTask, 'severity'> & SeverityInput & { readonly preferDue?: boolean; readonly subjectsLine?: string; readonly reviewWhenGrey?: boolean; readonly dueLabel?: string }} UnratedTask
 */

/**
 * Rate the tasks the list will show (count above zero) against today.
 * @param {readonly UnratedTask[]} tasks
 * @param {string} nowIso
 * @param {TFunction} t
 * @returns {HomeTask[]}
 */
export function withSeverity(tasks, nowIso, t) {
  const shown = tasks.filter((task) => task.count > 0);
  const severities = taskSeverities(shown, nowIso);
  return shown.map((task, i) => {
    const s = severities[i];
    const due =
      s.deadline === null
        ? null
        : t('hub.home.due', { date: task.dueLabel ?? formatDate(s.deadline) });
    const reasonLine =
      s.reason === 'deadline'
        ? `${due} · ${t('hub.home.overdueBy', { count: s.overdueDays })}`
        : s.reason === 'stockOut' && s.cover && !(task.preferDue && due !== null)
          ? `${t('inv.basis.cover', { count: Math.floor(s.cover.daysOfCover) })} · ${t('inv.basis.leadTime', { count: s.cover.leadTimeDays })}`
          : due;
    const detail = task.subjectsLine
      ? [task.subjectsLine, reasonLine].filter(Boolean).join(' · ')
      : (reasonLine ?? t('hub.home.noDeadline'));
    return {
      id: task.id,
      label: task.label,
      count: task.count,
      to: task.to,
      // UCX-P1 (BL-362) — the row's act survives rating; the list gates on it.
      ...(task.act === undefined ? {} : { act: task.act }),
      // X-02 — the lane a grouped list (Supplier Home) files the row under, and
      // the oldest deadline the lane orders by. Absent lane: a flat list.
      ...(task.lane === undefined ? {} : { lane: task.lane }),
      // D2 — a row with no deadline of its own that is urgent-eligible by stock-out
      // sorts by the day the stock runs out, not after every dated row.
      deadline: s.deadline ?? (s.reason === 'stockOut' ? s.stockOutDay : null),
      // One label, one colour: red Urgent, amber Due soon, grey Upcoming (a deadline
      // that has not passed) or grey To review (nothing is due: money owed, an alert).
      severity: s.severity === 'dueSoonGrey' && task.reviewWhenGrey ? 'none' : FLAG[s.severity],
      chipLabel:
        s.severity === 'dueSoonGrey' && !task.reviewWhenGrey
          ? t('hub.home.severity.upcoming')
          : undefined,
      // Red and amber rows list in urgency order, most urgent first.
      rank: s.rank ?? undefined,
      detail
    };
  });
}
