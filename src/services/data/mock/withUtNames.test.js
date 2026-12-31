// A user-test supplier account sees its own names on every read, and what it
// sends still reaches the sample records.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { setUtAccount } from '@lib/utAccount';
import { MATERIAL_MASTER } from '@services/sdc/fixtures';
import { INVENTED_ACCOUNT, SAMPLE_CODES } from '@test/utAccountFixture';
import { SEEDED_SEAT_ROLES } from '../../transitions/businessRoles';
import { mockDataService } from './mockDataService';
import { callOffStore } from './stores/callOffStore';
import { inventoryDeclarationStore } from './stores/inventoryDeclarationStore';
import { seedUserTestSetup } from './utSupplierSeed';
import { seedWalkthroughSstp } from './walkthroughSstpSeed';
import { readCommandLog, savedWorkKeys, utLogKey, withCommandLog } from './withCommandLog';
import { utNameMaps, withUtNames } from './withUtNames';
/** @import { QueryScope } from '../types' */

/** @type {QueryScope} */
const SEAT = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: SEEDED_SEAT_ROLES.supplier,
  actor: NO_PERSON
};

// Pages a supplier account cannot reach from its menu or To do: tenders,
// contracts, certificates, the storefront. Their sample titles stay.
const HIDDEN_READS =
  /RFQ|Rfq|Rfi|Rfp|Quotation|Negotiation|Award|Contract|Obligation|Document|Storefront|Compliance|Commodit|Invoice/;

/**
 * Every supplier read of a service, by name.
 * @param {typeof mockDataService} service
 * @returns {Promise<Record<string, unknown>>}
 */
async function allReads(service) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [name, inner] of Object.entries(mockDataService)) {
    if (typeof inner !== 'object' || name === 'commands' || name === 'files') continue;
    for (const method of Object.getOwnPropertyNames(Object.getPrototypeOf(inner))) {
      if (!/^(get|list)/.test(method) || HIDDEN_READS.test(method)) continue;
      const target = /** @type {Record<string, Record<string, Function>>} */ (
        /** @type {unknown} */ (service)
      )[name];
      try {
        out[`${name}.${method}`] = await target[method](SEAT);
      } catch {
        // A read this seat may not make; the sample seat may not either.
      }
    }
  }
  return out;
}

/** @param {unknown} value */
const stringsOf = (value) => {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {unknown} */ v) => {
    if (typeof v === 'string') out.push(v);
    else if (v instanceof Map) [...v].forEach(walk);
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) {
        out.push(k);
        walk(x);
      }
  };
  walk(value);
  return out;
};

const real = (/** @type {string} */ sample) => INVENTED_ACCOUNT.materials[sample].code;

beforeAll(async () => {
  await seedWalkthroughSstp();
  await seedUserTestSetup();
});
afterEach(() => setUtAccount(null));

describe('reads', () => {
  it('carry the account’s names and none of the sample ones', async () => {
    const sample = stringsOf(await allReads(mockDataService));
    // The probe can fail: the sample seat does show every one of these.
    expect(sample.some((s) => s.includes('PK-PETB-8801'))).toBe(true);
    expect(sample.some((s) => s.includes('PT Sample Packaging'))).toBe(true);

    setUtAccount(INVENTED_ACCOUNT);
    const shown = stringsOf(await allReads(withUtNames(mockDataService, INVENTED_ACCOUNT)));
    const forbidden = [
      ...SAMPLE_CODES,
      ...SAMPLE_CODES.map((c) => MATERIAL_MASTER[c].label),
      'PT Sample Packaging'
    ];
    expect(shown.filter((s) => forbidden.some((f) => s.includes(f)))).toEqual([]);
    expect(
      shown.filter(
        (s) =>
          /\bPCS\b|\bPET\b|[Bb]ottle|\b[Cc]aps?\b|SSTP containers/.test(s) &&
          !/^cap(-\d+)?$/.test(s)
      )
    ).toEqual([]);
    for (const code of [
      'PK-PETB-8801',
      'PK-PETB-8802',
      '2000028400',
      'PK-PETB-8810',
      'PK-CAPF-8820'
    ])
      expect(shown).toContain(real(code));
    expect(shown).toContain('INVENTED CHEMICALS');
  });

  it('leave every number, date, document number and status as it is', async () => {
    const plain = (/** @type {unknown} */ v) => JSON.stringify(v);
    const { outward, inward } = utNameMaps(INVENTED_ACCOUNT);
    const orders = await mockDataService.procurement.getPurchaseOrders(SEAT);
    const shown = await withUtNames(
      mockDataService,
      INVENTED_ACCOUNT
    ).procurement.getPurchaseOrders(SEAT);
    expect(plain(shown)).toBe(plain(outward(orders)));
    expect(
      shown.items.map((p) => [p.poNumber, p.status, p.lineItems.map((l) => l.quantity)])
    ).toEqual(orders.items.map((p) => [p.poNumber, p.status, p.lineItems.map((l) => l.quantity)]));
    expect(inward({ note: 'PO-2026-00121, 80,000' })).toEqual({ note: 'PO-2026-00121, 80,000' });
  });
});

describe('what a page sends', () => {
  it('goes in with the sample code and unit; other values are not touched', () => {
    const { inward } = utNameMaps(INVENTED_ACCOUNT);
    const when = new Date(0);
    expect(
      inward({
        entityId: `sup-007|${real('PK-PETB-8801')}`,
        payload: {
          lines: [
            { materialCode: real('PK-PETB-8801'), uom: 'KG', qty: 5, when },
            { materialCode: real('AI-NIAC-6612'), uom: 'KG' }
          ],
          byCode: { [real('PK-CAPF-8820')]: 1 }
        }
      })
    ).toEqual({
      entityId: 'sup-007|PK-PETB-8801',
      payload: {
        lines: [
          { materialCode: 'PK-PETB-8801', uom: 'PCS', qty: 5, when },
          { materialCode: 'AI-NIAC-6612', uom: 'KG' }
        ],
        byCode: { 'PK-CAPF-8820': 1 }
      }
    });
  });

  it('updates the sample record, and the saved work holds sample codes only', async () => {
    window.localStorage.clear();
    const key = utLogKey(INVENTED_ACCOUNT.id);
    const service = withUtNames(
      withCommandLog(mockDataService, window.localStorage, key),
      INVENTED_ACCOUNT
    );
    const confirmed = await service.commands.dispatch(SEAT, {
      transitionId: 't_calloff_confirm',
      entity: 'callOff',
      entityId: 'co-0003',
      payload: {}
    });
    expect(confirmed.status).not.toBe('failed');
    expect(callOffStore.get('co-0003')?.status).toBe('Confirmed');

    const before = inventoryDeclarationStore.all().length;
    const declared = await service.commands.dispatch(SEAT, {
      transitionId: 't_inventorydeclaration_declare',
      entity: 'inventoryDeclaration',
      payload: {
        supplierId: 'sup-007',
        channel: 'manual',
        inProductionQty: 0,
        materialCode: real('PK-PETB-8810'),
        totalQty: 1234
      }
    });
    expect(declared).toMatchObject({ status: 'done' });
    const rows = inventoryDeclarationStore.all();
    expect(rows.length).toBe(before + 1);
    expect(rows.some((r) => r.materialCode === 'PK-PETB-8810' && r.totalQty === 1234)).toBe(true);

    expect(readCommandLog(window.localStorage, key)).toHaveLength(2);
    expect(window.localStorage.getItem(key)).not.toContain(real('PK-PETB-8810'));
  });
});

describe('saved work per account', () => {
  it('sits under its own key, and clearing finds every one of them', () => {
    window.localStorage.clear();
    window.localStorage.setItem(utLogKey(null), '[]');
    window.localStorage.setItem(utLogKey('a'), '[]');
    window.localStorage.setItem(`${utLogKey('a')}.skipped`, '[]');
    window.localStorage.setItem('paragon.utLogbook', 'not ours');
    expect(utLogKey('a')).not.toBe(utLogKey('b'));
    expect(savedWorkKeys(window.localStorage).sort()).toEqual(
      [utLogKey(null), utLogKey('a'), `${utLogKey('a')}.skipped`].sort()
    );
  });
});
