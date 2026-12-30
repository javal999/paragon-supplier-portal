// ─────────────────────────────────────────────────────────────────────────────
// BL-479 — the supplier's order panel after Procurement decides on a rejected
// line. AC-3 (the closed flag), AC-4 (comment and the new answer), AC-9 (the
// history), AC-17 (reason list fits, reason under the line) and AC-18 (the
// adjust form offers Cannot supply and sends it).
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { POStatus } from '@services/data/types';
import { ordersNow } from '../orders/PoCollaboration';
import { formatDate } from '@lib/format';
import SupplierOrders from './index';

const PO_NUMBER = 'PO-2026-00129';
const PO_ID = 'po-029';
const LINE_1 = 'li-029a';
const LINE_2 = 'li-029b';

const el = (/** @type {string} */ id) => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`no element ${id}`);
  return found;
};

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

const openSupplierPo = async () => {
  renderWithProviders(<SupplierOrders />, {
    identity: SUPPLIER,
    route: '/supplier/orders?view=list'
  });
  fireEvent.click(await screen.findByText(PO_NUMBER));
  await waitFor(() =>
    expect(panel().getByRole('heading', { name: new RegExp(PO_NUMBER) })).toBeInTheDocument()
  );
};

/**
 * Seed PO-2026-00129 as Confirmed with line 2 rejected by the supplier and
 * Procurement's decision, if any.
 * @param {{
 *   decision?: { result: 'approved' | 'refused'; comment: string; decidedAt: string };
 *   history?: import('@services/data/types').PoLineRejection[];
 *   clearRejection?: boolean;
 * }} [opts]
 */
const seedDecidedLine = ({ decision, history, clearRejection = false } = {}) =>
  purchaseOrderStore.update(PO_ID, (po) => ({
    ...po,
    status: POStatus.CONFIRMED,
    confirmedDeliveryDate: po.requestedDeliveryDate,
    response: { option: 'approve', respondedAt: ordersNow() },
    lineItems: po.lineItems.map((li, i) => {
      if (i === 0) return { ...li, confirmedQty: li.quantity };
      const { rejection: _old, ...rest } = li;
      return {
        ...rest,
        confirmedQty: clearRejection ? 5000 : 0,
        ...(history ? { rejectionHistory: history } : {}),
        ...(clearRejection
          ? {}
          : {
              rejection: {
                reasonCode: 'material',
                note: 'Resin allocation ends this month',
                rejectedAt: ordersNow(),
                ...(decision ? { decision } : {})
              }
            })
      };
    })
  }));

beforeEach(() => purchaseOrderStore.reset());
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

describe('BL-479 · supplier PO panel — after Procurement decides', () => {
  it('AC-3 · after approval the closed flag shows on the supplier’s order', async () => {
    seedDecidedLine({
      decision: { result: 'approved', comment: 'Capacity is fully booked', decidedAt: ordersNow() }
    });
    await openSupplierPo();
    const block = panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`);
    expect(within(block).getByText(i18n.t('oc.lineReject.closed'))).toBeInTheDocument();
    expect(block).toHaveTextContent('Capacity is fully booked');
    expect(panel().queryByTestId(`po-line-answer-${LINE_2}`)).toBeNull();
  });

  it('AC-4 · after a refusal the supplier sees the comment and answers with another quantity or date; the answer waits for Procurement', async () => {
    seedDecidedLine({
      decision: { result: 'refused', comment: 'Please supply what you can', decidedAt: ordersNow() }
    });
    await openSupplierPo();
    const block = panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.lineReject.refused'));
    expect(block).toHaveTextContent('Please supply what you can');

    const form = panel().getByTestId(`po-line-answer-${LINE_2}`);
    fireEvent.change(within(form).getByLabelText(i18n.t('oc.lineAnswer.qty')), {
      target: { value: '8000' }
    });
    fireEvent.change(within(form).getByLabelText(i18n.t('oc.lineAnswer.date')), {
      target: { value: '2026-10-05' }
    });
    fireEvent.click(within(form).getByRole('button', { name: i18n.t('oc.lineAnswer.confirm') }));
    await waitFor(() =>
      expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].lineAnswer).toMatchObject({
        quantity: 8000,
        date: '2026-10-05'
      })
    );
    // BL-491 point 12 — the answer waits for Procurement: the line stays
    // refused and nothing is confirmed until Procurement approves it.
    const line = purchaseOrderStore.get(PO_ID)?.lineItems[1];
    expect(line?.confirmedQty).toBe(0);
    expect(line?.rejection?.decision?.result).toBe('refused');
    expect(line?.lineAnswer?.decision).toBeUndefined();
    // BL-479 fix — the line's answer keeps its date on the line; the PO date stays.
    expect(purchaseOrderStore.get(PO_ID)?.confirmedDeliveryDate).toBe('2026-09-25');
    expect(await panel().findByTestId(`supplier-po-line-answer-note-${LINE_2}`)).toHaveTextContent(
      formatDate('2026-10-05')
    );
    expect(panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`)).toHaveTextContent(
      i18n.t('oc.lineAnswer.waiting')
    );
    expect(panel().queryByTestId(`po-line-answer-${LINE_2}`)).toBeNull();
  });

  it('AC-4 · after a refusal the supplier can reject the line again', async () => {
    seedDecidedLine({
      decision: { result: 'refused', comment: 'Please supply what you can', decidedAt: ordersNow() }
    });
    await openSupplierPo();
    const form = panel().getByTestId(`po-line-answer-${LINE_2}`);
    fireEvent.click(within(form).getByLabelText(i18n.t('oc.lineAnswer.rejectAgain')));
    fireEvent.change(within(form).getByLabelText(i18n.t('oc.adjust.reason')), {
      target: { value: 'quality' }
    });
    fireEvent.click(
      within(form).getByRole('button', { name: i18n.t('oc.lineAnswer.sendRejection') })
    );
    await waitFor(() =>
      expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].rejection).toMatchObject({
        reasonCode: 'quality'
      })
    );
    const after = purchaseOrderStore.get(PO_ID)?.lineItems[1];
    expect(after?.rejection?.decision).toBeUndefined();
    expect(after?.rejectionHistory).toHaveLength(1);
    expect(after?.rejectionHistory?.[0]).toMatchObject({
      reasonCode: 'material',
      decision: { result: 'refused', comment: 'Please supply what you can' }
    });
  });

  it('AC-9 · the history shows the first reason and Procurement’s comment', async () => {
    const history = /** @type {import('@services/data/types').PoLineRejection[]} */ ([
      {
        reasonCode: 'capacity',
        note: 'Line down',
        rejectedAt: ordersNow(),
        decision: { result: 'refused', comment: 'Supply what you can', decidedAt: ordersNow() }
      }
    ]);
    seedDecidedLine({ history, clearRejection: true });
    await openSupplierPo();
    const block = panel().getByTestId(`supplier-po-line-rejection-history-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.reason.capacity'));
    expect(block).toHaveTextContent('Line down');
    expect(block).toHaveTextContent('Supply what you can');
  });

  it('AC-17 · the reason list fits the panel (all reasons in the full-width row under the line) and a rejection reason shows under the line', async () => {
    seedDecidedLine({
      decision: { result: 'approved', comment: 'Capacity is fully booked', decidedAt: ordersNow() }
    });
    const first = renderWithProviders(<SupplierOrders />, {
      identity: SUPPLIER,
      route: '/supplier/orders?view=list'
    });
    fireEvent.click(await screen.findByText(PO_NUMBER));
    await waitFor(() =>
      expect(panel().getByRole('heading', { name: new RegExp(PO_NUMBER) })).toBeInTheDocument()
    );
    const rejectionBlock = panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`);
    const subRow = rejectionBlock.closest('tr');
    expect(subRow).not.toBeNull();
    expect(subRow).not.toBe(panel().getByTestId(`po-line-row-${LINE_2}`));
    // The rejection reason is shown under the line in that full-width row.
    expect(rejectionBlock).toHaveTextContent('Resin allocation ends this month');
    fireEvent.click(panel().getByRole('button', { name: i18n.t('supplierOrders.action.close') }));
    first.unmount();

    // Editing a PO waiting for an answer: the whole reason list is in the row
    // under the line, not in a narrow side column.
    purchaseOrderStore.reset();
    await openSupplierPo();
    fireEvent.click(panel().getByRole('button', { name: i18n.t('po.confirm.action') }));
    const cannot = panel().getAllByLabelText(i18n.t('oc.lineReject.toggle'));
    fireEvent.click(cannot[1]);
    const controls = panel().getByTestId(`po-line-cannot-supply-${LINE_2}`);
    const select = within(controls).getByLabelText(i18n.t('oc.adjust.reason'));
    const options = [...select.querySelectorAll('option')]
      .map((o) => /** @type {HTMLOptionElement} */ (o).value)
      .filter(Boolean);
    expect(options).toEqual(['capacity', 'material', 'logistics', 'quality', 'other']);
    const cell = select.closest('td');
    expect(Number(cell?.getAttribute('colspan') ?? '1')).toBeGreaterThan(1);
  });

  it('AC-18 · the adjust form offers Cannot supply and sends it', async () => {
    await openSupplierPo();
    fireEvent.click(panel().getByRole('button', { name: i18n.t('po.confirm.action') }));
    fireEvent.click(panel().getByRole('button', { name: i18n.t('oc.action.adjust') }));
    const boxes = panel().getAllByRole('checkbox');
    // Per line: the Adjust toggle, then Cannot supply.
    fireEvent.click(boxes[0]);
    fireEvent.change(el(`adj-qty-${LINE_1}`), {
      target: { value: '5000' }
    });
    fireEvent.change(el(`adj-reason-${LINE_1}`), {
      target: { value: 'capacity' }
    });
    fireEvent.click(boxes[3]);
    fireEvent.change(el(`rej-reason-${LINE_2}`), {
      target: { value: 'material' }
    });
    fireEvent.click(panel().getByRole('button', { name: i18n.t('oc.action.submitAdjust') }));
    await waitFor(() => expect(purchaseOrderStore.get(PO_ID)?.status).toBe(POStatus.ADJUSTED));
    expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].rejection).toMatchObject({
      reasonCode: 'material'
    });
  });
});
