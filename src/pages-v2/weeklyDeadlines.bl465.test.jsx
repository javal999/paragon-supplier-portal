// ─────────────────────────────────────────────────────────────────────────────
// BL-465 (CLO-6) — the weekly deadlines on the supplier surfaces.
// Stock: Tuesday 23:59 WIB (the setting's default). Feedstock follows the stock
// update cycle (daily for a supplier on a pull agreement). Capacity has no
// weekly deadline: the supplier updates it only when it changes. Only the
// weekly plan confirmation keeps its Wednesday deadline (`daConfirmationDueAt`).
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
import { planStatus } from '@services/transitions/capacityRules';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { daConfirmationStore } from '@services/data/mock/stores/daConfirmationStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { feedstockConfirmationStore } from '@services/data/mock/stores/feedstockConfirmationStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import { seedOsipParam } from '@test/osipParamSeed';
import { planningGroupLabel } from './inventory/planningGroupDisplay';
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
const PLAN_DUE = '2026-09-08T16:59:00.000Z'; // the sample weekly plan deadline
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
const NO_CAPACITY_DATE_INSTANTS = /** @type {const} */ ([
  ['Monday 31 August', '2026-08-31T03:00:00.000Z'],
  ['Wednesday 2 September', '2026-09-02T03:00:00.000Z'],
  ['Thursday 10 September, after the plan deadline', '2026-09-10T03:00:00.000Z']
]);

/** A date or deadline as any supplier surface formats it, in either language. */
const DATE_TOKEN =
  /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Sen|Sel|Rab|Kam|Jum|Sab|Min)\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|Agu|Okt|Des|Mei)\b|\b\d{1,2}:\d{2}\b|\bWIB\b/i;

/**
 * A capacity line carries no date and is never overdue.
 * @param {string} text
 */
function expectNoCapacityDate(text) {
  expect(text).not.toMatch(DATE_TOKEN);
  expect(text).not.toMatch(/Overdue|Terlambat/i);
}

/**
 * The labels of the supplier's capacity groups still to confirm, as the
 * capacity page names them.
 * @param {string} supplierId
 * @param {'en' | 'id'} [lang]
 * @returns {Promise<string[]>}
 */
async function dueCapacityGroupLabels(supplierId, lang = 'en') {
  const scope = /** @type {import('@services/data/types').QueryScope} */ ({
    personaType: 'supplier',
    supplierId,
    businessRoles: SUPPLIER.businessRoles,
    actor: SUPPLIER.actor
  });
  const [plans, groups] = await Promise.all([
    mockDataService.procurement.getCapacityPlans(scope),
    mockDataService.procurement.getPlanningGroups(scope)
  ]);
  const byId = new Map(groups.items.map((g) => [g.id, g]));
  const t = i18n.getFixedT(lang);
  return plans.items
    .filter((p) => planStatus(p) === 'notStarted' || planStatus(p) === 'outdated')
    .map((p) => {
      const g = byId.get(p.planningGroupId);
      return g ? planningGroupLabel(t, g) : p.planningGroupId;
    });
}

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
  it('AC-1 · Monday 31 August: home shows Tuesday stock and the capacity row carries no date', async () => {
    expect(daConfirmationDueAt('2026-08-31T12:00:00.000Z', hubWorkingCalendar())).toBe(PLAN_DUE);
    const labels = await dueCapacityGroupLabels('sup-007');
    expect(labels.length).toBeGreaterThan(0);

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
    const capacityText = capacityRow.textContent ?? '';
    expectNoCapacityDate(capacityText);
    expect(capacityText).not.toContain('No deadline on record');
    for (const label of labels) expect(capacityText).toContain(label);
    unmount();
  });

  it('AC-2 (EN) · home, weekly panel, weekly plan and DA confirmation show the same stock and plan deadlines; capacity has none', async () => {
    const stockShort = 'Tue 1 Sept 23:59 WIB';
    const stockLong = formatDateTime(STOCK_DUE);
    const planLong = formatDateTime(PLAN_DUE);

    // Home
    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      (await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 })).textContent
    ).toContain(stockShort);
    expectNoCapacityDate(
      (await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 })).textContent ??
        ''
    );
    home.unmount();

    // Weekly panel on the Stock page
    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    await screen.findByTestId('weekly-update');
    expect(screen.getByTestId('weekly-status').textContent).toContain(stockShort);
    const panelEn = screen.getByTestId('weekly-update');
    const capacityEn = await within(panelEn).findByTestId('weekly-capacity');
    expect(capacityEn.textContent).toContain('groups confirmed');
    expectNoCapacityDate(capacityEn.textContent ?? '');
    expect(within(capacityEn).queryByTestId('weekly-capacity-due')).toBeNull();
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
      expect(screen.getByTestId('supplier-weekly').textContent).toContain(planLong)
    );
    const planText = screen.getByTestId('supplier-weekly').textContent ?? '';
    expect(planText).toContain('New stock data cutoff (Tuesday 23:59 WIB)');
    expect(planText).toContain('Confirmation due (Wednesday 23:59 WIB)');
    expect(planText).toContain(stockLong);
    expect(planText).toContain(planLong);
    plan.unmount();

    // Confirmation panel in Demand anticipation
    renderWithProviders(<SupplierDemandAnticipation />, {
      identity: SUPPLIER,
      route: '/supplier/demand-anticipation'
    });
    await screen.findByTestId('da-confirm');
    expect(screen.getByTestId('da-confirm-stock-cutoff').textContent).toBe(stockLong);
    expect(screen.getByTestId('da-confirm-due').textContent).toBe(planLong);
    const deadlines = screen.getByTestId('da-confirm-deadlines').textContent ?? '';
    expect(deadlines).toContain('New stock data cutoff (Tuesday 23:59 WIB)');
    expect(deadlines).toContain('Confirmation due (Wednesday 23:59 WIB)');
  });

  it('AC-2 (ID) · the same stock and plan deadlines, in Indonesian; capacity has no date', async () => {
    await i18n.changeLanguage('id');
    const stockLong = formatDateTime(STOCK_DUE);
    const planLong = formatDateTime(PLAN_DUE);
    const stockShort = 'Sel, 1 Sep 23:59 WIB';

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      (await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 })).textContent
    ).toContain(stockShort);
    const homeCapacity = await screen.findByTestId(
      'home-task-capacity-due',
      {},
      { timeout: 15000 }
    );
    expectNoCapacityDate(homeCapacity.textContent ?? '');
    expect(homeCapacity.textContent ?? '').not.toContain('Tidak ada tenggat tercatat');
    home.unmount();

    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    await screen.findByTestId('weekly-update');
    expect(screen.getByTestId('weekly-status').textContent).toContain(stockShort);
    const panelId = screen.getByTestId('weekly-update');
    const capacityId = await within(panelId).findByTestId('weekly-capacity');
    expect(capacityId.textContent).toContain('grup terkonfirmasi');
    expectNoCapacityDate(capacityId.textContent ?? '');
    expect(within(capacityId).queryByTestId('weekly-capacity-due')).toBeNull();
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
      expect(screen.getByTestId('supplier-weekly').textContent).toContain(planLong)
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
    expect(screen.getByTestId('da-confirm-due').textContent).toBe(planLong);
    const deadlines = screen.getByTestId('da-confirm-deadlines').textContent ?? '';
    expect(deadlines).toContain('Batas data stok baru (Selasa 23:59 WIB)');
    expect(deadlines).toContain('Batas konfirmasi (Rabu 23:59 WIB)');
  });

  it('AC-4 · after the cutoff stock moves to the next cycle', async () => {
    sdcClock.set('2026-09-02T03:00:00.000Z'); // Wednesday 10:00 WIB, after the Tuesday cutoff
    const inv = renderWithProviders(<SupplierInventory />, {
      identity: SUPPLIER,
      route: '/supplier/inventory'
    });
    await screen.findByTestId('weekly-update');
    expect(screen.getByTestId('weekly-status').textContent).toContain('Tue 8 Sept 23:59 WIB');
    expect(screen.queryByTestId('weekly-missed')).toBeNull();
    inv.unmount();
  });

  it('AC-6 · a Friday setting moves the stock deadline and the day text; the plan deadline stays Wednesday', async () => {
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

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      (await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 })).textContent
    ).toContain(stockShort);
    expectNoCapacityDate(
      (await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 })).textContent ??
        ''
    );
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

describe('BL-465 · capacity has no weekly deadline', () => {
  describe.each(['en', 'id'])('CLO-6 · no capacity date (%s)', (lang) => {
    it.each(NO_CAPACITY_DATE_INSTANTS)(
      'home and the weekly panel show no capacity date on %s',
      async (_label, instant) => {
        await i18n.changeLanguage(lang);
        sdcClock.set(instant);

        const home = renderWithProviders(<SupplierHome />, {
          identity: SUPPLIER,
          route: '/supplier/home'
        });
        const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
        expectNoCapacityDate(row.textContent ?? '');
        expect(row.textContent ?? '').not.toContain(
          lang === 'id' ? 'Tidak ada tenggat tercatat' : 'No deadline on record'
        );
        home.unmount();

        const inv = renderWithProviders(<SupplierInventory />, {
          identity: SUPPLIER,
          route: '/supplier/inventory'
        });
        const panel = await screen.findByTestId('weekly-update');
        const capacity = await within(panel).findByTestId('weekly-capacity');
        expectNoCapacityDate(capacity.textContent ?? '');
        expect(within(capacity).queryByTestId('weekly-capacity-due')).toBeNull();
        expect(capacity.textContent).toContain(
          lang === 'id' ? 'grup terkonfirmasi' : 'groups confirmed'
        );
        inv.unmount();
      }
    );
  });

  it('CLO-6 · the capacity row is never overdue', async () => {
    sdcClock.set('2026-10-09T03:00:00.000Z'); // Friday 10:00 WIB, well after the plan deadline
    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expect(row.textContent ?? '').not.toMatch(/Overdue|Terlambat/i);
    expectNoCapacityDate(row.textContent ?? '');
    home.unmount();
  });

  it('CLO-6 · the capacity row names the material groups, not a missing deadline', async () => {
    const labels = await dueCapacityGroupLabels('sup-006');
    expect(labels.length).toBeGreaterThan(0);
    const home = renderWithProviders(<SupplierHome />, {
      identity: SUP006,
      route: '/supplier/home'
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    const text = row.textContent ?? '';
    for (const label of labels) expect(text).toContain(label);
    expect(text).not.toContain('No deadline on record');
    expectNoCapacityDate(text);
    home.unmount();
  });

  it('CLO-6 · an API-connected supplier with an open group sees the row without a date', async () => {
    const openGroups = await dueCapacityGroupLabels('sup-001');
    expect(openGroups.length).toBeGreaterThan(0);
    const home = renderWithProviders(<SupplierHome />, {
      identity: API_SUPPLIER,
      route: '/supplier/home'
    });
    const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    expectNoCapacityDate(row.textContent ?? '');
    home.unmount();
  });

  it('CLO-6 · a group that is confirmed for all 13 weeks gives no capacity row', async () => {
    const buyerScope = /** @type {import('@services/data/types').QueryScope} */ ({
      personaType: 'buyer',
      supplierId: null
    });
    const all = await mockDataService.procurement.getCapacityPlans(buyerScope);
    const confirmed = all.items.find((p) => p.weeks.length === 13 && planStatus(p) === 'confirmed');
    if (!confirmed) throw new Error('the sample data holds no confirmed capacity plan');

    let read = false;
    /** @type {import('@services/data/types').IDataService} */
    const service = {
      ...mockDataService,
      procurement: new Proxy(mockDataService.procurement, {
        get(target, prop, receiver) {
          if (prop === 'getCapacityPlans')
            return async () => {
              read = true;
              return { items: [{ ...confirmed, supplierId: 'sup-007' }] };
            };
          const value = Reflect.get(target, prop, receiver);
          return typeof value === 'function' ? value.bind(target) : value;
        }
      })
    };

    renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home',
      service
    });
    await screen.findByTestId('home-task-weekly-update', {}, { timeout: 15000 });
    await waitFor(() => expect(read).toBe(true));
    expect(screen.queryByTestId('home-task-capacity-due')).toBeNull();
  });

  it('CLO-6 · a low-stock capacity row shows its stock cover, not a deadline or overdue', async () => {
    for (const supplierId of [...LOW_STOCK_API, ...LOW_STOCK_MANUAL]) {
      const identity = { ...SUPPLIER, supplierId, supplierName: supplierId };
      const home = renderWithProviders(<SupplierHome />, {
        identity,
        route: '/supplier/home'
      });
      const row = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
      const text = row.textContent ?? '';
      expect(text, supplierId).toMatch(/Cover \d+ days · Lead time \d+ days/);
      expect(text, supplierId).not.toMatch(/Due \d|Jatuh tempo/);
      expectNoCapacityDate(text);
      home.unmount();
    }
  });

  it('CLO-6 · a supplier on a pull agreement confirms feedstock every day: the panel says due today and capacity has no date', async () => {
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
    expectNoCapacityDate(capacity.textContent ?? '');
    expect(within(capacity).queryByTestId('weekly-capacity-due')).toBeNull();
    inv.unmount();
  });
});
