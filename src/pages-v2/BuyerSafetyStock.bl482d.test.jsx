// ─────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) on Safety stock targets: the Material Planner enters
// PTI's max stock per material, with a start date and a reason; every reader
// shows the one value in force; until one is entered the calculated value is
// marked "Calculated, not yet set"; a value below ROP Fisik + 1 minimum
// delivery shows a warning and is still saved; the history lists every change.
//
//   AC-5  the warning below ROP Fisik + 1 minimum delivery
//   AC-6  the calculated value, marked, for the sample materials
//   AC-7  the form refuses negative, part of a unit, empty reason, missing date;
//         a seat without the planner's atom gets the notice, not the form
//   AC-8  the history: old value, new value, start date, reason, time and who
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { ptiMaxStockStore } from '@services/data/mock/stores/ptiMaxStockStore';
import { sdcClock } from '@services/sdc';
import i18n from '@lib/i18n';
import BuyerSafetyStock from './BuyerSafetyStock';

const MAT = 'PK-PETB-8801';

const resetAll = () => {
  ptiMaxStockStore.reset();
  sdcClock.reset();
};
beforeEach(resetAll);
afterEach(async () => {
  resetAll();
  await i18n.changeLanguage('en');
});

const openPanel = async () => {
  renderWithProviders(<BuyerSafetyStock />, {
    identity: BUYER,
    route: `/buyer/safety-stock?material=${MAT}`
  });
  return screen.findByTestId('sst-rop-detail', {}, { timeout: 15000 });
};

/**
 * @param {{ quantity?: string; startDate?: string; reason?: string }} value
 */
const fillForm = ({ quantity = '5000', startDate = '2026-08-31', reason = 'Monthly check' }) => {
  fireEvent.change(screen.getByTestId(`sst-pti-max-input-${MAT}`), { target: { value: quantity } });
  fireEvent.change(screen.getByTestId(`sst-pti-max-start-${MAT}`), {
    target: { value: startDate }
  });
  fireEvent.change(screen.getByTestId(`sst-pti-max-reason-${MAT}`), {
    target: { value: reason }
  });
};

describe('AC-6 — no value entered: the calculated value, marked "Calculated, not yet set"', () => {
  it.each([
    ['en', 'Calculated, not yet set', '41,800 PCS'],
    ['id', 'Dihitung, belum ditetapkan', '41.800 PCS']
  ])(
    '%s: the panel and the ROP-level view show 41,800 PCS and the mark "%s"',
    async (lang, mark, qty) => {
      await i18n.changeLanguage(lang);
      await openPanel();
      expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent(qty);
      expect(screen.getByTestId(`sst-pti-max-source-${MAT}`)).toHaveTextContent(mark);
      await waitFor(
        () => expect(screen.getByTestId(`sst-rop-level-max-${MAT}`)).toHaveTextContent(qty),
        { timeout: 15000 }
      );
      expect(screen.getByTestId(`sst-rop-level-max-source-${MAT}`)).toHaveTextContent(mark);
    }
  );
});

describe('AC-7 — the form refuses what the command layer refuses', () => {
  it('a negative number, a part of a unit, an empty reason and a missing start date disable Save', async () => {
    await openPanel();
    const save = () => screen.getByTestId(`sst-pti-max-save-${MAT}`);
    expect(save()).toBeDisabled();
    fillForm({ quantity: '-5' });
    expect(save()).toBeDisabled();
    expect(screen.getByTestId(`sst-pti-max-invalid-${MAT}`)).toBeInTheDocument();
    fillForm({ quantity: '12.5' });
    expect(save()).toBeDisabled();
    fillForm({ quantity: '5000', reason: '   ' });
    expect(save()).toBeDisabled();
    fillForm({ quantity: '5000', reason: 'Monthly check', startDate: '' });
    expect(save()).toBeDisabled();
    fillForm({ quantity: '5000', reason: 'Monthly check', startDate: '2026-08-31' });
    expect(save()).toBeEnabled();
  });

  it('a Procurement-only seat reads the notice, not the form', async () => {
    renderWithProviders(<BuyerSafetyStock />, {
      identity: { ...BUYER, businessRoles: ['procurement'] },
      route: `/buyer/safety-stock?material=${MAT}`
    });
    await screen.findByTestId('sst-rop-detail', {}, { timeout: 15000 });
    expect(screen.getByTestId('handoff-pti-max')).toBeInTheDocument();
    expect(screen.queryByTestId(`sst-pti-max-save-${MAT}`)).toBeNull();
  });
});

describe('AC-5 / AC-8 — enter 5,000 with today’s start date: saved, it counts, warns and is on record', () => {
  it('saves the value, shows the warning below 39,600, and lists the history', async () => {
    await openPanel();
    expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent('41,800 PCS');
    fillForm({ quantity: '5000', startDate: '2026-08-31', reason: 'Monthly check' });
    fireEvent.click(screen.getByTestId(`sst-pti-max-save-${MAT}`));

    await waitFor(
      () => expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent('5,000 PCS'),
      { timeout: 15000 }
    );
    expect(screen.queryByTestId(`sst-pti-max-source-${MAT}`)).toBeNull();
    // AC-5: below ROP Fisik 32,000 + 1 minimum delivery 7,600 = 39,600.
    expect(screen.getByTestId(`sst-pti-max-warning-${MAT}`)).toHaveTextContent('39,600');
    // AC-8: old value, new value, start date, reason, time and who.
    const history = screen.getByTestId(`sst-pti-max-history-${MAT}`);
    expect(history).toHaveTextContent('5,000');
    expect(history).toHaveTextContent('31 Aug 2026');
    expect(history).toHaveTextContent('Monthly check');
    expect(history).toHaveTextContent('Not attributed');
    expect(screen.getAllByTestId('sst-pti-max-history-row')).toHaveLength(1);
  });

  it('a second entry on the same start date counts (the later entry wins) and clears the warning above 39,600', async () => {
    await openPanel();
    fillForm({ quantity: '5000', startDate: '2026-08-31', reason: 'Monthly check' });
    fireEvent.click(screen.getByTestId(`sst-pti-max-save-${MAT}`));
    await waitFor(
      () => expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent('5,000 PCS'),
      { timeout: 15000 }
    );
    fillForm({ quantity: '40000', startDate: '2026-08-31', reason: 'Raised after review' });
    fireEvent.click(screen.getByTestId(`sst-pti-max-save-${MAT}`));
    await waitFor(
      () => expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent('40,000 PCS'),
      { timeout: 15000 }
    );
    expect(screen.queryByTestId(`sst-pti-max-warning-${MAT}`)).toBeNull();
    expect(screen.getAllByTestId('sst-pti-max-history-row')).toHaveLength(2);
  });
});
