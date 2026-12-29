// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the demand anticipation history read carries the safety
// order used and the reason of the choice in force at the publication; an
// older publication without `safetyOrderUsed` shows its calculated value as
// today; the CSV safety cell takes the both-values text.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { rollingDaFigure } from './demandAnticipationRules';
import { DA_HISTORY_CSV_COLUMNS, daHistoryCsv, daHistoryRows } from './demandAnticipationHistory';

const WEEKS = ['2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'];
const SUP = 'sup-007';
const MAT = 'PK-PETB-8802';

/** @type {any} */
const INPUT = {
  weeks: WEEKS,
  ltp: [1000, 1000, 1200, 800],
  leadTimeWeeks: 4,
  mpq: 1,
  soh: 0,
  ospoOpen: 0,
  previous: null,
  callOffPrev: 0,
  carries: [],
  callOff: 0,
  agreedFirstOutside: false,
  salesOrderQty4w: null,
  ospr: 0,
  safetyOn: true,
  z: 1,
  sd: 250
};
const FIGURE = rollingDaFigure(INPUT);
const ZERO = rollingDaFigure({ ...INPUT, safetyOrderChoice: 0 });

/** @param {Record<string, unknown>} [over] @returns {any} */
const publication = (over = {}) => ({
  id: 'dap-0001',
  publishedAt: '2026-08-31T03:00:00.000Z',
  actor: NO_PERSON,
  source: 'publish',
  planningWeek: WEEKS[0],
  agreedFirstOutside: [],
  entries: [
    {
      supplierId: SUP,
      materialCode: MAT,
      figure: { value: FIGURE, inputs: { ...INPUT }, rulesVersion: 'test' }
    }
  ],
  ...over
});

/** @param {Record<string, unknown>} [over] */
const choiceRow = (over = {}) => ({
  key: `safetyOrderChoice|${WEEKS[0]}|${SUP}|${MAT}`,
  planningWeek: WEEKS[0],
  supplierId: SUP,
  materialCode: MAT,
  value: 0,
  reason: 'No call this week',
  previous: FIGURE.safetyOrder,
  setAt: '2026-08-31T03:00:00.000Z',
  setBy: NO_PERSON,
  ...over
});

describe('BL-481a · the history row safety order', () => {
  it('an older publication without safetyOrderUsed shows its calculated value as today', () => {
    const old = /** @type {any} */ (structuredClone(FIGURE));
    delete old.safetyOrderUsed;
    const pub = publication();
    /** @type {any} */ (pub).entries[0].figure.value = old;
    const [row] = daHistoryRows([pub], []);
    expect(row.safetyOrder).toBe(FIGURE.safetyOrder);
    expect(row.safetyOrderUsed).toBe(FIGURE.safetyOrder);
    expect(row.safetyOrderReason).toBeNull();
  });

  it('the choice in force at the publication mark gives the used value and the reason; a later choice does not', () => {
    const pub = publication({ ledgerMark: { ltp: 0, osip: 0, safetyOrderChoice: 1 } });
    /** @type {any} */ (pub).entries[0].figure.value = ZERO;
    const rows = [choiceRow(), choiceRow({ value: 250, reason: 'Later change', previous: 0 })];
    const [row] = daHistoryRows([pub], [], rows);
    expect(row.safetyOrder).toBe(FIGURE.safetyOrder);
    expect(row.safetyOrderUsed).toBe(0);
    expect(row.safetyOrderReason).toBe('No call this week');
  });

  it('the CSV safety cell takes the text callback; without one it stays the number as today', () => {
    const pub = publication({ ledgerMark: { ltp: 0, osip: 0, safetyOrderChoice: 1 } });
    /** @type {any} */ (pub).entries[0].figure.value = ZERO;
    const [row] = daHistoryRows([pub], [], [choiceRow()]);
    const header = [...DA_HISTORY_CSV_COLUMNS];
    const plain = daHistoryCsv(
      /** @type {any} */ ([row]),
      header,
      () => 'nobody',
      () => 'in force'
    );
    const lines = plain.split('\n');
    expect(lines[1].split(',')[header.indexOf('safety')]).toBe('0');
    const shown = daHistoryCsv(
      /** @type {any} */ ([row]),
      header,
      () => 'nobody',
      () => 'in force',
      (r, w) =>
        w.week === r.planningWeek
          ? `Calculated ${r.safetyOrder}, used ${r.safetyOrderUsed} · Reason: ${r.safetyOrderReason}`
          : w.safety
    );
    expect(shown).toContain(
      `"Calculated ${FIGURE.safetyOrder}, used 0 · Reason: No call this week"`
    );
  });
});
