// ────────────────────────────────────────────────────────────────────────────
// BL-476 · AC-3 — mark a call-off as shipped, submit its ASN, then cancel it:
// the call-off is no longer "Dispatched" and offers the step to ship again.
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import i18n from '@lib/i18n';
import SupplierCallOffs from './index';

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

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

describe('BL-476 · AC-3 — the call-off can be shipped again after a cancellation', () => {
  it('AC-3 — mark as shipped, submit, cancel with a reason: not Dispatched, the mark step is offered again', async () => {
    const supScope = {
      personaType: /** @type {const} */ ('supplier'),
      supplierId: 'sup-007',
      businessRoles: PERSONA_SYSTEM_ROLES.supplier
    };
    // BL-463b — batch data first: the mark step requires it.
    const batched = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: 'po-007',
            poLineId: 'li-007a',
            batchNumber: 'LOT-476',
            manufacturingDate: '2026-08-01',
            quantity: 10_000
          }
        ]
      }
    });
    expect(batched.status, batched.reason).toBe('done');
    const first = renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const row = await screen.findByTestId('supplier-calloff-row-co-0006');
    fireEvent.click(within(row).getByRole('button', { name: /View/ }));
    fireEvent.click(await panel().findByRole('button', { name: 'Mark as shipped' }));

    await waitFor(() =>
      expect(asnStore.all().some((a) => a.callOffId === 'co-0006' && a.status === 'Draft')).toBe(
        true
      )
    );
    const draft = /** @type {import('@services/data/types').ASN} */ (
      asnStore.all().find((a) => a.callOffId === 'co-0006' && a.status === 'Draft')
    );
    const id = draft.asnNumber;

    const submitted = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: id,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'B 1 XY',
        eta: '2026-09-03',
        shipDate: '2026-08-31',
        externalId: 'SJ-AC3-476',
        lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 10_000, batchNumber: 'LOT-476' }]
      }
    });
    expect(submitted.status, submitted.reason).toBe('done');
    const cancelled = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_cancel',
      entity: 'advanceShipNotice',
      entityId: id,
      payload: { cancelReason: 'transport' }
    });
    expect(cancelled.status, cancelled.reason).toBe('done');
    first.unmount();

    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const after = await screen.findByTestId('supplier-calloff-row-co-0006');
    expect(within(after).getByText('Not dispatched')).toBeInTheDocument();
    expect(within(after).queryByText('Dispatched')).toBeNull();

    fireEvent.click(within(after).getByRole('button', { name: /View/ }));
    const dispatchSection = await panel().findByTestId('supplier-calloff-dispatch');
    expect(within(dispatchSection).getByRole('button', { name: 'Mark as shipped' })).toBeEnabled();
    expect(panel().queryByTestId('supplier-calloff-draft')).toBeNull();
  });
});
