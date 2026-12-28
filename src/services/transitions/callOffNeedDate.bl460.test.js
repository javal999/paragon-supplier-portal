// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — the default call-off need date comes from ROP Fisik, not the
// forecast week. One test per acceptance criterion for the shared rule.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { defaultCallOffNeedDate, incomingCallOffDeliveries } from './callOffNeedDate';

describe('BL-460 · default call-off need date from ROP Fisik', () => {
  it('AC-1 · stock 900 at or below ROP Fisik 1,000 with f 2: today + 2 = 30 Dec 2026', () => {
    expect(
      defaultCallOffNeedDate({
        today: '2026-12-28',
        soh: 900,
        ropFisik: 1000,
        demandPerDay: 0,
        fDays: 2,
        incoming: []
      })
    ).toMatchObject({
      needDate: '2026-12-30',
      reachDate: '2026-12-28',
      atOrBelow: true,
      missingRopFisik: false,
      missingF: false,
      noDemand: false
    });
  });

  it('AC-2 · stock 1,600 above ROP Fisik 1,000 with demand 100/day and f 2: reaches 3 Jan 2027, need 5 Jan 2027', () => {
    expect(
      defaultCallOffNeedDate({
        today: '2026-12-28',
        soh: 1600,
        ropFisik: 1000,
        demandPerDay: 100,
        fDays: 2,
        incoming: []
      })
    ).toMatchObject({
      needDate: '2027-01-05',
      reachDate: '2027-01-03',
      atOrBelow: false
    });
  });

  it('AC-3 · a released call-off of 500 arriving 30 Dec 2026 moves the projection and the need date to 10 Jan 2027', () => {
    expect(
      defaultCallOffNeedDate({
        today: '2026-12-28',
        soh: 1600,
        ropFisik: 1000,
        demandPerDay: 100,
        fDays: 2,
        incoming: [{ date: '2026-12-30', quantity: 500 }]
      })
    ).toMatchObject({
      needDate: '2027-01-10',
      reachDate: '2027-01-08',
      atOrBelow: false
    });
  });

  it('AC-5 · a material without f has no default date and flags the missing replenishment cycle', () => {
    expect(
      defaultCallOffNeedDate({
        today: '2026-12-28',
        soh: 1600,
        ropFisik: 1000,
        demandPerDay: 100,
        fDays: null,
        incoming: []
      })
    ).toMatchObject({
      needDate: '',
      reachDate: null,
      missingRopFisik: false,
      missingF: true
    });
    expect(
      defaultCallOffNeedDate({
        today: '2026-12-28',
        soh: 1600,
        ropFisik: null,
        demandPerDay: 100,
        fDays: 2,
        incoming: []
      })
    ).toMatchObject({ needDate: '', missingRopFisik: true, missingF: false });
  });

  it('AC-6 · zero demand above ROP Fisik leaves the date empty with an explanation and returns at once', () => {
    expect(
      defaultCallOffNeedDate({
        today: '2026-12-28',
        soh: 1600,
        ropFisik: 1000,
        demandPerDay: 0,
        fDays: 2,
        incoming: []
      })
    ).toMatchObject({
      needDate: '',
      reachDate: null,
      atOrBelow: false,
      noDemand: true
    });
  });

  it('incoming · released call-off deliveries are scheduled at their agreed dates, less what was already received', () => {
    const callOff = {
      id: 'co-test',
      materialCode: 'M',
      status: 'Awaiting Confirmation',
      needDate: '2026-12-30',
      quantity: 500
    };
    const result = {
      callOffId: 'co-test',
      seq: 0,
      approvedDate: '2026-12-30',
      approvedQty: 500,
      basis: 'receipt',
      quantity: 200
    };
    expect(
      incomingCallOffDeliveries(/** @type {any} */ ([callOff]), /** @type {any} */ ([result]), 'M')
    ).toEqual([{ date: '2026-12-30', quantity: 300 }]);
  });
});
