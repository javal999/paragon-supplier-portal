// ─────────────────────────────────────────────────────────────────────────────
// BL-480 — the "PO changes" page for the Material Planner (OAG-3).
// AC-1 (closed line listed, waiting line not), AC-2 (record New PO → Decided
// with choice and time), AC-4 (Procurement-only seat reads and sees the
// notice), AC-5 (a supplier cannot open it), AC-6 (empty state), AC-7 (the PR
// link for the line's own supplier and material, and no order-quantity text).
// Command layer: `src/services/data/mock/poLineFollowup.bl480.test.js`.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { POStatus } from '@services/data/types';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { sdcClock } from '@services/sdc';
/** @import { QueryScope } from '@services/data/types' */
import BuyerPoChanges from './BuyerPoChanges';

const PO_ID = 'po-029';
const PO_NUMBER = 'PO-2026-00129';
const LINE_2 = 'li-029b';
const OTHER_PO = 'po-022';
const OTHER_LINE = 'li-022a';
const OTHER_PO_NUMBER = 'PO-2026-00122';
const OLEO_PO = 'po-001';
const OLEO_LINE = 'li-001a';

const PLANNER = { ...BUYER, businessRoles: ['planning'] };
const PROCUREMENT = { ...BUYER, businessRoles: ['procurement'] };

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
 * Supplier confirms line 1 of PO-2026-00129 and rejects line 2; Procurement
 * approves the rejection — the exact path task 8 built.
 */
const closeLineThroughCommands = async () => {
  const row = purchaseOrderStore.get(PO_ID);
  if (!row) throw new Error(`${PO_ID} missing`);
  const [line1, line2] = row.lineItems;
  const confirm = await svc.dispatch(SUPPLIER_SCOPE, {
    transitionId: 't_po_confirm',
    entity: 'purchaseOrder',
    entityId: PO_ID,
    payload: {
      confirmedQuantities: [line1.quantity, 0],
      confirmedDeliveryDate: row.requestedDeliveryDate,
      rejectedLines: [{ lineId: line2.id, reasonCode: 'capacity', note: 'Line down' }]
    }
  });
  expect(confirm.status).toBe('done');
  const approve = await svc.dispatch(BUYER_SCOPE, {
    transitionId: 't_po_line_rejection_approve',
    entity: 'purchaseOrder',
    entityId: PO_ID,
    payload: { lineId: line2.id, reason: 'Capacity is fully booked' }
  });
  expect(approve.status).toBe('done');
};

/**
 * @param {string} poId
 * @param {string} lineId
 * @param {{ decidedAt?: string; comment?: string; reasonCode?: string; note?: string; followUps?: import('@services/data/types').PoLineFollowUp[] }} [opts]
 */
const closeLine = (poId, lineId, opts = {}) => {
  const {
    decidedAt = '2026-09-01T10:00:00.000Z',
    comment = 'Capacity is fully booked',
    reasonCode = 'capacity',
    note = 'Line down',
    followUps
  } = opts;
  purchaseOrderStore.update(poId, (po) => ({
    ...po,
    status: POStatus.CONFIRMED,
    lineItems: po.lineItems.map((li) =>
      li.id === lineId
        ? {
            ...li,
            confirmedQty: 0,
            rejection: {
              reasonCode,
              ...(note ? { note } : {}),
              rejectedAt: '2026-09-01T09:00:00.000Z',
              decision: {
                result: /** @type {const} */ ('approved'),
                comment,
                decidedAt
              },
              ...(followUps ? { followUps } : {})
            }
          }
        : li
    )
  }));
};

/** @param {string} poId @param {string} lineId */
const rejectPending = (poId, lineId) => {
  purchaseOrderStore.update(poId, (po) => ({
    ...po,
    lineItems: po.lineItems.map((li) =>
      li.id === lineId
        ? {
            ...li,
            confirmedQty: 0,
            rejection: { reasonCode: 'capacity', rejectedAt: '2026-09-01T09:00:00.000Z' }
          }
        : li
    )
  }));
};

/** @param {string} text */
const tab = (text) => screen.getByRole('tab', { name: new RegExp(text) });

beforeEach(() => {
  purchaseOrderStore.reset();
  sdcClock.reset();
});

afterEach(async () => {
  purchaseOrderStore.reset();
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

describe('BL-480 · PO changes — a closed line and its follow-up', () => {
  it('AC-1 · a line closed by Procurement appears under To decide, and a line still waiting for Procurement does not', async () => {
    await closeLineThroughCommands();
    rejectPending('po-021', 'li-021a');
    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });

    const row = await screen.findByTestId(`po-change-row-${LINE_2}`, {}, { timeout: 8000 });
    const po = purchaseOrderStore.get(PO_ID);
    const closed = po?.lineItems[1];
    expect(po).toBeDefined();
    expect(closed?.rejection?.decision).toBeDefined();
    expect(row).toHaveTextContent(PO_NUMBER);
    expect(row).toHaveTextContent('PT Sample Packaging Indonesia');
    expect(row).toHaveTextContent('PK-PETB-8802');
    expect(row).toHaveTextContent(formatNumber(10000));
    expect(row).toHaveTextContent('PCS');
    expect(row).toHaveTextContent(formatDate(po?.requestedDeliveryDate ?? ''));
    expect(row).toHaveTextContent(i18n.t('oc.reason.capacity'));
    expect(row).toHaveTextContent('Line down');
    expect(row).toHaveTextContent(i18n.t('roles.owner.procurement'));
    expect(row).toHaveTextContent(formatDateTime(closed?.rejection?.decision?.decidedAt ?? ''));
    // The line still waiting for Procurement is not listed.
    expect(screen.queryByTestId('po-change-row-li-021a')).toBeNull();
    // To decide is the default view.
    expect(tab(i18n.t('poChanges.tab.toDecide'))).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('po-changes-disclaimer')).toHaveTextContent(
      'This does not create a PO or move demand. Do that in SAP or in the plan.'
    );
  });

  it('AC-2 · after the planner records New PO, the line moves to Decided with the choice and the time', async () => {
    closeLine(PO_ID, LINE_2, { decidedAt: '2026-09-01T10:00:00.000Z' });
    sdcClock.set('2026-09-02T03:04:00.000Z');
    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });

    const row = await screen.findByTestId(`po-change-row-${LINE_2}`, {}, { timeout: 8000 });
    fireEvent.change(within(row).getByTestId(`followup-choice-${LINE_2}`), {
      target: { value: 'newPo' }
    });
    fireEvent.change(within(row).getByTestId(`followup-note-${LINE_2}`), {
      target: { value: 'Cover from the new PR' }
    });
    fireEvent.click(within(row).getByTestId(`followup-submit-${LINE_2}`));

    await waitFor(() =>
      expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].rejection?.followUps).toHaveLength(1)
    );
    expect(purchaseOrderStore.get(PO_ID)?.lineItems[1].rejection?.followUps?.[0]).toEqual({
      choice: 'newPo',
      note: 'Cover from the new PR',
      decidedAt: '2026-09-02T03:04:00.000Z'
    });
    await waitFor(() => expect(screen.queryByTestId(`po-change-row-${LINE_2}`)).toBeNull());

    fireEvent.click(tab(i18n.t('poChanges.tab.decided')));
    const decidedRow = await screen.findByTestId(`po-change-row-${LINE_2}`);
    expect(decidedRow).toHaveTextContent(i18n.t('poChanges.choice.newPo'));
    expect(decidedRow).toHaveTextContent(formatDateTime('2026-09-02T03:04:00.000Z'));
    expect(decidedRow).toHaveTextContent('Cover from the new PR');
  });

  it('AC-4 · a Procurement-only seat can read the page and sees the notice instead of the action', async () => {
    closeLine('po-021', 'li-021a', { decidedAt: '2026-09-01T11:00:00.000Z' });
    closeLine(PO_ID, LINE_2, {
      decidedAt: '2026-09-01T10:00:00.000Z',
      followUps: [
        {
          choice: 'moveDemand',
          note: 'Shift it',
          decidedAt: '2026-09-02T01:00:00.000Z'
        }
      ]
    });
    renderWithProviders(<BuyerPoChanges />, { identity: PROCUREMENT, route: '/buyer/po-changes' });

    const row = await screen.findByTestId('po-change-row-li-021a', {}, { timeout: 8000 });
    expect(row).toHaveTextContent('PO-2026-00121');
    expect(within(row).queryByTestId('followup-choice-li-021a')).toBeNull();
    expect(within(row).queryByTestId('followup-submit-li-021a')).toBeNull();
    const notice = within(row).getByTestId('handoff-po-change-li-021a');
    expect(notice).toHaveAttribute('data-handoff', 'withheld');
    expect(notice).toHaveTextContent(
      i18n.t('roles.handoff.awaiting', { owner: i18n.t('roles.owner.planning') })
    );

    // A decided line is still readable on the Decided tab.
    fireEvent.click(tab(i18n.t('poChanges.tab.decided')));
    const decidedRow = await screen.findByTestId(`po-change-row-${LINE_2}`);
    expect(decidedRow).toHaveTextContent(i18n.t('poChanges.choice.moveDemand'));
    expect(decidedRow).toHaveTextContent(formatDateTime('2026-09-02T01:00:00.000Z'));
    expect(within(decidedRow).queryByTestId(`followup-choice-${LINE_2}`)).toBeNull();
    expect(within(decidedRow).getByTestId(`handoff-po-change-${LINE_2}`)).toHaveAttribute(
      'data-handoff',
      'withheld'
    );
  });

  it('AC-5 · a supplier cannot open the page', async () => {
    closeLine(PO_ID, LINE_2);
    renderWithProviders(<BuyerPoChanges />, { identity: SUPPLIER, route: '/buyer/po-changes' });
    expect(await screen.findByTestId('po-changes-supplier')).toHaveTextContent(
      i18n.t('poChanges.supplier.title')
    );
    expect(screen.queryByTestId('po-changes-table')).toBeNull();
    expect(screen.queryByText(PO_NUMBER)).toBeNull();
  });

  it('AC-6 · with no closed line, the page shows an empty state that explains what will appear', async () => {
    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });
    expect(
      await screen.findByText(i18n.t('poChanges.empty.title'), {}, { timeout: 8000 })
    ).toBeInTheDocument();
    expect(screen.getByText(i18n.t('poChanges.empty.subtitle'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('poChanges.empty.message'))).toBeInTheDocument();
    expect(screen.queryByTestId('po-changes-table')).toBeNull();
  });

  it('AC-7 · a line with New PO shows the PR link for its own supplier and material, and no text tells the planner to order the closed quantity', async () => {
    closeLine(PO_ID, LINE_2, {
      decidedAt: '2026-09-01T10:00:00.000Z',
      followUps: [{ choice: 'newPo', decidedAt: '2026-09-02T03:04:00.000Z' }]
    });
    closeLine(OTHER_PO, OTHER_LINE, {
      decidedAt: '2026-09-01T11:00:00.000Z',
      followUps: [{ choice: 'moveDemand', decidedAt: '2026-09-02T03:05:00.000Z' }]
    });
    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });
    fireEvent.click(await screen.findByRole('tab', { name: /Decided/ }));

    const row = await screen.findByTestId(`po-change-row-${LINE_2}`);
    const link = within(row).getByTestId(`po-change-pr-link-${LINE_2}`);
    expect(link).toHaveAttribute(
      'href',
      '/buyer/demand-anticipation?supplier=sup-007&material=PK-PETB-8802'
    );
    expect(link).toHaveTextContent('See the purchase requisition (PR) from ROP Order');
    // A line with another follow-up shows no PR link.
    const otherRow = screen.getByTestId(`po-change-row-${OTHER_LINE}`);
    expect(within(otherRow).queryByTestId(`po-change-pr-link-${OTHER_LINE}`)).toBeNull();
    // Nothing on the page tells the planner to order the closed quantity.
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/order\s+(the\s+)?(closed\s+)?quantity/i);
    expect(text).not.toMatch(/order\s+10,000/i);
    expect(text).not.toMatch(/recommended order/i);
  });
});

describe('BL-480 · PO changes — changing a follow-up, filter and search', () => {
  it('changing a follow-up keeps the earlier one with its time; the filter and search find the rows', async () => {
    closeLine(PO_ID, LINE_2, { decidedAt: '2026-09-01T10:00:00.000Z' });
    closeLine(OTHER_PO, OTHER_LINE, {
      decidedAt: '2026-09-01T11:00:00.000Z',
      reasonCode: 'material',
      note: 'Resin ends'
    });
    closeLine(OLEO_PO, OLEO_LINE, { decidedAt: '2026-09-01T12:00:00.000Z' });
    sdcClock.set('2026-09-02T03:00:00.000Z');
    renderWithProviders(<BuyerPoChanges />, { identity: PLANNER, route: '/buyer/po-changes' });

    // Newest first: the Oleochemicals order is at the top.
    const rows = await screen.findAllByTestId(/^po-change-row-/, {}, { timeout: 8000 });
    expect(rows.map((r) => r.getAttribute('data-testid'))).toEqual([
      `po-change-row-${OLEO_LINE}`,
      `po-change-row-${OTHER_LINE}`,
      `po-change-row-${LINE_2}`
    ]);

    // Record Move demand, then change it to New PO.
    const target = screen.getByTestId(`po-change-row-${OTHER_LINE}`);
    fireEvent.change(within(target).getByTestId(`followup-choice-${OTHER_LINE}`), {
      target: { value: 'moveDemand' }
    });
    fireEvent.click(within(target).getByTestId(`followup-submit-${OTHER_LINE}`));
    await waitFor(() =>
      expect(purchaseOrderStore.get(OTHER_PO)?.lineItems[0].rejection?.followUps).toHaveLength(1)
    );
    await waitFor(() => expect(screen.queryByTestId(`po-change-row-${OTHER_LINE}`)).toBeNull());

    sdcClock.set('2026-09-02T04:00:00.000Z');
    fireEvent.click(tab(i18n.t('poChanges.tab.decided')));
    const decidedRow = await screen.findByTestId(`po-change-row-${OTHER_LINE}`);
    fireEvent.change(within(decidedRow).getByTestId(`followup-choice-${OTHER_LINE}`), {
      target: { value: 'newPo' }
    });
    fireEvent.click(within(decidedRow).getByTestId(`followup-submit-${OTHER_LINE}`));
    await waitFor(() =>
      expect(purchaseOrderStore.get(OTHER_PO)?.lineItems[0].rejection?.followUps).toHaveLength(2)
    );

    const history = await screen.findByTestId(`po-change-history-${OTHER_LINE}`);
    expect(history).toHaveTextContent(i18n.t('poChanges.choice.moveDemand'));
    expect(history).toHaveTextContent(formatDateTime('2026-09-02T03:00:00.000Z'));
    const current = screen.getByTestId(`po-change-followup-${OTHER_LINE}`);
    expect(current).toHaveTextContent(i18n.t('poChanges.choice.newPo'));
    expect(current).toHaveTextContent(formatDateTime('2026-09-02T04:00:00.000Z'));

    const search = screen.getByLabelText(i18n.t('poChanges.search.label'));
    // By PO.
    fireEvent.change(search, { target: { value: OTHER_PO_NUMBER } });
    expect(screen.getByTestId(`po-change-row-${OTHER_LINE}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`po-change-row-${LINE_2}`)).toBeNull();
    // By item (material code, unique to po-022 among the decided lines).
    fireEvent.change(search, { target: { value: 'PK-PETB-8801' } });
    expect(screen.getByTestId(`po-change-row-${OTHER_LINE}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`po-change-row-${LINE_2}`)).toBeNull();
    // By supplier on the To decide tab.
    fireEvent.click(tab(i18n.t('poChanges.tab.toDecide')));
    fireEvent.change(search, { target: { value: 'Oleochemicals' } });
    expect(screen.getByTestId(`po-change-row-${OLEO_LINE}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`po-change-row-${LINE_2}`)).toBeNull();
    fireEvent.change(search, { target: { value: 'Packaging' } });
    expect(screen.getByTestId(`po-change-row-${LINE_2}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`po-change-row-${OLEO_LINE}`)).toBeNull();
  });
});
