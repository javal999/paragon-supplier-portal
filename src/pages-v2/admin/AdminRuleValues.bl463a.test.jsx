// ────────────────────────────────────────────────────────────────────────────
// BL-463a (CLO-4 BR-05, BR-06) — the administrator page no longer shows the
// two call-off tolerance settings, and a value saved for one of them before
// the retirement causes no error.
// AC-4.
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import {
  HUB_SETTINGS_KEY,
  hubSettingsStore,
  settingValue
} from '@services/transitions/hubSettingsStore';
import { AdminTolerances } from './AdminRuleValues';

beforeEach(() => hubSettingsStore.reset());
afterEach(() => hubSettingsStore.reset());

describe('AC-4 · the two call-off tolerance settings are gone from the administrator page', () => {
  it('AC-4: the administrator page no longer shows callOff.overPct or callOff.earlyAllowanceDays', () => {
    renderWithProviders(<AdminTolerances />, { identity: BUYER });
    for (const key of ['callOff.overPct', 'callOff.earlyAllowanceDays']) {
      expect(screen.queryByTestId(`admin-set-row-${key}`)).toBeNull();
      expect(screen.queryByTestId(`admin-set-value-${key}`)).toBeNull();
      expect(screen.queryByTestId(`admin-set-change-${key}`)).toBeNull();
    }
    // Known-good: the other rule values stay on the page.
    expect(screen.getByTestId('admin-set-value-receipt.overPct')).toBeTruthy();
    expect(screen.getByTestId('admin-set-value-callOff.confirmWorkingDays')).toBeTruthy();
  });

  it('AC-4: a saved value for a retired setting causes no error, and a valid saved value still applies', () => {
    /**
     * @param {string} key
     * @param {number} value
     */
    const row = (key, value) => ({
      key,
      value,
      previous: null,
      setBy: { kind: 'UNATTRIBUTED', reason: 'NO_PERSON_IN_SESSION' },
      setAt: '2026-12-01T00:00:00.000Z'
    });
    window.localStorage.setItem(
      HUB_SETTINGS_KEY,
      JSON.stringify({
        v: 1,
        changes: [
          row('callOff.overPct', 10),
          row('callOff.earlyAllowanceDays', 2),
          row('invoice.standardPct', 3)
        ]
      })
    );
    hubSettingsStore.rehydrate();
    expect(settingValue('callOff.overPct')).toBeUndefined();
    expect(settingValue('callOff.earlyAllowanceDays')).toBeUndefined();
    expect(settingValue('invoice.standardPct')).toBe(3);
    const read = hubSettingsStore.readState();
    expect(read.unreadable).toBe(false);
    expect(read.rejected).toEqual([]);

    renderWithProviders(<AdminTolerances />, { identity: BUYER });
    expect(screen.queryByTestId('admin-set-store-rejected')).toBeNull();
    expect(screen.queryByTestId('admin-set-store-unreadable')).toBeNull();
    expect(screen.queryByTestId('admin-set-refusal')).toBeNull();
    expect(screen.getByTestId('admin-set-value-invoice.standardPct').textContent).toBe('3%');
  });
});
