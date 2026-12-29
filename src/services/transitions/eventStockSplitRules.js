// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — EVENT STOCK SPLIT. Who keeps the stock for a season
// or an event: PTI, the supplier, or both.
//
//   · The split is a percentage of the strategic buffer (0% to 100%): PTI's
//     part is rounded UP to a whole unit (`Math.ceil`), the supplier's part is
//     the rest, so both always add up to the total.
//   · A split belongs to the KIND of event — CNY, Typhoon or Ramadan to
//     Lebaran — and to one supplier × material, never to a window, so it stays
//     when the administrator moves a window.
//   · CNY and Typhoon use their windows in the event calendar (PSC-4 BR-07);
//     Ramadan to Lebaran uses the hub's festive windows (`festiveWindows`,
//     DRC-9), from the hub week of the first day of Ramadan to the hub week of
//     Lebaran, by the same week rule (`eventWeeks`): a window starts on the
//     Monday of its first week and ends on the Sunday of its last week.
//   · When two events run in the same week, PTI's part counts ONCE: the split
//     with the highest PTI percentage counts (a tie takes the earlier kind in
//     `EVENT_STOCK_EVENTS`).
//   · While the event runs, PTI's part is added to ROP Fisik (in `osipRops`,
//     once, so every reader gets it). Max stock does not change, ROP Order
//     already holds the full strategic buffer.
//   · Before a CNY or Typhoon window starts the Material Buffer is off, so the
//     strategic buffer shown does not hold the material part yet. The supplier
//     then sees the quantity with that part (`includeMaterial`), marked
//     "Expected".
//
// ⚠️ THE LIST OF EVENTS LIVES IN ONE PLACE: `EVENT_STOCK_EVENTS`. The owner
// chose the 3 events on 29 December 2026 to try them out, so the list may
// change after use.
//
// Pure: plain data in, plain data out. No clock, no store.
// ─────────────────────────────────────────────────────────────────────────────

import { eventWeeks } from './eventCalendarRules';
import { strategicTotal } from './bufferModelA';
/** @import { BufferModelA } from './bufferModelA' */

/** @typedef {'CNY' | 'Typhoon' | 'Ramadan'} EventStockEventKind */

/** The 3 event kinds, in tie-break order. @type {readonly EventStockEventKind[]} */
export const EVENT_STOCK_EVENTS = Object.freeze(
  /** @type {EventStockEventKind[]} */ (['CNY', 'Typhoon', 'Ramadan'])
);

/** @param {unknown} kind @returns {kind is EventStockEventKind} */
export const isEventStockEvent = (kind) =>
  typeof kind === 'string' && EVENT_STOCK_EVENTS.includes(/** @type {any} */ (kind));

/**
 * The ledger key: `<kind>|<supplierId>|<materialCode>`.
 * @param {EventStockEventKind} kind
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {string}
 */
export const eventStockSplitKey = (kind, supplierId, materialCode) =>
  `${kind}|${supplierId}|${materialCode}`;

/**
 * @param {unknown} key
 * @returns {{ readonly kind: EventStockEventKind; readonly supplierId: string; readonly materialCode: string } | null}
 */
export function parseEventStockSplitKey(key) {
  if (typeof key !== 'string') return null;
  const [kind, supplierId, materialCode, ...rest] = key.split('|');
  if (rest.length > 0 || !isEventStockEvent(kind) || !supplierId || !materialCode) return null;
  return { kind, supplierId, materialCode };
}

/**
 * One split row as the ledger stores it. Append-only: a later row of the same
 * key is in force, an earlier row is never overwritten. `previous`: the
 * percentage in force before this row (null for the first).
 * @typedef {{
 *   readonly key: string;
 *   readonly kind: EventStockEventKind;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly pct: number;
 *   readonly previous: number | null;
 *   readonly reason: string;
 *   readonly setAt: string;
 *   readonly setBy: import('@lib/enforcement').ActorAttribution;
 * }} EventStockSplitRow
 */

/**
 * Why a split would be refused, or null. The one predicate the policy hook
 * and the form both call, so the form cannot accept what the verb refuses.
 * @param {{ readonly pct?: unknown; readonly reason?: unknown }} split
 * @returns {string | null}
 */
export function eventStockSplitRefusal(split) {
  const pct = split.pct;
  if (typeof pct !== 'number' || !Number.isFinite(pct))
    return 'EVENT_STOCK_SPLIT_PCT_INVALID: a percentage is expected';
  if (pct < 0) return 'EVENT_STOCK_SPLIT_PCT_INVALID: the percentage is below 0';
  if (pct > 100) return 'EVENT_STOCK_SPLIT_PCT_INVALID: the percentage is above 100';
  if (typeof split.reason !== 'string' || split.reason.trim() === '')
    return 'EVENT_STOCK_SPLIT_REASON_REQUIRED: say why the split is set';
  return null;
}

/**
 * An event window with the hub weeks it touches: a week counts when any of its
 * days is in [startsOn, endsOn] (`eventWeeks`), so the event starts on the
 * Monday of its first week and ends on the Sunday of its last week.
 * @typedef {{
 *   readonly kind: EventStockEventKind;
 *   readonly startsOn: string;
 *   readonly endsOn: string;
 *   readonly weeks: readonly string[];
 * }} EventStockWindow
 */

/**
 * Every event window of the 3 kinds: the CNY and Typhoon windows of the event
 * calendar, and each Ramadan-to-Lebaran festive window (first day of Ramadan to
 * Lebaran).
 * @param {readonly { readonly id?: string; readonly kind?: string; readonly startsOn: string; readonly endsOn: string }[]} calendarEvents
 * @param {readonly { readonly start: string; readonly eid: string }[]} festive
 * @returns {EventStockWindow[]}
 */
export function eventStockWindows(calendarEvents, festive) {
  /** @type {EventStockWindow[]} */
  const out = [];
  for (const e of calendarEvents ?? []) {
    if (!isEventStockEvent(e.kind)) continue;
    out.push({ kind: e.kind, startsOn: e.startsOn, endsOn: e.endsOn, weeks: eventWeeks(e) });
  }
  for (const w of festive ?? []) {
    if (!w || typeof w.start !== 'string' || typeof w.eid !== 'string') continue;
    out.push({
      kind: 'Ramadan',
      startsOn: w.start,
      endsOn: w.eid,
      weeks: eventWeeks({ startsOn: w.start, endsOn: w.eid })
    });
  }
  return out;
}

/**
 * The latest row per split key from the append-only ledger (oldest first).
 * @param {readonly EventStockSplitRow[]} rows
 * @returns {Map<string, EventStockSplitRow>}
 */
export function splitsInForce(rows) {
  /** @type {Map<string, EventStockSplitRow>} */
  const latest = new Map();
  for (const r of rows) latest.set(r.key, r);
  return latest;
}

/**
 * The in-force split of each kind for one supplier × material.
 * @param {ReadonlyMap<string, EventStockSplitRow>} latest
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {Partial<Record<EventStockEventKind, EventStockSplitRow>>}
 */
export function splitsFor(latest, supplierId, materialCode) {
  /** @type {Partial<Record<EventStockEventKind, EventStockSplitRow>>} */
  const out = {};
  for (const kind of EVENT_STOCK_EVENTS) {
    const row = latest.get(eventStockSplitKey(kind, supplierId, materialCode));
    if (row) out[kind] = row;
  }
  return out;
}

/** The split that counts in a week: its kind, its percentage and the window it runs in. */
/**
 * @typedef {{
 *   readonly kind: EventStockEventKind;
 *   readonly pct: number;
 *   readonly startsOn: string;
 *   readonly endsOn: string;
 * }} ActiveEventSplit
 */

/**
 * The split that counts in a hub week: the event kinds running that week (a
 * window touches the week by `eventWeeks`), and among them the split with the
 * highest PTI percentage. A tie takes the earlier kind in `EVENT_STOCK_EVENTS`.
 * @param {{
 *   readonly week: string;
 *   readonly windows: readonly EventStockWindow[];
 *   readonly splits: Partial<Record<EventStockEventKind, EventStockSplitRow>>;
 * }} input
 * @returns {ActiveEventSplit | null}
 */
export function activeEventSplit({ week, windows, splits }) {
  /** @type {ActiveEventSplit | null} */
  let best = null;
  for (const kind of EVENT_STOCK_EVENTS) {
    const row = splits[kind];
    if (!row) continue;
    const win = windows.find((w) => w.kind === kind && w.weeks.includes(week));
    if (!win) continue;
    if (best === null || row.pct > best.pct)
      best = { kind, pct: row.pct, startsOn: win.startsOn, endsOn: win.endsOn };
  }
  return best;
}

/** @typedef {'festive' | 'material'} StrategicPart */

/**
 * The effect of the split on the strategic buffer of one supplier × material
 * in one week. `total`: the strategic buffer split; `pti`: PTI's part, rounded
 * up to a whole unit; `supplier`: the rest; `available`: whether the buffer
 * holds any part to split; `missing`: the parts that were not available.
 * @typedef {{
 *   readonly kind: EventStockEventKind | null;
 *   readonly pct: number | null;
 *   readonly total: number;
 *   readonly pti: number;
 *   readonly supplier: number;
 *   readonly available: boolean;
 *   readonly missing: readonly StrategicPart[];
 * }} EventStockEffect
 */

/**
 * Whether the strategic buffer holds any part to split: the festive part when
 * its value is a number; the material part only while its switch is on (or
 * `includeMaterial`: the expected basis before a CNY or Typhoon window starts).
 * @param {BufferModelA} buffers
 * @param {boolean} [includeMaterial]
 * @returns {boolean}
 */
export function strategicPartAvailable(buffers, includeMaterial = false) {
  const materialOn = includeMaterial === true || buffers.materialOn === true;
  return buffers.festive.value !== null || (materialOn && buffers.material.value !== null);
}

/**
 * CLO-8 BR-04 — the effect of a split on the strategic buffer, the ONE
 * function the ROP Fisik and every surface read: PTI's part is rounded up to a
 * whole unit, the supplier's part is the rest, so both always add up to the
 * total. `includeMaterial`: the expected basis before a CNY or Typhoon window
 * starts, with the Material Buffer's part included.
 * With no split (pct absent or null) or no part available, PTI's part is 0 and
 * nothing is added to ROP Fisik.
 * @param {{
 *   readonly buffers: BufferModelA;
 *   readonly pct?: number | null;
 *   readonly kind?: EventStockEventKind | null;
 *   readonly includeMaterial?: boolean;
 * }} input
 * @returns {EventStockEffect}
 */
export function eventStockEffect({ buffers, pct = null, kind = null, includeMaterial = false }) {
  const basis =
    includeMaterial === true
      ? strategicTotal(buffers.festive, buffers.material, true)
      : { value: buffers.strategic.value, missing: buffers.strategic.missing };
  const available = strategicPartAvailable(buffers, includeMaterial);
  const total = basis.value ?? 0;
  if (typeof pct !== 'number' || !Number.isFinite(pct))
    return {
      kind: null,
      pct: null,
      total,
      pti: 0,
      supplier: total,
      available,
      missing: basis.missing
    };
  if (!available)
    return { kind, pct, total, pti: 0, supplier: total, available, missing: basis.missing };
  const rounded = Math.ceil((total * pct) / 100 - 1e-9);
  const pti = rounded > 0 ? rounded : 0;
  return { kind, pct, total, pti, supplier: total - pti, available, missing: basis.missing };
}

/**
 * The strategic total with the Material Buffer's part included, as the
 * "Expected" quantity before a CNY or Typhoon window starts reads it.
 * @param {BufferModelA} buffers
 * @returns {{ readonly value: number; readonly missing: readonly StrategicPart[] }}
 */
export function strategicIncludingMaterial(buffers) {
  const total = strategicTotal(buffers.festive, buffers.material, true);
  return { value: total.value ?? 0, missing: total.missing };
}

/**
 * The planner's warning: ROP Fisik with PTI's part is above max stock.
 * @param {{ readonly ropFisik: number | null; readonly maxStock: number | null }} input
 * @returns {boolean}
 */
export const eventStockAboveMax = ({ ropFisik, maxStock }) =>
  typeof ropFisik === 'number' && typeof maxStock === 'number' && ropFisik > maxStock;

/**
 * The window a supplier sees for a kind: the one running this hub week, else
 * the next one whose first week is after it; null when only past windows exist.
 * @param {readonly EventStockWindow[]} windows
 * @param {EventStockEventKind} kind
 * @param {string} week  a Monday
 * @returns {{ readonly status: 'running' | 'upcoming'; readonly window: EventStockWindow } | null}
 */
export function eventWindowStatus(windows, kind, week) {
  const mine = windows.filter((w) => w.kind === kind);
  const running = mine.find((w) => w.weeks.includes(week));
  if (running) return { status: 'running', window: running };
  const upcoming = mine
    .filter((w) => w.weeks.length > 0 && w.weeks[0] > week)
    .sort((a, b) => a.weeks[0].localeCompare(b.weeks[0]))[0];
  return upcoming ? { status: 'upcoming', window: upcoming } : null;
}
