// The supplier user test is opt-in: only the test link turns on the prepared
// setup and the saved work. Everything else must run as the portal always did.
import { afterEach, describe, expect, it } from 'vitest';
import {
  UT_MODE_KEY,
  UT_SUPPLIER_HASH,
  hashUtLogin,
  isUtMode,
  isWorkKept,
  resolveUtMode,
  setUtMode,
  setWorkKept,
  verifyUtSupplier
} from './utMode';
/** @import { UtStorage } from './utMode' */

const SAVED = ['paragon.utLog', 'paragon.utLog.skipped'];

/**
 * @param {Record<string, string>} [seed]
 * @returns {UtStorage & { data: Map<string, string> }}
 */
const memoryStorage = (seed = {}) => {
  /** @type {Map<string, string>} */
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key)
  };
};

/** A store that reads but refuses every write, as a full or restricted one does. */
const readOnlyStorage = (/** @type {Record<string, string>} */ seed = {}) => {
  const inner = memoryStorage(seed);
  return {
    ...inner,
    setItem: () => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    }
  };
};

const OFF = { setup: false, keep: false };

describe('resolveUtMode', () => {
  it('a visit with no link and no memory is the normal portal', () => {
    const storage = memoryStorage();
    expect(resolveUtMode(storage, { search: '', hash: '#/login' }, SAVED)).toEqual(OFF);
    expect(storage.data.size).toBe(0);
  });

  it('the test link in the hash route starts the mode and the browser remembers it', () => {
    const storage = memoryStorage();
    expect(resolveUtMode(storage, { search: '', hash: '#/login?ut=1' }, SAVED)).toEqual({
      setup: true,
      keep: true
    });
    expect(storage.data.get(UT_MODE_KEY)).toBe('1');
  });

  it('the test link in the search part works the same way', () => {
    const storage = memoryStorage();
    expect(resolveUtMode(storage, { search: '?ut=1', hash: '#/login' }, SAVED)).toEqual({
      setup: true,
      keep: true
    });
  });

  it('a link shared with a slash after the 1 still starts the mode, and one after the 0 leaves it', () => {
    const storage = memoryStorage();
    const link = new URL('https://portal.example/?ut=1/#/login/');
    expect(resolveUtMode(storage, link, SAVED).setup).toBe(true);
    expect(resolveUtMode(storage, { search: '?ut=0/' }, SAVED).setup).toBe(false);
    expect(resolveUtMode(memoryStorage(), { search: '?ut=11/' }, SAVED).setup).toBe(false);
  });

  it('a later visit with no link continues the mode', () => {
    const storage = memoryStorage({ [UT_MODE_KEY]: '1' });
    expect(resolveUtMode(storage, { search: '', hash: '#/supplier/home' }, SAVED)).toEqual({
      setup: true,
      keep: true
    });
  });

  it('ut=0 leaves the mode and clears the flag and the saved work', () => {
    const storage = memoryStorage({
      [UT_MODE_KEY]: '1',
      'paragon.utLog': '[{}]',
      'paragon.utLog.skipped': '[{}]',
      'paragon.other': 'stays'
    });
    expect(resolveUtMode(storage, { search: '', hash: '#/login?ut=0' }, SAVED)).toEqual(OFF);
    expect([...storage.data.keys()]).toEqual(['paragon.other']);
  });

  it('a value other than 1 or 0 changes nothing', () => {
    const storage = memoryStorage({ [UT_MODE_KEY]: '1' });
    expect(resolveUtMode(storage, { search: '?ut=yes', hash: '' }, SAVED)).toEqual({
      setup: true,
      keep: true
    });
    expect(resolveUtMode(memoryStorage(), { search: '?ut=yes', hash: '' }, SAVED)).toEqual(OFF);
  });

  it('a browser that refuses writes still gets the setup, but does not promise to keep work', () => {
    const storage = readOnlyStorage();
    expect(resolveUtMode(storage, { search: '', hash: '#/login?ut=1' }, SAVED)).toEqual({
      setup: true,
      keep: false
    });
    expect(storage.data.has(UT_MODE_KEY)).toBe(false);
  });

  it('a browser with no storage at all gets the setup and no promise', () => {
    expect(resolveUtMode(null, { search: '?ut=1', hash: '' }, SAVED)).toEqual({
      setup: true,
      keep: false
    });
    expect(resolveUtMode(null, { search: '', hash: '' }, SAVED)).toEqual(OFF);
  });

  it('a remembered mode in a browser that now refuses writes does not continue', () => {
    const storage = readOnlyStorage({ [UT_MODE_KEY]: '1' });
    expect(resolveUtMode(storage, { search: '', hash: '' }, SAVED)).toEqual(OFF);
  });

  it('a store whose read throws is the normal portal', () => {
    const storage = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked');
      }
    };
    expect(resolveUtMode(storage, { search: '', hash: '' }, SAVED)).toEqual(OFF);
  });
});

describe('isWorkKept', () => {
  afterEach(() => setWorkKept(false));

  it('is false until startup says the work is kept', () => {
    expect(isWorkKept()).toBe(false);
    setWorkKept(true);
    expect(isWorkKept()).toBe(true);
  });
});

describe('isUtMode', () => {
  afterEach(() => setUtMode(false));

  it('is false until startup says the test mode is on', () => {
    expect(isUtMode()).toBe(false);
    setUtMode(true);
    expect(isUtMode()).toBe(true);
  });
});

describe('verifyUtSupplier', () => {
  // Throwaway values: the real pair is never written in the source or the tests.
  it('accepts the pair that hashes to the expected value, and only that pair', async () => {
    const expected = await hashUtLogin('some-user', 'some-pass');
    expect(await verifyUtSupplier('some-user', 'some-pass', expected)).toBe(true);
    expect(await verifyUtSupplier('some-user', 'other-pass', expected)).toBe(false);
    expect(await verifyUtSupplier('other-user', 'some-pass', expected)).toBe(false);
    expect(await verifyUtSupplier('', '', expected)).toBe(false);
  });

  it('ignores case and spaces in the username, never in the password', async () => {
    const expected = await hashUtLogin('some-user', 'Some-Pass');
    expect(await verifyUtSupplier('  Some-User ', 'Some-Pass', expected)).toBe(true);
    expect(await verifyUtSupplier('some-user', 'some-pass', expected)).toBe(false);
  });

  it('refuses the empty pair against the stored hash', async () => {
    expect(UT_SUPPLIER_HASH).toMatch(/^[0-9a-f]{64}$/);
    expect(await verifyUtSupplier('', '')).toBe(false);
  });
});
