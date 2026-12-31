// ────────────────────────────────────────────────────────────────────────────
// Supplier user test — the account a participant signed in with.
//
// Every account works on the records of the sample supplier (`sup-007`). What
// differs is what the records are CALLED: the company, and each material's
// number and name. The swap is made at the data service (`withUtNames.js`);
// this file holds the account and answers "which sample material is this code?"
// for the few rules that look a code up by themselves.
//
// The account is kept in this browser until sign-out, so a reload and a second
// tab stay signed in. It holds that supplier's own data only.
// ────────────────────────────────────────────────────────────────────────────

import { deriveAccountKey, openEntry } from './utAccountCrypto';
import { UT_ACCOUNT_DATA } from './utAccountData';
/** @import { SealedAccounts } from './utAccountCrypto' */

/** The supplier whose sample records every account uses. */
export const UT_SEAT_SUPPLIER_ID = 'sup-007';
export const UT_ACCOUNT_KEY = 'paragon.utAccount';
/** Where `identitySources.js` keeps the seat; a new account starts from the seeded one. */
const SEAT_KEY = 'paragon.identity';
/** The raw materials these accounts show are counted in this unit. */
export const UT_UOM = 'KG';

/**
 * `materials`: sample material code to the real number and the supplier's name for it.
 * @typedef {{
 *   readonly id: string;
 *   readonly supplierName: string;
 *   readonly materials: Readonly<Record<string, { readonly code: string; readonly name: string }>>;
 * }} UtAccount
 */

/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} UtStorage */

/**
 * @param {unknown} value
 * @returns {value is UtAccount}
 */
function isUtAccount(value) {
  if (!value || typeof value !== 'object') return false;
  const v = /** @type {Record<string, unknown>} */ (value);
  return (
    typeof v.id === 'string' &&
    typeof v.supplierName === 'string' &&
    !!v.materials &&
    typeof v.materials === 'object' &&
    Object.values(v.materials).every(
      (m) => typeof m?.code === 'string' && typeof m?.name === 'string'
    )
  );
}

/** @type {UtAccount | null} */
let current = null;
/** @type {ReadonlyMap<string, string>} */
let sampleByReal = new Map();

/**
 * Set once at startup, before the first render.
 * @param {UtAccount | null} account
 */
export function setUtAccount(account) {
  current = account;
  sampleByReal = new Map(
    Object.entries(account?.materials ?? {}).map(([sample, m]) => [m.code, sample])
  );
}

/** @returns {UtAccount | null} */
export function utAccount() {
  return current;
}

/**
 * The sample material behind a code on screen; any other code comes back as it is.
 * @param {string} materialCode
 * @returns {string}
 */
export function sampleCodeOf(materialCode) {
  return sampleByReal.get(materialCode) ?? materialCode;
}

/**
 * The company name to show for a supplier.
 * @param {string | null} supplierId
 * @param {string | null} name
 * @returns {string | null}
 */
export function utSupplierName(supplierId, name) {
  return current && supplierId === UT_SEAT_SUPPLIER_ID ? current.supplierName : name;
}

/**
 * The account this username and password open, or null.
 * @param {string} username
 * @param {string} password
 * @param {SealedAccounts} [accounts]
 * @param {number} [iterations]
 * @returns {Promise<UtAccount | null>}
 */
export async function unlockUtAccount(
  username,
  password,
  accounts = UT_ACCOUNT_DATA,
  iterations = undefined
) {
  if (username.trim() === '' || password === '' || accounts.entries.length === 0) return null;
  const key = await deriveAccountKey(username, password, accounts.salt, iterations);
  for (const entry of accounts.entries) {
    const value = await openEntry(key, entry);
    if (isUtAccount(value)) return value;
  }
  return null;
}

/**
 * The account this browser is signed in with, or null.
 * @param {UtStorage | null} storage
 * @returns {UtAccount | null}
 */
export function readSavedUtAccount(storage) {
  try {
    const value = /** @type {unknown} */ (JSON.parse(storage?.getItem(UT_ACCOUNT_KEY) ?? 'null'));
    return isUtAccount(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Save the account (null signs out) and load the portal again at `hash`. The
 * reload is the point: records live in memory, so it is what keeps one
 * account's work out of the next one's.
 * @param {UtAccount | null} account
 * @param {string} hash
 * @returns {boolean} false when this browser refuses to save; nothing reloads
 */
export function switchUtAccount(account, hash) {
  try {
    if (account) window.localStorage.setItem(UT_ACCOUNT_KEY, JSON.stringify(account));
    else window.localStorage.removeItem(UT_ACCOUNT_KEY);
    window.localStorage.removeItem(SEAT_KEY);
  } catch {
    return false;
  }
  window.location.hash = hash;
  window.location.reload();
  return true;
}
