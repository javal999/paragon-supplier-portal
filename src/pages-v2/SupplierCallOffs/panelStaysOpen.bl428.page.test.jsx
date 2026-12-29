// BL-428 — the supplier's call-off panel stays open when an act moves the
// call-off out of the active filter. "Mark as shipped" is step 1 of two: the
// panel must keep showing step 2, the link to the draft ASN. The panel closes
// only when the supplier closes it, and then it stays closed.

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
import SupplierCallOffs from './index';

const svc = new MockCommandService();
/** BL-463b — batch data for co-0006: the mark step requires it. */
const seedBatch = async () => {
  const res = await svc.dispatch(
    {
      personaType: 'supplier',
      supplierId: 'sup-007',
      businessRoles: PERSONA_SYSTEM_ROLES.supplier,
      actor: NO_PERSON
    },
    {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: 'po-007',
            poLineId: 'li-007a',
            batchNumber: 'LOT-428',
            manufacturingDate: '2026-08-01',
            quantity: 10000
          }
        ]
      }
    }
  );
  expect(res.status, res.reason).toBe('done');
};

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
});

/**
 * Open a call-off's panel from the list under one status filter.
 * @param {string} status the `?status=` filter
 * @param {string} id the call-off
 * @param {string} action the accessible name of the row's button
 */
const openFrom = async (status, id, action) => {
  renderWithProviders(<SupplierCallOffs />, {
    identity: SUPPLIER,
    route: `/supplier/call-offs?status=${status}`
  });
  const row = await screen.findByTestId(`supplier-calloff-row-${id}`);
  fireEvent.click(within(row).getByRole('button', { name: action }));
};

/** Wait until the act has moved the only listed call-off out of the filter. */
const filterIsEmpty = () => screen.findByTestId('supplier-calloff-filter-empty');

describe('BL-428 — the call-off panel stays open after an act', () => {
  it('AC-1: "Mark as shipped" from "Due soon, no notice" keeps the link to the draft ASN', async () => {
    await seedBatch();
    await openFrom('dueSoon', 'co-0006', 'View CO-2026-0006');
    fireEvent.click(await screen.findByTestId('calloff-mark-shipped'));
    await filterIsEmpty();

    const panel = screen.getByRole('dialog', { name: 'Call-off CO-2026-0006' });
    const link = await within(panel).findByTestId('calloff-complete-details');
    expect(
      within(panel).getByText('Sent — PTI now sees CO-2026-0006 as on its way.')
    ).toBeInTheDocument();
    expect(link).toHaveTextContent('Complete the delivery details');
    const draft = asnStore.all().find((a) => a.status === 'Draft' && a.callOffId === 'co-0006');
    expect(draft).toBeDefined();
    expect(link.getAttribute('href')).toContain(`draft=${draft?.asnNumber}`);
  });

  it('AC-2: a panel the supplier closed stays closed when the filter changes', async () => {
    await seedBatch();
    await openFrom('dueSoon', 'co-0006', 'View CO-2026-0006');
    fireEvent.click(await screen.findByTestId('calloff-mark-shipped'));
    await filterIsEmpty();

    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('radio', { name: /^All/ }));
    expect(await screen.findByTestId('supplier-calloff-row-co-0006')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-3: "Send confirmation" from "Awaiting your confirmation" shows the next step', async () => {
    await openFrom('toConfirm', 'co-0003', 'Respond CO-2026-0003');
    fireEvent.click(await screen.findByRole('button', { name: 'Send confirmation' }));
    await filterIsEmpty();

    const panel = screen.getByRole('dialog', { name: 'Call-off CO-2026-0003' });
    expect(within(panel).getByText('Confirmed')).toBeInTheDocument();
    expect(within(panel).getByTestId('supplier-calloff-dispatch')).toBeInTheDocument();
  });
});
