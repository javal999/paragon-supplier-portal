// ─────────────────────────────────────────────────────────────────────────────
// BL-491 point 12 — the supplier's order panel on a new answer (AC-38, AC-41,
// AC-42). The supplier sees "New answer, waiting for Procurement" with the
// quantity and the date, has no decision controls, sees Procurement's comment
// when the answer is refused and can answer again; the history keeps the
// answer and both comments.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate, formatNumber } from '@lib/format';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
/** @import { QueryScope } from '@services/data/types' */
import SupplierOrders from './index';

const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const LINE_2 = 'li-029b';
const ASKED_DATE = '2026-09-25';
const COMMENT = 'Please supply what you can';
const ANSWER_COMMENT = 'Please supply at least 8,000 pieces';

const svc = new MockCommandService();
/** @type {QueryScope} */
const SUPPLIER_SCOPE = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: SEEDED_SEAT_ROLES.supplier
};
/** @type {QueryScope} */
const BUYER_SCOPE = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: SEEDED_SEAT_ROLES.buyer
};

/**
 * @param {string} transitionId
 * @param {Record<string, unknown>} payload
 * @param {QueryScope} [scope]
 */
const dispatch = (transitionId, payload, scope = BUYER_SCOPE) =>
  svc.dispatch(scope, { transitionId, entity: 'purchaseOrder', entityId: PO_ID, payload });

/** Supplier confirms line 1 and rejects line 2; Procurement refuses the rejection. */
const refusedLine2 = async () => {
  const row = purchaseOrderStore.get(PO_ID);
  if (!row) throw new Error(`${PO_ID} missing`);
  const [line1, line2] = row.lineItems;
  const confirm = await dispatch(
    't_po_confirm',
    {
      confirmedQuantities: [line1.quantity, 0],
      confirmedDeliveryDate: row.requestedDeliveryDate,
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity', note: 'Line down' }]
    },
    SUPPLIER_SCOPE
  );
  expect(confirm.status).toBe('done');
  const refused = await dispatch('t_po_line_rejection_refuse', {
    lineId: line2.id,
    comment: COMMENT
  });
  expect(refused.status).toBe('done');
};

/** The setup plus the supplier's answer of 6,000 on 25 September 2026 (waiting). */
const waitingLine2 = async () => {
  await refusedLine2();
  const answer = await dispatch(
    't_po_line_answer',
    { lineId: LINE_2, answer: 'confirm', confirmedQty: 6000, confirmedDate: ASKED_DATE },
    SUPPLIER_SCOPE
  );
  expect(answer.status).toBe('done');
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

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
});
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

describe('BL-491 point 12 · supplier order panel — a new answer waiting for Procurement', () => {
  it('AC-38 · the supplier sees the waiting answer with its quantity and date, and cannot decide it', async () => {
    await waitingLine2();
    await openSupplierPo();
    const block = panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.lineAnswer.waiting'));
    const note = panel().getByTestId(`supplier-po-line-answer-note-${LINE_2}`);
    expect(note).toHaveTextContent(formatNumber(6000));
    expect(note).toHaveTextContent(formatDate(ASKED_DATE));
    // The answer form is gone while the answer waits.
    expect(panel().queryByTestId(`po-line-answer-${LINE_2}`)).toBeNull();
    // No decision controls for the supplier.
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineDecision.approve') })).toBeNull();
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineDecision.refuse') })).toBeNull();
  }, 30000);

  it('AC-41 · after Procurement refuses the 6,000 the supplier sees the comment and can answer again; the history shows the 6,000 and both comments', async () => {
    await waitingLine2();
    const refused = await dispatch('t_po_line_rejection_refuse', {
      lineId: LINE_2,
      comment: ANSWER_COMMENT
    });
    expect(refused.status).toBe('done');

    await openSupplierPo();
    const block = panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.lineReject.refused'));
    expect(block).toHaveTextContent(ANSWER_COMMENT);
    expect(panel().getByTestId(`po-line-answer-${LINE_2}`)).toBeInTheDocument();

    const history = panel().getByTestId(`supplier-po-line-rejection-history-${LINE_2}`);
    expect(history).toHaveTextContent(formatNumber(6000));
    expect(history).toHaveTextContent(COMMENT);
    expect(history).toHaveTextContent(ANSWER_COMMENT);
  }, 30000);

  it('AC-38 · the waiting text reads "Jawaban baru, menunggu Pengadaan" in Indonesian', async () => {
    await waitingLine2();
    await i18n.changeLanguage('id');
    await openSupplierPo();
    const block = panel().getByTestId(`supplier-po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent('Jawaban baru, menunggu Pengadaan');
  }, 30000);
});
