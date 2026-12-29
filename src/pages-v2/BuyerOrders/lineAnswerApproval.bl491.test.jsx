// ─────────────────────────────────────────────────────────────────────────────
// BL-491 point 12 — the PTI order panel on a waiting new answer (AC-38, AC-39,
// AC-42). Procurement sees the waiting answer with its quantity and date and
// the decision form; a planner-only seat and a supplier see the notice of who
// decides instead of the controls.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate, formatNumber } from '@lib/format';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
/** @import { QueryScope } from '@services/data/types' */
import BuyerOrders from './index';

const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const LINE_2 = 'li-029b';
const ASKED_DATE = '2026-09-25';
const COMMENT = 'Please supply what you can';

const PROCUREMENT = { ...BUYER, businessRoles: ['procurement'] };
const PLANNER_ONLY = { ...BUYER, businessRoles: ['planning'] };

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
  callOffStore.reset();
  asnStore.reset();
});
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

describe('BL-491 point 12 · PTI order panel — a new answer waiting for Procurement', () => {
  it('AC-38 · Procurement sees the waiting answer with its quantity and date, and the decision form', async () => {
    await waitingLine2();
    await openBuyerPo(PROCUREMENT);
    const block = panel().getByTestId(`po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.lineAnswer.waiting'));
    const note = panel().getByTestId(`po-line-answer-note-${LINE_2}`);
    expect(note).toHaveTextContent(formatNumber(6000));
    expect(note).toHaveTextContent(formatDate(ASKED_DATE));
    expect(
      panel().getByRole('button', { name: i18n.t('oc.lineAnswer.approve') })
    ).toBeInTheDocument();
    expect(
      panel().getByRole('button', { name: i18n.t('oc.lineAnswer.refuse') })
    ).toBeInTheDocument();
    // "Approve rejection" would say the opposite of what the button does here.
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineDecision.approve') })).toBeNull();
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineDecision.refuse') })).toBeNull();
  }, 30000);

  it('AC-42 · a planner-only seat sees the waiting state and the notice of who decides, not the controls', async () => {
    await waitingLine2();
    await openBuyerPo(PLANNER_ONLY);
    const block = panel().getByTestId(`po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.lineAnswer.waiting'));
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineAnswer.approve') })).toBeNull();
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineAnswer.refuse') })).toBeNull();
    expect(panel().queryByLabelText(i18n.t('oc.lineDecision.field'))).toBeNull();
    expect(panel().getByTestId(`handoff-po-line-rejection-${LINE_2}`)).toHaveAttribute(
      'data-handoff',
      'withheld'
    );
  }, 30000);

  it('AC-42 · a supplier cannot approve or refuse the waiting answer from the PTI page', async () => {
    await waitingLine2();
    await openBuyerPo(SUPPLIER);
    const block = panel().getByTestId(`po-line-rejection-${LINE_2}`);
    expect(block).toHaveTextContent(i18n.t('oc.lineAnswer.waiting'));
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineAnswer.approve') })).toBeNull();
    expect(panel().queryByRole('button', { name: i18n.t('oc.lineAnswer.refuse') })).toBeNull();
    expect(panel().getByTestId(`handoff-po-line-rejection-${LINE_2}`)).toHaveAttribute(
      'data-handoff',
      'withheld'
    );
  }, 30000);
});
