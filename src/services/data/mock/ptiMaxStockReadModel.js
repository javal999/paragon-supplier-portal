// ────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — PTI's max stock as every reader reads it: ONE value
// per material.
//
//   · The value in force is the history row with the latest start date up to
//     today (`ptiMaxStockInForce`); two rows with the same start date: the
//     later entry counts.
//   · Until a value is in force the CALCULATED value is used and marked
//     "Calculated, not yet set": ROP Fisik (the sum over the material's
//     suppliers) + 1 minimum delivery — the largest of the suppliers, as the
//     hub drafts it — rounded up as max stock rounds, with that supplier's
//     rounding (`calculatedMaxStock`, osipRules).
//
// Computed at read, never stored (law 0.5). The call-off trigger, the max stock
// alert, Safety stock targets, the PO On Hold panel and the What-if sandbox all
// read this one function.
// ────────────────────────────────────────────────────────────────────────────

/** @import { PtiMaxStockChange } from '../../transitions/ptiMaxStockRules' */
import { sdcClock } from '../../sdc';
import { dayOf } from '../../engine/dates';
import { OSIP_RULES, calculatedMaxStock } from '../../transitions/osipRules';
import { OSIP_ROP_READ, minimumDeliveryOf, osipRops } from '../../transitions/osipRopRules';
import { osipSafety } from '../../transitions/osipSafetyRules';
import { ptiMaxStockInForce, ptiMaxStockWarning } from '../../transitions/ptiMaxStockRules';
import { osipSafetyInputs } from './osipSafetyReadModel';
import { osipRopInputs } from './osipRopReadModel';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';

/**
 * PTI's max stock for one material as every reader sees it.
 * `source`: 'entered' — a history row is in force; 'calculated' — no value in
 * force, the calculated value is used (null when the ROP Fisik inputs are
 * missing).
 * `calculated`: the calculated value; `ropFisik` and `minimumDelivery`: the
 * floor behind it; `threshold`: ROP Fisik + 1 minimum delivery (the warning
 * floor); `warning`: the entered value is below that floor (still saved and
 * counted); `inForce`: the row in force, or null; `history`: newest first.
 * @typedef {{
 *   readonly value: number | null;
 *   readonly source: 'entered' | 'calculated';
 *   readonly calculated: number | null;
 *   readonly ropFisik: number | null;
 *   readonly minimumDelivery: number | null;
 *   readonly threshold: number | null;
 *   readonly warning: boolean;
 *   readonly inForce: PtiMaxStockChange | null;
 *   readonly history: readonly PtiMaxStockChange[];
 * }} PtiMaxStockValue
 */

/**
 * The calculated PTI max stock of every material the OSIP read holds, at the
 * default rules: the sum of ROP Fisik + the largest minimum delivery once,
 * rounded with that supplier's rounding unit.
 * @param {string} [nowIso]
 * @returns {Map<string, { value: number | null; ropFisik: number | null; minimumDelivery: number | null; threshold: number | null }>}
 */
export function calculatedPtiMaxStockByMaterial(nowIso = sdcClock.now()) {
  const osip = osipSafetyInputs(nowIso);
  const rop = osipRopInputs([...osip.keys()], nowIso);
  /** @type {Map<string, { value: number | null; ropFisik: number | null; minimumDelivery: number | null; threshold: number | null }>} */
  const out = new Map();
  for (const [code, m] of osip) {
    const r = rop.get(code);
    const npd = r ? r.npd[OSIP_ROP_READ.npdRule].npd : false;
    const level = r ? r.level.level : OSIP_RULES.defaultLevel;
    const suppliers = m.suppliers.map((s) => {
      const safety = osipSafety({ ...s, npd });
      const figs = osipRops(s, safety, level);
      return {
        supplierId: s.supplierId,
        // BL-482c — the calculated max stock leaves PTI's event stock part out.
        rop: figs.ropFisik.base ?? figs.ropFisik.value,
        minDelivery: minimumDeliveryOf(s),
        area: s.supplyArea,
        koli: s.koli,
        moq: s.moq,
        cycleStock: figs.ropFisik.cycle ?? null
      };
    });
    const hasRop = suppliers.some((s) => s.rop !== null);
    const ropFisik = hasRop ? suppliers.reduce((n, s) => n + (s.rop ?? 0), 0) : null;
    /** @type {number | null} */
    let minimumDelivery = null;
    for (const s of suppliers)
      if (
        typeof s.minDelivery === 'number' &&
        (minimumDelivery === null || s.minDelivery > minimumDelivery)
      )
        minimumDelivery = s.minDelivery;
    out.set(code, {
      value: calculatedMaxStock(suppliers),
      ropFisik,
      minimumDelivery,
      threshold: ropFisik === null ? null : ropFisik + (minimumDelivery ?? 0)
    });
  }
  return out;
}

/**
 * PTI's max stock of every material with a calculated value or an entry on
 * record, at the hub clock (or `nowIso`).
 * @param {string} [nowIso]
 * @returns {Map<string, PtiMaxStockValue>}
 */
export function ptiMaxStockValues(nowIso = sdcClock.now()) {
  const today = dayOf(nowIso);
  const calc = calculatedPtiMaxStockByMaterial(nowIso);
  const codes = [
    ...new Set([...calc.keys(), ...ptiMaxStockStore.all().map((r) => r.materialCode)])
  ].sort();
  /** @type {Map<string, PtiMaxStockValue>} */
  const out = new Map();
  for (const code of codes) {
    const history = ptiMaxStockStore.forMaterial(code);
    const row = ptiMaxStockInForce(history, today);
    const c = calc.get(code) ?? {
      value: null,
      ropFisik: null,
      minimumDelivery: null,
      threshold: null
    };
    out.set(code, {
      value: row ? row.quantity : c.value,
      source: row ? 'entered' : 'calculated',
      calculated: c.value,
      ropFisik: c.ropFisik,
      minimumDelivery: c.minimumDelivery,
      threshold: c.threshold,
      warning: row
        ? ptiMaxStockWarning({
            quantity: row.quantity,
            ropFisik: c.ropFisik,
            minimumDelivery: c.minimumDelivery
          })
        : false,
      inForce: row,
      history: [...history].reverse()
    });
  }
  return out;
}

/**
 * PTI's max stock of one material: the value in force, else the calculated
 * value, with its source. Null value when neither can be computed.
 * @param {string} materialCode
 * @param {string} [nowIso]
 * @returns {PtiMaxStockValue}
 */
export function ptiMaxStockOf(materialCode, nowIso = sdcClock.now()) {
  return (
    ptiMaxStockValues(nowIso).get(materialCode) ?? {
      value: null,
      source: 'calculated',
      calculated: null,
      ropFisik: null,
      minimumDelivery: null,
      threshold: null,
      warning: false,
      inForce: null,
      history: []
    }
  );
}

/**
 * The `systemMax` and `systemMaxSource` a position carries for a material:
 * PTI's max stock as a `RopFigure` (`value`, or why it is null). Null when the
 * material has no value and no calculation.
 * @param {PtiMaxStockValue | undefined} value
 * @returns {{ systemMax: import('../../transitions/osipRopRules').RopFigure | null; systemMaxSource: 'entered' | 'calculated' | null }}
 */
export function systemMaxOf(value) {
  if (!value) return { systemMax: null, systemMaxSource: null };
  return {
    systemMax:
      value.value === null
        ? { value: null, unavailable: 'NO_FISIK_SAFETY' }
        : { value: value.value, unavailable: null },
    systemMaxSource: value.source
  };
}
