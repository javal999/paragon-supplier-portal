// ─────────────────────────────────────────────────────────────────────────────
// BL-488 — the weekly confirmation page counts the capacity groups that wait
// for the supplier's answer with the same rule as Supplier home: only Not
// started and Update needed. A group with the status Gap was already answered,
// so it does not wait.
// ─────────────────────────────────────────────────────────────────────────────

import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { NO_PERSON } from '@context/noPerson';
import { sdcClock } from '@services/sdc';
import { mockDataService } from '@services/data/mock/mockDataService';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { daConfirmationStore } from '@services/data/mock/stores/daConfirmationStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { feedstockConfirmationStore } from '@services/data/mock/stores/feedstockConfirmationStore';
import { hubSettingsStore } from '@services/transitions/hubSettingsStore';
import { workingCalendarStore } from '@services/transitions/workingCalendarStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { planStatus } from '@services/transitions/capacityRules';
import SupplierHome from './SupplierHome';
import SupplierWeekly from './SupplierWeekly';

const SUPPLIER_ID = SUPPLIER.supplierId ?? 'sup-007';

beforeEach(() => {
  localStorage.clear();
  sdcClock.reset();
  hubSettingsStore.reset();
  workingCalendarStore.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
  inventoryDeclarationStore.reset();
  feedstockConfirmationStore.reset();
});

afterEach(async () => {
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

describe('BL-488 · the weekly page counts only the capacity confirmations that wait', () => {
  it('the weekly count matches Supplier home for the same supplier; a Gap group does not count', async () => {
    const scope = /** @type {import('@services/data/types').QueryScope} */ ({
      personaType: 'supplier',
      supplierId: SUPPLIER_ID,
      businessRoles: SEEDED_SEAT_ROLES.supplier,
      actor: NO_PERSON
    });
    const plans = (await mockDataService.procurement.getCapacityPlans(scope)).items;
    // Control: the sample data holds a Gap group for this supplier, so the old
    // rule (every status except confirmed) would count one more.
    expect(plans.some((p) => planStatus(p) === 'gap')).toBe(true);
    const waiting = plans.filter(
      (p) => planStatus(p) === 'notStarted' || planStatus(p) === 'outdated'
    ).length;

    const home = renderWithProviders(<SupplierHome />, {
      identity: SUPPLIER,
      route: '/supplier/home'
    });
    const homeRow = await screen.findByTestId('home-task-capacity-due', {}, { timeout: 15000 });
    const homeCount = Number(homeRow.querySelector('.font-mono')?.textContent);
    home.unmount();

    renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: '/supplier/weekly' });
    const block = await screen.findByTestId('weekly-capacity', {}, { timeout: 15000 });
    await waitFor(() =>
      expect(block.querySelector('[data-testid^="weekly-group-"]')).not.toBeNull()
    );
    const header = block.querySelector('header')?.textContent ?? '';
    const match = header.match(/(\d+)\s+(?:still to confirm|masih perlu dikonfirmasi)/);
    const weeklyCount = match ? Number(match[1]) : 0;

    expect(homeCount).toBe(waiting);
    expect(weeklyCount).toBe(homeCount);
  });
});
