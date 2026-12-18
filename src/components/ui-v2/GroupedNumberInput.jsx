/** @import * as React from 'react' */
import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeQty } from '@lib/localeNumber';

// ─────────────────────────────────────────────────────────────────────────────
// GROUPED NUMBER INPUT — a quantity field that shows thousands separators as the
// user types and refuses what is not a number, so a wrong figure is hard to type.
//
// - It shows `90,000` in English and `90.000` in Indonesian (decimal `.` / `,`),
//   and keeps the plain canonical string (`90000`, `1234.5`) in the page's state,
//   so every rule that reads the figure (`readStockNumber`) is unchanged.
// - Typing keeps only digits and one decimal mark with at most 2 decimals;
//   letters, signs and spaces never land.
// - A PASTE is read in the reader's own convention (`90,000` is ninety thousand
//   in English); a figure that would need more than 2 decimals ("2.400" in
//   English, which Indonesian reads as 2400) is refused, not guessed.
// - The caret stays after the same digit when the grouping re-draws.
// ─────────────────────────────────────────────────────────────────────────────

const MAX_DECIMALS = 2;

/**
 * Display text for a canonical string.
 * @param {string} canonical `90000`, `1234.5`, or ''
 * @param {boolean} id
 * @returns {string}
 */
export function groupCanonical(canonical, id) {
  if (canonical === '') return '';
  const [int = '', frac] = canonical.split('.');
  const group = id ? '.' : ',';
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  return frac === undefined ? grouped : `${grouped}${id ? ',' : '.'}${frac}`;
}

/**
 * Canonical string for what was typed, or null when it is not a number.
 * Group marks are dropped; the locale's decimal mark is kept (once, ≤ 2 decimals).
 * @param {string} text
 * @param {boolean} id
 * @returns {string | null}
 */
export function canonicalFromTyped(text, id) {
  const decimal = id ? ',' : '.';
  const kept = text.replace(new RegExp(`[^0-9${id ? ',' : '.'}]`, 'g'), '');
  const parts = kept.split(decimal);
  if (parts.length > 2) return null;
  const [int, frac] = parts;
  if (frac !== undefined && frac.length > MAX_DECIMALS) return null;
  const digits = int.replace(/^0+(?=\d)/, '');
  if (frac === undefined) return digits;
  return `${digits === '' ? '0' : digits}.${frac}`;
}

/**
 * Canonical string for a pasted figure, or null when it is refused. The reader's
 * own convention decides what "90,000" means (English: ninety thousand). A figure
 * whose decimal part, in that convention, has more than 2 digits ("2.400" read in
 * English is 2.4) is refused rather than guessed, because the other convention
 * would read it as 2400.
 * @param {string} text
 * @param {boolean} id
 * @returns {string | null}
 */
export function canonicalFromPaste(text, id) {
  const raw = text.trim();
  const r = normalizeQty(raw, id ? 'id' : 'en');
  if (!r.ok) return null;
  const [int, frac] = r.canonical.split('.');
  // Ambiguous between the conventions and read here with more than 2 decimals: refuse.
  const open = normalizeQty(raw);
  if (!open.ok && open.reason === 'AMBIGUOUS_QTY' && (frac ?? '').length > MAX_DECIMALS)
    return null;
  const trimmed = frac === undefined ? '' : frac.replace(/0+$/, '');
  if (trimmed.length > MAX_DECIMALS) return null;
  return trimmed === '' ? int : `${int}.${trimmed}`;
}

/**
 * @typedef {object} GroupedNumberInputProps
 * @property {string} value The canonical string (`90000`, `1234.5`, or '').
 * @property {(canonical: string) => void} onChange
 * @property {string} [className]
 * @property {boolean} [disabled]
 * @property {string} [id]
 * @property {string} [placeholder]
 * @property {string} [aria-label]
 */

/**
 * @param {GroupedNumberInputProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>} props
 * @returns {React.ReactNode}
 */
const GroupedNumberInput = ({ value, onChange, ...rest }) => {
  const { i18n } = useTranslation();
  const id = (i18n.language ?? 'en').startsWith('id');
  const ref = useRef(/** @type {HTMLInputElement | null} */ (null));
  // How many digits / decimal marks sit before the caret, to put it back after a re-draw.
  const caret = useRef(/** @type {number | null} */ (null));
  const shown = groupCanonical(value, id);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caret.current === null || document.activeElement !== el) return;
    let seen = 0;
    let pos = 0;
    while (pos < shown.length && seen < caret.current) {
      if (/[0-9]/.test(shown[pos]) || shown[pos] === (id ? ',' : '.')) seen += 1;
      pos += 1;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [shown, id]);

  return (
    <input
      {...rest}
      ref={ref}
      inputMode="decimal"
      autoComplete="off"
      value={shown}
      onChange={(e) => {
        const text = e.target.value;
        const next = canonicalFromTyped(text, id);
        // Not a number (a second decimal mark, a third decimal): keep what was there.
        if (next === null) return;
        const before = text.slice(0, e.target.selectionStart ?? text.length);
        caret.current = (before.match(id ? /[0-9,]/g : /[0-9.]/g) ?? []).length;
        onChange(next);
      }}
      onPaste={(e) => {
        e.preventDefault();
        const next = canonicalFromPaste(e.clipboardData.getData('text'), id);
        if (next !== null) onChange(next);
      }}
    />
  );
};

export default GroupedNumberInput;
