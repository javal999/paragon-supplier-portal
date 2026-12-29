// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — the read model on the sample data: the open PO from the
// records (AC-15, AC-23 to AC-27), the process order (AC-24, AC-25), in
// production as information (AC-20) and nothing sent to SAP (AC-8).
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sdcClock } from '../../sdc';
import { commandAuditSink } from './MockCommandService';
import { demandAnticipationStore } from './stores/demandAnticipationStore';
import { forecastVersionStore } from './stores/forecastHubStores';
import { inventoryDeclarationStore } from './stores/inventoryDeclarationStore';
import { ltpInputStore } from './stores/ltpInputStore';
import { osipParamStore } from './stores/osipParamStore';
import { feedstockConfirmationStore } from './stores/feedstockConfirmationStore';
import { purchaseRequisitionStore } from './stores/purchaseRequisitionStore';
import { allDemandAnticipation, demandAnticipationToPublish } from './demandAnticipationReadModel';
import { whatIfLiveInputs } from './whatIfSandboxReadModel';
import { systemRopFigures } from './osipRopReadModel';
import { seedWalkthroughSstp } from './walkthroughSstpSeed';
import { rollingDaFigure } from '../../transitions/demandAnticipationRules';
import { runWhatIf } from '../../transitions/whatIfSandboxRules';
/** @import { DemandAnticipationRow } from '../../transitions/demandAnticipationRules' */

const SUP = 'sup-007';
const PETB = 'PK-PETB-8802';

beforeEach(() => {
  sdcClock.reset();
  demandAnticipationStore.reset();
  forecastVersionStore.reset();
  inventoryDeclarationStore.reset();
  ltpInputStore.reset();
  osipParamStore.reset();
  feedstockConfirmationStore.reset();
  commandAuditSink.clear();
  // The seed is computed at the first read.
  demandAnticipationStore.all();
});
afterEach(() => sdcClock.reset());

/** @param {string} supplierId @param {string} materialCode */
const rowOf = (supplierId, materialCode) => {
  const row = allDemandAnticipation().find(
    (r) => r.supplierId === supplierId && r.materialCode === materialCode
  );
  if (!row) throw new Error(`no row ${supplierId}|${materialCode}`);
  return /** @type {DemandAnticipationRow} */ (row);
};

/** @param {string} materialCode @param {number} [processOrder] */
const figureWith = (materialCode, processOrder) => {
  const f = demandAnticipationToPublish([], sdcClock.now()).figures.find(
    (x) => x.materialCode === materialCode
  );
  if (!f) throw new Error(`no figure ${materialCode}`);
  return rollingDaFigure(processOrder === undefined ? f.inputs : { ...f.inputs, processOrder });
};

describe('BL-481b — the sample data on the hub clock (31 August 2026)', () => {
  it('AC-23 — sup-007 × PK-PETB-8802: ROP Order 83,900, stock 55,000, open PO 38,000, none on its way, PR 0; process order marked not available', () => {
    const row = rowOf(SUP, PETB);
    expect(row.today.ropOrder).toBe(83_900);
    expect(row.today.safetyOrder).toBe(3_000);
    expect(row.today.soh).toBe(55_000);
    expect(row.today.ospo).toBe(38_000);
    expect(row.today.incoming).toBe(0);
    expect(row.today.pr).toBe(0);
    expect(row.today.prRecommendation).toBe(0);
    expect(row.today.processOrder).toBe(0);
    expect(row.today.flags).toContain('PROCESS_ORDER_NOT_AVAILABLE');
  });

  it('AC-24 — with a process order of 42,400: ROP Order 80,000 and PR 29,400; Totals stay 83,900', () => {
    const f = figureWith(PETB, 42_400);
    expect(f.ropOrder).toBe(80_000);
    expect(f.cycleStock).toBe(77_000);
    expect(f.safetyOrder).toBe(3_000);
    expect(f.pr).toBe(29_400);
    expect(f.totalDa).toBe(83_900);
    // The What-if sandbox with the same process order typed.
    const live = whatIfLiveInputs(SUP, PETB);
    if (!live) throw new Error('no live inputs');
    expect(live.processOrder).toBeNull();
    expect(live.ospoStart).toBe(38_000);
    const run = runWhatIf({ ...live, processOrder: 42_400 });
    expect(run.da?.ropOrder).toBe(80_000);
    expect(run.prNeed).toBe(29_400);
  });

  it('AC-25 — with a process order of 23,488: ROP Order stays 80,000 and PR 10,488', () => {
    const f = figureWith(PETB, 23_488);
    expect(f.ropOrder).toBe(80_000);
    expect(f.pr).toBe(10_488);
  });

  it('AC-26 — ROP Fisik stays 14,000 and total DA stays 83,900 with or without a process order', () => {
    expect(systemRopFigures().get(`${SUP}|${PETB}`)?.ropFisik.value).toBe(14_000);
    expect(rowOf(SUP, PETB).today.totalDa).toBe(83_900);
    expect(figureWith(PETB, 42_400).totalDa).toBe(83_900);
    expect(figureWith(PETB, 23_488).totalDa).toBe(83_900);
  });

  it('AC-20 — a supplier report of 500 in production shows with its date; stages and PR do not change', () => {
    const before = rowOf(SUP, PETB).today;
    inventoryDeclarationStore.add(
      /** @type {import('../../sdc/types').InventoryDeclaration} */ (
        /** @type {unknown} */ ({
          id: 'inv-9100',
          supplierId: SUP,
          materialCode: PETB,
          declaredAt: '2026-09-01T02:00:00.000Z',
          totalQty: 1,
          uom: 'PCS',
          channel: 'portal',
          inProductionQty: 500,
          provenance: { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' }
        })
      )
    );
    const after = rowOf(SUP, PETB);
    expect(after.inProduction).toEqual({ qty: 500, reportedAt: '2026-09-01T02:00:00.000Z' });
    expect(after.today.pr).toBe(before.pr);
    expect(after.today.incoming).toBe(before.incoming);
    expect(after.today.incomingParts).toEqual(before.incomingParts);
  });

  it('AC-8 — reading the plan sends nothing to SAP and creates no PR', () => {
    const prs = JSON.stringify(purchaseRequisitionStore.all());
    allDemandAnticipation();
    demandAnticipationToPublish([], sdcClock.now());
    runWhatIf(
      /** @type {NonNullable<ReturnType<typeof whatIfLiveInputs>>} */ (whatIfLiveInputs(SUP, PETB))
    );
    expect(JSON.stringify(purchaseRequisitionStore.all())).toBe(prs);
    expect(commandAuditSink.all()).toEqual([]);
  });
});

describe('BL-481b — the sample data on 7 September 2026', () => {
  it('AC-15 — sup-007 × PK-PETB-8802: open PO 38,000, PR 0 (not 33,100) and the shortage is shown, not −11,100', () => {
    sdcClock.set('2026-09-07T03:00:00.000Z');
    const row = rowOf(SUP, PETB);
    expect(row.today.ospo).toBe(38_000);
    expect(row.today.pr).toBe(0);
    expect(row.today.prRecommendation).toBe(0);
    expect(row.today.gap).toBe(39_000);
    expect(row.today.gap).not.toBe(-11_100);
  });
});

describe('BL-481b — material 2000028400 (AC-27)', () => {
  it('AC-27 — process order 23,488 gives ROP Order 156,955 (129,644 + 27,311) and 180,443 with it; without, 146,891; before the seed, 146,911', async () => {
    const before = figureWith('2000028400');
    expect(before.ropOrder).toBe(146_911);
    await seedWalkthroughSstp();
    const without = figureWith('2000028400');
    expect(without.ropOrder).toBe(146_891);
    const withPo = figureWith('2000028400', 23_488);
    expect(withPo.cycleStock).toBe(129_644);
    expect(withPo.safetyOrder).toBe(27_311);
    expect(withPo.ropOrder).toBe(156_955);
    expect(withPo.ropOrder + 23_488).toBe(180_443);
  });
});
