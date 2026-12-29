// ─────────────────────────────────────────────────────────────────────────────
// BL-473 — search by item on the supplier's Shipments & ASN page: one box
// finds an ASN, PO or tracking number, or a material of its lines.
//   AC-1  a material code shows exactly the ASNs with that material, and the
//         row says which item matched
//   AC-2  part of a material name gives the same result as its code
//   AC-3  ASN, PO, tracking number and the supplier's own trade name find
//         their ASNs
//   AC-4  a supplier never finds another supplier's trade name or document
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { materialNameStore } from '@services/data/mock/stores/materialNameStore';
import { NO_PERSON } from '@context/noPerson';
import SupplierShipments from './index';

const CODE = 'PK-PETB-8801';
const DESCRIPTION = 'PET Bottle 200ml Frosted — Wardah Series';
// Part of the material name above; appears in no other description.
const NAME_PART = 'rost';

const myAsns = () => asnStore.all().filter((a) => a.supplierId === SUPPLIER.supplierId);

const asnsWithCode = () =>
  myAsns()
    .filter((a) => (a.lineItems ?? []).some((li) => li.materialCode === CODE))
    .map((a) => a.asnNumber)
    .sort();

const asnsWithNamePart = () =>
  myAsns()
    .filter((a) =>
      (a.lineItems ?? []).some((li) => li.description.toLowerCase().includes(NAME_PART))
    )
    .map((a) => a.asnNumber)
    .sort();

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
  asnStore.reset();
  purchaseOrderStore.reset();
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
  within(screen.getByTestId('supplier-shipments-search')).getByRole('textbox');

/** Exactly the supplier's ASNs named by `expectedNumbers` are on screen. */
const expectOnlyAsns = (/** @type {readonly string[]} */ expectedNumbers) => {
  const expected = new Set(expectedNumbers);
  for (const a of myAsns()) {
    const seen = screen.queryAllByText(a.asnNumber).length > 0;
    if (expected.has(a.asnNumber)) expect(seen, `${a.asnNumber} should show`).toBe(true);
    else expect(seen, `${a.asnNumber} should be hidden`).toBe(false);
  }
};

const renderPage = async () => {
  renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
  await screen.findByText('ASN-2025-00211');
};

describe('BL-473 — supplier Shipments & ASN search', () => {
  it('AC-1 — a material code shows exactly the ASNs with that material, and the row names the item', async () => {
    await renderPage();
    const expected = asnsWithCode();
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(myAsns().length);

    fireEvent.change(searchBox(), { target: { value: CODE } });
    expectOnlyAsns(expected);

    const note = screen.getByTestId(`supplier-asn-match-${expected[0]}`);
    expect(note.textContent).toContain(CODE);
    expect(note.textContent).toContain(DESCRIPTION);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.code'));
    expect(screen.getAllByTestId(/^supplier-asn-match-/).length).toBe(expected.length);
  });

  it('AC-2 — part of a material name gives the same result as its code', async () => {
    await renderPage();
    const byCode = asnsWithCode();
    expect(byCode.length).toBeGreaterThan(0);
    expect(asnsWithNamePart()).toEqual(byCode);

    fireEvent.change(searchBox(), { target: { value: NAME_PART } });
    expectOnlyAsns(byCode);
    const note = screen.getByTestId(`supplier-asn-match-${byCode[0]}`);
    expect(note.textContent).toContain(i18n.t('matSearch.reason.description'));
  });

  it('AC-3 — ASN, PO and tracking numbers, and the supplier’s own trade name, find their ASNs', async () => {
    approveBottleName();
    await renderPage();

    fireEvent.change(searchBox(), { target: { value: 'ASN-2025-00211' } });
    expectOnlyAsns(['ASN-2025-00211']);
    expect(screen.queryByTestId('supplier-asn-match-ASN-2025-00211')).toBeNull();

    const onPo = myAsns()
      .filter((a) => a.poReference === 'PO-2026-00125')
      .map((a) => a.asnNumber)
      .sort();
    expect(onPo.length).toBeGreaterThan(0);
    fireEvent.change(searchBox(), { target: { value: 'PO-2026-00125' } });
    expectOnlyAsns(onPo);

    fireEvent.change(searchBox(), { target: { value: 'SMPL-EXP-882941-X' } });
    expectOnlyAsns(['ASN-2025-00211']);

    fireEvent.change(searchBox(), { target: { value: 'bottleone' } });
    await waitFor(() =>
      expect(screen.getAllByTestId(/^supplier-asn-match-/).length).toBe(asnsWithCode().length)
    );
    expectOnlyAsns(asnsWithCode());
    for (const note of screen.getAllByTestId(/^supplier-asn-match-/))
      expect(note.textContent).toContain(`matched your trade name 'BottleOne 500 (test)'`);
  });

  it('AC-4 — a supplier never finds another supplier’s trade name or document', async () => {
    await renderPage();
    expect(asnsWithCode().length).toBeGreaterThan(0);

    // Another supplier's approved trade name (sup-005 · RM-EMUL-3310).
    fireEvent.change(searchBox(), { target: { value: 'oleomul' } });
    expectOnlyAsns([]);

    // Another supplier's ASN (sup-002).
    fireEvent.change(searchBox(), { target: { value: 'ASN-2025-00301' } });
    expectOnlyAsns([]);

    fireEvent.change(searchBox(), { target: { value: '' } });
    expectOnlyAsns(myAsns().map((a) => a.asnNumber));
  });
});
