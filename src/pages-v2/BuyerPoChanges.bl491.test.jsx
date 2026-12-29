// ─────────────────────────────────────────────────────────────────────────────
// BL-491 point 12 — the "PO changes" page for an approved new supplier answer
// (AC-44). An approved answer shows the line with the ordered and the approved
// quantity and both dates, Procurement's reason, and the planner records a
// follow-up there as for a closed line. After a refusal nothing shows there.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate, formatNumber } from '@lib/format';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { sdcClock } from '@services/sdc';
/** @import { QueryScope } from '@services/data/types' */
import BuyerPoChanges from './BuyerPoChanges';

const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const LINE_2 = 'li-029b';
const ASKED_DATE = '2026-09-25';
const ANSWER_DATE = '2026-10-02';
const REASON = 'Can supply 6,000 by 2 October';
const COMMENT = 'Please supply what you can';
const ANSWER_COMMENT = 'Please supply at least 8,000 pieces';

const PLANNER = { ...BUYER, businessRoles: ['planning'] };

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

/** @param {number} qty @param {string} date */
const answer = (qty, date) =>
  dispatch(
    't_po_line_answer',
    { lineId: LINE_2, answer: 'confirm', confirmedQty: qty, confirmedDate: date },
    SUPPLIER_SCOPE
  );

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  sdcClock.reset();
});
afterEach(async () => {
  purchaseOrderStore.reset();
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

describe('BL-491 point 12 · PO changes — an approved new answer', () => {
  it('AC-44 · shows the ordered and the approved quantity, both dates and Procurement’s reason; the planner records a follow-up', async () => {
    await refusedLine2();
    expect((await answer(6000, ANSWER_DATE)).status).toBe('done');
    const approved = await dispatch('t_po_line_rejection_approve', {
      lineId: LINE_2,
      reason: REASON
    });
    expect(approved.status).toBe('done');

    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });
    const row = await screen.findByTestId(`po-change-row-${LINE_2}`, {}, { timeout: 8000 });
    expect(row).toHaveTextContent(PO_NUMBER);
    expect(row).toHaveTextContent(formatNumber(10000));
    expect(row).toHaveTextContent(formatNumber(6000));
    expect(row).toHaveTextContent(formatDate(ASKED_DATE));
    expect(row).toHaveTextContent(formatDate(ANSWER_DATE));
    expect(row).toHaveTextContent(REASON);

    // The planner records a choice on the row, as for a closed line.
    fireEvent.change(within(row).getByTestId(`followup-choice-${LINE_2}`), {
      target: { value: 'moveDemand' }
    });
    fireEvent.click(within(row).getByTestId(`followup-submit-${LINE_2}`));
    await waitFor(() =>
      expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].lineAnswer?.followUps).toHaveLength(1)
    );
    expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].lineAnswer?.followUps?.[0]).toMatchObject({
      choice: 'moveDemand'
    });
    await waitFor(() => expect(screen.queryByTestId(`po-change-row-${LINE_2}`)).toBeNull());

    fireEvent.click(screen.getByRole('tab', { name: new RegExp(i18n.t('poChanges.tab.decided')) }));
    const decidedRow = await screen.findByTestId(`po-change-row-${LINE_2}`);
    expect(decidedRow).toHaveTextContent(i18n.t('poChanges.choice.moveDemand'));
  }, 30000);

  it('AC-44 · after a refusal of the answer nothing shows on PO changes', async () => {
    await refusedLine2();
    expect((await answer(6000, ASKED_DATE)).status).toBe('done');
    const refused = await dispatch('t_po_line_rejection_refuse', {
      lineId: LINE_2,
      comment: ANSWER_COMMENT
    });
    expect(refused.status).toBe('done');

    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });
    expect(
      await screen.findByText(i18n.t('poChanges.empty.title'), {}, { timeout: 8000 })
    ).toBeInTheDocument();
    expect(screen.queryByTestId(`po-change-row-${LINE_2}`)).toBeNull();
  }, 30000);
});
