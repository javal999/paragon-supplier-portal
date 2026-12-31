// User-test supplier accounts: what opens one, what is stored, what ships.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { INVENTED_ACCOUNT, SAMPLE_CODES } from '@test/utAccountFixture';
import { labelOf, uomOf } from '@services/sdc/materialMaster';
import { zoneLengthsFor } from '@services/transitions/forecastConfig';
import { staleOverrideKey } from '@services/transitions/hubSettings';
import { seatKeyFor } from '@services/stores/noticeReadsStore';
import { NO_PERSON } from '@context/noPerson';
import { KDF_ITERATIONS, deriveAccountKey, newSalt, sealEntry } from './utAccountCrypto';
import { UT_ACCOUNT_DATA } from './utAccountData';
import {
  UT_ACCOUNT_KEY,
  readSavedUtAccount,
  sampleCodeOf,
  setUtAccount,
  unlockUtAccount,
  utSupplierName
} from './utAccount';
/** @import { SealedAccounts } from './utAccountCrypto' */

const FAST = 10;
const OTHER = { ...INVENTED_ACCOUNT, id: 'test0002', supplierName: 'OTHER INVENTED' };
/** @type {SealedAccounts} */
let accounts;

beforeAll(async () => {
  const salt = newSalt();
  accounts = {
    salt,
    entries: [
      await sealEntry(
        await deriveAccountKey('invented', 'AAAAA-BBBBB', salt, FAST),
        INVENTED_ACCOUNT
      ),
      await sealEntry(await deriveAccountKey('other', 'CCCCC-DDDDD', salt, FAST), OTHER)
    ]
  };
});
afterEach(() => setUtAccount(null));

const unlock = (/** @type {string} */ user, /** @type {string} */ password) =>
  unlockUtAccount(user, password, accounts, FAST);

describe('unlockUtAccount', () => {
  it('opens each account with its own pair, and only that account', async () => {
    expect(await unlock('invented', 'AAAAA-BBBBB')).toEqual(INVENTED_ACCOUNT);
    expect(await unlock('other', 'CCCCC-DDDDD')).toEqual(OTHER);
  });

  it('ignores case, spaces and dashes, as the password is read from a card', async () => {
    expect(await unlock(' Invented ', 'aaaaa bbbbb')).toEqual(INVENTED_ACCOUNT);
  });

  it('refuses a wrong password, another account’s password and an empty pair', async () => {
    expect(await unlock('invented', 'AAAAA-BBBBC')).toBeNull();
    expect(await unlock('invented', 'CCCCC-DDDDD')).toBeNull();
    expect(await unlock('', '')).toBeNull();
  });
});

describe('the shipped account data', () => {
  it('is sealed: same-size entries, a strong key derivation, nothing readable', () => {
    expect(UT_ACCOUNT_DATA.entries.length).toBeGreaterThan(0);
    expect(new Set(UT_ACCOUNT_DATA.entries.map((e) => e.data.length)).size).toBe(1);
    expect(new Set(UT_ACCOUNT_DATA.entries.map((e) => e.iv)).size).toBe(
      UT_ACCOUNT_DATA.entries.length
    );
    expect(KDF_ITERATIONS).toBeGreaterThanOrEqual(600_000);
    for (const e of UT_ACCOUNT_DATA.entries) {
      expect(Object.keys(e).sort()).toEqual(['data', 'iv']);
      expect(atob(e.data)).not.toMatch(/supplierName|materials/);
    }
  });
});

describe('the saved account', () => {
  const storage = (/** @type {string | null} */ value) => ({
    getItem: (/** @type {string} */ k) => (k === UT_ACCOUNT_KEY ? value : null),
    setItem: vi.fn(),
    removeItem: vi.fn()
  });

  it('comes back, and anything that is not an account reads as none', () => {
    expect(readSavedUtAccount(storage(JSON.stringify(INVENTED_ACCOUNT)))).toEqual(INVENTED_ACCOUNT);
    for (const bad of [null, '{', '{}', '{"id":"x","supplierName":"y","materials":{"a":{}}}'])
      expect(readSavedUtAccount(storage(bad))).toBeNull();
    expect(readSavedUtAccount(null)).toBeNull();
  });
});

describe('rules that look a material up by code', () => {
  const real = INVENTED_ACCOUNT.materials['2000028400'];

  it('without an account, a real number is an unknown code', () => {
    expect(sampleCodeOf(real.code)).toBe(real.code);
    expect(uomOf(real.code).ok).toBe(false);
    expect(utSupplierName('sup-007', 'Sample')).toBe('Sample');
  });

  it('with an account, it answers as its sample material under the supplier’s name', () => {
    const sampleZones = zoneLengthsFor('sup-007', 'MG-20', 'VERP', '2000028400');
    setUtAccount(INVENTED_ACCOUNT);
    expect(labelOf(real.code)).toBe(real.name);
    expect(uomOf(real.code)).toEqual({ ok: true, uom: 'KG' });
    expect(zoneLengthsFor('sup-007', 'MG-20', 'VERP', real.code)).toEqual(sampleZones);
    for (const sample of SAMPLE_CODES)
      expect(staleOverrideKey('sup-007', INVENTED_ACCOUNT.materials[sample].code)).toBe(
        staleOverrideKey('sup-007', sample)
      );
  });

  it('names the company for the shared seat only, and keeps its read notices apart', () => {
    /** @type {import('@context/CurrentIdentityContext').CurrentIdentity} */
    const seat = {
      personaType: 'supplier',
      supplierId: 'sup-007',
      supplierName: null,
      businessRoles: [],
      actor: NO_PERSON
    };
    const sampleKey = seatKeyFor(seat);
    setUtAccount(INVENTED_ACCOUNT);
    expect(utSupplierName('sup-007', 'Sample')).toBe('INVENTED CHEMICALS');
    expect(utSupplierName('sup-002', 'Another')).toBe('Another');
    expect(seatKeyFor(seat)).not.toBe(sampleKey);
  });
});
