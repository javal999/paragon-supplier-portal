// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — the default need date on the screens: four ways to create a call-off
// give the date from ROP Fisik for the same material on the same day, What to
// order gives the same date when it is later than its row's Monday (CLO-1
// BR-02), and the form names a missing figure.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { mockDataService } from '@services/data/mock/mockDataService';
import { applyPtiStockRefresh } from '@services/data/mock/MockCommandService';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { callOffTriggerStore } from '@services/data/mock/stores/callOffTriggerStore';
import { ptiStockStore } from '@services/data/mock/stores/ptiStockStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { supplyGapRows } from '@services/transitions/supplyBelowDemandRules';
import { sdcClock } from '@services/sdc/clock';
import BuyerCallOffs from '../BuyerCallOffs';
import BuyerOrderPlan from '../BuyerOrderPlan';
import NewCallOffPanel from '../BuyerCallOffs/components/NewCallOffPanel';
import { needDateBasisText } from './needDateDefaults';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const SUP = 'sup-002';
const MAT = 'RM-STEAR-7300';
const DAY = '2026-09-14T03:00:00.000Z';
const EXPECTED = '2026-09-16';

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

const openAllCallOffs = async () => {
  fireEvent.click(await screen.findByRole('tab', { name: i18n.t('co.tab.all') }));
};

beforeEach(() => {
  sdcClock.set(DAY);
  callOffStore.reset();
  callOffTriggerStore.reset();
  ptiStockStore.reset();
  purchaseOrderStore.reset();
  // BL-475 — PO-2025-00116 is a one-delivery PO in the sample data; this walk
  // keeps it on the call-off route (mrp) so its line still offers New call-off
  // and the draft mechanics are unchanged.
  purchaseOrderStore.update('po-016', (p) => ({ ...p, documentType: 'mrp' }));
});
afterEach(async () => {
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

describe('BL-460 · the default need date on the screens', () => {
  it('AC-4 · automatic draft, What to order, Stock simulation, manual form and series give the same default date when the ROP Fisik date is after the row’s Monday', async () => {
    // 1 · automatic draft at ROP Fisik
    applyPtiStockRefresh([{ materialCode: MAT, plant: 'J6', ptiSoh: 900 }]);
    const auto = callOffStore.all().find((c) => c.origin === 'ropFisik' && c.materialCode === MAT);
    expect(auto?.needDate).toBe(EXPECTED);
    callOffStore.reset();

    // 2 · What to order — the below-demand-anticipation draft
    /** @type {import('@services/data/types').QueryScope} */
    const scope = {
      personaType: 'buyer',
      supplierId: null,
      businessRoles: SEEDED_SEAT_ROLES.buyer
    };
    const gaps = supplyGapRows(
      (await mockDataService.procurement.getDemandAnticipation(scope)).items
    );
    const gap = gaps.find((g) => g.supplierId === SUP && g.materialCode === MAT);
    expect(gap).toBeDefined();
    const proposal = gap?.proposal.callOffs[0];
    expect(proposal).toBeDefined();
    const key = `${SUP}-${MAT}-${gap?.week}`;
    const whatToOrder = renderWithProviders(<BuyerOrderPlan />, {
      identity: PLANNER,
      route: '/buyer/order-plan'
    });
    const section = await screen.findByTestId('op-below-demand', {}, { timeout: 5000 });
    const toggle = screen.queryByTestId('op-below-demand-toggle');
    if (toggle) fireEvent.click(toggle);
    fireEvent.click(
      await within(section).findByTestId(
        `op-gap-draft-${key}-${proposal?.poNumber}`,
        {},
        { timeout: 5000 }
      )
    );
    await waitFor(() =>
      expect(
        callOffStore
          .all()
          .some(
            (c) =>
              c.poLineId === proposal?.lineId &&
              c.quantity === proposal?.qty &&
              c.status === 'Draft'
          )
      ).toBe(true)
    );
    const gapDraft = callOffStore
      .all()
      .find((c) => c.poLineId === proposal?.lineId && c.quantity === proposal?.qty);
    expect(gapDraft?.needDate).toBe(EXPECTED);
    whatToOrder.unmount();
    callOffStore.reset();

    // 3 · Stock simulation deep-link opens the form with the same default
    const sim = renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: `/buyer/call-offs?newFor=${SUP}&material=${MAT}`
    });
    await waitFor(() =>
      expect(panel().getByLabelText(i18n.t('co.field.needDate'))).toHaveValue(EXPECTED)
    );
    sim.unmount();

    // 4 · manual form on the same material
    const manual = renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    await openAllCallOffs();
    const line = await screen.findByTestId('calloff-umbrella-po-016-li-016a');
    fireEvent.click(within(line).getByRole('button', { name: i18n.t('co.action.new') }));
    expect(panel().getByLabelText(i18n.t('co.field.needDate'))).toHaveValue(EXPECTED);
    manual.unmount();

    // 5 · first date of a series
    const series = renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    await openAllCallOffs();
    const line2 = await screen.findByTestId('calloff-umbrella-po-016-li-016a');
    fireEvent.click(within(line2).getByRole('button', { name: i18n.t('co.action.series') }));
    expect(panel().getByLabelText(i18n.t('co.series.firstDate'))).toHaveValue(EXPECTED);
    series.unmount();
  }, 20000);

  it('AC-5 · a material without f leaves the date empty, names the replenishment cycle, and still lets the planner type and release', async () => {
    const info = {
      needDate: '',
      reachDate: null,
      atOrBelow: false,
      fDays: null,
      missingSoh: false,
      missingRopFisik: false,
      missingF: true,
      noDemand: false
    };
    expect(needDateBasisText(i18n.t, info)).toMatch(/replenishment cycle/i);
    await i18n.changeLanguage('id');
    expect(needDateBasisText(i18n.t, info)).toMatch(/siklus pengisian/i);
    await i18n.changeLanguage('en');

    const onRelease = vi.fn();
    /**
     * @param {{ info: typeof info; onRelease: (result: { needDate: string; verb: string }) => void }} props
     */
    const Harness = ({ info: i, onRelease: release }) => {
      const [form, setForm] = useState(
        /** @type {import('../BuyerCallOffs/utils').CallOffForm} */ ({
          quantity: '100',
          needDate: i.needDate,
          type: 'forecast',
          reason: '',
          comment: '',
          lines: null
        })
      );
      const panelLine = {
        po: { id: 'po-test', poNumber: 'PO-TEST', supplierId: SUP },
        line: {
          id: 'li-test',
          materialCode: MAT,
          description: 'Test material',
          quantity: 1000,
          uom: 'KG',
          unitPrice: 1,
          confirmedQty: 0
        },
        remaining: {
          basis: /** @type {'quantity'} */ ('quantity'),
          remainingQty: 1000,
          remainingValue: 1000
        }
      };
      return (
        <NewCallOffPanel
          panel={{ kind: 'new', poId: 'po-test', lineId: 'li-test' }}
          panelLine={/** @type {any} */ (panelLine)}
          onClose={() => {}}
          planHeld
          busy={false}
          form={form}
          setForm={setForm}
          series={{ total: '', perCallOff: '', cadence: 'weekly', firstDate: '' }}
          setSeries={() => {}}
          seriesRows={[]}
          setSeriesRows={() => {}}
          today="2026-09-14"
          previewSeries={() => {}}
          createSeries={async () => {}}
          createOne={(verb) => release({ needDate: form.needDate, verb })}
          allocation={{
            lines: [
              {
                poId: 'po-test',
                poNumber: 'PO-TEST',
                poLineId: 'li-test',
                materialCode: MAT,
                quantity: 100
              }
            ],
            covered: 100,
            missing: 0
          }}
          daPlan={null}
          needDateInfo={i}
        />
      );
    };
    renderWithProviders(<Harness info={info} onRelease={/** @type {any} */ (onRelease)} />, {
      identity: BUYER
    });
    const dateField = screen.getByLabelText(i18n.t('co.field.needDate'));
    expect(dateField).toHaveValue('');
    expect(screen.getByTestId('calloff-need-date-basis')).toHaveTextContent(/replenishment cycle/i);
    fireEvent.change(dateField, { target: { value: '2026-10-01' } });
    expect(dateField).toHaveValue('2026-10-01');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('co.new.release') }));
    expect(onRelease).toHaveBeenCalledWith({ needDate: '2026-10-01', verb: 'release' });
  });

  it('AC-6 · zero demand above ROP Fisik leaves the date empty with an explanation', () => {
    const info = {
      needDate: '',
      reachDate: null,
      atOrBelow: false,
      fDays: 2,
      missingSoh: false,
      missingRopFisik: false,
      missingF: false,
      noDemand: true
    };
    expect(needDateBasisText(i18n.t, info)).toMatch(/daily demand is zero/i);
  });
});
