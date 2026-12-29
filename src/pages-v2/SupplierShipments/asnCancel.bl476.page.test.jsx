// ────────────────────────────────────────────────────────────────────────────
// BL-476 — cancel an ASN with a reason on the supplier's Shipments page.
//   · AC-1 — the cancel form refuses no reason and `other` without a note.
//   · AC-2 — an In Transit, Delivered or Discrepancy ASN shows no Cancel button
//            and says why.
//   · req. 4 — the cancel panel says how a submitted ASN is changed.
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
import SupplierShipments from './index';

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

describe('BL-476 · AC-1 — the cancel form needs a reason', () => {
  it('AC-1 — confirm is refused with no reason and with other and no note; a reason cancels', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel ASN ASN-2025-00215' }));

    const confirm = panel().getByRole('button', { name: 'Yes, cancel this ASN' });
    expect(confirm).toBeDisabled();

    const select = panel().getByLabelText('Reason for cancelling');
    fireEvent.change(select, { target: { value: 'other' } });
    expect(confirm).toBeDisabled();
    expect(panel().getByTestId('asn-cancel-note-required')).toHaveTextContent(
      'Add a note for Other.'
    );
    fireEvent.click(confirm);
    expect(asnStore.get('ASN-2025-00215')?.status).toBe('Draft');

    fireEvent.change(select, { target: { value: 'transport' } });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(asnStore.get('ASN-2025-00215')?.status).toBe('Cancelled'));
    expect(asnStore.get('ASN-2025-00215')?.cancelReason).toBe('transport');
  });
});

describe('BL-476 · AC-2 — no cancel once the ASN is in transit', () => {
  it('AC-2 — In Transit, Delivered and Discrepancy show no Cancel button and say why', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    await screen.findByRole('button', { name: 'Cancel ASN ASN-2025-00215' });

    for (const asnNumber of ['ASN-2025-00211', 'ASN-2025-00198', 'ASN-2025-00201']) {
      expect(screen.queryByRole('button', { name: `Cancel ASN ${asnNumber}` })).toBeNull();
      expect(screen.getByTestId(`asn-in-transit-note-${asnNumber}`)).toHaveTextContent(
        'Already in transit. Contact PTI. Any difference is recorded at goods receipt.'
      );
    }
    // A Draft ASN still offers Cancel.
    expect(screen.getByRole('button', { name: 'Cancel ASN ASN-2025-00215' })).toBeInTheDocument();
  });
});

describe('BL-476 · req. 4 — a submitted ASN is changed by cancelling and creating a new one', () => {
  it('the cancel panel says so on a submitted ASN', async () => {
    // BL-475 — an ASN without a call-off needs a PO that is delivered once.
    purchaseOrderStore.update('po-027', (po) => ({ ...po, documentType: 'capex' }));
    const supScope = {
      personaType: /** @type {const} */ ('supplier'),
      supplierId: 'sup-007',
      businessRoles: PERSONA_SYSTEM_ROLES.supplier
    };
    const created = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: 'PO-2026-00127',
        lines: [{ materialCode: 'PK-PETB-8801', shippedQty: 100, batchNumber: 'B-1' }]
      }
    });
    const id = /** @type {string} */ (created.entityId);
    const submitted = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: id,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'B 1 XY',
        eta: '2026-09-20',
        shipDate: '2026-09-18',
        externalId: 'SJ-476-UI'
      }
    });
    expect(submitted.status, submitted.reason).toBe('done');

    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    fireEvent.click(await screen.findByRole('button', { name: `Cancel ASN ${id}` }));
    expect(
      panel().getByText('To change a submitted ASN, cancel it and create a new one.')
    ).toBeInTheDocument();
  });
});
