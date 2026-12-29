// BL-462c — a typed ASN number that covers several POs: the receiver picks the
// PO, because a goods receipt is for 1 PO; a received PO is not offered again.
import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@test/test-utils';
import GRInspectionWizard from './index';
/** @import { ASN, GoodsReceipt } from '@services/data/types' */

const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';

/** @param {string} po @param {number} qty */
const line = (po, qty) => ({
  materialCode: 'PK-PETB-8801',
  description: 'PET bottle',
  orderedQty: qty,
  shippedQty: qty,
  lotNumber: `LOT-${qty}`,
  poReference: po
});

/** @type {ASN} */
const asn = {
  asnNumber: 'ASN-13C-30',
  supplierId: 'sup-007',
  poReference: PO_A,
  status: 'Submitted',
  carrier: 'Sample Courier',
  trackingNumber: 'TRK-1',
  eta: '2026-09-10',
  details: {
    originCity: 'PT Sample',
    destinationWarehouse: 'NDC',
    totalCartons: 1,
    grossWeightKg: 1,
    temperatureRequirement: 'Ambient'
  },
  lineItems: [line(PO_A, 1200), line(PO_B, 800)]
};

/** @param {GoodsReceipt[]} [goodsReceipts] */
const openManual = (goodsReceipts = []) => {
  renderWithProviders(
    <GRInspectionWizard
      onClose={() => {}}
      onComplete={() => {}}
      shipments={[]}
      asns={[asn]}
      goodsReceipts={goodsReceipts}
      enforcementSettings={[]}
      complianceRegistry={[]}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /Enter ASN/i }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ASN-13C-30' } });
};

describe('BL-462c — typed ASN number with several POs', () => {
  it('Next waits for the PO, then the receipt shows the quantity of that PO', async () => {
    openManual();
    const next = screen.getByRole('button', { name: /Next/i });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: PO_B }));
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(await screen.findByLabelText('Received quantity for PK-PETB-8801')).toHaveValue('800');
  });

  it('a PO with an inspected receipt is not offered; the other PO is used directly', async () => {
    openManual([
      /** @type {GoodsReceipt} */ (
        /** @type {unknown} */ ({
          id: 'g1',
          asnNumber: asn.asnNumber,
          poNumber: PO_A,
          status: 'Approved',
          inspectionResults: []
        })
      )
    ]);
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(await screen.findByLabelText('Received quantity for PK-PETB-8801')).toHaveValue('800');
  });
});
