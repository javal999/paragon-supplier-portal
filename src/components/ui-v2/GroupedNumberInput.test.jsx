import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import GroupedNumberInput, {
  canonicalFromPaste,
  canonicalFromTyped,
  groupCanonical
} from './GroupedNumberInput';

// A quantity field that groups thousands as it is typed and refuses what is not a
// number. The page keeps the plain figure; the field only draws and filters it.

afterEach(async () => {
  await i18n.changeLanguage('en');
});

const Harness = ({ start = '' }) => {
  const [v, setV] = useState(start);
  return (
    <I18nextProvider i18n={i18n}>
      <GroupedNumberInput aria-label="qty" value={v} onChange={setV} />
      <output data-testid="plain">{v}</output>
    </I18nextProvider>
  );
};
const input = () => /** @type {HTMLInputElement} */ (screen.getByLabelText('qty'));
const type = (/** @type {string} */ text) => fireEvent.change(input(), { target: { value: text } });
const paste = (/** @type {string} */ text) =>
  fireEvent.paste(input(), { clipboardData: { getData: () => text } });

describe('GroupedNumberInput', () => {
  it('draws thousands separators as digits are typed, and keeps the plain figure', () => {
    render(<Harness />);
    type('90000');
    expect(input().value).toBe('90,000');
    expect(screen.getByTestId('plain')).toHaveTextContent('90000');
    type('1234567');
    expect(input().value).toBe('1,234,567');
  });

  it('keeps only digits and one decimal mark with at most 2 decimals', () => {
    render(<Harness start="500" />);
    type('abc');
    expect(screen.getByTestId('plain')).toHaveTextContent('');
    type('-12x3');
    expect(screen.getByTestId('plain')).toHaveTextContent('123');
    type('1234.5');
    expect(input().value).toBe('1,234.5');
    // A third decimal, or a second decimal mark, is not taken.
    type('1,234.567');
    expect(input().value).toBe('1,234.5');
    type('1.2.3');
    expect(input().value).toBe('1,234.5');
  });

  it('reads in Indonesian: dots group, the comma is the decimal', async () => {
    await i18n.changeLanguage('id');
    render(<Harness />);
    type('90000');
    expect(input().value).toBe('90.000');
    type('1234,5');
    expect(input().value).toBe('1.234,5');
    expect(screen.getByTestId('plain')).toHaveTextContent('1234.5');
  });

  it('a paste is read strictly: a figure that reads two ways is refused, not guessed', () => {
    render(<Harness start="7" />);
    paste('90,000');
    expect(screen.getByTestId('plain')).toHaveTextContent('90000');
    // Known-bad control: "2.400" is 2.4 here and 2400 in Indonesian — refused, the field keeps its figure.
    paste('2.400');
    expect(screen.getByTestId('plain')).toHaveTextContent('90000');
    paste('twelve');
    expect(screen.getByTestId('plain')).toHaveTextContent('90000');
  });

  it('the pure helpers', () => {
    expect(groupCanonical('1234.5', false)).toBe('1,234.5');
    expect(groupCanonical('1234.5', true)).toBe('1.234,5');
    expect(groupCanonical('', false)).toBe('');
    expect(canonicalFromTyped('0012', false)).toBe('12');
    expect(canonicalFromTyped('.5', false)).toBe('0.5');
    expect(canonicalFromPaste('1.234,5', false)).toBe('1234.5');
  });
});
