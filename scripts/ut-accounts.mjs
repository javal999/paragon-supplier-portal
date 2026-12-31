// Supplier user test — build the sealed accounts and the moderator sheet.
//
//   node scripts/ut-accounts.mjs ut-private.local/ut-material-mapping_v1.csv
//
// Reads the mapping (one row per supplier and sample material) and writes:
//   · `src/lib/utAccountData.js` — ciphertext only, safe to commit;
//   · `ut-moderator-sheet.csv` beside the mapping — logins and names, PRIVATE.
//
// Passwords already in the sheet are kept, so a changed material or an added
// supplier does not change a login that was handed out. `--new-passwords`
// replaces them all. Run it again after every change to the mapping.
import { randomBytes, randomInt } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deriveAccountKey, newSalt, sealEntry } from '../src/lib/utAccountCrypto.js';

/** @typedef {Record<string, string>} Row */
/** @typedef {{ code: string; name: string; username: string; rows: Row[] }} Account */

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 letters, no 0 O 1 I
const LINK = 'https://paragon-supplier-portal-dusky.vercel.app/?ut=1#/login';

/** 20 letters of 5 bits each: 100 bits. */
export const newPassword = () =>
  Array.from({ length: 4 }, () =>
    Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
  ).join('-');

/**
 * Rows of a CSV with a header line, quoted fields allowed.
 * @param {string} text
 * @returns {Row[]}
 */
export function readCsv(text) {
  /** @type {string[][]} */
  const rows = [[]];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') field += src[i++];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      rows[rows.length - 1].push(field);
      field = '';
      if (c === '\n') rows.push([]);
    } else field += c;
  }
  rows[rows.length - 1].push(field);
  const [header, ...body] = rows;
  return body
    .filter((r) => r.length === header.length)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

/** @param {unknown[]} cells */
const csvLine = (cells) => cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',');

/**
 * One account per supplier code. Refuses a mapping that would show the wrong thing.
 * @param {Row[]} rows
 * @returns {Account[]}
 */
export function accountsOf(rows) {
  /** @type {Map<string, { name: string; rows: Row[] }>} */
  const bySupplier = new Map();
  for (const r of rows) {
    const entry = bySupplier.get(r.supplier_code) ?? { name: r.supplier_name, rows: [] };
    entry.rows.push(r);
    bySupplier.set(r.supplier_code, entry);
  }
  const expected = new Set(rows.map((r) => r.sample_code_replaced));
  return [...bySupplier].map(([code, { name, rows: own }]) => {
    for (const field of [
      'sample_code_replaced',
      'material_number',
      'supplier_material_name_PO_text'
    ])
      if (new Set(own.map((r) => r[field])).size !== own.length)
        throw new Error(`${name}: the same ${field} is used twice`);
    if (own.length !== expected.size)
      throw new Error(`${name}: ${own.length} materials, but ${expected.size} are needed`);
    return { code, name, username: name.split(/\s+/)[0].toLowerCase(), rows: own };
  });
}

/**
 * @param {Account[]} accounts
 * @param {ReadonlyMap<string, string>} passwords by supplier code
 * @param {string} salt
 * @param {number} [iterations]
 */
export async function sealAccounts(accounts, passwords, salt, iterations) {
  return Promise.all(
    accounts.map(async (a) =>
      sealEntry(
        await deriveAccountKey(a.username, String(passwords.get(a.code)), salt, iterations),
        {
          id: randomBytes(4).toString('hex'),
          supplierName: a.name,
          materials: Object.fromEntries(
            a.rows.map((r) => [
              r.sample_code_replaced,
              { code: r.material_number, name: r.supplier_material_name_PO_text }
            ])
          )
        }
      )
    )
  );
}

async function main() {
  const mapping = resolve(process.argv[2] ?? '');
  const sheet = join(dirname(mapping), 'ut-moderator-sheet.csv');
  // Exits non-zero, and so throws, when git would track the sheet.
  execFileSync('git', ['check-ignore', '-q', sheet], { cwd: dirname(mapping) });

  const accounts = accountsOf(readCsv(readFileSync(mapping, 'utf8')));
  if (new Set(accounts.map((a) => a.username)).size !== accounts.length)
    throw new Error('two suppliers would get the same username');
  const kept =
    existsSync(sheet) && !process.argv.includes('--new-passwords')
      ? new Map(readCsv(readFileSync(sheet, 'utf8')).map((r) => [r.supplier_code, r.password]))
      : new Map();
  const passwords = new Map(accounts.map((a) => [a.code, kept.get(a.code) ?? newPassword()]));

  const salt = newSalt();
  const entries = await sealAccounts(accounts, passwords, salt);
  entries.sort((a, b) => a.iv.localeCompare(b.iv)); // the order says nothing either
  const target = fileURLToPath(new URL('../src/lib/utAccountData.js', import.meta.url));
  const header = readFileSync(target, 'utf8').split('export const')[0];
  const body = entries
    .map((e) => `    {\n      iv: '${e.iv}',\n      data: '${e.data}'\n    }`)
    .join(',\n');
  writeFileSync(
    target,
    `${header}export const UT_ACCOUNT_DATA = {\n  salt: '${salt}',\n  entries: [\n${body}\n  ]\n};\n`
  );

  const lines = [
    csvLine([
      'supplier_code',
      'supplier_name',
      'login_link',
      'username',
      'password',
      'old_sample_code',
      'material_number',
      'supplier_sees',
      'pti_description',
      'mpn'
    ]),
    ...accounts.flatMap((a) =>
      a.rows.map((r) =>
        csvLine([
          a.code,
          a.name,
          LINK,
          a.username,
          passwords.get(a.code),
          r.sample_code_replaced,
          r.material_number,
          r.supplier_material_name_PO_text,
          r.pti_description,
          r.mpn
        ])
      )
    )
  ];
  writeFileSync(sheet, `\uFEFF${lines.join('\r\n')}\r\n`);
  console.log(`${accounts.length} accounts sealed. Private sheet: ${sheet}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
