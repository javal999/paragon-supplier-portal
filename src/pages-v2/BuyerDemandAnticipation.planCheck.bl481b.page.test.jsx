// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — the Demand anticipation page: the shortage is information
// with no PR recommendation (AC-2), the 4 stages of "on their way" add up to
// the total (AC-16), and the supplier's in-production report shows with its
// date without changing the stages or the PR quantity (AC-20).
// ─────────────────────────────────────────────────────────────────────────────

import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { mockDataService } from '@services/data/mock/mockDataService';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { forecastVersionStore } from '@services/data/mock/stores/forecastHubStores';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { sdcClock } from '@services/sdc';
import { formatNumber, formatDate } from '@lib/format';
import BuyerDemandAnticipation from './BuyerDemandAnticipation';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const ROUTE = '/buyer/demand-anticipation';
/** @type {import('@services/data/types').QueryScope} */
const scope = { personaType: 'buyer', supplierId: null, businessRoles: SEEDED_SEAT_ROLES.buyer };

beforeEach(() => {
  sdcClock.reset();
  demandAnticipationStore.reset();
  forecastVersionStore.reset();
  inventoryDeclarationStore.reset();
  demandAnticipationStore.all();
});

/** @param {string} supplierId @param {string} materialCode */
const rowOf = async (supplierId, materialCode) => {
  const rows = (await mockDataService.procurement.getDemandAnticipation(scope)).items;
  const row = rows.find((r) => r.supplierId === supplierId && r.materialCode === materialCode);
  if (!row) throw new Error(`no row ${supplierId}|${materialCode}`);
  return row;
};

describe('BL-481b — the Demand anticipation page', () => {
  it('AC-2 — a shortage is shown against the plan as information; the PR recommendation stays 0 when ROP Order covers no new need', async () => {
    const key = 'sup-007-PK-PETB-8802';
    const row = await rowOf('sup-007', 'PK-PETB-8802');
    expect(row.plan.gap).toBeGreaterThan(0);
    expect(row.plan.pr).toBe(0);
    renderWithProviders(<BuyerDemandAnticipation />, { identity: PLANNER, route: ROUTE });
    const check = await screen.findByTestId(`dant-check-${key}`);
    const result = within(check).getByTestId(`dant-check-result-${key}`);
    expect(result).toHaveTextContent(`Shortage against the plan: ${formatNumber(row.plan.gap)}`);
    expect(result).not.toHaveTextContent(/PR|recommend|raise/i);
    expect(within(check).getByTestId(`dant-check-pr-${key}`)).toHaveTextContent(/^0 /);
    expect(within(check).queryByText(/Shortfall: recommend a PR/i)).toBeNull();
  });

  it('AC-16 — the 4 stages open and add up to "on their way"', async () => {
    const key = 'sup-007-PK-PETB-8801';
    const row = await rowOf('sup-007', 'PK-PETB-8801');
    const stages = row.today.incomingParts.stages;
    expect(stages.notConfirmed.qty).toBeGreaterThan(0);
    expect(stages.confirmedNotSent.qty).toBeGreaterThan(0);
    expect(stages.sent.qty).toBeGreaterThan(0);
    expect(stages.waitingQc.qty).toBeGreaterThan(0);
    expect(
      stages.notConfirmed.qty + stages.confirmedNotSent.qty + stages.sent.qty + stages.waitingQc.qty
    ).toBe(row.today.incoming);
    renderWithProviders(<BuyerDemandAnticipation />, { identity: PLANNER, route: ROUTE });
    const check = await screen.findByTestId(`dant-check-${key}`);
    expect(within(check).getByTestId(`dant-check-incoming-${key}`)).toHaveTextContent(
      formatNumber(row.today.incoming)
    );
    for (const stage of /** @type {const} */ ([
      'notConfirmed',
      'confirmedNotSent',
      'sent',
      'waitingQc'
    ])) {
      expect(within(check).getByTestId(`dant-stage-qty-${stage}-${key}`)).toHaveTextContent(
        formatNumber(stages[stage].qty)
      );
    }
    expect(within(check).getByTestId(`dant-stage-item-notConfirmed-${key}-0`)).toHaveTextContent(
      stages.notConfirmed.items[0]?.callOffNumber ?? ''
    );
    expect(within(check).getByTestId(`dant-stage-item-waitingQc-${key}-0`)).toHaveTextContent(
      stages.waitingQc.items[0]?.receiptNumber ?? ''
    );
  });

  it('AC-20 — the supplier reports 500 in production: the page shows 500 with the date; stages and PR quantity do not change', async () => {
    const key = 'sup-007-PK-PETB-8802';
    const before = await rowOf('sup-007', 'PK-PETB-8802');
    inventoryDeclarationStore.add(
      /** @type {import('@services/sdc/types').InventoryDeclaration} */ (
        /** @type {unknown} */ ({
          id: 'inv-9100',
          supplierId: 'sup-007',
          materialCode: 'PK-PETB-8802',
          declaredAt: '2026-09-01T02:00:00.000Z',
          totalQty: 1,
          uom: 'PCS',
          channel: 'portal',
          inProductionQty: 500,
          provenance: { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' }
        })
      )
    );
    const after = await rowOf('sup-007', 'PK-PETB-8802');
    expect(after.today.incoming).toBe(before.today.incoming);
    expect(after.today.pr).toBe(before.today.pr);
    expect(after.today.incomingParts).toEqual(before.today.incomingParts);
    renderWithProviders(<BuyerDemandAnticipation />, { identity: PLANNER, route: ROUTE });
    const check = await screen.findByTestId(`dant-check-${key}`);
    const inProduction = within(check).getByTestId(`dant-in-production-${key}`);
    expect(inProduction).toHaveTextContent('500');
    expect(inProduction).toHaveTextContent(formatDate('2026-09-01T02:00:00.000Z'));
    expect(within(check).getByTestId(`dant-check-pr-${key}`)).toHaveTextContent(
      formatNumber(after.today.pr)
    );
  });
});
