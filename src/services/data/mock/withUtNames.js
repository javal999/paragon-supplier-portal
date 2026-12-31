// ────────────────────────────────────────────────────────────────────────────
// Supplier user test — the signed-in supplier's own names over the sample records.
//
// Reads go out with the account's company name, material numbers, material
// names and unit in place of the sample ones. What a page sends comes back in
// with the sample codes, so the records, the rules and the saved work
// (`withCommandLog.js`, which sits INSIDE this layer) never see a real code.
// Quantities, dates, document numbers and statuses pass through untouched.
//
// MOCK ONLY, like the saved work: a real backend serves the supplier's own data.
// ────────────────────────────────────────────────────────────────────────────

import { MATERIAL_MASTER } from '@services/sdc/fixtures';
import { UT_UOM, utAccount } from '@lib/utAccount';
/** @import { UtAccount } from '@lib/utAccount' */
/** @import { IDataService } from '../types' */

const SAMPLE_UOM = 'PCS';
const SAMPLE_COMPANY = ['PT Sample Packaging Indonesia', 'PT Sample Packaging'];
/** File bytes and the enforcement ledger carry no material. */
const PASS_THROUGH = new Set(['files', 'enforcement']);

/** @param {string} text */
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A single-pass replacer: what it puts in is never replaced again.
 * @param {ReadonlyMap<string, string>} words
 * @returns {(text: string) => string}
 */
function replacer(words) {
  if (words.size === 0) return (text) => text;
  const alternatives = [...words.keys()].sort((a, b) => b.length - a.length).map(escaped);
  const pattern = new RegExp(`(?<![\\w-])(?:${alternatives.join('|')})(?![\\w-])`, 'g');
  return (text) => text.replace(pattern, (hit) => words.get(hit) ?? hit);
}

/**
 * Copy plain data with every string (keys too) passed through `text`. Files,
 * dates and other instances are handed on as they are.
 * @param {unknown} value
 * @param {(text: string) => string} text
 * @param {(copy: Record<string, unknown>) => void} [finish] a last look at each copied object
 * @returns {unknown}
 */
function mapData(value, text, finish) {
  if (typeof value === 'string') return text(value);
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => mapData(v, text, finish));
  if (value instanceof Map)
    return new Map(
      [...value].map(([k, v]) => [mapData(k, text, finish), mapData(v, text, finish)])
    );
  if (value instanceof Set) return new Set([...value].map((v) => mapData(v, text, finish)));
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  /** @type {Record<string, unknown>} */
  const copy = {};
  for (const [k, v] of Object.entries(value)) copy[text(k)] = mapData(v, text, finish);
  finish?.(copy);
  return copy;
}

/**
 * The two directions for one account.
 * @param {UtAccount} account
 * @returns {{ outward: (v: unknown) => unknown; inward: (v: unknown) => unknown }}
 */
export function utNameMaps(account) {
  const out = /** @type {Map<string, string>} */ (new Map());
  const back = /** @type {Map<string, string>} */ (new Map());
  for (const [sample, { code, name }] of Object.entries(account.materials)) {
    out.set(sample, code);
    back.set(code, sample);
    const label = MATERIAL_MASTER[sample]?.label;
    if (label) out.set(label, name);
  }
  /** @param {string} sample */
  const nameOf = (sample) => account.materials[sample]?.name;
  // Sample wording about packaging that is data, not a label of the portal.
  for (const [from, to] of [
    ['ClearForm PET 100 (sample)', nameOf('PK-PETB-8810')],
    ['Cap', nameOf('PK-CAPF-8820')?.split(' ')[0]],
    [
      'Too general to tell your caps apart (sample). Please give the product name on your quotation.',
      'Too general to tell your products apart (sample). Please give the product name on your quotation.'
    ],
    ['E2E walkthrough — SSTP containers', 'Raw material group 3'],
    ['Packaging planning desk (sample)', 'Raw material planning desk (sample)'],
    ['The 800 rejected caps', 'The 800 rejected units'],
    ['Sample PET Bottle Manufacturer GmbH', 'Sample Manufacturer GmbH'],
    ['Last carton layer is 408 pieces.', `Last layer is 408 ${UT_UOM}.`]
  ])
    if (from && to) out.set(from, to);
  for (const company of SAMPLE_COMPANY) out.set(company, account.supplierName);
  out.set(SAMPLE_UOM, UT_UOM);

  const outText = replacer(out);
  const backText = replacer(back);
  /**
   * A unit sent beside a material goes back to that material's own.
   * @param {Record<string, unknown>} copy
   */
  const restoreUnit = (copy) => {
    const own = MATERIAL_MASTER[String(copy.materialCode)]?.canonicalUom;
    if (!own) return;
    for (const field of ['uom', 'unit']) if (copy[field] === UT_UOM) copy[field] = own;
  };
  return {
    outward: (v) => mapData(v, outText),
    inward: (v) => mapData(v, backText, restoreUnit)
  };
}

/**
 * A read that takes sample records straight from their fixtures, not from the
 * service, passes its result through here. Without an account nothing changes.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function showUtNames(value) {
  const account = utAccount();
  return account ? /** @type {T} */ (utNameMaps(account).outward(value)) : value;
}

/**
 * @template {object} T
 * @param {T} inner
 * @param {ReturnType<typeof utNameMaps>} maps
 * @returns {T}
 */
function wrapped(inner, { outward, inward }) {
  /** @type {Map<PropertyKey, unknown>} */
  const methods = new Map();
  return new Proxy(inner, {
    get(target, prop) {
      const member = /** @type {unknown} */ (Reflect.get(target, prop));
      if (typeof member !== 'function') return member;
      if (!methods.has(prop)) {
        methods.set(prop, (/** @type {unknown[]} */ ...args) => {
          const result = /** @type {unknown} */ (member.apply(target, args.map(inward)));
          return result instanceof Promise ? result.then(outward) : outward(result);
        });
      }
      return methods.get(prop);
    }
  });
}

/**
 * The service, speaking the account's names.
 * @param {IDataService} inner
 * @param {UtAccount} account
 * @returns {IDataService}
 */
export function withUtNames(inner, account) {
  const maps = utNameMaps(account);
  return /** @type {IDataService} */ (
    Object.fromEntries(
      Object.entries(inner).map(([name, service]) => [
        name,
        PASS_THROUGH.has(name) || typeof service !== 'object' ? service : wrapped(service, maps)
      ])
    )
  );
}
