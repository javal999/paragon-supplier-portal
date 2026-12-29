// ────────────────────────────────────────────────────────────────────────────
// PO ON HOLD — PEX-7 (BL-270, BL-272), PEX-8 (BL-271) and BL-481c: the read
// model over the mock stores. Hands the figures to the pure rules
// (`transitions/poOnHold`) and merges the stored first day and decision.
//
// BL-481c — ONE ROW PER PO LINE. The leftover of a PO line is its open
// quantity less the plan it can still use up to its end date, never below 0:
//   · the plan runs from week 1 to the week of the end date: DA inside the
//     lead time, LTP A in the weeks after it; a week's room is its plan less
//     the released call-offs of that week, never below 0;
//   · several open lines of one supplier × material: the earliest end date
//     takes first; what that line does not need goes to the next line, only
//     from weeks up to that next line's end date;
//   · when the end date has passed, no plan week is left for the line: its
//     whole open quantity is the leftover;
//   · the end date comes from the route (`poEndDate`): validity end date,
//     delivery date or the order date + the lead time (estimated).
// Its state: Expected leftover (end date today or later), In grace (days 1..14
// after the end date) or PO On Hold (from day 15); the 14 days count from the
// end date + 1 and are frozen once started.
// ────────────────────────────────────────────────────────────────────────────

/** @import { DecisionStatus, DecisionEvent, GraceState, Outcome, PoOnHoldOption } from '../../transitions/poOnHold' */
import { materialEntry, sdcClock } from '../../sdc';
import { allDemandAnticipation, ltpWeeksOf } from './demandAnticipationReadModel';
import { allCommitmentLines } from './forecastReadModel';
import { allFeedstockRows } from './feedstockReadModel';
import { allPositions, supplierNameOf } from './inventoryReadModel';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { osipParamStore } from './stores/osipParamStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { consumptionStore } from './stores/consumptionStore';
import { poOnHoldStore } from './stores/poOnHoldStore';
import { poCancellationStore } from './stores/poCancellationStore';
import { withLeadTime } from './leadTimeReadModel';
import { maxStockFor } from '../../transitions/maxStock';
import { ptiMaxStockValues } from './ptiMaxStockReadModel';
import { osipParamKey } from '../../transitions/osipParams';
import { blanketBalances, openSupplyIndex } from '../../transitions/supplyBelowDemandRules';
import { isReleased } from '../../transitions/callOffRules';
import { groupWeekLtp } from '../../transitions/capacityRules';
import { hubWeeks } from '../../transitions/demandAnticipationRules';
import { addDays, dayOf, mondayOf } from '../../transitions/inventoryRules';
import { lastMovementDay, POSTED_RECEIPT_STATUSES } from '../../transitions/stockMovement';
import {
  executionStanding,
  noRoomByOption,
  planExecution
} from '../../transitions/poOnHoldExecution';
import { recommendAction } from '../../transitions/poOnHoldRecommendation';
import {
  PO_ON_HOLD_RULES,
  daNotCalledOff,
  decisionApplyDay,
  decisionCallOffBaseDay,
  decisionStanding,
  fgCap,
  graceState,
  leftoverState,
  poEndDate,
  poLineKey,
  reconciliationDay,
  splitPlanOverLines,
  workingDaysBetween,
  optionConditions,
  outcomeOf,
  suggestOption
} from '../../transitions/poOnHold';

/**
 * `key`:  BL-481c — `supplierId|materialCode|lineId`, one row per PO line.
 * `poId`, `poNumber`, `lineId`:  The PO line this row is.
 * `ospo`:  The open quantity of this PO line (its balance less what an FG round absorbed).
 * `planUsed`:  BL-481c — the plan this PO line can still use up to its end date.
 * `qty`:  BL-481c — the leftover: `ospo` − `planUsed`, never below 0.
 * `endDate`, `endDateSource`:  BL-481c — the PO line's end date and where it comes from (`validity`, `delivery` or `estimated`).
 * `reconciliationDate`:  BL-481c — the last day of the 14 days (end date + 14, frozen with the first day).
 * `planThroughWeek`:  BL-481c — the last week the plan was compared for this line; null when nothing was compared.
 * `planShort`:  BL-481c — the plan has no figures up to the end date; the hub uses the weeks it has.
 * `leftoverState`:  BL-481c — `expected`, `inGrace` or `onHold`.
 * `lastChoiceDay`:  BL-481c — the decision's own last day for the supplier to choose; null before a suggestion.
 * `decision`:  The planner's suggestion and the supplier's choice for this episode; null before a suggestion.
 * `effective`:  The option that stands (PEX-8 BR-01, BR-06); null while the supplier may still choose.
 * `outcome`:  What the end of the grace period does with the quantity under `effective`.
 * `pipo`, `daysSinceMovement`:  Null where the hub holds no such fact.
 * `maxPti`:  BL-482d (CLO-8 BR-03) — PTI's max stock of the MATERIAL in force: the entered
 *   value, else the calculated value (`ptiMaxStockReadModel`); null when neither exists.
 *   `maxPtiSource` says which ('entered' | 'calculated').
 * `cap`:  [Proposed] The FG cap (PEX-8 BR-03) an FG round has left: the formula's figure less what earlier rounds absorbed for the MATERIAL (the room is shared by its suppliers), never below 0. Null when the formula cannot be computed.
 * `noRoomByOption`:  BL-323 — the room each option has left before the planner sends a round: the plan that option would run, judged by the one `planHasNoRoom` predicate, so the picker's line before the send and the preview's line after it cannot disagree. Derived at read; the page renders it.
 * `execution`:  PEX-8 BR-02/BR-05 — the end of the waiting period: `scheduled` (waiting), `due`, `blocked` (a fact is missing, see `plan.blocked`) or `executed`. `runsOn` is the day the decision applies (BL-481c). `plan` is the read-only preview (what it would do now, or what it did); `record` is the ledger row once it ran.
 * `closed`:  True for a line that left hold after its execution: kept so the panel still says what was created. On a closed row `qty` is the quantity that stayed on hold after that round (BL-318), not the current hold.
 *
 * @typedef {{
 *   readonly key: string;
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly materialLabel: string;
 *   readonly uom: string;
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly lineId: string;
 *   readonly ospo: number;
 *   readonly planUsed: number;
 *   readonly demand: number;
 *   readonly qty: number;
 *   readonly endDate: string;
 *   readonly endDateSource: 'validity' | 'delivery' | 'estimated';
 *   readonly reconciliationDate: string;
 *   readonly planThroughWeek: string | null;
 *   readonly planShort: boolean;
 *   readonly leftoverState: 'expected' | 'inGrace' | 'onHold';
 *   readonly lastChoiceDay: string | null;
 *   readonly grace: GraceState;
 *   readonly noMoveDays: number;
 *   readonly graceIsDefault: boolean;
 *   readonly noMoveIsDefault: boolean;
 *   readonly pipo: boolean | null;
 *   readonly pipoIsDefault: boolean;
 *   readonly daysSinceMovement: number | null;
 *   readonly maxPti: number | null;
 *   readonly maxPtiSource: 'entered' | 'calculated';
 *   readonly maxSupplier: number | null;
 *   readonly sohPti: number | null;
 *   readonly sohSupplier: number | null;
 *   readonly cap: number | null;
 *   readonly conditions: Readonly<Record<PoOnHoldOption, boolean>>;
 *   readonly noRoomByOption: Readonly<Record<PoOnHoldOption, boolean>>;
 *   readonly suggestion: PoOnHoldOption | null;
 *   readonly materialClass: string | null;
 *   readonly thresholds: { readonly absorbMaxPct: number | null; readonly carryMaxPct: number | null };
 *   readonly cancellations: readonly {
 *     readonly poId: string;
 *     readonly poNumber: string;
 *     readonly request: import('./stores/poCancellationStore').PoCancellationRow | null;
 *   }[];
 *   readonly recommendation: import('../../transitions/poOnHoldRecommendation').Recommendation;
 *   readonly round: number;
 *   readonly decision: {
 *     readonly id: string;
 *     readonly suggested: PoOnHoldOption;
 *     readonly chosen: PoOnHoldOption | null;
 *     readonly lastChoiceDay: string | null;
 *     readonly onHoldAtSuggestion: boolean;
 *     readonly history: readonly DecisionEvent[];
 *   } | null;
 *   readonly status: DecisionStatus;
 *   readonly effective: PoOnHoldOption | null;
 *   readonly outcome: Outcome | null;
 *   readonly closed: boolean;
 *   readonly execution: {
 *     readonly status: 'scheduled' | 'due' | 'blocked' | 'executed';
 *     readonly runsOn: string;
 *     readonly plan: import('../../transitions/poOnHoldExecution').ExecutionPlan | null;
 *     readonly record: {
 *       readonly at: string;
 *       readonly actor: 'system';
 *       readonly standing: 'chosen' | 'noSupplierResponse';
 *       readonly callOffIds: readonly string[];
 *     } | null;
 *   };
 *   readonly leadTimeDays?: number;
 *   readonly leadTimeIsDefault?: boolean;
 * }} PoOnHoldRow
 */

const pk = (/** @type {string} */ s, /** @type {string} */ m) => `${s}|${m}`;

/**
 * The days a setting holds for a pair: its ledger value, else the default.
 * @param {'grace' | 'noMove'} param
 * @param {string} supplierId
 * @param {string} materialCode
 */
function settingOf(param, supplierId, materialCode) {
  const v = osipParamStore.valueOf(osipParamKey(param, { supplierId, materialCode }));
  const dflt = param === 'grace' ? PO_ON_HOLD_RULES.graceDays : PO_ON_HOLD_RULES.noMoveDays;
  return typeof v === 'number' ? { days: v, isDefault: false } : { days: dflt, isDefault: true };
}

/**
 * Weeks from `first` (a Monday) to `last` (a Monday), inclusive.
 * @param {string} first
 * @param {string} last
 */
function weekCount(first, last) {
  let n = 1;
  let w = first;
  while (w < last) {
    w = addDays(w, 7);
    n += 1;
  }
  return n;
}

/**
 * Does a forecast commitment line cover part of `week` (Monday + 6 days)?
 * @param {{ readonly periodStart: string; readonly periodEnd: string }} line
 * @param {string} week
 */
const coversWeek = (line, week) => line.periodStart <= addDays(week, 6) && line.periodEnd >= week;

/**
 * BL-481c — the plan weeks of one supplier × material: DA inside the lead
 * time (`da.plan.daInForce` over its horizon weeks), LTP A in the weeks after
 * it (the uploaded LTP A split to the supplier when an upload is in force,
 * else the forecast commitment lines spread by week — `groupWeekLtp`). The
 * plan stops at the first week the hub holds no figure for; `throughWeek` is
 * the last week it has a figure for.
 * @param {{
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly da: import('../../transitions/demandAnticipationRules').DemandAnticipationRow | undefined;
 *   readonly nowIso: string;
 *   readonly lastNeededWeek: string | null;
 *   readonly supply: ReadonlyMap<string, number>;
 * }} f
 * @returns {{ readonly weeks: readonly { readonly week: string; readonly plan: number; readonly calledOff: number }[]; readonly throughWeek: string | null }}
 */
function planWeeksFor(f) {
  const { supplierId, materialCode, da, nowIso, lastNeededWeek, supply } = f;
  if (!da) return { weeks: [], throughWeek: null };
  const leadWeeks = da.plan.horizonWeeks;
  const leadPlan = da.plan.daInForce;
  const first = mondayOf(dayOf(nowIso));
  const count = lastNeededWeek && lastNeededWeek > first ? weekCount(first, lastNeededWeek) : 1;
  const weeks = hubWeeks(nowIso, count);
  const afterWeeks = weeks.slice(leadWeeks.length);
  const lines = allCommitmentLines(null);
  const lw =
    afterWeeks.length > 0 ? ltpWeeksOf({ supplierId, materialCode }, afterWeeks, lines) : null;
  const uploadA = lw?.hasUpload ? (lw.inputs.uploads.A?.weeks ?? null) : null;
  const pairLines = lines.filter(
    (l) => l.supplierId === supplierId && l.materialCode === materialCode
  );
  /** @type {{ week: string; plan: number; calledOff: number }[]} */
  const out = [];
  let throughWeek = null;
  for (let i = 0; i < weeks.length; i += 1) {
    const week = weeks[i];
    /** @type {number | null} */
    let plan = null;
    if (i < leadWeeks.length) {
      plan = leadPlan[i] ?? 0;
    } else {
      const j = i - leadWeeks.length;
      if (uploadA && Object.prototype.hasOwnProperty.call(uploadA, week)) {
        plan = lw?.used[j] ?? 0;
      } else if (pairLines.some((l) => coversWeek(l, week))) {
        plan = lw?.hasUpload
          ? (lw.used[j] ?? 0)
          : groupWeekLtp(lines, supplierId, [materialCode], week);
      }
    }
    if (plan === null) break;
    throughWeek = week;
    out.push({
      week,
      plan,
      calledOff: supply.get(`${supplierId}|${materialCode}|${week}`) ?? 0
    });
  }
  return { weeks: out, throughWeek };
}

/**
 * The PO On Hold figures of EVERY supplier × material pair the hub knows, held
 * or not, with no store write — one entry per PO line with its open quantity,
 * end date and the plan it can use.
 * @param {string} nowIso
 */
function pairFigureData(nowIso) {
  const day = dayOf(nowIso);
  const pos = purchaseOrderStore.all();
  const callOffs = callOffStore.all();
  const receipts = goodsReceiptStore.all();
  const positions = allPositions(nowIso);
  const pti = ptiStockStore.combined();
  const ptiMaxValues = ptiMaxStockValues(nowIso);
  // TWO READINGS OF A WEEK'S CALL-OFFS, ON PURPOSE.
  //   · `supply` is the figure the screen shows ("DA not yet called off") and
  //     PO On Hold is made of. Call-offs an execution made (`origin: 'poOnHold'`)
  //     are the remainder itself, not supply DA already counts: left out, so the
  //     quantity they took leaves hold (OSPO falls, DA not yet called off does
  //     not). Counting them here would leave PO On Hold where it was, and a line
  //     would never clear (accepted MR !117 decision 4, PEX-7 BR-01).
  //   · `released` is the room a spread has: EVERY released call-off, the ones
  //     earlier "Suggest again" rounds made too, so a week's call-offs never go
  //     above its DA across rounds (owner ruling 2026-11-17, "Count them: yes,
  //     count earlier rounds"; finding D1 of the MR !135 browser check).
  const supply = openSupplyIndex(callOffs.filter((c) => c.origin !== 'poOnHold'));
  const released = openSupplyIndex(callOffs);
  // FG absorbed on a PO line (PEX-8 BR-03) is no longer open PO quantity; and what
  // earlier rounds absorbed counts against the FG cap of the MATERIAL (BL-482d:
  // PTI's max stock is one value per material, so its room is shared by its
  // suppliers: one supplier's absorption counts for the others).
  /** @type {Map<string, number>} */
  const absorbedOnLine = new Map();
  /** @type {Map<string, number>} materialCode → quantity absorbed so far */
  const absorbedOnMaterial = new Map();
  for (const e of poOnHoldStore.executions())
    for (const a of e.plan.absorbed) {
      absorbedOnLine.set(a.lineId, (absorbedOnLine.get(a.lineId) ?? 0) + a.qty);
      absorbedOnMaterial.set(e.materialCode, (absorbedOnMaterial.get(e.materialCode) ?? 0) + a.qty);
    }
  const das = new Map(
    allDemandAnticipation(nowIso).map((r) => [pk(r.supplierId, r.materialCode), r])
  );
  // Pairs: every pair DA names, and every pair with a PO (a PO with no DA at all is fully on hold).
  /** @type {Map<string, import('../../transitions/demandAnticipationRules').DemandAnticipationRow | undefined>} */
  const pairs = new Map(das);
  for (const f of allFeedstockRows(nowIso))
    if (!pairs.has(pk(f.supplierId, f.materialCode)))
      pairs.set(pk(f.supplierId, f.materialCode), undefined);

  const figures = [];
  /** @type {{ key: string; endDate: string }[]} */
  const observeLines = [];
  for (const [key, da] of pairs) {
    const [supplierId, materialCode] = key.split('|');
    const lead = withLeadTime(
      /** @type {{ supplierId: string; materialCode: string; leadTimeDays?: number; leadTimeIsDefault?: boolean }} */ ({
        supplierId,
        materialCode
      })
    );
    const leadTimeDays = typeof lead.leadTimeDays === 'number' ? lead.leadTimeDays : null;
    const balances = blanketBalances(pos, callOffs, supplierId, materialCode, receipts);
    const lines = balances.map((l) => {
      const po = pos.find((p) => p.id === l.poId);
      const open = Math.max(0, l.balance - (absorbedOnLine.get(l.lineId) ?? 0));
      const end = po ? poEndDate(po, callOffs, leadTimeDays) : { date: day, source: 'estimated' };
      return {
        poId: l.poId,
        poNumber: l.poNumber,
        lineId: l.lineId,
        open,
        endDate: end.date,
        endDateSource: end.source
      };
    });
    const openLines = lines.filter((l) => l.open > 0);
    const lastEnd = openLines.reduce(
      (max, l) => (max === null || l.endDate > max ? l.endDate : max),
      /** @type {string | null} */ (null)
    );
    const plan = planWeeksFor({
      supplierId,
      materialCode,
      da,
      nowIso,
      lastNeededWeek: lastEnd ? mondayOf(lastEnd) : null,
      supply
    });
    const split = splitPlanOverLines(openLines, plan.weeks, day);
    const lineRows = openLines.map((l) => {
      const s = split.get(l.lineId) ?? { planUsed: 0, leftover: l.open };
      const endWeek = mondayOf(l.endDate);
      const passed = l.endDate < day;
      const compared =
        passed || plan.throughWeek === null
          ? null
          : endWeek < plan.throughWeek
            ? endWeek
            : plan.throughWeek;
      const planShort = !passed && (plan.throughWeek === null || endWeek > plan.throughWeek);
      const keyOfLine = poLineKey(supplierId, materialCode, l.lineId);
      if (s.leftover > 0) observeLines.push({ key: keyOfLine, endDate: l.endDate });
      return {
        ...l,
        key: keyOfLine,
        planUsed: s.planUsed,
        leftover: s.leftover,
        planThroughWeek: compared,
        planShort
      };
    });
    // The need date a week's call-off already has: the earliest, from regular call-offs.
    /** @type {Map<string, string>} */
    const needOf = new Map();
    for (const c of callOffs)
      if (
        c.supplierId === supplierId &&
        c.materialCode === materialCode &&
        c.origin !== 'poOnHold' &&
        isReleased(c)
      ) {
        const w = mondayOf(dayOf(c.needDate));
        const cur = needOf.get(w);
        if (cur === undefined || dayOf(c.needDate) < cur) needOf.set(w, dayOf(c.needDate));
      }
    const weeks = da
      ? da.plan.horizonWeeks.map((w, i) => ({
          week: w,
          needDate: needOf.get(w) ?? null,
          da: da.plan.daInForce[i] ?? 0,
          calledOff: supply.get(`${supplierId}|${materialCode}|${w}`) ?? 0
        }))
      : [];
    const notCalled = daNotCalledOff(weeks);
    // What a spread has room for: each week's DA less every call-off released for it.
    const roomWeeks = weeks.map((w) => ({
      ...w,
      calledOff: released.get(`${supplierId}|${materialCode}|${w.week}`) ?? 0
    }));
    // Pair-level facts the rows carry (same sources as before BL-481c).
    const entry = materialEntry(materialCode);
    const lastMove = lastMovementDay({
      receiptDays: goodsReceiptStore
        .all()
        .filter((g) => POSTED_RECEIPT_STATUSES.includes(g.status))
        .filter((g) =>
          pos.some(
            (po) =>
              po.poNumber === g.poNumber &&
              po.lineItems.some((l) => l.materialCode === materialCode)
          )
        )
        .map((g) => g.receivedDate),
      consumptionWeeks: consumptionStore
        .all()
        .filter((c) => c.materialCode === materialCode && c.qty > 0)
        .map((c) => c.week),
      today: day
    });
    const daysSinceMovement = lastMove === null ? null : workingDaysBetween(lastMove, day);
    const pipoSet = osipParamStore.valueOf(osipParamKey('pipo', { materialCode }));
    const pipo = typeof pipoSet === 'boolean' ? pipoSet : false;
    const ptiMaxValue = ptiMaxValues.get(materialCode);
    const materialClass = entry?.materialGroup ?? null;
    const thresholdOf = (/** @type {'autoAbsorbMaxPct' | 'autoCarryMaxPct'} */ param) => {
      const v = materialClass
        ? osipParamStore.valueOf(osipParamKey(param, { materialClass }))
        : null;
      return typeof v === 'number' ? v : null;
    };
    figures.push({
      key,
      supplierId,
      materialCode,
      materialLabel: entry?.label ?? materialCode,
      uom: entry?.canonicalUom ?? '',
      lead,
      leadTimeDays,
      ospo: openLines.reduce((n, l) => n + l.open, 0),
      notCalled,
      demand: weeks.reduce((n, w) => n + w.da, 0),
      weeks,
      roomWeeks,
      lines: lineRows,
      planUsedQty: lineRows.reduce((n, l) => n + l.planUsed, 0),
      pipo,
      pipoIsDefault: typeof pipoSet !== 'boolean',
      daysSinceMovement,
      maxPti: ptiMaxValue?.value ?? null,
      maxPtiSource: ptiMaxValue?.source ?? /** @type {const} */ ('calculated'),
      maxSupplier: maxStockFor(supplierId, materialCode),
      sohPti: pti.find((r) => r.materialCode === materialCode)?.ptiSoh ?? null,
      sohSupplier:
        positions.find((p) => p.supplierId === supplierId && p.materialCode === materialCode)
          ?.supplierSoh ?? null,
      materialClass,
      thresholds: {
        absorbMaxPct: thresholdOf('autoAbsorbMaxPct'),
        carryMaxPct: thresholdOf('autoCarryMaxPct')
      }
    });
  }
  return { day, figures, pos, absorbedOnMaterial, observeLines };
}

/**
 * PSC-6 BR-03 / BL-481c — every pair's DA picture and its PO lines' leftovers
 * summed into three columns: Expected leftover, In grace and PO On Hold (each
 * with the earliest date among its lines). Held or not.
 * @param {string} [nowIso]
 * @returns {{
 *   readonly key: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly ospo: number;
 *   readonly daNotCalledOff: number;
 *   readonly demand: number;
 *   readonly qty: number;
 *   readonly planUsedQty: number;
 *   readonly expectedQty: number;
 *   readonly expectedFrom: string | null;
 *   readonly inGraceQty: number;
 *   readonly inGraceUntil: string | null;
 *   readonly onHoldQty: number;
 *   readonly onHoldSince: string | null;
 *   readonly graceIsDefault: boolean;
 * }[]}
 */
export function allPoOnHoldFigures(nowIso = sdcClock.now()) {
  const { day, figures, observeLines } = pairFigureData(nowIso);
  const firstDays = poOnHoldStore.observe(observeLines, day);
  return figures.map((f) => {
    const grace = settingOf('grace', f.supplierId, f.materialCode);
    let expectedQty = 0;
    /** @type {string | null} */
    let expectedFrom = null;
    let inGraceQty = 0;
    /** @type {string | null} */
    let inGraceUntil = null;
    let onHoldQty = 0;
    /** @type {string | null} */
    let onHoldSince = null;
    for (const line of f.lines) {
      if (line.leftover <= 0) continue;
      const firstDay = firstDays.get(line.key) ?? addDays(line.endDate, 1);
      const state = leftoverState(day, line.endDate, firstDay, grace.days);
      const gs = graceState(day, firstDay, grace.days);
      if (state === 'expected') {
        expectedQty += line.leftover;
        if (expectedFrom === null || line.endDate < expectedFrom) expectedFrom = line.endDate;
      } else if (state === 'inGrace') {
        inGraceQty += line.leftover;
        const until = reconciliationDay(firstDay, grace.days);
        if (inGraceUntil === null || until < inGraceUntil) inGraceUntil = until;
      } else {
        onHoldQty += line.leftover;
        const since = gs.dueDay;
        if (onHoldSince === null || since < onHoldSince) onHoldSince = since;
      }
    }
    return {
      key: f.key,
      supplierId: f.supplierId,
      materialCode: f.materialCode,
      ospo: f.ospo,
      daNotCalledOff: f.notCalled,
      demand: f.demand,
      qty: expectedQty + inGraceQty + onHoldQty,
      planUsedQty: f.planUsedQty,
      expectedQty,
      expectedFrom,
      inGraceQty,
      inGraceUntil,
      onHoldQty,
      onHoldSince,
      graceIsDefault: grace.isDefault
    };
  });
}

/**
 * Every PO line with a leftover above 0, on the hub's current day: one row per
 * PO line (Expected leftover, In grace or PO On Hold), plus the closed rows of
 * executions that took the leftover to 0. Reading records the first day of a
 * line's 14 days.
 * @param {string} [nowIso]
 * @returns {PoOnHoldRow[]}
 */
export function allPoOnHold(nowIso = sdcClock.now()) {
  const { day, figures, absorbedOnMaterial, observeLines } = pairFigureData(nowIso);
  const firstDays = poOnHoldStore.observe(observeLines, day);
  const decisions = poOnHoldStore.all();

  /**
   * @typedef {{
   *   readonly f: any;
   *   readonly line: any;
   *   readonly grace: { readonly days: number; readonly isDefault: boolean };
   *   readonly noMove: { readonly days: number; readonly isDefault: boolean };
   *   readonly firstDay: string;
   *   readonly gs: GraceState;
   *   readonly state: 'expected' | 'inGrace' | 'onHold';
   *   readonly stored: import('./stores/poOnHoldStore').PoOnHoldDecisionRow | undefined;
   *   readonly standing: { readonly status: DecisionStatus; readonly effective: PoOnHoldOption | null };
   *   readonly ran: import('./stores/poOnHoldStore').PoOnHoldExecutionRow | undefined;
   *   readonly lastChoiceDay: string | null;
   *   readonly onHoldAtSuggestion: boolean;
   *   readonly applyDay: string | null;
   *   readonly baseDay: string | null;
   * }} Candidate
   */
  /** @type {Candidate[]} */
  const candidates = [];
  for (const f of figures) {
    const grace = settingOf('grace', f.supplierId, f.materialCode);
    const noMove = settingOf('noMove', f.supplierId, f.materialCode);
    for (const line of f.lines) {
      if (line.leftover <= 0) continue;
      const firstDay = firstDays.get(line.key) ?? addDays(line.endDate, 1);
      const gs = graceState(day, firstDay, grace.days);
      const state = leftoverState(day, line.endDate, firstDay, grace.days);
      const stored = decisions
        .filter(
          (d) =>
            d.supplierId === f.supplierId &&
            d.materialCode === f.materialCode &&
            d.poLineId === line.lineId &&
            d.firstDay === firstDay
        )
        .slice(-1)[0];
      const standing = decisionStanding({
        suggested: stored?.suggested ?? null,
        chosen: stored?.chosen ?? null,
        lastChoiceDay: stored?.lastChoiceDay ?? null,
        day,
        graceEnded: gs.ended
      });
      const ran = stored ? poOnHoldStore.executionOf(stored.id) : undefined;
      const chosenEvent = stored?.history.find((h) => h.kind === 'chosen');
      const chosenDay = chosenEvent ? dayOf(chosenEvent.at) : null;
      const lastChoiceDay = stored?.lastChoiceDay ?? null;
      const onHoldAtSuggestion = stored?.onHoldAtSuggestion === true;
      const applyDay =
        stored && lastChoiceDay
          ? decisionApplyDay({ onHoldAtSuggestion, chosenDay, lastChoiceDay })
          : null;
      const baseDay =
        stored && lastChoiceDay
          ? decisionCallOffBaseDay({ onHoldAtSuggestion, chosenDay, lastChoiceDay })
          : null;
      candidates.push({
        f,
        line,
        grace,
        noMove,
        firstDay,
        gs,
        state,
        stored,
        standing,
        ran,
        lastChoiceDay,
        onHoldAtSuggestion,
        applyDay,
        baseDay
      });
    }
  }

  // The FG cap pool: one per material, shared by its suppliers (and by its PO
  // lines); a standing FG decision that has not run yet claims its room,
  // earliest PO end date first.
  /** @type {Map<string, number | null>} */
  const capByKey = new Map();
  /** @type {Map<string, Candidate[]>} */
  const byMaterial = new Map();
  for (const c of candidates) {
    const list = byMaterial.get(c.f.materialCode) ?? [];
    list.push(c);
    byMaterial.set(c.f.materialCode, list);
  }
  for (const [materialCode, list] of byMaterial) {
    const ordered = [...list].sort(
      (a, b) =>
        a.line.endDate.localeCompare(b.line.endDate) ||
        a.f.supplierId.localeCompare(b.f.supplierId) ||
        a.line.lineId.localeCompare(b.line.lineId)
    );
    let used = absorbedOnMaterial.get(materialCode) ?? 0;
    for (const c of ordered) {
      const capByFormula = fgCap({
        maxPti: c.f.maxPti,
        maxSupplier: c.f.maxSupplier,
        sohSupplier: c.f.sohSupplier,
        sohPti: c.f.sohPti
      });
      const cap = capByFormula === null ? null : Math.max(0, capByFormula - used);
      capByKey.set(c.line.key, cap);
      if (cap !== null && !c.ran && c.standing.effective === 'fg')
        used += Math.min(c.line.leftover, cap);
    }
  }

  /** @param {Candidate} c @returns {PoOnHoldRow} */
  const build = (c) => {
    const { f, line, grace, noMove, firstDay, gs, state, stored, standing, ran } = c;
    const cap = capByKey.get(line.key) ?? null;
    const facts = {
      pipo: f.pipo,
      demand: f.demand,
      daysSinceMovement: f.daysSinceMovement,
      noMoveDays: noMove.days,
      capKnown: cap !== null
    };
    const conditions = optionConditions(facts);
    const lineRef = {
      poId: line.poId,
      poNumber: line.poNumber,
      lineId: line.lineId,
      balance: line.leftover
    };
    const previewOption = standing.effective ?? stored?.suggested ?? null;
    const graceEndDay = c.baseDay ?? gs.dueDay;
    const plan =
      ran?.plan ??
      (previewOption
        ? planExecution({
            option: previewOption,
            qty: line.leftover,
            cap,
            graceEndDay,
            leadTimeDays: f.leadTimeDays,
            lines: [lineRef],
            weeks: f.roomWeeks
          })
        : null);
    const optionNoRoom = noRoomByOption({
      qty: line.leftover,
      cap,
      graceEndDay,
      leadTimeDays: f.leadTimeDays,
      lines: [lineRef],
      weeks: f.roomWeeks
    });
    const execution = {
      status: executionStanding({
        executed: ran !== undefined,
        graceEnded: standing.effective !== null && c.applyDay !== null && day >= c.applyDay,
        blocked: plan?.blocked ?? null
      }),
      runsOn: c.applyDay ?? gs.dueDay,
      plan,
      record: ran
        ? {
            at: ran.at,
            actor: ran.actor,
            standing: ran.standing,
            callOffIds: ran.callOffIds
          }
        : null
    };
    return withLeadTime({
      closed: false,
      execution,
      key: line.key,
      supplierId: f.supplierId,
      supplierName: supplierNameOf(f.supplierId),
      materialCode: f.materialCode,
      materialLabel: f.materialLabel,
      uom: f.uom,
      poId: line.poId,
      poNumber: line.poNumber,
      lineId: line.lineId,
      ospo: line.open,
      planUsed: line.planUsed,
      demand: f.demand,
      qty: line.leftover,
      endDate: line.endDate,
      endDateSource: line.endDateSource,
      reconciliationDate: reconciliationDay(firstDay, grace.days),
      planThroughWeek: line.planThroughWeek,
      planShort: line.planShort,
      leftoverState: state,
      lastChoiceDay: c.lastChoiceDay,
      grace: gs,
      noMoveDays: noMove.days,
      graceIsDefault: grace.isDefault,
      noMoveIsDefault: noMove.isDefault,
      pipo: f.pipo,
      pipoIsDefault: f.pipoIsDefault,
      daysSinceMovement: f.daysSinceMovement,
      maxPti: f.maxPti,
      maxPtiSource: f.maxPtiSource,
      maxSupplier: f.maxSupplier,
      sohPti: f.sohPti,
      sohSupplier: f.sohSupplier,
      cap,
      conditions,
      noRoomByOption: optionNoRoom,
      suggestion: suggestOption(facts),
      materialClass: f.materialClass,
      thresholds: f.thresholds,
      cancellations: [
        {
          poId: line.poId,
          poNumber: line.poNumber,
          request: poCancellationStore.forPo(line.poId) ?? null
        }
      ],
      recommendation: recommendAction({
        qty: line.leftover,
        ospo: line.open,
        conditions,
        cap,
        absorbMaxPct: f.thresholds.absorbMaxPct,
        carryMaxPct: f.thresholds.carryMaxPct
      }),
      decision: stored
        ? {
            id: stored.id,
            suggested: stored.suggested,
            chosen: stored.chosen,
            lastChoiceDay: c.lastChoiceDay,
            onHoldAtSuggestion: c.onHoldAtSuggestion,
            history: stored.history
          }
        : null,
      round: stored?.round ?? 1,
      status: standing.status,
      effective: standing.effective,
      outcome: standing.effective ? outcomeOf(standing.effective, line.leftover, cap) : null
    });
  };

  const rows = candidates
    .map(build)
    .sort(
      (a, b) =>
        a.supplierName.localeCompare(b.supplierName) ||
        a.materialCode.localeCompare(b.materialCode) ||
        a.endDate.localeCompare(b.endDate) ||
        a.poNumber.localeCompare(b.poNumber) ||
        a.lineId.localeCompare(b.lineId)
    );
  // An executed line whose quantity has left hold (FS: the call-off took it all)
  // is kept, so the panel still says what the execution created.
  const closed = poOnHoldStore
    .executions()
    // The live row of an execution is the one carrying its decision; a later
    // round on the same line must not hide the earlier one.
    .filter((e) => !rows.some((r) => r.decision?.id === e.decisionId))
    .map((e) => {
      const snap = /** @type {PoOnHoldRow} */ (/** @type {unknown} */ (e.snapshot));
      return {
        ...snap,
        key: `${snap.key}|done|${e.decisionId}`,
        closed: true,
        // BL-318 — the quantity that stayed on hold after THIS round, from the
        // run's own plan, so the row agrees with its "Stays on hold" sentence.
        // Never 0 unless nothing stayed (FS only took it all).
        qty: e.plan.stayOnHoldQty,
        decision: snap.decision
          ? {
              ...snap.decision,
              history: [
                ...snap.decision.history,
                /** @type {import('../../transitions/poOnHold').DecisionEvent} */ ({
                  kind: 'executed',
                  option: e.option,
                  at: e.at,
                  actor: e.actor
                })
              ]
            }
          : null,
        execution: {
          status: /** @type {const} */ ('executed'),
          runsOn: snap.execution.runsOn,
          plan: e.plan,
          record: {
            at: e.at,
            actor: e.actor,
            standing: e.standing,
            callOffIds: e.callOffIds
          }
        }
      };
    });
  return [...rows, ...closed];
}

/**
 * One PO line's row, or undefined when nothing is left on that line.
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {string} poLineId
 * @param {string} [nowIso]
 * @returns {PoOnHoldRow | undefined}
 */
export function poOnHoldFor(supplierId, materialCode, poLineId, nowIso = sdcClock.now()) {
  return allPoOnHold(nowIso).find(
    (r) =>
      !r.closed &&
      r.supplierId === supplierId &&
      r.materialCode === materialCode &&
      r.lineId === poLineId
  );
}
