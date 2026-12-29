import { describe, expect, it } from 'vitest';
import { DATASET_KEY, datasetHref, q1Monday, resolveDatasetWeek } from './datasetMode';
import { UT_MODE_KEY } from './utMode';

/** @param {Record<string, string>} [seed] */
function memory(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (/** @type {string} */ k) => m.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void m.set(k, v),
    removeItem: (/** @type {string} */ k) => void m.delete(k)
  };
}

describe('Q1 2027 data set — the link', () => {
  it('is off without a link, and on with one, remembered for the next load', () => {
    const s = memory();
    expect(resolveDatasetWeek(s, { search: '' })).toBeNull();
    expect(resolveDatasetWeek(s, { search: '?data=q1-2027&week=7' })).toBe(7);
    expect(resolveDatasetWeek(s, { search: '' })).toBe(7);
  });

  it('reads the link after the hash route, and an impossible week is week 1', () => {
    expect(resolveDatasetWeek(memory(), { hash: '#/login?data=q1-2027&week=12' })).toBe(12);
    for (const week of ['0', '13', 'x', '1.5'])
      expect(resolveDatasetWeek(memory(), { search: `?data=q1-2027&week=${week}` })).toBe(1);
  });

  it('data=default leaves it', () => {
    const s = memory({ [DATASET_KEY]: 'q1-2027|4' });
    expect(resolveDatasetWeek(s, { search: '?data=default' })).toBeNull();
    expect(resolveDatasetWeek(s, { search: '' })).toBeNull();
  });

  it('the supplier user test always wins', () => {
    const s = memory({ [DATASET_KEY]: 'q1-2027|4' });
    expect(resolveDatasetWeek(s, { hash: '#/login?ut=1' })).toBeNull();
    const inTest = memory({ [UT_MODE_KEY]: '1' });
    expect(resolveDatasetWeek(inTest, { search: '?data=q1-2027&week=2' })).toBeNull();
    expect(resolveDatasetWeek(inTest, { search: '?data=q1-2027&week=2&ut=0' })).toBe(2);
  });

  it('still opens from the link when storage is refused', () => {
    const refused = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
      removeItem: () => {
        throw new Error('no');
      }
    };
    expect(resolveDatasetWeek(refused, { search: '?data=q1-2027&week=3' })).toBe(3);
    expect(resolveDatasetWeek(refused, { search: '' })).toBeNull();
  });

  it('weeks are the Mondays of ISO W01 to W12', () => {
    expect([1, 5, 12].map(q1Monday)).toEqual(['2027-01-04', '2027-02-01', '2027-03-22']);
  });

  it('the week link keeps the page and drops an old query', () => {
    const at = { pathname: '/', hash: '#/buyer/call-offs?x=1' };
    expect(datasetHref(5, at)).toBe('/?data=q1-2027&week=5#/buyer/call-offs');
    expect(datasetHref(null, at)).toBe('/?data=default#/buyer/call-offs');
  });
});
