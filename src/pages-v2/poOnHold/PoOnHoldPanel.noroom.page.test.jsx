import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, BUYER, SUPPLIER } from '@test/test-utils';
import { BuyerFixedStockReconcile, SupplierFixedStockReconcile } from '../FixedStockReconcile';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { poOnHoldStore } from '@services/data/mock/stores/poOnHoldStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import i18n from '@lib/i18n';

// PO On Hold — a round with no room left (owner ruling 2026-11-17, "Count them:
// yes, count earlier rounds"). sup-007 PK-PETB-8801: round 1 fills the 4,300 of
// room the week of 31 Aug 2026 has, so round 2 has none. The planner's preview
// says so plainly, in English and Indonesian, and no line claims that the
// remainder would still be spread.
// BL-481c — one row per PO line: PO-2025-00107 (li-007a), 15,000 open.
const K = 'sup-007|PK-PETB-8801|li-007a';
const LINE = { supplierId: 'sup-007', materialCode: 'PK-PETB-8801', poLineId: 'li-007a' };
/** @type {import('@services/data/types').QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
const svc = new MockCommandService();

beforeEach(() => {
  poOnHoldStore.reset();
  osipParamStore.reset();
  callOffStore.reset();
  sdcClock.reset();
});

afterEach(() => {
  void i18n.changeLanguage('en');
});

/** @param {number} value */
const setGrace = (value) =>
  svc.dispatch(planner, {
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `grace|${LINE.supplierId}|${LINE.materialCode}`,
    payload: { osipParamValue: value }
  });

/** Round 1 executed at once (grace 0) and filled the week; round 2 will wait (grace 5). */
const executeRoundOne = async () => {
  // BL-481c — grace 0 before the suggestion: it applies at once.
  await setGrace(0);
  await svc.dispatch(planner, {
    transitionId: 't_poonhold_suggest',
    entity: 'poOnHoldDecision',
    payload: { ...LINE, option: 'fsSpread' }
  });
  expect(poOnHoldStore.executions()).toHaveLength(1);
  expect(poOnHoldStore.executions()[0]?.plan.placedQty).toBe(4300);
  await setGrace(5);
};

describe('PO On Hold — a round with no room left', () => {
  it('the planner’s preview says plainly that the round has no room, and no spread line says the opposite', async () => {
    await executeRoundOne();
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    const row = await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(within(row).getByTestId(`poh-suggest-send-${K}`));
    await waitFor(() => expect(poOnHoldStore.all()).toHaveLength(2));

    const preview = await screen.findByTestId(`poh-exec-preview-${K}`);
    const noRoom = within(preview).getByTestId(`poh-exec-noroom-${K}`);
    expect(noRoom).toHaveTextContent('No room left: no week can take another call-off.');
    expect(noRoom).toHaveTextContent('call-offs from earlier rounds count');
    // Nothing is placed, and the whole remainder stays on hold (10,700 = 15,000 less round 1's 4,300).
    expect(within(preview).queryByTestId(`poh-exec-calloff-${K}`)).toBeNull();
    expect(within(preview).getByTestId(`poh-exec-stays-${K}`)).toHaveTextContent('10,700');
    expect(within(preview).queryByText('Nothing would be created.')).toBeNull();
    // The screen shows the quantity leave hold after round 1: the line's open
    // PO fell by 4,300; the plan still to use is 0 (its end date has passed).
    expect(screen.getByTestId(`poh-ospo-${K}`)).toHaveTextContent('10,700');
    expect(screen.getByTestId(`poh-plan-${K}`)).toHaveTextContent('0 PCS');
    expect(screen.getByTestId(`poh-qty-${K}`)).toHaveTextContent('10,700');
    expect(screen.getByTestId(`poh-plan-note-${K}`)).toHaveTextContent(
      'Plan not yet called off up to this PO line’s end date.'
    );

    await i18n.changeLanguage('id');
    expect(await screen.findByTestId(`poh-exec-noroom-${K}`)).toHaveTextContent(
      'Tidak ada ruang tersisa: tidak ada minggu yang bisa menerima call-off lagi.'
    );
    expect(screen.getByTestId(`poh-plan-note-${K}`)).toHaveTextContent(
      'Rencana yang belum di-call-off sampai tanggal akhir baris PO ini.'
    );
    expect(screen.queryByText('Tidak ada yang akan dibuat.')).toBeNull();
  });

  it('known good: a line that still has room shows its call-offs and no "no room" line', async () => {
    await svc.dispatch(planner, {
      transitionId: 't_poonhold_suggest',
      entity: 'poOnHoldDecision',
      payload: { ...LINE, option: 'fsSpread' }
    });
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    const preview = await screen.findByTestId(`poh-exec-preview-${K}`);
    expect(within(preview).getByTestId(`poh-exec-calloff-${K}`)).toHaveTextContent('4,300');
    expect(within(preview).queryByTestId(`poh-exec-noroom-${K}`)).toBeNull();
  });

  // BL-323 — the same line, before the send: the picker says it for the option it
  // would send, and the round still runs (it informs, it does not block).
  it('the picker says "No room left" before the send, hides it for an option with room, and the send still runs', async () => {
    await executeRoundOne();
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    const row = await screen.findByTestId(`poh-row-${K}`);
    // FS + spread has no room left after round 1: the line shows before any send.
    fireEvent.click(within(row).getByTestId(`poh-option-fsSpread-${K}`));
    const line = within(row).getByTestId(`poh-presend-noroom-${K}`);
    expect(line).toHaveTextContent('No room left: no week can take another call-off.');
    expect(line).toHaveTextContent('call-offs from earlier rounds count');
    expect(poOnHoldStore.all()).toHaveLength(1);
    // FS only takes the whole remainder: picking it hides the line (known good).
    fireEvent.click(within(row).getByTestId(`poh-option-fsOnly-${K}`));
    expect(within(row).queryByTestId(`poh-presend-noroom-${K}`)).toBeNull();
    // Back to the zero-room option: the line returns, and sending still runs round 2.
    fireEvent.click(within(row).getByTestId(`poh-option-fsSpread-${K}`));
    expect(within(row).getByTestId(`poh-presend-noroom-${K}`)).toBeInTheDocument();
    fireEvent.click(within(row).getByTestId(`poh-suggest-send-${K}`));
    await waitFor(() => expect(poOnHoldStore.all()).toHaveLength(2));
    expect(poOnHoldStore.all()[1]).toMatchObject({ round: 2, suggested: 'fsSpread' });
  });

  it('a line that still has room shows no presend line for FS + spread', async () => {
    renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    const row = await screen.findByTestId(`poh-row-${K}`);
    fireEvent.click(within(row).getByTestId(`poh-option-fsSpread-${K}`));
    expect(within(row).queryByTestId(`poh-presend-noroom-${K}`)).toBeNull();
  });

  it('once the supplier has chosen FS + spread for that round, neither seat is told the remainder would be spread', async () => {
    await executeRoundOne();
    await svc.dispatch(planner, {
      transitionId: 't_poonhold_suggest',
      entity: 'poOnHoldDecision',
      payload: { ...LINE, option: 'fsSpread' }
    });
    const round2 = poOnHoldStore.all()[1];
    expect(round2).toMatchObject({ round: 2, state: 'Suggested' });
    const chosen = await svc.dispatch(SUPPLIER, {
      transitionId: 't_poonhold_choose',
      entity: 'poOnHoldDecision',
      entityId: round2?.id ?? '',
      payload: { option: 'fsSpread' }
    });
    expect(chosen.status).not.toBe('failed');

    const plannerView = renderWithProviders(<BuyerFixedStockReconcile />, {
      identity: BUYER,
      route: '/buyer/fs-reconcile'
    });
    // BL-481c — the choice on a PO On Hold row applied at once: the planner sees
    // the executed no-room round and no spread line.
    expect(await screen.findByTestId(`poh-exec-noroom-${K}`)).toBeInTheDocument();
    expect(screen.queryByText(/Spread over the next weeks/)).toBeNull();
    plannerView.unmount();

    renderWithProviders(<SupplierFixedStockReconcile />, {
      identity: SUPPLIER,
      route: '/supplier/fs-reconcile'
    });
    const supplierOutcome = await screen.findByTestId(`poh-outcome-${K}`);
    expect(supplierOutcome).not.toHaveTextContent('Spread over the next weeks');
  });
});
