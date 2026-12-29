// ─────────────────────────────────────────────────────────────────────────────
// BL-478 — Cannot supply on the supplier's PO panel, and the rejected line on
// PTI's order panel. The command-layer half lives in
// `src/services/data/mock/poLineReject.bl478.test.js`.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { POStatus } from '@services/data/types';
import SupplierOrders from './index';
import BuyerOrders from '../BuyerOrders';
import { ordersNow } from '../orders/PoCollaboration';

const PO_NUMBER = 'PO-2026-00129';
const PO_ID = 'po-029';
const LINE_1 = 'li-029a';
const LINE_2 = 'li-029b';

beforeEach(() => purchaseOrderStore.reset());
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

/**
 * @param {string} poNumber
 */
const openSupplierPo = async (poNumber) => {
  const rendered = renderWithProviders(<SupplierOrders />, {
    identity: SUPPLIER,
    route: '/supplier/orders?view=list'
  });
  fireEvent.click(await screen.findByText(poNumber));
  await waitFor(() =>
    expect(panel().getByRole('heading', { name: new RegExp(poNumber) })).toBeInTheDocument()
  );
  return rendered;
};

/** Open the confirm form (editing mode) on the open supplier PO. */
const startConfirm = () => {
  fireEvent.click(panel().getByRole('button', { name: i18n.t('po.confirm.action') }));
};

describe('BL-478 · supplier PO panel — Cannot supply per line', () => {
  it('AC-1 · approve line 1 and mark line 2 Cannot supply: PO is Confirmed, line 2 waits for Procurement', async () => {
    await openSupplierPo(PO_NUMBER);
    startConfirm();
    const cannot = panel().getAllByLabelText(i18n.t('oc.lineReject.toggle'));
    expect(cannot).toHaveLength(2);
    fireEvent.click(cannot[1]);
    fireEvent.change(panel().getByLabelText(i18n.t('oc.adjust.reason')), {
      target: { value: 'capacity' }
    });
    fireEvent.click(panel().getByRole('button', { name: i18n.t('po.confirm.action') }));

    await waitFor(() => expect(purchaseOrderStore.get(PO_ID)?.status).toBe(POStatus.CONFIRMED));
    const after = purchaseOrderStore.get(PO_ID);
    expect(after?.lineItems.find((l) => l.id === LINE_1)?.confirmedQty).toBe(
      after?.lineItems.find((l) => l.id === LINE_1)?.quantity
    );
    expect(after?.lineItems.find((l) => l.id === LINE_2)?.confirmedQty).toBe(0);
    expect(after?.lineItems.find((l) => l.id === LINE_2)?.rejection?.reasonCode).toBe('capacity');
    expect(await screen.findByText(i18n.t('oc.lineReject.waiting'))).toBeInTheDocument();
  });

  it('AC-2 · the form refuses a marked line with no reason, and Other needs a note', async () => {
    await openSupplierPo(PO_NUMBER);
    startConfirm();
    const confirm = panel().getByRole('button', { name: i18n.t('po.confirm.action') });
    fireEvent.click(panel().getAllByLabelText(i18n.t('oc.lineReject.toggle'))[1]);
    expect(confirm).toBeDisabled();
    expect(panel().getByText(i18n.t('oc.adjust.refusal.reason'))).toBeInTheDocument();

    fireEvent.change(panel().getByLabelText(i18n.t('oc.adjust.reason')), {
      target: { value: 'other' }
    });
    expect(confirm).toBeDisabled();
    expect(panel().getByText(i18n.t('oc.adjust.refusal.note'))).toBeInTheDocument();

    fireEvent.change(panel().getByLabelText(i18n.t('oc.adjust.note')), {
      target: { value: 'Tooling damaged' }
    });
    expect(confirm).not.toBeDisabled();
  });

  it('AC-3 · a 1-line PO does not offer Cannot supply (it offers Reject order); all lines marked points to Reject order', async () => {
    const first = await openSupplierPo('PO-2025-00108');
    startConfirm();
    expect(panel().queryByLabelText(i18n.t('oc.lineReject.toggle'))).toBeNull();
    expect(panel().getByRole('button', { name: i18n.t('oc.action.reject') })).toBeInTheDocument();
    first.unmount();

    await openSupplierPo(PO_NUMBER);
    startConfirm();
    for (const box of panel().getAllByLabelText(i18n.t('oc.lineReject.toggle'))) {
      fireEvent.click(box);
    }
    const reasons = panel().getAllByLabelText(i18n.t('oc.adjust.reason'));
    fireEvent.change(reasons[0], { target: { value: 'capacity' } });
    fireEvent.change(reasons[1], { target: { value: 'material' } });
    expect(panel().getByText(i18n.t('oc.lineReject.allLines'))).toBeInTheDocument();
    expect(panel().getByRole('button', { name: i18n.t('po.confirm.action') })).toBeDisabled();
  });

  it('an emptied quantity on a Cannot supply line does not block the other line', async () => {
    await openSupplierPo(PO_NUMBER);
    startConfirm();
    const line2Qty = panel().getByLabelText(
      `${i18n.t('supplierOrders.panel.col.confirmed')} PK-PETB-8802`
    );
    fireEvent.change(line2Qty, { target: { value: '' } });
    fireEvent.click(panel().getAllByLabelText(i18n.t('oc.lineReject.toggle'))[1]);
    fireEvent.change(panel().getByLabelText(i18n.t('oc.adjust.reason')), {
      target: { value: 'capacity' }
    });
    const confirm = panel().getByRole('button', { name: i18n.t('po.confirm.action') });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);

    await waitFor(() => expect(purchaseOrderStore.get(PO_ID)?.status).toBe(POStatus.CONFIRMED));
    const after = purchaseOrderStore.get(PO_ID);
    expect(after?.lineItems.find((l) => l.id === LINE_1)?.confirmedQty).toBe(
      after?.lineItems.find((l) => l.id === LINE_1)?.quantity
    );
    expect(after?.lineItems.find((l) => l.id === LINE_2)?.confirmedQty).toBe(0);
    expect(after?.lineItems.find((l) => l.id === LINE_2)?.rejection?.reasonCode).toBe('capacity');
  });

  it('AC-5 · PTI order panel shows the rejected line, its reason and the waiting status', async () => {
    purchaseOrderStore.update(PO_ID, (po) => ({
      ...po,
      status: POStatus.CONFIRMED,
      response: { option: 'approve', respondedAt: ordersNow() },
      lineItems: po.lineItems.map((li) =>
        li.id === LINE_2
          ? {
              ...li,
              confirmedQty: 0,
              rejection: {
                reasonCode: 'material',
                note: 'Resin allocation ends this month',
                rejectedAt: ordersNow()
              }
            }
          : { ...li, confirmedQty: li.quantity }
      )
    }));
    renderWithProviders(<BuyerOrders />, { identity: BUYER, route: '/buyer/orders?view=list' });
    fireEvent.click(await screen.findByText(PO_NUMBER));
    await waitFor(() =>
      expect(panel().getByTestId(`po-line-rejection-${LINE_2}`)).toBeInTheDocument()
    );
    const panelEl = /** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]'));
    expect(panelEl).toHaveTextContent('PK-PETB-8802');
    expect(panelEl).toHaveTextContent(i18n.t('oc.reason.material'));
    expect(panelEl).toHaveTextContent('Resin allocation ends this month');
    expect(panelEl).toHaveTextContent(i18n.t('oc.lineReject.waiting'));
  });
});
