// ─────────────────────────────────────────────────────────────────────────────
// BL-482b (CLO-8) — the Protection buffer section on the Capacity page and the
// same figure on Safety stock targets: one row per supplier × material with
// average LTP A, average LTP B, cover weeks and the buffer; no month rows, no
// level rule, no MPQ/production quantity, no Proposed/Provisional/fallback.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { ltpInputStore } from '@services/data/mock/stores/ltpInputStore';
import { osipLevelStore } from '@services/data/mock/stores/osipLevelStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { capacityStore, inventoryAlertLedger } from '@services/data/mock/stores/inventoryHubStores';
import { eventCalendarStore } from '@services/transitions/eventCalendarStore';
import { hubWeeks } from '@services/transitions/demandAnticipationRules';
import { sdcClock } from '@services/sdc';
import { mockDataService } from '@services/data/mock/mockDataService';
import { formatNumber } from '@lib/format';
import i18n from '@lib/i18n';
import { NO_PERSON } from '@context/noPerson';
import BuyerCapacity from '../BuyerCapacity';
import BuyerSafetyStock from '../BuyerSafetyStock';
/** @import { QueryScope, SafetyStockView } from '@services/data/types' */
/** @import { OsipSupplierInput } from '@services/transitions/osipSafetyRules' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
/** @type {QueryScope} */
const planning = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
const cmd = new MockCommandService();
const MAT = 'RM-EMUL-3320';
const SUP = 'sup-010';
const KEY = `${SUP}-${MAT}`;

beforeEach(() => {
  sdcClock.reset();
  ltpInputStore.reset();
  osipLevelStore.reset();
  osipParamStore.reset();
  capacityStore.reset();
  inventoryAlertLedger.reset();
  eventCalendarStore.reset();
});

afterEach(async () => {
  ltpInputStore.reset();
  osipLevelStore.reset();
  osipParamStore.reset();
  await i18n.changeLanguage('en');
});

/** The 13 hub weeks the Safety stock read uses. */
const weeks = () => hubWeeks(sdcClock.now(), 13);

/** @param {'A' | 'B'} series @param {number} value */
const upload = async (series, value) => {
  const res = await cmd.dispatch(planning, {
    transitionId: 't_ltpinput_set',
    entity: 'ltpInput',
    entityId: `upload|${MAT}|${series}`,
    payload: {
      weeks: Object.fromEntries(weeks().map((w) => [w, value])),
      sourceFile: `${series}.csv`
    }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {string} materialCode @param {'A' | 'B'} series @param {readonly number[]} values */
const uploadSeries = async (materialCode, series, values) => {
  const res = await cmd.dispatch(planning, {
    transitionId: 't_ltpinput_set',
    entity: 'ltpInput',
    entityId: `upload|${materialCode}|${series}`,
    payload: {
      weeks: Object.fromEntries(weeks().map((w, i) => [w, values[i] ?? 0])),
      sourceFile: `${series}.csv`
    }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {number} level */
const setLevel = async (level) => {
  const res = await cmd.dispatch(planning, {
    transitionId: 't_osiplevel_set',
    entity: 'osipLevel',
    entityId: MAT,
    payload: { osipLevel: level }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {boolean} value */
const setProtectionSwitch = async (value) => {
  const res = await cmd.dispatch(planning, {
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `protectionBufferOn|${MAT}`,
    payload: { osipParamValue: value, osipParamReason: 'Planner reviewed the buffer' }
  });
  expect(res.status, res.reason).toBe('done');
};

/** @param {import('@tanstack/react-query').QueryClient} [queryClient] */
const openCapacity = (queryClient) =>
  renderWithProviders(<BuyerCapacity />, {
    identity: PLANNER,
    route: '/buyer/capacity',
    ...(queryClient ? { queryClient } : {})
  });

/** @param {import('@tanstack/react-query').QueryClient} [queryClient] */
const openSafety = (queryClient) =>
  renderWithProviders(<BuyerSafetyStock />, {
    identity: PLANNER,
    route: `/buyer/safety-stock?material=${MAT}`,
    ...(queryClient ? { queryClient } : {})
  });

describe('BL-482b · Protection buffer section on the Capacity page', () => {
  it('AC-1 · one supplier × material row with avg LTP A 100, avg LTP B 120, cover 4 and buffer 80 on both pages', async () => {
    await upload('A', 100);
    await upload('B', 120);
    const capacity = openCapacity();
    const table = await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    const heads = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(heads).toEqual([
      'Supplier',
      'Material',
      'Average LTP A',
      'Average LTP B',
      'Cover weeks',
      'Protection buffer'
    ]);
    /** @type {HTMLElement} */ (screen.getByTestId(`protection-buffer-row-${KEY}`));
    expect(screen.getByTestId(`protection-buffer-avg-a-${KEY}`)).toHaveTextContent(
      formatNumber(100)
    );
    expect(screen.getByTestId(`protection-buffer-avg-b-${KEY}`)).toHaveTextContent(
      formatNumber(120)
    );
    expect(screen.getByTestId(`protection-buffer-cover-weeks-${KEY}`)).toHaveTextContent('4');
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).toHaveTextContent('80 KG');
    expect(screen.queryByTestId(/^protection-buffer-month-/)).toBeNull();
    capacity.unmount();

    openSafety();
    await screen.findByTestId('sst-buffers', {}, { timeout: 15000 });
    expect(screen.getByTestId(`sst-buffers-${SUP}-protection`)).toHaveTextContent('80 KG');
  });

  it('AC-2 · LTP B below LTP A reads 0 on both pages, never a negative buffer', async () => {
    await upload('A', 100);
    await upload('B', 90);
    const capacity = openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).toHaveTextContent('0 KG');
    capacity.unmount();
    openSafety();
    await screen.findByTestId('sst-buffers', {}, { timeout: 15000 });
    expect(screen.getByTestId(`sst-buffers-${SUP}-protection`)).toHaveTextContent('0 KG');
  });

  it('AC-3 · no LTP B reads "Not available" on both pages, never 0', async () => {
    await upload('A', 100);
    const capacity = openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).toHaveTextContent('Not available');
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).not.toHaveTextContent('0 KG');
    capacity.unmount();
    openSafety();
    await screen.findByTestId('sst-buffers', {}, { timeout: 15000 });
    expect(screen.getByTestId(`sst-buffers-${SUP}-protection`)).toHaveTextContent('Not available');
  });

  it('AC-4 · changing cover weeks 4 → 6 on Safety stock targets shows 120 on the Capacity page', async () => {
    await upload('A', 100);
    await upload('B', 120);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } }
    });
    const safety = openSafety(client);
    await screen.findByTestId('sst-buffers', {}, { timeout: 15000 });
    expect(screen.getByTestId(`sst-buffers-${SUP}-protection`)).toHaveTextContent('80 KG');
    fireEvent.change(screen.getByTestId('sst-cover-weeks'), { target: { value: '6' } });
    fireEvent.click(screen.getByTestId('sst-cover-save'));
    await waitFor(() =>
      expect(osipParamStore.all().map((r) => [r.key, r.value])).toEqual([[`coverWeeks|${MAT}`, 6]])
    );
    await waitFor(() =>
      expect(screen.getByTestId(`sst-buffers-${SUP}-protection`)).toHaveTextContent('120 KG')
    );
    safety.unmount();

    openCapacity(client);
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    expect(screen.getByTestId(`protection-buffer-cover-weeks-${KEY}`)).toHaveTextContent('6');
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).toHaveTextContent('120 KG');
  });

  it('AC-5 · every sample supplier × material shows the same protection buffer on both pages', async () => {
    await upload('A', 100);
    await upload('B', 120);
    const capacity = openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    const capacityValues = new Map(
      [...screen.getAllByTestId(/^protection-buffer-row-/)]
        .map((row) => (row.getAttribute('data-testid') ?? '').replace('protection-buffer-row-', ''))
        .map((k) => [k, screen.getByTestId(`protection-buffer-value-${k}`).textContent])
    );
    capacity.unmount();

    const view = /** @type {SafetyStockView} */ (
      await mockDataService.procurement.getSafetyStock(PLANNER)
    );
    openSafety();
    await screen.findByTestId('sst-buffers', {}, { timeout: 15000 });
    let compared = 0;
    for (const m of view.materials) {
      fireEvent.click(screen.getByTestId(`sst-row-${m.materialCode}`));
      for (const s of /** @type {readonly OsipSupplierInput[]} */ (m.osip.suppliers)) {
        const k = `${s.supplierId}-${m.materialCode}`;
        expect(capacityValues.has(k), `Capacity has a row for ${k}`).toBe(true);
        expect(screen.getByTestId(`sst-buffers-${s.supplierId}-protection`).textContent, k).toBe(
          capacityValues.get(k)
        );
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(0);
  }, 30_000);

  it('AC-6 · at OSIP level 3 with LTP B above LTP A the Capacity page shows the buffer', async () => {
    await upload('A', 100);
    await upload('B', 120);
    await setLevel(3);
    openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).toHaveTextContent('80 KG');
  });

  it('requirement 5 · switch protection buffer off says "Switched off" the same way on both pages', async () => {
    await upload('A', 100);
    await upload('B', 120);
    await setProtectionSwitch(false);
    const capacity = openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    expect(screen.getByTestId(`protection-buffer-value-${KEY}`)).toHaveTextContent('Switched off');
    capacity.unmount();
    openSafety();
    await screen.findByTestId('sst-buffers', {}, { timeout: 15000 });
    expect(screen.getByTestId(`sst-buffers-${SUP}-protection`)).toHaveTextContent('Switched off');
  });

  it('requirement 6 · the section no longer says Proposed, Provisional, fallback, production quantity or levels 5 to 7', async () => {
    await upload('A', 100);
    await upload('B', 120);
    const view = openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    const section = screen.getByTestId('protection-buffer');
    expect(section.textContent).not.toMatch(
      /proposed|provisional|fallback|production quantity|MPQ|levels? 5|level 5|levels 5 to 7/i
    );
    view.unmount();

    await i18n.changeLanguage('id');
    openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    const idSection = screen.getByTestId('protection-buffer');
    expect(idSection.textContent).not.toMatch(
      /usulan|sementara|tampilan cadangan|kuantitas produksi|MPQ|level 5|level OSIP 5/i
    );
    expect(idSection.textContent).toContain('Protection buffer');
  });

  it('filter · the supplier filter narrows the protection buffer rows to that supplier', async () => {
    openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    expect(screen.getByTestId('protection-buffer-row-sup-010-RM-EMUL-3320')).toBeDefined();
    fireEvent.change(within(screen.getByTestId('capacity-filters')).getByLabelText('Supplier'), {
      target: { value: 'sup-007' }
    });
    const rows = screen.getAllByTestId(/^protection-buffer-row-/);
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every((row) =>
        (row.getAttribute('data-testid') ?? '').startsWith('protection-buffer-row-sup-007-')
      )
    ).toBe(true);
    expect(screen.getByTestId('protection-buffer-row-sup-007-PK-PETB-8801')).toBeDefined();
    expect(screen.queryByTestId('protection-buffer-row-sup-010-RM-EMUL-3320')).toBeNull();
  });

  it('filter · the material filter narrows the protection buffer rows to that material', async () => {
    openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    fireEvent.change(within(screen.getByTestId('capacity-filters')).getByLabelText('Material'), {
      target: { value: 'PK-PETB-8801' }
    });
    const rows = screen.getAllByTestId(/^protection-buffer-row-/);
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every((row) => (row.getAttribute('data-testid') ?? '').endsWith('-PK-PETB-8801'))
    ).toBe(true);
    expect(screen.getByTestId('protection-buffer-row-sup-007-PK-PETB-8801')).toBeDefined();
    expect(screen.getByTestId('protection-buffer-row-sup-012-PK-PETB-8801')).toBeDefined();
    expect(screen.queryByTestId('protection-buffer-row-sup-010-RM-EMUL-3320')).toBeNull();
  });

  it('lead time · two pairs with different lead times average over their own lead-time weeks', async () => {
    // RM-EMUL-3320 (sup-010) has a 3-week lead time; RM-LAURIC-7200 (sup-002) 7.
    const M3 = 'RM-EMUL-3320';
    const M7 = 'RM-LAURIC-7200';
    await uploadSeries(M3, 'A', Array(13).fill(100));
    await uploadSeries(M3, 'B', [120, 130, 140, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500]);
    await uploadSeries(M7, 'A', Array(13).fill(100));
    await uploadSeries(M7, 'B', [110, 120, 130, 140, 150, 160, 170, 999, 999, 999, 999, 999, 999]);
    openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    const k3 = `sup-010-${M3}`;
    const k7 = `sup-002-${M7}`;
    expect(screen.getByTestId(`protection-buffer-avg-a-${k3}`)).toHaveTextContent(
      formatNumber(100)
    );
    expect(screen.getByTestId(`protection-buffer-avg-b-${k3}`)).toHaveTextContent(
      formatNumber(130)
    );
    expect(screen.getByTestId(`protection-buffer-value-${k3}`)).toHaveTextContent('120 KG');
    expect(screen.getByTestId(`protection-buffer-avg-a-${k7}`)).toHaveTextContent(
      formatNumber(100)
    );
    expect(screen.getByTestId(`protection-buffer-avg-b-${k7}`)).toHaveTextContent(
      formatNumber(140)
    );
    expect(screen.getByTestId(`protection-buffer-value-${k7}`)).toHaveTextContent('160 KG');
  });

  it('average LTP A · a pair with LTP A and no LTP B shows its average LTP A, and "Not available" only for LTP B and the buffer', async () => {
    openCapacity();
    await screen.findByTestId('protection-buffer-table', {}, { timeout: 15000 });
    const k = 'sup-007-PK-PETB-8801';
    expect(screen.getByTestId(`protection-buffer-avg-a-${k}`)).toHaveTextContent(
      formatNumber(34300)
    );
    expect(screen.getByTestId(`protection-buffer-avg-a-${k}`)).not.toHaveTextContent(
      'Not available'
    );
    expect(screen.getByTestId(`protection-buffer-avg-b-${k}`)).toHaveTextContent('Not available');
    expect(screen.getByTestId(`protection-buffer-value-${k}`)).toHaveTextContent('Not available');
  });
});
