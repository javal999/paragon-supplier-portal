// ─────────────────────────────────────────────────────────────────────────────
// PO ON HOLD — PEX-7 (BL-270, BL-272) and PEX-8 (BL-271), [M04 2], [Table],
// owner 2026-11-05 (SC-HUB-PLAN-EXECUTION-REQUIREMENTS-2026-11).
//
// PO On Hold is the part of a supplier × material's open PO quantity that DA
// does not absorb over the horizon:
//
//   PO On Hold = max(0, OSPO − Σ DA not yet called off over the horizon)
//                                                    [Proposed, PEX-D9]
//
// "DA not yet called off" of one horizon week = max(0, DA − call-offs released
// for that week). OSPO is the open PO quantity not yet called off, the figure
// the DA page uses.
//
// The grace period starts on the day a quantity first appears [Proposed] and
// lasts 14 days by default, per supplier × material [Owner, Q7, PEX-D7]. The
// decision (PEX-8) takes effect at its end.
//
// ⚠️ THE GRACE COUNTS CALENDAR DAYS (PSC-6 BR-01, BR-06; PEX-D7 amended
// 2026-11-18, owner). Days 1..graceDays inclusive are in grace and the quantity
// shows In grace; on day graceDays + 1 it moves to PO On Hold. The owner's
// earlier ruling (2026-11-09, PEX-D23) that the grace counted working days on
// the hub calendar is SUPERSEDED FOR THE GRACE ONLY: the no-movement period
// (PEX-7 BR-03) still counts working days on the hub calendar (BL-50).
//
// PURE. No store, no clock: the read model hands in the figures and the day.
// Nothing is decided for a planner here except the pre-selected suggestion
// (PEX-8 BR-02), which the planner can change.
//
// Not built here (PEX-12, Hold — waits on Mba Septi): auto absorb, auto
// carry-over, the thresholds that choose between them, PO cancellation.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { WorkingCalendar } from '@lib/workingCalendar' */
/** @import { CallOff, PurchaseOrder } from '../data/types' */
import { isWorkingDay } from '@lib/workingCalendar';
import { hubWorkingCalendar } from './workingCalendarStore';
import { poRoute } from './poDeliveryRoute';
import { addDays, dayOf, mondayOf } from './inventoryRules';

/**
 * PEX-D7 — 14 days each, per supplier × material, editable (`t_osipparam_set`,
 * keys `grace|<supplier>|<material>` and `noMove|<supplier>|<material>`).
 * PSC-6 BR-01 / PEX-D7 (owner, 2026-11-18): `graceDays` is CALENDAR days;
 * `noMoveDays` stays WORKING days (PEX-7 BR-03, PEX-D23).
 */
export const PO_ON_HOLD_RULES = Object.freeze({
  graceDays: 14,
  noMoveDays: 14
});

/**
 * PEX-8 BR-02 — the three ways out.
 * @typedef {'fsOnly' | 'fsSpread' | 'fg'} PoOnHoldOption
 */

/** @type {readonly PoOnHoldOption[]} */
export const PO_ON_HOLD_OPTIONS = Object.freeze(
  /** @type {PoOnHoldOption[]} */ (['fsOnly', 'fsSpread', 'fg'])
);

/**
 * PEX-7 BR-01 — Σ over the horizon of max(0, DA − called off that week).
 * @param {readonly { readonly da: number; readonly calledOff: number }[]} weeks
 * @returns {number}
 */
export function daNotCalledOff(weeks) {
  return weeks.reduce((n, w) => n + Math.max(0, w.da - w.calledOff), 0);
}

/**
 * PEX-7 BR-01 [Proposed, PEX-D9] — the quantity DA did not absorb.
 * @param {{ readonly ospo: number; readonly daNotCalledOff: number }} f
 * @returns {number}
 */
export const poOnHoldQty = (f) => Math.max(0, f.ospo - f.daNotCalledOff);

/**
 * PEX-7 BR-02 / BR-05 (PSC-6 BR-01, BR-06) — where a line stands against its
 * grace period.
 * `dueDay`:  The first day after the grace period (day `graceDays` + 1, counted
 *            in CALENDAR days from `firstDay`); the decision takes effect on it.
 * `daysLeft`:  Calendar days from `asOf` to `dueDay`, never below 0.
 * `ended`:  The grace period is over on `asOf`.
 *
 * @typedef {{
 *   readonly firstDay: string;
 *   readonly graceDays: number;
 *   readonly dueDay: string;
 *   readonly daysLeft: number;
 *   readonly ended: boolean;
 * }} GraceState
 */

/**
 * Working days after `from` up to and including `to` (both `YYYY-MM-DD`) on the
 * calendar: 0 when `to` is not after `from`.
 * @param {string} from
 * @param {string} to
 * @param {WorkingCalendar} [cal]
 * @returns {number}
 */
export function workingDaysBetween(from, to, cal = hubWorkingCalendar()) {
  let n = 0;
  let d = from;
  while (d < to) {
    d = new Date(Date.parse(`${d}T00:00:00.000Z`) + 86_400_000).toISOString().slice(0, 10);
    if (isWorkingDay(d, cal)) n += 1;
  }
  return n;
}

/**
 * The grace period is `graceDays` CALENDAR days (PSC-6 BR-01, BR-06; owner,
 * 2026-11-18 — supersedes the working-day count of PEX-D23 for the grace; the
 * no-movement period stays on the hub calendar). Days 1..graceDays inclusive are
 * in grace; on day graceDays + 1 the quantity moves to PO On Hold. A first day
 * on a weekend or a hub holiday counts as it falls: a calendar clock, so a
 * calendar ruling by the hub administrator moves no grace end.
 * @param {string} asOf  `YYYY-MM-DD`
 * @param {string} firstDay  The day the quantity first appeared.
 * @param {number} graceDays  Calendar days.
 * @returns {GraceState}
 */
export function graceState(asOf, firstDay, graceDays) {
  // ⚠️ CALENDAR DAYS ON PURPOSE (PSC-6 BR-06). Pinned in
  // `hubCalendarReaders.guard.test.js`'s calendar-day allowlist with this reason.
  const due = new Date(Date.parse(`${firstDay}T00:00:00.000Z`) + graceDays * 86_400_000);
  const dueDay = due.toISOString().slice(0, 10);
  const daysLeft =
    (Date.parse(`${dueDay}T00:00:00.000Z`) - Date.parse(`${asOf}T00:00:00.000Z`)) / 86_400_000;
  return {
    firstDay,
    graceDays,
    dueDay,
    daysLeft: Math.max(0, Math.round(daysLeft)),
    ended: asOf >= dueDay
  };
}

/**
 * BL-481c — the key of one PO line row (supplier × material × PO line).
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {string} lineId
 * @returns {string}
 */
export const poLineKey = (supplierId, materialCode, lineId) =>
  `${supplierId}|${materialCode}|${lineId}`;

/**
 * BL-481c — what a PO line's end date is, and which date it comes from.
 * Route `callOffs`: the validity end date (the last day PTI can still call
 * off), else the confirmed delivery date, else the requested delivery date.
 * Route `single`: the confirmed delivery date, else the requested delivery
 * date (a validity end date is not used). With none of them, the order date +
 * the lead time, marked `estimated`.
 * @param {Pick<PurchaseOrder, 'id' | 'orderDate' | 'requestedDeliveryDate' | 'confirmedDeliveryDate' | 'documentType' | 'deliveryRoute' | 'validityEndDate'>} po
 * @param {readonly Pick<CallOff, 'poId' | 'status'>[]} callOffs
 * @param {number | null | undefined} leadTimeDays
 * @returns {{ readonly date: string; readonly source: 'validity' | 'delivery' | 'estimated' }}
 */
export function poEndDate(po, callOffs, leadTimeDays) {
  const route = poRoute(po, callOffs);
  if (route === 'callOffs' && typeof po.validityEndDate === 'string' && po.validityEndDate) {
    return { date: dayOf(po.validityEndDate), source: 'validity' };
  }
  if (typeof po.confirmedDeliveryDate === 'string' && po.confirmedDeliveryDate) {
    return { date: dayOf(po.confirmedDeliveryDate), source: 'delivery' };
  }
  if (typeof po.requestedDeliveryDate === 'string' && po.requestedDeliveryDate) {
    return { date: dayOf(po.requestedDeliveryDate), source: 'delivery' };
  }
  const days = typeof leadTimeDays === 'number' && Number.isFinite(leadTimeDays) ? leadTimeDays : 0;
  return { date: addDays(dayOf(po.orderDate), days), source: 'estimated' };
}

/**
 * BL-481c — which of the three states a leftover is in on `day`:
 * `expected` (the end date is today or later, and the 14 days have not
 * started), `inGrace` (days 1..graceDays after the end date: day 1 is the day
 * after the end date) or `onHold` (from day graceDays + 1).
 * Once the 14 days have started, `firstDay` is frozen and a later change of
 * the end date does not move them.
 * @param {string} day
 * @param {string} endDate
 * @param {string} firstDay  The end date + 1, or the frozen start day.
 * @param {number} graceDays
 * @returns {'expected' | 'inGrace' | 'onHold'}
 */
export function leftoverState(day, endDate, firstDay, graceDays) {
  if (day < firstDay && day <= endDate) return 'expected';
  return graceState(day, firstDay, graceDays).ended ? 'onHold' : 'inGrace';
}

/**
 * BL-481c — the reconciliation date of a PO line: the last day of its 14
 * calendar days (end date + the grace setting, 14 by default). Once the
 * waiting period has started it is taken from the frozen first day, so a later
 * end-date change does not move it.
 * @param {string} firstDay  The first day of the 14 days (end date + 1, or the frozen one).
 * @param {number} graceDays
 * @returns {string}
 */
export const reconciliationDay = (firstDay, graceDays) => addDays(firstDay, graceDays - 1);

/**
 * BL-481c — split the plan over the open PO lines of one supplier × material:
 * the line with the earliest end date takes first, from the weeks up to its
 * end date; what it does not need goes to the next line, only from weeks up to
 * that next line's end date. When the end date has passed (`endDate < day`),
 * no plan week is left for that line: its whole open quantity is the leftover.
 * A week's room is its plan less the released call-offs of that week, never
 * below 0.
 * @param {readonly { readonly lineId: string; readonly open: number; readonly endDate: string }[]} lines
 * @param {readonly { readonly week: string; readonly plan: number; readonly calledOff: number }[]} weeks
 * @param {string} day  `YYYY-MM-DD`
 * @returns {Map<string, { readonly planUsed: number; readonly leftover: number }>}
 */
export function splitPlanOverLines(lines, weeks, day) {
  const ordered = [...weeks].sort((a, b) => a.week.localeCompare(b.week));
  const room = ordered.map((w) => Math.max(0, w.plan - w.calledOff));
  const byEnd = [...lines].sort(
    (a, b) => a.endDate.localeCompare(b.endDate) || a.lineId.localeCompare(b.lineId)
  );
  /** @type {Map<string, { readonly planUsed: number; readonly leftover: number }>} */
  const out = new Map();
  for (const line of byEnd) {
    const open = Math.max(0, line.open);
    let used = 0;
    if (line.endDate >= day) {
      const endWeek = mondayOf(line.endDate);
      for (let i = 0; i < ordered.length && used < open; i += 1) {
        if (ordered[i].week > endWeek) break;
        const take = Math.min(room[i], open - used);
        room[i] -= take;
        used += take;
      }
    }
    out.set(line.lineId, { planUsed: used, leftover: Math.max(0, open - used) });
  }
  return out;
}

/**
 * BL-481c — the last day the supplier may choose on a decision: day 1 is the
 * first day of the window. A suggestion made while the row is In grace closes
 * on the last day of grace (day 14 with the default setting); one made on a
 * PO On Hold row gives `graceDays` calendar days from the suggestion day, so
 * with 0 it is over at once. `firstDay` is the (frozen) first day of the 14 days.
 * @param {{ readonly suggestionDay: string; readonly inGrace: boolean; readonly firstDay: string; readonly graceDays: number }} f
 * @returns {string}
 */
export function lastChoiceDayFor(f) {
  return f.inGrace
    ? reconciliationDay(f.firstDay, f.graceDays)
    : addDays(f.suggestionDay, Math.max(0, f.graceDays) - 1);
}

/**
 * BL-481c — the day a decision applies (its execution runs): the choice day
 * when the supplier chooses on a row that was PO On Hold when suggested, else
 * the day after the last day to choose (the grace end, day 15, for a
 * suggestion made In grace).
 * @param {{ readonly onHoldAtSuggestion: boolean; readonly chosenDay: string | null; readonly lastChoiceDay: string }} d
 * @returns {string}
 */
export function decisionApplyDay(d) {
  return d.onHoldAtSuggestion && d.chosenDay !== null ? d.chosenDay : addDays(d.lastChoiceDay, 1);
}

/**
 * BL-481c — the day a decision's new call-offs count their dates from: the day
 * after the choice on a PO On Hold row, else the day after the last day to
 * choose. Never the old PO end date.
 * @param {{ readonly onHoldAtSuggestion: boolean; readonly chosenDay: string | null; readonly lastChoiceDay: string }} d
 * @returns {string}
 */
export function decisionCallOffBaseDay(d) {
  return d.onHoldAtSuggestion && d.chosenDay !== null
    ? addDays(d.chosenDay, 1)
    : addDays(d.lastChoiceDay, 1);
}

/**
 * PEX-8 BR-03 — FG cap = (Max PTI + min(Max Supplier, SOH Supplier)) − SOH PTI,
 * floored at 0. Null when any of the four is not on record: nothing is guessed.
 * @param {{
 *   readonly maxPti: number | null;
 *   readonly maxSupplier: number | null;
 *   readonly sohSupplier: number | null;
 *   readonly sohPti: number | null;
 * }} f
 * @returns {number | null}
 */
export function fgCap(f) {
  if (f.maxPti === null || f.maxSupplier === null || f.sohSupplier === null || f.sohPti === null)
    return null;
  return Math.max(0, f.maxPti + Math.min(f.maxSupplier, f.sohSupplier) - f.sohPti);
}

/**
 * What the hub knows of one line, for the conditions of PEX-8 BR-02.
 * `pipo`:  True/false when the hub holds the flag; null when it does not.
 * `demand`:  Σ DA over the horizon.
 * `daysSinceMovement`:  Whole WORKING days since the last stock movement; null when none is on record.
 *
 * @typedef {{
 *   readonly pipo: boolean | null;
 *   readonly demand: number;
 *   readonly daysSinceMovement: number | null;
 *   readonly noMoveDays: number;
 *   readonly capKnown?: boolean;
 * }} OptionFacts
 */

/**
 * PEX-8 BR-02 — which options' conditions hold. Every condition must hold.
 *   · FS only:    PIPO material, OR no demand at all.
 *   · FS + spread: demand dropped and is still above 0 [Proposed: "dropped"
 *                  is read as: the line is on hold, so DA no longer absorbs
 *                  the OSPO; "still above 0" is demand > 0].
 *   · FG:         NOT PIPO, AND no demand at all, AND no stock movement for the
 *                 set period. With the PIPO flag or the movement unknown, the
 *                 condition cannot be shown to hold, so FG does not.
 * @param {OptionFacts} f
 * @returns {Readonly<Record<PoOnHoldOption, boolean>>}
 */
export function optionConditions(f) {
  const noDemand = f.demand <= 0;
  const noMovement = f.daysSinceMovement !== null && f.daysSinceMovement >= f.noMoveDays;
  return {
    fsOnly: f.pipo === true || noDemand,
    fsSpread: f.demand > 0,
    // `capKnown` false (Max PTI not on record): FG would absorb nothing, so it is not offered.
    fg: f.pipo === false && noDemand && noMovement && f.capKnown !== false
  };
}

/**
 * PEX-8 BR-02 — the option the hub pre-selects, or null when no condition
 * holds. PEX-D5: PIPO with zero demand → FS only (FG needs not PIPO). Where FS
 * only and FG both hold (not PIPO, no demand, no movement) FG is the one the
 * decision table's AC-02 shows; where movement is recent only FS only holds
 * (AC-03).
 * @param {OptionFacts} f
 * @returns {PoOnHoldOption | null}
 */
export function suggestOption(f) {
  const c = optionConditions(f);
  if (c.fg) return 'fg';
  if (c.fsOnly) return 'fsOnly';
  if (c.fsSpread) return 'fsSpread';
  return null;
}

/**
 * PEX-8 — what the end of the grace period does with the quantity.
 *   · fsOnly:   the whole remainder in one call-off [Proposed, PEX-D3].
 *   · fsSpread: the whole remainder spread over the next weeks' call-offs, following DA.
 *   · fg:       absorbed up to the cap (BR-03); the rest stays on hold (BR-04).
 *               A cap that cannot be computed absorbs nothing: all stays on hold.
 *
 * @typedef {{
 *   readonly option: PoOnHoldOption;
 *   readonly feedstockQty: number;
 *   readonly spreadQty: number;
 *   readonly fgQty: number;
 *   readonly stayOnHoldQty: number;
 *   readonly cap: number | null;
 * }} Outcome
 */

/**
 * @param {PoOnHoldOption} option
 * @param {number} qty  The PO On Hold quantity.
 * @param {number | null} cap  `fgCap`, for the FG option.
 * @returns {Outcome}
 */
export function outcomeOf(option, qty, cap) {
  const none = { option, feedstockQty: 0, spreadQty: 0, fgQty: 0, stayOnHoldQty: 0, cap };
  if (option === 'fsOnly') return { ...none, feedstockQty: qty };
  if (option === 'fsSpread') return { ...none, spreadQty: qty };
  const fg = cap === null ? 0 : Math.min(qty, cap);
  return { ...none, fgQty: fg, stayOnHoldQty: qty - fg };
}

/**
 * PEX-8 BR-05 — one step of a decision's history; append-only. The first two
 * are a person's; `executed` is the system's own act at the end of the grace
 * period (a machine act: no person named, never dressed as unattributed).
 * @typedef {{
 *   readonly kind: 'suggested' | 'chosen';
 *   readonly option: PoOnHoldOption;
 *   readonly at: string;
 *   readonly actor: import('@lib/enforcement').ActorAttribution;
 * } | {
 *   readonly kind: 'executed';
 *   readonly option: PoOnHoldOption;
 *   readonly at: string;
 *   readonly actor: 'system';
 * }} DecisionEvent
 */

/**
 * PEX-8 BR-01, BR-06 — which option stands for a line, and why.
 * The supplier's choice is final. A supplier who has not chosen by the end of
 * the grace period: the planner's suggestion applies, marked "no supplier
 * response" [Proposed, PEX-D14]. With no suggestion either, nothing applies and
 * the line goes back to the planner.
 *
 * `status`:
 *   · `'noSuggestion'`      — the planner has not suggested yet.
 *   · `'awaitingSupplier'`  — suggested; the supplier may still choose.
 *   · `'chosen'`            — the supplier chose (before or after the end).
 *   · `'noSupplierResponse'`— the grace period ended, no choice: the suggestion applies.
 *   · `'backToPlanner'`     — the grace period ended with no suggestion and no choice.
 *
 * @typedef {'noSuggestion' | 'awaitingSupplier' | 'chosen' | 'noSupplierResponse' | 'backToPlanner'} DecisionStatus
 */

/**
 * BL-481c — the decision's own last day to choose decides when a suggestion on
 * a row that is already PO On Hold stops waiting for the supplier; a row In
 * grace still closes at the end of its grace (the last day to choose is day 14).
 * `graceEnded` stays for a line with no suggestion yet (has its grace ended).
 * @param {{
 *   readonly suggested: PoOnHoldOption | null;
 *   readonly chosen: PoOnHoldOption | null;
 *   readonly lastChoiceDay?: string | null;
 *   readonly day?: string;
 *   readonly graceEnded: boolean;
 * }} d
 * @returns {{ readonly status: DecisionStatus; readonly effective: PoOnHoldOption | null }}
 */
export function decisionStanding(d) {
  if (d.chosen !== null) return { status: 'chosen', effective: d.chosen };
  if (d.suggested === null)
    return { status: d.graceEnded ? 'backToPlanner' : 'noSuggestion', effective: null };
  const over =
    d.day !== undefined
      ? d.lastChoiceDay === null || d.lastChoiceDay === undefined || d.day > d.lastChoiceDay
      : d.graceEnded;
  return over
    ? { status: 'noSupplierResponse', effective: d.suggested }
    : { status: 'awaitingSupplier', effective: null };
}

/**
 * Why a suggestion or a choice would be refused, or null when acceptable. The
 * policy hook and the page's form call this one rule.
 * @param {unknown} option
 * @returns {string | null}
 */
export function poOnHoldOptionRefusal(option) {
  return typeof option === 'string' && PO_ON_HOLD_OPTIONS.includes(/** @type {any} */ (option))
    ? null
    : 'PO_ON_HOLD_OPTION_INVALID: FS only, FS + spread or FG is expected';
}

/**
 * BL-481c — a suggestion or a choice is refused on a PO line that is still an
 * Expected leftover: the end date is today or later, no waiting period runs.
 * The text names the end date.
 * @param {string} endDate
 * @returns {string}
 */
export function poOnHoldExpectedRefusal(endDate) {
  return `PO_ON_HOLD_EXPECTED_LEFTOVER: the end date is ${endDate}; an expected leftover has no waiting period and no option can be suggested or chosen before the end date passes`;
}
