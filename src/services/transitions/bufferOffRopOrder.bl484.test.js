// BL-484 (PEX-13 BR-05, CLO-8 BR-06): a protection buffer that the planner
// switched off leaves ROP Order. PEX-13 AC-01: LTP A 100 KG a week, LTP B 130 KG,
// 7 weeks lead time, 4 cover weeks: ROP Order is 820 KG, and 700 KG when off.
import { describe, expect, it } from 'vitest';
import { bufferModelA, ropOrderAdders } from './bufferModelA';
import { osipRops } from './osipRopRules';
/** @import { OsipSafetyFigures, OsipSafetyInput } from './osipSafetyRules' */

const LEAD = 7;
/** @param {number} n */
const flat = (n) => Array.from({ length: LEAD }, () => n);

/** @type {OsipSafetyFigures} */
const safety = {
  safetyOn: true,
  safetyOrder: { value: 0, sd: 0, roundTo: 1, unavailable: null },
  fisik: {
    value: 0,
    demandPerDay: 10,
    consumptionPerDay: 10,
    ltpPerDay: 10,
    f: 7,
    unavailable: null
  },
  flags: []
};

/** @param {Partial<OsipSafetyInput>} [over] */
const rops = (over = {}) =>
  osipRops(
    {
      supplierId: 'sup-x',
      materialCode: 'M-X',
      ltp: flat(100),
      ltpB: flat(130),
      ltpFestive: null,
      leadTimeWeeks: LEAD,
      mpq: 1,
      moq: 1,
      koli: 10,
      consumption: [],
      supplyArea: 'import',
      coverWeeks: 4,
      ...over
    },
    safety,
    4
  );

describe('BL-484 · the protection buffer switch acts on ROP Order', () => {
  it('PEX-13 AC-01 · 820 KG with the switch on or never set, 700 KG with it off', () => {
    expect(rops().ropOrder.value).toBe(820);
    expect(rops({ protectionOn: true }).ropOrder.value).toBe(820);
    const off = rops({ protectionOn: false });
    expect(off.ropOrder.value).toBe(700);
    expect(off.ropOrder.protection).toBe(0);
    expect(off.buffers.protectionOn).toBe(false);
  });

  it('switched back on, the buffer returns: 820 → 700 → 820', () => {
    const values = [true, false, true].map((protectionOn) => rops({ protectionOn }).ropOrder.value);
    expect(values).toEqual([820, 700, 820]);
  });

  it('the strategic buffer stays in when the protection buffer is off', () => {
    const over = { ltpFestive: flat(110), materialBufferOn: true, coverageWeeks: 2 };
    const on = rops({ ...over, protectionOn: true });
    const off = rops({ ...over, protectionOn: false });
    // Festive (110 − 100) × 7 = 70, material 2 × 100 = 200.
    expect(on.ropOrder.strategic).toBe(270);
    expect(off.ropOrder.strategic).toBe(270);
    expect(on.ropOrder.value).toBe(820 + 270);
    expect(off.ropOrder.value).toBe(700 + 270);
    expect(ropOrderAdders(off.buffers)).toBe(270);
  });

  it('LTP B missing · on reads "not available" (null), off reads the planner’s 0', () => {
    const on = rops({ ltpB: null, protectionOn: true });
    const off = rops({ ltpB: null, protectionOn: false });
    expect(on.ropOrder.protection).toBeNull();
    expect(on.buffers.protectionOn).toBe(true);
    expect(off.ropOrder.protection).toBe(0);
    expect(off.buffers.protectionOn).toBe(false);
    // The input itself is still missing, whatever the switch says.
    expect(on.buffers.protection.value).toBeNull();
    expect(off.buffers.protection.value).toBeNull();
    expect(on.ropOrder.value).toBe(700);
    expect(off.ropOrder.value).toBe(700);
  });

  it('ROP Fisik and max stock are equal with the switch on and off', () => {
    const on = rops({ protectionOn: true });
    const off = rops({ protectionOn: false });
    expect(off.ropFisik).toEqual(on.ropFisik);
    expect(off.max).toEqual(on.max);
  });

  it('ropOrderAdders adds 0 for a buffer that is off, and the model keeps its size', () => {
    const input = { ltpA: flat(100), ltpB: flat(130), ltpFestive: null, leadTimeWeeks: LEAD };
    expect(ropOrderAdders(bufferModelA(input))).toBe(120);
    const off = bufferModelA({ ...input, protectionOn: false });
    expect(ropOrderAdders(off)).toBe(0);
    expect(off.protection.value).toBe(120);
  });
});
