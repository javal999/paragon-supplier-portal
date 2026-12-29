// ─────────────────────────────────────────────────────────────────────────────
// BL-462a (task 13A) — the supplier's side of several deliveries:
//   · the call-off shows the state of each delivery;
//   · "Mark as shipped" names the delivery it is for and opens that delivery's
//     draft ASN, carrying its deliveryId.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import SupplierCallOffs from './index';

/** @import { ASN, CallOff } from '@services/data/types' */

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

const seedTwoDeliveries = () => {
  const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
  const lines = [
    {
      poId: seed.poId,
      poNumber: seed.poNumber,
      poLineId: seed.poLineId,
      materialCode: seed.materialCode,
      quantity: 2000
    }
  ];
  const line1 = [{ ...lines[0], quantity: 1000 }];
  const line2 = [{ ...lines[0], quantity: 1000 }];
  const deliveries = [
    { quantity: 1000, date: '2027-01-12', lines: line1 },
    { quantity: 1000, date: '2027-01-14', lines: line2 }
  ];
  /** @type {CallOff} */
  const callOff = {
    ...seed,
    id: 'co-t462a-sup',
    callOffNumber: 'CO-2026-9463',
    quantity: 2000,
    needDate: '2027-01-12',
    status: 'Confirmed',
    lines,
    deliveries,
    confirmation: {
      kind: 'confirm',
      deliveries,
      confirmedAt: '2026-08-30T00:00:00.000Z',
      approval: 'auto'
    },
    dispatches: [],
    notes: []
  };
  callOffStore.add(callOff);
  return callOff;
};

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('the call-off shows the state of each delivery, and Mark as shipped names its delivery', () => {
  it('shows both deliveries waiting for an ASN, and marking delivery 1 ships only delivery 1', async () => {
    const callOff = seedTwoDeliveries();
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const row = await screen.findByTestId(`supplier-calloff-row-${callOff.id}`);
    fireEvent.click(within(row).getByRole('button', { name: new RegExp(callOff.callOffNumber) }));

    const deliveries = await panel().findByTestId('supplier-calloff-deliveries');
    expect(within(deliveries).getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
      i18n.t('co.deliveryState.awaitingAsn')
    );
    expect(within(deliveries).getByTestId('supplier-calloff-delivery-d2')).toHaveTextContent(
      i18n.t('co.deliveryState.awaitingAsn')
    );

    fireEvent.click(panel().getByTestId('calloff-mark-shipped'));
    await waitFor(() => {
      const drafts = asnStore
        .all()
        .filter((a) => a.callOffId === callOff.id && a.status === 'Draft');
      expect(drafts).toHaveLength(1);
      expect(drafts[0]).toMatchObject({ deliveryId: 'd1' });
    });
    /** @type {ASN} */
    const draft = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === callOff.id && a.status === 'Draft')
    );
    expect(draft.lineItems[0].shippedQty).toBe(1000);
    expect(draft.eta).toBe('2027-01-12');
  });
});
