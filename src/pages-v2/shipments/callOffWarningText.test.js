// BL-159 — the call-off warnings use real plurals: "1 day", "2 days" in
// English; Indonesian has no plural forms and reads "hari" for every count.

import { describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { callOffWarningText } from './CallOffWarnings';
/** @import { CallOffWarning } from '@services/data/types' */

/**
 * @param {number} days
 * @returns {CallOffWarning}
 */
const late = (days) => ({
  kind: 'late',
  detail: { callOffNumber: 'CO-1', eta: '2026-10-02', agreedDate: '2026-10-01', days }
});
/**
 * @param {number} days
 * @returns {CallOffWarning}
 */
const early = (days) => ({
  kind: 'early',
  detail: { callOffNumber: 'CO-1', eta: '2026-09-28', agreedDate: '2026-10-01', days }
});

describe('BL-159 — call-off warning plurals', () => {
  it('English: late by 1 day, late by 3 days', () => {
    const en = i18n.getFixedT('en');
    expect(callOffWarningText(en, late(1))).toMatch(/late by 1 day$/);
    expect(callOffWarningText(en, late(3))).toMatch(/late by 3 days$/);
  });

  it('English: early by 1 day and early by 4 days, with no allowance (CLO-4 BR-06, BL-463a)', () => {
    const en = i18n.getFixedT('en');
    expect(callOffWarningText(en, early(1))).toMatch(/early by 1 day$/);
    expect(callOffWarningText(en, early(4))).toMatch(/early by 4 days$/);
  });

  it('Indonesian: one form for every count', () => {
    const id = i18n.getFixedT('id');
    expect(callOffWarningText(id, late(1))).toMatch(/terlambat 1 hari$/);
    expect(callOffWarningText(id, early(4))).toMatch(/lebih awal 4 hari$/);
  });
});
