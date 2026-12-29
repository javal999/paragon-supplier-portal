// ────────────────────────────────────────────────────────────────────────────
// BL-481c — the PO On Hold panel and the feedstock reconcile on the sample
// data (hub day 2026-08-31): one row per PO line with the PO number, the three
// states (Expected leftover, In grace, PO On Hold), the 3 reconcile columns,
// and a supplier choice on a PO On Hold row applying at once (AC-13).
// ────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { BuyerFixedStockReconcile, SupplierFixedStockReconcile } from '../FixedStockReconcile';
import { poOnHoldStore } from '@services/data/mock/stores/poOnHoldStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import { formatDate, formatNumber } from '@lib/format';
import { headerNamed } from '@test/termText';
import i18n from '@lib/i18n';

const EXPECTED = 'sup-016|AI-PANTO-6640|li-193a';
const IN_GRACE = 'sup-008|PK-CART-9910|li-017a';
const ON_HOLD = 'sup-016|PK-CART-9910|li-194a';
const PCS = (/** @type {number} */ n) => `${formatNumber(n)} PCS`;

const resetAll = () => {
  poOnHoldStore.reset();
  osipParamStore.reset();
  callOffStore.reset();
  purchaseOrderStore.reset();
  sdcClock.reset();
};

beforeEach(resetAll);
afterEach(async () => {
  resetAll();
  await i18n.changeLanguage('en');
});

describe('BL-481c — the PO On Hold panel: one row per PO line, with the PO number', () => {
  it('shows a row of each state: Expected leftover, In grace and PO On Hold, with the end date, its source and the reconciliation date', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    const onHold = await screen.findByTestId(`poh-row-${ON_HOLD}`);
    expect(within(onHold).getByTestId(`poh-po-${ON_HOLD}`)).toHaveTextContent('PO-2026-00194');
    expect(screen.getByTestId(`poh-state-${ON_HOLD}`)).toHaveAttribute('data-state', 'onHold');
    expect(screen.getByTestId(`poh-state-${ON_HOLD}`)).toHaveTextContent('PO On Hold');
    expect(screen.getByTestId(`poh-end-${ON_HOLD}`)).toHaveTextContent(formatDate('2026-08-10'));
    expect(screen.getByTestId(`poh-end-source-${ON_HOLD}`)).toHaveTextContent('Validity end date');
    expect(screen.getByTestId(`poh-recon-${ON_HOLD}`)).toHaveTextContent(formatDate('2026-08-24'));
    expect(screen.getByTestId(`poh-qty-${ON_HOLD}`)).toHaveTextContent(PCS(4000));
    expect(screen.getByTestId(`poh-held-${ON_HOLD}`)).toHaveTextContent(formatDate('2026-08-25'));

    await screen.findByTestId(`poh-row-${EXPECTED}`);
    expect(screen.getByTestId(`poh-state-${EXPECTED}`)).toHaveAttribute('data-state', 'expected');
    expect(screen.getByTestId(`poh-state-${EXPECTED}`)).toHaveTextContent('Expected leftover');
    expect(screen.queryByTestId(`poh-suggest-send-${EXPECTED}`)).toBeNull();
    expect(screen.getByTestId(`poh-expected-note-${EXPECTED}`)).toBeInTheDocument();
    // No plan figures up to the end date: the row says so.
    expect(screen.getByTestId(`poh-plan-short-${EXPECTED}`)).toBeInTheDocument();

    await screen.findByTestId(`poh-row-${IN_GRACE}`);
    expect(screen.getByTestId(`poh-state-${IN_GRACE}`)).toHaveAttribute('data-state', 'inGrace');
    expect(screen.getByTestId(`poh-state-${IN_GRACE}`)).toHaveTextContent('In grace');
    expect(screen.getByTestId(`poh-left-${IN_GRACE}`)).toHaveTextContent(/days left/);

    // One supplier × material with 3 PO lines has 3 rows, each with its own PO.
    for (const line of ['li-007a', 'li-024a', 'li-027a'])
      expect(await screen.findByTestId(`poh-row-sup-007|PK-PETB-8801|${line}`)).toBeInTheDocument();
    expect(screen.getByTestId('poh-po-sup-007|PK-PETB-8801|li-024a')).toHaveTextContent(
      'PO-2026-00124'
    );
  });
});

describe('BL-481c — the feedstock reconcile: 3 hold columns and Total open PO', () => {
  it('adds the PO lines up in Expected leftover, In grace and PO On Hold; Total open PO equals the open PO quantity', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId('fsr-row-sup-007|PK-PETB-8801');
    for (const label of ['Expected leftover', 'In grace', 'PO On Hold', 'Total open PO'])
      expect(
        within(screen.getByTestId('fsr-table')).getByRole('columnheader', {
          name: headerNamed(label)
        }),
        label
      ).toBeInTheDocument();
    // sup-007 PK-PETB-8801: li-007a In grace 15,000; li-024a + li-027a Expected
    // leftover 13,400 + 70,000; open PO 160,000.
    expect(screen.getByTestId('fsr-expected-sup-007|PK-PETB-8801')).toHaveTextContent(PCS(83_400));
    expect(screen.getByTestId('fsr-expected-date-sup-007|PK-PETB-8801')).toHaveTextContent(
      formatDate('2026-09-16')
    );
    expect(screen.getByTestId('fsr-ingrace-sup-007|PK-PETB-8801')).toHaveTextContent(PCS(15_000));
    expect(screen.getByTestId('fsr-onhold-sup-007|PK-PETB-8801')).toHaveTextContent(PCS(0));
    expect(screen.getByTestId('fsr-total-ospo-sup-007|PK-PETB-8801')).toHaveTextContent(
      PCS(160_000)
    );
    // sup-016 PK-CART-9910: the PO On Hold row (validity end date 2026-08-10), since 2026-08-25.
    expect(screen.getByTestId('fsr-onhold-sup-016|PK-CART-9910')).toHaveTextContent(PCS(4000));
    expect(screen.getByTestId('fsr-onhold-date-sup-016|PK-CART-9910')).toHaveTextContent(
      formatDate('2026-08-25')
    );
  });
});

describe('BL-481c — AC-13: the supplier sees the same PO line with the same quantity and state', () => {
  it('the supplier’s panel shows the same PO line and qty as the planner’s', async () => {
    const LINE = 'sup-007|PK-PETB-8801|li-024a';
    const planner = renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${LINE}`);
    const qty = screen.getByTestId(`poh-qty-${LINE}`).textContent;
    const state = screen.getByTestId(`poh-state-${LINE}`).getAttribute('data-state');
    planner.unmount();
    renderWithProviders(<SupplierFixedStockReconcile />, {
      identity: SUPPLIER,
      route: '/supplier/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${LINE}`);
    expect(screen.getByTestId(`poh-qty-${LINE}`).textContent).toBe(qty);
    expect(screen.getByTestId(`poh-state-${LINE}`).getAttribute('data-state')).toBe(state);
    // Another supplier's PO lines are not shown to sup-007.
    expect(screen.queryByTestId(`poh-row-${ON_HOLD}`)).toBeNull();
    expect(screen.queryByTestId(`poh-row-${EXPECTED}`)).toBeNull();
  });
});

describe('BL-481c — a choice on a PO On Hold row applies on the day the supplier chooses', () => {
  it('the planner suggests on the PO On Hold row; the supplier sees the last day to choose and the choice applies at once', async () => {
    // PO-2025-00107 (sup-007 PK-PETB-8801, line li-007a) ended 2026-08-21: with
    // the grace setting 5 it is PO On Hold on 2026-08-31 (day 10 > 5 days).
    osipParamStore.append({
      key: 'grace|sup-007|PK-PETB-8801',
      param: 'grace',
      value: 5,
      previous: null,
      reason: null,
      setAt: sdcClock.now(),
      setBy: NO_PERSON
    });
    const K = 'sup-007|PK-PETB-8801|li-007a';
    const planner = renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    expect(screen.getByTestId(`poh-state-${K}`)).toHaveAttribute('data-state', 'onHold');
    fireEvent.click(screen.getByTestId(`poh-suggest-send-${K}`));
    await waitFor(() =>
      expect(screen.getByTestId(`poh-status-${K}`)).toHaveAttribute(
        'data-status',
        'awaitingSupplier'
      )
    );
    // 14 days is the default; with the setting 5 the last day to choose is
    // 2026-08-31 + 4 = 2026-09-04.
    expect(screen.getByTestId(`poh-last-choice-${K}`)).toHaveTextContent(formatDate('2026-09-04'));
    expect(screen.getByTestId(`poh-state-${K}`)).toHaveAttribute('data-state', 'onHold');
    planner.unmount();

    renderWithProviders(<SupplierFixedStockReconcile />, {
      identity: SUPPLIER,
      route: '/supplier/fs-reconcile'
    });
    await screen.findByTestId(`poh-choose-send-${K}`);
    expect(screen.getByTestId(`poh-last-choice-${K}`)).toHaveTextContent(formatDate('2026-09-04'));
    expect(screen.getByTestId(`poh-choose-final-${K}`)).toHaveTextContent(
      'Your choice is final and applies on the day you choose.'
    );
    fireEvent.click(screen.getByTestId(`poh-choose-send-${K}`));
    await waitFor(() =>
      expect(callOffStore.all().filter((c) => c.origin === 'poOnHold')).toHaveLength(1)
    );
    const co = callOffStore.all().find((c) => c.origin === 'poOnHold');
    expect(co?.lines?.[0]?.poLineId).toBe('li-007a');
    expect(co?.lines?.[0]?.quantity).toBe(4300);
  });
});
