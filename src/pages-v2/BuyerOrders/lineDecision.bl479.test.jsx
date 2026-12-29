// ─────────────────────────────────────────────────────────────────────────────
// BL-479 — Procurement decides on a rejected PO line, from PTI's order panel.
// AC-1 (buyer seat and planner-only seat), AC-2 (the form's 15 characters),
// AC-3 (the flag on the buyer's order and in Order summary), AC-18 (the reason
// on PTI's order panel). Command layer: `poLineDecision.bl479.test.js`.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { commandAuditSink } from '@services/data/mock/MockCommandService';
import { POStatus } from '@services/data/types';
import BuyerOrders from './index';
import BuyerOrderSummary from '../BuyerOrderSummary';
import { ordersNow } from '../orders/PoCollaboration';

const PO_NUMBER = 'PO-2026-00129';
const PO_ID = 'po-029';
const LINE_2 = 'li-029b';

const PROCUREMENT = { ...BUYER, businessRoles: ['procurement'] };
const PLANNER_ONLY = { ...BUYER, businessRoles: ['planning'] };

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

/**
 * Seed PO-2026-00129 as Confirmed: line 1 confirmed in full, line 2 rejected
 * by the supplier (with or without Procurement's decision).
 * @param {{ decision?: { result: 'approved' | 'refused'; comment: string; decidedAt: string } }} [opts]
 */
const seedRejectedLine = ({ decision } = {}) =>
  purchaseOrderStore.update(PO_ID, (po) => ({
    ...po,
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
              reasonCode: 'material',
              note: 'Resin allocation ends this month',
              rejectedAt: ordersNow(),
              ...(decision ? { decision } : {})
            }
          }
    )
  }));

const openBuyerPo = async (
  /** @type {import('@context/CurrentIdentityContext').CurrentIdentity} */ identity
) => {
  renderWithProviders(<BuyerOrders />, { identity, route: '/buyer/orders?view=list' });
  fireEvent.click(await screen.findByText(PO_NUMBER));
  await waitFor(() =>
    expect(panel().getByRole('heading', { name: new RegExp(PO_NUMBER) })).toBeInTheDocument()
  );
};

beforeEach(() => {
  purchaseOrderStore.reset();
  commandAuditSink.clear();
});
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

describe('BL-479 · PTI order panel — Procurement decides on a rejected line', () => {
  it('AC-1 · a Procurement seat approves a rejected line with a reason; the line is closed', async () => {
    seedRejectedLine();
    await openBuyerPo(PROCUREMENT);
    expect(panel().getByTestId(`po-line-rejection-${LINE_2}`)).toHaveTextContent(
      i18n.t('oc.lineReject.waiting')
    );
    // AC-18 — PTI's order panel shows the reason.
    expect(panel().getByTestId(`po-line-rejection-${LINE_2}`)).toHaveTextContent(
      i18n.t('oc.reason.material')
    );
    expect(panel().getByTestId(`po-line-rejection-${LINE_2}`)).toHaveTextContent(
      'Resin allocation ends this month'
    );

    const field = panel().getByLabelText(i18n.t('oc.lineDecision.field'));
    fireEvent.change(field, { target: { value: 'Capacity is fully booked this month' } });
    fireEvent.click(panel().getByRole('button', { name: i18n.t('oc.lineDecision.approve') }));
    await waitFor(() =>
      expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].rejection?.decision).toMatchObject({
        result: 'approved',
        comment: 'Capacity is fully booked this month'
      })
    );
    expect(await panel().findByText(i18n.t('oc.lineReject.closed'))).toBeInTheDocument();
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineDecision.approve') })).toBeNull();
  });

  it('AC-1 · a Procurement seat refuses a rejection with a comment; the line goes back to the supplier', async () => {
    seedRejectedLine();
    await openBuyerPo(PROCUREMENT);
    const field = panel().getByLabelText(i18n.t('oc.lineDecision.field'));
    const refuse = panel().getByRole('button', { name: i18n.t('oc.lineDecision.refuse') });
    expect(refuse).toBeDisabled();
    fireEvent.change(field, { target: { value: 'Please supply at least part of the line' } });
    expect(refuse).not.toBeDisabled();
    fireEvent.click(refuse);
    await waitFor(() =>
      expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].rejection?.decision).toMatchObject({
        result: 'refused',
        comment: 'Please supply at least part of the line'
      })
    );
    expect(await panel().findByText(i18n.t('oc.lineReject.refused'))).toBeInTheDocument();
    expect(panel().getByTestId(`po-line-rejection-${LINE_2}`)).toHaveTextContent(
      'Please supply at least part of the line'
    );
  });

  it('AC-1 · a planner-only seat sees the state and the notice of who decides, not the controls', async () => {
    seedRejectedLine();
    await openBuyerPo(PLANNER_ONLY);
    expect(panel().getByTestId(`po-line-rejection-${LINE_2}`)).toHaveTextContent(
      i18n.t('oc.lineReject.waiting')
    );
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineDecision.approve') })).toBeNull();
    expect(panel().queryByLabelText(i18n.t('oc.lineDecision.field'))).toBeNull();
    expect(panel().getByTestId(`handoff-po-line-rejection-${LINE_2}`)).toHaveAttribute(
      'data-handoff',
      'withheld'
    );
  });

  it('AC-2 · the form refuses a reason of 14 characters and accepts 15', async () => {
    seedRejectedLine();
    await openBuyerPo(PROCUREMENT);
    const field = panel().getByLabelText(i18n.t('oc.lineDecision.field'));
    const approve = panel().getByRole('button', { name: i18n.t('oc.lineDecision.approve') });
    fireEvent.change(field, { target: { value: '12345678901234' } });
    expect(approve).toBeDisabled();
    fireEvent.change(field, { target: { value: '123456789012345' } });
    expect(approve).not.toBeDisabled();
  });

  it('AC-3 · after approval the flag shows on the buyer’s order and in Order summary', async () => {
    seedRejectedLine({
      decision: { result: 'approved', comment: 'Capacity is fully booked', decidedAt: ordersNow() }
    });
    const first = renderWithProviders(<BuyerOrders />, {
      identity: BUYER,
      route: '/buyer/orders?view=list'
    });
    fireEvent.click(await screen.findByText(PO_NUMBER));
    await waitFor(() =>
      expect(panel().getByRole('heading', { name: new RegExp(PO_NUMBER) })).toBeInTheDocument()
    );
    expect(
      within(panel().getByTestId(`po-line-rejection-${LINE_2}`)).getByText(
        i18n.t('oc.lineReject.closed')
      )
    ).toBeInTheDocument();
    first.unmount();

    renderWithProviders(<BuyerOrderSummary />, { identity: BUYER, route: '/buyer/orders' });
    const row = await screen.findByTestId(`order-summary-row-${PO_ID}`);
    expect(row).toHaveTextContent(i18n.t('oc.lineReject.closed'));
  });
});
