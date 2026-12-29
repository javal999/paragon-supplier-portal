import { afterEach, describe, expect, it } from 'vitest';
import { MockProcurementService } from './MockProcurementService';
import { allPoOnHoldFigures } from './poOnHoldReadModel';
import { osipParamStore } from './stores/osipParamStore';
import { sdcClock } from '../../sdc';
import { NO_PERSON } from '@context/noPerson';
/** @import { QueryScope } from '../types' */
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';

// DRC-15a BR-04 (was REQ-E06-04 BR-12) — the planner reads every supplier; a
// supplier reads only its own rows, scoped in the service, never by the page.
// Pinned on the sample data by value (sample clock 2026-08-31).

const reads = new MockProcurementService();
/** @type {QueryScope} */
const buyer = { personaType: 'buyer', supplierId: null, businessRoles: PERSONA_SYSTEM_ROLES.buyer };
/**
 * @param {string} supplierId
 * @returns {QueryScope}
 */
const sup = (supplierId) => ({
  personaType: 'supplier',
  supplierId,
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
});

afterEach(() => {
  osipParamStore.reset();
  sdcClock.reset();
});

describe('getFixedStockReconcile (the feedstock reconcile) — scoping and sample rows', () => {
  it('the planner reads every supplier, with the sample figures', async () => {
    const rows = (await reads.getFixedStockReconcile(buyer)).items;
    expect(new Set(rows.map((r) => r.supplierId)).size).toBeGreaterThan(1);
    // PO-2026-00123 (Rejected, 120,000) is left out of PO ordered; drafts
    // CO-2026-0012, -0018 and -0019 are left out of called off.
    expect(rows.find((r) => r.key === 'sup-007|PK-PETB-8801')).toMatchObject({
      asOf: '2026-08-31',
      poOrdered: 530_000,
      poNumbers: [
        'PO-2025-00107',
        'PO-2026-00122',
        'PO-2026-00124',
        'PO-2026-00125',
        'PO-2026-00127',
        'PO-2026-00129',
        'PO-2026-01930'
      ],
      calledOff: 220_000,
      asnRequested: 12_000,
      notYetCalledOff: 310_000,
      calledOffNotShipped: 208_000,
      maxStock: null,
      maxStockSettable: true
    });
    expect(rows.find((r) => r.key === 'sup-007|PK-PETB-8802')).toMatchObject({
      poOrdered: 380_000,
      poNumbers: [
        'PO-2025-00108',
        'PO-2026-00121',
        'PO-2026-00125',
        'PO-2026-00126',
        'PO-2026-00129',
        'PO-2026-01931'
      ],
      // Released call-offs on the 100ml line: 0013, the BL-94 history, the
      // BL-360 extension and the December S1 line. The drafts stay out.
      calledOff: 161_000
    });
    // A value-only PO line adds no quantity and is counted apart.
    expect(rows.find((r) => r.key === 'sup-003|FR-WARD-4410')).toMatchObject({
      poOrdered: 500,
      valueOnlyLines: 1,
      calledOff: 100,
      notYetCalledOff: 400
    });
  });

  it('BL-481c: every row carries its pair’s DA picture, the 3 hold columns and Total open PO', async () => {
    const rows = (await reads.getFixedStockReconcile(buyer)).items;
    const figures = new Map(allPoOnHoldFigures().map((f) => [f.key, f]));
    // The join is complete: every row is a pair the PO On Hold read model knows.
    for (const r of rows) {
      expect(r.da, r.key).not.toBeNull();
      expect(r.daNotCalledOff, r.key).not.toBeNull();
      expect(r.totalOspo, r.key).not.toBeNull();
    }
    const row = rows.find((r) => r.key === 'sup-007|PK-PETB-8801');
    const fig = figures.get('sup-007|PK-PETB-8801');
    // Hub day 2026-08-31: PO-2025-00107 (li-007a) ended 2026-08-21 and is In
    // grace until 2026-09-04 (day 14); PO-2026-00124 and PO-2026-00127 end in
    // September and are Expected leftover (83,400).
    expect(row).toMatchObject({
      da: fig?.demand,
      daNotCalledOff: fig?.daNotCalledOff,
      planUsedQty: 61_600,
      expectedQty: 83_400,
      expectedFrom: '2026-09-16',
      inGraceQty: 15_000,
      inGraceUntil: '2026-09-04',
      onHoldQty: 0,
      onHoldSince: null
    });
    expect(row?.totalOspo).toBe(fig?.ospo);
    expect(row?.totalOspo).toBe(160_000);
  });

  it('BL-481c: with the grace setting 0 an ended line leaves In grace for PO On Hold; a future end date stays Expected leftover', async () => {
    const key = 'sup-007|PK-PETB-8801';
    const first = (await reads.getFixedStockReconcile(buyer)).items.find((r) => r.key === key);
    expect(first).toMatchObject({ inGraceQty: 15_000, onHoldQty: 0, onHoldSince: null });
    // Grace 0 on the pair: a line past its end date is PO On Hold at once.
    osipParamStore.append({
      key: `grace|${key}`,
      param: 'grace',
      value: 0,
      previous: null,
      reason: null,
      setAt: sdcClock.now(),
      setBy: NO_PERSON
    });
    const fig = allPoOnHoldFigures().find((f) => f.key === key);
    const later = (await reads.getFixedStockReconcile(buyer)).items.find((r) => r.key === key);
    expect(later).toMatchObject({
      expectedQty: 83_400,
      expectedFrom: '2026-09-16',
      inGraceQty: 0,
      inGraceUntil: null,
      onHoldQty: 15_000,
      onHoldSince: '2026-08-22'
    });
    expect(fig?.onHoldQty).toBe(15_000);
  });

  it('BL-481c: a pair with no PO On Hold quantity still reads its DA and Total open PO = its open PO', async () => {
    const rows = (await reads.getFixedStockReconcile(buyer)).items;
    const figures = new Map(allPoOnHoldFigures().map((f) => [f.key, f]));
    const key = rows.map((r) => r.key).find((k) => figures.get(k)?.qty === 0);
    expect(key, 'a sample pair with nothing on hold').toBeDefined();
    const fig = figures.get(key ?? '');
    expect(rows.find((r) => r.key === key)).toMatchObject({
      da: fig?.demand,
      daNotCalledOff: fig?.daNotCalledOff,
      expectedQty: 0,
      inGraceQty: 0,
      onHoldQty: 0,
      totalOspo: fig?.ospo
    });
  });

  it('a supplier reads only its own rows', async () => {
    const own = (await reads.getFixedStockReconcile(sup('sup-007'))).items;
    // 2000028400 is the E2E walkthrough pair (fixtures/walkthroughSstp.js).
    expect(own.map((r) => r.key)).toEqual([
      'sup-007|2000028400',
      'sup-007|PK-PETB-8801',
      'sup-007|PK-PETB-8802'
    ]);
    const other = (await reads.getFixedStockReconcile(sup('sup-002'))).items;
    expect(other.length).toBeGreaterThan(0);
    expect(other.every((r) => r.supplierId === 'sup-002')).toBe(true);
    expect((await reads.getFixedStockReconcile(sup('sup-999'))).items).toEqual([]);
  });
});
