// ────────────────────────────────────────────────────────────────────────────
// Locale formatting — single source of truth for currency / date / number
// display. rupiah in id-ID conventions (Rp prefix, dot thousands), plain numbers in the UI language's grouping (BL-83); dates render in the
// Asia/Jakarta timezone so output is deterministic regardless of runner locale.
//
// Consolidation target: the ~127 inline formatting sites across pages-v2
// migrate onto these three functions opportunistically as Phase 1' touches
// each page. All three return an em dash for null/undefined/NaN/invalid input.
// ────────────────────────────────────────────────────────────────────────────

import i18n from './i18n';
/** @import { BidCurrency } from './currencyPolicy' */

const JAKARTA = 'Asia/Jakarta';
const EMPTY = '—';

const idID = new Intl.NumberFormat('id-ID');
const enUS = new Intl.NumberFormat('en-US');

// Active UI language, read from the i18n singleton (the SSoT). EN output stays
// byte-identical to the pre-i18n behaviour; only ID mode diverges.
/** @returns {boolean} */
function isID() {
  return i18n.language?.toLowerCase().startsWith('id') ?? false;
}

/**
 * A plain number in the UI language's grouping: "1,234,567" in English,
 * "1.234.567" in Indonesian. null/undefined/NaN → "—".
 *
 * BL-83 — it used to group the Indonesian way in both languages, so the
 * English UI showed "1.234", which an English reader takes for one point two.
 * Rupiah amounts (`formatIDR`) keep the Indonesian grouping in both: that is
 * how rupiah is written, and the "Rp" says which convention applies.
 *
 * `opts.maximumFractionDigits` caps the decimals (Intl's default is 3); the
 * inventory `qty` passes 2 (X-01).
 * @param {number | null} [value]
 * @param {{ maximumFractionDigits?: number }} [opts]
 * @returns {string}
 */
export function formatNumber(value, opts) {
  if (value == null || Number.isNaN(value)) return EMPTY;
  if (opts?.maximumFractionDigits != null) {
    return new Intl.NumberFormat(isID() ? 'id-ID' : 'en-US', {
      maximumFractionDigits: opts.maximumFractionDigits
    }).format(value);
  }
  return (isID() ? idID : enUS).format(value);
}

/**
 * A percentage in the UI language: "2.10%" in English, "2,10%" in Indonesian
 * (BL-138). `value` is in percent already (2.1 is 2.1%), not a fraction.
 * `digits` fixes the decimals; without it the value keeps its own (4 at most).
 * null/undefined/NaN → "—".
 * @param {number | null} [value]
 * @param {number} [digits]
 * @returns {string}
 */
export function formatPercent(value, digits) {
  if (value == null || Number.isNaN(value)) return EMPTY;
  // `toFixed` first, so the digits stay the ones these screens showed before.
  const n = digits === undefined ? value : Number(value.toFixed(digits));
  const text = new Intl.NumberFormat(isID() ? 'id-ID' : 'en-US', {
    minimumFractionDigits: digits ?? 0,
    maximumFractionDigits: digits ?? 4
  }).format(n);
  return `${text}%`;
}

/**
 * A figure that a feed sends as text ("97.8%", "42 hrs"): a percentage follows
 * the UI language, any other text stays as it came.
 * @param {string} text
 * @returns {string}
 */
export function formatPercentText(text) {
  const m = /^(-?\d+(?:\.(\d+))?)%$/.exec(text);
  return m ? formatPercent(Number(m[1]), m[2]?.length ?? 0) : text;
}

/**
 * Rupiah. Full: "Rp 1.250.000.000". Compact ({ compact: true }) auto-scales:
 *   >=1e12 → "Rp 1.0T"  >=1e9 → "Rp 14.0B" (EN) / "Rp 14.0M" (ID, miliar)
 *   >=1e6 → "Rp 1.5jt"  >=1e3 → "Rp 5.0rb"
 * The billion suffix is the only locale-sensitive tier (EN "B" vs ID "M"); the
 * juta/ribu suffixes are Indonesian in both. null/undefined/NaN → "—".
 * @param {number | null} [value]
 * @param {{ compact?: boolean }} [opts]
 * @returns {string}
 */
export function formatIDR(value, opts) {
  if (value == null || Number.isNaN(value)) return EMPTY;
  if (opts?.compact) {
    const abs = Math.abs(value);
    /**
     * @param {number} div
     * @param {string} suffix
     */
    const scaled = (div, suffix) => `Rp ${(value / div).toFixed(1)}${suffix}`;
    if (abs >= 1e12) return scaled(1e12, 'T');
    if (abs >= 1e9) return scaled(1e9, isID() ? 'M' : 'B');
    if (abs >= 1e6) return scaled(1e6, 'jt');
    if (abs >= 1e3) return scaled(1e3, 'rb');
  }
  return `Rp ${idID.format(value)}`;
}

// — Currency-aware money (CP-0 · 2e-c-2) ─────────────────────────────────────
//
// Was a local const in `BuyerSourcing.jsx`, where a comment recorded that
// consolidating it "belongs to the currency ruling (FIND-01 / 2e-c), not here".
// This is that ruling, so it lands here beside `formatIDR` — the rest of the
// app's money already comes from this file.
//
// It replaces a USD-vs-domestic BINARY (`currency === 'USD' ? … : …`, twice)
// under which every non-USD currency inherited rupiah conventions, so a €2.85
// bid rendered "€3" — a ~5% misstatement of a supplier's price (2e-c-1-FIND-01).
// Each currency now states its own locale and its own precision.
//
// EUR = en-IE by operator ruling: "€2.85" — symbol leading, dot decimal, two
// fraction digits. The users are Indonesian procurement staff; the symbol's job
// is to say "this is not rupiah", not to reproduce a German invoice. It also
// keeps EUR rows structurally parallel to USD rows ("$2.85") in a comparison
// table whose entire purpose is comparison.
//
// IDR DELEGATES to `formatIDR`, so there is exactly ONE rupiah rendering in the
// app. The retired binary built its own via `Intl` currency style, which emits a
// NO-BREAK SPACE after "Rp" where `formatIDR` emits an ordinary space — two
// renderings of the same currency, differing by an invisible character.
/** @type {Record<Exclude<BidCurrency, 'IDR'>, string>} */
const MONEY_LOCALE = {
  USD: 'en-US',
  EUR: 'en-IE'
};

/**
 * An amount in the currency it is actually denominated in. The currency is
 * REQUIRED — a defaulted currency is an assertion about money that the caller,
 * not this function, is in a position to make. null/undefined/NaN → "—".
 * @param {number | null | undefined} value
 * @param {BidCurrency} currency
 * @returns {string}
 */
export function formatMoney(value, currency) {
  if (value == null || Number.isNaN(value)) return EMPTY;
  if (currency === 'IDR') return formatIDR(value);
  return new Intl.NumberFormat(MONEY_LOCALE[currency], {
    style: 'currency',
    currency,
    // Both min and max: a price is quoted to the cent, and "€2.8" would be a
    // different-looking number from "$2.80" in a table read across rows.
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

/**
 * "02 Jul 2026" (Asia/Jakarta), dd MMM yyyy. Month abbreviations localize:
 * EN (en-GB) "Aug/Oct/Dec" vs ID (id-ID) "Agu/Okt/Des". Accepts ISO string /
 * epoch / Date. Invalid/empty → "—".
 * @param {string | number | Date | null} [value]
 * @returns {string}
 */
export function formatDate(value) {
  if (value == null || value === '') return EMPTY;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return EMPTY;
  return new Intl.DateTimeFormat(isID() ? 'id-ID' : 'en-GB', {
    timeZone: JAKARTA,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(d);
}

/**
 * "18 Sep 2026, 08:00 WIB" — a date and time in Asia/Jakarta. Invalid → "—".
 * @param {string | number | Date | null} [value]
 * @returns {string}
 */
export function formatDateTime(value) {
  if (value == null || value === '') return EMPTY;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return EMPTY;
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(d);
  return `${formatDate(d)}, ${time} WIB`;
}

/**
 * The short deadline form the weekly status uses: "Tue 1 Sept 23:59 WIB"
 * (EN) / "Sel, 1 Sep 23:59 WIB" (ID). Invalid/empty → "—".
 * @param {string | number | Date | null} [value]
 * @returns {string}
 */
export function formatDeadlineShort(value) {
  if (value == null || value === '') return EMPTY;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return EMPTY;
  const day = new Intl.DateTimeFormat(isID() ? 'id-ID' : 'en-GB', {
    timeZone: JAKARTA,
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(d);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(d);
  return `${day} ${time} WIB`;
}
