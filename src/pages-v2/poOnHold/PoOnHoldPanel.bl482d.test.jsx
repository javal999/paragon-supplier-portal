// ─────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — PO On Hold reads PTI's max stock (one value per
// material): it shows the value in force, marked "Calculated, not yet set"
// until one is entered, with a link to Safety stock targets; the typed Max PTI
// field is gone.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { BuyerFixedStockReconcile } from '../FixedStockReconcile';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { poOnHoldStore } from '@services/data/mock/stores/poOnHoldStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { ptiMaxStockStore } from '@services/data/mock/stores/ptiMaxStockStore';
import { maxStockStore } from '@services/transitions/maxStock';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import i18n from '@lib/i18n';

// BL-481c — one row per PO line: PO-2025-00107 (li-007a).
const K = 'sup-007|PK-PETB-8801|li-007a';

const resetAll = () => {
  poOnHoldStore.reset();
  osipParamStore.reset();
  callOffStore.reset();
  ptiMaxStockStore.reset();
  maxStockStore.reset();
  sdcClock.reset();
};
beforeEach(resetAll);
afterEach(async () => {
  resetAll();
  await i18n.changeLanguage('en');
});

describe('AC-6 — PO On Hold shows the value in force, marked calculated, with a link to change it', () => {
  it('no value entered: 41,800 PCS, "Calculated, not yet set", and the link to Safety stock targets', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    const cell = screen.getByTestId(`poh-maxpti-${K}`);
    expect(cell).toHaveTextContent('41,800 PCS');
    expect(cell).toHaveTextContent('Calculated, not yet set');
    const link = screen.getByTestId(`poh-maxpti-link-${K}`);
    expect(link).toHaveAttribute('href', '/buyer/safety-stock?material=PK-PETB-8801');
  });

  it('the settings form no longer carries its own Max PTI field', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(screen.getByTestId(`poh-settings-edit-${K}`));
    expect(screen.queryByTestId(`poh-maxpti-input-${K}`)).toBeNull();
    expect(screen.queryByText(/Max PTI \(leave empty/)).toBeNull();
  });

  it('a value entered by the planner is the value the panel shows, without the calculated mark', async () => {
    await new MockCommandService().dispatch(
      {
        personaType: 'buyer',
        supplierId: null,
        businessRoles: ['planning'],
        actor: NO_PERSON
      },
      {
        transitionId: 't_ptimaxstock_set',
        entity: 'ptiMaxStock',
        entityId: 'PK-PETB-8801',
        payload: { quantity: 5_000, startDate: '2026-08-31', reason: 'Monthly check' }
      }
    );
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    await screen.findByTestId(`poh-row-${K}`);
    const cell = screen.getByTestId(`poh-maxpti-${K}`);
    expect(cell).toHaveTextContent('5,000 PCS');
    expect(cell).not.toHaveTextContent('Calculated, not yet set');
  });
});
