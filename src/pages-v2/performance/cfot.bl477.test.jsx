// ─────────────────────────────────────────────────────────────────────────────
// BL-477 · CFOT on the two performance pages.
//
// AC-9 — a supplier with nothing measurable shows "No history", never 0%.
// AC-10 — PTI's page and the supplier's page show the same figure and the same
// explanation for the same supplier and period.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import BuyerScorecard from '../BuyerScorecard';
import SupplierPerformance from '../SupplierPerformance';
import { masterMeasure } from '@services/data/mock/supplierMeasureReadModel';

/**
 * @param {string} testId
 * @returns {HTMLElement}
 */
const cfotCard = (testId) =>
  /** @type {HTMLElement} */ (
    /** @type {Element} */ (screen.getByTestId(testId)).closest('div.relative')
  );

/**
 * @param {string} testId
 * @returns {string}
 */
const cfotValue = (testId) => within(cfotCard(testId)).getByText(/^\d+%$/).textContent ?? '';

describe('BL-477 · CFOT on PTI and supplier performance', () => {
  it('AC-9 · a supplier with nothing measurable shows "No history", never 0%', async () => {
    renderWithProviders(<BuyerScorecard />);
    await screen.findByRole('heading', { name: 'Supplier performance' });
    fireEvent.change(screen.getByLabelText('Select supplier'), {
      target: { value: 'sup-006' }
    });
    await waitFor(() =>
      expect(screen.getByTestId('scorecard-cfot')).toHaveTextContent(
        'Nothing measured in this period yet.'
      )
    );
    const card = /** @type {HTMLElement} */ (
      /** @type {Element} */ (screen.getByTestId('scorecard-cfot')).closest('div.relative')
    );
    expect(within(card).getByText('No history')).toBeInTheDocument();
    expect(within(card).queryByText('0%')).toBeNull();
  });

  it('AC-10 · PTI and the supplier see the same CFOT figure and explanation for sup-007 and 90 days', async () => {
    const buyer = renderWithProviders(<BuyerScorecard />, { identity: BUYER });
    await screen.findByRole('heading', { name: 'Supplier performance' });
    await waitFor(() => expect(screen.getByTestId('scorecard-cfot')).toHaveTextContent('From '));
    const buyerValue = cfotValue('scorecard-cfot');
    const buyerBasis = screen.getByTestId('scorecard-cfot-basis').textContent;
    const buyerDefinition = within(screen.getByTestId('kpi-definition-cfot')).getByTestId(
      'kpi-cfot-grain'
    ).textContent;
    buyer.unmount();

    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    await screen.findByRole('heading', { name: 'My performance' });
    await waitFor(() =>
      expect(screen.getByTestId('my-performance-cfot')).toHaveTextContent('From ')
    );
    const supplierValue = cfotValue('my-performance-cfot');
    const supplierBasis = screen.getByTestId('my-performance-cfot-basis').textContent;
    const supplierDefinition = within(screen.getByTestId('kpi-definition-cfot')).getByTestId(
      'kpi-cfot-grain'
    ).textContent;

    expect(supplierValue).toBe(buyerValue);
    expect(supplierValue).toBe(`${masterMeasure('sup-007').cfot.pct}%`);
    expect(supplierBasis).toBe(buyerBasis);
    expect(supplierBasis).toMatch(/last 90 days/);
    expect(supplierDefinition).toBe(buyerDefinition);
  });
});
