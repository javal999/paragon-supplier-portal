// ─────────────────────────────────────────────────────────────────────────────
// CALL-OFF TRIGGER AT ROP FISIK — BL-199 (DRC-13, DRC-D12),
// SC-HUB-DA-ROP-CALLOFF-REQUIREMENTS-2026-10.
//
// On every PTI SOH update the hub compares a material's stock on hand with its
// ROP Fisik and, at or below it, drafts a call-off on the umbrella PO for the
// planner to approve [Owner F2]:
//   · BR-01   at or below ROP Fisik → a draft, through the existing draft act;
//             one open draft per material (any draft of the material blocks a
//             new one). [Owner FSR-D6, 2026-11-03, BL-261] while SOH stays at
//             or below ROP Fisik the trigger drafts again on every check
//             (`reArm: 'everyCheck'`); DRC-B37, the variant kept, re-arms only
//             once SOH is seen above ROP Fisik (`reArm: 'aboveRopFisik'`).
//   · BR-01a  the oldest blanket line with balance first (CAP-9's
//             `oldestFirst`), across every supplier holding balance; need date
//             = today + the replenishment cycle f of that supplier's area
//             (`replenishmentCycleDays` × `supplyAreaOf`, DRC-14 [Default B6]).
//   · BR-01b  [Team, 2026-10-28, F5; owner ruling 2026-10-28] quantity = the
//             supplier's minimum delivery quantity (MDQ = MOQ until the master
//             carries MDQ, [Proposed] owner 2026-10-28), rounded up the way max
//             stock rounds (local: pallet/koli; import: MOQ; `maxRule`), then
//             capped so projected stock never exceeds Max (BR-03 [Owner A7]);
//             never above a line's remaining balance, the remainder on the
//             next-oldest line (CAP-12's walk). Call-offs follow ROP Fisik, not
//             the PO delivery date. The earlier rule — Max − (SOH + released
//             not received), rounded up to the MPQ — is kept as `fillToMax`.
//             The ≤ 6 MPQ-rate continuous/batching rule is NOT a call-off rule:
//             it lives only in the OSIP level suggestion (`osipLevelSuggestion`).
//   · BR-02   what no blanket line covers is a recommendation: "Create a PR in
//             SAP for N". The hub posts nothing to SAP.
//   · BR-05   SOH is compared per material, all plants combined [Default F1];
//             every SOH record keeps its plant (DRC-D12).
//
// ROP Fisik and Max are the calculation module's (`osipRules.js`) through
// Task A's `osipRops`; this file sums them over the material's suppliers and
// never re-derives a formula.
//
// Pure: plain data in, plain data out. No clock, no store.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { BlanketBalance } from './supplyBelowDemandRules' */
/** @import { CallOff } from '../data/types' */
/** @import { CallOffLineSource } from './callOffLines' */
/** @import { DeliveryResult } from './callOffRules' */
/** @import { NeedDateGap } from './callOffNeedDate' */
/** @import { Stamped } from './osipRules' */
import { oldestFirst } from './blanketPoRules';
import { isReleased } from './callOffRules';
import { callOffLines } from './callOffLines';
import { OSIP_RULES, calculatedMaxStock, ceilingTo } from './osipRules';
/** @import { OsipRules, SupplyArea } from './osipRules' */

/** DRC-D12 — the plants a PTI SOH record names. */
/** @typedef {'J6' | 'J2'} PtiPlant */

/** DRC-D12 — the plants PTI stock sits in (eWM, MoM 5A). */
export const PTI_PLANTS = Object.freeze(/** @type {PtiPlant[]} */ (['J6', 'J2']));

/**
 * The trigger's readings, one key each with its question ID (design rule 2).
 */
export const CALL_OFF_TRIGGER_RULES = Object.freeze({
  /**
   * [Default F1] DRC-13 BR-05 — 'combined': the material's SOH summed over
   * every plant is compared with its ROP Fisik. 'perPlant' (the alternative
   * kept): each plant's SOH is compared with the material's ROP Fisik, and any
   * plant at or below it triggers. The hub holds no ROP Fisik per plant, so
   * the per-plant variant is flagged `ROP_NOT_PER_PLANT`.
   */
  plantComparison: /** @type {'combined' | 'perPlant'} */ ('combined'),
  /**
   * [Owner A7, reading] BR-03 — when rounding up to the MPQ would take
   * projected stock above Max: 'mpqMultiple' steps down to the largest MPQ
   * multiple that fits (a call-off stays a whole MPQ); 'exact' cuts the call-off
   * to exactly what fits (the literal "round up, then cap").
   */
  maxCap: /** @type {'mpqMultiple' | 'exact'} */ ('mpqMultiple'),
  /**
   * [Team, 2026-10-28, F5; owner ruling 2026-10-28] BR-01b — one call-off's
   * quantity: 'minimumDelivery' = the supplier's MDQ rounded like max stock
   * (default); 'fillToMax' = Max − (SOH + released not received), rounded up
   * to the MPQ (the earlier reading).
   */
  quantityRule: /** @type {'minimumDelivery' | 'fillToMax'} */ ('minimumDelivery'),
  /**
   * [Owner, 2026-10-28, BL-230] when the minimum delivery,
   * rounded like Max, does not fit under Max. Max is ROP Fisik rounded up to
   * the same unit, so at the trigger the room below Max is always under one
   * unit: read literally, A7 ("Max caps call-offs") and F5 ("the minimum
   * delivery, rounded like Max") never let a call-off through. 'callOff': the
   * minimum delivery is called off anyway, flagged `ABOVE_MAX` (the owner's
   * ruling; projected stock may pass Max by up to the call-off quantity, e.g.
   * RM-STEAR-7300: 1,010 + 1,400 = 2,410 against Max 1,400); 'wait': A7 wins,
   * cut per `maxCap`, and nothing is called off while not even one unit fits.
   */
  minimumDeliveryAboveMax: /** @type {'callOff' | 'wait'} */ ('callOff'),
  /**
   * [Owner FSR-D6, 2026-11-03] BL-261 — 'everyCheck' (default): while SOH
   * stays at or below ROP Fisik the trigger drafts again on every check;
   * 'aboveRopFisik' (DRC-B37, the variant kept): after a draft or PR the
   * trigger re-arms only once SOH is seen above ROP Fisik. The team confirms
   * through L-15 (PERTANYAAN F2).
   */
  reArm: /** @type {'everyCheck' | 'aboveRopFisik'} */ ('everyCheck'),
  /** [Default] MPQ = orderMultiple until the master data feed carries MPQ (wave 2 default). */
  mpqSource: /** @type {'orderMultiple'} */ ('orderMultiple'),
  /** DRC-13 — a call-off at ROP Fisik replenishes stock already needed: JIT (REQ-E09-01 BR-09). */
  callOffType: /** @type {'jit'} */ ('jit')
});

/** @typedef {typeof CALL_OFF_TRIGGER_RULES} CallOffTriggerRules */

/**
 * Design rule 5 — the question IDs behind every trigger figure: the plant rule
 * and the ROP questions still open (Max B8, B9), the MPQ default, and the
 * re-arm rule the team confirms through L-15 (F2, BL-261). B5, B6, B7 and F5
 * left on 2026-10-28 [Team; owner ruling].
 */
export const CALL_OFF_TRIGGER_QUESTIONS = Object.freeze(['F1', 'B8', 'B9', 'MPQ', 'F2']);

// ─── BR-05 — SOH against ROP Fisik ───────────────────────────────────────────

/**
 * One PTI SOH record as the trigger reads it (DRC-D12: it names its plant).
 * @typedef {{ readonly materialCode: string; readonly plant: PtiPlant; readonly ptiSoh: number }} PlantSoh
 */

/**
 * @typedef {'ROP_NOT_PER_PLANT'
 *   | 'PARTIAL_ROP'
 *   | 'NO_SUPPLY_AREA'
 *   | 'NO_MPQ'
 *   | 'NO_MDQ'
 *   | 'ROOM_BELOW_MPQ'
 *   | 'ROOM_BELOW_MIN_DELIVERY'
 *   | 'ABOVE_MAX'
 *   | 'BELOW_MIN_DELIVERY'} TriggerFlag
 */

/**
 * `soh`: the material's SOH, all plants combined (what the quantity reads).
 * `plants`: each plant's SOH, in `PTI_PLANTS` order then any other.
 * `atOrBelow`: whether the comparison under the plant rule triggers.
 * @typedef {{
 *   readonly soh: number;
 *   readonly plants: readonly { readonly plant: PtiPlant; readonly soh: number }[];
 *   readonly atOrBelow: boolean;
 *   readonly flags: readonly TriggerFlag[];
 * }} SohCheck
 */

/**
 * A plant's place in `PTI_PLANTS` order; any other plant after them.
 * @param {string} plant
 */
const rank = (plant) => {
  const i = PTI_PLANTS.indexOf(/** @type {PtiPlant} */ (plant));
  return i < 0 ? PTI_PLANTS.length : i;
};

/**
 * DRC-13 BR-05 [Default F1] — the material's SOH against its ROP Fisik.
 * @param {readonly PlantSoh[]} records  The material's SOH records.
 * @param {number} ropFisik
 * @param {CallOffTriggerRules} [rules]
 * @returns {SohCheck}
 */
export function sohCheck(records, ropFisik, rules = CALL_OFF_TRIGGER_RULES) {
  /** @type {Map<PtiPlant, number>} */
  const byPlant = new Map();
  for (const r of records) byPlant.set(r.plant, (byPlant.get(r.plant) ?? 0) + r.ptiSoh);
  const plants = [...byPlant.entries()]
    .map(([plant, soh]) => ({ plant, soh }))
    .sort(
      (a, b) => rank(a.plant) - rank(b.plant) || String(a.plant).localeCompare(String(b.plant))
    );
  const soh = plants.reduce((n, p) => n + p.soh, 0);
  if (rules.plantComparison === 'perPlant')
    return {
      soh,
      plants,
      atOrBelow: plants.some((p) => p.soh <= ropFisik),
      flags: ['ROP_NOT_PER_PLANT']
    };
  return { soh, plants, atOrBelow: soh <= ropFisik, flags: [] };
}

/**
 * One supplier's ROP Fisik and Max for the material, as `osipRops` gives them
 * (null when that figure is not available for the supplier). CLO-8 BR-03
 * (BL-482d): `minimumDelivery`, the supply area and the rounding sizes feed
 * the material's calculated max stock (`calculatedMaxStock`, osipRules).
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly ropFisik: number | null;
 *   readonly max: number | null;
 *   readonly minimumDelivery?: number | null;
 *   readonly supplyArea?: SupplyArea | null;
 *   readonly koli?: number | null;
 *   readonly moq?: number;
 *   readonly cycleStock?: number | null;
 *   readonly ropFisikBase?: number | null;
 *   readonly eventStock?: import('./eventStockSplitRules').EventStockEffect | null;
 * }} SupplierRop
 */

/**
 * The material's ROP Fisik and Max: the sum over its suppliers' figures. Each
 * supplier's figure already rests on its share of the material's consumption
 * (CAP-D11, DRC-B25), so the sum is the material's. A supplier without a
 * figure adds nothing and flags `PARTIAL_ROP`; with no figure at all the
 * material is not checked (null).
 * CLO-8 BR-03 (BL-482d) — `max` is the calculated max stock of the material in
 * one function (`calculatedMaxStock`): the sum of ROP Fisik plus the largest
 * minimum delivery once, with that supplier's rounding — NOT the sum of the
 * suppliers' own max figures.
 * @param {readonly SupplierRop[]} suppliers
 * @param {OsipRules} [rules]
 * @returns {{ readonly ropFisik: number; readonly max: number; readonly flags: readonly TriggerFlag[] } | null}
 */
export function materialRop(suppliers, rules = OSIP_RULES) {
  const held = suppliers.filter((s) => s.ropFisik !== null);
  if (held.length === 0) return null;
  const max = calculatedMaxStock(
    held.map((s) => ({
      supplierId: s.supplierId,
      // BL-482c — PTI's event stock part is left out of the calculated max.
      rop: s.ropFisikBase ?? s.ropFisik,
      minDelivery: s.minimumDelivery ?? null,
      area: s.supplyArea ?? null,
      koli: s.koli ?? null,
      moq: s.moq ?? 0,
      cycleStock: s.cycleStock ?? null
    })),
    rules
  );
  return {
    ropFisik: held.reduce((n, s) => n + /** @type {number} */ (s.ropFisik), 0),
    max: /** @type {number} */ (max),
    flags: held.length < suppliers.length ? ['PARTIAL_ROP'] : []
  };
}

// ─── BR-01b — released call-offs not yet received ────────────────────────────

/**
 * BR-01b — the material's call-offs released and not yet received: per
 * released call-off, its quantity less what goods receipts counted against it
 * (`deliveryResults`, basis 'receipt'), never below 0.
 * @param {readonly (Pick<CallOff, 'id' | 'status'> & CallOffLineSource)[]} callOffs
 * @param {readonly Pick<DeliveryResult, 'callOffId' | 'basis' | 'quantity'>[]} results
 * @param {string} materialCode
 * @returns {number}
 */
export function releasedNotReceived(callOffs, results, materialCode) {
  return callOffs
    .filter((c) => isReleased(c))
    .reduce((n, c) => {
      const qty = callOffLines(c)
        .filter((l) => l.materialCode === materialCode)
        .reduce((s, l) => s + l.quantity, 0);
      if (qty <= 0) return n;
      const received = results
        .filter((r) => r.callOffId === c.id && r.basis === 'receipt')
        .reduce((s, r) => s + (r.quantity ?? 0), 0);
      return n + Math.max(0, qty - received);
    }, 0);
}

// ─── BR-01a, BR-01b, BR-02 — the call-offs and the PR recommendation ─────────

/**
 * One blanket line the trigger may call off against: the CAP-12 balance, with
 * its supplier, that supplier's MPQ and its replenishment cycle f in days
 * (null when the supplier's area is unknown). [Team F5] `mdq`: the supplier's
 * minimum delivery quantity (null when the master has none); `roundTo`: the
 * unit max stock rounds to for that supplier (pallet/koli local, MOQ import;
 * 0 under the sheet's max rule, which does not round).
 * @typedef {BlanketBalance & {
 *   readonly supplierId: string;
 *   readonly mpq: number | null;
 *   readonly f: number | null;
 *   readonly mdq?: number | null;
 *   readonly roundTo?: number;
 * }} TriggerLine
 */

/**
 * One call-off the trigger drafts: `qty` on the line, which held `balance`.
 * `minDelivery`: the line's minimum delivery (`deliveryQuantity`), null when
 * the line has no MDQ. `belowMinDelivery` [Owner, 2026-10-28, BL-232]: the
 * call-off is under it because a line's balance ran out (this line's, or the
 * one before it, which leaves this line the remainder); it is still drafted.
 * @typedef {{
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly lineId: string;
 *   readonly supplierId: string;
 *   readonly qty: number;
 *   readonly balance: number;
 *   readonly mpq: number | null;
 *   readonly f: number | null;
 *   readonly minDelivery: number | null;
 *   readonly belowMinDelivery: boolean;
 * }} TriggerCallOff
 */

/**
 * `room`: Max − (SOH + released not received), never below 0.
 * `prQty`: BR-02 — what the blanket lines could not cover: create a PR in SAP.
 * @typedef {{
 *   readonly room: number;
 *   readonly callOffs: readonly TriggerCallOff[];
 *   readonly prQty: number;
 *   readonly flags: readonly TriggerFlag[];
 * }} TriggerAllocation
 */

/**
 * BR-01b / BR-03 — one call-off's quantity: the room rounded up to the MPQ,
 * then capped so projected stock stays within Max (`maxCap`). An MPQ of 0 or
 * none leaves the room as it is.
 * @param {number} room  What still fits below Max.
 * @param {number | null} mpq
 * @param {CallOffTriggerRules} [rules]
 * @returns {number}
 */
export function cappedQuantity(room, mpq, rules = CALL_OFF_TRIGGER_RULES) {
  if (!(room > 0)) return 0;
  const step = mpq ?? 0;
  const up = ceilingTo(room, step);
  if (up <= room) return up;
  // [Owner A7] the rounding would pass Max.
  return rules.maxCap === 'mpqMultiple' ? Math.floor(room / step) * step : room;
}

/**
 * BR-01a / BR-01b / BR-02 — the call-offs one trigger drafts, oldest blanket
 * line first across every supplier, and the PR for what no line covers, per
 * `quantityRule` [Team F5]. Under 'fillToMax' they bring projected stock up to
 * Max:
 *
 *   room  = max(0, Max − (SOH + released not received))
 *   each line, oldest first: qty = min(`cappedQuantity`(room left, line MPQ),
 *         line balance); the remainder goes to the next line (CAP-12's walk).
 *   prQty = the room left once every line's balance is used (BR-02). Room
 *         left only because it is smaller than an MPQ is not a PR: it flags
 *         `ROOM_BELOW_MPQ`.
 * @param {{
 *   readonly max: number;
 *   readonly ropFisik?: number | null;
 *   readonly soh: number;
 *   readonly openSupply: number;
 *   readonly lines: readonly TriggerLine[];
 * }} input
 * @param {CallOffTriggerRules} [rules]
 * @returns {TriggerAllocation}
 */
export function allocateCallOffs(input, rules = CALL_OFF_TRIGGER_RULES) {
  return rules.quantityRule === 'fillToMax'
    ? fillToMax(input, rules)
    : minimumDelivery(input, rules);
}

/**
 * BL-461b (CLO-2 BR-05) — the allocation's lines grouped into the drafts the
 * trigger creates: lines of one supplier become ONE call-off with several
 * lines, and a rest on another supplier stays a separate call-off. Groups keep
 * the allocation's order (the supplier's first line decides where it sits);
 * within a group the lines keep the oldest-first order the allocation gave.
 * @param {readonly TriggerCallOff[]} rows
 * @returns {{ readonly supplierId: string; readonly lines: readonly TriggerCallOff[] }[]}
 */
export function triggerDraftGroups(rows) {
  /** @type {Map<string, { supplierId: string; lines: TriggerCallOff[] }>} */
  const groups = new Map();
  for (const row of rows) {
    const g = groups.get(row.supplierId);
    if (g) g.lines.push(row);
    else groups.set(row.supplierId, { supplierId: row.supplierId, lines: [row] });
  }
  return [...groups.values()];
}

/**
 * [Team F5] one call-off's quantity on a line: its MDQ rounded up to the max
 * stock rounding unit; null when the line has no MDQ. `mdq` and `roundTo` only:
 * the calculated PTI max stock reads it too (CLO-8 BR-03).
 * @param {{ readonly mdq?: number | null; readonly roundTo?: number }} line
 * @returns {number | null}
 */
export function deliveryQuantity(line) {
  if (!(typeof line.mdq === 'number' && line.mdq > 0)) return null;
  return ceilingTo(line.mdq, line.roundTo ?? 0);
}

/**
 * [Team F5] BR-01b 'minimumDelivery' — the call-off is the minimum delivery
 * quantity of the oldest line with balance (`deliveryQuantity`), capped by
 * the room below Max (`maxCap`: whole rounding units, or exactly what fits)
 * unless `minimumDeliveryAboveMax` lets it through ([Owner BL-230]), then walked
 * over the lines oldest first; what no line covers is the PR
 * (BR-02). A line with no MDQ falls back to the room rounded to its MPQ
 * (`fillToMax`'s quantity), flagged `NO_MDQ`. No line with balance: the PR is
 * the room, as before.
 * CLO-8 BR-03 (BL-482d), owner 2026-12-29 — when stock plus open call-offs is
 * at or below ROP Fisik (`ropFisik`), the hub still drafts 1 minimum delivery,
 * also when max stock leaves no room (room 0): the minimum delivery decides
 * the size of a delivery, also above max stock.
 * @param {{
 *   readonly max: number;
 *   readonly ropFisik?: number | null;
 *   readonly soh: number;
 *   readonly openSupply: number;
 *   readonly lines: readonly TriggerLine[];
 * }} input
 * @param {CallOffTriggerRules} rules
 * @returns {TriggerAllocation}
 */
function minimumDelivery({ max, ropFisik = null, soh, openSupply, lines }, rules) {
  const room = Math.max(0, max - (soh + openSupply));
  const atOrBelowRop = typeof ropFisik === 'number' && soh + openSupply <= ropFisik;
  /** @type {TriggerFlag[]} */
  const flags = [];
  const open = [...lines].sort(oldestFirst).filter((l) => l.balance > 0);
  if (room <= 0 && !atOrBelowRop) return { room, callOffs: [], prQty: 0, flags };
  const first = open[0];
  if (!first) return { room, callOffs: [], prQty: room, flags };
  if (first.f === null) flags.push('NO_SUPPLY_AREA');
  const unit = deliveryQuantity(first);
  /** @type {number} */
  let want;
  if (unit === null) {
    flags.push('NO_MDQ');
    if (first.mpq === null) flags.push('NO_MPQ');
    want = cappedQuantity(room, first.mpq, rules);
  } else if (unit <= room) want = unit;
  else if (rules.minimumDeliveryAboveMax === 'callOff') {
    // [Owner BL-230] the minimum delivery is the smallest call-off there is.
    want = unit;
    flags.push('ABOVE_MAX');
  } else {
    // [Owner A7] the minimum delivery would pass Max.
    const step = first.roundTo && first.roundTo > 0 ? first.roundTo : (first.mpq ?? 0);
    want = rules.maxCap === 'mpqMultiple' && step > 0 ? Math.floor(room / step) * step : room;
  }
  if (want <= 0) {
    flags.push(unit === null ? 'ROOM_BELOW_MPQ' : 'ROOM_BELOW_MIN_DELIVERY');
    return { room, callOffs: [], prQty: 0, flags };
  }
  /** @type {TriggerCallOff[]} */
  const callOffs = [];
  let left = want;
  for (const line of open) {
    if (left <= 0) break;
    const qty = Math.min(left, line.balance);
    const minDelivery = deliveryQuantity(line);
    // A cut by Max under 'wait' (the first line, balance to spare) is A7's
    // reading, not a shortfall; a used-up balance, or a remainder, is.
    const short =
      minDelivery !== null && qty < minDelivery && (qty === line.balance || line !== first);
    callOffs.push({
      poId: line.poId,
      poNumber: line.poNumber,
      lineId: line.lineId,
      supplierId: line.supplierId,
      qty,
      balance: line.balance,
      mpq: line.mpq,
      f: line.f,
      minDelivery,
      belowMinDelivery: short
    });
    left -= qty;
  }
  // [Owner, 2026-10-28, BL-232] the short call-off is still drafted; the flag
  // lets the planner check with the supplier before releasing it.
  if (callOffs.some((c) => c.belowMinDelivery)) flags.push('BELOW_MIN_DELIVERY');
  return { room, callOffs, prQty: left, flags };
}

/**
 * BR-01b 'fillToMax' (the earlier reading) — see `allocateCallOffs`.
 * @param {{
 *   readonly max: number;
 *   readonly soh: number;
 *   readonly openSupply: number;
 *   readonly lines: readonly TriggerLine[];
 * }} input
 * @param {CallOffTriggerRules} rules
 * @returns {TriggerAllocation}
 */
function fillToMax({ max, soh, openSupply, lines }, rules) {
  const room = Math.max(0, max - (soh + openSupply));
  /** @type {TriggerFlag[]} */
  const flags = [];
  /** @type {TriggerCallOff[]} */
  const callOffs = [];
  let left = room;
  let stoppedByMpq = false;
  for (const line of [...lines].sort(oldestFirst)) {
    if (left <= 0) break;
    if (line.balance <= 0) continue;
    if (line.mpq === null && !flags.includes('NO_MPQ')) flags.push('NO_MPQ');
    if (line.f === null && !flags.includes('NO_SUPPLY_AREA')) flags.push('NO_SUPPLY_AREA');
    const want = cappedQuantity(left, line.mpq, rules);
    if (want <= 0) {
      // The room left is smaller than this line's MPQ: no whole MPQ fits.
      stoppedByMpq = true;
      break;
    }
    const qty = Math.min(want, line.balance);
    callOffs.push({
      poId: line.poId,
      poNumber: line.poNumber,
      lineId: line.lineId,
      supplierId: line.supplierId,
      qty,
      balance: line.balance,
      mpq: line.mpq,
      f: line.f,
      minDelivery: deliveryQuantity(line),
      belowMinDelivery: false
    });
    left -= qty;
    if (qty < line.balance && left > 0) {
      // Rounding stopped short of the room on a line that still has balance.
      stoppedByMpq = true;
      break;
    }
  }
  if (stoppedByMpq && left > 0) flags.push('ROOM_BELOW_MPQ');
  return { room, callOffs, prQty: stoppedByMpq ? 0 : left, flags };
}

// ─── BR-01 — one open draft per material, and the trigger's ledger ───────────

/**
 * What one SOH update did for a material:
 *   noRop       — no ROP Fisik for the material: not checked.
 *   above       — SOH above ROP Fisik: the trigger re-arms.
 *   pending     — at or below, but a draft call-off of the material is open.
 *   waiting     — at or below, but this drop already had its draft (dismissed
 *                 or released): waits for SOH to rise above ROP Fisik again.
 *   covered     — at or below, but released call-offs already fill up to Max.
 *   belowMpq    — at or below, room left but less than an MPQ.
 *   drafted     — drafts created (and a PR recommendation when `prQty` > 0).
 *   noNeedDate  — a call-off is needed, but no PO line has a need date: no draft,
 *                 a message per line (BL-487) and any PR recommendation.
 *   prRecommended — no blanket balance at all: only the PR recommendation.
 * @typedef {'noRop' | 'above' | 'pending' | 'waiting' | 'covered' | 'belowMpq' | 'drafted' | 'noNeedDate' | 'prRecommended'} TriggerState
 */

/**
 * The figures behind a trigger row, stored with their inputs and
 * `RULES_VERSION` (DRC-D16). `quantity`: on the ledger, the total drafted; on
 * a draft call-off, that call-off's own. `demandPerDay` / `leadTimeDays`: the
 * material's ROP Fisik demand (summed over its suppliers) and its longest
 * supplier lead time, which rate the PR recommendation's Home task (SC-01).
 * `minDelivery`: on a draft call-off only, its line's minimum delivery
 * (BL-232); a draft carries `BELOW_MIN_DELIVERY` only when it is itself short.
 * @typedef {{
 *   readonly soh: number;
 *   readonly plants: readonly { readonly plant: PtiPlant; readonly soh: number }[];
 *   readonly ropFisik: number | null;
 *   readonly max: number | null;
 *   readonly maxSource?: 'entered' | 'calculated';
 *   readonly openSupply: number;
 *   readonly room: number;
 *   readonly quantity: number;
 *   readonly prQty: number;
 *   readonly demandPerDay: number | null;
 *   readonly leadTimeDays: number | null;
 *   readonly minDelivery?: number | null;
 *   readonly eventStock?: readonly EventStockTriggerPart[];
 *   readonly flags: readonly TriggerFlag[];
 * }} TriggerFigures
 */

/**
 * BL-482c — PTI's event stock part inside a trigger's ROP Fisik, per supplier
 * and kind of event, stored with the figure of its own moment.
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly kind: import('./eventStockSplitRules').EventStockEventKind;
 *   readonly pti: number;
 * }} EventStockTriggerPart
 */

/**
 * BL-487 — a PO line the check would have drafted on, but no need date could be
 * calculated for it, so no draft exists. `callOffIdsAtCheck`: the call-offs on
 * that line at the check; a call-off has no creation date, so a later one is
 * known by its absence here.
 * @typedef {{
 *   readonly poId: string;
 *   readonly poNumber: string;
 *   readonly lineId: string;
 *   readonly supplierId: string;
 *   readonly quantity: number;
 *   readonly reason: NeedDateGap;
 *   readonly callOffIdsAtCheck: readonly string[];
 * }} UndraftedLine
 */

/**
 * One row of the trigger ledger: what one SOH update did for one material.
 * `armed`: whether the next drop may draft. Under `reArm: 'everyCheck'`
 * (FSR-D6) it is true after a draft or a PR recommendation too; under
 * 'aboveRopFisik' (DRC-B37) it is false until SOH is seen above ROP Fisik.
 * `undrafted` (BL-487): the lines left without a draft for want of a need date.
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly observedAt: string;
 *   readonly sohSeq: number;
 *   readonly state: TriggerState;
 *   readonly armed: boolean;
 *   readonly callOffIds: readonly string[];
 *   readonly prQty: number;
 *   readonly figures: Stamped<TriggerFigures>;
 *   readonly undrafted?: readonly UndraftedLine[];
 * }} TriggerRow
 */

/**
 * `ropAvailable`: the material has a ROP Fisik.
 * `pendingDraft`: a call-off of the material is in Draft (any origin).
 * `allocation`: what drafting would do now (read only when it drafts).
 * `datedCallOffs` (BL-487): how many of the allocation's call-offs have a need
 * date. Omitted, all of them do.
 * @typedef {{
 *   readonly ropAvailable: boolean;
 *   readonly atOrBelow: boolean;
 *   readonly pendingDraft: boolean;
 *   readonly allocation: TriggerAllocation;
 *   readonly datedCallOffs?: number;
 * }} TriggerStepInput
 */

/**
 * DRC-13 BR-01 / BR-02 — what an SOH update does, given the material's last
 * ledger row: the state, whether the trigger stays armed, and whether it
 * drafts (`draft`) or recommends a PR (`prQty`).
 * A material with no earlier row is armed: its first update may draft. A
 * pending draft of the material blocks a new one under both re-arm variants
 * (BR-01, one open draft). `reArm` (BL-261): 'everyCheck' [Owner FSR-D6]
 * keeps the trigger armed after a draft or a PR recommendation, so a still-low
 * SOH drafts again on the next check and `waiting` is never produced;
 * 'aboveRopFisik' (DRC-B37) disarms it until an `above` row.
 * BL-487 [Owner, 2026-12-29]: when no line has a need date nothing is drafted;
 * the state is `noNeedDate`, and the trigger is not used up.
 * @param {Pick<TriggerRow, 'armed'> | undefined} prev
 * @param {TriggerStepInput} input
 * @param {CallOffTriggerRules} [rules]
 * @returns {{ readonly state: TriggerState; readonly armed: boolean; readonly draft: boolean; readonly prQty: number }}
 */
export function triggerStep(
  prev,
  { ropAvailable, atOrBelow, pendingDraft, allocation, datedCallOffs = allocation.callOffs.length },
  rules = CALL_OFF_TRIGGER_RULES
) {
  const everyCheck = rules.reArm === 'everyCheck';
  const armed = everyCheck || (prev?.armed ?? true);
  if (!ropAvailable) return { state: 'noRop', armed, draft: false, prQty: 0 };
  if (!atOrBelow) return { state: 'above', armed: true, draft: false, prQty: 0 };
  if (pendingDraft) return { state: 'pending', armed, draft: false, prQty: 0 };
  if (!armed) return { state: 'waiting', armed, draft: false, prQty: 0 };
  // CLO-8 BR-03 (BL-482d) — a call-off can be drafted with room 0 (at or below
  // ROP Fisik and max stock leaves no room), so the call-offs are read first.
  if (allocation.callOffs.length > 0 && datedCallOffs === 0)
    return { state: 'noNeedDate', armed, draft: false, prQty: allocation.prQty };
  if (allocation.callOffs.length > 0)
    return { state: 'drafted', armed: everyCheck, draft: true, prQty: allocation.prQty };
  if (allocation.room <= 0) return { state: 'covered', armed, draft: false, prQty: 0 };
  if (allocation.prQty > 0)
    return { state: 'prRecommended', armed: everyCheck, draft: false, prQty: allocation.prQty };
  return { state: 'belowMpq', armed, draft: false, prQty: 0 };
}

/**
 * An open "Create a PR in SAP" recommendation (BR-02).
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly prQty: number;
 *   readonly recommendedAt: string;
 *   readonly figures: Stamped<TriggerFigures>;
 * }} PrRecommendation
 */

/**
 * U-04 (BL-252) — a material's last trigger check: the ledger's last row for it.
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly observedAt: string;
 *   readonly state: TriggerState;
 * }} TriggerLastCheck
 */

/**
 * The open PR recommendations, with the trigger's last check per material
 * (U-04, BL-252), so an empty list can say whether the trigger has run, and
 * the PO lines left without a draft for want of a need date (BL-487).
 * @typedef {{
 *   readonly items: PrRecommendationView[];
 *   readonly lastChecks: readonly TriggerLastCheck[];
 *   readonly noNeedDate: readonly NoNeedDateView[];
 *   readonly cursor?: string | null;
 *   readonly total?: number;
 * }} RopFisikPrPage
 */

/**
 * An open PR recommendation as PTI reads it, with the material's label and unit.
 * @typedef {PrRecommendation & { readonly materialLabel: string; readonly uom: string }} PrRecommendationView
 */

/**
 * DRC-13 BR-02 — the open PR recommendations: per material, the latest row
 * that recommended one, until SOH is seen above ROP Fisik again (an `above`
 * row) or a later drop drafts without needing one.
 * @param {readonly TriggerRow[]} ledger  Oldest first.
 * @returns {PrRecommendation[]}
 */
export function openPrRecommendations(ledger) {
  /** @type {Map<string, TriggerRow | null>} */
  const open = new Map();
  for (const row of ledger) {
    if (row.prQty > 0) open.set(row.materialCode, row);
    else if (row.state === 'above' || row.state === 'drafted') open.set(row.materialCode, null);
  }
  return [...open.values()]
    .filter(/** @returns {r is TriggerRow} */ (r) => r !== null)
    .map((r) => ({
      materialCode: r.materialCode,
      prQty: r.prQty,
      recommendedAt: r.observedAt,
      figures: r.figures
    }))
    .sort((a, b) => a.materialCode.localeCompare(b.materialCode));
}

/**
 * BL-487 — an open "no draft, enter a need date" message, one per PO line.
 * @typedef {UndraftedLine & { readonly materialCode: string }} NoNeedDateLine
 */

/**
 * That message as PTI reads it, with the supplier's name and the unit.
 * @typedef {NoNeedDateLine & { readonly supplierName: string; readonly uom: string }} NoNeedDateView
 */

/**
 * The states whose check looked at the PO lines, so its list of undrafted lines
 * replaces the material's earlier one.
 * @type {readonly TriggerState[]}
 */
const LINES_CHECKED = ['drafted', 'noNeedDate', 'prRecommended', 'belowMpq'];

/**
 * BL-487 [Owner, 2026-12-29] — the open messages: the lines the latest check
 * that looked at the PO lines left without a draft. They close when SOH is seen
 * above ROP Fisik (`above`), when released call-offs cover the need
 * (`covered`), when a later check drafts the line, or when a call-off exists on
 * the line that was not there at the check.
 * @param {readonly TriggerRow[]} ledger  Oldest first.
 * @param {readonly (Pick<CallOff, 'id'> & CallOffLineSource)[]} callOffs
 * @returns {NoNeedDateLine[]}
 */
export function openNoNeedDateLines(ledger, callOffs) {
  /** @type {Map<string, readonly UndraftedLine[]>} */
  const open = new Map();
  for (const row of ledger) {
    if (LINES_CHECKED.includes(row.state)) open.set(row.materialCode, row.undrafted ?? []);
    else if (row.state === 'above' || row.state === 'covered') open.delete(row.materialCode);
  }
  return [...open]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([materialCode, lines]) => lines.map((l) => ({ ...l, materialCode })))
    .filter(
      (l) =>
        !callOffs.some((c) =>
          callOffLines(c).some(
            (ln) => ln.poLineId === l.lineId && !l.callOffIdsAtCheck.includes(c.id)
          )
        )
    );
}
