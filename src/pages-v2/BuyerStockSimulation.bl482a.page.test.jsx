// ─────────────────────────────────────────────────────────────────────────────
// BL-482a (CLO-8) — the waiting call-off quantity on Stock simulation, in its
// weekly detail and beside Free to call off.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { simulationOverrideStore } from '@services/data/mock/stores/simulationOverrideStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { sdcClock } from '@services/sdc';
import BuyerStockSimulation from './BuyerStockSimulation';
import SupplierCallOffs from './SupplierCallOffs';
/** @import { CallOff } from '@services/data/types' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const SAMPLE = 'sup-004-FR-WARD-4410';
const PET = 'sup-007-PK-PETB-8801';
const EMUL = 'sup-002-RM-EMUL-9410';

beforeEach(() => {
  simulationOverrideStore.reset();
  callOffStore.reset();
  purchaseOrderStore.reset();
  sdcClock.reset();
});

/**
 * @param {{ id: string; status: CallOff['status']; quantity: number; materialCode: string; supplierId: string }} over
 * @returns {CallOff}
 */
const extraCallOff = (over) =>
  /** @type {CallOff} */ ({
    id: over.id,
    callOffNumber: `CO-${over.id}`,
    poId: 'po-002',
    poNumber: 'PO-2025-00102',
    poLineId: 'li-002a',
    supplierId: over.supplierId,
    supplierName: 'PT Sample Specialty Fats',
    materialCode: over.materialCode,
    description: '',
    uom: 'KG',
    unitPrice: 109375,
    currency: 'IDR',
    quantity: over.quantity,
    needDate: '2026-09-10',
    type: 'forecast',
    status: over.status,
    releasedAt: '2026-08-30T02:00:00.000Z',
    ...(over.status === 'Confirmed'
      ? {
          confirmation: {
            kind: 'confirm',
            deliveries: [{ quantity: over.quantity, date: '2026-09-10' }],
            confirmedAt: '2026-08-30T03:00:00.000Z',
            approval: 'auto'
          }
        }
      : {}),
    dispatches: [],
    notes: []
  });

describe('BL-482a · waiting for an answer on Stock simulation', () => {
  it('AC-1 · the row and its weekly detail show the waiting quantity beside Free to call off', async () => {
    renderWithProviders(<BuyerStockSimulation />, {
      identity: PLANNER,
      route: '/buyer/stock-simulation?supplier=sup-007'
    });
    const row = await screen.findByTestId(`sim-row-${PET}`);
    expect(within(row).getByTestId(`sim-waiting-${PET}-qty`)).toHaveTextContent(
      'Waiting for an answer: 15,000 PCS'
    );
    fireEvent.click(screen.getByTestId(`sim-toggle-${PET}`));
    const detail = await screen.findByTestId(`sim-detail-${PET}`);
    expect(within(detail).getByTestId(`sim-detail-${PET}-waiting-qty`)).toHaveTextContent(
      'Waiting for an answer: 15,000 PCS'
    );
  });

  it('AC-5 · every existing figure stays the same, and nothing waiting shows no extra text', async () => {
    renderWithProviders(<BuyerStockSimulation />, {
      identity: PLANNER,
      route: '/buyer/stock-simulation'
    });
    const row = await screen.findByTestId(`sim-row-${SAMPLE}`);
    expect(screen.getByTestId(`sim-available-${SAMPLE}`)).toHaveTextContent(/^8,300 KG$/);
    expect(screen.getByTestId(`sim-calledoff-${SAMPLE}`)).toHaveTextContent(/^3,000 KG$/);
    expect(screen.getByTestId(`sim-free-${SAMPLE}`)).toHaveTextContent(/^5,300 KG$/);
    expect(screen.getByTestId(`sim-pti-${SAMPLE}`)).toHaveTextContent(/^1,200 KG$/);
    expect(screen.queryByTestId(`sim-waiting-${SAMPLE}-qty`)).toBeNull();
    fireEvent.click(screen.getByTestId(`sim-toggle-${SAMPLE}`));
    const detail = await screen.findByTestId(`sim-detail-${SAMPLE}`);
    expect(within(detail).queryByTestId(`sim-detail-${SAMPLE}-waiting-qty`)).toBeNull();
    expect(within(detail).getByTestId(`sim-detail-${SAMPLE}-weeks`)).toBeInTheDocument();
    expect(row).toBeInTheDocument();
  });

  it('AC-6 · Free 500 with waiting 1,000 says waiting is larger and does not block Create call-off', async () => {
    callOffStore.add(
      extraCallOff({
        id: 'co-bl482a-c',
        status: 'Confirmed',
        quantity: 700,
        supplierId: 'sup-002',
        materialCode: 'RM-EMUL-9410'
      })
    );
    callOffStore.add(
      extraCallOff({
        id: 'co-bl482a-w',
        status: 'Awaiting Confirmation',
        quantity: 1000,
        supplierId: 'sup-002',
        materialCode: 'RM-EMUL-9410'
      })
    );
    renderWithProviders(<BuyerStockSimulation />, {
      identity: PLANNER,
      route: '/buyer/stock-simulation?supplier=sup-002'
    });
    await screen.findByTestId(`sim-row-${EMUL}`);
    expect(screen.getByTestId(`sim-free-${EMUL}`)).toHaveTextContent('500 KG');
    expect(screen.getByTestId(`sim-waiting-${EMUL}-qty`)).toHaveTextContent(
      'Waiting for an answer: 1,000 KG'
    );
    expect(screen.getByTestId(`sim-waiting-${EMUL}-larger`)).toHaveTextContent(
      'Waiting for an answer is larger than free to call off.'
    );
    expect(screen.getByTestId(`sim-calloff-${EMUL}`)).toBeInTheDocument();
    expect(screen.getByTestId(`sim-calloff-${EMUL}`)).not.toBeDisabled();
  });

  it('AC-2 · after the supplier confirms, the buyer page reads the new figures without a reload', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } }
    });
    const route = '/buyer/stock-simulation?supplier=sup-007';
    const first = renderWithProviders(<BuyerStockSimulation />, {
      identity: PLANNER,
      route,
      queryClient: client
    });
    await screen.findByTestId(`sim-row-${PET}`);
    expect(screen.getByTestId(`sim-calledoff-${PET}`)).toHaveTextContent('167,600 PCS');
    expect(screen.getByTestId(`sim-waiting-${PET}-qty`)).toHaveTextContent(
      'Waiting for an answer: 15,000 PCS'
    );
    first.unmount();

    const supplier = renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs?status=toConfirm',
      queryClient: client
    });
    fireEvent.click(
      within(await screen.findByTestId('supplier-calloff-row-co-0003')).getByRole('button', {
        name: /Respond/
      })
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Send confirmation' }));
    await waitFor(() => expect(callOffStore.get('co-0003')?.status).toBe('Confirmed'));
    supplier.unmount();

    renderWithProviders(<BuyerStockSimulation />, {
      identity: PLANNER,
      route,
      queryClient: client
    });
    await waitFor(() =>
      expect(screen.getByTestId(`sim-calledoff-${PET}`)).toHaveTextContent('182,600 PCS')
    );
    expect(screen.queryByTestId(`sim-waiting-${PET}-qty`)).toBeNull();
  });
});
