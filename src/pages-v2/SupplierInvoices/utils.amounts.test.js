import { describe, expect, it } from 'vitest';
import { checkInvoicePrices } from '@services/transitions';
import { applyAmounts, correctionLines, defaultLineAmount, lineKey } from './utils';

/** @param {string} m @param {number} quantity @param {number} unitPrice */
const line = (m, quantity, unitPrice) => ({
  receiptId: 'gr-1',
  grNumber: 'GR-1',
  materialCode: m,
  description: m,
  quantity,
  unitPrice
});

describe('applyAmounts (BL-75, Proposed)', () => {
  it('bills an untouched line at quantity × PO unit price and sums the lines to the total', () => {
    const lines = [line('A', 10, 1500), line('B', 3, 2500.5)];
    const out = applyAmounts(lines, {});
    expect(out.valid).toBe(true);
    expect(out.total).toBe(22501.5);
    expect(out.lines.map((l) => l.billedAmount)).toEqual([15000, 7501.5]);
  });

  it('a typed amount replaces the default for that line only', () => {
    const lines = [line('A', 10, 1500), line('B', 3, 2500)];
    const out = applyAmounts(lines, { [lineKey(lines[0])]: '16000' });
    expect(out.lines.map((l) => l.billedAmount)).toEqual([16000, 7500]);
    expect(out.total).toBe(23500);
  });

  it('refuses a blank, an ambiguous token and a zero, naming no total from them', () => {
    const lines = [line('A', 10, 1500)];
    const k = lineKey(lines[0]);
    expect(applyAmounts(lines, { [k]: '' }).valid).toBe(false);
    expect(applyAmounts(lines, { [k]: '1.500' }).valid).toBe(false);
    expect(applyAmounts(lines, { [k]: '0' }).valid).toBe(false);
  });

  it('is not valid with no lines, or with an unreadable quantity', () => {
    expect(applyAmounts([], {}).valid).toBe(false);
    expect(applyAmounts([line('A', NaN, 1500)], {}).valid).toBe(false);
    expect(Number.isNaN(defaultLineAmount({ quantity: NaN, unitPrice: 1 }))).toBe(true);
  });
});

describe('correctionLines (the correction form takes one total, !130-1)', () => {
  /** @param {ReturnType<typeof line>} l @param {number} billedAmount */
  const stated = (l, billedAmount) => ({ ...l, billedAmount });
  const amounts = (/** @type {ReturnType<typeof correctionLines>} */ lines) =>
    lines.map((l) => l.billedAmount);
  // A at its price, B billed a little above it.
  const returned = [stated(line('A', 10, 1500), 15000), stated(line('B', 4, 2500), 10100)];

  it('keeps the stated amounts while the quantities and the total stand', () => {
    expect(amounts(correctionLines(returned, returned, 25100))).toEqual([15000, 10100]);
  });

  it('drops the amount of a line whose quantity changed, and keeps the others', () => {
    const corrected = [{ ...returned[0], quantity: 8 }, returned[1]];
    const out = correctionLines(returned, corrected, 8 * 1500 + 10100);
    expect(amounts(out)).toEqual([undefined, 10100]);
    expect(out.map((l) => l.quantity)).toEqual([8, 4]);
  });

  it('drops every amount when the lines do not add up to the new total', () => {
    expect(amounts(correctionLines(returned, returned, 25000))).toEqual([undefined, undefined]);
    const corrected = [{ ...returned[0], quantity: 8 }, returned[1]];
    expect(amounts(correctionLines(returned, corrected, 24000))).toEqual([undefined, undefined]);
  });

  it('a total left as it was keeps the old amounts, which show the line that is off', () => {
    const corrected = [{ ...returned[0], quantity: 8 }, returned[1]];
    expect(amounts(correctionLines(returned, corrected, 25100))).toEqual([15000, 10100]);
  });

  it('a total left as it was still matches when the line that changed allows the difference', () => {
    const mixed = [
      { ...stated(line('A', 100, 1500), 150000), contractNumber: 'CTR-1' },
      stated(line('B', 100, 2500), 250000)
    ];
    const corrected = [mixed[0], { ...mixed[1], quantity: 99 }];
    const lines = correctionLines(mixed, corrected, 400000);
    expect(checkInvoicePrices({ amount: 400000, lines }).held).toBe(false);
  });

  it('quantities moved between two lines at one price match on the same total', () => {
    const two = [stated(line('A', 10, 1500), 15000), stated(line('B', 4, 1500), 6000)];
    const corrected = [
      { ...two[0], quantity: 4 },
      { ...two[1], quantity: 10 }
    ];
    expect(amounts(correctionLines(two, corrected, 21000))).toEqual([undefined, undefined]);
  });

  it('leaves lines without a stated amount as they are', () => {
    const plain = [line('A', 10, 1500), line('B', 4, 2500)];
    expect(correctionLines(plain, plain, 25000)).toEqual(plain);
    expect(correctionLines(plain, plain, 26000)).toEqual(plain);
  });

  it('bills a single line at the total, right or wrong', () => {
    const one = [stated(line('A', 10, 1500), 15000)];
    const corrected = [{ ...one[0], quantity: 8 }];
    expect(amounts(correctionLines(one, corrected, 12000))).toEqual([12000]);
    expect(amounts(correctionLines(one, corrected, 13000))).toEqual([13000]);
  });
});
