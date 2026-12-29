// ─────────────────────────────────────────────────────────────────────────────
// BL-488 — the capacity texts match the owner's rules of 2026-12-29: capacity
// has no weekly deadline, and a new week takes the supplier's last figure.
//
// Read on the two pages that said otherwise, in both languages: the capacity
// row on Supplier home and the capacity block on the Weekly confirmation. The
// block shows a "Last changed" date, which is a fact and not a due date, so the
// check below refuses the WORDS of a deadline there, not every date.
// ─────────────────────────────────────────────────────────────────────────────

import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { sdcClock } from '@services/sdc';
import SupplierHome from './SupplierHome';
import SupplierWeekly from './SupplierWeekly';

/** The words that name a due date or a cutoff, in English and Indonesian. */
const DUE_WORDS =
  /\b(?:due|overdue|deadline|cut-?off|jatuh tempo|tenggat|batas|terlambat|wednesday|rabu|WIB)\b|23[:.]59/i;

const TEXTS = [
  {
    lang: 'en',
    home: 'Capacity updates needed',
    oldHome: 'Capacity confirmations due',
    note: 'A new week takes your last figure until you change it.',
    oldNote: 'never carried forward',
    planDeadline: 'Confirmation due (Wednesday 23:59 WIB)'
  },
  {
    lang: 'id',
    home: 'Pembaruan kapasitas diperlukan',
    oldHome: 'Konfirmasi kapasitas yang jatuh tempo',
    note: 'Minggu baru memakai angka terakhir Anda sampai Anda mengubahnya.',
    oldNote: 'tidak pernah dibawa',
    planDeadline: 'Konfirmasi jatuh tempo (Rabu 23.59 WIB)'
  }
];

beforeEach(() => {
  sdcClock.reset();
  localStorage.clear();
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-488 · the due-date words the checks refuse', () => {
  it('catch each old deadline text and pass the new texts', () => {
    for (const x of TEXTS) {
      expect(x.oldHome).toMatch(DUE_WORDS);
      expect(x.planDeadline).toMatch(DUE_WORDS);
      expect(x.home).not.toMatch(DUE_WORDS);
      expect(x.note).not.toMatch(DUE_WORDS);
    }
  });
});

describe.each(TEXTS)('BL-488 · capacity texts ($lang)', (x) => {
  it('Supplier home: the capacity row asks for an update and names no due date', async () => {
    await i18n.changeLanguage(x.lang);
    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(row).toHaveTextContent(x.home);
    expect(row).not.toHaveTextContent(x.oldHome);
    expect(row.textContent ?? '').not.toMatch(DUE_WORDS);
  });

  it('Weekly confirmation: the capacity block says a new week takes the last figure and names no due date', async () => {
    await i18n.changeLanguage(x.lang);
    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: '/supplier/weekly' });
    const block = await screen.findByTestId('weekly-capacity', {}, { timeout: 15000 });
    await waitFor(() =>
      expect(block.querySelector('[data-testid^="weekly-group-"]')).not.toBeNull()
    );
    expect(block).toHaveTextContent(x.note);
    expect(block).not.toHaveTextContent(x.oldNote);
    expect(block.textContent ?? '').not.toMatch(DUE_WORDS);
    // The Wednesday deadline is the plan's: on the page, outside the capacity block.
    expect(screen.getByTestId('supplier-weekly')).toHaveTextContent(x.planDeadline);
  });
});
