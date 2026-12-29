// ────────────────────────────────────────────────────────────────────────────
// The shipped quantity says WHY it is refused. "60.000" is sixty thousand in
// Indonesian and sixty in English, so the one parser refuses it by design
// (CR-18). The field used to answer "greater than zero", which is not why.
// `read` is the real `readLines`, so the refusal and its words are held together.
// ────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { openLinesFor, readLines, seedLines } from '../../shipments/asnLines';
import AsnLinesEditor from './AsnLinesEditor';

/** @import { PurchaseOrder } from '@services/data/types' */

afterEach(async () => {
  await i18n.changeLanguage('en');
});

/**
 * The editor over one real order line, with this text typed as its quantity.
 * @param {string} typed
 * @returns {HTMLElement} The quantity field.
 */
const quantityFieldWith = (typed) => {
  const po = /** @type {PurchaseOrder} */ (purchaseOrderStore.get('po-008'));
  const open = openLinesFor(po, []);
  const code = open[0].materialCode;
  const seeded = seedLines(open);
  const entries = { ...seeded, [code]: [{ ...seeded[code][0], qty: typed }] };
  renderWithProviders(
    <AsnLinesEditor
      open={open}
      entries={entries}
      read={readLines(entries, open, { po, asns: [], eta: '', overShipReason: '', batches: {} })}
      batches={{}}
      onChange={() => {}}
      overShipReason=""
      onReasonChange={() => {}}
    />
  );
  return screen.getByLabelText(i18n.t('fc.asn.shippedFor', { material: code }));
};

describe.each([
  {
    lng: 'en',
    twoWays: /^This can be read two ways .* Type it without separators: 1500\.$/,
    zero: 'Enter a quantity greater than zero.'
  },
  {
    lng: 'id',
    twoWays: /^Ini bisa dibaca dua cara .* Ketik tanpa pemisah: 1500\.$/,
    zero: 'Isi kuantitas lebih dari nol.'
  }
])('the shipped quantity says why it is refused, in $lng', ({ lng, twoWays, zero }) => {
  it.each(['60.000', '60,000'])('%s can be read two ways', async (typed) => {
    await i18n.changeLanguage(lng);
    const field = quantityFieldWith(typed);
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(twoWays);
    expect(screen.queryByText(zero)).not.toBeInTheDocument();
  });

  it.each(['0', 'abc'])('KNOWN-GOOD: %s is still not a quantity above zero', async (typed) => {
    await i18n.changeLanguage(lng);
    expect(quantityFieldWith(typed)).toHaveAccessibleDescription(zero);
  });

  it('KNOWN-GOOD: 60000 is accepted and says nothing', async () => {
    await i18n.changeLanguage(lng);
    const field = quantityFieldWith('60000');
    expect(field).toHaveAttribute('aria-invalid', 'false');
    expect(field).not.toHaveAccessibleDescription();
  });
});
