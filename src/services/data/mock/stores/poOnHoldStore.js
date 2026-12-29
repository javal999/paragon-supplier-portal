// ────────────────────────────────────────────────────────────────────────────
// PO ON HOLD STORE — PEX-7 (BL-270), PEX-8 (BL-271), BL-481c.
//
// Two things the hub has to remember, because neither can be recomputed:
//   · `firstDay` per PO LINE (`supplierId|materialCode|lineId`): the first day
//     of the line's 14 days. BL-481c: it is the PO end date + 1, and from the
//     day it has started (day >= firstDay) it is FROZEN — a later change of
//     the end date does not move it (point 11). Before it starts it follows
//     the end date. A line whose leftover becomes 0 keeps a frozen day, so
//     when the leftover comes back the 14 days still count from the same end
//     date and do not start again (point 10).
//   · the decisions: one row per PO line the planner suggested on. The target
//     `poOnHoldDecision` writes here only. A row's history is append-only: the
//     planner's suggestion, then the supplier's choice, each with time and who
//     (PEX-8 BR-05). BL-481c: a decision carries its own `lastChoiceDay` and
//     whether the line was already PO On Hold when suggested
//     (`onHoldAtSuggestion`).
//
// Empty at start; held in memory like every other record in the prototype.
// ────────────────────────────────────────────────────────────────────────────

/** @import { DecisionEvent, PoOnHoldOption } from '../../../transitions/poOnHold' */
/** @import { ExecutionPlan } from '../../../transitions/poOnHoldExecution' */
import { addDays } from '../../../transitions/inventoryRules';

/**
 * `firstDay`:  The first day of the PO line's 14 days (the end date + 1, or the frozen start).
 * `qty`:  The leftover when the planner suggested.
 * `poId`, `poLineId`, `poNumber`:  BL-481c — the PO line the decision belongs to.
 * `lastChoiceDay`:  BL-481c — the decision's own last day for the supplier to choose (day 1 = the suggestion day).
 * `onHoldAtSuggestion`:  BL-481c — true when the row was already PO On Hold when suggested: a choice then applies on the choice day.
 * `round`, `previousId`:  [Proposed] "Suggest again": a remainder an execution left on hold gets a NEW decision (round 2, 3, …) that names the decision it follows. Absent = round 1. The old decision and its execution row are never changed.
 *
 * @typedef {{
 *   readonly id: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly poId?: string;
 *   readonly poLineId?: string;
 *   readonly poNumber?: string;
 *   readonly firstDay: string;
 *   readonly qty: number;
 *   readonly state: 'Suggested' | 'Chosen' | 'Executed';
 *   readonly suggested: PoOnHoldOption;
 *   readonly chosen: PoOnHoldOption | null;
 *   readonly lastChoiceDay?: string;
 *   readonly onHoldAtSuggestion?: boolean;
 *   readonly history: readonly DecisionEvent[];
 *   readonly round?: number;
 *   readonly previousId?: string;
 * }} PoOnHoldDecisionRow
 */

/**
 * PEX-8 BR-02/BR-05 — what the end-of-grace execution did, one row per decision
 * (append-only, never edited). `lineKeys` are the idempotency keys, one per PO
 * line touched (`executionKey`). `callOffIds`: the call-offs it created.
 * `snapshot`: the line as it stood when it ran, so the panel can still show it
 * after the quantity left hold. `actor` is always the system: a machine act.
 * `poId`, `poLineId`:  BL-481c — the PO line the execution belongs to.
 *
 * @typedef {{
 *   readonly decisionId: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly poId?: string;
 *   readonly poLineId?: string;
 *   readonly firstDay: string;
 *   readonly option: PoOnHoldOption;
 *   readonly standing: 'chosen' | 'noSupplierResponse';
 *   readonly at: string;
 *   readonly actor: 'system';
 *   readonly plan: ExecutionPlan;
 *   readonly lineKeys: readonly string[];
 *   readonly callOffIds: readonly string[];
 *   readonly snapshot: Readonly<Record<string, unknown>>;
 * }} PoOnHoldExecutionRow
 */

/** @type {PoOnHoldExecutionRow[]} */
let executions = [];

/**
 * `day`: the first day of the line's 14 days. `frozen`: the 14 days have
 * started, so a later end-date change does not move it.
 * @type {Map<string, { day: string; frozen: boolean }>}
 */
let firstDays = new Map();
/** @type {PoOnHoldDecisionRow[]} */
let decisions = [];
let counter = 0;

export const poOnHoldStore = {
  /**
   * BL-481c — record the first day of every PO line with a leftover above 0 on
   * `day`. The start is the end date + 1; once it has been reached (day >=
   * start) it is frozen and kept even if the line leaves the list. Before it
   * starts, a change of the end date moves it.
   * @param {readonly { readonly key: string; readonly endDate: string }[]} lines  `supplierId|materialCode|lineId` and its end date.
   * @param {string} day
   * @returns {ReadonlyMap<string, string>} key → the first day of its 14 days
   */
  observe(lines, day) {
    const seen = new Set();
    /** @type {Map<string, string>} */
    const out = new Map();
    for (const { key, endDate } of lines) {
      seen.add(key);
      const candidate = addDays(endDate, 1);
      const prev = firstDays.get(key);
      const entry = prev && prev.frozen ? prev : { day: candidate, frozen: day >= candidate };
      firstDays.set(key, entry);
      out.set(key, entry.day);
    }
    for (const k of [...firstDays.keys()]) {
      const entry = firstDays.get(k);
      if (!seen.has(k) && !entry?.frozen) firstDays.delete(k);
    }
    return out;
  },
  /**
   * PSC-6 BR-09 / BL-481c — a rejected call-off does NOT restart the 14 days.
   * A call-off the end-of-waiting execution created took the quantity out of
   * the line, so the line left the list; rejecting it brings the quantity
   * back, and the line must keep the frozen start day of its episode. Only an
   * absent or LATER recorded day is replaced: an episode already running keeps
   * its own (earlier) start.
   * @param {string} key  `supplierId|materialCode|lineId`.
   * @param {string} day  The episode's first day, from its execution row.
   */
  restoreFirstDay(key, day) {
    const seen = firstDays.get(key);
    if (seen === undefined || seen.day > day) firstDays.set(key, { day, frozen: true });
  },
  /** @returns {readonly PoOnHoldDecisionRow[]} */
  all() {
    return decisions;
  },
  /**
   * @param {string} id
   * @returns {PoOnHoldDecisionRow | undefined}
   */
  get(id) {
    return decisions.find((d) => d.id === id);
  },
  /**
   * @param {Omit<PoOnHoldDecisionRow, 'id'>} row
   * @returns {PoOnHoldDecisionRow}
   */
  insert(row) {
    counter += 1;
    const made = { ...row, id: `poh-${String(counter).padStart(4, '0')}` };
    decisions = [...decisions, made];
    return made;
  },
  /**
   * Move a decision to a state and append one history step.
   * @param {string} id
   * @param {PoOnHoldDecisionRow['state']} state
   * @param {PoOnHoldOption | null} chosen
   * @param {DecisionEvent} event
   */
  append(id, state, chosen, event) {
    decisions = decisions.map((d) =>
      d.id === id ? { ...d, state, chosen, history: [...d.history, event] } : d
    );
  },
  /** @returns {readonly PoOnHoldExecutionRow[]} */
  executions() {
    return executions;
  },
  /**
   * @param {string} decisionId
   * @returns {PoOnHoldExecutionRow | undefined}
   */
  executionOf(decisionId) {
    return executions.find((e) => e.decisionId === decisionId);
  },
  /**
   * Has this PO line's execution already run (the idempotency key)?
   * @param {string} key
   * @returns {boolean}
   */
  hasKey(key) {
    return executions.some((e) => e.lineKeys.includes(key));
  },
  /**
   * PEX-8 — record an execution and close its decision. Refused (returns
   * null) when the decision already has one: a second run does nothing.
   * @param {PoOnHoldExecutionRow} row
   * @param {DecisionEvent} event
   * @returns {PoOnHoldExecutionRow | null}
   */
  recordExecution(row, event) {
    if (executions.some((e) => e.decisionId === row.decisionId)) return null;
    executions = [...executions, row];
    decisions = decisions.map((d) =>
      d.id === row.decisionId ? { ...d, state: 'Executed', history: [...d.history, event] } : d
    );
    return row;
  },
  /** TEST SEAM — back to nothing. */
  reset() {
    executions = [];
    firstDays = new Map();
    decisions = [];
    counter = 0;
  }
};
