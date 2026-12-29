// ─────────────────────────────────────────────────────────────────────────────
// BL-473 — search by item on PTI's Shipments & ASN page. The one search box
// finds a shipment's ASN, PO, supplier or tracking number, or a material of
// its lines — and filters the hub's ASN block by the same query.
//   AC-1  a material code shows exactly the shipments and hub ASNs with that
//         material, and the row names the item
//   AC-2  part of a material name gives the same result as its code
//   AC-3  ASN, PO, supplier and tracking-number searches still work
//   AC-4  a trade name matches only its own supplier's material
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders } from '@test/test-utils';
import { mockShipments } from '@data/mockShipments';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { materialNameStore } from '@services/data/mock/stores/materialNameStore';
import { NO_PERSON } from '@context/noPerson';
import { HUB_ASN_STATUSES } from './const';
import BuyerShipments from './index';

const CODE = 'PK-PETB-8801';
const DESCRIPTION = 'PET Bottle 200ml Frosted — Wardah Series';
// Part of the material name above; appears in no other description.
const NAME_PART = 'rost';

/** The hub's ASNs as the page derives them: hub statuses, not in the sample set, unique. */
const hubAsns = () => {
  const sampleNumbers = new Set(mockShipments.map((s) => s.asnNumber));
  const seen = new Set();
  /** @type {import('@services/data/types').ASN[]} */
  const out = [];
  for (const a of asnStore.all()) {
    if (!HUB_ASN_STATUSES.includes(a.status)) continue;
    if (sampleNumbers.has(a.asnNumber) || seen.has(a.asnNumber)) continue;
    seen.add(a.asnNumber);
    out.push(a);
  }
  return out;
};

const sampleWith = (/** @type {(s: import('@data/mockShipments').Shipment) => boolean} */ test) =>
  mockShipments
    .filter(test)
    .map((s) => s.id)
    .sort();

const hubWith = (/** @type {(a: import('@services/data/types').ASN) => boolean} */ test) =>
  hubAsns()
    .filter(test)
    .map((a) => a.asnNumber)
    .sort();

const sampleWithCode = () => sampleWith((s) => s.lineItems.some((li) => li.materialCode === CODE));
const sampleWithNamePart = () =>
  sampleWith((s) => s.lineItems.some((li) => li.description.toLowerCase().includes(NAME_PART)));
const hubWithCode = () =>
  hubWith((a) => (a.lineItems ?? []).some((li) => li.materialCode === CODE));
const hubWithNamePart = () =>
  hubWith((a) =>
    (a.lineItems ?? []).some((li) => li.description.toLowerCase().includes(NAME_PART))
  );

/** An approved trade name for sup-007's PK-PETB-8801. */
const approveBottleName = () => {
  const row = materialNameStore.insert({
    supplierId: 'sup-007',
    materialCode: CODE,
    tradeName: 'BottleOne 500 (test)',
    state: 'Awaiting approval',
    submittedBy: NO_PERSON,
    submittedAt: '2026-09-20T02:00:00.000Z'
  });
  materialNameStore.decide(row.id, 'Approved', {
    decidedBy: NO_PERSON,
    decidedAt: '2026-09-21T02:00:00.000Z'
  });
};

const resetStores = () => {
  purchaseOrderStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  callOffStore.reset();
  materialNameStore.reset();
};

beforeEach(() => {
  resetStores();
  i18n.changeLanguage('en');
});

afterEach(async () => {
  resetStores();
  await i18n.changeLanguage('en');
});

const searchBox = () =>
  screen.getByRole('textbox', { name: i18n.t('shipments.search.placeholder') });

/** The sample-shipments table (the one whose header starts "ASN / PO"). */
const shipmentsTable = () => {
  const head = screen.getByRole('columnheader', { name: i18n.t('shipments.table.col.asnPo') });
  return /** @type {HTMLTableElement} */ (head.closest('table'));
};

/** Exactly the sample shipments named by `expectedIds` are in the table. */
const expectOnlyShipments = (/** @type {readonly string[]} */ expectedIds) => {
  const shown = Array.from(shipmentsTable().querySelectorAll('tbody tr'))
    .map((row) => {
      const text = row.textContent ?? '';
      return mockShipments.find((s) => text.includes(s.asnNumber))?.id;
    })
    .filter((id) => id !== undefined)
    .sort();
  expect(shown).toEqual([...expectedIds].sort());
};

/** Exactly the hub ASNs named by `expectedNumbers` are listed. */
const expectOnlyHub = (/** @type {readonly string[]} */ expectedNumbers) => {
  const expected = new Set(expectedNumbers);
  for (const a of hubAsns()) {
    const shown = screen.queryByTestId(`hub-asn-${a.asnNumber}`) !== null;
    if (expected.has(a.asnNumber)) expect(shown, `${a.asnNumber} should show`).toBe(true);
    else expect(shown, `${a.asnNumber} should be hidden`).toBe(false);
  }
};

const renderPage = async () => {
  renderWithProviders(<BuyerShipments />);
  await screen.findByText('ASN-2026-005');
};

describe('BL-473 — PTI Shipments & ASN search by item', () => {
  it('AC-1 — a material code shows exactly the shipments and hub ASNs with that material', async () => {
    await renderPage();
    const expectedSample = sampleWithCode();
    const expectedHub = hubWithCode();
    expect(expectedSample.length).toBeGreaterThan(0);
    expect(expectedSample.length).toBeLessThan(mockShipments.length);
    expect(expectedHub.length).toBeGreaterThan(0);
    expect(expectedHub.length).toBeLessThan(hubAsns().length);

    fireEvent.change(searchBox(), { target: { value: CODE } });
    expectOnlyShipments(expectedSample);
    expectOnlyHub(expectedHub);

    const note = screen.getByTestId(`shipment-match-${expectedSample[0]}`);
    expect(note.textContent).toContain(CODE);
    expect(note.textContent).toContain(DESCRIPTION);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.code'));
    const hubNote = screen.getByTestId(`hub-asn-match-${expectedHub[0]}`);
    expect(hubNote.textContent).toContain(CODE);
    expect(hubNote.textContent).toContain(i18n.t('matSearch.reason.code'));

    // The same one box filters the hub block by its ASN number.
    fireEvent.change(searchBox(), { target: { value: 'ASN-2025-00402' } });
    expectOnlyHub(['ASN-2025-00402']);
    expectOnlyShipments([]);
  });

  it('AC-2 — part of a material name gives the same result as its code', async () => {
    await renderPage();
    const sampleByCode = sampleWithCode();
    const hubByCode = hubWithCode();
    expect(sampleByCode.length).toBeGreaterThan(0);
    expect(sampleWithNamePart()).toEqual(sampleByCode);
    expect(hubByCode.length).toBeGreaterThan(0);
    expect(hubWithNamePart()).toEqual(hubByCode);

    fireEvent.change(searchBox(), { target: { value: NAME_PART } });
    expectOnlyShipments(sampleByCode);
    expectOnlyHub(hubByCode);
    const note = screen.getByTestId(`shipment-match-${sampleByCode[0]}`);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.description'));
  });

  it('AC-3 — ASN, PO, supplier and tracking-number searches still work', async () => {
    await renderPage();
    const expectedFor = (/** @type {string} */ q) =>
      sampleWith((s) =>
        [s.asnNumber, s.poNumber, s.supplierName, s.trackingNumber].some((v) =>
          v.toLowerCase().includes(q.toLowerCase())
        )
      );
    const queries = [
      'ASN-2026-005',
      'PO-2025-00113',
      'Sample Personal Care Emulsifiers GmbH',
      'SMPL-OCN-90218'
    ];
    for (const q of queries) {
      const expected = expectedFor(q);
      expect(expected.length).toBeGreaterThan(0);
      fireEvent.change(searchBox(), { target: { value: q } });
      expectOnlyShipments(expected);
    }
    // The doc-number match is visible in the row, so no item note is shown.
    fireEvent.change(searchBox(), { target: { value: 'ASN-2026-005' } });
    expect(screen.queryByTestId('shipment-match-shp-005')).toBeNull();
  });

  it('AC-4 — a trade name matches that supplier’s rows only and says so', async () => {
    approveBottleName();
    await renderPage();

    const ownSample = sampleWith(
      (s) => s.supplierId === 'sup-007' && s.lineItems.some((li) => li.materialCode === CODE)
    );
    const ownHub = hubWith(
      (a) =>
        a.supplierId === 'sup-007' && (a.lineItems ?? []).some((li) => li.materialCode === CODE)
    );
    const otherHub = hubWith(
      (a) =>
        a.supplierId !== 'sup-007' && (a.lineItems ?? []).some((li) => li.materialCode === CODE)
    );
    expect(ownSample.length).toBeGreaterThan(0);
    expect(ownHub.length).toBeGreaterThan(0);
    expect(otherHub.length).toBeGreaterThan(0);

    fireEvent.change(searchBox(), { target: { value: 'bottleone' } });
    await waitFor(() =>
      expect(screen.queryByTestId(`shipment-match-${ownSample[0]}`)).toBeTruthy()
    );
    expectOnlyShipments(ownSample);
    expectOnlyHub(ownHub);
    // The same material on another supplier's hub ASN is not found by sup-007's name.
    for (const id of otherHub) expect(screen.queryByTestId(`hub-asn-${id}`)).toBeNull();
    const note = screen.getByTestId(`shipment-match-${ownSample[0]}`);
    expect(note.textContent).toContain(
      `matched trade name 'BottleOne 500 (test)' (PT Sample Packaging Indonesia)`
    );
    for (const id of ownHub) {
      const hubNote = screen.getByTestId(`hub-asn-match-${id}`);
      expect(hubNote.textContent).toContain(
        `matched trade name 'BottleOne 500 (test)' (PT Sample Packaging Indonesia)`
      );
    }

    // Another supplier's approved trade name (sup-005 · RM-EMUL-3310) finds nothing here.
    fireEvent.change(searchBox(), { target: { value: 'oleomul' } });
    expectOnlyShipments([]);
    expectOnlyHub([]);
  });
});
