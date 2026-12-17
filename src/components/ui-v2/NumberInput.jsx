/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import i18n from '@lib/i18n';

/**
 * A quantity field that shows its thousands separator while it is typed:
 * "3,000" in English, "3.000" in Indonesian (the UI language, as
 * `formatNumber` reads it). It is a text input, because a number input cannot
 * show a separator.
 *
 * The value it holds and reports is always the PLAIN string the rest of the
 * form already parses ("3000", "1234.5", "-1"), never the grouped text, so
 * nothing downstream knows about the separator. Anything that is not a
 * number is dropped as it is typed.
 * @typedef {{ group: string; decimal: string }} Separators
 */

/** @returns {Separators} */
const separators = () =>
  (i18n.language ?? '').toLowerCase().startsWith('id')
    ? { group: '.', decimal: ',' }
    : { group: ',', decimal: '.' };

/**
 * Plain "-1234.5" → "-1,234.5" (or "-1.234,5" in Indonesian).
 * @param {string} plain
 * @param {Separators} sep
 * @returns {string}
 */
export const groupedOf = (plain, sep) => {
  const m = /^(-?)(\d*)(\.?)(\d*)$/.exec(plain);
  if (!m) return plain;
  const whole = m[2].replace(/\B(?=(\d{3})+(?!\d))/g, sep.group);
  return `${m[1]}${whole}${m[3] ? sep.decimal : ''}${m[4]}`;
};

/**
 * What was typed → the plain string, or null when it is not a number.
 * @param {string} typed
 * @param {Separators} sep
 * @returns {string | null}
 */
export const plainOf = (typed, sep) => {
  const plain = typed.split(sep.group).join('').replace(sep.decimal, '.');
  return /^-?\d*\.?\d*$/.test(plain) ? plain : null;
};

/**
 * @type {React.FC<Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
 *   value: string;
 *   onChange: (plain: string) => void;
 * }>}
 */
const NumberInput = ({ value, onChange, ...rest }) => {
  // Subscribes to the language, so the separator follows a switch while a figure is on screen.
  useTranslation();
  const sep = separators();
  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={groupedOf(value, sep)}
      onChange={(e) => {
        const plain = plainOf(e.target.value, sep);
        if (plain !== null) onChange(plain);
      }}
    />
  );
};

export default NumberInput;
