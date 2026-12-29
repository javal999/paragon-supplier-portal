// ────────────────────────────────────────────────────────────────────────────
// PO ON HOLD — PEX-7 (BL-270, BL-272) and PEX-8 (BL-271): the read model over
// the mock stores. Hands the figures to the pure rules (`transitions/poOnHold`)
// and merges the stored first day and decision. Nothing computed here is stored
// except the first day a quantity appeared (`poOnHoldStore.observe`).
//
//   · OSPO        — the open PO quantity not yet called off: the balance of the
//                   pair's blanket lines, as the DA page reads it.
//   · DA          — the figure in force per horizon week (`allDemandAnticipation`),
//                   less the call-offs released for that week.
//   · grace, noMove — `t_osipparam_set` rows `grace|<supplier>|<material>` and
//                   `noMove|<supplier>|<material>`; 14 days when none is set.
//
// Facts the hub does not hold are passed as null, never invented, and the row
// says so: the PIPO flag (`pipo`), Max PTI (`maxPti`), and a stock movement
// record (`daysSinceMovement`, read from the PTI stock records' update time).
// ────────────────────────────────────────────────────────────────────────────

/** @import { DecisionStatus, DecisionEvent, GraceState, Outcome, PoOnHoldOption } from '../../transitions/poOnHold' */
import { materialEntry, sdcClock } from '../../sdc';
import { allDemandAnticipation } from './demandAnticipationReadModel';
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
import { mondayOf, dayOf } from '../../transitions/inventoryRules';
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
  decisionStanding,
  fgCap,
  graceState,
  workingDaysBetween,
  optionConditions,
  outcomeOf,
  poOnHoldQty,
  suggestOption
} from '../../transitions/poOnHold';

/**
 * `decision`:  The planner's suggestion and the supplier's choice for this episode; null before a suggestion.
 * `effective`:  The option that stands (PEX-8 BR-01, BR-06); null while the supplier may still choose.
 * `outcome`:  What the end of the grace period does with the quantity under `effective`.
 * `pipo`, `daysSinceMovement`:  Null where the hub holds no such fact.
 * `maxPti`:  BL-482d (CLO-8 BR-03) — PTI's max stock of the MATERIAL in force: the entered
 *   value, else the calculated value (`ptiMaxStockReadModel`); null when neither exists.
 *   `maxPtiSource` says which ('entered' | 'calculated').
 * `cap`:  [Proposed] The FG cap (PEX-8 BR-03) an FG round has left: the formula's figure less what earlier rounds absorbed for the MATERIAL (the room is shared by its suppliers), never below 0. Null when the formula cannot be computed.
 * `noRoomByOption`:  BL-323 — the room each option has left before the planner sends a round: the plan that option would run, judged by the one `planHasNoRoom` predicate, so the picker's line before the send and the preview's line after it cannot disagree. Derived at read; the page renders it.
 * `execution`:  PEX-8 BR-02/BR-05 — the end of the grace period: `scheduled` (grace running), `due`, `blocked` (a fact is missing, see `plan.blocked`) or `executed`. `plan` is the read-only preview (what it would do now, or what it did); `record` is the ledger row once it ran.
 * `closed`:  True for a line that left hold after its execution: kept so the panel still says what was created. On a closed row `qty` is the quantity that stayed on hold after that round (BL-318), not the current hold.
 *
 * @typedef {{
 *   readonly key: string;
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly materialLabel: string;
 *   readonly uom: string;
 *   readonly ospo: number;
 *   readonly daNotCalledOff: number;
 *   readonly demand: number;
 *   readonly qty: number;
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
 * The PO On Hold figures of EVERY supplier × material pair the hub knows, held
 * or not, with no store write. `allPoOnHold` renders the held ones, and
 * `allPoOnHoldFigures` hands every pair to the feedstock reconcile (PSC-6 BR-03).
 * @param {string} nowIso
 */
function pairFigureData(nowIso) {
  const day = nowIso.slice(0, 10);
  const pos = purchaseOrderStore.all();
  const callOffs = callOffStore.all();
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
  for (const [key, da] of pairs) {
    const [supplierId, materialCode] = key.split('|');
    const lines = blanketBalances(
      pos,
      callOffs,
      supplierId,
      materialCode,
      goodsReceiptStore.all()
    ).map((l) => ({
      poId: l.poId,
      poNumber: l.poNumber,
      lineId: l.lineId,
      balance: Math.max(0, l.balance - (absorbedOnLine.get(l.lineId) ?? 0))
    }));
    const ospo = lines.reduce((n, l) => n + l.balance, 0);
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
    const qty = poOnHoldQty({ ospo, daNotCalledOff: notCalled });
    // What a spread has room for: each week's DA less every call-off released for it.
    const roomWeeks = weeks.map((w) => ({
      ...w,
      calledOff: released.get(`${supplierId}|${materialCode}|${w.week}`) ?? 0
    }));
    figures.push({
      key,
      supplierId,
      materialCode,
      ospo,
      notCalled,
      qty,
      weeks,
      roomWeeks,
      lines
    });
  }
  return { day, figures, pos, absorbedOnMaterial };
}

/**
 * PSC-6 BR-03 — every pair's DA picture and PO On Hold quantity, held or not:
 * the feedstock reconcile's "DA", "DA not yet called off", "In grace", "PO On
 * Hold" and "Total OSPO" columns read them. Reading records the first day of a
 * newly appeared quantity — and drops the days of pairs no longer on hold —
 * exactly as `allPoOnHold` does.
 * @param {string} [nowIso]
 * @returns {{
 *   readonly key: string;
 *   readonly supplierId: string;
 *   readonly materialCode: string;
 *   readonly ospo: number;
 *   readonly daNotCalledOff: number;
 *   readonly demand: number;
 *   readonly qty: number;
 *   readonly grace: GraceState;
 *   readonly graceIsDefault: boolean;
 * }[]}
 */
export function allPoOnHoldFigures(nowIso = sdcClock.now()) {
  const { day, figures } = pairFigureData(nowIso);
  const firstDays = poOnHoldStore.observe(
    figures.filter((f) => f.qty > 0).map((f) => f.key),
    day
  );
  return figures.map((f) => {
    const grace = settingOf('grace', f.supplierId, f.materialCode);
    return {
      key: f.key,
      supplierId: f.supplierId,
      materialCode: f.materialCode,
      ospo: f.ospo,
      daNotCalledOff: f.notCalled,
      demand: f.weeks.reduce((n, w) => n + w.da, 0),
      qty: f.qty,
      grace: graceState(day, firstDays.get(f.key) ?? day, grace.days),
      graceIsDefault: grace.isDefault
    };
  });
}

/**
 * Every supplier × material with a PO On Hold quantity above 0, on the hub's
 * current day. Reading records the first day of a newly appeared quantity.
 * @param {string} [nowIso]
 * @returns {PoOnHoldRow[]}
 */
export function allPoOnHold(nowIso = sdcClock.now()) {
  const { day, figures, pos, absorbedOnMaterial } = pairFigureData(nowIso);
  const positions = allPositions(nowIso);
  const pti = ptiStockStore.combined();
  const held = figures.filter((f) => f.qty > 0);
  const firstDays = poOnHoldStore.observe(
    held.map((f) => f.key),
    day
  );
  // CLO-8 BR-03 (BL-482d) — PTI's max stock of each material as every reader
  // reads it: the entered value in force, else the calculated value.
  const ptiMaxValues = ptiMaxStockValues(nowIso);

  // CLO-8 BR-03 (BL-482d) — the room under PTI's max stock is ONE per material,
  // shared by its suppliers: what the hub already absorbed for one supplier
  // counts for the others. When two POs of one material take the room at the
  // same time, the PO with the earliest end date takes it first ([Proposed]).
  /** @param {readonly { readonly poId: string }[]} lines @returns {string} */
  const poEndOf = (lines) => {
    let end = '';
    for (const l of lines) {
      const po = purchaseOrderStore.get(l.poId);
      if (!po) continue;
      const d = dayOf(po.confirmedDeliveryDate || po.requestedDeliveryDate || po.orderDate);
      if (end === '' || d < end) end = d;
    }
    return end;
  };
  /** @type {Map<string, number | null>} key → the cap left */
  const capByKey = new Map();
  /** @type {Map<string, { f: (typeof held)[number]; capByFormula: number | null; standingEffective: string | null; ran: boolean; poEnd: string }[]>} */
  const byMaterial = new Map();
  for (const f of held) {
    const firstDay = firstDays.get(f.key) ?? day;
    const gs = graceState(day, firstDay, settingOf('grace', f.supplierId, f.materialCode).days);
    const stored = poOnHoldStore
      .all()
      .filter(
        (d) =>
          d.supplierId === f.supplierId &&
          d.materialCode === f.materialCode &&
          d.firstDay === firstDay
      )
      .slice(-1)[0];
    const standing = decisionStanding({
      suggested: stored?.suggested ?? null,
      chosen: stored?.chosen ?? null,
      graceEnded: gs.ended
    });
    const ran = stored ? poOnHoldStore.executionOf(stored.id) : undefined;
    const capByFormula = fgCap({
      maxPti: ptiMaxValues.get(f.materialCode)?.value ?? null,
      maxSupplier: maxStockFor(f.supplierId, f.materialCode),
      sohSupplier:
        positions.find((p) => p.supplierId === f.supplierId && p.materialCode === f.materialCode)
          ?.supplierSoh ?? null,
      sohPti: pti.find((r) => r.materialCode === f.materialCode)?.ptiSoh ?? null
    });
    const list = byMaterial.get(f.materialCode) ?? [];
    list.push({
      f,
      capByFormula,
      standingEffective: standing.effective,
      ran: ran !== undefined,
      poEnd: poEndOf(f.lines)
    });
    byMaterial.set(f.materialCode, list);
  }
  for (const [materialCode, list] of byMaterial) {
    const ordered = [...list].sort(
      (a, b) => a.poEnd.localeCompare(b.poEnd) || a.f.supplierId.localeCompare(b.f.supplierId)
    );
    let used = absorbedOnMaterial.get(materialCode) ?? 0;
    for (const item of ordered) {
      const cap = item.capByFormula === null ? null : Math.max(0, item.capByFormula - used);
      capByKey.set(item.f.key, cap);
      // A standing FG decision that has not run yet claims its room, earliest
      // PO end date first, so a later-ending PO of the material sees less room.
      if (cap !== null && !item.ran && item.standingEffective === 'fg')
        used += Math.min(item.f.qty, cap);
    }
  }

  const live = held
    .map((f) => {
      const entry = materialEntry(f.materialCode);
      const grace = settingOf('grace', f.supplierId, f.materialCode);
      const noMove = settingOf('noMove', f.supplierId, f.materialCode);
      const firstDay = firstDays.get(f.key) ?? day;
      const gs = graceState(day, firstDay, grace.days);
      const demand = f.weeks.reduce((n, w) => n + w.da, 0);
      // PEX-7 BR-03 [Proposed]: a goods receipt posted or goods issue recorded
      // on the material in the last N working days. Not a balance change.
      const lastMove = lastMovementDay({
        receiptDays: goodsReceiptStore
          .all()
          .filter((g) => POSTED_RECEIPT_STATUSES.includes(g.status))
          .filter((g) =>
            pos.some(
              (po) =>
                po.poNumber === g.poNumber &&
                po.lineItems.some((l) => l.materialCode === f.materialCode)
            )
          )
          .map((g) => g.receivedDate),
        consumptionWeeks: consumptionStore
          .all()
          .filter((c) => c.materialCode === f.materialCode && c.qty > 0)
          .map((c) => c.week),
        today: day
      });
      const daysSinceMovement = lastMove === null ? null : workingDaysBetween(lastMove, day);
      const sohPti = pti.find((r) => r.materialCode === f.materialCode)?.ptiSoh ?? null;
      const sohSupplier =
        positions.find((p) => p.supplierId === f.supplierId && p.materialCode === f.materialCode)
          ?.supplierSoh ?? null;
      const maxSupplier = maxStockFor(f.supplierId, f.materialCode);
      // PIPO flag per material (default no) in `t_osipparam_set` [Proposed].
      const pipoSet = osipParamStore.valueOf(
        osipParamKey('pipo', { materialCode: f.materialCode })
      );
      const pipo = typeof pipoSet === 'boolean' ? pipoSet : false;
      // BL-482d (CLO-8 BR-03) — PTI's max stock of the MATERIAL: the entered
      // value in force, else the calculated value (marked calculated).
      const ptiMaxValue = ptiMaxValues.get(f.materialCode);
      const maxPti = ptiMaxValue?.value ?? null;
      const maxPtiSource = ptiMaxValue?.source ?? /** @type {const} */ ('calculated');
      // [Proposed] the cap an FG round has LEFT: what earlier rounds absorbed for
      // the material counts against it (its suppliers share the room, earliest
      // PO end date first), the way their call-offs count against a week's room.
      // The hub posts no stock for an absorption, so the SOH figures above do
      // not show it. Null stays null: nothing is guessed.
      const cap = capByKey.get(f.key) ?? null;
      // PEX-12 [Proposed] — read-only recommended action from the class thresholds.
      const materialClass = entry?.materialGroup ?? null;
      const thresholdOf = (/** @type {'autoAbsorbMaxPct' | 'autoCarryMaxPct'} */ param) => {
        const v = materialClass
          ? osipParamStore.valueOf(osipParamKey(param, { materialClass }))
          : null;
        return typeof v === 'number' ? v : null;
      };
      const facts = {
        pipo,
        demand,
        daysSinceMovement,
        noMoveDays: noMove.days,
        capKnown: cap !== null
      };
      const stored = poOnHoldStore
        .all()
        .filter(
          (d) =>
            d.supplierId === f.supplierId &&
            d.materialCode === f.materialCode &&
            d.firstDay === firstDay
        )
        .slice(-1)[0];
      const standing = decisionStanding({
        suggested: stored?.suggested ?? null,
        chosen: stored?.chosen ?? null,
        graceEnded: gs.ended
      });
      // PEX-8 BR-02/BR-05 — the end of the grace period. The plan is what it
      // would do now (the planner's read-only preview), or what it did.
      const leadTimeDays = withLeadTime(
        /** @type {{ supplierId: string; materialCode: string; leadTimeDays?: number }} */ ({
          supplierId: f.supplierId,
          materialCode: f.materialCode
        })
      ).leadTimeDays;
      const previewOption = standing.effective ?? stored?.suggested ?? null;
      const ran = stored ? poOnHoldStore.executionOf(stored.id) : undefined;
      const plan =
        ran?.plan ??
        (previewOption
          ? planExecution({
              option: previewOption,
              qty: f.qty,
              cap,
              graceEndDay: gs.dueDay,
              leadTimeDays,
              lines: f.lines,
              weeks: f.roomWeeks
            })
          : null);
      // BL-323 — the room each option has left, before the planner sends a
      // round: planExecution + planHasNoRoom on this row's own figures, the
      // same pair the preview and the executed rows use.
      const optionNoRoom = noRoomByOption({
        qty: f.qty,
        cap,
        graceEndDay: gs.dueDay,
        leadTimeDays,
        lines: f.lines,
        weeks: f.roomWeeks
      });
      const execution = {
        status: executionStanding({
          executed: ran !== undefined,
          graceEnded: gs.ended && standing.effective !== null,
          blocked: plan?.blocked ?? null
        }),
        runsOn: gs.dueDay,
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
        key: f.key,
        supplierId: f.supplierId,
        supplierName: supplierNameOf(f.supplierId),
        materialCode: f.materialCode,
        materialLabel: entry?.label ?? f.materialCode,
        uom: entry?.canonicalUom ?? '',
        ospo: f.ospo,
        daNotCalledOff: f.notCalled,
        demand,
        qty: f.qty,
        grace: gs,
        noMoveDays: noMove.days,
        graceIsDefault: grace.isDefault,
        noMoveIsDefault: noMove.isDefault,
        pipo,
        pipoIsDefault: typeof pipoSet !== 'boolean',
        daysSinceMovement,
        maxPti,
        maxPtiSource,
        maxSupplier,
        sohPti,
        sohSupplier,
        cap,
        conditions: optionConditions(facts),
        noRoomByOption: optionNoRoom,
        suggestion: suggestOption(facts),
        materialClass,
        thresholds: {
          absorbMaxPct: thresholdOf('autoAbsorbMaxPct'),
          carryMaxPct: thresholdOf('autoCarryMaxPct')
        },
        // PEX-12 [Proposed] — the POs behind the line, each with its cancellation request, if any.
        cancellations: [...new Map(f.lines.map((l) => [l.poId, l.poNumber]))].map(
          ([poId, poNumber]) => ({
            poId,
            poNumber,
            request: poCancellationStore.forPo(poId) ?? null
          })
        ),
        recommendation: recommendAction({
          qty: f.qty,
          ospo: f.ospo,
          conditions: optionConditions(facts),
          cap,
          absorbMaxPct: thresholdOf('autoAbsorbMaxPct'),
          carryMaxPct: thresholdOf('autoCarryMaxPct')
        }),
        decision: stored
          ? {
              id: stored.id,
              suggested: stored.suggested,
              chosen: stored.chosen,
              history: stored.history
            }
          : null,
        round: stored?.round ?? 1,
        status: standing.status,
        effective: standing.effective,
        outcome: standing.effective ? outcomeOf(standing.effective, f.qty, cap) : null
      });
    })
    .sort(
      (a, b) =>
        a.supplierName.localeCompare(b.supplierName) || a.materialCode.localeCompare(b.materialCode)
    );
  // An executed line whose quantity has left hold (FS: the call-off took it all)
  // is kept, so the panel still says what the execution created.
  const closed = poOnHoldStore
    .executions()
    // The live row of an execution is the one carrying its decision; a later
    // round on the same line (same start day when the grace period is 0) must
    // not hide the earlier one.
    .filter((e) => !live.some((r) => r.decision?.id === e.decisionId))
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
  return [...live, ...closed];
}

/**
 * One pair's line, or undefined when nothing is on hold for it.
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {string} [nowIso]
 * @returns {PoOnHoldRow | undefined}
 */
export function poOnHoldFor(supplierId, materialCode, nowIso = sdcClock.now()) {
  return allPoOnHold(nowIso).find(
    (r) => !r.closed && r.supplierId === supplierId && r.materialCode === materialCode
  );
}
