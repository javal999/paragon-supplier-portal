// ─────────────────────────────────────────────────────────────────────────────
// BL-492 (build item 4) — the planner's choices stay on the call-off panel:
//   · "Wait for the rest" shows as long as the heads-up is open, also when the
//     supplier already saved batch data or a draft ASN for the rest;
//   · "Wait for the rest" clears the heads-up (the wait button goes) and the
//     planner can still "Close the rest" afterwards;
//   · the two labels are unchanged ("Wait for the rest", "Close the rest").
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { reasonCodeStore } from '@services/transitions/reasonCodes';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES, SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { callOffViews } from '@services/transitions/callOffRules';
import { NO_PERSON } from '@context/noPerson';
import BuyerCallOffs from '../BuyerCallOffs';
/** @import { CallOff, QueryScope } from '@services/data/types' */

vi.setConfig({ testTimeout: 30000 });

const svc = new MockCommandService();
const NOW = '2026-08-31T12:00:00.000Z';
const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const PO_ID = 'po-007';
const LINE_ID = 'li-007a';
const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  reasonCodeStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

/** @param {string} id @param {number} quantity @param {string} batchNumber */
const saveBatch = (id, quantity, batchNumber) =>
  svc.dispatch(sup007, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: id,
    payload: {
      deliveryId: 'd1',
      batches: [
        {
          poId: PO_ID,
          poLineId: LINE_ID,
          materialCode: MAT,
          batchNumber,
          manufacturingDate: '2026-08-01',
          quantity
        }
      ]
    }
  });

/** @param {string} id @param {number} qty */
const createAsn = (id, qty) =>
  svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId: id,
      deliveryId: 'd1',
      lines: [{ materialCode: MAT, shippedQty: qty }]
    }
  });

/**
 * A new call-off of 1,000 with 800 shipped (its batch is 800, so the rest of
 * 200 has no batch data of its own).
 * @returns {Promise<{ id: string; callOffNumber: string }>}
 */
const shortShipped = async () => {
  const released = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 1000 }],
      needDate: '2027-01-12',
      type: 'forecast'
    }
  });
  expect(released.status, released.reason).toBe('done');
  const id = /** @type {string} */ (released.entityId);
  expect(
    (
      await svc.dispatch(sup007, {
        transitionId: 't_calloff_confirm',
        entity: 'callOff',
        entityId: id,
        payload: {}
      })
    ).status
  ).toBe('done');
  expect((await saveBatch(id, 800, 'LOT-1')).status).toBe('done');
  const asn = await createAsn(id, 800);
  expect(asn.status, asn.reason).toBe('done');
  const asnNumber = /** @type {string} */ (asn.entityId);
  const submitted = await svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: `TRK-492-${asnNumber}`,
      eta: '2027-01-12',
      shipDate: '2027-01-08',
      externalId: `SJ-492-${asnNumber}`,
      lines: [{ materialCode: MAT, shippedQty: 800, batchNumber: 'LOT-1' }]
    }
  });
  expect(submitted.status, submitted.reason).toBe('done');
  return {
    id,
    callOffNumber: /** @type {CallOff} */ (callOffStore.get(id)).callOffNumber
  };
};

/** @param {string} id */
const viewOf = (id) =>
  callOffViews(callOffStore.all(), asnStore.all(), goodsReceiptStore.all(), NOW).find(
    (v) => v.callOff.id === id
  );

describe('BL-492 · the planner’s Wait for the rest and Close the rest', () => {
  it('Wait for the rest shows while the heads-up is open (also with batch data and a draft), clears the heads-up, and Close the rest still works after it', async () => {
    const { id, callOffNumber } = await shortShipped();
    // The supplier already saved batch data for the rest and opened a draft ASN.
    expect((await saveBatch(id, 200, 'LOT-2')).status).toBe('done');
    const draft = await createAsn(id, 200);
    expect(draft.status, draft.reason).toBe('done');
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'draft',
      shortfallHeadsUp: true
    });

    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    fireEvent.click(await screen.findByRole('tab', { name: i18n.t('co.tab.all') }));
    const row = await screen.findByTestId(`calloff-row-${id}`);
    fireEvent.click(within(row).getByRole('button', { name: new RegExp(callOffNumber) }));
    const panel = within(
      /** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]'))
    );
    const shortfall = await panel.findByTestId('calloff-shortfall');
    const wait = within(shortfall).getByTestId('calloff-shortfall-wait-d1');
    const close = within(shortfall).getByTestId('calloff-shortfall-close-d1');
    // The two labels are unchanged.
    expect(wait).toHaveTextContent('Wait for the rest');
    expect(close).toHaveTextContent('Close the rest');
    expect(wait).toBeEnabled();

    // Wait for the rest says "seen, I wait": the heads-up goes; Close stays.
    fireEvent.click(wait);
    await waitFor(() => expect(panel.queryByTestId('calloff-shortfall-wait-d1')).toBeNull());
    expect(panel.getByTestId('calloff-shortfall-close-d1')).toBeInTheDocument();
    expect(viewOf(id)?.deliveries[0].shortfallHeadsUp).toBe(false);

    // Close the rest works after waiting: the open rest is closed.
    fireEvent.click(panel.getByTestId('calloff-shortfall-close-d1'));
    await waitFor(() => expect(panel.queryByTestId('calloff-shortfall')).toBeNull());
    const stored = /** @type {CallOff} */ (callOffStore.get(id));
    expect(stored.quantity).toBe(800);
    expect(stored.deliveries?.[0].closedQuantity).toBe(200);
    expect(viewOf(id)?.deliveries[0]).toMatchObject({
      state: 'closed',
      shortfallHeadsUp: false
    });
  });

  it('a short shipment is listed on To act, under All and under its own chip, and it leaves after Wait for the rest', async () => {
    const { id } = await shortShipped();
    // Nothing else puts this call-off on To act: it is confirmed and not at risk.
    expect(viewOf(id)).toMatchObject({ confirmation: 'Confirmed' });
    expect(viewOf(id)?.delivery).not.toBe('atRisk');
    for (const route of ['/buyer/call-offs?tab=toAct', '/buyer/call-offs?status=shortfall']) {
      const { unmount } = renderWithProviders(<BuyerCallOffs />, { identity: PLANNER, route });
      expect(await screen.findByTestId(`calloff-row-${id}`)).toBeInTheDocument();
      unmount();
    }
    const waited = await svc.dispatch(buyer, {
      transitionId: 't_calloff_shortfall_decision',
      entity: 'callOff',
      entityId: id,
      payload: { deliveryId: 'd1', decision: 'wait' }
    });
    expect(waited.status, waited.reason).toBe('done');
    renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: '/buyer/call-offs?status=shortfall'
    });
    expect(await screen.findByText(i18n.t('co.pti.filter.empty'))).toBeInTheDocument();
    expect(screen.queryByTestId(`calloff-row-${id}`)).toBeNull();
  });
});
