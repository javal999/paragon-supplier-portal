// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — a supplier can hold a blanket line for a material without being one
// of its sources. The screens then take the replenishment cycle f from the
// supplier's supply area, like the automatic draft does (BR-01a).
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { applyPtiStockRefresh } from '@services/data/mock/MockCommandService';
import { mockDataService } from '@services/data/mock/mockDataService';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { callOffTriggerStore } from '@services/data/mock/stores/callOffTriggerStore';
import { ptiStockStore } from '@services/data/mock/stores/ptiStockStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { sdcClock } from '@services/sdc/clock';
import BuyerCallOffs from '../BuyerCallOffs';
import { buildNeedDateLookup } from './needDateDefaults';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
/** @type {import('@services/data/types').QueryScope} */
const scope = { personaType: 'buyer', supplierId: null, businessRoles: SEEDED_SEAT_ROLES.buyer };
const SUP = 'sup-020';
const MAT = 'PK-PETB-8802';

beforeEach(() => {
  callOffStore.reset();
  callOffTriggerStore.reset();
  ptiStockStore.reset();
  purchaseOrderStore.reset();
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

/** @param {(s: import('@services/data/types').Supplier) => import('@services/data/types').Supplier} [edit] */
const lookup = async (edit = (s) => s) => {
  const [inventory, safetyStock, suppliers] = await Promise.all([
    mockDataService.procurement.getInventory(scope),
    mockDataService.procurement.getSafetyStock(scope),
    mockDataService.suppliers.list(scope)
  ]);
  return {
    safetyStock,
    needDateFor: buildNeedDateLookup({
      today: sdcClock.now().slice(0, 10),
      positions: inventory.items,
      safetyStock,
      suppliers: suppliers.items.map(edit),
      views: []
    })
  };
};

describe('BL-460 · a supplier that is not a source of the material', () => {
  it.each(['PK-PETB-8801', 'PK-PETB-8802'])(
    '%s: sup-020 gets f from its supply area, so the default date is filled',
    async (code) => {
      const { safetyStock, needDateFor } = await lookup();
      const sources = safetyStock?.materials.find((m) => m.materialCode === code)?.osip.suppliers;
      expect(sources?.some((s) => s.supplierId === SUP)).toBe(false);
      const info = needDateFor(SUP, code);
      expect(info).toMatchObject({ fDays: 2, missingF: false });
      expect(info.needDate).not.toBe('');
    }
  );

  it('the screen default equals the automatic draft on the same line', async () => {
    applyPtiStockRefresh([{ materialCode: MAT, plant: 'J2', ptiSoh: 900 }]);
    const auto = callOffStore
      .all()
      .filter((c) => c.origin === 'ropFisik' && c.materialCode === MAT);
    const supplierOf = /** @param {string} lineId */ (lineId) =>
      purchaseOrderStore.all().find((po) => po.lineItems.some((l) => l.id === lineId))?.supplierId;
    const own = auto.find((c) => supplierOf(c.poLineId) === SUP);
    expect(own).toBeDefined();
    const { needDateFor } = await lookup();
    expect(needDateFor(SUP, MAT).needDate).toBe(own?.needDate);
  });

  it('a supplier with no country on record still has no f, and the date stays empty', async () => {
    const { needDateFor } = await lookup((s) =>
      s.id === SUP ? { ...s, country: /** @type {any} */ (undefined) } : s
    );
    expect(needDateFor(SUP, MAT)).toMatchObject({ needDate: '', missingF: true });
  });

  it('a material with no safety stock record names ROP Fisik only, because f is known', async () => {
    const { needDateFor } = await lookup();
    expect(needDateFor(SUP, 'NO-SAFETY-RECORD')).toMatchObject({
      needDate: '',
      missingRopFisik: true,
      missingF: false
    });
  });

  it('the new call-off form opens with the default date on the sup-020 line', async () => {
    const { needDateFor } = await lookup();
    renderWithProviders(<BuyerCallOffs />, {
      identity: PLANNER,
      route: `/buyer/call-offs?newFor=${SUP}&material=${MAT}`
    });
    const panel = await waitFor(() => {
      const el = document.querySelector('aside[role="dialog"]');
      expect(el).not.toBeNull();
      return within(/** @type {HTMLElement} */ (el));
    });
    const field = panel.getByLabelText(i18n.t('co.field.needDate'));
    expect(field).toHaveValue(needDateFor(SUP, MAT).needDate);
    expect(field).not.toHaveValue('');
    fireEvent.change(field, { target: { value: '2026-10-15' } });
    expect(field).toHaveValue('2026-10-15');
    expect(screen.queryByText(i18n.t('co.needDate.missingF'))).toBeNull();
  });
});
