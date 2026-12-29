// ─────────────────────────────────────────────────────────────────────────────
// BL-487 — a PO line that got no draft at ROP Fisik, because its need date
// could not be calculated, is one of the planner's open tasks: on PTI Home and
// in the bell, until a call-off exists on the line. The setup is the one of
// `callOffs/ropFisikNoNeedDate.bl487.page.test.jsx`: sup-003 has no country, so
// the replenishment cycle of its RM-STEAR-7300 line is missing.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { Route, Routes } from 'react-router-dom';
import { mockSuppliers } from '@data/mockSuppliers';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { setHubRole } from '@components/layout-v2/hubRole';
import { PtiTodoBell } from '@components/layout-v2/PtiTodoBell';
import { applyPtiStockRefresh } from '@services/data/mock/MockCommandService';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { ptiStockStore } from '@services/data/mock/stores/ptiStockStore';
import { callOffTriggerStore } from '@services/data/mock/stores/callOffTriggerStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { POStatus } from '@services/data/types';
import { addDays, dayOf } from '@services/engine/dates';
import { sdcClock } from '@services/sdc';
import i18n from '@lib/i18n';
import BuyerCallOffs from '../BuyerCallOffs';
import BuyerHome from '../BuyerHome';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const SLOW = { timeout: 15000 };
const MAT = 'RM-STEAR-7300';
const LINE = 'li-bl487';
const TASK = 'home-task-calloff-no-need-date';
const EN = 'Call-offs to create by hand: no draft because the need date is missing';
const ID =
  'Call-off yang harus dibuat manual: tidak ada draf karena tanggal kebutuhan belum tersedia';

const sup003 = /** @type {{ country?: string }} */ (mockSuppliers.find((s) => s.id === 'sup-003'));
const country = sup003.country;

const noNeedDate = () => {
  const all = purchaseOrderStore.all();
  const stearic = all.flatMap((p) => p.lineItems).find((l) => l.materialCode === MAT);
  const own = all.find((p) => p.poNumber === 'PO-2026-00128');
  if (!stearic || !own) throw new Error('the seed misses the PO or the material');
  for (const po of all)
    if (po.lineItems.some((l) => l.materialCode === MAT))
      purchaseOrderStore.update(po.id, (p) => ({ ...p, status: POStatus.CLOSED }));
  purchaseOrderStore.update(own.id, (p) => ({
    ...p,
    lineItems: [...p.lineItems, { ...stearic, id: LINE, quantity: 2000, confirmedQty: 2000 }]
  }));
  delete sup003.country;
  applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 1010 }]);
};

/** @type {QueryClient} */
let client;
const newClient = () => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return client;
};

/** The read behind the task has answered, so an absent task is really absent. */
const readAnswered = () =>
  waitFor(
    () =>
      expect(
        client
          .getQueryCache()
          .getAll()
          .find((q) => q.queryKey.includes('ropFisikPrRecommendations'))?.state.status
      ).toBe('success'),
    SLOW
  );

/** @param {readonly string[]} [businessRoles] */
const renderHome = (businessRoles) =>
  renderWithProviders(
    <Routes>
      <Route path="/buyer/home" element={<BuyerHome />} />
      <Route path="/buyer/call-offs" element={<BuyerCallOffs />} />
    </Routes>,
    {
      identity: /** @type {typeof PLANNER} */ (
        businessRoles ? { ...BUYER, businessRoles } : PLANNER
      ),
      route: '/buyer/home',
      queryClient: newClient()
    }
  );

/** @returns {Promise<HTMLElement>} */
const openBell = async () => {
  renderWithProviders(<PtiTodoBell />, { identity: PLANNER, queryClient: newClient() });
  const bell = await screen.findByTestId('pti-notice-bell');
  // A row of another read: the bell has loaded.
  await waitFor(() => expect(bell).not.toHaveAttribute('data-todo-count', '0'), SLOW);
  fireEvent.click(bell);
  return screen.getByTestId('pti-todo-panel');
};

afterEach(async () => {
  sup003.country = country;
  callOffStore.reset();
  purchaseOrderStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
  setHubRole('ALL');
  await i18n.changeLanguage('en');
});

describe('BL-487 — PTI Home', () => {
  it('shows one task that opens the message on "To act"', async () => {
    noNeedDate();
    renderHome();
    const task = await screen.findByTestId(TASK, {}, SLOW);
    expect(task).toHaveTextContent(EN);
    expect(task).toHaveTextContent(/^1/);
    fireEvent.click(task);
    expect(await screen.findByTestId(`calloff-no-need-date-${LINE}`, {}, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'To act' })).toHaveAttribute('aria-selected', 'true');
  }, 40000);

  it('reads in Indonesian', async () => {
    await i18n.changeLanguage('id');
    noNeedDate();
    renderHome();
    expect(await screen.findByTestId(TASK, {}, SLOW)).toHaveTextContent(ID);
  }, 30000);

  it('is absent when every line got its draft, and when a call-off exists on the line', async () => {
    applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 1010 }]);
    const first = renderHome();
    await screen.findByTestId('home-task-inventory-high-alerts', {}, SLOW);
    await readAnswered();
    expect(screen.queryByTestId(TASK)).toBeNull();
    first.unmount();
    callOffStore.reset();
    callOffTriggerStore.reset();

    noNeedDate();
    const second = renderHome();
    await screen.findByTestId(TASK, {}, SLOW);
    second.unmount();
    const [sample] = callOffStore.all();
    if (!sample?.lines?.[0]) throw new Error('sample call-off has no line');
    callOffStore.add({
      ...sample,
      id: 'co-bl487',
      poLineId: LINE,
      lines: [{ ...sample.lines[0], poLineId: LINE }],
      status: 'Draft',
      needDate: addDays(dayOf(sdcClock.now()), 14)
    });
    renderHome();
    await screen.findByTestId('home-task-inventory-high-alerts', {}, SLOW);
    await readAnswered();
    expect(screen.queryByTestId(TASK)).toBeNull();
  }, 60000);

  it('hides behind the link for a seat that cannot plan a call-off', async () => {
    noNeedDate();
    renderHome(['finance']);
    // The link reveals the row, so the read has answered; hiding it again
    // leaves the list this seat starts with.
    fireEvent.click(await screen.findByTestId('home-hidden-toggle', {}, SLOW));
    await screen.findByTestId(TASK, {}, SLOW);
    fireEvent.click(screen.getByTestId('home-hidden-toggle'));
    expect(screen.queryByTestId(TASK)).toBeNull();
  }, 30000);
});

describe('BL-487 — the bell', () => {
  it('lists the task beside the others', async () => {
    noNeedDate();
    const panel = await openBell();
    expect(await within(panel).findByText(EN, {}, SLOW)).toBeInTheDocument();
  }, 30000);

  it('does not list it on the sample data', async () => {
    const panel = await openBell();
    await within(panel).findByText('High-risk inventory and capacity alerts', {}, SLOW);
    await readAnswered();
    expect(within(panel).queryByText(EN)).toBeNull();
  }, 30000);
});
