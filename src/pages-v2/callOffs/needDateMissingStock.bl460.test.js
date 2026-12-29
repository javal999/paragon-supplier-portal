// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — a material with no PTI stock figure is not a material with stock 0:
// the default need date stays empty and the sentence names PTI stock.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { mockDataService } from '@services/data/mock/mockDataService';
import { defaultCallOffNeedDate } from '@services/transitions/callOffNeedDate';
import { buildNeedDateLookup, needDateBasisText } from './needDateDefaults';

const SUP = 'sup-002';
const MAT = 'RM-STEAR-7300';
const TODAY = '2026-08-31';
/** @type {import('@services/data/types').QueryScope} */
const scope = { personaType: 'buyer', supplierId: null, businessRoles: SEEDED_SEAT_ROLES.buyer };

afterEach(async () => {
  await i18n.changeLanguage('en');
});

/**
 * The default for MAT when its PTI stock figure is `ptiSoh`, or when it has no
 * inventory record at all (`undefined`).
 * @param {number | null | undefined} ptiSoh
 */
const infoAt = async (ptiSoh) => {
  const [inventory, safetyStock, suppliers] = await Promise.all([
    mockDataService.procurement.getInventory(scope),
    mockDataService.procurement.getSafetyStock(scope),
    mockDataService.suppliers.list(scope)
  ]);
  const positions = inventory.items.flatMap((p) => {
    if (p.materialCode !== MAT) return [p];
    return ptiSoh === undefined ? [] : [{ ...p, ptiSoh }];
  });
  return buildNeedDateLookup({
    today: TODAY,
    positions,
    safetyStock,
    suppliers: suppliers.items,
    views: []
  })(SUP, MAT);
};

describe('BL-460 · missing PTI stock is not stock 0', () => {
  it.each([
    ['no stock record', undefined],
    ['a record without a PTI figure', null]
  ])('%s: no default date, and the sentence names PTI stock', async (_name, ptiSoh) => {
    const info = await infoAt(ptiSoh);
    expect(info).toMatchObject({ needDate: '', atOrBelow: false, missingSoh: true });
    expect(needDateBasisText(i18n.t, info)).toBe(
      'No default need date: PTI stock is missing. Enter a date.'
    );
    await i18n.changeLanguage('id');
    expect(needDateBasisText(i18n.t, info)).toBe(
      'Tidak ada tanggal kebutuhan bawaan: stok PTI belum tersedia. Isi tanggal.'
    );
  });

  it('a recorded stock of 0 stays 0: at or below the reorder point, today + f', async () => {
    const info = await infoAt(0);
    expect(info).toMatchObject({ needDate: '2026-09-02', atOrBelow: true, missingSoh: false });
    expect(needDateBasisText(i18n.t, info)).toMatch(/at or below the reorder point/);
  });

  it('the shared rule itself gives no date without a stock figure', () => {
    expect(
      defaultCallOffNeedDate({
        today: TODAY,
        soh: null,
        ropFisik: 1000,
        demandPerDay: 100,
        fDays: 2
      })
    ).toMatchObject({ needDate: '', reachDate: null, atOrBelow: false, missingSoh: true });
  });
});
