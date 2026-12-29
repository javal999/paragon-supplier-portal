// ────────────────────────────────────────────────────────────────────────────
// BL-476 — the planner reads a cancellation, its reason and its time on PTI's
// Shipments & ASN page and on the call-off, in English and Indonesian (AC-5),
// and the page lists the ASNs suppliers submit or cancel in the hub (AC-8).
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { markShippedDraft } from '@services/transitions/shipmentNotice';
import { sdcClock } from '@services/sdc/clock';
import { formatDateTime } from '@lib/format';
import i18n from '@lib/i18n';
import BuyerShipments from './index';
import BuyerCallOffs from '../BuyerCallOffs';
import SupplierShipments from '../SupplierShipments';

beforeEach(() => {
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  callOffStore.reset();
  i18n.changeLanguage('en');
});

afterEach(() => {
  i18n.changeLanguage('en');
});

const supScope = {
  personaType: /** @type {const} */ ('supplier'),
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
};

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

/**
 * "Mark as shipped" on CO-2026-0006 (10,000 PCS for sup-007 · PK-PETB-8801),
 * submit the draft it opens, then cancel it with `reason`.
 * @param {string} reason
 */
const markSubmitCancelOnCallOff = async (reason) => {
  const c = /** @type {import('@services/data/types').CallOff} */ (callOffStore.get('co-0006'));
  const shippedDate = '2026-08-31';
  const expectedArrival = c.needDate;
  const quantity = 10_000;
  // BL-463b — a call-off delivery ships only with batch data.
  expect(
    (
      await mockDataService.commands.dispatch(supScope, {
        transitionId: 't_calloff_batch',
        entity: 'callOff',
        entityId: c.id,
        payload: {
          deliveryId: 'd1',
          batches: [
            {
              poId: 'po-007',
              poLineId: 'li-007a',
              batchNumber: 'LOT-476-B',
              manufacturingDate: '2026-08-01',
              quantity
            }
          ]
        }
      })
    ).status
  ).toBe('done');
  expect(
    (
      await mockDataService.commands.dispatch(supScope, {
        transitionId: 't_calloff_dispatch',
        entity: 'callOff',
        entityId: c.id,
        payload: { shippedDate, expectedArrival, quantity }
      })
    ).status
  ).toBe('done');
  const draft = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: markShippedDraft({ callOff: c, shippedDate, expectedArrival, quantity })
  });
  expect(draft.status, draft.reason).toBe('done');
  const id = /** @type {string} */ (draft.entityId);
  const submitted = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: id,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'B 1 XY',
      eta: expectedArrival,
      shipDate: shippedDate,
      externalId: 'SJ-HUB-476',
      lines: [{ materialCode: 'PK-PETB-8801', shippedQty: quantity, batchNumber: 'LOT-476-B' }]
    }
  });
  expect(submitted.status, submitted.reason).toBe('done');
  const cancelled = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_asn_cancel',
    entity: 'advanceShipNotice',
    entityId: id,
    payload: { cancelReason: reason }
  });
  expect(cancelled.status, cancelled.reason).toBe('done');
  return id;
};

describe('BL-476 · AC-8 — hub ASNs on PTI’s Shipments & ASN page', () => {
  it('AC-8 — a submitted ASN shows without a reload, stays as cancelled after a cancellation, once', async () => {
    // The app's client caches for 30 s; the supplier's submit/cancel must still
    // refresh the buyer scope in the same session.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } }
    });
    const supplier = renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      queryClient
    });
    await screen.findByText('ASN-2025-00215');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    fireEvent.change(await screen.findByLabelText('Tracking or vehicle number'), {
      target: { value: 'SMPL476' }
    });
    fireEvent.change(screen.getByLabelText('Ship date'), { target: { value: '2026-05-18' } });
    fireEvent.change(screen.getByLabelText('Estimated arrival'), {
      target: { value: '2026-05-20' }
    });
    fireEvent.change(screen.getByLabelText('Surat Jalan (External ID)'), {
      target: { value: 'SJ-AC8-476' }
    });
    for (const batch of screen.getAllByLabelText(/^Batch number for /)) {
      fireEvent.change(batch, { target: { value: 'BATCH-476' } });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));
    await waitFor(() => expect(asnStore.get('ASN-2025-00215')?.status).toBe('Submitted'));
    supplier.unmount();

    // PTI, in the same session (one QueryClient, no reload): the submitted ASN is listed once.
    const buyer = renderWithProviders(<BuyerShipments />, { identity: BUYER, queryClient });
    const row = await screen.findByTestId('hub-asn-ASN-2025-00215');
    expect(within(row).getByText('Submitted')).toBeInTheDocument();
    expect(screen.getAllByTestId('hub-asn-ASN-2025-00215')).toHaveLength(1);
    buyer.unmount();

    // Supplier cancels it with a reason.
    const supplierAgain = renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      queryClient
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel ASN ASN-2025-00215' }));
    fireEvent.change(panel().getByLabelText('Reason for cancelling'), {
      target: { value: 'date' }
    });
    fireEvent.click(panel().getByRole('button', { name: 'Yes, cancel this ASN' }));
    await waitFor(() => expect(asnStore.get('ASN-2025-00215')?.status).toBe('Cancelled'));
    supplierAgain.unmount();

    // PTI again, same session: it stays there, as cancelled, once.
    renderWithProviders(<BuyerShipments />, { identity: BUYER, queryClient });
    await screen.findByTestId('hub-asn-ASN-2025-00215');
    await waitFor(() =>
      expect(screen.getByTestId('hub-asn-ASN-2025-00215')).toHaveTextContent('Cancelled')
    );
    expect(screen.getByTestId('hub-asn-cancelled-ASN-2025-00215')).toHaveTextContent('Wrong date');
    expect(screen.getAllByTestId('hub-asn-ASN-2025-00215')).toHaveLength(1);
  });

  it('AC-8 — an ASN that is already in the sample shipments shows once', async () => {
    asnStore.update('ASN-2025-00211', (a) => ({ ...a, asnNumber: 'ASN-2026-001' }));
    renderWithProviders(<BuyerShipments />, { identity: BUYER });
    // Another hub ASN proves the hub section has rendered.
    await screen.findByTestId('hub-asn-ASN-2025-00198');
    expect(screen.queryByTestId('hub-asn-ASN-2026-001')).toBeNull();
    // The sample table still carries ASN-2026-001, once.
    expect(screen.getAllByText('ASN-2026-001')).toHaveLength(1);
  });
});

describe('BL-476 · AC-5 — the planner reads the reason and time, in EN and ID', () => {
  it('AC-5 — reason, note and time show on the ASN and on the call-off in both languages', async () => {
    const id = await markSubmitCancelOnCallOff('date');
    const timeEn = formatDateTime(sdcClock.now());

    // English — PTI Shipments & ASN.
    const shipEn = renderWithProviders(<BuyerShipments />, { identity: BUYER });
    const cancelledEn = await screen.findByTestId(`hub-asn-cancelled-${id}`);
    expect(cancelledEn).toHaveTextContent('Wrong date');
    expect(cancelledEn).toHaveTextContent(timeEn);
    shipEn.unmount();

    // English — the call-off panel.
    const callOffEn = renderWithProviders(<BuyerCallOffs />, { identity: BUYER });
    fireEvent.click(await screen.findByRole('tab', { name: /All call-offs/ }));
    const rowEn = await screen.findByTestId('calloff-row-co-0006');
    fireEvent.click(within(rowEn).getByRole('button', { name: /View/ }));
    const cancelEn = await panel().findByTestId('calloff-cancelled-asns-co-0006');
    expect(cancelEn).toHaveTextContent(id);
    expect(cancelEn).toHaveTextContent('Wrong date');
    expect(cancelEn).toHaveTextContent(timeEn);
    callOffEn.unmount();

    // Indonesian — the same records.
    i18n.changeLanguage('id');
    const timeId = formatDateTime(sdcClock.now());
    const shipId = renderWithProviders(<BuyerShipments />, { identity: BUYER });
    const cancelledId = await screen.findByTestId(`hub-asn-cancelled-${id}`);
    expect(cancelledId).toHaveTextContent('Tanggal salah');
    expect(cancelledId).toHaveTextContent(timeId);
    shipId.unmount();

    const callOffId = renderWithProviders(<BuyerCallOffs />, { identity: BUYER });
    fireEvent.click(await screen.findByRole('tab', { name: /Semua call-off/i }));
    const rowId = await screen.findByTestId('calloff-row-co-0006');
    fireEvent.click(within(rowId).getByRole('button', { name: /Lihat/ }));
    const cancelId = await panel().findByTestId('calloff-cancelled-asns-co-0006');
    expect(cancelId).toHaveTextContent('Tanggal salah');
    expect(cancelId).toHaveTextContent(timeId);
    callOffId.unmount();
  });
});
