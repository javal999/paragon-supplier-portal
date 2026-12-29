// ─────────────────────────────────────────────────────────────────────────────
// BL-486 — a new capacity week takes the supplier's last figure, on the screens.
//
// On Monday 7 September 2026 the week of 30 November enters the 13-week
// horizon. A carried week shows its figure with the short note (EN and ID),
// the supplier's form opens with the carried figure, the supplier Home and the
// weekly panel ask for nothing when only the new week entered, and the stock
// simulation caps production at the same carried figure the capacity page shows.
// ─────────────────────────────────────────────────────────────────────────────

import { screen, within, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
import { sdcClock } from '@services/sdc';
import { capacityStore, inventoryAlertLedger } from '@services/data/mock/stores/inventoryHubStores';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { requirementResponseStore } from '@services/data/mock/stores/requirementResponseStore';
import {
  forecastVersionStore,
  forecastViewStore
} from '@services/data/mock/stores/forecastHubStores';
import { allCapacityPlans } from '@services/data/mock/inventoryReadModel';
import { simulationWorld } from '@services/data/mock/stockSimulationReadModel';
import {
  isSimulationRefusal,
  simulateSupplierStock
} from '@services/transitions/simulateSupplierStock';
/** @import { CurrentIdentity } from '@context/CurrentIdentityContext' */
/** @import { CapacityPlan, InventoryPosition } from '@services/data/types' */
/** @import { InventoryDeclaration } from '@services/sdc/types' */
import { qty } from './inventory/inventoryDisplay';
import SupplierCapacity from './SupplierCapacity';
import BuyerCapacity from './BuyerCapacity';
import SupplierHome from './SupplierHome';
import WeeklyUpdatePanel from './inventory/WeeklyUpdatePanel';

const NOW = '2026-09-07T03:00:00.000Z'; // Monday 10:00 WIB — the new week enters
const CARRIED_WEEK = '2026-11-30';
const FROM_WEEK = '2026-11-23';
const PLAN_KEY = 'sup-007-pg-MG-20';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
/** sup-012 has one group (MG-20), confirmed for every week once the new week carries. */
/** @type {CurrentIdentity} */
const SUP_012 = {
  personaType: 'supplier',
  supplierId: 'sup-012',
  supplierName: 'Supplier 012',
  businessRoles: SEEDED_SEAT_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  capacityStore.reset();
  inventoryAlertLedger.reset();
  inventoryDeclarationStore.reset();
  requirementResponseStore.reset();
  forecastVersionStore.reset();
  forecastViewStore.reset();
  sdcClock.reset();
  localStorage.clear();
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

/**
 * The cell of row `rowId` under week `week`, found through the table's own
 * header: the column a week header sits in is the column of its cells.
 * @param {HTMLElement} grid the <table>
 * @param {string} rowId
 * @param {string} week
 * @returns {HTMLElement}
 */
const cellAt = (grid, rowId, week) => {
  const heads = [...grid.querySelectorAll('thead th')];
  const col = heads.findIndex((h) => h.getAttribute('data-week') === week);
  expect(col, `week ${week} is a column`).toBeGreaterThan(0);
  const row = grid.querySelector(`tbody tr[data-row="${rowId}"]`);
  expect(row, `row ${rowId}`).not.toBeNull();
  return /** @type {HTMLElement} */ (/** @type {Element} */ (row).querySelectorAll('td')[col - 1]);
};

describe('BL-486 · Supplier capacity page', () => {
  /** @returns {Promise<ReturnType<typeof renderWithProviders>>} */
  const openGrid = async () => {
    const r = renderWithProviders(<SupplierCapacity />, {
      identity: SUPPLIER,
      route: '/supplier/capacity'
    });
    await screen.findByTestId('capacity-grid', {}, { timeout: 15000 });
    return r;
  };

  it('the carried week shows 90,000 with its note, and the form opens with the carried figure — EN and ID', async () => {
    sdcClock.set(NOW);
    const en = await openGrid();
    const allocatedEn = cellAt(screen.getByTestId('capacity-grid'), 'allocated', CARRIED_WEEK);
    expect(allocatedEn.querySelector('input')).toHaveValue('90,000');
    expect(within(allocatedEn).getByTestId(`capacity-carried-${CARRIED_WEEK}`)).toHaveTextContent(
      'Carried from week of 23 Nov 2026'
    );
    // A week the supplier stated carries no note.
    expect(
      within(cellAt(screen.getByTestId('capacity-grid'), 'allocated', FROM_WEEK)).queryByTestId(
        `capacity-carried-${FROM_WEEK}`
      )
    ).toBeNull();
    en.unmount();

    await i18n.changeLanguage('id');
    const id = await openGrid();
    const allocatedId = cellAt(screen.getByTestId('capacity-grid'), 'allocated', CARRIED_WEEK);
    expect(allocatedId.querySelector('input')).toHaveValue('90.000');
    expect(within(allocatedId).getByTestId(`capacity-carried-${CARRIED_WEEK}`)).toHaveTextContent(
      'Dibawa dari minggu mulai 23 Nov 2026'
    );
    id.unmount();
  });
});

describe('BL-486 · PTI capacity page', () => {
  /** @returns {Promise<{ rendered: ReturnType<typeof renderWithProviders>; grid: HTMLElement }>} */
  const openPlan = async () => {
    const rendered = renderWithProviders(<BuyerCapacity />, {
      identity: PLANNER,
      route: '/buyer/capacity'
    });
    const grid = await screen.findByTestId(`capacity-grid-${PLAN_KEY}`, {}, { timeout: 15000 });
    return { rendered, grid };
  };

  it('the carried week shows 90,000 with its note — EN and ID', async () => {
    sdcClock.set(NOW);
    const en = await openPlan();
    const cellEn = cellAt(en.grid, 'allocated', CARRIED_WEEK);
    expect(screen.getByTestId(`capacity-allocated-${PLAN_KEY}-${CARRIED_WEEK}`)).toHaveTextContent(
      '90,000'
    );
    expect(
      within(cellEn).getByTestId(`capacity-carried-${PLAN_KEY}-${CARRIED_WEEK}`)
    ).toHaveTextContent('Carried from week of 23 Nov 2026');
    // A week the supplier stated carries no note.
    expect(
      within(cellAt(en.grid, 'allocated', FROM_WEEK)).queryByTestId(
        `capacity-carried-${PLAN_KEY}-${FROM_WEEK}`
      )
    ).toBeNull();
    en.rendered.unmount();

    await i18n.changeLanguage('id');
    const id = await openPlan();
    const cellId = cellAt(id.grid, 'allocated', CARRIED_WEEK);
    expect(screen.getByTestId(`capacity-allocated-${PLAN_KEY}-${CARRIED_WEEK}`)).toHaveTextContent(
      '90.000'
    );
    expect(
      within(cellId).getByTestId(`capacity-carried-${PLAN_KEY}-${CARRIED_WEEK}`)
    ).toHaveTextContent('Dibawa dari minggu mulai 23 Nov 2026');
    id.rendered.unmount();
  });
});

describe('BL-486 · Supplier home', () => {
  /**
   * @param {'en' | 'id'} lang
   * @returns {Promise<ReturnType<typeof renderWithProviders>>}
   */
  const openHome = async (lang) => {
    if (lang === 'id') await i18n.changeLanguage('id');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const rendered = renderWithProviders(<SupplierHome />, {
      identity: SUP_012,
      route: '/supplier/home',
      queryClient: client
    });
    await waitFor(() =>
      expect(
        client.getQueryData(['procurement', 'capacityPlans', 'supplier:sup-012'])
      ).toBeDefined()
    );
    await screen.findByTestId('home-task-new-forecast', {}, { timeout: 15000 });
    return rendered;
  };

  it('asks for no capacity when only a new week entered — EN and ID; a group Not started still shows', async () => {
    sdcClock.set(NOW);
    const en = await openHome('en');
    expect(screen.queryByTestId('home-task-capacity-due')).toBeNull();
    en.unmount();

    // Control: sup-007's closures group (MG-21) has no submission, so the row still shows.
    const control = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    expect(
      await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 })
    ).toBeInTheDocument();
    control.unmount();

    const id = await openHome('id');
    expect(screen.queryByTestId('home-task-capacity-due')).toBeNull();
    id.unmount();
  });
});

describe('BL-486 · Weekly panel', () => {
  /** @type {readonly InventoryPosition[]} */
  const positions = /** @type {InventoryPosition[]} */ (
    /** @type {unknown} */ ([
      {
        supplierId: 'sup-012',
        materialCode: 'PK-PETB-8801',
        materialLabel: 'PET Bottle 200ml Frosted — Wardah Series',
        apiConnected: false,
        lastUpdatedAt: '2026-09-05T03:00:00.000Z',
        staleAt: null,
        updateSla: 7,
        pullAgreement: false,
        feedstock: null
      }
    ])
  );

  /**
   * @param {'en' | 'id'} lang
   * @returns {Promise<{ line: HTMLElement; unmount: () => void }>}
   */
  const openCapacityLine = async (lang) => {
    if (lang === 'id') await i18n.changeLanguage('id');
    const rendered = renderWithProviders(
      <WeeklyUpdatePanel supplierId="sup-012" positions={positions} nowIso={NOW} />,
      { identity: SUP_012, route: '/supplier/home' }
    );
    const panel = await screen.findByTestId('weekly-update');
    const line = await within(panel).findByTestId('weekly-capacity');
    return { line, unmount: rendered.unmount };
  };

  it('shows every group confirmed and asks for no capacity when only a new week entered — EN and ID', async () => {
    sdcClock.set(NOW);
    const en = await openCapacityLine('en');
    expect(en.line).toHaveTextContent('Capacity · 1 of 1 groups confirmed');
    expect(within(en.line).queryByRole('link', { name: 'Confirm capacity' })).toBeNull();
    en.unmount();

    const id = await openCapacityLine('id');
    expect(id.line).toHaveTextContent('Kapasitas · 1 dari 1 grup terkonfirmasi');
    expect(within(id.line).queryByRole('link', { name: 'Konfirmasi kapasitas' })).toBeNull();
    id.unmount();
  });
});

describe('BL-486 · the stock simulation and the capacity page show the same figure', () => {
  it('caps production in the carried week at the 90,000 the PTI capacity page shows', async () => {
    sdcClock.set(NOW);
    const plan = /** @type {CapacityPlan} */ (
      allCapacityPlans().find((p) => p.supplierId === 'sup-007' && p.planningGroupId === 'pg-MG-20')
    );
    const carried = plan.weeks.find((w) => w.week === CARRIED_WEEK);
    expect(carried?.entry).toEqual({
      week: CARRIED_WEEK,
      allocated: 90000,
      carriedFrom: FROM_WEEK
    });

    // A production batch finishing in the carried week, above the carried figure.
    inventoryDeclarationStore.add(
      /** @type {InventoryDeclaration} */ (
        /** @type {unknown} */ ({
          id: inventoryDeclarationStore.nextNumber(),
          supplierId: 'sup-007',
          materialCode: 'PK-PETB-8801',
          declaredAt: '2026-09-01T02:00:00.000Z',
          totalQty: 0,
          uom: 'PCS',
          inProductionQty: 180000,
          productionCompletionDate: '2026-12-01',
          provenance: { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' }
        })
      )
    );
    const sim = simulateSupplierStock(
      {
        supplierId: 'sup-007',
        materialCode: 'PK-PETB-8801',
        checkDate: '2026-09-07',
        overrides: []
      },
      simulationWorld(NOW)
    );
    expect(isSimulationRefusal(sim)).toBe(false);
    if (isSimulationRefusal(sim)) return;
    // Production completing 1 December falls in the carried week of 30 November.
    const production = sim.weekly
      .find((w) => w.weekStart === CARRIED_WEEK)
      ?.events.find((e) => e.kind === 'inProduction');
    expect(production).toMatchObject({ qty: 90000, uncappedQty: 180000 });
    expect(sim.flags).toContainEqual({ code: 'cappedByCapacity', week: CARRIED_WEEK });

    renderWithProviders(<BuyerCapacity />, { identity: PLANNER, route: '/buyer/capacity' });
    const grid = await screen.findByTestId(`capacity-grid-${PLAN_KEY}`, {}, { timeout: 15000 });
    expect(cellAt(grid, 'allocated', CARRIED_WEEK)).toHaveTextContent(qty(90000));
  });
});
