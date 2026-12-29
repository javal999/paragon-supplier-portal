// ─────────────────────────────────────────────────────────────────────────────
// BL-479 — the rejected line on the Call-offs page. AC-14 (state text and the
// disabled actions), AC-13 (a prefill link never opens a new call-off on a
// line that is not open).
// ─────────────────────────────────────────────────────────────────────────────

import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { POStatus } from '@services/data/types';
import BuyerCallOffs from './index';
import { ordersNow } from '../orders/PoCollaboration';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const LINE_2 = 'li-029b';

/**
 * Seed PO-2026-00129 as Confirmed with line 2 rejected, optionally decided.
 * @param {{ decision?: { result: 'approved' | 'refused'; comment: string; decidedAt: string } }} [opts]
 */
const seedRejectedLine = ({ decision } = {}) =>
  purchaseOrderStore.update(PO_ID, (po) => ({
    ...po,
    // BL-475 — the sample PO is delivered once; these walks need the call-off route.
    documentType: 'mrp',
    status: POStatus.CONFIRMED,
    confirmedDeliveryDate: po.requestedDeliveryDate,
    response: { option: 'approve', respondedAt: ordersNow() },
    lineItems: po.lineItems.map((li, i) =>
      i === 0
        ? { ...li, confirmedQty: li.quantity }
        : {
            ...li,
            confirmedQty: 0,
            rejection: {
              reasonCode: 'capacity',
              rejectedAt: ordersNow(),
              ...(decision ? { decision } : {})
            }
          }
    )
  }));

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
});
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

describe('BL-479 · Call-offs page — a line that is not open', () => {
  it('AC-14 · a rejected line shows the waiting state and disables New call-off and Generate series; after approval it shows closed', async () => {
    seedRejectedLine();
    const first = renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: '/buyer/call-offs?tab=all'
    });
    const section = await screen.findByTestId(`calloff-umbrella-${PO_ID}-${LINE_2}`);
    expect(within(section).getByText(i18n.t('oc.lineReject.waiting'))).toBeInTheDocument();
    expect(within(section).getByRole('button', { name: i18n.t('co.action.new') })).toBeDisabled();
    expect(
      within(section).getByRole('button', { name: i18n.t('co.action.series') })
    ).toBeDisabled();
    first.unmount();

    purchaseOrderStore.reset();
    seedRejectedLine({
      decision: { result: 'approved', comment: 'Capacity is fully booked', decidedAt: ordersNow() }
    });
    renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: '/buyer/call-offs?tab=all'
    });
    const closed = await screen.findByTestId(`calloff-umbrella-${PO_ID}-${LINE_2}`);
    expect(within(closed).getByText(i18n.t('oc.lineReject.closed'))).toBeInTheDocument();
    expect(within(closed).getByRole('button', { name: i18n.t('co.action.new') })).toBeDisabled();
    expect(within(closed).getByRole('button', { name: i18n.t('co.action.series') })).toBeDisabled();
  });

  it('AC-13 · Create call-off with a link naming the rejected line opens nothing until the supplier confirms', async () => {
    seedRejectedLine();
    const first = renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: `/buyer/call-offs?tab=all&newFor=sup-007&material=PK-PETB-8802&line=${LINE_2}`
    });
    expect(
      await screen.findByText(
        i18n.t('co.prefill.noLine', { supplier: 'sup-007', material: 'PK-PETB-8802' })
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/New call-off on/)).toBeNull();
    first.unmount();

    // The same line, open after the supplier confirmed it, opens the panel.
    purchaseOrderStore.reset();
    purchaseOrderStore.update(PO_ID, (po) => ({
      ...po,
      documentType: 'mrp',
      status: POStatus.CONFIRMED,
      response: { option: 'approve', respondedAt: ordersNow() },
      lineItems: po.lineItems.map((li, i) => ({
        ...li,
        confirmedQty: i === 0 ? li.quantity : 8000
      }))
    }));
    renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: `/buyer/call-offs?tab=all&newFor=sup-007&material=PK-PETB-8802&line=${LINE_2}`
    });
    expect(await screen.findByText(`New call-off on ${PO_NUMBER}`)).toBeInTheDocument();
  });
});
