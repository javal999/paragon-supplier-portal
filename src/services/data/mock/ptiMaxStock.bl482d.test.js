// ─────────────────────────────────────────────────────────────────────────────
// BL-482d (CLO-8 BR-03) — PTI's max stock through the REAL command and read
// services: one value per material, entered by the Material Planner through
// `t_ptimaxstock_set`, read by the call-off trigger, the max stock alert, the
// safety stock read and the PO On Hold read.
//
//   AC-1  a row dated 1 September entered on 31 August: calculated on 31 August,
//         the entered value from 1 September.
//   AC-2  a change of the safety stock / lead time moves ROP Fisik; max stock
//         stays the entered 5,000.
//   AC-3  a material with 2 suppliers has 5,000 in total, not per supplier; a
//         stock at 5,000 raises ONE max stock alert for the material.
//   AC-6  no value entered: the calculated value, marked calculated; the sample
//         materials' values; drafts keep their quantity; RM-STEAR-7300 is no
//         longer Above Max; PK-PETB-8801's alert goes, PK-PETB-8802's stays.
//   AC-7  the refusals by the command layer; procurement-only and supplier seats.
//   AC-8  the history: old value, new value, start date, reason, time and who.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService, applyPtiStockRefresh } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { ptiMaxStockStore } from './stores/ptiMaxStockStore';
import { ptiStockStore } from './stores/ptiStockStore';
import { callOffStore } from './stores/callOffStore';
import { callOffTriggerStore } from './stores/callOffTriggerStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { osipParamStore } from './stores/osipParamStore';
import { allAlerts } from './inventoryReadModel';
import { ptiMaxStockOf } from './ptiMaxStockReadModel';
import { deriveAlertConditions } from '../../transitions/inventoryAlertRules';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { sdcClock } from '../../sdc';
import { dayOf } from '../../engine/dates';
import { DataError } from '../types';
import { NO_PERSON } from '@context/noPerson';
/** @import { InventoryPosition, QueryScope } from '../types' */

const svc = new MockCommandService();
const reads = new MockProcurementService();

/** @type {QueryScope} */
const planner = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @param {string} supplierId @returns {QueryScope} */
const supplierSeat = (supplierId) => ({
  personaType: 'supplier',
  supplierId,
  businessRoles: [...PERSONA_SYSTEM_ROLES.supplier],
  actor: NO_PERSON
});

const resetAll = () => {
  ptiMaxStockStore.reset();
  ptiStockStore.reset();
  callOffStore.reset();
  callOffTriggerStore.reset();
  goodsReceiptStore.reset();
  osipParamStore.reset();
  sdcClock.reset();
};
beforeEach(resetAll);
afterEach(() => {
  resetAll();
  sdcClock.reset();
});

/**
 * Enter PTI's max stock for a material through the real verb.
 * @param {string} materialCode
 * @param {number} quantity
 * @param {string} [startDate]
 * @param {string} [reason]
 */
const setMax = (
  materialCode,
  quantity,
  startDate = dayOf(sdcClock.now()),
  reason = 'Monthly check'
) =>
  svc.dispatch(planner, {
    transitionId: 't_ptimaxstock_set',
    entity: 'ptiMaxStock',
    entityId: materialCode,
    payload: { quantity, startDate, reason }
  });

/** @param {string} materialCode */
const inventoryRow = async (materialCode) =>
  (await reads.getInventory(buyer)).items.find(
    (r) => r.materialCode === materialCode && r.supplierId === 'sup-007'
  );

describe('AC-1 — entered on 31 August for 1 September: calculated on 31 August, 5,000 from 1 September', () => {
  it('the calculated value counts on 31 August, and the entered 5,000 from 1 September', async () => {
    const res = await setMax('PK-PETB-8801', 5_000, '2026-09-01', 'First master data value');
    expect(res.status, res.reason).toBe('done');
    expect(sdcClock.now().slice(0, 10)).toBe('2026-08-31');
    expect(ptiMaxStockOf('PK-PETB-8801')).toMatchObject({ value: 41_800, source: 'calculated' });
    expect((await inventoryRow('PK-PETB-8801'))?.systemMax?.value).toBe(41_800);

    sdcClock.set('2026-09-01T12:00:00.000Z');
    expect(ptiMaxStockOf('PK-PETB-8801')).toMatchObject({ value: 5_000, source: 'entered' });
    expect((await inventoryRow('PK-PETB-8801'))?.systemMax?.value).toBe(5_000);
  });
});

describe('AC-2 — with 5,000 in force a change of the safety stock or lead time moves ROP Fisik, max stock stays 5,000', () => {
  it('g 1 → 3 days moves ROP Fisik; the entered max stock stays 5,000', async () => {
    expect((await setMax('PK-PETB-8801', 5_000)).status).toBe('done');
    const before = ptiMaxStockOf('PK-PETB-8801');
    expect(before.ropFisik).toBe(32_000);
    expect(before.value).toBe(5_000);

    const change = await svc.dispatch(planner, {
      transitionId: 't_osipparam_set',
      entity: 'osipParam',
      entityId: 'g|PK-PETB-8801',
      payload: { osipParamValue: 3 }
    });
    expect(change.status, change.reason).toBe('done');

    const after = ptiMaxStockOf('PK-PETB-8801');
    expect(after.ropFisik).not.toBe(before.ropFisik);
    expect(after.value).toBe(5_000);
    expect(after.source).toBe('entered');
    expect((await inventoryRow('PK-PETB-8801'))?.systemMax?.value).toBe(5_000);
  });
});

describe('AC-3 — 2 suppliers share one max stock: 5,000 in total, and ONE alert for the material', () => {
  it('the trigger reads max 5,000 for PK-PETB-8801 (2 suppliers: sup-007 and sup-012), not 10,000', async () => {
    expect((await setMax('PK-PETB-8801', 5_000)).status).toBe('done');
    applyPtiStockRefresh([{ materialCode: 'PK-PETB-8801', plant: 'J2', ptiSoh: 5_000 }]);
    const row = callOffTriggerStore.lastFor('PK-PETB-8801');
    expect(row?.figures.value.max).toBe(5_000);
    expect(row?.figures.value.ropFisik).toBe(32_000);
  });

  it('a stock of 5,000 on a material with 2 suppliers raises 1 max stock alert for the material', () => {
    /** @param {string} supplierId @returns {InventoryPosition} */
    const position = (supplierId) => ({
      supplierId,
      supplierName: `Supplier ${supplierId}`,
      materialCode: 'MAT-2SUP',
      materialLabel: 'Material with two suppliers',
      materialType: 'VERP',
      materialGroup: 'MG-20',
      uom: 'PCS',
      supplierSoh: 1_000,
      supplierRop: null,
      ptiSoh: 5_000,
      ptiRop: 2_000,
      ptiStockShared: true,
      consignment: false,
      incoming: [],
      avgDailyDemand: 100,
      demandSource: 'forecast',
      leadTimeDays: 30,
      lastUpdatedAt: '2026-08-31T02:00:00.000Z',
      channel: 'manual',
      updateSla: 7,
      staleAt: null,
      lastPullFailedAt: null,
      apiConnected: false,
      lastSync: null,
      batches: [],
      systemMax: { value: 5_000, unavailable: null }
    });
    const alerts = deriveAlertConditions(
      [position('sup-007'), position('sup-012')],
      [],
      '2026-08-31T12:00:00.000Z'
    ).filter((a) => a.rule === 'ptiAtOrAboveMax');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].subject).toBe('MAT-2SUP');
  });
});

describe('AC-6 — no value entered: the calculated value, marked calculated', () => {
  it('the sample materials get the calculated values: PK-PETB-8801 41,800, PK-PETB-8802 36,000, RM-STEAR-7300 2,800', () => {
    expect(ptiMaxStockOf('PK-PETB-8801')).toMatchObject({
      value: 41_800,
      source: 'calculated',
      calculated: 41_800
    });
    expect(ptiMaxStockOf('PK-PETB-8802')).toMatchObject({
      value: 36_000,
      source: 'calculated',
      calculated: 36_000
    });
    expect(ptiMaxStockOf('RM-STEAR-7300')).toMatchObject({
      value: 2_800,
      source: 'calculated',
      calculated: 2_800
    });
  });

  it('the safety stock read and the PO On Hold read carry the calculated value and its source', async () => {
    const ss = await reads.getSafetyStock(buyer);
    const row = ss?.materials.find((m) => m.materialCode === 'PK-PETB-8801');
    expect(row?.ptiMax).toMatchObject({
      value: 41_800,
      source: 'calculated',
      calculated: 41_800,
      ropFisik: 32_000,
      minimumDelivery: 7_600,
      threshold: 39_600,
      warning: false
    });
    const poh = (await reads.getPoOnHold(buyer)).items.find(
      (r) => r.supplierId === 'sup-007' && r.materialCode === 'PK-PETB-8801'
    );
    expect(poh).toMatchObject({ maxPti: 41_800, maxPtiSource: 'calculated' });
  });

  it('the call-off draft of RM-STEAR-7300 keeps its quantity 1,400 and is no longer Above Max (900 + 1,400 fits)', () => {
    applyPtiStockRefresh([{ materialCode: 'RM-STEAR-7300', plant: 'J6', ptiSoh: 900 }]);
    const draft = callOffStore
      .all()
      .find((c) => c.origin === 'ropFisik' && c.materialCode === 'RM-STEAR-7300');
    expect(draft?.quantity).toBe(1_400);
    expect(draft?.trigger?.value.max).toBe(2_800);
    expect(draft?.trigger?.value.maxSource).toBe('calculated');
    expect(draft?.trigger?.value.flags).not.toContain('ABOVE_MAX');
  });

  it('the max stock alert of PK-PETB-8801 goes away; the alert of PK-PETB-8802 stays', () => {
    const atMax = allAlerts().filter((a) => a.rule === 'ptiAtOrAboveMax' && a.status === 'open');
    expect(atMax.some((a) => a.subject === 'PK-PETB-8801')).toBe(false);
    expect(atMax.filter((a) => a.subject === 'PK-PETB-8802')).toHaveLength(1);
  });
});

describe('AC-7 — refused by the command layer; procurement-only and supplier seats cannot enter', () => {
  it.each([
    [-5, 'whole number', '2026-08-31', 'Monthly check'],
    [12.5, 'whole number', '2026-08-31', 'Monthly check'],
    [5_000, 'reason', '2026-08-31', '   '],
    [5_000, 'start date', '', 'Monthly check']
  ])('quantity %s is refused (%s)', async (quantity, why, startDate, reason) => {
    const res = await svc.dispatch(planner, {
      transitionId: 't_ptimaxstock_set',
      entity: 'ptiMaxStock',
      entityId: 'PK-PETB-8801',
      payload: { quantity, startDate, reason }
    });
    expect(res.status).toBe('failed');
    expect(res.reason).toContain(why);
    expect(ptiMaxStockStore.all()).toHaveLength(0);
  });

  it('a missing start date is refused', async () => {
    const res = await svc.dispatch(planner, {
      transitionId: 't_ptimaxstock_set',
      entity: 'ptiMaxStock',
      entityId: 'PK-PETB-8801',
      payload: { quantity: 5_000, reason: 'Monthly check' }
    });
    expect(res.status).toBe('failed');
    expect(ptiMaxStockStore.all()).toHaveLength(0);
  });

  it('a Procurement-only seat is refused at the ROLE gate and nothing is recorded', async () => {
    const res = await svc.dispatch(
      { ...planner, businessRoles: ['procurement'] },
      {
        transitionId: 't_ptimaxstock_set',
        entity: 'ptiMaxStock',
        entityId: 'PK-PETB-8801',
        payload: { quantity: 5_000, startDate: '2026-08-31', reason: 'Monthly check' }
      }
    );
    expect(res.status).toBe('failed');
    expect(res.reason).toMatch(/^ROLE_NOT_PERMITTED/);
    expect(ptiMaxStockStore.all()).toHaveLength(0);
  });

  it('a supplier is denied at SCOPE and nothing is recorded', async () => {
    await expect(
      svc.dispatch(supplierSeat('sup-007'), {
        transitionId: 't_ptimaxstock_set',
        entity: 'ptiMaxStock',
        entityId: 'PK-PETB-8801',
        payload: { quantity: 5_000, startDate: '2026-08-31', reason: 'Monthly check' }
      })
    ).rejects.toBeInstanceOf(DataError);
    expect(ptiMaxStockStore.all()).toHaveLength(0);
  });

  it('a material the master does not hold is NOT_FOUND', async () => {
    await expect(setMax('NOT-A-MATERIAL', 5_000)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(ptiMaxStockStore.all()).toHaveLength(0);
  });
});

describe('AC-8 — the history shows old value, new value, start date, reason, time and who', () => {
  it('keeps every change with its previous value, start date, reason, setAt and setBy', async () => {
    expect((await setMax('PK-PETB-8801', 5_000, '2026-09-01', 'First value')).status).toBe('done');
    sdcClock.set('2026-09-15T03:00:00.000Z');
    expect((await setMax('PK-PETB-8801', 6_000, '2026-10-01', 'Q4 plan')).status).toBe('done');
    const rows = ptiMaxStockStore.forMaterial('PK-PETB-8801');
    expect(rows).toMatchObject([
      {
        quantity: 5_000,
        previous: null,
        startDate: '2026-09-01',
        reason: 'First value',
        setAt: '2026-08-31T12:00:00.000Z',
        setBy: NO_PERSON
      },
      {
        quantity: 6_000,
        previous: 5_000,
        startDate: '2026-10-01',
        reason: 'Q4 plan',
        setAt: '2026-09-15T03:00:00.000Z',
        setBy: NO_PERSON
      }
    ]);
    const ss = await reads.getSafetyStock(buyer);
    const history = ss?.materials.find((m) => m.materialCode === 'PK-PETB-8801')?.ptiMax.history;
    expect(history?.map((c) => [c.previous, c.quantity, c.startDate, c.reason])).toEqual([
      [5_000, 6_000, '2026-10-01', 'Q4 plan'],
      [null, 5_000, '2026-09-01', 'First value']
    ]);
  });
});
