// ─────────────────────────────────────────────────────────────────────────────
// BL-462c (CLO-3 BR-04, BR-05, task 13C) — the supplier's screens for an ASN
// over a call-off with lines on several POs:
//   AC-1  the wizard shows each PO's own line (same material on PO A and PO B)
//         and submits 1 ASN with 2 sequence numbers and 1 Surat Jalan;
//   AC-5  a one-PO call-off still shows one line per batch, as before.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { materialOverlayStore } from '@services/data/mock/stores/materialOverlayStore';
import { withCallOffLines } from '@services/transitions/callOffLines';
/** @import { ASN, CallOff } from '@services/data/types' */
import SupplierShipments from './index';

const MAT = 'PK-PETB-8801';
const PO_A = 'PO-2025-00107';
const PO_B = 'PO-2026-00124';
const CO_MULTI = 'co-supmulti';

/** A confirmed, accepted call-off with 1,200 on PO A and 800 on PO B. */
const confirmedTwoLine = () => {
  const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
  return withCallOffLines(
    {
      ...seed,
      id: CO_MULTI,
      callOffNumber: 'CO-2026-9300',
      status: /** @type {const} */ ('Confirmed'),
      needDate: '2026-09-25',
      confirmation: {
        kind: /** @type {const} */ ('confirm'),
        deliveries: [{ quantity: 2000, date: '2026-09-25' }],
        confirmedAt: '2026-08-30T00:00:00.000Z',
        approval: /** @type {const} */ ('auto')
      },
      batches: [
        {
          deliveryId: 'd1',
          poId: 'po-007',
          poLineId: 'li-007a',
          materialCode: MAT,
          batchNumber: 'LOT-A',
          manufacturingDate: '2026-08-10',
          quantity: 1200,
          source: /** @type {const} */ ('declared')
        },
        {
          deliveryId: 'd1',
          poId: 'po-024',
          poLineId: 'li-024a',
          materialCode: MAT,
          batchNumber: 'LOT-B',
          manufacturingDate: '2026-08-10',
          quantity: 800,
          source: /** @type {const} */ ('declared')
        }
      ],
      dispatches: []
    },
    [
      {
        poId: 'po-007',
        poNumber: PO_A,
        poLineId: 'li-007a',
        materialCode: MAT,
        quantity: 1200
      },
      {
        poId: 'po-024',
        poNumber: PO_B,
        poLineId: 'li-024a',
        materialCode: MAT,
        quantity: 800
      }
    ]
  );
};

beforeEach(async () => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  inventoryDeclarationStore.reset();
  materialOverlayStore.reset();
  await i18n.changeLanguage('en');
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-462c AC-1 — ship a call-off with 2 POs in 1 ASN', () => {
  it('AC-1: the form shows PO A 1,200 and PO B 800, and submits 1 ASN with 2 sequences and 1 Surat Jalan', async () => {
    callOffStore.add(confirmedTwoLine());
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: `/supplier/shipments?tab=create&po=po-007&callOff=${CO_MULTI}`
    });
    expect(await screen.findByRole('button', { name: new RegExp(PO_A) })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Each PO's line is on the form, with its own batch and quantity.
    expect(await screen.findByLabelText(`Shipped quantity for ${MAT} (${PO_A})`)).toHaveValue(
      '1200'
    );
    expect(screen.getByLabelText(`Shipped quantity for ${MAT} (${PO_B})`)).toHaveValue('800');
    expect(screen.getByLabelText(`Batch number for ${MAT} (${PO_A})`)).toHaveValue('LOT-A');
    expect(screen.getByLabelText(`Batch number for ${MAT} (${PO_B})`)).toHaveValue('LOT-B');

    fireEvent.change(screen.getByLabelText(/^Tracking or vehicle number/), {
      target: { value: 'TRK-13C' }
    });
    fireEvent.change(screen.getByLabelText(/^Surat Jalan/), {
      target: { value: 'SJ-2026-13C' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));

    await waitFor(() => {
      expect(asnStore.all().some((a) => a.callOffId === CO_MULTI && a.status === 'Submitted')).toBe(
        true
      );
    });
    const asn = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === CO_MULTI && a.status === 'Submitted')
    );
    expect(asn.poReference).toBe(PO_A);
    expect(asn.externalId).toBe('SJ-2026-13C');
    expect(asn.lineItems.map((l) => [l.poReference, l.shippedQty, l.lotNumber])).toEqual([
      [PO_A, 1200, 'LOT-A'],
      [PO_B, 800, 'LOT-B']
    ]);
    expect(asn.sequences?.map((s) => s.poNumber)).toEqual([PO_A, PO_B]);
    const seqs = (asn.sequences ?? []).map((s) => s.sequence);
    expect(seqs).toHaveLength(2);
    expect(new Set(seqs).size).toBe(2);
    expect(asn.sequence).toBe(seqs[0]);
  });
});

describe('BL-462c AC-5 — an ASN with 1 PO still opens as before', () => {
  it('AC-5: a one-PO call-off shows one line per batch under the material, with no PO suffix', async () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    callOffStore.update('co-0006', (c) => ({
      ...c,
      batches: [
        {
          deliveryId: 'd1',
          poId: 'po-007',
          poLineId: 'li-007a',
          materialCode: MAT,
          batchNumber: 'B-1',
          manufacturingDate: '2026-08-10',
          quantity: 1200,
          source: /** @type {const} */ ('declared')
        },
        {
          deliveryId: 'd1',
          poId: 'po-007',
          poLineId: 'li-007a',
          materialCode: MAT,
          batchNumber: 'B-2',
          manufacturingDate: '2026-08-11',
          quantity: 800,
          source: /** @type {const} */ ('declared')
        }
      ]
    }));
    expect(seed.id).toBe('co-0006');
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments?tab=create&po=po-007&callOff=co-0006'
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByLabelText(`Shipped quantity for ${MAT}, batch 1`)).toHaveValue(
      '1200'
    );
    expect(screen.getByLabelText(`Shipped quantity for ${MAT}, batch 2`)).toHaveValue('800');
    expect(screen.queryByLabelText(new RegExp(`${MAT} \\(PO-`))).toBeNull();
  });
});
