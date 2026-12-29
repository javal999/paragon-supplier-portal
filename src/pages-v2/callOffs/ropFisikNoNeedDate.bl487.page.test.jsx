// ─────────────────────────────────────────────────────────────────────────────
// BL-487 — Call-offs "To act" and What to order say which PO line got no draft
// at ROP Fisik, because its need date could not be calculated, and open the new
// call-off form on that line. sup-003 holds two lines of RM-STEAR-7300 here and
// has no country: the message names the older PO, which has less left, so a
// link that picks the largest line would open the wrong one.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { mockSuppliers } from '@data/mockSuppliers';
import { renderWithProviders, BUYER } from '@test/test-utils';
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
import BuyerOrderPlan from '../BuyerOrderPlan';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const SLOW = { timeout: 15000 };
const MAT = 'RM-STEAR-7300';
const LINE = 'li-bl487';
// BL-482d (CLO-8 BR-03): the calculated Max is 2,800, so the room at SOH 1,010
// is 1,790 (was 390 KG under Max 1,400); the line has no MDQ, so the quantity
// it would draft is the room.
const EN =
  'No draft for RM-STEAR-7300: 1,790 KG from Sample Fragrance House Indonesia, PO-2026-00128. The replenishment cycle is missing. Create the call-off and enter a need date.';
const ID =
  'Tidak ada draf untuk RM-STEAR-7300: 1.790 KG dari Sample Fragrance House Indonesia, PO-2026-00128. Siklus pengisian belum tersedia. Buat call-off dan isi tanggal kebutuhan.';

const sup003 = /** @type {{ country?: string }} */ (mockSuppliers.find((s) => s.id === 'sup-003'));
const country = sup003.country;

beforeEach(() => {
  const all = purchaseOrderStore.all();
  const stearic = all.flatMap((p) => p.lineItems).find((l) => l.materialCode === MAT);
  if (!stearic) throw new Error(`${MAT} missing from the seed`);
  const own = all.find((p) => p.poNumber === 'PO-2026-00128');
  const larger = all.find((p) => p.poNumber === 'PO-2026-01933');
  if (!own || !larger) throw new Error('a PO is missing from the seed');
  for (const po of all)
    if (po.id !== larger.id && po.lineItems.some((l) => l.materialCode === MAT))
      purchaseOrderStore.update(po.id, (p) => ({ ...p, status: POStatus.CLOSED }));
  purchaseOrderStore.update(own.id, (p) => ({
    ...p,
    lineItems: [...p.lineItems, { ...stearic, id: LINE, quantity: 2000, confirmedQty: 2000 }]
  }));
  // The later, larger line of the same supplier.
  purchaseOrderStore.update(larger.id, (p) => ({ ...p, supplierId: 'sup-003' }));
  delete sup003.country;
  applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 1010 }]);
});

afterEach(async () => {
  sup003.country = country;
  callOffStore.reset();
  purchaseOrderStore.reset();
  ptiStockStore.reset();
  callOffTriggerStore.reset();
  await i18n.changeLanguage('en');
});

const form = async () => {
  await waitFor(() => expect(document.querySelector('aside[role="dialog"]')).not.toBeNull(), SLOW);
  return within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));
};

describe('Call-offs "To act"', () => {
  it('shows the message, and its action opens the form where a typed date creates the call-off', async () => {
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    fireEvent.click(await screen.findByRole('tab', { name: 'To act' }));
    const message = await screen.findByTestId(`calloff-no-need-date-${LINE}`, {}, SLOW);
    expect(message).toHaveTextContent(EN);
    expect(screen.queryByTestId('calloff-rop-fisik-empty')).toBeNull();

    fireEvent.click(within(message).getByRole('button', { name: 'Create call-off' }));
    const p = await form();
    expect(p.getByText('New call-off on PO-2026-00128')).toBeInTheDocument();
    expect(p.getByTestId('calloff-need-date-basis')).toHaveTextContent(
      'the replenishment cycle is missing'
    );
    const date = p.getByLabelText(i18n.t('co.field.needDate'));
    expect(date).toHaveValue('');
    const typed = addDays(dayOf(sdcClock.now()), 14);
    fireEvent.change(p.getByLabelText(/Quantity/), { target: { value: '390' } });
    fireEvent.change(date, { target: { value: typed } });
    fireEvent.click(p.getByRole('button', { name: 'Save as draft' }));
    await waitFor(() =>
      expect(callOffStore.all().find((c) => c.poLineId === LINE)).toMatchObject({
        quantity: 390,
        needDate: typed,
        status: 'Draft'
      })
    );
    // The new call-off on the line closes the message, without a reload.
    await waitFor(() => expect(screen.queryByTestId(`calloff-no-need-date-${LINE}`)).toBeNull());
  }, 30000);

  it('reads in Indonesian, and a seat that cannot plan gets the handoff, not the button', async () => {
    await i18n.changeLanguage('id');
    renderWithProviders(<BuyerCallOffs />, {
      identity: { ...BUYER, businessRoles: ['finance'] }
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Perlu tindakan' }));
    const message = await screen.findByTestId(`calloff-no-need-date-${LINE}`, {}, SLOW);
    expect(message).toHaveTextContent(ID);
    expect(within(message).queryByRole('button')).toBeNull();
    expect(screen.getByTestId('handoff-calloff-no-need-date')).toBeInTheDocument();
  }, 30000);
});

describe('What to order', () => {
  it('shows the message, and its action opens the form on the PO line it names', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/buyer/order-plan" element={<BuyerOrderPlan />} />
        <Route path="/buyer/call-offs" element={<BuyerCallOffs />} />
      </Routes>,
      { identity: PLANNER, route: '/buyer/order-plan' }
    );
    const message = await screen.findByTestId(`op-no-need-date-${LINE}`, {}, SLOW);
    expect(message).toHaveTextContent(EN);
    expect(screen.queryByTestId('op-rop-fisik-pr-empty')).toBeNull();
    fireEvent.click(within(message).getByRole('button', { name: 'Create call-off' }));
    const p = await form();
    expect(p.getByText('New call-off on PO-2026-00128')).toBeInTheDocument();
  }, 40000);

  it('reads in Indonesian', async () => {
    await i18n.changeLanguage('id');
    renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
    expect(await screen.findByTestId(`op-no-need-date-${LINE}`, {}, SLOW)).toHaveTextContent(ID);
  }, 30000);
});
