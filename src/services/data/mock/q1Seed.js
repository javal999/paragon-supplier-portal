// ────────────────────────────────────────────────────────────────────────────
// Q1 2027 DATA SET — the ledger inputs that have no fixture array: LTP, the
// maximum stock, the PIPO flags, recorded consumption and feedstock.
//
// The planner's inputs go through the same verbs a planner uses, so a refused
// value is reported and never written. Consumption and feedstock are history
// with past dates; the verbs stamp today's date, so those rows are appended to
// their stores as recorded in their own week.
// ────────────────────────────────────────────────────────────────────────────

/** @import { QueryScope } from '../types' */
import { NO_PERSON } from '@context/noPerson';
import { Q1_WEEK, q1Monday } from '@lib/datasetMode';
import { MockCommandService } from './MockCommandService';
import { PIPO } from './fixtures/q1/inputs';
import { q1Rows } from './fixtures/q1/rows';
import { ltpA, ltpFestive, q1Tracks } from './fixtures/q1/timeline';
import { consumptionStore } from './stores/consumptionStore';
import { feedstockConfirmationStore } from './stores/feedstockConfirmationStore';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';

/** @type {QueryScope} */
const PLANNER = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

/** Weeks of LTP uploaded from the first week on: enough for W12's 13-week view. */
const UPLOAD_WEEKS = 30;

/**
 * Record the inputs of the open week. Does nothing for the normal sample data.
 * @param {number | null} [week]
 * @param {MockCommandService} [commands]
 * @returns {Promise<{ refused: { entityId: string; reason?: string }[] }>}
 */
export async function seedQ1(week = Q1_WEEK, commands = new MockCommandService()) {
  /** @type {{ entityId: string; reason?: string }[]} */
  const refused = [];
  if (week === null) return { refused };
  const rows = q1Rows(week);
  if (consumptionStore.all().length === 0) rows.consumption.forEach((r) => consumptionStore.add(r));
  if (feedstockConfirmationStore.all().length === 0)
    rows.feedstock.forEach((r) => feedstockConfirmationStore.insert(r));

  /**
   * @param {string} transitionId
   * @param {'ltpInput' | 'osipParam' | 'ptiMaxStock'} entity
   * @param {string} entityId
   * @param {Record<string, unknown>} payload
   */
  const run = async (transitionId, entity, entityId, payload) => {
    const r = await commands.dispatch(PLANNER, { transitionId, entity, entityId, payload });
    if (r.status === 'failed') refused.push({ entityId, reason: r.reason });
  };
  for (const { material: m } of q1Tracks()) {
    /** @param {readonly number[]} ltp */
    const byWeek = (ltp) =>
      Object.fromEntries(ltp.slice(0, UPLOAD_WEEKS).map((q, i) => [q1Monday(i + 1), q]));
    await run('t_ltpinput_set', 'ltpInput', `upload|${m.code}|A`, {
      weeks: byWeek(ltpA(m, week)),
      sourceFile: 'Q1 2027 data set, LTP A'
    });
    // Every week carries a value: the portal adds the festive buffer only when
    // no lead-time week is missing. Outside the festive weeks it equals LTP A.
    const festive = ltpFestive(m, week);
    if (Object.keys(festive).length > 0)
      await run('t_ltpinput_set', 'ltpInput', `upload|${m.code}|Festive`, {
        weeks: byWeek(ltpA(m, week).map((q, i) => festive[i + 1] ?? q)),
        sourceFile: 'Q1 2027 data set, LTP Festive'
      });
    // BL-482d — one value per material, in force before the first week.
    if (ptiMaxStockStore.forMaterial(m.code).length === 0)
      await run('t_ptimaxstock_set', 'ptiMaxStock', m.code, {
        quantity: m.maxStock,
        startDate: '2026-12-21',
        reason: 'Q1 2027 data set, maximum stock'
      });
  }
  for (const code of [PIPO.oldCode, PIPO.newCode])
    await run('t_osipparam_set', 'osipParam', `pipo|${code}`, { osipParamValue: true });
  return { refused };
}
