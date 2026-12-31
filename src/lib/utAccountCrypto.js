// ────────────────────────────────────────────────────────────────────────────
// Supplier user test — sealing and opening one account's data.
//
// The repository and the bundle are public, so a supplier's name and material
// list ship only as AES-256-GCM ciphertext. The key comes from that supplier's
// username and password (PBKDF2-SHA-256), so nobody can read an entry without
// them, not even another participant. The strength is the PASSWORD's: an entry
// can be copied and guessed at offline, for ever. `scripts/ut-accounts.mjs`
// therefore generates 100-bit passwords, and one must never be hand-picked.
//
// Used by the app and by that Node script: Web Crypto only, no app imports.
// ────────────────────────────────────────────────────────────────────────────

export const KDF_ITERATIONS = 600_000;
/** Every entry is padded to this size, so its length does not hint at whose it is. */
const PADDED_BYTES = 6144;

/** @typedef {{ readonly iv: string; readonly data: string }} SealedEntry */
/** @typedef {{ readonly salt: string; readonly entries: readonly SealedEntry[] }} SealedAccounts */

/** @param {Uint8Array} bytes */
const toBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));

/** @param {string} text */
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/**
 * 16 random bytes, for the salt every entry of one file shares.
 * @returns {string}
 */
export const newSalt = () => toBase64(crypto.getRandomValues(new Uint8Array(16)));

/**
 * The key for one username and password. Case, spaces and dashes in the
 * password do not matter: it is read from a printed card.
 * @param {string} username
 * @param {string} password
 * @param {string} salt
 * @param {number} [iterations]
 * @returns {Promise<CryptoKey>}
 */
export async function deriveAccountKey(username, password, salt, iterations = KDF_ITERATIONS) {
  const secret = `${username.trim().toLowerCase()}\n${password.replace(/[\s-]/g, '').toUpperCase()}`;
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * @param {CryptoKey} key
 * @param {unknown} value
 * @returns {Promise<SealedEntry>}
 */
export async function sealEntry(key, value) {
  const plain = new TextEncoder().encode(JSON.stringify(value));
  if (plain.length > PADDED_BYTES) throw new Error('UT account data is larger than one entry');
  const padded = new Uint8Array(PADDED_BYTES).fill(0x20);
  padded.set(plain);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, padded);
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

/**
 * The entry's value, or null when this key does not open it.
 * @param {CryptoKey} key
 * @param {SealedEntry} entry
 * @returns {Promise<unknown>}
 */
export async function openEntry(key, entry) {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(entry.iv) },
      key,
      fromBase64(entry.data)
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}
