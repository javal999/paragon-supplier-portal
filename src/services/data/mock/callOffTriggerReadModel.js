// ────────────────────────────────────────────────────────────────────────────
// BL-199 (DRC-13, DRC-D12) — the call-off trigger at ROP Fisik, against the
// hub's stores.
//
// ONE place gathers what the pure rules (`callOffTriggerRules`) read:
//   · PTI SOH per plant — `ptiStockStore`, the hub's stock records until the
//     eWM feed is connected (BR-04 [Owner F2]);
//   · ROP Fisik and Max per supplier — Task A's `osipRops` over wave 2's
//     `osipSafety`, at the level in force and the NPD rule in force, exactly as
//     `systemRopSuppliers` reads them; summed per material (`materialRop`);
//   · the blanket lines with balance — CAP-12's `blanketBalances` per supplier,
//     each with that supplier's MPQ (orderMultiple, the wave 2 default), its
//     replenishment cycle f (its own, else by supply area; DRC-14, Team B6),
//     and [Team F5] its minimum delivery quantity (MDQ = MOQ) with the unit
//     max stock rounds to (`maxRoundingUnit`);
//   · released call-offs not yet received — the call-off store against the
//     goods receipts (`deliveryResults`).
//
// `observeCallOffTriggers` runs the check for every material whose SOH record
// changed since the last check (BR-04: "the check runs on every PTI SOH
// update"). It runs around every command, the `observeNpdTags` precedent, and
// on the eWM refresh seam (`applyPtiStockRefresh`, MockCommandService). It
// creates drafts through the call-off target's own creation — the existing
// draft act — passed in as `createDraft`, so no second way to make a call-off
// exists. Nothing reaches SAP or a supplier: a draft waits for the planner
// [Owner F2], and a PR recommendation is a recommendation.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CallOff, CallOffType } from '../types' */
/** @import { NeedDateGap } from '../../transitions/callOffNeedDate' */
/** @import { NoNeedDateView, UndraftedLine } from '../../transitions/callOffTriggerRules' */
/** @import { CallOffTriggerRules, PrRecommendationView, SupplierRop, TriggerCallOff, TriggerFigures, TriggerLine, TriggerRow } from '../../transitions/callOffTriggerRules' */
/** @import { Stamped } from '../../transitions/osipRules' */
/** @import { TriggerLastCheck } from '../../transitions/callOffTriggerRules' */
import { mockSuppliers } from '@data/mockSuppliers';
import { MATERIAL_MASTER, sdcClock } from '../../sdc';
import { dayOf } from '../../engine/dates';
import { RULES_VERSION, maxRoundingUnit, stamp, supplyAreaOf } from '../../transitions/osipRules';
import { cycleDaysOf } from '../../transitions/osipParams';
import { OSIP_ROP_READ } from '../../transitions/osipRopRules';
import { deliveryResults, isLineOpen, receiptEvents } from '../../transitions/callOffRules';
import { callOffLines } from '../../transitions/callOffLines';
import {
  defaultCallOffNeedDate,
  incomingCallOffDeliveries,
  needDateGap,
  supplierRopInputs
} from '../../transitions/callOffNeedDate';
import { blanketBalances } from '../../transitions/supplyBelowDemandRules';
import { poRefusesCallOffs } from '../../transitions/poDeliveryRoute';
import {
  CALL_OFF_TRIGGER_RULES,
  allocateCallOffs,
  materialRop,
  openNoNeedDateLines,
  openPrRecommendations,
  releasedNotReceived,
  sohCheck,
  triggerDraftGroups,
  triggerStep
} from '../../transitions/callOffTriggerRules';
import { osipSafetyInputs } from './osipSafetyReadModel';
import { osipRopInputs } from './osipRopReadModel';
import { ptiMaxStockValues } from './ptiMaxStockReadModel';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { asnStore } from './stores/asnStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';

/**
 * One line of a draft the trigger makes (BL-461b — a call-off can hold lines
 * from several POs of one supplier).
 * @typedef {{
 *   readonly poId: string;
 *   readonly poLineId: string;
 *   readonly quantity: number;
 * }} TriggerDraftLine
 */

/**
 * What the draft act is handed: the `t_calloff_draft` fields, the origin and
 * the stamped figures behind the draft. BL-461b — `lines` carries every PO line
 * of the draft (1 or more), the single fields are the first line's and the sum.
 * @typedef {{
 *   readonly poId: string;
 *   readonly poLineId: string;
 *   readonly quantity: number;
 *   readonly lines: readonly TriggerDraftLine[];
 *   readonly needDate: string;
 *   readonly type: CallOffType;
 *   readonly origin: 'ropFisik';
 *   readonly trigger: Stamped<TriggerFigures>;
 * }} TriggerDraftPayload
 */

/** @typedef {(payload: TriggerDraftPayload) => { entityId: string }} CreateTriggerDraft */

/**
 * One draft's own figures: its quantity (the sum of its lines) and minimum
 * delivery, and `BELOW_MIN_DELIVERY` when any of its lines is short (BL-232).
 * @param {TriggerFigures} figures
 * @param {{ readonly qty: number; readonly minDelivery: number | null; readonly belowMinDelivery: boolean }} c
 * @returns {TriggerFigures}
 */
function draftFigures(figures, c) {
  const flags = figures.flags.filter((f) => f !== 'BELOW_MIN_DELIVERY');
  return {
    ...figures,
    quantity: c.qty,
    minDelivery: c.minDelivery,
    flags: c.belowMinDelivery ? [...flags, 'BELOW_MIN_DELIVERY'] : flags
  };
}

/**
 * One supplier's ROP inputs for the trigger.
 * `mdq` / `roundTo` / `f`: [Team F5, B6] the call-off quantity's inputs and the cycle.
 * @typedef {SupplierRop & {
 *   readonly mpq: number;
 *   readonly demandPerDay: number | null;
 *   readonly leadTimeDays: number;
 *   readonly mdq: number | null;
 *   readonly roundTo: number;
 *   readonly f: number | null;
 * }} SupplierTriggerRop
 */

/**
 * BL-196 — each supplier's ROP Fisik and Max per material, under the default
 * rules, the level in force and the NPD rule in force (the same read as
 * `systemRopSuppliers`).
 * @param {readonly string[]} materialCodes
 * @param {string} nowIso
 * @returns {Map<string, SupplierTriggerRop[]>}
 */
export function supplierRops(materialCodes, nowIso) {
  const osip = osipSafetyInputs(nowIso);
  const codes = materialCodes.filter((c) => osip.has(c));
  const rop = osipRopInputs(codes, nowIso);
  /** @type {Map<string, SupplierTriggerRop[]>} */
  const out = new Map();
  for (const code of codes) {
    const m = /** @type {import('../../transitions/osipSafetyRules').MaterialOsipInputs} */ (
      osip.get(code)
    );
    const r = /** @type {import('../../transitions/osipRopRules').MaterialRopInputs} */ (
      rop.get(code)
    );
    const bases = supplierRopInputs(m, r);
    out.set(
      code,
      m.suppliers.map((s, i) => ({
        ...bases[i],
        // [Default] MPQ = orderMultiple until the master data feed carries MPQ (wave 2 default).
        mpq: s.mpq,
        leadTimeDays: s.leadTimeWeeks * 7,
        // [Proposed, owner 2026-10-28] MDQ = MOQ until the master data feed carries MDQ.
        mdq: OSIP_ROP_READ.mdqSource === 'moq' && s.moq > 0 ? s.moq : null,
        roundTo: maxRoundingUnit({ area: s.supplyArea, koli: s.koli, moq: s.moq })
      }))
    );
  }
  return out;
}

/**
 * BR-01a — DRC-14 [Team B6]: the replenishment cycle f in days of a supplier
 * holding a blanket line but no source of the material: its supply area's.
 * @param {string} supplierId
 * @returns {number | null}
 */
function areaCycleDays(supplierId) {
  const supplier = mockSuppliers.find((s) => s.id === supplierId);
  return cycleDaysOf(null, supplier ? supplyAreaOf(supplier) : null);
}

/**
 * BR-01a — every blanket line of the material with its balance, across every
 * supplier holding one (CAP-12's balances, CAP-9's order).
 * @param {string} materialCode
 * @param {readonly SupplierTriggerRop[]} rops
 * @returns {TriggerLine[]}
 */
function triggerLines(materialCode, rops) {
  const pos = purchaseOrderStore.all();
  const suppliers = [
    ...new Set(
      pos
        .filter((po) => po.lineItems.some((l) => l.materialCode === materialCode))
        .map((po) => po.supplierId)
    )
  ];
  const receipts = goodsReceiptStore.all();
  return suppliers.flatMap((supplierId) => {
    const r = rops.find((x) => x.supplierId === supplierId);
    const mpq = r?.mpq ?? null;
    const f = r ? r.f : areaCycleDays(supplierId);
    return blanketBalances(pos, callOffStore.all(), supplierId, materialCode, receipts)
      .filter((b) => {
        const po = pos.find((x) => x.id === b.poId);
        if (!po || poRefusesCallOffs(po)) return false;
        const line = po.lineItems.find((l) => l.id === b.lineId);
        return line !== undefined && isLineOpen(line);
      })
      .map((b) => ({
        ...b,
        supplierId,
        mpq,
        f,
        mdq: r?.mdq ?? null,
        roundTo: r?.roundTo ?? 0
      }));
  });
}

/**
 * The blanket line a draft was made on, for its stamped inputs.
 * @param {TriggerCallOff} c
 * @returns {Readonly<Record<string, unknown>>}
 */
const lineOf = (c) => ({
  poNumber: c.poNumber,
  lineId: c.lineId,
  supplierId: c.supplierId,
  balance: c.balance,
  mpq: c.mpq,
  f: c.f
});

/**
 * BL-487 — the call-offs left without a draft, each with its reason and the
 * call-offs already on its PO line.
 * @param {readonly { readonly c: TriggerCallOff; readonly gap: NeedDateGap | null }[]} dated
 * @param {readonly CallOff[]} callOffs
 * @returns {UndraftedLine[]}
 */
const withoutNeedDate = (dated, callOffs) =>
  dated.flatMap(({ c, gap }) =>
    gap === null
      ? []
      : [
          {
            poId: c.poId,
            poNumber: c.poNumber,
            lineId: c.lineId,
            supplierId: c.supplierId,
            quantity: c.qty,
            reason: gap,
            callOffIdsAtCheck: callOffs
              .filter((o) => callOffLines(o).some((l) => l.poLineId === c.lineId))
              .map((o) => o.id)
          }
        ]
  );

/**
 * BL-487 — the check found what the open messages already say, so a further
 * update adds no history row for them.
 * @param {string} materialCode
 * @param {readonly UndraftedLine[]} found
 * @returns {boolean}
 */
const sameMessages = (materialCode, found) => {
  const open = openNoNeedDateLines(callOffTriggerStore.all(), callOffStore.all()).filter(
    (m) => m.materialCode === materialCode
  );
  return (
    open.length === found.length &&
    found.every((l) =>
      open.some((m) => m.lineId === l.lineId && m.quantity === l.quantity && m.reason === l.reason)
    )
  );
};

/**
 * DRC-13 BR-04 — run the trigger for every material whose PTI SOH record
 * changed since the last check. A draft is created through `createDraft` (the
 * call-off target's creation, status Draft); a row is appended to the trigger
 * ledger when the outcome changed or the update drafted or recommended a PR.
 * `rules` (BL-261): the trigger's switches in force, stamped into every row's
 * inputs; the live seam passes the module's own, a spec may pass a variant.
 * @param {CreateTriggerDraft} createDraft
 * @param {string} [nowIso]
 * @param {CallOffTriggerRules} [rules]
 * @returns {void}
 */
export function observeCallOffTriggers(
  createDraft,
  nowIso = sdcClock.now(),
  rules = CALL_OFF_TRIGGER_RULES
) {
  const seen = callOffTriggerStore.seenSeq();
  const latest = ptiStockStore.latestSeq();
  if (latest <= seen) return;
  const changed = [
    ...new Set(
      ptiStockStore
        .all()
        .filter((r) => r.seq > seen)
        .map((r) => r.materialCode)
    )
  ].sort();
  callOffTriggerStore.markSeen(latest);
  if (changed.length === 0) return;

  const today = dayOf(nowIso);
  const ropsByMaterial = supplierRops(changed, nowIso);
  // CLO-8 BR-03 (BL-482d) — PTI's max stock of the material: the entered value
  // in force, else the calculated value, ONE value per material.
  const ptiMax = ptiMaxStockValues(nowIso);
  const callOffs = callOffStore.all();
  const results = deliveryResults(
    callOffs,
    receiptEvents(goodsReceiptStore.all()),
    asnStore.all(),
    nowIso
  );
  /** @type {TriggerRow[]} */
  const rows = [];
  for (const code of changed) {
    const records = ptiStockStore.forMaterial(code);
    const sohSeq = Math.max(...records.map((r) => r.seq));
    const rops = ropsByMaterial.get(code) ?? [];
    const rop = materialRop(rops);
    // BL-482c — PTI's event stock part inside this ROP Fisik, kept on the
    // figures (and the draft) so they keep the figure of their own moment.
    const eventStock = rops
      .filter((r) => r.eventStock && r.eventStock.kind && r.eventStock.pti > 0)
      .map((r) => ({
        supplierId: r.supplierId,
        kind: /** @type {import('../../transitions/eventStockSplitRules').EventStockEventKind} */ (
          r.eventStock?.kind
        ),
        pti: r.eventStock?.pti ?? 0
      }));
    const pti = ptiMax.get(code);
    const maxStock = pti?.value ?? rop?.max ?? null;
    const check = sohCheck(records, rop?.ropFisik ?? 0, rules);
    const openSupply = releasedNotReceived(callOffStore.all(), results, code);
    const incoming = incomingCallOffDeliveries(callOffs, results, code);
    const lines = triggerLines(code, rops);
    const allocation = allocateCallOffs(
      {
        max: maxStock ?? 0,
        ropFisik: rop?.ropFisik ?? null,
        soh: check.soh,
        openSupply,
        lines
      },
      rules
    );
    const demands = rops.map((r) => r.demandPerDay).filter((d) => d !== null);
    const demandPerDay = demands.length > 0 ? demands.reduce((n, d) => n + d, 0) : null;
    // CLO-1 (BL-460) — the shared default need date from ROP Fisik. What to
    // order also compares it with its row's week (BR-02); this draft does not.
    // BL-487 — found before the state is decided: a line without one gets no
    // draft, and the ledger says so.
    const dated = allocation.callOffs.map((c) => {
      const info = defaultCallOffNeedDate({
        today,
        soh: check.soh,
        ropFisik: rop?.ropFisik ?? null,
        demandPerDay,
        fDays: c.f,
        incoming
      });
      return { c, needDate: info.needDate, gap: needDateGap(info) };
    });
    const prev = callOffTriggerStore.lastFor(code);
    const step = triggerStep(
      prev,
      {
        ropAvailable: rop !== null,
        atOrBelow: check.atOrBelow,
        pendingDraft: callOffStore
          .all()
          .some((c) => c.materialCode === code && c.status === 'Draft'),
        allocation,
        datedCallOffs: dated.filter((d) => d.needDate).length
      },
      rules
    );
    /** @type {TriggerFigures} */
    const figures = {
      soh: check.soh,
      plants: check.plants,
      ropFisik: rop?.ropFisik ?? null,
      max: maxStock,
      maxSource: pti?.source ?? 'calculated',
      openSupply,
      room: allocation.room,
      quantity: step.draft ? dated.reduce((n, d) => n + (d.needDate ? d.c.qty : 0), 0) : 0,
      prQty: step.prQty,
      demandPerDay,
      leadTimeDays: rops.length > 0 ? Math.max(...rops.map((r) => r.leadTimeDays)) : null,
      eventStock,
      flags: [...check.flags, ...(rop?.flags ?? []), ...allocation.flags]
    };
    const inputs = {
      materialCode: code,
      at: nowIso,
      sohSeq,
      records: records.map((r) => ({ plant: r.plant, ptiSoh: r.ptiSoh })),
      suppliers: rops,
      ptiMaxStock: { value: maxStock, source: pti?.source ?? 'calculated' },
      lines: lines.map((l) => ({
        poNumber: l.poNumber,
        lineId: l.lineId,
        supplierId: l.supplierId,
        balance: l.balance,
        mpq: l.mpq,
        f: l.f,
        mdq: l.mdq ?? null,
        roundTo: l.roundTo ?? 0
      })),
      rules
    };
    /** @type {string[]} */
    const callOffIds = [];
    if (step.draft) {
      // BL-461b — one draft per supplier: the rest on the same supplier's next
      // PO is a second line on the same call-off; another supplier is its own.
      for (const group of triggerDraftGroups(allocation.callOffs)) {
        const items = group.lines.map((c) => {
          const d = dated.find((x) => x.c === c);
          if (!d) throw new Error(`missing need date for ${c.lineId}`);
          return d;
        });
        if (!items.every((d) => d.needDate)) continue;
        const first = items[0];
        const qty = items.reduce((sum, d) => sum + d.c.qty, 0);
        const belowMinDelivery = items.some((d) => d.c.belowMinDelivery);
        callOffIds.push(
          createDraft({
            poId: first.c.poId,
            poLineId: first.c.lineId,
            quantity: qty,
            lines: items.map((d) => ({
              poId: d.c.poId,
              poLineId: d.c.lineId,
              quantity: d.c.qty
            })),
            needDate: first.needDate,
            type: rules.callOffType,
            origin: 'ropFisik',
            trigger: stamp(
              draftFigures(figures, {
                qty,
                minDelivery: first.c.minDelivery,
                belowMinDelivery
              }),
              { ...inputs, line: lineOf(first.c) }
            )
          }).entityId
        );
      }
    }
    const undrafted =
      step.draft || step.state === 'noNeedDate' ? withoutNeedDate(dated, callOffStore.all()) : [];
    const changedOutcome =
      prev === undefined ||
      prev.state !== step.state ||
      prev.armed !== step.armed ||
      step.draft ||
      step.prQty > 0 ||
      (step.state === 'noNeedDate' && !sameMessages(code, undrafted));
    if (changedOutcome)
      rows.push({
        materialCode: code,
        observedAt: nowIso,
        sohSeq,
        state: step.state,
        armed: step.armed,
        callOffIds,
        prQty: step.prQty,
        figures: stamp(figures, inputs, RULES_VERSION),
        undrafted
      });
  }
  if (rows.length > 0) callOffTriggerStore.append(rows);
}

/**
 * U-04 (BL-252) — the trigger ledger's last row per material: when the
 * trigger last checked it and what it found. Materials it never checked are
 * absent. By material code.
 * @returns {TriggerLastCheck[]}
 */
export function ropFisikLastChecks() {
  /** @type {Map<string, TriggerLastCheck>} */
  const last = new Map();
  for (const r of callOffTriggerStore.all())
    last.set(r.materialCode, {
      materialCode: r.materialCode,
      observedAt: r.observedAt,
      state: r.state
    });
  return [...last.values()].sort((a, b) => a.materialCode.localeCompare(b.materialCode));
}

/**
 * DRC-13 BR-02 — the open "Create a PR in SAP" recommendations.
 * @returns {PrRecommendationView[]}
 */
export function ropFisikPrRecommendations() {
  return openPrRecommendations(callOffTriggerStore.all()).map((r) => {
    const m = MATERIAL_MASTER[r.materialCode];
    return { ...r, materialLabel: m?.label ?? r.materialCode, uom: m?.canonicalUom ?? '' };
  });
}

/**
 * BL-487 — the open messages: PO lines with no draft at ROP Fisik because no
 * need date could be calculated.
 * @returns {NoNeedDateView[]}
 */
export function ropFisikNoNeedDate() {
  return openNoNeedDateLines(callOffTriggerStore.all(), callOffStore.all()).map((l) => ({
    ...l,
    supplierName: mockSuppliers.find((s) => s.id === l.supplierId)?.name ?? l.supplierId,
    uom: MATERIAL_MASTER[l.materialCode]?.canonicalUom ?? ''
  }));
}
