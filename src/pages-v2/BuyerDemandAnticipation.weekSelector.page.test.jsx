// ─────────────────────────────────────────────────────────────────────────────
// Planning-week selector (2026-12-02) — the Demand anticipation page reads the
// chosen hub week, so the scenario pack's December week is readable here while
// the app clock stays 31 Aug 2026 (owner answer Q14, 2026-11-30: the pack only).
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { forecastVersionStore } from '@services/data/mock/stores/forecastHubStores';
import { consumptionStore } from '@services/data/mock/stores/consumptionStore';
import { sdcClock } from '@services/sdc';
import i18n from '@lib/i18n';
import BuyerDemandAnticipation from './BuyerDemandAnticipation';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const WAIT = { timeout: 15000 };
const S1_KEY = 'sup-007-PK-PETB-8801';

beforeEach(() => {
  sdcClock.reset();
  demandAnticipationStore.reset();
  forecastVersionStore.reset();
  consumptionStore.reset();
});
afterEach(() => {
  sdcClock.reset();
  void i18n.changeLanguage('en');
});

/** @param {string} [route] */
const render = (route = '/buyer/demand-anticipation') =>
  renderWithProviders(<BuyerDemandAnticipation />, { identity: PLANNER, route });

describe('Demand anticipation planning-week selector', () => {
  it('opens on the hub clock week and offers the December pack week', async () => {
    render();
    const select = await screen.findByTestId('dant-filter-week', {}, WAIT);
    expect(select).toHaveValue('2026-08-31');
    const options = /** @type {HTMLOptionElement[]} */ (within(select).getAllByRole('option')).map(
      (option) => option.value
    );
    expect(options[0]).toBe('2026-08-31');
    expect(options).toContain('2026-12-07');
    expect(screen.getByTestId('dant-planning-week')).toHaveTextContent('W36');
  });

  it('selecting the December week reads that week: the S1 pair shows 48,300', async () => {
    render();
    const select = await screen.findByTestId('dant-filter-week', {}, WAIT);
    fireEvent.change(select, { target: { value: '2026-12-07' } });
    expect(await screen.findByTestId('dant-planning-week', {}, WAIT)).toHaveTextContent('W50');
    const card = await screen.findByTestId(`dant-card-${S1_KEY}`, {}, WAIT);
    fireEvent.click(within(card).getByTestId(`dant-weeks-toggle-${S1_KEY}`));
    expect(within(card).getByTestId(`dant-figure-${S1_KEY}-2026-12-07`)).toHaveTextContent(
      '48,300'
    );
  });
});
