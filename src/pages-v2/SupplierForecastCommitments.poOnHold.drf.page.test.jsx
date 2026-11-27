// ─────────────────────────────────────────────────────────────────────────────
// DRF-18 (BL-401) — the supplier's PO On Hold lines appear in the forecast
// interface, beside the commitments they affect. The decision itself stays on
// Feedstock reconcile; the panel here is the supplier's read-only view.
// ─────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { requirementResponseStore } from '@services/data/mock/stores/requirementResponseStore';
import {
  forecastVersionStore,
  forecastViewStore
} from '@services/data/mock/stores/forecastHubStores';
import { sdcClock } from '@services/sdc';
import SupplierForecastCommitments from './SupplierForecastCommitments';

beforeEach(() => {
  requirementResponseStore.reset();
  forecastVersionStore.reset();
  forecastViewStore.reset();
  sdcClock.reset();
});

describe('DRF-18 — PO On Hold in the forecast interface', () => {
  it('the supplier sees the PO On Hold panel on the commitments page', async () => {
    renderWithProviders(<SupplierForecastCommitments />, {
      identity: SUPPLIER,
      route: '/supplier/forecasts'
    });
    expect(await screen.findByTestId('poh-panel')).toBeInTheDocument();
    // DRF-16 — the reliability panel moved to My performance.
    expect(screen.queryByTestId('rel-sup-panel')).toBeNull();
  });
});
