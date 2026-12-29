import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { BuyerFixedStockReconcile, SupplierFixedStockReconcile } from '../FixedStockReconcile';
import { poOnHoldStore } from '@services/data/mock/stores/poOnHoldStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';

// PEX-7 / PEX-8 — the PO On Hold panel on the Feedstock reconcile page, for the
// planner and the supplier seat (sup-007), on the sample data (hub day 2026-08-31).
// BL-481c — one row per PO line: PO-2025-00107 (li-007a), 15,000 open, end 2026-08-21.
const K = 'sup-007|PK-PETB-8801|li-007a';

beforeEach(() => {
  poOnHoldStore.reset();
  osipParamStore.reset();
});

describe('PO On Hold — planner', () => {
  it('lists the line with OSPO, DA not yet called off, the quantity and "decision due"', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    expect(screen.getByTestId(`poh-qty-${K}`)).toHaveTextContent('15,000');
    expect(screen.getByTestId(`poh-state-${K}`)).toHaveTextContent('In grace');
    expect(screen.getByTestId(`poh-due-${K}`)).toHaveTextContent(/Decision due/);
    // End date 2026-08-21: day 1 is 2026-08-22, due 2026-09-05 — 5 days left on 2026-08-31.
    expect(screen.getByTestId(`poh-left-${K}`)).toHaveTextContent('5 days left');
    // The hub's pre-selection follows the conditions: demand above 0 → FS + spread.
    expect(screen.getByTestId(`poh-option-fsSpread-${K}`)).toBeChecked();
    // What the hub does not hold is said, not guessed.
    expect(screen.getByTestId(`poh-fact-pipo-${K}`)).toBeInTheDocument();
    // BL-482d (CLO-8 BR-03): Max PTI is PTI's max stock of the material, shown
    // with its value and the calculated mark until a value is entered.
    expect(screen.getByTestId(`poh-maxpti-${K}`)).toHaveTextContent('41,800 PCS');
    expect(screen.getByTestId(`poh-maxpti-${K}`)).toHaveTextContent('Calculated, not yet set');
  });

  it('sends a suggestion; the line then waits for the supplier', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(screen.getByTestId(`poh-option-fsOnly-${K}`));
    fireEvent.click(screen.getByTestId(`poh-suggest-send-${K}`));
    await waitFor(() =>
      expect(screen.getByTestId(`poh-status-${K}`)).toHaveAttribute(
        'data-status',
        'awaitingSupplier'
      )
    );
    expect(screen.getByTestId(`poh-status-${K}`)).toHaveTextContent(
      'Suggested: Feedstock (FS) only'
    );
  });

  it('BR-04: edits the grace period of one pair', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(screen.getByTestId(`poh-settings-edit-${K}`));
    fireEvent.change(screen.getByTestId(`poh-grace-input-${K}`), { target: { value: '21' } });
    fireEvent.click(screen.getByTestId(`poh-settings-save-${K}`));
    // Grace 21 days from day 1 (2026-08-22): due 2026-09-12 — 12 days left on 2026-08-31.
    await waitFor(() =>
      expect(screen.getByTestId(`poh-left-${K}`)).toHaveTextContent('12 days left')
    );
    expect(osipParamStore.valueOf(`grace|sup-007|PK-PETB-8801`)).toBe(21);
  });

  it('refuses a fractional period before it reaches the verb', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(screen.getByTestId(`poh-settings-edit-${K}`));
    fireEvent.change(screen.getByTestId(`poh-grace-input-${K}`), { target: { value: '2.5' } });
    expect(screen.getByTestId(`poh-settings-save-${K}`)).toBeDisabled();
  });
});

describe('PO On Hold — supplier', () => {
  it('sees its own lines only, and waits for PTI’s suggestion before it can choose', async () => {
    renderWithProviders(<SupplierFixedStockReconcile />, {
      identity: SUPPLIER,
      route: '/supplier/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    expect(screen.queryByTestId('poh-row-sup-002|RM-MYRST-7310')).toBeNull();
    expect(screen.queryByTestId(`poh-suggest-send-${K}`)).toBeNull();
    expect(screen.getByTestId(`poh-row-${K}`)).toHaveTextContent('Waiting for PTI’s suggestion');
  });

  it('chooses the final option once PTI has suggested; the line then shows the choice and fulfil-by', async () => {
    const planner = renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(screen.getByTestId(`poh-suggest-send-${K}`));
    await waitFor(() =>
      expect(screen.getByTestId(`poh-status-${K}`)).toHaveAttribute(
        'data-status',
        'awaitingSupplier'
      )
    );
    planner.unmount();

    renderWithProviders(<SupplierFixedStockReconcile />, {
      identity: SUPPLIER,
      route: '/supplier/fs-reconcile'
    });
    await screen.findByTestId(`poh-choose-send-${K}`);
    fireEvent.click(screen.getByTestId(`poh-option-fsOnly-${K}`));
    fireEvent.click(screen.getByTestId(`poh-choose-send-${K}`));
    await waitFor(() =>
      expect(screen.getByTestId(`poh-status-${K}`)).toHaveAttribute('data-status', 'chosen')
    );
    expect(screen.getByTestId(`poh-status-${K}`)).toHaveTextContent(
      'The supplier chose: Feedstock (FS) only'
    );
    expect(screen.getByTestId(`poh-fulfil-${K}`)).toHaveTextContent(/Fulfil by .*lead time/);
  });
});
