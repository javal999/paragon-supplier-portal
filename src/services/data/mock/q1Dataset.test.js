// The Q1 2027 data set read through the portal itself: the link is opened, the
// modules load fresh, and the portal's own figures must equal the timeline's.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DATASET_KEY, q1Monday } from '@lib/datasetMode';

/** @param {number} week */
async function open(week) {
  localStorage.setItem(DATASET_KEY, `q1-2027|${week}`);
  vi.resetModules();
  const { seedQ1 } = await import('./q1Seed');
  expect((await seedQ1()).refused).toEqual([]);
  const { q1Tracks } = await import('./fixtures/q1/timeline');
  return q1Tracks();
}

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe('Q1 2027 data set in the portal', () => {
  it.each([1, 6, 12])(
    'week %i: clock, stock, open PO, call-offs and LTP are the timeline’s',
    async (week) => {
      const tracks = await open(week);
      const { sdcClock } = await import('../../sdc');
      expect(sdcClock.now().slice(0, 10)).toBe(q1Monday(week));

      const { allDemandAnticipation } = await import('./demandAnticipationReadModel');
      const rows = allDemandAnticipation();
      expect(rows.map((r) => r.materialCode).sort()).toEqual(
        tracks.map((t) => t.material.code).sort()
      );
      for (const { material: m, weeks } of tracks) {
        const row = /** @type {(typeof rows)[number]} */ (
          rows.find((r) => r.materialCode === m.code)
        );
        const w = weeks[week - 1];
        expect(row.today.soh).toBe(w.opening);
        // This morning's call-offs are out, so the open PO is the week's closing figure.
        expect(row.today.ospo).toBe(w.ospoClosing);
        expect(row.today.weeks[0].ltp).toBe(w.ltp);
        expect(row.today.cycleStock).toBe(w.cycleStock);
        expect(row.today.safetyOrder).toBe(w.safetyOrder);
      }
    },
    30_000
  );

  it('plans the running materials as existing ones, and only the phase-in code as new', async () => {
    const tracks = await open(5);
    const { osipRopInputs } = await import('./osipRopReadModel');
    const rop = osipRopInputs(tracks.map((t) => t.material.code));
    const isNew = [...rop].filter(([, r]) => r.npd.firstOrderFulfilled.npd).map(([code]) => code);
    expect(isNew).toEqual(['PK-PIPO-7702']);
  });

  it('leaves the normal sample data alone when the link is not open', async () => {
    localStorage.clear();
    vi.resetModules();
    const { DECLARED_PRESENT } = await import('../fixturePresent');
    const { purchaseOrderStore } = await import('./stores/purchaseOrderStore');
    const { MATERIAL_MASTER } = await import('../../sdc/fixtures');
    expect(DECLARED_PRESENT).toBe('2026-08-31');
    expect(purchaseOrderStore.get('po-1910')).toBeDefined();
    expect(Object.keys(MATERIAL_MASTER)).not.toContain('PK-PIPO-7702');
  });
});
