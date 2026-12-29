// ─────────────────────────────────────────────────────────────────────────────
// BL-482a (CLO-8) — the waiting call-off quantity in the material drawer.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER } from '@test/test-utils';
import BuyerInventory from '../BuyerInventory';

describe('BL-482a · waiting for an answer in the material drawer', () => {
  it('AC-1 · the Free to call off tile shows the waiting quantity for the material', async () => {
    renderWithProviders(<BuyerInventory />, {
      identity: BUYER,
      route: '/buyer/inventory?type=VERP'
    });
    fireEvent.click(await screen.findByTestId('pti-stock-row-sup-007-PK-PETB-8801'));
    const tile = await screen.findByTestId('material-drawer-free');
    expect(await within(tile).findByTestId('material-drawer-waiting-qty')).toHaveTextContent(
      'Waiting for an answer: 15,000 PCS'
    );
    expect(within(tile).getByTestId('material-drawer-waiting-larger')).toBeInTheDocument();
  });
});
