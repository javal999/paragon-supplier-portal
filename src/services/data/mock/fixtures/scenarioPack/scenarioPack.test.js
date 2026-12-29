// ────────────────────────────────────────────────────────────────────────────
// SCENARIO DATA PACK — the registry covers S1 to S9, and the two sample-backed
// scenarios re-derive their golden figures at the pack's December 2026 week.
//
// The figures are not typed into a page: every one is read from
// `allDemandAnticipationWithSupply(SCENARIO_AS_OF)`, the same read the Demand
// anticipation page uses. A change to the sample data or a rule fails this
// test and moves the registry in the same commit.
// ────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { allDemandAnticipationWithSupply } from '@services/data/mock/supplyBelowDemandReadModel';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { inboundAcknowledgmentStore } from '@services/data/mock/stores/inboundAcknowledgmentStore';
import { PTI_STOCK } from '@services/data/mock/fixtures/inventoryHub';
import {
  CALL_OFF_TRIGGER_RULES,
  sohCheck,
  triggerStep
} from '@services/transitions/callOffTriggerRules';
import { OSIP_RULES, fisikDemand, maxStock } from '@services/transitions/osipRules';
import {
  DEMAND_PRESET_RULES,
  DEMAND_PRESETS,
  demandPresetLtp,
  ppt7Inputs,
  runWhatIf,
  WHAT_IF_RULES
} from '@services/transitions/whatIfSandboxRules';
import {
  pipoSwitchIndex,
  pipoWeeks,
  splitPipoLtp
} from '@services/transitions/pipoTransitionRules';
import golden from '../../../../transitions/__fixtures__/osipGolden.json';
import { TERM_LABEL_GLOSSARY } from '@lib/glossary/termLabels.glossary';
import { SCENARIO_AS_OF, SCENARIO_META, SCENARIO_REGISTRY } from './index';
import { SCENARIO_S2_SHARED } from './s2';
import { SCENARIO_S3_SHARED } from './s3';

const EXPECTED_IDS = [
  'SCN-S1',
  'SCN-S2',
  'SCN-S3',
  'SCN-S4',
  'SCN-S5',
  'SCN-S6',
  'SCN-S7',
  'SCN-S8',
  'SCN-S9'
];

/** @param {string} id */
const byId = (id) => {
  const entry = SCENARIO_REGISTRY.find((s) => s.id === id);
  if (!entry) throw new Error(`scenario ${id} is not in the registry`);
  return entry;
};

const rowsAtPackWeek = () => allDemandAnticipationWithSupply(SCENARIO_AS_OF);

/**
 * @param {readonly import('@services/transitions/supplyBelowDemandRules').DemandAnticipationSupplyRow[]} rows
 * @param {string} supplierId
 * @param {string} materialCode
 */
const pair = (rows, supplierId, materialCode) => {
  const row = rows.find((r) => r.supplierId === supplierId && r.materialCode === materialCode);
  if (!row) throw new Error(`no row for ${supplierId} × ${materialCode}`);
  return row;
};

describe('scenario pack registry', () => {
  it('covers S1 to S9 once, each at the December 2026 Monday', () => {
    expect(SCENARIO_REGISTRY.map((s) => s.id)).toEqual(EXPECTED_IDS);
    for (const scenario of SCENARIO_REGISTRY) {
      expect(scenario.asOf).toBe(SCENARIO_AS_OF);
      expect(scenario.asOf.slice(0, 10)).toBe('2026-12-07');
      expect(new Date(scenario.asOf).getUTCDay()).toBe(1);
      expect(SCENARIO_META[scenario.id]).toMatchObject({
        asOf: scenario.asOf,
        status: scenario.status,
        seededBy: scenario.seededBy
      });
    }
  });

  it('S1: one supplier, two codes, and the total is the sum of the two figures', () => {
    const s1 = byId('SCN-S1');
    const rows = rowsAtPackWeek().filter(
      (r) => s1.supplierIds.includes(r.supplierId) && s1.materialCodes.includes(r.materialCode)
    );
    expect(rows.map((r) => r.materialCode).sort()).toEqual([...s1.materialCodes].sort());
    expect(rows.every((r) => r.planningWeek === s1.expected.planningWeek)).toBe(true);
    const firstWeek = s1.expected.firstWeek ?? {};
    for (const code of s1.materialCodes) {
      expect(pair(rows, 'sup-007', code).weeks[0]?.qty).toBe(firstWeek[code]);
    }
    const total = rows.reduce((sum, r) => sum + (r.weeks[0]?.qty ?? 0), 0);
    expect(total).toBe(s1.expected.supplierTotalFirstWeek);
  });

  it('S2: one material, two suppliers, and the shares add to 1', () => {
    const s2 = byId('SCN-S2');
    const rows = rowsAtPackWeek().filter((r) => s2.materialCodes.includes(r.materialCode));
    expect(rows.map((r) => r.supplierId).sort()).toEqual([...s2.supplierIds].sort());
    const shares = rows.map((r) => r.share ?? 0);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 6);
    const firstWeek = s2.expected.firstWeek ?? {};
    for (const supplierId of s2.supplierIds) {
      expect(pair(rows, supplierId, s2.materialCodes[0]).weeks[0]?.qty).toBe(firstWeek[supplierId]);
    }
  });

  it('S5: the December SSTP read carries the planning week to W01', () => {
    const s5 = byId('SCN-S5');
    const row = pair(rowsAtPackWeek(), 'sup-007', '2000028400');
    expect(s5.seededBy).toBe('sample');
    expect(row.planningWeek).toBe(s5.expected.planningWeek);
    expect(row.plan?.totalDa).toBe(s5.expected.totalDa);
    expect(row.plan?.ospo).toBe(s5.expected.ospo);
    expect(row.plan?.gap).toBe(s5.expected.gap);
    expect(row.plan?.absorbedLastWeek).toBe(s5.expected.absorbedLastWeek);
    expect(row.plan?.unabsorbed).toBe(s5.expected.unabsorbed);
    expect(row.plan?.carry).toMatchObject(s5.expected.carry ?? {});
    for (const [week, qty] of Object.entries(s5.expected.firstWeeks ?? {})) {
      expect(row.weeks.find((w) => w.week === week)?.qty).toBe(qty);
    }
    for (const expected of s5.expected.supplyWeeks ?? []) {
      expect(row.weeks.find((w) => w.week === expected.week)).toMatchObject({
        openSupply: expected.openSupply,
        carriedIn: expected.carriedIn,
        gap: expected.gap
      });
    }
  });

  it('S5: the December call-offs, ASNs, GR and inbound acknowledgment are seeded', () => {
    const offs = callOffStore.all().filter((c) => c.id.startsWith('co-s5'));
    expect(offs.map((c) => [c.callOffNumber, c.quantity, c.needDate])).toEqual([
      ['CO-2026-0052', 30_096, '2026-12-10'],
      ['CO-2026-0053', 30_096, '2026-12-17'],
      ['CO-2026-0054', 30_096, '2026-12-24']
    ]);
    const asns = asnStore.all().filter((a) => a.asnNumber.startsWith('ASN-2026-0192'));
    expect(asns.map((a) => [a.asnNumber, a.status, a.callOffId])).toEqual([
      ['ASN-2026-01920', 'Delivered', 'co-s5-1'],
      ['ASN-2026-01921', 'In Transit', 'co-s5-2']
    ]);
    expect(goodsReceiptStore.all().find((g) => g.grNumber === 'GR-2026-1920')).toMatchObject({
      asnNumber: 'ASN-2026-01920',
      status: 'Posted to SAP',
      receivedDate: '2026-12-10'
    });
    expect(inboundAcknowledgmentStore.get('ASN-2026-01920')).toMatchObject({
      supplierId: 'sup-007',
      seatRoles: ['expeditor'],
      acknowledgedAt: '2026-12-10T02:00:00.000Z'
    });
  });
});

describe('scenario S5 trigger and re-arm', () => {
  const ropFisik = 25_428;
  /** @type {readonly import('@services/transitions/callOffTriggerRules').PlantSoh[]} */
  const stock = [{ materialCode: '2000028400', plant: 'J6', ptiSoh: 31_630 }];
  /** @type {readonly import('@services/transitions/callOffTriggerRules').PlantSoh[]} */
  const lowStock = [{ materialCode: '2000028400', plant: 'J6', ptiSoh: 25_000 }];
  /** @type {import('@services/transitions/callOffTriggerRules').TriggerAllocation} */
  const allocation = {
    room: 30_096,
    callOffs: [
      {
        poId: 'po-1910',
        poNumber: 'PO-2026-01910',
        lineId: 'li-1910a',
        supplierId: 'sup-007',
        qty: 30_096,
        balance: 296_496,
        mpq: 27_311,
        f: 1.65,
        minDelivery: 30_096,
        belowMinDelivery: false
      }
    ],
    prQty: 0,
    flags: []
  };

  it('S5: the trigger is armed only at or below ROP Fisik, and re-arms above it', () => {
    expect(PTI_STOCK.find((r) => r.materialCode === '2000028400')?.ptiSoh).toBe(31_630);
    expect(sohCheck(stock, ropFisik)).toMatchObject({ soh: 31_630, atOrBelow: false });
    expect(sohCheck(lowStock, ropFisik)).toMatchObject({
      soh: 25_000,
      atOrBelow: true
    });
    expect(
      triggerStep(undefined, {
        ropAvailable: true,
        atOrBelow: true,
        pendingDraft: false,
        allocation
      })
    ).toMatchObject({ state: 'drafted', draft: true, armed: true });
    expect(
      triggerStep(undefined, {
        ropAvailable: true,
        atOrBelow: false,
        pendingDraft: false,
        allocation
      })
    ).toMatchObject({ state: 'above', draft: false, armed: true });
    const aboveRop = /** @type {typeof CALL_OFF_TRIGGER_RULES} */ ({
      ...CALL_OFF_TRIGGER_RULES,
      reArm: 'aboveRopFisik'
    });
    expect(
      triggerStep(
        { armed: false },
        { ropAvailable: true, atOrBelow: true, pendingDraft: false, allocation },
        aboveRop
      )
    ).toMatchObject({ state: 'waiting', draft: false, armed: false });
    expect(
      triggerStep(
        { armed: true },
        { ropAvailable: true, atOrBelow: true, pendingDraft: false, allocation },
        aboveRop
      )
    ).toMatchObject({ state: 'drafted', draft: true, armed: false });
  });
});

describe('scenario S1 and S2 December chains', () => {
  it('S1: one PO, call-off, ASN, GR and inbound ack per code', () => {
    const pos = purchaseOrderStore.all().filter((p) => ['po-s1-8801', 'po-s1-8802'].includes(p.id));
    expect(
      pos.map((p) => [p.poNumber, p.lineItems[0].materialCode, p.lineItems[0].quantity])
    ).toEqual([
      ['PO-2026-01930', 'PK-PETB-8801', 50_000],
      ['PO-2026-01931', 'PK-PETB-8802', 50_000]
    ]);
    const offs = callOffStore.all().filter((c) => c.id.startsWith('co-s1'));
    expect(offs.map((c) => [c.callOffNumber, c.quantity, c.needDate])).toEqual([
      ['CO-2026-0055', 12_000, '2026-12-15'],
      ['CO-2026-0056', 12_000, '2026-12-15']
    ]);
    const asns = asnStore
      .all()
      .filter((a) => ['ASN-2026-01930', 'ASN-2026-01931'].includes(a.asnNumber));
    expect(asns.map((a) => [a.asnNumber, a.status, a.callOffId])).toEqual([
      ['ASN-2026-01930', 'Delivered', 'co-s1-8801'],
      ['ASN-2026-01931', 'Delivered', 'co-s1-8802']
    ]);
    const grs = goodsReceiptStore
      .all()
      .filter((g) => ['GR-2026-1930', 'GR-2026-1931'].includes(g.grNumber));
    expect(grs.map((g) => [g.grNumber, g.asnNumber, g.status])).toEqual([
      ['GR-2026-1930', 'ASN-2026-01930', 'Posted to SAP'],
      ['GR-2026-1931', 'ASN-2026-01931', 'Posted to SAP']
    ]);
    for (const asnNumber of ['ASN-2026-01930', 'ASN-2026-01931']) {
      expect(inboundAcknowledgmentStore.get(asnNumber)).toMatchObject({
        supplierId: 'sup-007',
        seatRoles: ['expeditor']
      });
    }
  });

  it('S2: sup-012 has its own chain; sup-007 uses the shared 8801 records', () => {
    expect(purchaseOrderStore.get('po-s2-12')).toMatchObject({
      poNumber: 'PO-2026-01932',
      supplierId: 'sup-012'
    });
    expect(callOffStore.get('co-s2-12')).toMatchObject({
      callOffNumber: 'CO-2026-0057',
      quantity: 9_000,
      needDate: '2026-12-16'
    });
    expect(asnStore.get('ASN-2026-01932')).toMatchObject({
      status: 'In Transit',
      callOffId: 'co-s2-12'
    });
    expect(SCENARIO_S2_SHARED.purchaseOrder.id).toBe('po-s1-8801');
    expect(SCENARIO_S2_SHARED.callOff.id).toBe('co-s1-8801');
    expect(SCENARIO_S2_SHARED.asn.asnNumber).toBe('ASN-2026-01930');
    expect(SCENARIO_S2_SHARED.goodsReceipt.grNumber).toBe('GR-2026-1930');
    expect(SCENARIO_S2_SHARED.inboundAck.asnNumber).toBe('ASN-2026-01930');
  });
});

describe('scenario S3, S4 and S6 chains', () => {
  it('S3: the STEAR December chain is seeded', () => {
    expect(purchaseOrderStore.get('po-s3-1')).toMatchObject({
      poNumber: 'PO-2026-01933',
      supplierId: 'sup-002'
    });
    expect(callOffStore.get('co-s3-1')).toMatchObject({
      callOffNumber: 'CO-2026-0058',
      quantity: 5_000,
      needDate: '2026-12-10'
    });
    expect(asnStore.get('ASN-2026-01933')).toMatchObject({
      status: 'Delivered',
      callOffId: 'co-s3-1'
    });
    expect(goodsReceiptStore.all().find((g) => g.grNumber === 'GR-2026-1932')).toMatchObject({
      asnNumber: 'ASN-2026-01933',
      status: 'Posted to SAP'
    });
    expect(inboundAcknowledgmentStore.get('ASN-2026-01933')).toMatchObject({
      supplierId: 'sup-002',
      seatRoles: ['expeditor']
    });
  });

  it('S4: the packaging chain is S2’s shared 8801 chain', () => {
    expect(SCENARIO_S2_SHARED.purchaseOrder.lineItems[0].materialCode).toBe('PK-PETB-8801');
    expect(SCENARIO_S2_SHARED.asn.asnNumber).toBe('ASN-2026-01930');
    expect(SCENARIO_S2_SHARED.goodsReceipt.grNumber).toBe('GR-2026-1930');
  });

  it('S6: the NPD read shares the STEAR chain and keeps no consumption', () => {
    expect(SCENARIO_S3_SHARED.purchaseOrder.id).toBe('po-s3-1');
    expect(SCENARIO_S3_SHARED.goodsReceipt.grNumber).toBe('GR-2026-1932');
    const row = pair(rowsAtPackWeek(), 'sup-002', 'RM-STEAR-7300');
    expect(row.weeks.every((w) => w.consumption === null)).toBe(true);
  });
});

describe('scenarios S3, S4 and S6', () => {
  it('S3: the sandbox runs 52 raw-material weeks; the DA stays on the lead time', () => {
    const s3 = byId('SCN-S3');
    expect(s3.expected.sandboxHorizonWeeks).toBe(WHAT_IF_RULES.horizonWeeks.RM);
    expect(WHAT_IF_RULES.horizonWeeks.RM).toBe(52);
    const row = pair(rowsAtPackWeek(), 'sup-002', 'RM-STEAR-7300');
    expect(row.planningWeek).toBe('2026-12-07');
    expect(row.plan?.leadTimeWeeks ?? 0).toBeGreaterThan(0);
    expect(TERM_LABEL_GLOSSARY.ropToPrincipal.label.en).toBe('ROP order to principal');
  });

  it('S4: the sandbox runs 24 packaging weeks; Max rounds by koli or MOQ', () => {
    const s4 = byId('SCN-S4');
    expect(s4.expected.sandboxHorizonWeeks).toBe(WHAT_IF_RULES.horizonWeeks.PM);
    expect(WHAT_IF_RULES.horizonWeeks.PM).toBe(24);
    // The deck rule, kept through the switch (CLO-8 BR-03: the max stock is
    // master data now; the deck rule stays as a switch for comparison).
    const deck = { ...OSIP_RULES, maxRule: /** @type {const} */ ('deck') };
    expect(maxStock({ rop: 1_000, area: 'jabodetabek', koli: 144 }, deck)).toBe(1_008);
    expect(maxStock({ rop: 1_000, area: 'import', moq: 30_000 }, deck)).toBe(30_000);
  });

  it('S6: the NPD branch and the no-consumption read', () => {
    const s6 = byId('SCN-S6');
    expect(s6.expected.planningWeek).toBe('2026-12-07');
    expect(fisikDemand({ npd: true, highestLtpNext3m: 3_200, productionCapacity: 5_000 })).toBe(
      3_200
    );
    expect(fisikDemand({ npd: true, highestLtpNext3m: 8_000, productionCapacity: 5_000 })).toBe(
      5_000
    );
    const row = pair(rowsAtPackWeek(), 'sup-002', 'RM-STEAR-7300');
    expect(row.planningWeek).toBe('2026-12-07');
    expect(row.weeks.every((w) => w.consumption === null)).toBe(true);
  });

  it('S9: the one-shot uplift preset raises exactly one week, and every other week holds', () => {
    const s9 = byId('SCN-S9');
    expect(s9.seededBy).toBe('sandbox');
    expect(s9.supplierIds).toEqual(['ppt7-golden']);
    expect(s9.referenceCodes).toContain('2000041501');
    expect(DEMAND_PRESETS).toContain(s9.expected.demandPreset);
    expect(DEMAND_PRESET_RULES.oneShotUpliftWeek).toBe(s9.expected.oneShotUpliftWeek);
    expect(DEMAND_PRESET_RULES.oneShotUpliftPct).toBe(s9.expected.oneShotUpliftPct);
    const ltp = [100, 200, 300, 400, 500, 600];
    expect(demandPresetLtp('oneShotUplift', ltp)).toEqual([100, 200, 300, 400, 750, 600]);
  });

  it('S9: the preset changes the sandbox RUN on the golden pair, and no other week moves', () => {
    const weeks = pipoWeeks(SCENARIO_AS_OF.slice(0, 10), 24);
    const base = ppt7Inputs(golden.ppt7, weeks);
    expect(base.materialCode).toBe('2000041501');
    const baseRun = runWhatIf(base);
    const upliftRun = runWhatIf({ ...base, ltp: demandPresetLtp('oneShotUplift', base.ltp) });
    const w = DEMAND_PRESET_RULES.oneShotUpliftWeek - 1;
    expect(upliftRun.weeks[w].ltp).toBe(
      Math.round(base.ltp[w] * (1 + DEMAND_PRESET_RULES.oneShotUpliftPct / 100))
    );
    upliftRun.weeks.forEach((row, i) => {
      if (i !== w) expect(row.ltp).toBe(baseRun.weeks[i].ltp);
    });
  });

  it('S7: the [Proposed] PIPO split preserves the pair’s weekly LTP from the switch week', () => {
    const s7 = byId('SCN-S7');
    const pipo = s7.expected.pipo;
    if (!pipo) throw new Error('S7 carries no pipo config');
    const row = pair(rowsAtPackWeek(), 'sup-007', pipo.fromCode);
    // G5 — the split reads the planner's LTP row, which spans the horizon even
    // where the DA stops at the lead time.
    const weeks = row.weeks.map((weekRow) => weekRow.week);
    const ltp = row.weeks.map((weekRow) => weekRow.inputs?.ltp ?? 0);
    const split = splitPipoLtp(ltp, pipo, weeks);
    expect(pipoSwitchIndex(pipo, weeks)).toBe(split.switchIndex);
    expect(weeks[split.switchIndex]).toBe(pipo.switchWeek);
    split.from.forEach((qty, i) => {
      expect(qty + split.to[i]).toBe(ltp[i]);
      if (i < split.switchIndex) expect(split.to[i]).toBe(0);
    });
    expect(split.to.some((qty) => qty > 0)).toBe(true);
  });

  it('S8: the retired code fades to zero over its run-out while the pair’s total holds', () => {
    const s8 = byId('SCN-S8');
    const pipo = s8.expected.pipo;
    if (!pipo) throw new Error('S8 carries no pipo config');
    const row = pair(rowsAtPackWeek(), 'sup-007', pipo.fromCode);
    const weeks = row.weeks.map((weekRow) => weekRow.week);
    const ltp = row.weeks.map((weekRow) => weekRow.inputs?.ltp ?? 0);
    const split = splitPipoLtp(ltp, pipo, weeks);
    split.from.forEach((qty, i) => expect(qty + split.to[i]).toBe(ltp[i]));
    const after = split.switchIndex + (pipo.runOutWeeks ?? 0);
    expect(after).toBeLessThan(weeks.length);
    expect(split.from[after]).toBe(0);
    expect(split.to[after]).toBe(ltp[after]);
  });
});
