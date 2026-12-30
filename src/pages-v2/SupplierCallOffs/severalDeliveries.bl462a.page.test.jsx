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
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
import SupplierCallOffs from './index';

/** @import { ASN, CallOff } from '@services/data/types' */

const svc = new MockCommandService();
/** @type {import('@services/data/types').QueryScope} */
const sup007Scope = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

/**
 * BL-463b — save batch data for one delivery through the new verb.
 * @param {CallOff} callOff
 * @param {string} deliveryId
 * @param {number} quantity
 */
const giveBatch = async (callOff, deliveryId, quantity) => {
  const line = /** @type {NonNullable<CallOff['lines']>[number]} */ (callOff.lines?.[0]);
  const res = await svc.dispatch(sup007Scope, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: callOff.id,
    payload: {
      deliveryId,
      batches: [
        {
          poId: line.poId,
          poLineId: line.poLineId,
          batchNumber: `LOT-${deliveryId}`,
          manufacturingDate: '2026-08-01',
          quantity
        }
      ]
    }
  });
  expect(res.status, res.reason).toBe('done');
};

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
  it('shows delivery 1 ready to ship once batched and delivery 2 waiting for batch data, and marking delivery 1 ships only delivery 1', async () => {
    const callOff = seedTwoDeliveries();
    await giveBatch(callOff, 'd1', 1000);
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const row = await screen.findByTestId(`supplier-calloff-row-${callOff.id}`);
    fireEvent.click(within(row).getByRole('button', { name: new RegExp(callOff.callOffNumber) }));

    const deliveries = await panel().findByTestId('supplier-calloff-deliveries');
    expect(within(deliveries).getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
      i18n.t('co.deliveryState.readyToShip')
    );
    expect(within(deliveries).getByTestId('supplier-calloff-delivery-d2')).toHaveTextContent(
      i18n.t('co.deliveryState.awaitingBatch')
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

  /** @param {CallOff} callOff @param {string} deliveryId @param {number} shippedQty */
  const addShipped = (callOff, deliveryId, shippedQty) => {
    const like = asnStore.all()[0];
    asnStore.add({
      ...like,
      asnNumber: `ASN-2026-${deliveryId}462`,
      supplierId: callOff.supplierId,
      poReference: callOff.poNumber,
      status: 'Submitted',
      eta: '2027-01-12',
      shipDate: '2027-01-08',
      callOffId: callOff.id,
      deliveryId,
      lineItems: [{ ...like.lineItems[0], materialCode: callOff.materialCode, shippedQty }]
    });
  };
  /** @param {CallOff} callOff */
  const openPanel = async (callOff) => {
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const row = await screen.findByTestId(`supplier-calloff-row-${callOff.id}`);
    fireEvent.click(within(row).getByRole('button', { name: new RegExp(callOff.callOffNumber) }));
    await panel().findByTestId('supplier-calloff-dispatch');
  };

  it('a short delivery 1 gives PTI a heads-up without blocking, and the mark step offers delivery 2', async () => {
    const callOff = seedTwoDeliveries();
    await giveBatch(callOff, 'd2', 1000);
    addShipped(callOff, 'd1', 900);
    await openPanel(callOff);
    expect(panel().getByTestId('calloff-mark-short-shipment')).toHaveTextContent(
      i18n.t('co.markShipped.shortShipment')
    );
    expect(panel().getByTestId('calloff-mark-delivery')).toHaveValue('d2');
  });

  it('after "Wait for the rest" the mark step opens with the rest, not the whole delivery', async () => {
    const callOff = seedTwoDeliveries();
    addShipped(callOff, 'd1', 900);
    callOffStore.update(callOff.id, (c) => ({
      ...c,
      shortfallDecisions: [
        { deliveryId: 'd1', decision: 'wait', quantity: 100, at: '2026-08-30T00:00:00.000Z' }
      ]
    }));
    // BL-463b — the rest takes its own batch data (100), then it is ready to ship.
    await giveBatch(callOff, 'd1', 100);
    await openPanel(callOff);
    expect(panel().getByTestId('calloff-mark-delivery')).toHaveValue('d1');
    expect(
      panel().getByLabelText(i18n.t('co.markShipped.quantity', { uom: callOff.uom }))
    ).toHaveValue('100');
  });

  it('when every delivery is shipped the step says so and offers no second mark', async () => {
    const callOff = seedTwoDeliveries();
    addShipped(callOff, 'd1', 1000);
    addShipped(callOff, 'd2', 1000);
    await openPanel(callOff);
    expect(panel().getByTestId('calloff-mark-done')).toBeInTheDocument();
    expect(panel().queryByTestId('calloff-mark-shipped')).toBeNull();
  });
});
