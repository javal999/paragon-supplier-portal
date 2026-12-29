// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — after a planner sets the safety order to 0 and publishes,
// the history card shows Calculated X, used 0 with the reason; the comparison
// of two versions shows the choice cause and both values; the CSV export
// carries both values and the reason. The older publication keeps showing its
// calculated value as today.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { mockDataService } from '@services/data/mock/mockDataService';
import { allDemandAnticipation } from '@services/data/mock/demandAnticipationReadModel';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { safetyOrderChoiceStore } from '@services/data/mock/stores/safetyOrderChoiceStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { ltpInputStore } from '@services/data/mock/stores/ltpInputStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { forecastVersionStore } from '@services/data/mock/stores/forecastHubStores';
import { safetyOrderChoiceKey } from '@services/transitions/safetyOrderChoiceRules';
import { sdcClock } from '@services/sdc';
import { formatNumber } from '@lib/format';
import i18n from '@lib/i18n';
import BuyerDemandAnticipationHistory from './BuyerDemandAnticipationHistory';
import { readFileText } from './inventory/inventoryDisplay';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const ROUTE = '/buyer/demand-anticipation-history';
const SUP = 'sup-007';
const MAT = 'PK-PETB-8802';
const WEEK = '2026-08-31';
const SEED_KEY = `dap-0001-${SUP}-${MAT}`;
const NEW_KEY = `dap-0002-${SUP}-${MAT}`;
const REASON = 'No call this week';
/** @type {import('@services/data/types').QueryScope} */
const SCOPE = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

beforeEach(async () => {
  sdcClock.reset();
  ltpInputStore.reset();
  osipParamStore.reset();
  safetyOrderChoiceStore.reset();
  demandAnticipationStore.reset();
  callOffStore.reset();
  forecastVersionStore.reset();
  demandAnticipationStore.all();
  await i18n.changeLanguage('en');
});

const calculatedOf = () =>
  allDemandAnticipation().find((r) => r.supplierId === SUP && r.materialCode === MAT)?.today
    .safetyOrder ?? 0;

/** Set 0 for sup-007 × PK-PETB-8802 and publish the week. */
const chooseZeroAndPublish = async () => {
  const chosen = await mockDataService.commands.dispatch(SCOPE, {
    transitionId: 't_safetyorderchoice_set',
    entity: 'safetyOrderChoice',
    entityId: safetyOrderChoiceKey(WEEK, SUP, MAT),
    payload: {
      planningWeek: WEEK,
      safetyOrderChoiceValue: 0,
      safetyOrderChoiceReason: REASON
    }
  });
  expect(chosen.status, chosen.reason).toBe('done');
  const published = await mockDataService.commands.dispatch(SCOPE, {
    transitionId: 't_demandanticipation_publish',
    entity: 'demandAnticipation',
    payload: { planningWeek: WEEK, agreedFirstOutside: [] }
  });
  expect(published.status, published.reason).toBe('done');
};

describe('BL-481a · the history page shows the safety order used', () => {
  it('the new card shows Calculated X, used 0 with the reason; the older card shows its calculated value', async () => {
    const calculated = calculatedOf();
    expect(calculated).toBeGreaterThan(0);
    await chooseZeroAndPublish();
    renderWithProviders(<BuyerDemandAnticipationHistory />, {
      identity: PLANNER,
      route: ROUTE
    });
    const card = await screen.findByTestId(`dah-card-${NEW_KEY}`);
    expect(within(card).getByTestId(`dah-safety-${NEW_KEY}`)).toHaveTextContent(
      `Calculated ${formatNumber(calculated)}, used 0 · Reason: ${REASON}`
    );
    const older = screen.getByTestId(`dah-card-${SEED_KEY}`);
    expect(within(older).getByTestId(`dah-safety-${SEED_KEY}`)).toHaveTextContent(
      formatNumber(calculated)
    );
    expect(within(older).getByTestId(`dah-safety-${SEED_KEY}`)).not.toHaveTextContent('used');
  });

  it('the comparison of two versions shows the choice cause and both values; the CSV carries both and the reason', async () => {
    const calculated = calculatedOf();
    await chooseZeroAndPublish();
    renderWithProviders(<BuyerDemandAnticipationHistory />, {
      identity: PLANNER,
      route: ROUTE
    });
    await screen.findByTestId(`dah-card-${NEW_KEY}`);
    fireEvent.click(screen.getByTestId(`dah-pick-${SEED_KEY}`));
    fireEvent.click(screen.getByTestId(`dah-pick-${NEW_KEY}`));
    const compare = await screen.findByTestId('dah-compare');
    const causes = within(compare).getByTestId('dah-compare-causes');
    expect(causes).toHaveTextContent(`Safety order choice ${formatNumber(calculated)} → 0`);
    expect(causes).toHaveTextContent(`Reason: ${REASON}`);
    expect(within(compare).getByTestId('dah-compare-safety-2')).toHaveTextContent(
      `Calculated ${formatNumber(calculated)}, used 0`
    );

    /** @type {Blob[]} */
    const blobs = [];
    const create = vi.fn((/** @type {Blob} */ b) => {
      blobs.push(b);
      return 'blob:dah';
    });
    const saved = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      fireEvent.click(screen.getByTestId('dah-export'));
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
      const text = await readFileText(/** @type {File} */ (blobs[0]));
      expect(text).toContain(`Calculated ${formatNumber(calculated)}, used 0 · Reason: ${REASON}`);
    } finally {
      Object.assign(URL, { createObjectURL: saved.create, revokeObjectURL: saved.revoke });
      click.mockRestore();
    }
  });
});
