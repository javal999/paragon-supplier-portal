// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — EVENT STOCK SPLIT, the pure rules and ROP Fisik.
//
//   AC-1  strategic buffer 290 at 50% → PTI 145, supplier 145; 291 → 146 / 145.
//   AC-2  ROP Fisik 1,000 + PTI 145 = 1,145 against max stock 1,100: the
//         warning is true during the event; with the split gone the same ROP
//         Fisik is 1,000 and the warning is false. Max stock does not move.
//   AC-3  PTI 0% → ROP Fisik does not change, supplier keeps 290.
//   AC-8  one part missing → the quantity holds the other part and names the
//         missing one; no part available → no quantity is added.
//   AC-9  50% CNY and 30% Ramadan in the same week → 145, not 232.
//   AC-10 Ramadan to Lebaran weeks: 8 February 2027 to 8 March 2027.
//   AC-7  the split predicate refuses < 0, > 100 and a blank reason.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { OSIP_RULES } from './osipRules';
import { bufferModelA } from './bufferModelA';
import { osipSafety } from './osipSafetyRules';
import { osipRops } from './osipRopRules';
import {
  EVENT_STOCK_EVENTS,
  activeEventSplit,
  eventStockAboveMax,
  eventStockEffect,
  eventStockSplitKey,
  eventStockSplitRefusal,
  eventStockWindows,
  parseEventStockSplitKey
} from './eventStockSplitRules';
/** @import { EventStockSplitRow } from './eventStockSplitRules' */
/** @import { OsipRopInput } from './osipRopRules' */

const A = [100, 100, 100];
const B = [120, 120, 120];
const FESTIVE = [130, 130, 130];

/** The buffers of the PSC-4 worked example: Protection 80, festive 90, material 200, strategic 290. */
const buffers290 = () =>
  bufferModelA({
    ltpA: A,
    ltpB: B,
    ltpFestive: FESTIVE,
    leadTimeWeeks: 3,
    coverWeeks: 4,
    coverageWeeks: 2,
    materialOn: true
  });

/** A split row as the store keeps it. */
/** @param {import('./eventStockSplitRules').EventStockEventKind} kind @param {number} pct @returns {EventStockSplitRow} */
const splitRow = (kind, pct) => ({
  key: eventStockSplitKey(kind, 'sup-x', 'M-X'),
  kind,
  supplierId: 'sup-x',
  materialCode: 'M-X',
  pct,
  previous: null,
  reason: 'Agreed with the supplier',
  setAt: '2026-08-31T12:00:00.000Z',
  setBy: /** @type {any} */ ({ kind: 'UNATTRIBUTED', reason: 'NO_PERSON_IN_SESSION' })
});

/** @param {Partial<OsipRopInput>} [over] @returns {OsipRopInput} */
const pair = (over = {}) => ({
  supplierId: 'sup-x',
  materialCode: 'MAT-1',
  ltp: [600, 800, 700, 900],
  leadTimeWeeks: 4,
  mpq: 100,
  moq: 300,
  koli: 240,
  consumption: [1400, 2100, 700],
  supplyArea: 'jabodetabek',
  leadTimeSteps: [
    { step: 'machineQueue', days: 3 },
    { step: 'production', days: 7 },
    { step: 'delivery', days: 4 }
  ],
  ...over
});

/** @param {OsipRopInput} input @param {number} [level] */
const rops = (input, level = 4) => osipRops(input, osipSafety(input, OSIP_RULES), level);

describe('BL-482c — the 3 event kinds live in one place', () => {
  it('the kinds are CNY, Typhoon and Ramadan to Lebaran', () => {
    expect(EVENT_STOCK_EVENTS).toEqual(['CNY', 'Typhoon', 'Ramadan']);
  });

  it('the key is the kind of event, the supplier and the material — not a window', () => {
    expect(eventStockSplitKey('CNY', 'sup-007', 'PK-PETB-8802')).toBe('CNY|sup-007|PK-PETB-8802');
    expect(parseEventStockSplitKey('CNY|sup-007|PK-PETB-8802')).toEqual({
      kind: 'CNY',
      supplierId: 'sup-007',
      materialCode: 'PK-PETB-8802'
    });
    expect(parseEventStockSplitKey('Other|sup-007|PK-PETB-8802')).toBeNull();
    expect(parseEventStockSplitKey('CNY|sup-007')).toBeNull();
  });
});

describe('AC-1 — the split of the strategic buffer, PTI rounded up to a whole unit', () => {
  it('strategic buffer 290 and PTI 50%: PTI keeps 145 and the supplier 145', () => {
    const buffers = buffers290();
    expect(buffers.strategic.value).toBe(290);
    expect(eventStockEffect({ buffers, pct: 50, kind: 'CNY' })).toMatchObject({
      kind: 'CNY',
      pct: 50,
      total: 290,
      pti: 145,
      supplier: 145,
      available: true
    });
  });

  it('strategic buffer 291 and PTI 50%: PTI keeps 146 and the supplier 145 — both add up to 291', () => {
    const buffers = bufferModelA({
      ltpA: A,
      ltpB: B,
      ltpFestive: [130, 130, 131],
      leadTimeWeeks: 3,
      coverWeeks: 4,
      coverageWeeks: 2,
      materialOn: true
    });
    expect(buffers.strategic.value).toBe(291);
    const split = eventStockEffect({ buffers, pct: 50, kind: 'CNY' });
    expect(split.pti).toBe(146);
    expect(split.supplier).toBe(145);
    expect(split.pti + split.supplier).toBe(291);
  });
});

describe('AC-3 — PTI 0%: ROP Fisik does not change, the supplier keeps the whole buffer', () => {
  it('PTI 0% of 290 → PTI 0, supplier 290', () => {
    const split = eventStockEffect({ buffers: buffers290(), pct: 0, kind: 'CNY' });
    expect(split).toMatchObject({ total: 290, pti: 0, supplier: 290 });
  });

  it('ROP Fisik with PTI 0% equals ROP Fisik without a split', () => {
    const input = pair({ ltpFestive: [600, 800, 700, 1190] });
    const none = rops(input);
    const zero = rops({ ...input, eventStockPct: 0, eventStockKind: 'CNY' });
    expect(zero.ropFisik.value).toBe(none.ropFisik.value);
    expect(zero.eventStock.pti).toBe(0);
    expect(zero.eventStock.supplier).toBe(290);
  });
});

describe('AC-2 — ROP Fisik with PTI’s part above max stock warns; after the event it is back', () => {
  // pair(): LTP 600, 800, 700, 900; import f = 7 → ROP Fisik 1,000 (the
  // osipRopRules worked example). LTP Festive [600, 800, 700, 1,190] adds
  // max(0, 1,190 − 900) = 290 over the 4 lead-time weeks, Material Buffer off:
  // the strategic total is 290.
  const input = pair({ supplyArea: 'import', ltpFestive: [600, 800, 700, 1190] });

  it('ROP Fisik 1,000, PTI’s part 145 → ROP Fisik 1,145; max stock stays what it was', () => {
    const before = rops(input);
    expect(before.ropFisik.value).toBe(1000);
    expect(before.buffers.strategic.value).toBe(290);
    const during = rops({ ...input, eventStockPct: 50, eventStockKind: 'CNY' });
    expect(during.eventStock).toMatchObject({ kind: 'CNY', pct: 50, total: 290, pti: 145 });
    expect(during.ropFisik.value).toBe(1145);
    expect(during.ropFisik.base).toBe(1000);
    // Max (the DRC-10 figure osipRops computes) does not move with the event.
    expect(during.max).toEqual(before.max);
    // ROP Order does not change either (AC-5 at this level).
    expect(during.ropOrder).toEqual(before.ropOrder);
  });

  it('ROP Fisik 1,145 against max stock 1,100 warns; in the next week without the event 1,000 does not', () => {
    const during = rops({ ...input, eventStockPct: 50, eventStockKind: 'CNY' });
    expect(eventStockAboveMax({ ropFisik: during.ropFisik.value, maxStock: 1100 })).toBe(true);
    const after = rops({ ...input, eventStockPct: null, eventStockKind: null });
    expect(after.ropFisik.value).toBe(1000);
    expect(eventStockAboveMax({ ropFisik: after.ropFisik.value, maxStock: 1100 })).toBe(false);
  });

  it('at or below max stock does not warn', () => {
    expect(eventStockAboveMax({ ropFisik: 1100, maxStock: 1100 })).toBe(false);
    expect(eventStockAboveMax({ ropFisik: null, maxStock: 1100 })).toBe(false);
    expect(eventStockAboveMax({ ropFisik: 1000, maxStock: null })).toBe(false);
  });
});

describe('AC-8 — a missing part: the quantity holds the other part; no part: nothing is added', () => {
  it('LTP Festive missing while the Material Buffer is on: quantity holds the material part and names festive', () => {
    const buffers = bufferModelA({
      ltpA: A,
      ltpB: B,
      ltpFestive: null,
      leadTimeWeeks: 3,
      coverWeeks: 4,
      coverageWeeks: 2,
      materialOn: true
    });
    expect(buffers.strategic.value).toBe(200);
    const split = eventStockEffect({ buffers, pct: 50, kind: 'CNY' });
    expect(split).toMatchObject({
      available: true,
      total: 200,
      pti: 100,
      supplier: 100,
      missing: ['festive']
    });
  });

  it('no part available (festive missing, Material Buffer off): no quantity is added', () => {
    const buffers = bufferModelA({
      ltpA: A,
      ltpB: B,
      ltpFestive: null,
      leadTimeWeeks: 3,
      coverWeeks: 4,
      coverageWeeks: 2,
      materialOn: false
    });
    expect(buffers.strategic.value).toBe(0);
    const split = eventStockEffect({ buffers, pct: 50, kind: 'Ramadan' });
    expect(split).toMatchObject({
      available: false,
      total: 0,
      pti: 0,
      supplier: 0,
      missing: ['festive']
    });
  });
});

describe('AC-9 — two events in the same week: the highest PTI percentage counts once', () => {
  // The sample calendar: the CNY window 1–14 Feb 2027 touches the week of
  // 8 Feb 2027, and Ramadan 2027 starts on Monday 8 Feb 2027.
  const windows = eventStockWindows(
    [{ id: 'CNY|2027-02-01', kind: 'CNY', startsOn: '2027-02-01', endsOn: '2027-02-14' }],
    [{ start: '2027-02-08', eid: '2027-03-10' }]
  );

  it('50% for Chinese New Year and 30% for Ramadan both run in the week of 8 February 2027', () => {
    const running = windows.filter((w) => w.weeks.includes('2027-02-08')).map((w) => w.kind);
    expect(running).toEqual(['CNY', 'Ramadan']);
  });

  it('PTI’s part is 145 (50% of 290), not 232 (50% + 30% of 290)', () => {
    const active = activeEventSplit({
      week: '2027-02-08',
      windows,
      splits: { CNY: splitRow('CNY', 50), Ramadan: splitRow('Ramadan', 30) }
    });
    expect(active).toMatchObject({
      kind: 'CNY',
      pct: 50,
      startsOn: '2027-02-01',
      endsOn: '2027-02-14'
    });
    const split = eventStockEffect({
      buffers: buffers290(),
      pct: /** @type {number} */ (active?.pct),
      kind: /** @type {any} */ (active?.kind)
    });
    expect(split.pti).toBe(145);
    expect(split.pti).not.toBe(232);
  });

  it('the other way round, Ramadan 60% and CNY 40%: Ramadan counts', () => {
    const active = activeEventSplit({
      week: '2027-02-08',
      windows,
      splits: { CNY: splitRow('CNY', 40), Ramadan: splitRow('Ramadan', 60) }
    });
    expect(active).toMatchObject({ kind: 'Ramadan', pct: 60 });
  });
});

describe('AC-10 — Ramadan to Lebaran: the hub week of the first day of Ramadan to the hub week of Lebaran', () => {
  const windows = eventStockWindows([], [{ start: '2027-02-08', eid: '2027-03-10' }]);
  const ramadan = windows.find((w) => w.kind === 'Ramadan');
  const splits = { Ramadan: splitRow('Ramadan', 50) };

  it('the weeks are 8 February 2027 to 8 March 2027, and neither the week before nor after', () => {
    expect(ramadan?.weeks[0]).toBe('2027-02-08');
    expect(ramadan?.weeks[ramadan.weeks.length - 1]).toBe('2027-03-08');
    expect(activeEventSplit({ week: '2027-02-01', windows, splits })).toBeNull();
    expect(activeEventSplit({ week: '2027-02-08', windows, splits })?.kind).toBe('Ramadan');
    expect(activeEventSplit({ week: '2027-03-08', windows, splits })?.kind).toBe('Ramadan');
    expect(activeEventSplit({ week: '2027-03-15', windows, splits })).toBeNull();
  });

  it('the window runs from the Monday of its first week to the Sunday of its last week, like eventWeeks', () => {
    const midweek = eventStockWindows(
      [{ id: 'Typhoon|2026-09-02', kind: 'Typhoon', startsOn: '2026-09-02', endsOn: '2026-09-10' }],
      []
    )[0];
    expect(midweek.weeks).toEqual(['2026-08-31', '2026-09-07']);
  });
});

describe('AC-7 — the split predicate, the same one the form and the command layer call', () => {
  it('refuses a percentage below 0 or above 100', () => {
    expect(eventStockSplitRefusal({ pct: -1, reason: 'Season cover' })).toMatch(
      /EVENT_STOCK_SPLIT_PCT_INVALID: the percentage is below 0/
    );
    expect(eventStockSplitRefusal({ pct: 100.5, reason: 'Season cover' })).toMatch(
      /EVENT_STOCK_SPLIT_PCT_INVALID: the percentage is above 100/
    );
    expect(eventStockSplitRefusal({ pct: '50', reason: 'Season cover' })).toMatch(
      /EVENT_STOCK_SPLIT_PCT_INVALID: a percentage is expected/
    );
  });

  it('refuses a split without a reason', () => {
    expect(eventStockSplitRefusal({ pct: 50, reason: '   ' })).toMatch(
      /EVENT_STOCK_SPLIT_REASON_REQUIRED/
    );
    expect(eventStockSplitRefusal({ pct: 50 })).toMatch(/EVENT_STOCK_SPLIT_REASON_REQUIRED/);
  });

  it('accepts 0% and 100% with a reason', () => {
    expect(eventStockSplitRefusal({ pct: 0, reason: 'All kept by the supplier' })).toBeNull();
    expect(eventStockSplitRefusal({ pct: 100, reason: 'All kept by PTI' })).toBeNull();
    expect(eventStockSplitRefusal({ pct: 50, reason: 'Half each' })).toBeNull();
  });
});
