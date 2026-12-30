// ────────────────────────────────────────────────────────────────────────────
// Q1 2027 DATA SET — one timeline, from which every document is taken.
//
// Each material runs week by week, W01 to W12. The order of the steps is the
// order of the process, and each step only reads what the steps before it left:
//
//   1. LTP          the plan in force on that Monday (January, February, March)
//   2. PO           on the first Monday of a month, when ROP Order needs more
//                   than stock + open supply, a new PO (rounded up to MOQ)
//   3. Call-off     the Monday before the delivery week: a delivery is called
//                   off when projected PTI stock would fall below ROP Fisik
//   4. Confirmation the next day, by the supplier
//   5. ASN          the day before the delivery
//   6. Goods receipt on the delivery day
//   7. Stock        PTI: opening + accepted − used.  Supplier: opening +
//                   produced − shipped. Feedstock: opening + received − used.
//
// So the closing stock of a week is always the opening stock of the next, and
// each receipt names its ASN, each ASN its call-off, each call-off its PO line.
// Pure: no store and no clock. `timeline.test.js` checks every balance.
// ────────────────────────────────────────────────────────────────────────────

/** @import { Q1Material } from './inputs' */
import { Q1_WEEK_COUNT, q1Monday } from '@lib/datasetMode';
import { ceilingTo, cycleStock, ropOrder, safetyOrder } from '../../../../transitions/osipRules';
import {
  CLOSED_WEEKS,
  EXCEPTIONS,
  FEBRUARY_PLAN_WEEK,
  FESTIVE_FACTOR,
  MARCH_FACTOR,
  MARCH_PLAN_WEEK,
  PIPO,
  Q1_MATERIALS,
  USE_FACTOR
} from './inputs';

/** LTP weeks kept: W12's 13-week view, and a year for the monthly forecast. */
export const LTP_WEEKS = 65;

/**
 * @typedef {{
 *   readonly id: string; readonly poNumber: string; readonly lineId: string;
 *   readonly code: string; readonly orderWeek: number; readonly orderDate: string;
 *   readonly quantity: number;
 * }} Q1Po
 *
 * One call-off with everything that happened to it. `parts`: the deliveries the
 * supplier confirmed, each with its ASN and receipt.
 * @typedef {{
 *   readonly number: number; readonly code: string; readonly poId: string; readonly releaseWeek: number;
 *   readonly week: number; readonly needDate: string; readonly quantity: number;
 *   readonly projectedStock: number; readonly exception?: string; readonly comment?: string;
 *   readonly parts: readonly Q1Part[];
 * }} Q1CallOff
 * @typedef {{
 *   readonly docNumber: string; readonly week: number; readonly date: string;
 *   readonly confirmed: number; readonly shipped: number; readonly rejected: number;
 *   readonly accepted: number;
 * }} Q1Part
 *
 * @typedef {{
 *   readonly week: number; readonly monday: string;
 *   readonly ltp: number; readonly planned: number; readonly used: number;
 *   readonly opening: number; readonly accepted: number; readonly closing: number; readonly lowest: number;
 *   readonly calledOff: number; readonly shipped: number;
 *   readonly ospoOpening: number; readonly newPo: number; readonly ospoClosing: number;
 *   readonly processOrder: number; readonly prNeed: number;
 *   readonly cycleStock: number; readonly safetyOrder: number; readonly ropOrder: number;
 *   readonly capacity: number; readonly produced: number;
 *   readonly fgOpening: number; readonly fgClosing: number;
 *   readonly feedOpening: number; readonly feedReceived: number; readonly feedClosing: number;
 * }} Q1WeekRow
 *
 * @typedef {{
 *   readonly material: Q1Material; readonly weeks: readonly Q1WeekRow[];
 *   readonly pos: readonly Q1Po[]; readonly callOffs: readonly Q1CallOff[];
 * }} Q1Track
 */

const DAY = 86_400_000;
/** @param {string} iso @param {number} n */
export const plusDays = (iso, n) =>
  new Date(Date.parse(`${iso}T00:00:00.000Z`) + n * DAY).toISOString().slice(0, 10);

/** @param {readonly number[]} xs */
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/**
 * The material's LTP before the monthly plan changes. After the sheet's last
 * week the W01 to W13 pattern repeats [Assumed]; a phase-out code has no more.
 * @param {Q1Material} m
 * @returns {number[]}
 */
function baseLtp(m) {
  return Array.from(
    { length: LTP_WEEKS },
    (_, i) =>
      m.ltp[i] ?? (m.story === 'pipoOld' ? 0 : m.story === 'pipoNew' ? m.ltp[12] : m.ltp[i % 13])
  );
}

/**
 * LTP A of the plan in force on the Monday of `asOf` (index 0 = W01).
 * @param {Q1Material} m
 * @param {number} asOf
 * @returns {number[]}
 */
export function ltpA(m, asOf) {
  const base = baseLtp(m);
  if (asOf < MARCH_PLAN_WEEK) return base;
  return base.map((q, i) => Math.round(q * (MARCH_FACTOR[i + 1] ?? 1)));
}

/**
 * LTP Festive: uploaded with the February plan, for its weeks only. A code that
 * stops has none: its last schedule is fixed.
 * @param {Q1Material} m
 * @param {number} asOf
 * @returns {Record<number, number>} by week number; empty before February
 */
export function ltpFestive(m, asOf) {
  if (asOf < FEBRUARY_PLAN_WEEK || m.story === 'pipoOld') return {};
  const base = ltpA(m, asOf);
  return Object.fromEntries(
    Object.entries(FESTIVE_FACTOR).map(([w, f]) => [w, Math.round(base[Number(w) - 1] * f)])
  );
}

/**
 * What the planner expects PTI to use in a week, from the plan of `asOf`.
 * @param {Q1Material} m
 * @param {number} asOf
 * @param {number} week
 */
const expected = (m, asOf, week) => ltpFestive(m, asOf)[week] ?? ltpA(m, asOf)[week - 1];

/**
 * Pieces used by the end of day `n` (0 to 7) of a week, spread evenly.
 * @param {number} qty
 * @param {number} n
 */
const usedBy = (qty, n) => Math.round((qty * n) / 7);

/**
 * One material's quarter.
 * @param {Q1Material} m
 * @param {number} poBase  The material's number range: 100 for the first, 200 for the second, ...
 * @returns {Q1Track}
 */
function runMaterial(m, poBase) {
  /** @type {Q1CallOff[]} */
  const callOffs = [];
  /** @type {Q1Po[]} */
  const pos = [];
  /** @type {Map<string, number>} */
  const left = new Map();
  /** @type {Q1WeekRow[]} */
  const rows = [];

  /** @param {number} week @param {string} orderDate @param {number} quantity */
  const addPo = (week, orderDate, quantity) => {
    const n = poBase + pos.length + 1;
    const id = `po-q1-${n}`;
    pos.push({
      id,
      poNumber: `PO-${orderDate.slice(0, 4)}-${String(n).padStart(5, '0')}`,
      lineId: `li-q1-${n}`,
      code: m.code,
      orderWeek: week,
      orderDate,
      quantity
    });
    left.set(id, quantity);
  };

  /**
   * Step 3 — call-offs for `week`, released the Monday before.
   * @param {number} week
   * @param {number} openingThen  Projected PTI stock at the start of `week`.
   * @param {readonly { date: string; qty: number }[]} already  Parts already confirmed for the week.
   */
  const callOffWeek = (week, openingThen, already) => {
    const asOf = Math.max(1, week - 1);
    if (CLOSED_WEEKS.includes(week)) return;
    if (m.story === 'pipoNew' && week < PIPO.switchWeek - 1) return;
    const monday = q1Monday(week);
    let received = 0;
    m.deliveryDays.forEach((d, i) => {
      // The day before the next delivery: later this week, or the first open week after.
      let endWeek = week;
      let endDay = m.deliveryDays[i + 1];
      if (endDay === undefined) {
        endWeek += 1;
        while (CLOSED_WEEKS.includes(endWeek)) endWeek += 1;
        endDay = m.deliveryDays[0];
      }
      let use = 0;
      for (let w = week; w < endWeek; w += 1) use += expected(m, asOf, w);
      use += usedBy(expected(m, asOf, endWeek), endDay);
      const endDate = plusDays(q1Monday(endWeek), endDay);
      const known = sum(already.filter((a) => a.date < endDate).map((a) => a.qty));
      const projected = openingThen + known + received - use;
      // A phased-out code is not stocked above what is still planned to be used.
      const ahead = sum(ltpA(m, asOf).slice(endWeek - 1, endWeek + 12));
      const target = Math.min(m.ropFisik, ahead);
      if (projected >= target) return;
      let need = Math.ceil((target - projected) / m.mdq) * m.mdq;
      received += need;
      // Oldest open PO line first; a line that runs out gives what it has left.
      for (const po of pos) {
        const free = left.get(po.id) ?? 0;
        if (need <= 0 || free <= 0) continue;
        const quantity = Math.min(need, free);
        left.set(po.id, free - quantity);
        need -= quantity;
        const nth = callOffs.filter((c) => c.week === week).length + 1;
        callOffs.push(
          answered(m, {
            number: poBase + callOffs.length + 1,
            week,
            nth,
            needDate: plusDays(monday, d),
            quantity,
            poId: po.id,
            projectedStock: projected
          })
        );
      }
      if (need > 0) throw new Error(`Q1 data: ${m.code} W${week} has no open PO left for ${need}`);
    });
  };

  const partsOf = (/** @type {number} */ week) =>
    callOffs.flatMap((c) => c.parts).filter((p) => p.week === week);

  // Before W01: the first PO, and the call-offs released on 28 December.
  // OSPO on the opening Monday is the sheet's OSPO, so the PO also holds W01's call-offs.
  // A material without open PO (the phase-out code) starts with no order at all.
  if (m.ospo > 0) addPo(0, '2026-11-02', m.ospo);
  callOffWeek(1, m.soh, []);
  if (m.ospo > 0) {
    const calledBefore = sum(callOffs.map((c) => c.quantity));
    pos[0] = { ...pos[0], quantity: m.ospo + calledBefore };
    left.set(pos[0].id, m.ospo);
  }

  let stock = m.soh;
  let fg = m.supplierStock;
  let feed = m.feedstock;
  for (let week = 1; week <= Q1_WEEK_COUNT; week += 1) {
    const monday = q1Monday(week);
    const a = ltpA(m, week);
    const ltp = a[week - 1];
    const planned = expected(m, week, week);
    // The phase-out code's use is a fixed schedule.
    const used = m.story === 'pipoOld' ? ltp : Math.round(ltp * USE_FACTOR[week - 1]);
    const ospoOpening = sum([...left.values()]);

    // Step 2 — the ROP Order of this Monday, on the first Monday of a month.
    const next = a.slice(week - 1, week + 12);
    const cs = cycleStock(next, m.leadTimeWeeks);
    const ss = safetyOrder({ ltp: next, leadTimeWeeks: m.leadTimeWeeks, mpq: m.mpq }).value;
    const rop = ropOrder({ cycleStock: cs, safetyOrder: ss });
    const onOrder = sum(
      callOffs
        .flatMap((c) => c.parts)
        .filter((p) => p.week >= week)
        .map((p) => p.shipped)
    );
    // The PR rule of 29 December: process order + ROP Order − stock − open supply.
    // The process order is this week's use, so this ROP Order starts next week;
    // with the portal's ROP Order, which starts this week, it would count twice.
    const processOrder = ltp;
    const after = a.slice(week, week + 13);
    const ropAfter = ropOrder({
      cycleStock: cycleStock(after, m.leadTimeWeeks),
      safetyOrder: safetyOrder({ ltp: after, leadTimeWeeks: m.leadTimeWeeks, mpq: m.mpq }).value
    });
    // The PIPO worksheet decides for a code that stops: only what is still planned.
    const need = m.story === 'pipoOld' ? sum(a.slice(week - 1)) : processOrder + ropAfter;
    const prNeed = Math.max(0, need - stock - onOrder - ospoOpening);
    // The PO covers the month ahead too, so it lasts until the next check.
    const monthAhead = sum(a.slice(week + m.leadTimeWeeks, week + 4 + m.leadTimeWeeks));
    const pr = need + monthAhead - stock - onOrder - ospoOpening;
    const orders =
      m.story === 'pipoOld'
        ? week === PIPO.lastOrderWeek
        : week === FEBRUARY_PLAN_WEEK || week === MARCH_PLAN_WEEK;
    let newPo = 0;
    if (orders && pr > 0) {
      newPo = ceilingTo(Math.max(pr, m.moq), m.mdq);
      addPo(week, monday, newPo);
    }

    // Steps 5 and 6 — this week's deliveries.
    const parts = partsOf(week);
    const accepted = sum(parts.map((p) => p.accepted));
    const shipped = sum(parts.map((p) => p.shipped));
    let lowest = Infinity;
    for (let d = 0; d <= 7; d += 1) {
      const day = plusDays(monday, d);
      const inHand = sum(parts.filter((p) => p.date < day).map((p) => p.accepted));
      lowest = Math.min(lowest, stock + inHand - usedBy(used, d));
    }
    const closing = stock + accepted - used;

    // Step 3 — next week's call-offs, on this Monday's view of the stock.
    const expectedIn = sum(parts.map((p) => p.confirmed));
    const before = callOffs.length;
    const later = partsOf(week + 1).map((p) => ({ date: p.date, qty: p.confirmed }));
    callOffWeek(week + 1, stock + expectedIn - planned, later);
    const calledOff = sum(callOffs.slice(before).map((c) => c.quantity));

    // Step 7, supplier side — make what next week ships, within capacity and feedstock.
    const capacity = CLOSED_WEEKS.includes(week)
      ? Math.round(m.weeklyCapacity * 0.3)
      : m.weeklyCapacity;
    const nextShip = sum(partsOf(week + 1).map((p) => p.shipped));
    const wanted = Math.max(0, shipped + nextShip + m.supplierStock / 2 - fg);
    const active = m.story !== 'pipoNew' || week >= PIPO.switchWeek - 3;
    const produced = active ? Math.min(capacity, ceilingTo(wanted, m.koli), feed) : 0;
    const fgClosing = fg + produced - shipped;
    // For a code that stops, the supplier buys material for the last order only.
    const feedReceived =
      m.story === 'pipoOld'
        ? sum(pos.filter((p) => p.orderWeek === week - 2).map((p) => p.quantity))
        : active
          ? Math.max(0, m.feedstock - (feed - produced))
          : 0;

    rows.push({
      week,
      monday,
      ltp,
      planned,
      used,
      opening: stock,
      accepted,
      closing,
      lowest,
      calledOff,
      shipped,
      ospoOpening,
      newPo,
      ospoClosing: ospoOpening + newPo - calledOff,
      processOrder,
      prNeed,
      cycleStock: cs,
      safetyOrder: ss,
      ropOrder: rop,
      capacity,
      produced,
      fgOpening: fg,
      fgClosing,
      feedOpening: feed,
      feedReceived,
      feedClosing: feed - produced + feedReceived
    });
    stock = closing;
    fg = fgClosing;
    feed = feed - produced + feedReceived;
  }
  const before = previousOrder(m, poBase);
  return {
    material: m,
    weeks: rows,
    pos: [...before.pos, ...pos],
    callOffs: [...before.callOffs, ...callOffs]
  };
}

/**
 * [Assumed] The order before the quarter: one PO, called off once, delivered in
 * the week of 21 December and closed. Without it the portal reads the first
 * order as still open and plans the material as a new product. The phase-in
 * code really is new, so it has none; the phase-out code had its last delivery
 * in September, before the 12 weeks of history without use.
 * @param {Q1Material} m
 * @param {number} poBase
 * @returns {{ pos: Q1Po[], callOffs: Q1CallOff[] }}
 */
function previousOrder(m, poBase) {
  if (m.story === 'pipoNew') return { pos: [], callOffs: [] };
  const quantity = ceilingTo(m.moq, m.mdq);
  const id = `po-q1-${poBase}`;
  const phaseOut = m.story === 'pipoOld';
  const week = phaseOut ? -14 : -1;
  return {
    pos: [
      {
        id,
        poNumber: `PO-2026-${String(poBase).padStart(5, '0')}`,
        lineId: `li-q1-${poBase}`,
        code: m.code,
        orderWeek: week,
        orderDate: phaseOut ? '2026-08-03' : '2026-10-05',
        quantity
      }
    ],
    callOffs: [
      answered(m, {
        number: poBase,
        week,
        nth: 1,
        needDate: plusDays(q1Monday(week), m.deliveryDays[0]),
        quantity,
        poId: id,
        projectedStock: 0
      })
    ]
  };
}

/**
 * Steps 4 to 6 — how a call-off was confirmed, shipped and received.
 * @param {Q1Material} m
 * @param {{ number: number, week: number, nth: number, needDate: string, quantity: number, poId: string, projectedStock: number }} c
 * @returns {Q1CallOff}
 */
function answered(m, { nth, ...c }) {
  const ex = EXCEPTIONS[`${m.code}|${c.week}|${nth}`];
  /** @type {{ week: number, date: string, qty: number }[]} */
  const deliveries = [{ week: c.week, date: c.needDate, qty: c.quantity }];
  if (ex?.kind === 'newDate') deliveries[0].date = plusDays(c.needDate, ex.days ?? 0);
  if (ex?.kind === 'partial' && (ex.qty ?? 0) < c.quantity) {
    deliveries[0].qty = c.quantity - (ex.qty ?? 0);
    deliveries.push({ week: c.week + 1, date: plusDays(c.needDate, 7), qty: ex.qty ?? 0 });
  }
  return {
    ...c,
    code: m.code,
    releaseWeek: c.week - 1,
    ...(ex ? { exception: ex.kind, comment: ex.comment } : {}),
    parts: deliveries.map((d, i) => {
      const shipped = d.qty - (ex?.kind === 'short' ? (ex.qty ?? 0) : 0);
      const rejected = ex?.kind === 'reject' ? (ex.qty ?? 0) : 0;
      return {
        // One number runs through the chain: call-off 0201, ASN and GR 02011.
        docNumber: `${String(c.number).padStart(4, '0')}${i + 1}`,
        week: d.week,
        date: d.date,
        confirmed: d.qty,
        shipped,
        rejected,
        accepted: shipped - rejected
      };
    })
  };
}

/** @type {readonly Q1Track[] | null} */
let memo = null;

/** @returns {readonly Q1Track[]} every material's quarter */
export function q1Tracks() {
  memo ??= Q1_MATERIALS.map((m, i) => runMaterial(m, (i + 1) * 100));
  return memo;
}
