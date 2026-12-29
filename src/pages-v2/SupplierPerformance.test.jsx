import { screen } from '@testing-library/react';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
/** @import { CurrentIdentity } from '@context/CurrentIdentityContext' */
import { mockDataService } from '@services/data/mock/mockDataService';
import { withChaos } from '@services/data/mock/withChaos';
import SupplierPerformance from './SupplierPerformance';
import { REJECTION_PENALTY_POINTS } from '@services/data/performanceRules';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';

const alwaysFails = withChaos(mockDataService, { minMs: 0, maxMs: 0, failureRate: 1 });
const alwaysPending = withChaos(mockDataService, { minMs: 1e7, maxMs: 1e7, failureRate: 0 });

// A real supplier (sup-002) whose KPI snapshot is not yet published — the
// record resolves but the performance data is empty.
/** @type {CurrentIdentity} */
const SUPPLIER_NO_PERF = {
  personaType: 'supplier',
  supplierId: 'sup-002',
  supplierName: 'PT Sinar Meadow',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

describe('SupplierPerformance — four honest states', () => {
  it('data: renders the scorecard for the seeded supplier', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    expect(await screen.findByRole('heading', { name: 'My performance' })).toBeInTheDocument();
    // PREMISE CHANGED (REQ-E10-01): the authored "OTIF Rate" row left this
    // fixture — OTIF is calculated now and sits in its own KPI card above.
    expect(await screen.findByText('KPI Scorecard — 5 metrics')).toBeInTheDocument();
  });

  it('loading: shows LoadingState while the reads are pending', () => {
    renderWithProviders(<SupplierPerformance />, {
      identity: SUPPLIER,
      service: alwaysPending
    });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByText('KPI Scorecard — 6 metrics')).not.toBeInTheDocument();
  });

  it('error: shows ErrorState when a read throws', async () => {
    renderWithProviders(<SupplierPerformance />, {
      identity: SUPPLIER,
      service: alwaysFails
    });
    expect(await screen.findByText('Unable to load this page')).toBeInTheDocument();
  });

  it('empty: shows the empty scorecard and still carries reliability (DRF-16)', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER_NO_PERF });
    expect(await screen.findByText('No performance data yet')).toBeInTheDocument();
    expect(await screen.findByTestId('rel-sup-panel')).toBeInTheDocument();
  });
});

// ────────────────────────────────────────────────────────────────────────────
// REQ-E10-01 — the supplier's own figures are CALCULATED now.
// sup-007's measured window holds the late seed call-off, the met base seed,
// the BL-94 history and the BL-360 extension; the walkthrough pair's received
// call-off counts on its own id since BL-359. No figure below is authored —
// each is the page's read of that delivery record.
// ────────────────────────────────────────────────────────────────────────────
describe('My performance — calculated (REQ-E10-01)', () => {
  it('shows the calculated OTIF over the deliveries measured in the period', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    expect(await screen.findByTestId('my-performance-otif')).toHaveTextContent(
      'From 10 deliveries due in this period'
    );
    expect(await screen.findByText('90%')).toBeInTheDocument();
  });

  it('the grade comes from the calculated score, and the bands are stated on screen', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    // ⚠️ 50/100 UNTIL CFOT BECAME MEASURABLE. The score is the mean of what was
    // measured less the rejection penalty; while every order sat in 2025 it was
    // the OTIF number alone. Checked against the two percentages the page
    // renders beside it rather than restated as a third literal.
    // Material B3 — blended with the update compliance the page shows (weight 0.10).
    expect(await screen.findByTestId('my-update-compliance-value')).toHaveTextContent(
      'Update compliance 92%'
    );
    const delivery = Math.round((90 + 100) / 2) - 1 * REJECTION_PENALTY_POINTS;
    const expected = Math.round(0.9 * delivery + 0.1 * 92);
    expect(await screen.findByTestId('my-performance-grade')).toHaveTextContent(`${expected}/100`);
    expect(
      await screen.findByText(/Grades from the score: A 90\+ · B 80\+ · C 70\+ · D 0\+/)
    ).toBeInTheDocument();
  });

  // ⚠️ **THE TEST THAT STOOD HERE HAD ITS PREMISE RETIRED BY THE FIXTURES, AND
  // IT IS REPLACED RATHER THAN RE-PINNED.** As written:
  //
  //     it('CFOT with no measurable order reads "No history", never 0%', …
  //        expect(await screen.findByTestId('my-performance-cfot'))
  //          .toHaveTextContent('Nothing measured in this period yet.'))
  //
  // It was TRUE of sup-007 only because no purchase order anywhere in the tree
  // had a confirmed delivery date inside any period — the orders were dated
  // 2025 and the present is 2026. So the assertion read as a claim about the
  // RULE ("never 0%") while measuring an accident of the seed, and it would have
  // gone on passing if `cfotAggregate` had been deleted.
  //
  // ⚠️ IT CANNOT BE RE-POINTED ON THIS PAGE: sup-007 is the only supplier with a
  // published KPI snapshot, so every other identity renders the empty state
  // instead. The claim it was making — "No history" is not 0%, and a real 0% is
  // not "No history" — now lives on `BuyerScorecard.test.jsx`, which can choose
  // its supplier: sup-006 has nothing measured, sup-009 has a measured zero, and
  // both are asserted there. What is left here is the half this page can still
  // make falsifiable: CFOT is computed, and it names the orders it counted.
  it('CFOT is calculated from the call-offs and order lines requested in the period, and says how many', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    expect(await screen.findByTestId('my-performance-cfot')).toHaveTextContent(
      'From 13 call-offs or order lines requested in this period'
    );
    expect(await screen.findByTestId('my-performance-cfot-basis')).toHaveTextContent(
      'Confirmed for the requested date ÷ requested, by quantity, last 90 days.'
    );
    expect(await screen.findByText('100%')).toBeInTheDocument();
  });

  it('offers the period chips that drive the computation', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    expect(await screen.findByText('Last 30 days')).toBeInTheDocument();
    expect(await screen.findByText('This year')).toBeInTheDocument();
  });
});

// Review !16, S0: the grade tones are `var(--pds-…)` strings, and three lines
// appended a hex alpha suffix to them (`${tone.soft}33`). That yields
// `var(--…)33`, which the browser drops without a warning, so the chip tint and
// both borders vanished. jsdom keeps the invalid value as written, so this
// asserts the VALUE SHAPE: a color-mix over a Paradise feedback token, and no
// hex suffix glued onto a closing `var(…)`.
describe('grade tile tints (review !16, S0)', () => {
  const MIX =
    /^(1px solid )?color-mix\(in srgb, var\(--pds-color-feedback-[a-z-]+\) \d+%, transparent\)$/;
  const SUFFIXED = /var\(--[a-z0-9-]+\)[0-9a-fA-F]{2}\b/;

  it('the matchers separate the old shape from the new one', () => {
    expect('var(--pds-color-feedback-success-background)33').toMatch(SUFFIXED);
    expect('1px solid var(--pds-color-feedback-success)55').not.toMatch(MIX);
    expect('color-mix(in srgb, var(--pds-color-feedback-info) 33%, transparent)').toMatch(MIX);
  });

  it('the Paragon Grade chip and the grade history tiles use color-mix, not a hex suffix', async () => {
    renderWithProviders(<SupplierPerformance />, { identity: SUPPLIER });
    const chip = await screen.findByText('Paragon Grade');
    expect(chip.style.backgroundColor).toMatch(MIX);
    expect(chip.style.border).toMatch(MIX);

    const tiles = screen
      .getAllByText('Oct 24')
      .map((el) => /** @type {HTMLElement} */ (el.parentElement))
      .filter((el) => el.style.border !== '');
    expect(tiles, 'no grade history tile rendered — this probe is vacuous').toHaveLength(1);
    expect(tiles[0].style.border).toMatch(MIX);
    for (const el of [chip, tiles[0]]) {
      expect(el.getAttribute('style')).not.toMatch(SUFFIXED);
    }
  });
});
