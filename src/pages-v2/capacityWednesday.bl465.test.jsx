// ─────────────────────────────────────────────────────────────────────────────
// BL-465 (CLO-6) — the weekly deadlines on the supplier surfaces.
// Stock: Tuesday 23:59 WIB (the setting's default). Capacity: the Wednesday
// deadline the weekly plan uses, via `daConfirmationDueAt`. Feedstock follows
// the stock update cycle. Every surface reads the same calculations.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import i18n from '@lib/i18n';
import { formatDateTime } from '@lib/format';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { NO_PERSON } from '@context/noPerson';
import { sdcClock } from '@services/sdc';
import { hubSettingsStore } from '@services/transitions/hubSettingsStore';
import {
  hubWorkingCalendar,
  workingCalendarStore
} from '@services/transitions/workingCalendarStore';
import { daConfirmationDueAt } from '@services/transitions/daConfirmationRules';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { daConfirmationStore } from '@services/data/mock/stores/daConfirmationStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import SupplierHome from './SupplierHome';
import SupplierInventory from './SupplierInventory';
import SupplierWeekly from './SupplierWeekly';
import SupplierDemandAnticipation from './SupplierDemandAnticipation';

vi.mock('@services/transitions/supplierDaView', async (importOriginal) => ({
  .../** @type {object} */ (await importOriginal()),
  SUPPLIER_DA_VIEW_ENABLED: true
}));

const API_SUPPLIER = { ...SUPPLIER, supplierId: 'sup-001', supplierName: 'API supplier' };
const STOCK_DUE = '2026-09-01T16:59:00.000Z'; // Tue 1 Sep 2026 23:59 WIB
const CAPACITY_DUE = '2026-09-08T16:59:00.000Z'; // the sample weekly plan deadline

beforeEach(() => {
  sdcClock.reset();
  hubSettingsStore.reset();
  workingCalendarStore.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
  inventoryDeclarationStore.reset();
  localStorage.clear();
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-465 · weekly deadlines on the supplier surfaces', () => {
  it('AC-1 · Monday 31 August: home shows Tuesday stock and the weekly plan capacity deadline', async () => {
    expect(daConfirmationDueAt('2026-08-31T12:00:00.000Z', hubWorkingCalendar())).toBe(
      CAPACITY_DUE
    );
    const { unmount } = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    const stockRow = await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 });
    expect(stockRow.textContent).toContain('Tue 1 Sept 23:59 WIB');
    const capacityRow = await screen.findByTestId(
      'home-task-capacity-due',
      {},
      {
        timeout: 15000
      }
    );
    expect(capacityRow.textContent).toContain('Tue 8 Sept 23:59 WIB');
    unmount();
  });

  it('AC-2 (EN) · home, weekly panel, weekly plan and DA confirmation show the same deadlines', async () => {
    const stockShort = 'Tue 1 Sept 23:59 WIB';
    const capacityShort = 'Tue 8 Sept 23:59 WIB';
    const stockLong = formatDateTime(STOCK_DUE);
    const capacityLong = formatDateTime(CAPACITY_DUE);

    // Home
    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      (await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 })).textContent
    ).toContain(stockShort);
    expect(
      (await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 })).textContent
    ).toContain(capacityShort);
    home.unmount();

    // Weekly panel on the Stock page
    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    await screen.findByTestId('weekly-update');
    expect(screen.getByTestId('weekly-status').textContent).toContain(stockShort);
    const panelEn = screen.getByTestId('weekly-update');
    expect((await within(panelEn).findByTestId('weekly-capacity')).textContent).toContain(
      capacityShort
    );
    expect((await within(panelEn).findByTestId('weekly-feedstock')).textContent).toContain(
      stockShort
    );
    expect(within(panelEn).getByTestId('weekly-also-due').textContent).not.toContain('same cutoff');
    expect(within(panelEn).getByTestId('weekly-also-due').textContent).toContain(
      'Also due this week'
    );
    inv.unmount();

    // Weekly plan page
    const plan = renderWithProviders(<SupplierWeekly />, {
      identity: SUPPLIER,
      route: '/supplier/weekly'
    });
    await screen.findByTestId('supplier-weekly');
    await waitFor(() =>
      expect(screen.getByTestId('supplier-weekly').textContent).toContain(capacityLong)
    );
    const planText = screen.getByTestId('supplier-weekly').textContent ?? '';
    expect(planText).toContain('New stock data cutoff (Tuesday 23:59 WIB)');
    expect(planText).toContain('Confirmation due (Wednesday 23:59 WIB)');
    expect(planText).toContain(stockLong);
    expect(planText).toContain(capacityLong);
    plan.unmount();

    // Confirmation panel in Demand anticipation
    renderWithProviders(<SupplierDemandAnticipation />, {
      identity: SUPPLIER,
      route: '/supplier/demand-anticipation'
    });
    await screen.findByTestId('da-confirm');
    expect(screen.getByTestId('da-confirm-stock-cutoff').textContent).toBe(stockLong);
    expect(screen.getByTestId('da-confirm-due').textContent).toBe(capacityLong);
    const deadlines = screen.getByTestId('da-confirm-deadlines').textContent ?? '';
    expect(deadlines).toContain('New stock data cutoff (Tuesday 23:59 WIB)');
    expect(deadlines).toContain('Confirmation due (Wednesday 23:59 WIB)');
  });

  it('AC-2 (ID) · the same deadlines, in Indonesian', async () => {
    await i18n.changeLanguage('id');
    const stockLong = formatDateTime(STOCK_DUE);
    const capacityLong = formatDateTime(CAPACITY_DUE);
    const stockShort = 'Sel, 1 Sep 23:59 WIB';
    const capacityShort = 'Sel, 8 Sep 23:59 WIB';

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      (await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 })).textContent
    ).toContain(stockShort);
    expect(
      (await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 })).textContent
    ).toContain(capacityShort);
    home.unmount();

    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    await screen.findByTestId('weekly-update');
    expect(screen.getByTestId('weekly-status').textContent).toContain(stockShort);
    const panelId = screen.getByTestId('weekly-update');
    expect((await within(panelId).findByTestId('weekly-capacity')).textContent).toContain(
      capacityShort
    );
    expect((await within(panelId).findByTestId('weekly-feedstock')).textContent).toContain(
      stockShort
    );
    expect(within(panelId).getByTestId('weekly-also-due').textContent).not.toContain(
      'pada batas waktu yang sama'
    );
    expect(within(panelId).getByTestId('weekly-also-due').textContent).toContain(
      'Juga jatuh tempo minggu ini'
    );
    inv.unmount();

    const plan = renderWithProviders(<SupplierWeekly />, {
      identity: SUPPLIER,
      route: '/supplier/weekly'
    });
    await screen.findByTestId('supplier-weekly');
    await waitFor(() =>
      expect(screen.getByTestId('supplier-weekly').textContent).toContain(capacityLong)
    );
    const planText = screen.getByTestId('supplier-weekly').textContent ?? '';
    expect(planText).toContain('Batas data stok baru (Selasa 23.59 WIB)');
    expect(planText).toContain('Konfirmasi jatuh tempo (Rabu 23.59 WIB)');
    expect(planText).toContain(stockLong);
    plan.unmount();

    renderWithProviders(<SupplierDemandAnticipation />, {
      identity: SUPPLIER,
      route: '/supplier/demand-anticipation'
    });
    await screen.findByTestId('da-confirm');
    expect(screen.getByTestId('da-confirm-stock-cutoff').textContent).toBe(stockLong);
    expect(screen.getByTestId('da-confirm-due').textContent).toBe(capacityLong);
    const deadlines = screen.getByTestId('da-confirm-deadlines').textContent ?? '';
    expect(deadlines).toContain('Batas data stok baru (Selasa 23:59 WIB)');
    expect(deadlines).toContain('Batas konfirmasi (Rabu 23:59 WIB)');
  });

  it('AC-4 · after the cutoff stock moves to the next cycle, and capacity is overdue after its deadline', async () => {
    sdcClock.set('2026-09-02T03:00:00.000Z'); // Wednesday 10:00 WIB, after the Tuesday cutoff
    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    await screen.findByTestId('weekly-update');
    expect(screen.getByTestId('weekly-status').textContent).toContain('Tue 8 Sept 23:59 WIB');
    expect(screen.queryByTestId('weekly-missed')).toBeNull();
    inv.unmount();

    // At Wednesday 10:00 the Tuesday capacity deadline (8 Sep) is still ahead,
    // so the row is not overdue.
    const before = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    const capBefore = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(capBefore.textContent).not.toMatch(/Overdue/);
    before.unmount();

    // One minute after the capacity deadline (8 Sep 23:59 WIB) it is overdue.
    sdcClock.set('2026-09-08T17:00:00.000Z');
    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    const capAfter = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(capAfter.textContent).toMatch(/Overdue 1 day/);
  });

  it('AC-6 · a Friday setting moves the stock deadline and the day text; capacity stays on Wednesday', async () => {
    expect(
      hubSettingsStore.append({
        key: 'stockUpdate.cutoffDay',
        value: 5,
        setBy: NO_PERSON,
        setAt: '2026-08-31T02:00:00.000Z'
      })
    ).toBe(true);
    sdcClock.set('2026-09-07T03:00:00.000Z'); // Monday 10:00 WIB

    const stockShort = 'Fri 11 Sept 23:59 WIB';
    const stockLong = formatDateTime('2026-09-11T16:59:00.000Z');
    const capacityShort = 'Tue 8 Sept 23:59 WIB';

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      (await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 })).textContent
    ).toContain(stockShort);
    expect(
      (await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 })).textContent
    ).toContain(capacityShort);
    home.unmount();

    const plan = renderWithProviders(<SupplierWeekly />, {
      identity: SUPPLIER,
      route: '/supplier/weekly'
    });
    await screen.findByTestId('supplier-weekly');
    await waitFor(() =>
      expect(screen.getByTestId('supplier-weekly').textContent).toContain(stockLong)
    );
    const planText = screen.getByTestId('supplier-weekly').textContent ?? '';
    expect(planText).toContain('New stock data cutoff (Friday 23:59 WIB)');
    expect(planText).toContain('Confirmation due (Wednesday 23:59 WIB)');
    expect(planText).not.toMatch(/Thursday 23:59/);
    plan.unmount();

    renderWithProviders(<SupplierDemandAnticipation />, {
      identity: SUPPLIER,
      route: '/supplier/demand-anticipation'
    });
    await screen.findByTestId('da-confirm');
    expect(screen.getByTestId('da-confirm-stock-cutoff').textContent).toBe(stockLong);
    expect(screen.getByTestId('da-confirm-deadlines').textContent).toContain(
      'New stock data cutoff (Friday 23:59 WIB)'
    );
  });

  it('AC-7 · an API-connected supplier sees its sync panel and no stock cutoff deadline', async () => {
    const inv = renderWithProviders(<SupplierInventory />, {
      identity: API_SUPPLIER,
      route: '/supplier/inventory'
    });
    const api = await screen.findByTestId('weekly-api');
    expect(api.textContent ?? '').not.toMatch(
      /Thursday|Kamis|stock data cutoff|Weekly stock update/i
    );
    expect(screen.queryByTestId('weekly-update')).toBeNull();
    expect(screen.queryByTestId('weekly-status')).toBeNull();
    inv.unmount();

    renderWithProviders(<SupplierHome />, { identity: API_SUPPLIER, route: '/supplier/home' });
    expect(await screen.findByTestId('weekly-api')).toBeInTheDocument();
    expect(screen.queryByTestId('home-task-weekly-update')).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(/due Thu|Thursday 23:59/i);
  });
});
