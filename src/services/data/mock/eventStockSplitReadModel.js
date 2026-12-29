// ────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — the supplier's view of the event stock split: the
// event, its dates, and the quantity the supplier keeps, for its own materials
// only.
//
//   · For each event kind with a split in force for this supplier × material,
//     the window the supplier sees is the one running this hub week, else the
//     next one whose first week is after it; a kind with only past windows
//     shows nothing.
//   · While the event runs, the quantity is the supplier's part of the
//     strategic buffer shown this week (`eventStockEffect`).
//   · Before a CNY or Typhoon window starts the material buffer is off, so the
//     strategic buffer does not hold the material part yet: the quantity is
//     shown WITH that part and marked "Expected".
//
// Computed at read, never stored. No clock is read here; the caller passes the
// instant (`nowIso`), as the other OSIP reads do.
// ────────────────────────────────────────────────────────────────────────────

/** @import { EventStockKeep } from '../types' */
import { sdcClock } from '../../sdc';
import { dayOf, mondayOf } from '../../engine/dates';
import { festiveWindows } from '../../transitions/drcBufferRules';
import { eventCalendarStore } from '../../transitions/eventCalendarStore';
import {
  EVENT_STOCK_EVENTS,
  eventStockEffect,
  eventStockWindows,
  eventWindowStatus,
  splitsFor,
  splitsInForce
} from '../../transitions/eventStockSplitRules';
import { OSIP_ROP_READ, osipRops } from '../../transitions/osipRopRules';
import { osipSafety } from '../../transitions/osipSafetyRules';
import { osipSafetyInputs } from './osipSafetyReadModel';
import { osipRopInputs } from './osipRopReadModel';
import { eventStockSplitStore } from './stores/eventStockSplitStore';

/**
 * The event stock items to keep for one supplier's materials, keyed by
 * material code. Materials with no split, no window or no source are absent.
 * @param {string} supplierId
 * @param {readonly string[]} materialCodes
 * @param {string} [nowIso]
 * @returns {Map<string, EventStockKeep[]>}
 */
export function supplierEventStock(supplierId, materialCodes, nowIso = sdcClock.now()) {
  const wanted = new Set(materialCodes);
  const rows = eventStockSplitStore
    .all()
    .filter((r) => r.supplierId === supplierId && wanted.has(r.materialCode));
  /** @type {Map<string, EventStockKeep[]>} */
  const out = new Map();
  if (rows.length === 0) return out;

  const latest = splitsInForce(rows);
  const windows = eventStockWindows(eventCalendarStore.inForce(), festiveWindows());
  const week = mondayOf(dayOf(nowIso));
  const codes = [...new Set(rows.map((r) => r.materialCode))].sort();
  const osip = osipSafetyInputs(nowIso);
  const rop = osipRopInputs(
    codes.filter((c) => osip.has(c)),
    nowIso
  );
  for (const code of codes) {
    const m = osip.get(code);
    const r = rop.get(code);
    const s = m?.suppliers.find((x) => x.supplierId === supplierId);
    if (!m || !r || !s) continue;
    const splits = splitsFor(latest, supplierId, code);
    const safety = osipSafety({
      ...s,
      npd: r.npd[OSIP_ROP_READ.npdRule].npd
    });
    const figs = osipRops(s, safety, r.level.level);
    /** @type {EventStockKeep[]} */
    const items = [];
    for (const kind of EVENT_STOCK_EVENTS) {
      const row = splits[kind];
      if (!row) continue;
      const st = eventWindowStatus(windows, kind, week);
      if (!st) continue;
      // The material buffer switch follows the CNY and Typhoon windows; before
      // one of them starts the strategic buffer does not hold the material
      // part yet, so the quantity is shown with it and marked "Expected".
      const expected = st.status === 'upcoming' && (kind === 'CNY' || kind === 'Typhoon');
      const effect = eventStockEffect({
        buffers: figs.buffers,
        pct: row.pct,
        kind,
        includeMaterial: expected
      });
      items.push({
        kind,
        startsOn: st.window.startsOn,
        endsOn: st.window.endsOn,
        status: st.status,
        expected,
        pct: row.pct,
        available: effect.available,
        total: effect.total,
        pti: effect.pti,
        quantity: effect.available ? effect.supplier : null,
        missing: effect.missing
      });
    }
    if (items.length > 0) out.set(code, items);
  }
  return out;
}
