// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — the page-side lookup for the default call-off need date. Reads the
// existing queries (Safety stock, Inventory and the call-off views), hands the
// same inputs to the shared pure projection in `callOffNeedDate.js`, and formats
// the explanation the form shows.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { InventoryPosition, SafetyStockView, Supplier } from '@services/data/types' */
/** @import { CallOffView } from '@services/transitions/callOffRules' */
/** @import { CallOffNeedDateDefault } from '@services/transitions/callOffNeedDate' */
import { formatDate } from '@lib/format';
import {
  defaultCallOffNeedDate,
  incomingCallOffDeliveries,
  supplierRopInputs
} from '@services/transitions/callOffNeedDate';
import { materialRop } from '@services/transitions/callOffTriggerRules';
import { cycleDaysOf } from '@services/transitions/osipParams';
import { supplyAreaOf } from '@services/transitions/osipRules';

/**
 * @typedef {object} NeedDateLookupInput
 * @property {string} today Hub date `YYYY-MM-DD`.
 * @property {readonly InventoryPosition[]} positions Inventory rows.
 * @property {SafetyStockView | null | undefined} safetyStock Safety stock read.
 * @property {readonly Supplier[]} suppliers Supplier master rows, for the supply area.
 * @property {readonly CallOffView[]} views Call-off views with results.
 */

/**
 * @typedef {(supplierId: string, materialCode: string) => CallOffNeedDateDefault} NeedDateFor
 */

/**
 * @param {NeedDateLookupInput} input
 * @returns {NeedDateFor}
 */
export function buildNeedDateLookup({ today, positions, safetyStock, suppliers, views }) {
  /** @type {Map<string, number>} */
  const sohByMaterial = new Map();
  for (const p of positions) {
    if (p.ptiSoh !== null && !sohByMaterial.has(p.materialCode)) {
      sohByMaterial.set(p.materialCode, p.ptiSoh);
    }
  }
  const materialByCode = new Map((safetyStock?.materials ?? []).map((m) => [m.materialCode, m]));
  const supplierById = new Map(suppliers.map((s) => [s.id, s]));
  /**
   * BR-01a — f of a supplier that holds a blanket line but is not a source of
   * the material: its supply area's, the same as the automatic draft uses.
   * @param {string} supplierId
   * @returns {number | null}
   */
  const areaCycleDays = (supplierId) => {
    const supplier = supplierById.get(supplierId);
    return cycleDaysOf(null, supplier ? supplyAreaOf(supplier) : null);
  };
  const callOffs = views.map((v) => v.callOff);
  const results = views.flatMap((v) => v.results);
  /** @type {Map<string, ReturnType<typeof incomingCallOffDeliveries>>} */
  const incomingByMaterial = new Map();
  /** @param {string} materialCode */
  const incomingFor = (materialCode) => {
    let rows = incomingByMaterial.get(materialCode);
    if (!rows) {
      rows = incomingCallOffDeliveries(callOffs, results, materialCode);
      incomingByMaterial.set(materialCode, rows);
    }
    return rows;
  };

  /**
   * @param {string} supplierId
   * @param {string} materialCode
   * @returns {CallOffNeedDateDefault}
   */
  return (supplierId, materialCode) => {
    const m = materialByCode.get(materialCode);
    if (!m) {
      return defaultCallOffNeedDate({
        today,
        soh: sohByMaterial.get(materialCode) ?? null,
        ropFisik: null,
        demandPerDay: null,
        fDays: areaCycleDays(supplierId),
        incoming: []
      });
    }
    const rops = supplierRopInputs(m.osip, m.rop);
    const rop = materialRop(rops);
    const supplierRop = rops.find((r) => r.supplierId === supplierId);
    const demands = rops.map((r) => r.demandPerDay).filter((d) => typeof d === 'number');
    const demandPerDay = demands.length > 0 ? demands.reduce((a, b) => a + b, 0) : null;
    return defaultCallOffNeedDate({
      today,
      soh: sohByMaterial.get(materialCode) ?? null,
      ropFisik: rop?.ropFisik ?? null,
      demandPerDay,
      fDays: supplierRop ? supplierRop.f : areaCycleDays(supplierId),
      incoming: incomingFor(materialCode)
    });
  };
}

/**
 * The sentence the form shows under the date: how the default was found, or
 * which figure is missing.
 * @param {(key: string, opts?: Record<string, unknown>) => string} t
 * @param {CallOffNeedDateDefault} info
 * @returns {string}
 */
export function needDateBasisText(t, info) {
  if (info.missingSoh) return t('co.needDate.missingSoh');
  if (info.missingRopFisik && info.missingF) return t('co.needDate.missingBoth');
  if (info.missingRopFisik) return t('co.needDate.missingRopFisik');
  if (info.missingF) return t('co.needDate.missingF');
  if (info.noDemand) return t('co.needDate.noDemand');
  if (info.atOrBelow) return t('co.needDate.atOrBelow', { days: info.fDays });
  return t('co.needDate.reaches', {
    date: formatDate(info.reachDate ?? ''),
    days: info.fDays
  });
}
