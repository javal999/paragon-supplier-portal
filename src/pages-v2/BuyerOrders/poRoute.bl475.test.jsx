// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — PTI's order panel: it shows the delivery route and, for Procurement,
// the switch to one delivery (AC-6, AC-12), and a finished one-delivery PO's
// not-used quantities (AC-14).
// ─────────────────────────────────────────────────────────────────────────────

import { screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { sdcClock } from '@services/sdc';
import { addDays, dayOf } from '@services/engine/dates';
import { NO_PERSON } from '@context/noPerson';
/** @import { QueryScope } from '@services/data/types' */
import BuyerOrders from './index';

const svc = new MockCommandService();
/** @type {QueryScope} */
const planningScope = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

/** @param {string} id @param {import('@services/data/types').PoDocumentType} documentType */
const typeOf = (id, documentType) =>
  purchaseOrderStore.update(id, (p) => ({ ...p, documentType, deliveryRoute: undefined }));

/** @param {string} poId */
const renderPanel = (poId, identity = BUYER) =>
  renderWithProviders(<BuyerOrders />, {
    identity,
    route: `/buyer/orders?view=list&po=${poId}`
  });

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
});

describe('AC-6 — PTI’s order panel shows the route and Procurement’s switch', () => {
  it('shows the route and switches a directMaterial PO without call-offs to one delivery', async () => {
    typeOf('po-027', 'directMaterial');
    renderPanel('po-027');
    expect(await screen.findByTestId('po-delivery-route')).toHaveTextContent('Call-offs');
    fireEvent.change(screen.getByTestId('po-route-switch-reason'), {
      target: { value: 'Delivered once, in one shipment' }
    });
    fireEvent.click(screen.getByTestId('po-route-switch-action'));
    await waitFor(() => expect(purchaseOrderStore.get('po-027')?.deliveryRoute).toBe('single'));
    await waitFor(() =>
      expect(screen.getByTestId('po-delivery-route')).toHaveTextContent('One delivery')
    );
  });

  it('refuses the switch with a clear text after a released call-off', async () => {
    typeOf('po-024', 'directMaterial');
    renderPanel('po-024');
    const refusal = await screen.findByTestId('po-route-switch-refusal');
    expect(refusal).toHaveTextContent(/released call-off/i);
    expect(refusal).toHaveTextContent('PO-2026-00124');
  });

  it('says to dismiss the draft call-off first', async () => {
    typeOf('po-027', 'directMaterial');
    const drafted = await svc.dispatch(planningScope, {
      transitionId: 't_calloff_draft',
      entity: 'callOff',
      payload: {
        poId: 'po-027',
        poLineId: 'li-027a',
        quantity: 1000,
        needDate: addDays(dayOf(sdcClock.now()), 3),
        type: 'forecast'
      }
    });
    expect(drafted.status).toBe('done');
    renderPanel('po-027');
    const refusal = await screen.findByTestId('po-route-switch-refusal');
    expect(refusal).toHaveTextContent(/dismiss/i);
  });

  it('a planner-only seat does not see the switch as its own action', async () => {
    typeOf('po-027', 'directMaterial');
    renderPanel('po-027', { ...BUYER, businessRoles: ['planning'] });
    expect(await screen.findByTestId('po-delivery-route')).toHaveTextContent('Call-offs');
    expect(screen.queryByTestId('po-route-switch-action')).toBeNull();
    expect(screen.getByTestId('handoff-po-delivery-route')).toBeInTheDocument();
  });
});

describe('AC-14 — PTI’s order shows a one-delivery PO finished and what was not used', () => {
  it('shows Finished after 1 delivery and the not-used quantity per line', async () => {
    typeOf('po-016', 'generalGoods');
    renderPanel('po-016');
    const facts = await screen.findByTestId('po-single-delivery-finished');
    expect(facts).toHaveTextContent('Finished after 1 delivery');
    expect(screen.getByTestId('po-not-used-li-016a')).toHaveTextContent('7,000');
    expect(screen.getByTestId('po-not-used-li-016b')).toHaveTextContent('10,000');
  });
});
