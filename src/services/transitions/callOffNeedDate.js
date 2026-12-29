// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — the default call-off need date comes from ROP Fisik, not the
// forecast week (CLO-1). The projection starts at PTI SOH, adds released
// call-offs not yet received on their agreed dates, and subtracts the daily
// demand ROP Fisik uses. Calendar days only, like f: no weekend/holiday shift.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { CallOff } from '../data/types' */
/** @import { DeliveryResult } from './callOffRules' */
/** @import { MaterialOsipInputs } from './osipSafetyRules' */
/** @import { MaterialRopInputs } from './osipRopRules' */
import { addDays } from '../engine/dates';
import { approvedDeliveries, isReleased } from './callOffRules';
import { callOffLines } from './callOffLines';
import { cycleDaysOf } from './osipParams';
import { OSIP_ROP_READ, minimumDeliveryOf, osipRops } from './osipRopRules';
import { osipSafety } from './osipSafetyRules';

/**
 * One supplier's ROP Fisik inputs for a material: the ROP Fisik, Max, daily
 * demand and replenishment cycle f of that supplier. CLO-8 BR-03 (BL-482d):
 * the minimum delivery as drafted and the rounding facts behind the material's
 * calculated max stock.
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly ropFisik: number | null;
 *   readonly max: number | null;
 *   readonly demandPerDay: number | null;
 *   readonly f: number | null;
 *   readonly minimumDelivery: number | null;
 *   readonly supplyArea: import('./osipRules').SupplyArea | null;
 *   readonly koli: number | null;
 *   readonly moq: number;
 *   readonly cycleStock: number | null;
 *   readonly ropFisikBase: number | null;
 *   readonly eventStock: import('./eventStockSplitRules').EventStockEffect;
 * }} SupplierRopInput
 */

/**
 * The supplier rows behind a material's ROP Fisik, derived by the same OSIP
 * rules the trigger and the Safety stock page use.
 * @param {MaterialOsipInputs} osipInputs
 * @param {MaterialRopInputs} ropInputs
 * @returns {SupplierRopInput[]}
 */
export function supplierRopInputs(osipInputs, ropInputs) {
  const npd = ropInputs.npd[OSIP_ROP_READ.npdRule].npd;
  return osipInputs.suppliers.map((s) => {
    const safety = osipSafety({ ...s, npd });
    const figs = osipRops(s, safety, ropInputs.level.level);
    return {
      supplierId: s.supplierId,
      ropFisik: figs.ropFisik.value,
      max: figs.max.value,
      demandPerDay: safety.fisik.demandPerDay,
      f: cycleDaysOf(s.fDays, s.supplyArea),
      minimumDelivery: minimumDeliveryOf(s),
      supplyArea: s.supplyArea,
      koli: s.koli,
      moq: s.moq,
      cycleStock: figs.ropFisik.cycle ?? null,
      ropFisikBase: figs.ropFisik.base ?? null,
      eventStock: figs.eventStock
    };
  });
}

/**
 * One incoming quantity on its agreed date.
 * @typedef {{ readonly date: string; readonly quantity: number }} NeedDateIncoming
 */

/**
 * The released call-offs of one material that are not yet received, each
 * approved delivery on its agreed date less what goods receipts already
 * counted against it.
 * @param {readonly CallOff[]} callOffs
 * @param {readonly DeliveryResult[]} results
 * @param {string} materialCode
 * @returns {NeedDateIncoming[]}
 */
export function incomingCallOffDeliveries(callOffs, results, materialCode) {
  /** @type {NeedDateIncoming[]} */
  const out = [];
  for (const c of callOffs) {
    if (!isReleased(c)) continue;
    // BL-461b — the call-off's lines per material: 2 lines of the same material
    // count once for the full quantity; another material has its own share.
    const lines = callOffLines(c);
    const mineQty = lines
      .filter((l) => l.materialCode === materialCode)
      .reduce((s, l) => s + l.quantity, 0);
    if (mineQty <= 0) continue;
    const totalQty = lines.reduce((s, l) => s + l.quantity, 0);
    const share = totalQty > 0 ? mineQty / totalQty : 0;
    const deliveries = approvedDeliveries(c);
    deliveries.forEach((d, seq) => {
      if (!d || typeof d.date !== 'string' || !d.date || !(d.quantity > 0)) return;
      const result = results.find((r) => r.callOffId === c.id && r.seq === seq);
      const received = result && result.basis === 'receipt' ? (result.quantity ?? 0) : 0;
      const quantity = Math.max(0, d.quantity - received) * share;
      if (quantity > 0) out.push({ date: d.date.slice(0, 10), quantity });
    });
  }
  return out;
}

/**
 * The inputs of the default need-date projection. `soh` is null when the
 * material has no PTI stock figure, which is not the same as a stock of 0.
 * @typedef {{
 *   readonly today: string;
 *   readonly soh: number | null;
 *   readonly ropFisik: number | null;
 *   readonly demandPerDay: number | null;
 *   readonly fDays: number | null;
 *   readonly incoming?: readonly NeedDateIncoming[];
 * }} CallOffNeedDateInput
 */

/**
 * The default need date and why it is what it is. `needDate` is empty when
 * PTI stock, ROP Fisik or f is missing, or when daily demand is zero with stock above ROP.
 * @typedef {{
 *   readonly needDate: string;
 *   readonly reachDate: string | null;
 *   readonly atOrBelow: boolean;
 *   readonly fDays: number | null;
 *   readonly missingSoh: boolean;
 *   readonly missingRopFisik: boolean;
 *   readonly missingF: boolean;
 *   readonly noDemand: boolean;
 * }} CallOffNeedDateDefault
 */

/** @typedef {'missingSoh' | 'missingRopFisik' | 'missingF' | 'missingBoth' | 'noDemand'} NeedDateGap */

/**
 * Why there is no default need date, as one reason; null when there is a date.
 * `missingBoth`: ROP Fisik and the replenishment cycle f. The reason names the
 * `co.needDate.*` text on the form and the `co.trigger.noDraft.*` message.
 * @param {Pick<CallOffNeedDateDefault, 'missingSoh' | 'missingRopFisik' | 'missingF' | 'noDemand'>} info
 * @returns {NeedDateGap | null}
 */
export function needDateGap(info) {
  if (info.missingSoh) return 'missingSoh';
  if (info.missingRopFisik && info.missingF) return 'missingBoth';
  if (info.missingRopFisik) return 'missingRopFisik';
  if (info.missingF) return 'missingF';
  return info.noDemand ? 'noDemand' : null;
}

/**
 * CLO-1 BR-01, BR-03, BR-04 — default need date = the day PTI SOH is projected
 * to reach ROP Fisik + the replenishment cycle f, in calendar days. If SOH is
 * already at or below ROP Fisik, it is today + f.
 * @param {CallOffNeedDateInput} input
 * @returns {CallOffNeedDateDefault}
 */
export function defaultCallOffNeedDate({
  today,
  soh,
  ropFisik,
  demandPerDay,
  fDays,
  incoming = []
}) {
  const missingSoh = typeof soh !== 'number' || !Number.isFinite(soh);
  const missingRopFisik = typeof ropFisik !== 'number' || !Number.isFinite(ropFisik);
  const missingF = typeof fDays !== 'number' || !Number.isFinite(fDays);
  if (missingSoh || missingRopFisik || missingF) {
    return {
      needDate: '',
      reachDate: null,
      atOrBelow: false,
      fDays: missingF ? null : fDays,
      missingSoh,
      missingRopFisik,
      missingF,
      noDemand: false
    };
  }
  const f = /** @type {number} */ (fDays);
  const rop = /** @type {number} */ (ropFisik);
  const startSoh = /** @type {number} */ (soh);
  if (startSoh <= rop) {
    return {
      needDate: addDays(today, f),
      reachDate: today,
      atOrBelow: true,
      fDays: f,
      missingSoh: false,
      missingRopFisik: false,
      missingF: false,
      noDemand: false
    };
  }

  let balance = startSoh;
  const events = [];
  for (const e of incoming) {
    if (!e || typeof e.date !== 'string' || !(e.quantity > 0)) continue;
    const date = e.date.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (date <= today) balance += e.quantity;
    else events.push({ date, quantity: e.quantity });
  }
  const demand =
    typeof demandPerDay === 'number' && Number.isFinite(demandPerDay) ? demandPerDay : 0;
  if (!(demand > 0)) {
    return {
      needDate: '',
      reachDate: null,
      atOrBelow: false,
      fDays: f,
      missingSoh: false,
      missingRopFisik: false,
      missingF: false,
      noDemand: true
    };
  }

  events.sort((a, b) => a.date.localeCompare(b.date));
  let cursor = today;
  let idx = 0;
  // Every iteration either returns or advances to the next incoming date, so a
  // finite incoming list always terminates.
  for (;;) {
    const daysToReach = Math.ceil((balance - rop) / demand);
    const predicted = addDays(cursor, daysToReach);
    const next = idx < events.length ? events[idx] : null;
    if (!next || predicted <= next.date) {
      return {
        needDate: addDays(predicted, f),
        reachDate: predicted,
        atOrBelow: false,
        fDays: f,
        missingSoh: false,
        missingRopFisik: false,
        missingF: false,
        noDemand: false
      };
    }
    const daysToEvent = Math.round(
      (Date.parse(`${next.date}T00:00:00.000Z`) - Date.parse(`${cursor}T00:00:00.000Z`)) /
        86_400_000
    );
    balance -= daysToEvent * demand;
    const date = next.date;
    while (idx < events.length && events[idx].date === date) {
      balance += events[idx].quantity;
      idx += 1;
    }
    cursor = date;
  }
}
