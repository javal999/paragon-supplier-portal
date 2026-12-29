// ─────────────────────────────────────────────────────────────────────────────
// BL-483 — the supplier's Demand anticipation confirmation panel (switched on
// for this file only) reads the same ONE deadline as the weekly page: the
// first publication of a weekly plan sets it, and a later publication of the
// same plan does not move it.
// ─────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@lib/i18n';
import { formatDateTime } from '@lib/format';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { sdcClock } from '@services/sdc';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { daConfirmationStore } from '@services/data/mock/stores/daConfirmationStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { hubSettingsStore } from '@services/transitions/hubSettingsStore';
import { workingCalendarStore } from '@services/transitions/workingCalendarStore';
import SupplierDemandAnticipation from './SupplierDemandAnticipation';

vi.mock('@services/transitions/supplierDaView', async (importOriginal) => ({
  .../** @type {object} */ (await importOriginal()),
  SUPPLIER_DA_VIEW_ENABLED: true
}));

const ROUTE = '/supplier/demand-anticipation';
const DUE_7_OCT = '2026-10-07T16:59:00.000Z'; // Wed 7 Oct 23:59 WIB
const DUE_14_OCT = '2026-10-14T16:59:00.000Z'; // Wed 14 Oct 23:59 WIB

/** The sample publication's entries (all pairs). */
const seedEntries = () => {
  const seed = demandAnticipationStore.all()[0];
  if (!seed) throw new Error('the sample publication is missing');
  return seed.entries;
};

/**
 * Append a publication with the sample publication's shape.
 * @param {string} planningWeek
 * @param {string} publishedAt
 */
const addPublication = (planningWeek, publishedAt) => {
  const seed = demandAnticipationStore.all()[0];
  if (!seed) throw new Error('the sample publication is missing');
  return demandAnticipationStore.add({
    publishedAt,
    actor: seed.actor,
    source: 'publish',
    planningWeek,
    agreedFirstOutside: [],
    entries: seedEntries(),
    ...(seed.ledgerMark ? { ledgerMark: seed.ledgerMark } : {})
  });
};

beforeEach(() => {
  localStorage.clear();
  sdcClock.reset();
  hubSettingsStore.reset();
  workingCalendarStore.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
  inventoryDeclarationStore.reset();
});

afterEach(async () => {
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

describe('BL-483 · the Demand anticipation confirmation panel', () => {
  it('AC-1 · Friday 2 October then Monday 5 October: shows Wednesday 7 October, not 14 October', async () => {
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    addPublication('2026-10-05', '2026-10-05T12:00:00.000Z');
    sdcClock.set('2026-10-05T03:00:00.000Z'); // Mon 5 Oct 10:00 WIB

    renderWithProviders(<SupplierDemandAnticipation />, { identity: SUPPLIER, route: ROUTE });
    await screen.findByTestId('da-confirm', {}, { timeout: 15000 });
    const due = screen.getByTestId('da-confirm-due').textContent ?? '';
    expect(due).toContain(formatDateTime(DUE_7_OCT));
    expect(due).not.toContain(formatDateTime(DUE_14_OCT));
  });

  it('AC-1 · a later publication of the same weekly plan does not move its deadline', async () => {
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    addPublication('2026-09-28', '2026-10-03T12:00:00.000Z'); // Sat correction of the same plan
    sdcClock.set('2026-10-05T03:00:00.000Z');

    renderWithProviders(<SupplierDemandAnticipation />, { identity: SUPPLIER, route: ROUTE });
    await screen.findByTestId('da-confirm', {}, { timeout: 15000 });
    const due = screen.getByTestId('da-confirm-due').textContent ?? '';
    expect(due).toContain(formatDateTime(DUE_7_OCT));
    expect(due).not.toContain(formatDateTime(DUE_14_OCT));
  });
});
