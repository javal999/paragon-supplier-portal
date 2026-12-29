// ─────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — AC-9: an ASN for a one-delivery PO without a call-off
// still takes its batch on the ASN form, as before (PO-2026-00127, capex).
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
/** @import { ASN } from '@services/data/types' */
import SupplierShipments from './index';

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
});

describe('BL-463b AC-9 — a one-delivery PO without a call-off', () => {
  it('AC-9: the ASN form still takes the batch for a one-delivery PO without a call-off', async () => {
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments?tab=create&po=po-027'
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.change(await screen.findByLabelText(/^Tracking or vehicle number/), {
      target: { value: 'SMPL-TRK-463B' }
    });
    fireEvent.change(screen.getByLabelText('Ship date *'), {
      target: { value: '2026-09-01' }
    });
    fireEvent.change(screen.getByLabelText('Estimated arrival *'), {
      target: { value: '2026-09-05' }
    });
    fireEvent.change(screen.getByLabelText(/^Surat Jalan/), {
      target: { value: 'SJ-2026-463B' }
    });
    const batch = screen.getByLabelText(/^Batch number for PK-PETB-8801/);
    fireEvent.change(batch, { target: { value: 'LOT-ONEDELIVERY' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    // The review step: tick, then submit.
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));

    await waitFor(() => {
      const asn = asnStore
        .all()
        .find(
          (a) =>
            a.poReference === 'PO-2026-00127' &&
            a.status === 'Submitted' &&
            a.lineItems.some((l) => l.lotNumber === 'LOT-ONEDELIVERY')
        );
      expect(asn).toBeDefined();
      expect(/** @type {ASN} */ (asn).callOffId).toBeUndefined();
    });
  });
});
