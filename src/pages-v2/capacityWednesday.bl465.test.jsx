// ─────────────────────────────────────────────────────────────────────────────
// BL-465 (CLO-6) — the weekly deadlines on the supplier surfaces.
// Stock: Tuesday 23:59 WIB (the setting's default). Capacity: the Wednesday
// deadline the weekly plan uses, via `daConfirmationDueAt`. Feedstock follows
// the stock update cycle. Every surface reads the same calculations.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import i18n from '@lib/i18n';
import { formatDateTime, formatDeadlineShort } from '@lib/format';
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
import { feedstockConfirmationStore } from '@services/data/mock/stores/feedstockConfirmationStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import {
  latestWeeklyPublication,
  supplierWeeklyPublication
} from '@services/data/mock/daConfirmationReadModel';
import { seedOsipParam } from '@test/osipParamSeed';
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
const CAPACITY_SHORT = 'Tue 8 Sept 23:59 WIB';
/** A supplier whose own materials are not in the published weekly plan. */
const SUP006 = { ...SUPPLIER, supplierId: 'sup-006', supplierName: 'Supplier 006' };
/** Manual suppliers with low stock whose capacity row is stock-out urgent. */
const LOW_STOCK_MANUAL = ['sup-002', 'sup-005'];
const LOW_STOCK_API = ['sup-001', 'sup-003'];
const SUP007_FEEDSTOCK_CODES = [
  '2000028400',
  'PK-CAPF-8820',
  'PK-PETB-8801',
  'PK-PETB-8802',
  'PK-PETB-8810'
];

beforeEach(() => {
  sdcClock.reset();
  hubSettingsStore.reset();
  workingCalendarStore.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
  inventoryDeclarationStore.reset();
  feedstockConfirmationStore.reset();
  osipParamStore.reset();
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
    expect(within(panelEn).getByTestId('weekly-also-due').textContent).toContain('Also to confirm');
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
      'Juga perlu dikonfirmasi'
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

describe('BL-465 review · hub-wide capacity deadline and the supplier surfaces', () => {
  it('CLO-6 · a supplier without a material in the plan gets the hub plan deadline on Monday (home and weekly panel)', async () => {
    // Control: no publication holds sup-006's own material.
    expect(supplierWeeklyPublication('sup-006')).toBeNull();
    expect(latestWeeklyPublication()?.publishedAt).toBe('2026-08-31T12:00:00.000Z');

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUP006,
      route: '/supplier/home'
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(row.textContent).toContain(`Due ${CAPACITY_SHORT}`);
    expect(row.textContent).not.toContain('31 Aug 2026');
    home.unmount();

    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUP006,
      route: '/supplier/inventory'
    });
    const panel = await screen.findByTestId('weekly-update');
    const capacity = await within(panel).findByTestId('weekly-capacity');
    expect(capacity.textContent).toContain(`due ${CAPACITY_SHORT}`);
    expect(within(panel).getByTestId('weekly-capacity-due').textContent).toBe(CAPACITY_SHORT);
    expect(within(panel).getByTestId('weekly-also-due').textContent).toContain('Also to confirm');
    inv.unmount();

    // The weekly plan page still shows no plan for this supplier.
    const plan = renderWithProviders(<SupplierWeekly />, {
      identity: SUP006,
      route: '/supplier/weekly'
    });
    expect(await screen.findByTestId('weekly-publication')).toHaveTextContent(
      'No demand anticipation publication holds this week.'
    );
    expect(screen.getByTestId('supplier-weekly').textContent).not.toContain('Confirmation due');
    plan.unmount();
  });

  it('CLO-6 · the same supplier on Wednesday 10:00 shows the deadline ahead, not overdue (home and weekly panel)', async () => {
    sdcClock.set('2026-09-02T03:00:00.000Z'); // Wednesday 10:00 WIB

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUP006,
      route: '/supplier/home'
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(row.textContent).toContain(`Due ${CAPACITY_SHORT}`);
    expect(row.textContent).not.toMatch(/Overdue/);
    expect(row.textContent).not.toContain('31 Aug 2026');
    home.unmount();

    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUP006,
      route: '/supplier/inventory'
    });
    const panel = await screen.findByTestId('weekly-update');
    const capacity = await within(panel).findByTestId('weekly-capacity');
    expect(capacity.textContent).toContain(`due ${CAPACITY_SHORT}`);
    expect(within(panel).getByTestId('weekly-capacity-due').textContent).toBe(CAPACITY_SHORT);
    inv.unmount();
  });

  it("CLO-6 · the newest weekly plan in the hub sets the deadline, even when it holds only another supplier's material", async () => {
    const seed = demandAnticipationStore.all()[0];
    const otherEntry = seed.entries.find((e) => e.supplierId === 'sup-012');
    if (!otherEntry) throw new Error('the sample publication holds no sup-012 entry');
    demandAnticipationStore.add({
      publishedAt: '2026-09-07T12:00:00.000Z',
      actor: seed.actor,
      source: 'publish',
      planningWeek: seed.planningWeek,
      agreedFirstOutside: [],
      entries: [otherEntry]
    });
    const expected = daConfirmationDueAt('2026-09-07T12:00:00.000Z', hubWorkingCalendar());
    expect(expected).not.toBe(CAPACITY_DUE);
    // The supplier still has no plan of its own.
    expect(supplierWeeklyPublication('sup-006')).toBeNull();

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUP006,
      route: '/supplier/home'
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(row.textContent).toContain(`Due ${formatDeadlineShort(expected)}`);
    home.unmount();
  });

  it('CLO-6 · when the hub has no weekly plan at all, no capacity date is shown', async () => {
    /** @type {import('@services/data/types').IDataService} */
    const service = {
      ...mockDataService,
      procurement: new Proxy(mockDataService.procurement, {
        get(target, prop, receiver) {
          if (prop === 'getLatestWeeklyPublication') return async () => null;
          if (prop === 'getSupplierWeeklyPublication') return async () => null;
          const value = Reflect.get(target, prop, receiver);
          return typeof value === 'function' ? value.bind(target) : value;
        }
      })
    };

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUP006,
      route: '/supplier/home',
      service
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(row.textContent).not.toMatch(/Due \d/);
    expect(row.textContent).not.toMatch(/Aug|Sept/);
    home.unmount();

    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUP006,
      route: '/supplier/inventory',
      service
    });
    const panel = await screen.findByTestId('weekly-update');
    const capacity = await within(panel).findByTestId('weekly-capacity');
    expect(within(capacity).queryByTestId('weekly-capacity-due')).toBeNull();
    expect(capacity.textContent).not.toMatch(/due\s/);
    inv.unmount();
  });

  it('CLO-6 · a low-stock capacity row shows its deadline, not the stock cover', async () => {
    for (const supplierId of [...LOW_STOCK_API, ...LOW_STOCK_MANUAL]) {
      const identity = { ...SUPPLIER, supplierId, supplierName: supplierId };
      const home = renderWithProviders(<SupplierHome />, {
        identity,
        route: '/supplier/home'
      });
      const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
      expect(row.textContent, supplierId).toContain(`Due ${CAPACITY_SHORT}`);
      expect(row.textContent, supplierId).not.toMatch(/Cover \d+ days/);
      home.unmount();
    }
  });

  it('CLO-6 · a supplier on a pull agreement confirms feedstock every day: the panel says due today and capacity keeps its own date', async () => {
    seedOsipParam('pullAgreement', { supplierId: 'sup-007' }, true);
    SUP007_FEEDSTOCK_CODES.forEach((materialCode, i) => {
      // Everything but the last was confirmed today; the last only yesterday.
      const today = i < SUP007_FEEDSTOCK_CODES.length - 1;
      feedstockConfirmationStore.insert({
        supplierId: 'sup-007',
        materialCode,
        feedstockQty: 5,
        uom: 'KG',
        confirmedOn: today ? '2026-08-31' : '2026-08-30',
        recordedAt: today ? '2026-08-31T05:00:00.000Z' : '2026-08-30T07:00:00.000Z',
        recordedBy: NO_PERSON
      });
    });

    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    const panel = await screen.findByTestId('weekly-update');
    const feedstock = await within(panel).findByTestId('weekly-feedstock');
    expect(feedstock.textContent).toContain('Feedstock · 4 of 5 confirmed');
    expect(feedstock.textContent).toContain('due today');
    expect(within(feedstock).queryByTestId('weekly-feedstock-due')).toBeNull();
    const capacity = await within(panel).findByTestId('weekly-capacity');
    expect(capacity.textContent).toContain(`due ${CAPACITY_SHORT}`);
    inv.unmount();
  });
});
