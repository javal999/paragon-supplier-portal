// ─────────────────────────────────────────────────────────────────────────────
// BL-483 — the weekly confirmation page reads the one deadline from the first
// publication of a weekly plan. It says "Plan updated on" with the deadline
// unchanged when PTI publishes again before the deadline passes, says an
// overdue plan, and says when a confirmation is carried forward.
// ─────────────────────────────────────────────────────────────────────────────

import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate, formatDateTime } from '@lib/format';
import { isoWeek } from '@services/engine/dates';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { NO_PERSON } from '@context/noPerson';
import { sdcClock } from '@services/sdc';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { daConfirmationStore } from '@services/data/mock/stores/daConfirmationStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { feedstockConfirmationStore } from '@services/data/mock/stores/feedstockConfirmationStore';
import { hubSettingsStore } from '@services/transitions/hubSettingsStore';
import { workingCalendarStore } from '@services/transitions/workingCalendarStore';
import SupplierHome from './SupplierHome';
import SupplierWeekly from './SupplierWeekly';

const ROUTE = '/supplier/weekly';
const SUPPLIER_ID = SUPPLIER.supplierId ?? 'sup-007';
const DUE_8_SEP = '2026-09-08T16:59:00.000Z'; // Tue 8 Sep 23:59 WIB (Fri 4 Sep holiday)
const DUE_16_SEP = '2026-09-16T16:59:00.000Z'; // Wed 16 Sep 23:59 WIB
const DUE_23_SEP = '2026-09-23T16:59:00.000Z'; // Wed 23 Sep 23:59 WIB
const DUE_7_OCT = '2026-10-07T16:59:00.000Z'; // Wed 7 Oct 23:59 WIB
const DUE_14_OCT = '2026-10-14T16:59:00.000Z'; // Wed 14 Oct 23:59 WIB
const STOCK_DUE = '2026-09-01T16:59:00.000Z'; // Tue 1 Sep 23:59 WIB

/** A date or deadline as any supplier surface formats it, in either language. */
const DATE_TOKEN =
  /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Sen|Sel|Rab|Kam|Jum|Sab|Min)\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|Agu|Okt|Des|Mei)\b|\b\d{1,2}:\d{2}\b|\bWIB\b/i;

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

/** Add the weekly plans of 7 and 14 September after the sample plan of 31 August. */
const addSeptemberPlans = () => {
  addPublication('2026-09-07', '2026-09-07T12:00:00.000Z');
  addPublication('2026-09-14', '2026-09-14T12:00:00.000Z');
};

/**
 * Insert a confirmation record for sup-007.
 * @param {string} week
 */
const confirmWeek = (week) =>
  daConfirmationStore.insert({
    supplierId: SUPPLIER_ID,
    week,
    publicationId: 'dap-0001',
    soh: [{ materialCode: 'PK-PETB-8802', soh: 22000 }],
    changedFields: [],
    recordedAt: '2026-09-01T03:00:00.000Z',
    recordedBy: NO_PERSON
  });

beforeEach(() => {
  localStorage.clear();
  sdcClock.reset();
  hubSettingsStore.reset();
  workingCalendarStore.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
  inventoryDeclarationStore.reset();
  feedstockConfirmationStore.reset();
});

afterEach(async () => {
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

describe('BL-483 · the weekly confirmation page', () => {
  it('AC-5 · published once only: the sample page keeps Tuesday 8 September (the Friday 4 September holiday), as before', async () => {
    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const page = await screen.findByTestId('supplier-weekly', {}, { timeout: 15000 });
    await waitFor(() => expect(page.textContent).toContain(formatDateTime(DUE_8_SEP)));
    expect(page.textContent).toContain('Confirmation due (Wednesday 23:59 WIB)');
  });

  it('AC-1 / point 6 · Friday 2 October then Monday 5 October: shows Wednesday 7 October and "Plan updated on" with the deadline unchanged', async () => {
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    addPublication('2026-10-05', '2026-10-05T12:00:00.000Z');
    sdcClock.set('2026-10-05T03:00:00.000Z'); // Mon 5 Oct 10:00 WIB

    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const due = await screen.findByTestId('weekly-plan-due', {}, { timeout: 15000 });
    expect(due.textContent).toContain(formatDateTime(DUE_7_OCT));
    expect(due.textContent).not.toContain(formatDateTime(DUE_14_OCT));
    const updated = screen.getByTestId('weekly-plan-updated');
    expect(updated.textContent).toContain('Plan updated on');
    expect(updated.textContent).toContain(formatDate('2026-10-05T12:00:00.000Z'));
    expect(updated.textContent).toContain('deadline unchanged');
  });

  it('AC-3 · from 9 September shows Wednesday 16 September, also after the 14 September publication, then Wednesday 23 September', async () => {
    addSeptemberPlans();

    sdcClock.set('2026-09-09T03:00:00.000Z'); // Wed 9 Sep 10:00 WIB
    const first = renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const dueFirst = await screen.findByTestId('weekly-plan-due', {}, { timeout: 15000 });
    expect(dueFirst.textContent).toContain(formatDateTime(DUE_16_SEP));
    first.unmount();

    sdcClock.set('2026-09-15T03:00:00.000Z'); // Tue 15 Sep, after the 14 Sep publication
    const second = renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const dueSecond = await screen.findByTestId('weekly-plan-due', {}, { timeout: 15000 });
    expect(dueSecond.textContent).toContain(formatDateTime(DUE_16_SEP));
    second.unmount();

    sdcClock.set('2026-09-17T00:00:00.000Z'); // after 16 Sep 23:59 WIB
    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const dueThird = await screen.findByTestId('weekly-plan-due', {}, { timeout: 15000 });
    expect(dueThird.textContent).toContain(formatDateTime(DUE_23_SEP));
  });

  it('AC-4 · never confirmed: the plan of 7 September is overdue at 17 September 00:00 WIB', async () => {
    addSeptemberPlans();
    sdcClock.set('2026-09-16T17:00:00.000Z'); // 17 Sep 00:00 WIB

    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const overdue = await screen.findByTestId('weekly-plan-overdue', {}, { timeout: 15000 });
    expect(overdue.textContent).toContain('Overdue');
    expect(overdue.textContent).toContain(formatDate('2026-09-07'));
    expect(screen.queryByTestId('weekly-plan-carried-forward')).toBeNull();
  });

  it('AC-4 · confirmed the plan of 31 August: not overdue, the page says the confirmation is carried forward', async () => {
    addSeptemberPlans();
    confirmWeek('2026-08-31');
    sdcClock.set('2026-09-16T17:00:00.000Z'); // 17 Sep 00:00 WIB

    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const carried = await screen.findByTestId(
      'weekly-plan-carried-forward',
      {},
      { timeout: 15000 }
    );
    expect(carried.textContent).toContain('Carried forward');
    expect(carried.textContent).toContain(`W${isoWeek('2026-08-31')}`);
    expect(screen.queryByTestId('weekly-plan-overdue')).toBeNull();
  });

  it('AC-8 · first confirmation on Tuesday 6 October for the newest plan: on 8 October nothing is overdue', async () => {
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    const second = addPublication('2026-10-05', '2026-10-05T12:00:00.000Z');
    daConfirmationStore.insert({
      supplierId: SUPPLIER_ID,
      week: '2026-10-05',
      publicationId: second.id,
      soh: [{ materialCode: 'PK-PETB-8802', soh: 22000 }],
      changedFields: [],
      recordedAt: '2026-10-06T03:00:00.000Z',
      recordedBy: NO_PERSON
    });
    sdcClock.set('2026-10-08T03:00:00.000Z'); // Thu 8 Oct 10:00 WIB

    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const due = await screen.findByTestId('weekly-plan-due', {}, { timeout: 15000 });
    expect(due.textContent).toContain(formatDateTime(DUE_14_OCT));
    expect(screen.queryByTestId('weekly-plan-overdue')).toBeNull();
  });

  it('AC-7 · capacity and stock keep the same dates and texts; no capacity deadline comes back', async () => {
    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    const stockRow = await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 });
    expect(stockRow.textContent).toContain('Tue 1 Sept 23:59 WIB');
    const capacityRow = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(capacityRow.textContent ?? '').not.toMatch(DATE_TOKEN);
    expect(capacityRow.textContent ?? '').not.toMatch(/Overdue|Terlambat/i);
    home.unmount();

    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    await screen.findByTestId('supplier-weekly');
    const capacity = await screen.findByTestId('weekly-capacity');
    await waitFor(() =>
      expect(capacity.querySelector('[data-testid^="weekly-group-"]')).not.toBeNull()
    );
    expect(capacity.textContent ?? '').not.toMatch(DATE_TOKEN);
    expect(capacity.textContent ?? '').not.toMatch(/Overdue|Terlambat/i);
    const page = screen.getByTestId('supplier-weekly');
    expect(page.textContent).toContain('New stock data cutoff (Tuesday 23:59 WIB)');
    expect(page.textContent).toContain(formatDateTime(STOCK_DUE));
  });

  it('point 6 (ID) · the update, overdue and carried-forward texts are in Indonesian', async () => {
    await i18n.changeLanguage('id');
    addPublication('2026-09-28', '2026-10-02T12:00:00.000Z');
    addPublication('2026-10-05', '2026-10-05T12:00:00.000Z');
    sdcClock.set('2026-10-05T03:00:00.000Z');

    const first = renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const due = await screen.findByTestId('weekly-plan-due', {}, { timeout: 15000 });
    expect(due.textContent).toContain(formatDateTime(DUE_7_OCT));
    const updated = screen.getByTestId('weekly-plan-updated');
    expect(updated.textContent).toContain('Rencana diperbarui pada');
    expect(updated.textContent).toContain('tenggat tidak berubah');
    first.unmount();

    addSeptemberPlans();
    sdcClock.set('2026-09-16T17:00:00.000Z');
    const second = renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const overdue = await screen.findByTestId('weekly-plan-overdue', {}, { timeout: 15000 });
    expect(overdue.textContent).toContain('Terlambat');
    second.unmount();

    confirmWeek('2026-08-31');
    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    const carried = await screen.findByTestId(
      'weekly-plan-carried-forward',
      {},
      { timeout: 15000 }
    );
    expect(carried.textContent).toContain('Diteruskan dari');
  });
});
