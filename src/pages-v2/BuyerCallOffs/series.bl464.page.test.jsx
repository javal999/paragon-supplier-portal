// ─────────────────────────────────────────────────────────────────────────────
// BL-464 (task 14, CLO-5) — the series form on the buyer Call-offs page: the
// preview lists each call-off with its PO lines and the quantity no PO covers;
// the new-PO suggestion (BL-461b) shows once for the whole series; saving
// creates exactly the call-offs in the preview and says which were saved and
// which were not when one is refused.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate } from '@lib/format';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { umbrellaRemaining } from '@services/transitions/callOffRules';
import { allDemandAnticipation } from '@services/data/mock/demandAnticipationReadModel';
import { sdcClock } from '@services/sdc/clock';
import { qty } from '../callOffs/callOffDisplay';
import BuyerCallOffs from './index';
/** @import { CallOff, PurchaseOrder } from '@services/data/types' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const ROUTE = '/buyer/call-offs?tab=all';
const CLOCK = '2026-12-29T03:00:00.000Z';
const FIRST_DATE = '2027-01-05';

// sup-007 × PK-PETB-8801: PO A (po-007, oldest) and PO B (po-024), plus the
// scenario PO po-s1-8801 which these walks keep at 0 so the coverage is exact.
const MAT = 'PK-PETB-8801';
const PO_A_ID = 'po-007';
const LINE_A = 'li-007a';
const PO_A_NO = 'PO-2025-00107';
const PO_B_ID = 'po-024';
const LINE_B = 'li-024a';
const PO_B_NO = 'PO-2026-00124';
const PO_C_ID = 'po-s1-8801';
const LINE_C = 'li-po-s1-8801';

// sup-012 × PK-PETB-8801: PO-2026-01932 is its only open PO line, and its
// Demand anticipation PR quantity is > 0 on the sample data.
const PO12 = 'po-s2-12';
const LINE12 = 'li-po-s2-12';
const PO12_NO = 'PO-2026-01932';

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

const resetAll = () => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
};

beforeEach(async () => {
  resetAll();
  sdcClock.set(CLOCK);
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});
// prettier-ignore
afterEach(() => { resetAll(); sdcClock.reset(); });

/** @param {string} poId @param {string} lineId @param {number} remaining */
const setRemaining = (poId, lineId, remaining) => {
  const po = /** @type {PurchaseOrder} */ (purchaseOrderStore.get(poId));
  const line = po.lineItems.find((l) => l.id === lineId);
  if (!line) throw new Error(`fixture ${poId}/${lineId}`);
  const released = Number(umbrellaRemaining(line, callOffStore.all()).releasedQty);
  purchaseOrderStore.update(poId, (p) => ({
    ...p,
    lineItems: p.lineItems.map((l) =>
      l.id === lineId ? { ...l, quantity: released + remaining } : l
    )
  }));
};

/** PO A and PO B have `a` and `b` left; the scenario PO line is left at 0. */
/** @param {number} a @param {number} b */
const onlyTwoPos = (a, b) => {
  setRemaining(PO_A_ID, LINE_A, a);
  setRemaining(PO_B_ID, LINE_B, b);
  setRemaining(PO_C_ID, LINE_C, 0);
};

/** @param {string} poId @param {string} lineId */
const openSeries = async (poId, lineId) => {
  renderWithProviders(<BuyerCallOffs />, { identity: PLANNER, route: ROUTE });
  const section = await screen.findByTestId(`calloff-umbrella-${poId}-${lineId}`);
  fireEvent.click(within(section).getByRole('button', { name: 'Generate series' }));
};

/** @param {string} total @param {string} per @param {string} [first] */
const typeSeries = (total, per, first = FIRST_DATE) => {
  fireEvent.change(panel().getByLabelText('Total quantity'), { target: { value: total } });
  fireEvent.change(panel().getByLabelText('Quantity per call-off'), { target: { value: per } });
  fireEvent.change(panel().getByLabelText('First need date'), { target: { value: first } });
  fireEvent.click(panel().getByRole('button', { name: 'Preview' }));
};

const previewRows = () => {
  const table = panel().getByTestId('calloff-series-preview');
  return within(table).getAllByRole('row').slice(1);
};

/** @param {number} n 1-based visible row */
const linesOfRow = (n) =>
  within(panel().getByTestId(`calloff-series-lines-${n}`))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

/** @param {number} n 1-based visible row */
const callOffQtyOfRow = (n) => panel().getByTestId(`calloff-series-calloff-${n}`).textContent;

/** The drafts of the series just created: 2027 dates on PK-PETB-8801. */
const seriesDrafts = () =>
  callOffStore
    .all()
    .filter(
      (c) =>
        c.status === 'Draft' &&
        c.needDate.startsWith('2027-01') &&
        (c.lines ?? []).some((l) => l.materialCode === MAT)
    )
    .sort((a, b) => a.needDate.localeCompare(b.needDate));

/**
 * @param {readonly CallOff[]} drafts
 * @returns {(string | number | (string | number)[][])[][]}
 */
const summary = (drafts) =>
  drafts.map((c) => [
    c.needDate,
    c.quantity,
    /** @type {readonly { poId: string; quantity: number }[]} */ (c.lines ?? []).map((l) => [
      l.poId,
      l.quantity
    ])
  ]);

describe('BL-464 · the series form on the buyer Call-offs page', () => {
  it('AC-1: total 5,000 at 2,000 weekly from 5 Jan 2027 previews and drafts 2,000, 2,000 and 1,000 for 5, 12 and 19 January', async () => {
    await openSeries(PO_A_ID, LINE_A);
    typeSeries('5000', '2000');
    expect(previewRows()).toHaveLength(3);
    expect(callOffQtyOfRow(1)).toContain(`${qty(2000)} PCS`);
    expect(callOffQtyOfRow(2)).toContain(`${qty(2000)} PCS`);
    expect(callOffQtyOfRow(3)).toContain(`${qty(1000)} PCS`);
    expect(panel().getByLabelText('Need date for call-off 1')).toHaveValue('2027-01-05');
    expect(panel().getByLabelText('Need date for call-off 2')).toHaveValue('2027-01-12');
    expect(panel().getByLabelText('Need date for call-off 3')).toHaveValue('2027-01-19');
    expect(linesOfRow(1)).toEqual([`${PO_A_NO} · ${qty(2000)} PCS`]);
    expect(linesOfRow(2)).toEqual([`${PO_A_NO} · ${qty(2000)} PCS`]);
    expect(linesOfRow(3)).toEqual([`${PO_A_NO} · ${qty(1000)} PCS`]);
    expect(panel().queryByTestId('calloff-new-not-covered')).toBeNull();

    fireEvent.click(panel().getByRole('button', { name: 'Create 3 drafts' }));
    await waitFor(() => expect(seriesDrafts()).toHaveLength(3));
    expect(summary(seriesDrafts())).toEqual([
      ['2027-01-05', 2000, [[PO_A_ID, 2000]]],
      ['2027-01-12', 2000, [[PO_A_ID, 2000]]],
      ['2027-01-19', 1000, [[PO_A_ID, 1000]]]
    ]);
  });

  it('AC-2: PO A has 3,000 left and PO B 5,000; the second call-off has 1,000 on A and 1,000 on B', async () => {
    onlyTwoPos(3000, 5000);
    await openSeries(PO_A_ID, LINE_A);
    typeSeries('5000', '2000');
    expect(linesOfRow(1)).toEqual([`${PO_A_NO} · ${qty(2000)} PCS`]);
    expect(linesOfRow(2)).toEqual([
      `${PO_A_NO} · ${qty(1000)} PCS`,
      `${PO_B_NO} · ${qty(1000)} PCS`
    ]);
    expect(linesOfRow(3)).toEqual([`${PO_B_NO} · ${qty(1000)} PCS`]);
    expect(panel().queryByTestId('calloff-new-not-covered')).toBeNull();

    fireEvent.click(panel().getByRole('button', { name: 'Create 3 drafts' }));
    await waitFor(() => expect(seriesDrafts()).toHaveLength(3));
    expect(summary(seriesDrafts())).toEqual([
      ['2027-01-05', 2000, [[PO_A_ID, 2000]]],
      [
        '2027-01-12',
        2000,
        [
          [PO_A_ID, 1000],
          [PO_B_ID, 1000]
        ]
      ],
      ['2027-01-19', 1000, [[PO_B_ID, 1000]]]
    ]);
  });

  it('AC-3: open POs cover 4,000; the preview has two call-offs of 2,000, says 1,000 is not covered, shows the ROP Order figure and creates no third draft', async () => {
    setRemaining(PO12, LINE12, 4000);
    const da = allDemandAnticipation().find(
      (r) => r.supplierId === 'sup-012' && r.materialCode === MAT
    );
    if (!da) throw new Error('fixture DA row');
    expect(da.plan.pr).not.toBe(1000);

    await openSeries(PO12, LINE12);
    typeSeries('5000', '2000');
    expect(previewRows()).toHaveLength(2);
    expect(callOffQtyOfRow(1)).toContain(`${qty(2000)} PCS`);
    expect(callOffQtyOfRow(2)).toContain(`${qty(2000)} PCS`);
    expect(panel().getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 1,000'
    );
    expect(panel().getByTestId('calloff-new-po-qty')).toHaveTextContent(
      `New PO needed: ${qty(da.plan.pr)}`
    );
    expect(panel().getByTestId('calloff-new-po-qty')).not.toHaveTextContent('1,000');
    expect(panel().getByRole('button', { name: 'Create 2 drafts' })).toBeEnabled();

    fireEvent.click(panel().getByRole('button', { name: 'Create 2 drafts' }));
    await waitFor(() => expect(seriesDrafts()).toHaveLength(2));
    expect(summary(seriesDrafts())).toEqual([
      ['2027-01-05', 2000, [[PO12, 2000]]],
      ['2027-01-12', 2000, [[PO12, 2000]]]
    ]);
  });

  it('AC-4: saving creates exactly the call-offs in the preview; when one is refused the page says which were saved and which were not', async () => {
    onlyTwoPos(3000, 5000);
    await openSeries(PO_A_ID, LINE_A);
    typeSeries('5000', '2000');
    expect(previewRows()).toHaveLength(3);
    const previewed = [1, 2, 3].map((n) => [
      callOffQtyOfRow(n),
      /** @type {HTMLInputElement} */ (panel().getByLabelText(`Need date for call-off ${n}`)).value
    ]);

    // The PO line of PO B is emptied after the preview: the second call-off's
    // line on PO B is refused at save, the first one is saved.
    setRemaining(PO_B_ID, LINE_B, 0);
    fireEvent.click(panel().getByRole('button', { name: 'Create 3 drafts' }));

    const result = await panel().findByTestId('calloff-series-result');
    expect(result).toHaveTextContent(
      `Saved as drafts: call-off 1 (${formatDate('2027-01-05')}, ${qty(2000)} PCS)`
    );
    expect(result).toHaveTextContent(
      `Not saved: call-off 2 (${formatDate('2027-01-12')}, ${qty(2000)} PCS), ` +
        `call-off 3 (${formatDate('2027-01-19')}, ${qty(1000)} PCS)`
    );

    const saved = seriesDrafts();
    expect(saved).toHaveLength(1);
    expect(summary(saved)).toEqual([['2027-01-05', 2000, [[PO_A_ID, 2000]]]]);
    // The saved draft is the previewed call-off, not a re-allocation.
    expect(previewed[0]).toEqual([`${qty(2000)} PCS`, '2027-01-05']);

    // The saved 2,000 still counts: PO A has 1,000 left for the rest, not 3,000.
    // (The page still holds the PO list it read before PO B was emptied.)
    await waitFor(() => expect(previewRows()).toHaveLength(2));
    const first = panel().getByTestId('calloff-series-lines-1');
    expect(first).toHaveTextContent(PO_A_NO);
    expect(first).toHaveTextContent(PO_B_NO);
    expect(first).toHaveTextContent(qty(1000));
    expect(first).not.toHaveTextContent(qty(2000));
    // With PO B back, a second try makes the 2 call-offs that are left.
    setRemaining(PO_B_ID, LINE_B, 5000);
    fireEvent.click(panel().getByRole('button', { name: 'Create 2 drafts' }));
    await waitFor(() => expect(seriesDrafts()).toHaveLength(3));
    expect(summary(seriesDrafts()).slice(1)).toEqual([
      [
        '2027-01-12',
        2000,
        [
          [PO_A_ID, 1000],
          [PO_B_ID, 1000]
        ]
      ],
      ['2027-01-19', 1000, [[PO_B_ID, 1000]]]
    ]);
  });

  it('AC-6: open POs cover 4,500; the preview has 2,000, 2,000 and 500, and 500 is not covered', async () => {
    setRemaining(PO12, LINE12, 4500);
    await openSeries(PO12, LINE12);
    typeSeries('5000', '2000');
    expect(previewRows()).toHaveLength(3);
    expect(callOffQtyOfRow(1)).toContain(`${qty(2000)} PCS`);
    expect(callOffQtyOfRow(2)).toContain(`${qty(2000)} PCS`);
    expect(callOffQtyOfRow(3)).toContain(`${qty(500)} PCS`);
    expect(linesOfRow(3)).toEqual([`${PO12_NO} · ${qty(500)} PCS`]);
    expect(panel().getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 500'
    );

    fireEvent.click(panel().getByRole('button', { name: 'Create 3 drafts' }));
    await waitFor(() => expect(seriesDrafts()).toHaveLength(3));
    expect(summary(seriesDrafts())).toEqual([
      ['2027-01-05', 2000, [[PO12, 2000]]],
      ['2027-01-12', 2000, [[PO12, 2000]]],
      ['2027-01-19', 500, [[PO12, 500]]]
    ]);
  });

  it('AC-7: no open PO at all: nothing can be saved, and the form shows the missing quantity and the new PO quantity from ROP Order', async () => {
    setRemaining(PO12, LINE12, 0);
    const da = allDemandAnticipation().find(
      (r) => r.supplierId === 'sup-012' && r.materialCode === MAT
    );
    if (!da) throw new Error('fixture DA row');
    const before = callOffStore.all().length;

    await openSeries(PO12, LINE12);
    typeSeries('5000', '2000');
    expect(panel().queryByTestId('calloff-series-preview')).toBeNull();
    expect(panel().getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 5,000'
    );
    expect(panel().getByTestId('calloff-new-po-qty')).toHaveTextContent(
      `New PO needed: ${qty(da.plan.pr)}`
    );
    expect(panel().getByTestId('calloff-new-po-link').getAttribute('href')).toContain(
      '/buyer/demand-anticipation?supplier=sup-012&material=PK-PETB-8801'
    );
    const create = panel().getByRole('button', { name: 'Create 0 drafts' });
    expect(create).toBeDisabled();
    fireEvent.click(create);
    expect(callOffStore.all()).toHaveLength(before);
    expect(seriesDrafts()).toEqual([]);
  });
});
