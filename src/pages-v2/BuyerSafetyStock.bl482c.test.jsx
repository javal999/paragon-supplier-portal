// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) on Safety stock targets: the Material Planner records
// the event stock split in the buffers section; PTI's part raises ROP Fisik
// while the event runs, max stock does not change, and the planner sees the
// warning above max stock. Every form refusal is the command layer's predicate.
//
//   AC-1  the sample pair sup-007 × PK-PETB-8802 with the CNY window over
//         31 August 2026: 80,900 at 50% → PTI 40,450, supplier 40,450.
//   AC-2  ROP Fisik 54,450 above PTI max stock 50,000 shows the warning, and
//         the split is still saved.
//   AC-7  the form refuses < 0, > 100 and a blank reason; a Procurement-only
//         seat reads the notice, not the form.
//   AC-8  the page names the missing part; with no part available it says so
//         and the split can still be recorded.
//   AC-11 every ROP Fisik on the page is the raised figure with the text
//         "Includes 40,450 for Chinese New Year".
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { eventStockSplitStore } from '@services/data/mock/stores/eventStockSplitStore';
import { eventCalendarStore } from '@services/transitions/eventCalendarStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { ptiMaxStockStore } from '@services/data/mock/stores/ptiMaxStockStore';
import { ropOrderAuditStore } from '@services/data/mock/stores/ropOrderAuditStore';
import { eventKey } from '@services/transitions/eventCalendarRules';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import i18n from '@lib/i18n';
import BuyerSafetyStock from './BuyerSafetyStock';

const MAT = 'PK-PETB-8802';
const SUP = 'sup-007';
const svc = new MockCommandService();

/** @type {import('@services/data/types').QueryScope} */
const admin = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['admin'],
  actor: NO_PERSON
};
/** @type {import('@services/data/types').QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

const resetAll = () => {
  eventStockSplitStore.reset();
  eventCalendarStore.reset();
  osipParamStore.reset();
  ptiMaxStockStore.reset();
  ropOrderAuditStore.reset();
  sdcClock.reset();
};
beforeEach(resetAll);
afterEach(async () => {
  resetAll();
  await i18n.changeLanguage('en');
});

/** Add the CNY window 31 August – 13 September 2026 through the admin verb. */
const addCnyOverToday = () =>
  svc.dispatch(admin, {
    transitionId: 't_eventcalendar_set',
    entity: 'eventCalendar',
    entityId: eventKey('CNY', '2026-08-31'),
    payload: {
      kind: 'CNY',
      startsOn: '2026-08-31',
      endsOn: '2026-09-13',
      reason: 'CNY window over today',
      setBy: NO_PERSON
    }
  });

/** @param {number} quantity */
const enterMaxStock = (quantity) =>
  svc.dispatch(planner, {
    transitionId: 't_ptimaxstock_set',
    entity: 'ptiMaxStock',
    entityId: MAT,
    payload: { quantity, startDate: '2026-08-31', reason: 'Monthly review' }
  });

const openPanel = async (identity = BUYER) => {
  renderWithProviders(<BuyerSafetyStock />, {
    identity,
    route: `/buyer/safety-stock?material=${MAT}`
  });
  return screen.findByTestId('sst-rop-detail', {}, { timeout: 15000 });
};

/**
 * @param {{ kind?: string; pct?: string; reason?: string }} [value]
 */
const fillForm = ({ kind = 'CNY', pct = '50', reason = 'Shared festive cover' } = {}) => {
  fireEvent.change(screen.getByTestId(`sst-event-split-kind-${SUP}`), { target: { value: kind } });
  fireEvent.change(screen.getByTestId(`sst-event-split-pct-${SUP}`), { target: { value: pct } });
  fireEvent.change(screen.getByTestId(`sst-event-split-reason-${SUP}`), {
    target: { value: reason }
  });
};

describe('AC-1 / AC-11 — record 50% for CNY: ROP Fisik rises to 54,450 with the includes text', () => {
  it('before the split the page says "Not decided yet" and ROP Fisik is 14,000; after it 54,450 and "Includes 40,450 for Chinese New Year"', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    await openPanel();

    const detailCell = () => screen.getByTestId(`sst-rop-detail-${SUP}-ropFisik`);
    const ropCell = () => screen.getByTestId(`sst-rop-ropFisik-${MAT}-${SUP}`);
    const orderCell = () => screen.getByTestId(`sst-rop-ropOrder-${MAT}-${SUP}`);
    // Before the split.
    expect(detailCell()).toHaveTextContent('14,000 PCS');
    expect(ropCell()).toHaveTextContent('14,000 PCS');
    expect(screen.queryByTestId(`sst-rop-detail-${SUP}-event-stock`)).toBeNull();
    expect(screen.getByTestId(`sst-event-split-undecided-${SUP}-CNY`)).toHaveTextContent(
      'Not decided yet'
    );
    const orderBefore = orderCell().textContent;

    // Save 50% with a reason through the form.
    fillForm({ kind: 'CNY', pct: '50', reason: 'Shared festive cover' });
    expect(screen.getByTestId(`sst-event-split-save-${SUP}`)).toBeEnabled();
    fireEvent.click(screen.getByTestId(`sst-event-split-save-${SUP}`));

    await waitFor(() => expect(detailCell()).toHaveTextContent('54,450 PCS'), { timeout: 15000 });
    expect(ropCell()).toHaveTextContent('54,450 PCS');
    expect(screen.getByTestId(`sst-rop-detail-${SUP}-event-stock`)).toHaveTextContent(
      'Includes 40,450 for Chinese New Year'
    );
    expect(screen.getByTestId(`sst-rop-ropFisik-${MAT}-${SUP}-event-stock`)).toHaveTextContent(
      'Includes 40,450 for Chinese New Year'
    );
    // AC-5: ROP Order does not move.
    expect(orderCell().textContent).toBe(orderBefore);
    // AC-1: the strategic buffer 80,900 is split 40,450 / 40,450.
    const parts = screen.getByTestId(`sst-event-split-parts-${SUP}`);
    expect(parts).toHaveTextContent('80,900');
    expect(parts).toHaveTextContent('PTI 40,450');
    expect(parts).toHaveTextContent('supplier 40,450');
    // AC-8: the missing festive part is named.
    expect(screen.getByTestId(`sst-event-split-missing-${SUP}`)).toHaveTextContent(
      'Strategic, festive'
    );
    // The split record: percentage, reason, time and who.
    const status = screen.getByTestId(`sst-event-split-status-${SUP}-CNY`);
    expect(status).toHaveTextContent('50%');
    expect(status).toHaveTextContent('Shared festive cover');
    const history = screen.getByTestId(`sst-event-split-history-${SUP}`);
    expect(history).toHaveTextContent('Shared festive cover');
    expect(history).toHaveTextContent('Not attributed');
    expect(screen.getAllByTestId(`sst-event-split-history-row-${SUP}`)).toHaveLength(1);
  });

  it('Indonesian: "Termasuk 40,450 untuk Tahun Baru Imlek" and "Belum diputuskan" before saving', async () => {
    await i18n.changeLanguage('id');
    expect((await addCnyOverToday()).status).toBe('done');
    await openPanel();
    expect(screen.getByTestId(`sst-event-split-undecided-${SUP}-CNY`)).toHaveTextContent(
      'Belum diputuskan'
    );
    fillForm({ kind: 'CNY', pct: '50', reason: 'Dibagi bersama' });
    fireEvent.click(screen.getByTestId(`sst-event-split-save-${SUP}`));
    await waitFor(
      () =>
        expect(screen.getByTestId(`sst-rop-detail-${SUP}-ropFisik`)).toHaveTextContent('54.450'),
      { timeout: 15000 }
    );
    expect(screen.getByTestId(`sst-rop-detail-${SUP}-event-stock`)).toHaveTextContent(
      'Termasuk 40.450 untuk Tahun Baru Imlek'
    );
  });
});

describe('AC-2 — ROP Fisik with PTI’s part above PTI max stock warns, and the split is still saved', () => {
  it('max stock 50,000: after 50% for CNY the warning shows 54,450 against 50,000; max stock stays 50,000', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await enterMaxStock(50_000)).status).toBe('done');
    await openPanel();
    expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent('50,000 PCS');
    expect(screen.queryByTestId(`sst-event-split-warning-${SUP}`)).toBeNull();

    fillForm({ pct: '50', reason: 'Shared festive cover' });
    fireEvent.click(screen.getByTestId(`sst-event-split-save-${SUP}`));
    await waitFor(
      () =>
        expect(screen.getByTestId(`sst-rop-detail-${SUP}-ropFisik`)).toHaveTextContent('54,450'),
      { timeout: 15000 }
    );
    const warning = screen.getByTestId(`sst-event-split-warning-${SUP}`);
    expect(warning).toHaveTextContent('54,450');
    expect(warning).toHaveTextContent('50,000');
    // The split was saved and max stock did not change.
    expect(screen.getByTestId(`sst-event-split-status-${SUP}-CNY`)).toHaveTextContent('50%');
    expect(screen.getByTestId(`sst-pti-max-value-${MAT}`)).toHaveTextContent('50,000 PCS');
  });
});

describe('AC-7 — the form refuses what the command layer refuses; a Procurement-only seat reads the notice', () => {
  it('below 0, above 100 and a blank reason disable Save; 50 with a reason enables it', async () => {
    await openPanel();
    const save = () => screen.getByTestId(`sst-event-split-save-${SUP}`);
    expect(save()).toBeDisabled();
    fillForm({ pct: '-1', reason: 'Season cover' });
    expect(save()).toBeDisabled();
    expect(screen.getByTestId(`sst-event-split-invalid-${SUP}`)).toBeInTheDocument();
    fillForm({ pct: '101', reason: 'Season cover' });
    expect(save()).toBeDisabled();
    fillForm({ pct: '50', reason: '   ' });
    expect(save()).toBeDisabled();
    fillForm({ pct: '50', reason: 'Season cover' });
    expect(save()).toBeEnabled();
  });

  it('a Procurement-only seat reads the notice, not the form', async () => {
    await openPanel({ ...BUYER, businessRoles: ['procurement'] });
    expect(screen.getByTestId('handoff-event-split')).toBeInTheDocument();
    expect(screen.queryByTestId(`sst-event-split-save-${SUP}`)).toBeNull();
  });
});

describe('AC-8 — no part available: the page says so and the split can still be recorded', () => {
  it('on 31 August 2026 with no window running it says no part is available; saving 50% still records the split and adds nothing', async () => {
    await openPanel();
    expect(screen.getByTestId(`sst-event-split-nopart-${SUP}`)).toHaveTextContent(
      'No strategic buffer part is available this week'
    );
    expect(screen.getByTestId(`sst-event-split-missing-${SUP}`)).toHaveTextContent(
      'Strategic, festive'
    );
    fillForm({ pct: '50', reason: 'Decided early' });
    fireEvent.click(screen.getByTestId(`sst-event-split-save-${SUP}`));
    await waitFor(
      () =>
        expect(screen.getByTestId(`sst-event-split-status-${SUP}-CNY`)).toHaveTextContent(
          'Decided early'
        ),
      { timeout: 15000 }
    );
    expect(screen.getByTestId(`sst-rop-detail-${SUP}-ropFisik`)).toHaveTextContent('14,000 PCS');
    expect(screen.queryByTestId(`sst-rop-detail-${SUP}-event-stock`)).toBeNull();
    expect(eventStockSplitStore.all()).toHaveLength(1);
  });
});
