// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the planner's safety-order choice for DA week 1.
//
// The calculated safety order stays the starting value of every planning week.
// A planner may keep, change or remove it for the current planning week only;
// a changed or removed value needs a reason. The ledger is append-only and
// keyed by planning week, supplier and material. ROP Order, ROP Fisik and Max
// stock keep reading the calculated value; only DA week 1 reads the choice.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ActorAttribution } from '@lib/enforcement' */
/** @import { DemandAnticipationPublication, RollingDaFigure } from './demandAnticipationRules' */
import { publicationOf, entryOf } from './demandAnticipationRules';
import { addDays } from './inventoryRules';

/**
 * One appended choice row. `value` is the chosen safety order, or null for a
 * keep (the plan follows the calculated value); `reason` is required for a
 * changed or removed value (the policy enforces it) and absent for a keep;
 * `previous` is the safety order in force before this row (the calculated
 * value when no earlier choice was in force); `setAt` and `setBy` are
 * target-assigned.
 * @typedef {{
 *   readonly key: string;
 *   readonly planningWeek: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly value: number | null;
 *   readonly reason: string | null;
 *   readonly previous: number | null;
 *   readonly setAt: string;
 *   readonly setBy: ActorAttribution;
 * }} SafetyOrderChoiceRow
 */

/** @param {string} day @returns {boolean} a Monday, YYYY-MM-DD */
function isMonday(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.getUTCDay() === 1 && d.toISOString().slice(0, 10) === day;
}

/**
 * A material counted in pieces is a whole-number material.
 * @param {string | null | undefined} uom
 * @returns {boolean}
 */
export const isPieceUom = (uom) =>
  /^(pcs|pc|piece|pieces|ea|each)$/i.test(String(uom ?? '').trim());

/**
 * The ledger key: `safetyOrderChoice|<planningWeek>|<supplierId>|<materialCode>`.
 * @param {string} planningWeek
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {string}
 */
export const safetyOrderChoiceKey = (planningWeek, supplierId, materialCode) =>
  `safetyOrderChoice|${planningWeek}|${supplierId}|${materialCode}`;

/**
 * What a key names, or null when it is not one.
 * @param {unknown} key
 * @returns {{ planningWeek: string; supplierId: string; materialCode: string } | null}
 */
export function parseSafetyOrderChoiceKey(key) {
  if (typeof key !== 'string') return null;
  const [prefix, planningWeek, supplierId, materialCode, ...rest] = key.split('|');
  if (
    rest.length > 0 ||
    prefix !== 'safetyOrderChoice' ||
    !isMonday(planningWeek) ||
    !supplierId ||
    !materialCode
  )
    return null;
  return { planningWeek, supplierId, materialCode };
}

/**
 * The latest row for one planning week, supplier and material, or null.
 * @param {readonly SafetyOrderChoiceRow[]} rows oldest first
 * @param {string} planningWeek
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {SafetyOrderChoiceRow | null}
 */
export function safetyOrderChoiceFor(rows, planningWeek, supplierId, materialCode) {
  const key = safetyOrderChoiceKey(planningWeek, supplierId, materialCode);
  const mine = rows.filter((r) => r.key === key);
  return mine.length > 0 ? mine[mine.length - 1] : null;
}

/**
 * Why a choice payload is refused, or null. The one predicate the policy hook
 * and the page's form both call.
 * @param {{
 *   readonly key: unknown;
 *   readonly payload: {
 *     readonly planningWeek?: unknown;
 *     readonly safetyOrderChoiceValue?: unknown;
 *     readonly safetyOrderChoiceReason?: unknown;
 *   };
 *   readonly currentWeek: string;
 *   readonly uom?: string | null;
 *   readonly calculated?: number | null;
 * }} input
 * @returns {string | null}
 */
export function safetyOrderChoiceRefusal({ key, payload, currentWeek, uom, calculated }) {
  const k = parseSafetyOrderChoiceKey(key);
  if (!k)
    return 'SAFETY_ORDER_CHOICE_UNKNOWN: the key is not a planning week, supplier and material';
  if (payload.planningWeek !== k.planningWeek)
    return 'SAFETY_ORDER_CHOICE_WEEK_MISMATCH: the planning week does not match the week on screen';
  if (k.planningWeek !== currentWeek)
    return 'SAFETY_ORDER_CHOICE_STALE_WEEK: only the current planning week can be changed';
  if (typeof calculated !== 'number' || !Number.isFinite(calculated))
    return 'SAFETY_ORDER_CHOICE_NO_PLAN: no demand anticipation plan for this supplier and material this week';
  const value = payload.safetyOrderChoiceValue;
  if (typeof value !== 'number' || !Number.isFinite(value))
    return 'SAFETY_ORDER_CHOICE_NOT_NUMBER: enter a number for the safety order';
  if (value < 0) return 'SAFETY_ORDER_CHOICE_NEGATIVE: the safety order cannot be negative';
  if (isPieceUom(uom) && !Number.isInteger(value))
    return 'SAFETY_ORDER_CHOICE_DECIMAL: this material is counted in pieces; enter a whole number';
  // Keeping the calculated value is not a change and needs no reason.
  if (typeof calculated === 'number' && value === calculated) return null;
  const reason =
    typeof payload.safetyOrderChoiceReason === 'string'
      ? payload.safetyOrderChoiceReason.trim()
      : '';
  if (reason.length === 0)
    return 'SAFETY_ORDER_CHOICE_REASON_REQUIRED: a changed or removed safety order needs a reason';
  return null;
}

/**
 * The safety order used in the last `count` planning weeks, oldest first, from
 * the published plans. `safety` is null for a week with no publication or no
 * entry for the pair.
 * @param {readonly DemandAnticipationPublication[]} publications
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {string} planningWeek
 * @param {number} [count]
 * @returns {{ week: string; safety: number | null }[]}
 */
export function safetyOrderHistory(
  publications,
  supplierId,
  materialCode,
  planningWeek,
  count = 4
) {
  /** @type {{ week: string; safety: number | null }[]} */
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const week = addDays(planningWeek, -7 * i);
    const pub = publicationOf(publications, week);
    const entry = pub ? entryOf(pub, supplierId, materialCode) : null;
    /** @type {RollingDaFigure | null} */
    const figure = entry ? entry.figure.value : null;
    const view = figure
      ? (figure.weeks.find((w) => w.week === week) ?? figure.weeks[0] ?? null)
      : null;
    out.push({ week, safety: view ? view.safety : null });
  }
  return out;
}
