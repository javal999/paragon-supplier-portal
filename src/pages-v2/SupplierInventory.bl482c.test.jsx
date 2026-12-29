// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) on the supplier stock page: the supplier sees the
// event, its dates and the quantity to keep, for its own materials only.
//
//   AC-12 on 31 August 2026 the sample typhoon window (28 Sep – 12 Oct 2026)
//         has not started: with 50% for typhoon sup-007 sees 40,450 of
//         PK-PETB-8802, marked "Expected".
//   AC-11 a running event shows the quantity to keep (no Expected mark).
//   Own materials only: another supplier's split for the same material does
//         not show on sup-007's page.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { eventStockSplitStore } from '@services/data/mock/stores/eventStockSplitStore';
import { eventCalendarStore } from '@services/transitions/eventCalendarStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { ptiMaxStockStore } from '@services/data/mock/stores/ptiMaxStockStore';
import { ropOrderAuditStore } from '@services/data/mock/stores/ropOrderAuditStore';
import { eventKey } from '@services/transitions/eventCalendarRules';
import { eventStockSplitKey } from '@services/transitions/eventStockSplitRules';
import { formatDate } from '@lib/format';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import i18n from '@lib/i18n';
import SupplierInventory from './SupplierInventory';

const MAT = 'PK-PETB-8802';
const svc = new MockCommandService();
const ROUTE = '/supplier/inventory';

/** @type {import('@services/data/types').QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
/** @type {import('@services/data/types').QueryScope} */
const admin = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['admin'],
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

/**
 * @param {'CNY' | 'Typhoon' | 'Ramadan'} kind
 * @param {number} pct
 * @param {string} [supplierId]
 * @param {string} [materialCode]
 */
const setSplit = (kind, pct, supplierId = 'sup-007', materialCode = MAT) =>
  svc.dispatch(planner, {
    transitionId: 't_eventstocksplit_set',
    entity: 'eventStockSplit',
    entityId: eventStockSplitKey(kind, supplierId, materialCode),
    payload: { pct, reason: 'Season cover agreed' }
  });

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

const openPage = async () => {
  renderWithProviders(<SupplierInventory />, { identity: SUPPLIER, route: ROUTE });
  return screen.findByTestId(`sup-stock-row-${MAT}`, {}, { timeout: 15000 });
};

describe('AC-12 — on 31 August 2026 sup-007 sees the typhoon event, its dates and 40,450 Expected', () => {
  it('shows the event, 28 Sep to 12 Oct 2026, 40,450 of PK-PETB-8802 marked "Expected"', async () => {
    expect((await setSplit('Typhoon', 50)).status).toBe('done');
    await openPage();
    const item = await screen.findByTestId(
      `sup-event-stock-${MAT}-Typhoon`,
      {},
      { timeout: 15000 }
    );
    expect(item).toHaveTextContent('Typhoon');
    expect(item).toHaveTextContent(formatDate('2026-09-28'));
    expect(item).toHaveTextContent(formatDate('2026-10-12'));
    expect(item).toHaveTextContent('40,450');
    expect(item).toHaveTextContent('Expected');
    expect(item).toHaveTextContent('PTI keeps 50%');
    // And the event is upcoming, not running.
    expect(screen.getByTestId('sup-event-stock')).toHaveTextContent('Event stock to keep');
  });

  it('Indonesian: "Diperkirakan" marks the same quantity', async () => {
    await i18n.changeLanguage('id');
    expect((await setSplit('Typhoon', 50)).status).toBe('done');
    await openPage();
    const item = await screen.findByTestId(
      `sup-event-stock-${MAT}-Typhoon`,
      {},
      { timeout: 15000 }
    );
    expect(item).toHaveTextContent('Diperkirakan');
    expect(item).toHaveTextContent('40.450');
  });
});

describe('BL-482c — the supplier sees its own materials only', () => {
  it('another supplier’s split for the same material (sup-012 × PK-PETB-8801) does not show on sup-007’s page', async () => {
    expect((await setSplit('Typhoon', 50, 'sup-012', 'PK-PETB-8801')).status).toBe('done');
    await openPage();
    expect(screen.queryByTestId('sup-event-stock')).toBeNull();
  });

  it('a split for sup-007 on PK-PETB-8801 shows that material only, not the sup-012 split on PK-PETB-8802', async () => {
    expect((await setSplit('Typhoon', 50, 'sup-007', 'PK-PETB-8801')).status).toBe('done');
    expect((await setSplit('Typhoon', 50, 'sup-012', MAT)).status).toBe('done');
    await openPage();
    expect(
      await screen.findByTestId('sup-event-stock-PK-PETB-8801-Typhoon', {}, { timeout: 15000 })
    ).toBeInTheDocument();
    expect(screen.queryByTestId(`sup-event-stock-${MAT}-Typhoon`)).toBeNull();
  });
});

describe('AC-11 — a running event shows the quantity to keep without the Expected mark', () => {
  it('with the CNY window over today the CNY item is shown as running, 40,450 and no "Expected"', async () => {
    expect((await addCnyOverToday()).status).toBe('done');
    expect((await setSplit('CNY', 50)).status).toBe('done');
    await openPage();
    const item = await screen.findByTestId(`sup-event-stock-${MAT}-CNY`, {}, { timeout: 15000 });
    expect(item).toHaveTextContent(formatDate('2026-08-31'));
    expect(item).toHaveTextContent(formatDate('2026-09-13'));
    expect(item).toHaveTextContent('40,450');
    expect(item).not.toHaveTextContent('Expected');
  });
});
