import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { screen, within, fireEvent, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders, BUYER } from '@test/test-utils';
import BuyerOrderPlan from './BuyerOrderPlan';
import BuyerMaterialRequirement from './BuyerMaterialRequirement';
import BuyerSafetyStock from './BuyerSafetyStock';
import { mockDataService } from '@services/data/mock/mockDataService';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { isLive } from '@services/liveness';
import { PERSONA_SYSTEM_ROLES, SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { CALL_OFF_PO_STATES, callOffViews } from '@services/transitions/callOffRules';
import i18n from '@lib/i18n';
/** @import { QueryScope } from '@services/data/types' */
import { umbrellaLineFor } from './orderPlan/orderPlanRelease';
import { buildNeedDateLookup } from './callOffs/needDateDefaults';
import { sdcClock } from '@services/sdc/clock';
import { formatDate, formatNumber } from '@lib/format';

// ─────────────────────────────────────────────────────────────────────────────
// REQ-E14-05 — the planner's Order plan page. Every figure is read back from
// the service for the same scope, never restated. Release (BR-05) ends in the
// call-off STORE, as a DRAFT on the supplier's open umbrella line.
// ─────────────────────────────────────────────────────────────────────────────

/** @type {QueryScope} */
const buyerScope = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer
};
/** @type {QueryScope} */
const supplierScope = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
};
const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };

beforeEach(() => {
  callOffStore.reset();
  purchaseOrderStore.reset();
});
afterEach(() => {
  void i18n.changeLanguage('en');
});

const plan = async () =>
  /** @type {import('@services/data/types').OrderPlanView} */ (
    await mockDataService.procurement.getOrderPlan(buyerScope)
  );
/**
 * P-12 — opens one of the page's tabs, by its visible name.
 * @param {string} name
 */
const openTab = async (name) => fireEvent.click(await screen.findByRole('tab', { name }));

const openPos = async () =>
  (
    await mockDataService.procurement.getPurchaseOrders(buyerScope, {
      status: [...CALL_OFF_PO_STATES]
    })
  ).items;

describe('BuyerOrderPlan — the planner page (REQ-E14-05)', () => {
  it('renders inside the app shell with the SIMULATED engine pill — never Live — and every cost rate labelled a placeholder', async () => {
    expect(isLive('engineDataset')).toBe(false);
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    expect(await screen.findByRole('heading', { name: 'What to order' })).toBeInTheDocument();
    // FUX A4 (F-14): one simulated-data banner in place of the engine pill.
    expect(screen.getByTestId('simulated-data-banner')).toHaveTextContent(
      'Sample data. Nothing here reaches suppliers or SAP.'
    );
    expect(screen.queryByText('Live')).toBeNull();
    // P-12 — the cost rates sit under "How it is sized".
    await openTab('How it is sized');
    for (const k of ['holding', 'order', 'rent']) {
      expect(screen.getByTestId(`op-cost-placeholder-${k}`)).toHaveTextContent(
        'Placeholder — Finance to confirm'
      );
    }
    expect(screen.getByTestId('op-cost-placeholder-penalty')).toHaveTextContent(
      'Placeholder — the Material Planner to confirm'
    );
    expect(screen.getByTestId('op-cost-rent')).toHaveTextContent('Rp 35.000');
    expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0);
  });

  it('AC-02: the packaging fill for every week, against capacity, with rented pallets and their cost — the service’s own figures', async () => {
    const p = await plan();
    const pk = /** @type {import('@services/data/types').WarehousePlanView} */ (
      p.warehouses.find((w) => w.kind === 'packaging')
    );
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    // P-12 — the weekly fill is the "Warehouse fill" tab.
    await openTab('Warehouse fill');
    await screen.findByTestId('op-fill');
    expect(screen.getByTestId('op-capacity')).toHaveTextContent('SYN-WH-PK');
    expect(screen.getByTestId('op-capacity')).toHaveTextContent('1,800 pallets');
    for (const wk of pk.weeks) {
      expect(screen.getByTestId(`op-fill-plan-${wk.weekStart}`)).toHaveTextContent(
        `${Math.round(/** @type {NonNullable<typeof wk.fill>} */ (wk.fill) * 100)}%`
      );
    }
    const over = /** @type {import('@services/engine/orderSizing').WarehouseWeek} */ (
      pk.weeks.find((wk) => wk.rentedPallets > 0)
    );
    expect(screen.getByTestId(`op-rent-${over.weekStart}`).textContent).toMatch(/^Rp /);
    // CAP-1 wave 2 — the week is a column: its status pill is the column's cell.
    expect(
      within(screen.getByTestId(`op-fill-status-${over.weekStart}`)).getByText('Over capacity')
    ).toBeInTheDocument();
    expect(screen.getByTestId('op-kpi-orders')).toHaveTextContent(String(pk.after.orders));
  });

  it('BL-117 / FUX-D3: the cap on rented space is shown with the rates; weeks that do not fit are a count line linking to Make warehouse room, with no choice control', async () => {
    const p = await plan();
    const pk = /** @type {import('@services/data/types').WarehousePlanView} */ (
      p.warehouses.find((w) => w.kind === 'packaging')
    );
    // The cap in force is the administrator's default (25%), a placeholder the Warehouse confirms.
    expect(p.costs.maxRentedShare).toBe(0.25);
    expect(pk.maxRentedPallets).toBe(450);
    expect(pk.shortfallWeeks.length).toBeGreaterThan(0);
    const sw = pk.shortfallWeeks[0];
    const n = pk.shortfallWeeks.length;
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const line = await screen.findByTestId('op-shortfall-count');
    expect(screen.getByTestId('op-max-rented')).toHaveTextContent('450 pallets');
    // One line: the count and where to decide.
    expect(line).toHaveTextContent(
      `${n} ${n === 1 ? 'week does' : 'weeks do'} not fit. Decide on Make warehouse room.`
    );
    expect(
      within(line).getByRole('link', { name: 'Decide on Make warehouse room.' })
    ).toHaveAttribute('href', expect.stringContaining('/buyer/reschedule'));
    // The card, its choice control and the "not saved" sentence are gone.
    expect(screen.queryByTestId('op-shortfall')).toBeNull();
    expect(screen.queryByTestId(`op-short-${sw.weekStart}`)).toBeNull();
    expect(
      screen.queryAllByRole('group', { name: /cover the shortfall|handle this week/ })
    ).toEqual([]);
    expect(screen.queryByText(/is not saved/)).toBeNull();
    // P-12 — the cap is on "How it is sized", the weeks beyond it on "Warehouse fill".
    await openTab('How it is sized');
    expect(await screen.findByTestId('op-cost-maxRent')).toHaveTextContent('25% of owned capacity');
    expect(screen.getByTestId('op-cost-placeholder-maxRent')).toHaveTextContent(
      'Placeholder — the Warehouse to confirm'
    );
    await openTab('Warehouse fill');
    expect(await screen.findByTestId(`op-beyond-${sw.weekStart}`)).toHaveTextContent(
      'beyond the limit'
    );
  });

  it('FUX-D3: the count line renders in Indonesian', async () => {
    const pk = /** @type {import('@services/data/types').WarehousePlanView} */ (
      (await plan()).warehouses.find((w) => w.kind === 'packaging')
    );
    await i18n.changeLanguage('id');
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    expect(await screen.findByTestId('op-shortfall-count')).toHaveTextContent(
      `${pk.shortfallWeeks.length} minggu tidak muat. Putuskan di Kosongkan ruang gudang.`
    );
  });

  it('BR-04: every recommendation shows the constraint that bound it and its saving', async () => {
    const p = await plan();
    const recs = /** @type {import('@services/data/types').WarehousePlanView} */ (
      p.warehouses.find((w) => w.kind === 'packaging')
    ).materials.flatMap((m) => m.recommendations);
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    await screen.findByTestId('op-recs');
    // IA F-1 — the list opens on its first rows; open it all to read every row.
    fireEvent.click(screen.getByTestId('op-recs-toggle'));
    for (const r of recs) {
      expect(screen.getByTestId(`op-rec-${r.materialCode}-${r.weekStart}`)).toBeInTheDocument();
      expect(
        screen.getByTestId(`op-binding-${r.materialCode}-${r.weekStart}`).textContent
      ).not.toBe('');
    }
    const withSaving = /** @type {import('@services/engine/orderSizing').Recommendation} */ (
      recs.find((r) => r.savedIdr !== null && r.savedIdr > 0)
    );
    expect(
      screen.getByTestId(`op-saved-${withSaving.materialCode}-${withSaving.weekStart}`).textContent
    ).toMatch(/^Rp [\d.]+ less than/);
  });

  it('the raw-material warehouse is planned separately (ENG-D7): its own capacity, and no order needed on this data', async () => {
    const p = await plan();
    const rm = /** @type {import('@services/data/types').WarehousePlanView} */ (
      p.warehouses.find((w) => w.kind === 'rawMaterial')
    );
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    fireEvent.click(await screen.findByRole('radio', { name: 'Raw material warehouse' }));
    expect(screen.getByTestId('op-capacity')).toHaveTextContent('SYN-WH-RM');
    expect(rm.after.orders).toBe(0);
    expect(screen.getByTestId('op-recs-empty')).toBeInTheDocument();
  });

  it('BR-05: “Create draft call-off” dispatches the existing draft verb on the supplier’s open line — a DRAFT in the store, nothing released', async () => {
    const p = await plan();
    const pos = await openPos();
    const today = sdcClock.now().slice(0, 10);
    const candidates = p.warehouses
      .flatMap((w) => w.materials.flatMap((m) => m.recommendations))
      .filter((r) => umbrellaLineFor(pos, r.supplierId, r.materialCode) !== null);
    expect(candidates.length).toBeGreaterThan(0);
    const r = candidates[0];
    const line = /** @type {NonNullable<ReturnType<typeof umbrellaLineFor>>} */ (
      umbrellaLineFor(pos, r.supplierId, r.materialCode)
    );
    const before = callOffStore.all().length;
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    fireEvent.click(await screen.findByTestId(`op-draft-${r.materialCode}-${r.weekStart}`));
    await waitFor(() => expect(callOffStore.all().length).toBe(before + 1));
    const made = /** @type {import('@services/data/types').CallOff} */ (
      callOffStore.all().find((c) => c.poLineId === line.line.id && c.quantity === r.quantity)
    );
    expect(made.status).toBe('Draft');
    const [inventory, safety, suppliers, callOffs, asns, receipts] = await Promise.all([
      mockDataService.procurement.getInventory(buyerScope),
      mockDataService.procurement.getSafetyStock(buyerScope),
      mockDataService.suppliers.list(buyerScope),
      mockDataService.procurement.getCallOffs(buyerScope),
      mockDataService.procurement.getASNs(buyerScope),
      mockDataService.procurement.getGoodsReceipts(buyerScope)
    ]);
    const views = callOffViews(callOffs.items, asns.items, receipts.items, sdcClock.now());
    const needDateFor = buildNeedDateLookup({
      today,
      positions: inventory.items,
      safetyStock: safety,
      suppliers: suppliers.items,
      views
    });
    // CLO-1 BR-02 — the later of the date from ROP Fisik and the row's Monday.
    const ropDate = needDateFor(r.supplierId ?? '', r.materialCode).needDate;
    expect(ropDate).not.toBe('');
    expect(made.needDate).toBe(ropDate > r.weekStart ? ropDate : r.weekStart);
    expect(made.releasedAt).toBeUndefined();
    // X-03 — the draft names the engine as its origin, so release refuses it while simulated.
    expect(made.origin).toBe('engine');
    expect(await screen.findByText('Draft created')).toBeInTheDocument();
  });

  it('X-03: beside “Create draft call-off” the page says such drafts cannot be released until the SAP feed is live — EN and ID', async () => {
    expect(isLive('engineDataset')).toBe(false);
    const p = await plan();
    const pos = await openPos();
    const r = /** @type {import('@services/engine/orderSizing').Recommendation} */ (
      p.warehouses
        .flatMap((w) => w.materials.flatMap((m) => m.recommendations))
        .find((x) => umbrellaLineFor(pos, x.supplierId, x.materialCode) !== null)
    );
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const row = await screen.findByTestId(`op-rec-${r.materialCode}-${r.weekStart}`);
    expect(
      within(row).getByTestId(`op-draft-${r.materialCode}-${r.weekStart}`)
    ).toBeInTheDocument();
    expect(
      within(row).getByTestId(`op-release-withheld-${r.materialCode}-${r.weekStart}`)
    ).toHaveTextContent(
      'cannot be released to the supplier until the Master Data Management team’s SAP feed is live'
    );
    await i18n.changeLanguage('id');
    await waitFor(() =>
      expect(
        screen.getByTestId(`op-release-withheld-${r.materialCode}-${r.weekStart}`)
      ).toHaveTextContent(
        'tidak dapat dirilis ke pemasok sampai data SAP dari tim Master Data Management tersedia'
      )
    );
  });

  it('X-03: a seat that cannot draft sees no release note — the note belongs to the act', async () => {
    renderWithProviders(<BuyerOrderPlan />, {
      identity: { ...BUYER, businessRoles: ['finance'] },
      route: '/buyer/order-plan'
    });
    await screen.findByTestId('op-recs');
    expect(screen.queryAllByTestId(/^op-release-withheld-/)).toEqual([]);
  });

  it('a recommendation with no open agreement for its supplier and material says “No PO” and offers no act', async () => {
    const p = await plan();
    const pos = await openPos();
    const blocked = /** @type {import('@services/engine/orderSizing').Recommendation} */ (
      p.warehouses
        .flatMap((w) => w.materials.flatMap((m) => m.recommendations))
        .find((r) => umbrellaLineFor(pos, r.supplierId, r.materialCode) === null)
    );
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const row = await screen.findByTestId(`op-rec-${blocked.materialCode}-${blocked.weekStart}`);
    expect(within(row).getByText('No PO')).toBeInTheDocument();
    // No act: the row's only button is the read-only "Why this quantity" control (FUX2 B3).
    expect(
      within(row)
        .getAllByRole('button')
        .map((b) => b.getAttribute('data-testid'))
    ).toEqual([`op-wq-open-${blocked.materialCode}-${blocked.weekStart}`]);
  });

  it('a PTI seat without the planning lane sees who acts, not the draft control', async () => {
    renderWithProviders(<BuyerOrderPlan />, {
      identity: { ...BUYER, businessRoles: ['finance'] },
      route: '/buyer/order-plan'
    });
    await screen.findByTestId('op-recs');
    expect(screen.queryByRole('button', { name: 'Create draft call-off' })).toBeNull();
    expect(screen.getAllByTestId('handoff-orderplan-draft').length).toBeGreaterThan(0);
  });

  it('X-03: a supplier scope gets nothing — simulated engine output is PTI’s only', async () => {
    expect(await mockDataService.procurement.getOrderPlan(supplierScope)).toBeNull();
  });

  it('BR-03 is live on the page: the run compares against last week’s plan, and says as of when', async () => {
    const p = await plan();
    expect(p.hasPreviousPlan).toBe(true);
    expect(p.previousAsOf).not.toBeNull();
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    expect(await screen.findByText(/weighed against last week’s plan/)).toBeInTheDocument();
  });

  it('F-07 / P-12: the decision comes first — the Orders tab opens on Recommended orders; the weekly fill and the cost rates and How it works are tabs after it', async () => {
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const recs = await screen.findByTestId('op-recs');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Orders',
      'Warehouse fill',
      'How it is sized'
    ]);
    expect(screen.getByRole('tab', { name: 'Orders' })).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByRole('tabpanel')).getByTestId('op-recs')).toBe(recs);
    expect(screen.getByTestId('op-below-demand')).toBeInTheDocument();
    for (const id of ['op-fill', 'op-costs', 'op-definitions', 'about-this-page']) {
      expect(screen.queryByTestId(id), id).toBeNull();
    }
    expect(
      screen.getByTestId('op-kpis').compareDocumentPosition(recs) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      (await screen.findByTestId('data-health-chip')).compareDocumentPosition(
        screen.getByTestId('op-kpis')
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    // The fill is the whole of its tab, so it opens shown.
    await openTab('Warehouse fill');
    const fill = await screen.findByTestId('op-fill');
    expect(fill.tagName).toBe('DETAILS');
    expect(fill).toHaveAttribute('open');
    expect(screen.queryByTestId('op-recs')).toBeNull();
    // F-22 — the fill says it includes the recommended orders, and why Reschedule can read higher.
    expect(screen.getByTestId('op-fill-basis')).toHaveTextContent(
      'Includes the recommended orders'
    );
    await openTab('How it is sized');
    for (const id of ['op-costs', 'op-definitions', 'about-this-page']) {
      const el = await screen.findByTestId(id);
      expect(el.tagName).toBe('DETAILS');
      expect(el).not.toHaveAttribute('open');
    }
  });

  it('F-06 / F-02: the plan source and its date, the links to the full pages behind each quantity, and the Data health chip', async () => {
    const run = /** @type {import('@services/data/types').OrderPlanView} */ (
      await mockDataService.procurement.getOrderPlan(buyerScope)
    );
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const source = await screen.findByTestId('op-plan-source');
    expect(source).toHaveTextContent('Plan source: SAP finished-goods plan,');
    expect(
      within(source).getByText(
        formatDate(/** @type {NonNullable<typeof run.planMadeAt>} */ (run.planMadeAt))
      )
    ).toBeInTheDocument();
    expect(screen.getByTestId('op-why')).toHaveTextContent('Full pages behind each quantity:');
    expect(screen.getByTestId('op-why-requirement')).toHaveAttribute(
      'href',
      '/buyer/material-requirement'
    );
    expect(screen.getByTestId('op-why-safety')).toHaveAttribute('href', '/buyer/safety-stock');
    expect(await screen.findByTestId('data-health-chip-failing')).toHaveTextContent('failing');
  });

  it('renders in Indonesian', async () => {
    await i18n.changeLanguage('id');
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    expect(await screen.findByRole('heading', { name: 'Apa yang dipesan' })).toBeInTheDocument();
    await openTab('Cara jumlahnya dihitung');
    expect(await screen.findByTestId('op-cost-placeholder-rent')).toHaveTextContent(
      'Sementara — menunggu konfirmasi Keuangan'
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// FUX2 B3 (F-07, F-17) — "Why this quantity": one recommended order explained
// in place, with the Material requirement and Safety stock figures for its
// material read from the same hooks the full pages read. Each figure is
// compared with what the FULL PAGE renders for that material, not restated.
// ─────────────────────────────────────────────────────────────────────────────

const firstRec = async () => {
  const pk = /** @type {import('@services/data/types').WarehousePlanView} */ (
    (await plan()).warehouses.find((w) => w.kind === 'packaging')
  );
  const rows = pk.materials
    .flatMap((m) => m.recommendations.map((rec) => ({ rec, m })))
    .sort(
      (a, b) =>
        a.rec.weekStart.localeCompare(b.rec.weekStart) ||
        a.rec.materialCode.localeCompare(b.rec.materialCode)
    );
  expect(rows.length).toBeGreaterThan(0);
  return rows[0];
};

const pages = (
  <Routes>
    <Route path="/buyer/order-plan" element={<BuyerOrderPlan />} />
    <Route path="/buyer/material-requirement" element={<BuyerMaterialRequirement />} />
    <Route path="/buyer/safety-stock" element={<BuyerSafetyStock />} />
  </Routes>
);

/**
 * @param {string} code
 * @param {string} week
 */
const openWhy = async (code, week) => {
  const toggle = await screen.findByTestId(`op-wq-open-${code}-${week}`);
  expect(toggle.tagName).toBe('BUTTON');
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  const panel = await screen.findByTestId('op-wq-panel');
  return { toggle, panel };
};

// Each spec renders up to 3 engine pages; under a loaded runner that passes 5 s.
const PANEL_TIMEOUT = 30000;

describe('BuyerOrderPlan — "Why this quantity" panel (FUX2 B3)', () => {
  it(
    'shows the same net requirement as Material requirement and the same safety stock as Safety stock targets for that material',
    async () => {
      const { rec, m } = await firstRec();
      const code = rec.materialCode;

      const mrq = renderWithProviders(<BuyerMaterialRequirement />, {
        identity: PLANNER,
        route: '/buyer/material-requirement'
      });
      const mrqNet =
        /** @type {NonNullable<(Awaited<ReturnType<typeof screen.findByTestId>>)['textContent']>} */ (
          (await screen.findByTestId(`mrq-total-net-${code}`)).textContent
        );
      fireEvent.click(screen.getByTestId(`mrq-row-${code}`));
      const mrqWeekNet =
        /** @type {NonNullable<(Awaited<ReturnType<typeof screen.findByTestId>>)['textContent']>} */ (
          (await screen.findByTestId(`mrq-net-${rec.weekStart}`)).textContent
        );
      const mrqSs =
        /** @type {NonNullable<(ReturnType<typeof screen.getByTestId>)['textContent']>} */ (
          screen.getByTestId(`mrq-ss-${code}`).textContent
        );
      mrq.unmount();
      const sst = renderWithProviders(<BuyerSafetyStock />, {
        identity: PLANNER,
        route: '/buyer/safety-stock'
      });
      const sstSs =
        /** @type {NonNullable<(Awaited<ReturnType<typeof screen.findByTestId>>)['textContent']>} */ (
          (await screen.findByTestId(`sst-ss-${code}`)).textContent
        );
      const sstRop =
        /** @type {NonNullable<(ReturnType<typeof screen.getByTestId>)['textContent']>} */ (
          screen.getByTestId(`sst-rop-${code}`).textContent
        );
      sst.unmount();

      renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
      const { panel } = await openWhy(code, rec.weekStart);
      expect(within(panel).getByText(code)).toBeInTheDocument();
      expect(await within(panel).findByTestId('op-wq-net')).toHaveTextContent(
        `${mrqWeekNet} ${m.uom}`
      );
      expect(within(panel).getByTestId('op-wq-net-total')).toHaveTextContent(`${mrqNet} ${m.uom}`);
      expect(await within(panel).findByTestId('op-wq-ss')).toHaveTextContent(sstSs);
      expect(within(panel).getByTestId('op-wq-rop')).toHaveTextContent(sstRop);
      // The Material requirement page's safety stock column agrees with the Safety stock page for this material.
      expect(sstSs).toBe(`${mrqSs} ${m.uom}`);

      // The order sizing: MOQ, multiple, space and the quantity the row shows.
      expect(within(panel).getByTestId('op-wq-quantity')).toHaveTextContent(
        /** @type {NonNullable<(ReturnType<typeof screen.getByTestId>)['textContent']>} */ (
          screen.getByTestId(`op-qty-${code}-${rec.weekStart}`).textContent
        )
      );
      expect(within(panel).getByTestId('op-wq-moq')).toHaveTextContent(`${formatNumber(m.moq)}`);
      expect(within(panel).getByTestId('op-wq-binding')).toHaveTextContent(
        /** @type {NonNullable<(ReturnType<typeof screen.getByTestId>)['textContent']>} */ (
          screen.getByTestId(`op-binding-${code}-${rec.weekStart}`).textContent
        )
      );
      // Term tips at the point of use.
      expect(within(panel).getByTestId('term-tip-safety-stock')).toBeInTheDocument();
      expect(within(panel).getByTestId('term-tip-reorder-point')).toBeInTheDocument();
    },
    PANEL_TIMEOUT
  );

  it(
    'the requirement block shows the order’s week as the engine nets it, so the figures reconcile, and says the rule',
    async () => {
      const { rec, m } = await firstRec();
      const run = /** @type {import('@services/data/types').MaterialRequirementView} */ (
        await mockDataService.procurement.getMaterialRequirement(buyerScope, false)
      );
      const wk = /** @type {import('@services/engine/requirement').MaterialWeek} */ (
        /** @type {import('@services/data/types').MaterialPlanView} */ (
          run.materials.find((x) => x.materialCode === rec.materialCode)
        ).weeks.find((w) => w.weekStart === rec.weekStart)
      );
      // The engine's rule (requirement.js netMaterial): net = max(0, gross + SS − (stock at start + receipts)).
      expect(wk.net).toBeCloseTo(
        Math.max(0, wk.gross + wk.safetyStock - (wk.projectedStart + wk.receipts)),
        6
      );
      renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
      const { panel } = await openWhy(rec.materialCode, rec.weekStart);
      /** @param {number} x */
      const q = (x) =>
        `${formatNumber(m.uom === 'PCS' ? Math.round(x) : Math.round(x * 10) / 10)} ${m.uom}`;
      expect(await within(panel).findByTestId('op-wq-gross')).toHaveTextContent(q(wk.gross));
      expect(within(panel).getByTestId('op-wq-req-safety')).toHaveTextContent(q(wk.safetyStock));
      expect(within(panel).getByTestId('op-wq-stock')).toHaveTextContent(q(wk.projectedStart));
      expect(within(panel).getByTestId('op-wq-confirmed')).toHaveTextContent(q(wk.receipts));
      expect(within(panel).getByTestId('op-wq-net')).toHaveTextContent(q(wk.net));
      expect(within(panel).getByTestId('op-wq-rule')).toHaveTextContent(
        'Worked out week by week, and never below zero. Stock at start of week already includes the orders planned for earlier weeks'
      );
    },
    PANEL_TIMEOUT
  );

  it(
    'the panel’s links reach the 2 full pages',
    async () => {
      const { rec } = await firstRec();
      const first = renderWithProviders(pages, { identity: PLANNER, route: '/buyer/order-plan' });
      let { panel } = await openWhy(rec.materialCode, rec.weekStart);
      fireEvent.click(await within(panel).findByTestId('op-wq-link-requirement'));
      expect(
        await screen.findByRole('heading', { name: 'Material requirement' })
      ).toBeInTheDocument();
      first.unmount();

      renderWithProviders(pages, { identity: PLANNER, route: '/buyer/order-plan' });
      ({ panel } = await openWhy(rec.materialCode, rec.weekStart));
      fireEvent.click(within(panel).getByTestId('op-wq-link-safety'));
      expect(
        await screen.findByRole('heading', { name: 'Safety stock targets' })
      ).toBeInTheDocument();
    },
    PANEL_TIMEOUT
  );

  it(
    'opens and closes by keyboard: focus moves into the panel, Escape closes it and returns focus to its control',
    async () => {
      const { rec } = await firstRec();
      renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
      // A native <button>: Enter and Space activate it as a click.
      const { toggle, panel } = await openWhy(rec.materialCode, rec.weekStart);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(toggle).toHaveAttribute('aria-controls', panel.id);
      expect(document.activeElement).toBe(within(panel).getByRole('heading', { level: 3 }));

      fireEvent.keyDown(/** @type {Element} */ (document.activeElement), { key: 'Escape' });
      expect(screen.queryByTestId('op-wq-panel')).toBeNull();
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await waitFor(() => expect(document.activeElement).toBe(toggle));

      // The Close button closes it too, and the control toggles it shut.
      fireEvent.click(toggle);
      fireEvent.click(await screen.findByTestId('op-wq-close'));
      expect(screen.queryByTestId('op-wq-panel')).toBeNull();
      fireEvent.click(toggle);
      expect(await screen.findByTestId('op-wq-panel')).toBeInTheDocument();
      fireEvent.click(toggle);
      expect(screen.queryByTestId('op-wq-panel')).toBeNull();
    },
    PANEL_TIMEOUT
  );

  it(
    'renders in Indonesian',
    async () => {
      const { rec } = await firstRec();
      await i18n.changeLanguage('id');
      renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
      const toggle = await screen.findByTestId(`op-wq-open-${rec.materialCode}-${rec.weekStart}`);
      expect(toggle).toHaveTextContent('Mengapa kuantitas ini');
      fireEvent.click(toggle);
      const panel = await screen.findByTestId('op-wq-panel');
      expect(await within(panel).findByTestId('op-wq-rule')).toHaveTextContent(
        'Dihitung minggu per minggu, dan tidak pernah di bawah nol.'
      );
      expect(within(panel).getByTestId('op-wq-link-safety')).toHaveTextContent(
        'Buka Target stok pengaman'
      );
      expect(screen.getByTestId('op-why')).toHaveTextContent(
        'Halaman lengkap di balik setiap kuantitas:'
      );
    },
    PANEL_TIMEOUT
  );
});

// ─────────────────────────────────────────────────────────────────────────────
// P-12 / P-07 / IA-B13 — the tabs in the address, the what-if row link, and
// the link from a created draft to that draft on Call-offs.
// ─────────────────────────────────────────────────────────────────────────────

describe('BuyerOrderPlan — tabs, what-if and the draft link (P-12, P-07, IA-B13)', () => {
  it('?tab=fill opens Warehouse fill; ?tab=sizing opens How it is sized; an unknown tab opens Orders', async () => {
    const fill = renderWithProviders(<BuyerOrderPlan />, {
      identity: PLANNER,
      route: '/buyer/order-plan?tab=fill'
    });
    expect(await screen.findByTestId('op-fill')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Warehouse fill' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.queryByTestId('op-recs')).toBeNull();
    fill.unmount();

    const sizing = renderWithProviders(<BuyerOrderPlan />, {
      identity: PLANNER,
      route: '/buyer/order-plan?tab=sizing'
    });
    expect(await screen.findByTestId('op-costs')).toBeInTheDocument();
    expect(screen.queryByTestId('op-recs')).toBeNull();
    sizing.unmount();

    renderWithProviders(<BuyerOrderPlan />, {
      identity: PLANNER,
      route: '/buyer/order-plan?tab=bogus'
    });
    expect(await screen.findByTestId('op-recs')).toBeInTheDocument();
  });

  it('each recommendation carries "Try a what-if" with its material and supplier', async () => {
    const { rec: r, m } = await firstRec();
    expect(r.supplierId).not.toBeNull();
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const link = await screen.findByTestId(`op-whatif-${r.materialCode}-${r.weekStart}`);
    expect(link).toHaveTextContent('Try a what-if');
    const href = new URL(/** @type {string} */ (link.getAttribute('href')), 'http://x');
    expect(href.pathname).toBe('/buyer/what-if');
    expect(href.searchParams.get('material')).toBe(r.materialCode);
    expect(href.searchParams.get('supplier')).toBe(r.supplierId);
    expect(link).toHaveAccessibleName(
      `Try a what-if for ${r.materialCode} from ${m.supplierName ?? r.supplierId}`
    );
  });

  it('after "Create draft call-off", the row links to that draft on Call-offs — EN and ID', async () => {
    const p = await plan();
    const pos = await openPos();
    const r = /** @type {import('@services/engine/orderSizing').Recommendation} */ (
      p.warehouses
        .flatMap((w) => w.materials.flatMap((m) => m.recommendations))
        .find((x) => umbrellaLineFor(pos, x.supplierId, x.materialCode) !== null)
    );
    const before = new Set(callOffStore.all().map((c) => c.id));
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    const testId = `op-open-draft-${r.materialCode}-${r.weekStart}`;
    fireEvent.click(await screen.findByTestId(`op-draft-${r.materialCode}-${r.weekStart}`));
    const link = await screen.findByTestId(testId);
    const made = /** @type {import('@services/data/types').CallOff} */ (
      callOffStore.all().find((c) => !before.has(c.id))
    );
    expect(link).toHaveTextContent('Open the draft call-off');
    expect(link).toHaveAttribute(
      'href',
      `/buyer/call-offs?highlight=${encodeURIComponent(made.id)}`
    );
    await i18n.changeLanguage('id');
    await waitFor(() => expect(screen.getByTestId(testId)).toHaveTextContent('Buka draf call-off'));
  });
});
