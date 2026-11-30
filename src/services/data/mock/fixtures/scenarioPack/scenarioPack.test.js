// ────────────────────────────────────────────────────────────────────────────
// SCENARIO DATA PACK — the registry covers S1 to S9, and the two sample-backed
// scenarios re-derive their golden figures at the pack's December 2026 week.
//
// The figures are not typed into a page: every one is read from
// `allDemandAnticipationWithSupply(SCENARIO_AS_OF)`, the same read the Demand
// anticipation page uses. A change to the sample data or a rule fails this
// test and moves the registry in the same commit.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { allDemandAnticipationWithSupply } from '@services/data/mock/supplyBelowDemandReadModel';
import { SCENARIO_AS_OF, SCENARIO_META, SCENARIO_REGISTRY } from './index';

const EXPECTED_IDS = [
  'SCN-S1',
  'SCN-S2',
  'SCN-S3',
  'SCN-S4',
  'SCN-S5',
  'SCN-S6',
  'SCN-S7',
  'SCN-S8',
  'SCN-S9'
];

/** @param {string} id */
const byId = (id) => {
  const entry = SCENARIO_REGISTRY.find((s) => s.id === id);
  if (!entry) throw new Error(`scenario ${id} is not in the registry`);
  return entry;
};

const rowsAtPackWeek = () => allDemandAnticipationWithSupply(SCENARIO_AS_OF);

/**
 * @param {readonly import('@services/transitions/supplyBelowDemandRules').DemandAnticipationSupplyRow[]} rows
 * @param {string} supplierId
 * @param {string} materialCode
 */
const pair = (rows, supplierId, materialCode) => {
  const row = rows.find((r) => r.supplierId === supplierId && r.materialCode === materialCode);
  if (!row) throw new Error(`no row for ${supplierId} × ${materialCode}`);
  return row;
};

describe('scenario pack registry', () => {
  it('covers S1 to S9 once, each at the December 2026 Monday', () => {
    expect(SCENARIO_REGISTRY.map((s) => s.id)).toEqual(EXPECTED_IDS);
    for (const scenario of SCENARIO_REGISTRY) {
      expect(scenario.asOf).toBe(SCENARIO_AS_OF);
      expect(scenario.asOf.slice(0, 10)).toBe('2026-12-07');
      expect(new Date(scenario.asOf).getUTCDay()).toBe(1);
      expect(SCENARIO_META[scenario.id]).toMatchObject({
        asOf: scenario.asOf,
        status: scenario.status,
        seededBy: scenario.seededBy
      });
    }
  });

  it('S1: one supplier, two codes, and the total is the sum of the two figures', () => {
    const s1 = byId('SCN-S1');
    const rows = rowsAtPackWeek().filter(
      (r) => s1.supplierIds.includes(r.supplierId) && s1.materialCodes.includes(r.materialCode)
    );
    expect(rows.map((r) => r.materialCode).sort()).toEqual([...s1.materialCodes].sort());
    expect(rows.every((r) => r.planningWeek === s1.expected.planningWeek)).toBe(true);
    const firstWeek = s1.expected.firstWeek ?? {};
    for (const code of s1.materialCodes) {
      expect(pair(rows, 'sup-007', code).weeks[0]?.qty).toBe(firstWeek[code]);
    }
    const total = rows.reduce((sum, r) => sum + (r.weeks[0]?.qty ?? 0), 0);
    expect(total).toBe(s1.expected.supplierTotalFirstWeek);
  });

  it('S2: one material, two suppliers, and the shares add to 1', () => {
    const s2 = byId('SCN-S2');
    const rows = rowsAtPackWeek().filter((r) => s2.materialCodes.includes(r.materialCode));
    expect(rows.map((r) => r.supplierId).sort()).toEqual([...s2.supplierIds].sort());
    const shares = rows.map((r) => r.share ?? 0);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 6);
    const firstWeek = s2.expected.firstWeek ?? {};
    for (const supplierId of s2.supplierIds) {
      expect(pair(rows, supplierId, s2.materialCodes[0]).weeks[0]?.qty).toBe(firstWeek[supplierId]);
    }
  });

  it('S5: the December SSTP read carries the planning week to W01', () => {
    const s5 = byId('SCN-S5');
    const row = pair(rowsAtPackWeek(), 'sup-007', '2000028400');
    expect(s5.seededBy).toBe('pending');
    expect(row.planningWeek).toBe(s5.expected.planningWeek);
    expect(row.plan?.totalDa).toBe(s5.expected.totalDa);
    expect(row.plan?.ospo).toBe(s5.expected.ospo);
    expect(row.plan?.absorbedLastWeek).toBe(s5.expected.absorbedLastWeek);
    expect(row.plan?.unabsorbed).toBe(s5.expected.unabsorbed);
    expect(row.plan?.carry).toMatchObject(s5.expected.carry ?? {});
    for (const [week, qty] of Object.entries(s5.expected.firstWeeks ?? {})) {
      expect(row.weeks.find((w) => w.week === week)?.qty).toBe(qty);
    }
  });
});
