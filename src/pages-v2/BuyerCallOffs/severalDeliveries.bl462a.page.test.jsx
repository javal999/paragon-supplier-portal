// ─────────────────────────────────────────────────────────────────────────────
// BL-462a (task 13A) — the planner's side of several deliveries:
//   · AC-1 — a new call-off opens with 1 delivery (and the planner can add more)
//   · AC-5 — a short shipment shows the open quantity and the two choices:
//            "Wait for the rest" and "Close the rest"
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import BuyerCallOffs from '../BuyerCallOffs';

/** @import { ASN, CallOff } from '@services/data/types' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('AC-1 · a new call-off opens with 1 delivery', () => {
  it('AC-1: the new call-off form starts with delivery 1, and Add delivery adds a second', async () => {
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    const line = await screen.findByTestId('calloff-umbrella-po-017-li-017a');
    fireEvent.click(within(line).getByRole('button', { name: i18n.t('co.action.new') }));
    expect(panel().getByTestId('calloff-delivery-1')).toBeInTheDocument();
    expect(panel().queryByTestId('calloff-delivery-2')).toBeNull();
    fireEvent.click(panel().getByTestId('calloff-add-delivery'));
    expect(panel().getByTestId('calloff-delivery-2')).toBeInTheDocument();
  });
});

describe('AC-5 · the planner sees the open quantity and chooses Wait or Close', () => {
  const seedShortfall = () => {
    const seed = /** @type {CallOff} */ (callOffStore.get('co-0006'));
    const lines = [
      {
        poId: seed.poId,
        poNumber: seed.poNumber,
        poLineId: seed.poLineId,
        materialCode: seed.materialCode,
        quantity: 10000
      }
    ];
    const deliveries = [{ quantity: 10000, date: seed.needDate, lines }];
    /** @type {CallOff} */
    const callOff = {
      ...seed,
      id: 'co-t462a5',
      callOffNumber: 'CO-2026-9462',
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
    /** @type {ASN} */
    const asn = {
      asnNumber: 'ASN-2026-9462',
      supplierId: seed.supplierId,
      poReference: seed.poNumber,
      status: 'Submitted',
      carrier: 'Sample Courier',
      trackingNumber: 'TRK-462A-5',
      eta: seed.needDate,
      shipDate: seed.needDate,
      details: {
        originCity: '',
        destinationWarehouse: '',
        totalCartons: 0,
        grossWeightKg: 0,
        temperatureRequirement: ''
      },
      lineItems: [
        {
          materialCode: seed.materialCode,
          description: seed.description,
          orderedQty: 10000,
          shippedQty: 9000,
          lotNumber: 'LOT-462A',
          uom: seed.uom
        }
      ],
      callOffId: callOff.id,
      deliveryId: 'd1'
    };
    asnStore.add(asn);
    return callOff;
  };

  it('AC-5: 9,000 of 10,000 shipped shows 1,000 open, with Wait for the rest and Close the rest', async () => {
    const callOff = seedShortfall();
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    fireEvent.click(await screen.findByRole('tab', { name: i18n.t('co.tab.all') }));
    const row = await screen.findByTestId(`calloff-row-${callOff.id}`);
    fireEvent.click(within(row).getByRole('button', { name: new RegExp(callOff.callOffNumber) }));
    const shortfall = await panel().findByTestId('calloff-shortfall');
    expect(shortfall).toHaveTextContent('1,000');
    expect(
      within(shortfall).getByRole('button', { name: i18n.t('co.shortfall.wait') })
    ).toBeEnabled();
    expect(
      within(shortfall).getByRole('button', { name: i18n.t('co.shortfall.close') })
    ).toBeEnabled();
  });
});
