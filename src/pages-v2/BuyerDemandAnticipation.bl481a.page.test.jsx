// ─────────────────────────────────────────────────────────────────────────────
// BL-481a (CLO-7) — the safety order choice on the Demand anticipation page:
// the planner changes week 1 with a reason, sees calculated vs used and the
// last 4 published weeks, and publishes the week again; procurement sees the
// handoff notice; a future week is read-only.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { allDemandAnticipation } from '@services/data/mock/demandAnticipationReadModel';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { safetyOrderChoiceStore } from '@services/data/mock/stores/safetyOrderChoiceStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { ltpInputStore } from '@services/data/mock/stores/ltpInputStore';
import { osipParamKey } from '@services/transitions/osipParams';
import { sdcClock } from '@services/sdc';
import { formatNumber } from '@lib/format';
import BuyerDemandAnticipation from './BuyerDemandAnticipation';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const PROCUREMENT = { ...BUYER, businessRoles: ['procurement'] };
const ROUTE = '/buyer/demand-anticipation?supplier=sup-007&material=PK-PETB-8802';
const KEY = 'sup-007-PK-PETB-8802';

beforeEach(() => {
  sdcClock.reset();
  ltpInputStore.reset();
  osipParamStore.reset();
  safetyOrderChoiceStore.reset();
  demandAnticipationStore.reset();
  demandAnticipationStore.all();
});

const rowOf = () =>
  allDemandAnticipation().find(
    (r) => r.supplierId === 'sup-007' && r.materialCode === 'PK-PETB-8802'
  );

const renderPage = () =>
  renderWithProviders(<BuyerDemandAnticipation />, { identity: PLANNER, route: ROUTE });

const setValue = (/** @type {string} */ value) =>
  fireEvent.change(screen.getByTestId(`dant-safety-value-${KEY}`), { target: { value } });
const setReason = (/** @type {string} */ value) =>
  fireEvent.change(screen.getByTestId(`dant-safety-reason-input-${KEY}`), {
    target: { value }
  });

describe('BL-481a · safety order choice on the page', () => {
  it('AC-1 · setting 0 shows Calculated X, used 0 with the reason and stores the choice', async () => {
    const before = rowOf();
    if (!before) throw new Error('no row');
    const calculated = before.today.safetyOrder;
    expect(calculated).toBeGreaterThan(0);
    renderPage();
    await screen.findByTestId(`dant-safety-choice-${KEY}`, {}, { timeout: 15000 });
    setValue('0');
    setReason('No call this week');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    await waitFor(() => expect(safetyOrderChoiceStore.all()).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByTestId(`dant-safety-figures-${KEY}`)).toHaveTextContent(
        `Calculated ${formatNumber(calculated)}, used 0`
      )
    );
    expect(screen.getByTestId(`dant-safety-reason-${KEY}`)).toHaveTextContent('No call this week');
  });

  it('BL-481a fix 3 · the reason field empties after a save, so a second change needs its own reason', async () => {
    renderPage();
    await screen.findByTestId(`dant-safety-choice-${KEY}`, {}, { timeout: 15000 });
    setValue('0');
    setReason('No call this week');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    await waitFor(() => expect(safetyOrderChoiceStore.all()).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByTestId(`dant-safety-reason-input-${KEY}`)).toHaveValue('')
    );
    setValue('100');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    expect(await screen.findByTestId(`dant-safety-refusal-${KEY}`)).toHaveTextContent(/reason/i);
    expect(safetyOrderChoiceStore.all()).toHaveLength(1);
  });

  it('AC-3 · the form refuses no reason, a negative and a decimal for a material counted in pieces', async () => {
    renderPage();
    await screen.findByTestId(`dant-safety-choice-${KEY}`, {}, { timeout: 15000 });
    setValue('0');
    setReason('');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    expect(await screen.findByTestId(`dant-safety-refusal-${KEY}`)).toHaveTextContent(/reason/i);
    expect(safetyOrderChoiceStore.all()).toHaveLength(0);

    setValue('-5');
    setReason('Negative test');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    expect(await screen.findByTestId(`dant-safety-refusal-${KEY}`)).toHaveTextContent(/negative/i);
    expect(safetyOrderChoiceStore.all()).toHaveLength(0);

    setValue('12.5');
    setReason('Decimal test');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    expect(await screen.findByTestId(`dant-safety-refusal-${KEY}`)).toHaveTextContent(
      /whole number|pieces|decimal/i
    );
    expect(safetyOrderChoiceStore.all()).toHaveLength(0);
  });

  it('AC-4 · another planning week than the current one is read-only on the page', async () => {
    renderWithProviders(<BuyerDemandAnticipation />, {
      identity: PLANNER,
      route: '/buyer/demand-anticipation?supplier=sup-007&material=PK-PETB-8802&week=2026-09-07'
    });
    await screen.findByTestId(`dant-card-${KEY}`, {}, { timeout: 15000 });
    expect(screen.queryByTestId(`dant-safety-save-${KEY}`)).toBeNull();
    expect(await screen.findByTestId(`dant-safety-readonly-${KEY}`)).toBeInTheDocument();
  });

  it('AC-5 · the page shows the safety order used in the last 4 planning weeks', async () => {
    const row = rowOf();
    if (!row) throw new Error('no row');
    renderPage();
    const history = await screen.findByTestId(
      `dant-safety-history-${KEY}`,
      {},
      {
        timeout: 15000
      }
    );
    expect(within(history).getAllByRole('listitem')).toHaveLength(4);
    expect(within(history).getByTestId(`dant-safety-history-${KEY}-2026-08-31`)).toHaveTextContent(
      formatNumber(row.today.safetyOrder)
    );
  });

  it('AC-6 · after a published week, changing the safety order alone enables publishing again', async () => {
    renderPage();
    await screen.findByTestId(`dant-safety-choice-${KEY}`, {}, { timeout: 15000 });
    const created = safetyOrderChoiceStore.all().length;
    setValue('0');
    setReason('No call this week');
    fireEvent.click(screen.getByTestId(`dant-safety-save-${KEY}`));
    await waitFor(() => expect(safetyOrderChoiceStore.all().length).toBe(created + 1));
    fireEvent.click(await screen.findByTestId('dant-publish-button'));
    const confirm = await screen.findByTestId('dant-publish-confirm');
    await waitFor(() =>
      expect(within(confirm).getByTestId('dant-publish-commit')).not.toBeDisabled()
    );
    const beforePubs = demandAnticipationStore.all().length;
    fireEvent.click(within(confirm).getByTestId('dant-publish-commit'));
    await waitFor(() => expect(demandAnticipationStore.all().length).toBe(beforePubs + 1));
    await waitFor(() => expect(rowOf()?.plan.weeks[0].safety).toBe(0));
  });

  it('AC-7 · a procurement-only seat sees the handoff notice and no safety-order form', async () => {
    renderWithProviders(<BuyerDemandAnticipation />, { identity: PROCUREMENT, route: ROUTE });
    expect(
      await screen.findByTestId('handoff-safety-order-choice', {}, { timeout: 15000 })
    ).toBeInTheDocument();
    expect(screen.queryByTestId(`dant-safety-save-${KEY}`)).toBeNull();
    expect(screen.queryByTestId(`dant-safety-value-${KEY}`)).toBeNull();
  });

  it('AC-8 · with safetyStockOn off, the page shows calculated 0', async () => {
    osipParamStore.append({
      key: osipParamKey('safetyStockOn', { materialCode: 'PK-PETB-8802' }),
      param: 'safetyStockOn',
      value: false,
      previous: true,
      reason: 'Supplier audit pending',
      setAt: sdcClock.now(),
      setBy: NO_PERSON
    });
    renderPage();
    await screen.findByTestId(`dant-safety-choice-${KEY}`, {}, { timeout: 15000 });
    expect(screen.getByTestId(`dant-safety-figures-${KEY}`)).toHaveTextContent('Calculated 0');
  });
});
