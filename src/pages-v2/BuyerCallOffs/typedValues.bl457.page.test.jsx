// ─────────────────────────────────────────────────────────────────────────────
// BL-457 — what the planner types on a call-off form is sent as typed, or the
// form says why it is not. "8.000" is 8,000 in Indonesian and 8 in English, so
// the one parser refuses it by design (CR-18). The change and draft forms used
// to leave the refused quantity out, send the rest, and report success.
// BL-458 — a draft is released as saved, so unsaved changes hold the release.
// BL-459 — Create after a refused row does not repeat the drafts already made.
// Every walk that acts ends in the STORE, not only in the DOM.
// ─────────────────────────────────────────────────────────────────────────────

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import BuyerCallOffs from '../BuyerCallOffs';

/** @import { CallOff } from '@services/data/types' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const NEW_DATE = '2026-09-20';
// sup-007 × PK-PETB-8801: 0006 is 10,000 PCS confirmed for 3 Sep, 0012 a draft of 15,000 PCS.
const CONFIRMED = 'co-0006';
const DRAFT = 'co-0012';

/** The three reasons a quantity is refused, and the date's, in both languages. */
const WORDS = {
  en: {
    twoWays: /^This can be read two ways .* Type it without separators: 1500\.$/,
    notNumeric: 'That is not a quantity — type digits only, e.g. 8000.',
    zero: 'Enter a quantity greater than zero.',
    date: 'Enter a need date.',
    unsaved: 'Save your changes before you release this draft. A release sends the saved draft.'
  },
  id: {
    twoWays: /^Ini bisa dibaca dua cara .* Ketik tanpa pemisah: 1500\.$/,
    notNumeric: 'Itu bukan kuantitas — ketik angka saja, misalnya 8000.',
    zero: 'Isi kuantitas lebih dari nol.',
    date: 'Isi tanggal kebutuhan.',
    unsaved:
      'Simpan perubahan Anda sebelum merilis draf ini. Rilis mengirim draf yang sudah tersimpan.'
  }
};
/** @type {('en' | 'id')[]} */
const LANGUAGES = ['en', 'id'];

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

/**
 * @param {string} id
 * @returns {CallOff}
 */
const stored = (id) => /** @type {CallOff} */ (callOffStore.get(id));
const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));
/** @param {string} key */
const button = (key) => panel().getByRole('button', { name: i18n.t(key) });
const quantityField = () => panel().getByLabelText(i18n.t('co.field.quantity', { uom: 'PCS' }));
const dateField = () => panel().getByLabelText(i18n.t('co.field.needDate'));
/**
 * @param {HTMLElement} field
 * @param {string} value
 */
const type = (field, value) => fireEvent.change(field, { target: { value } });
const typeReason = () => type(panel().getByLabelText(i18n.t('co.field.reason')), 'New plan');

/**
 * Press a button that must send nothing, and give a command time to land, so
 * "nothing changed" is read after it would have.
 * @param {HTMLElement} target
 */
const pressInVain = async (target) => {
  fireEvent.click(target);
  await act(async () => {
    await new Promise((done) => {
      setTimeout(done, 60);
    });
  });
};
/**
 * The call-off in the store comes to match this.
 * @param {string} id
 * @param {Partial<CallOff>} expected
 */
const comesToMatch = (id, expected) => waitFor(() => expect(stored(id)).toMatchObject(expected));

/**
 * Open one call-off's panel from All call-offs, as the planner.
 * @param {string} id
 */
const openCallOff = async (id) => {
  renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
  fireEvent.click(await screen.findByRole('tab', { name: i18n.t('co.tab.all') }));
  const row = await screen.findByTestId(`calloff-row-${id}`);
  fireEvent.click(within(row).getByRole('button', { name: new RegExp(stored(id).callOffNumber) }));
};

describe('a quantity that cannot be used is never left out of what is sent', () => {
  it.each(['8.000', '8,000', '8 000', '', '0'])(
    'change: "%s" with a new need date sends nothing',
    async (typed) => {
      await openCallOff(CONFIRMED);
      const before = stored(CONFIRMED);
      type(quantityField(), typed);
      type(dateField(), NEW_DATE);
      typeReason();
      await pressInVain(button('co.change.submit'));
      expect(stored(CONFIRMED)).toEqual(before);
      expect(button('co.change.submit')).toBeDisabled();
    }
  );

  it.each(['12.000', '12,000', ''])(
    'draft: "%s" with a new need date saves nothing',
    async (typed) => {
      await openCallOff(DRAFT);
      const before = stored(DRAFT);
      type(quantityField(), typed);
      type(dateField(), NEW_DATE);
      typeReason();
      await pressInVain(button('co.draft.save'));
      expect(stored(DRAFT)).toEqual(before);
      expect(button('co.draft.save')).toBeDisabled();
    }
  );

  it('change: a need date that was cleared is not left out either', async () => {
    await openCallOff(CONFIRMED);
    const before = stored(CONFIRMED);
    type(quantityField(), '9000');
    type(dateField(), '');
    typeReason();
    await pressInVain(button('co.change.submit'));
    expect(stored(CONFIRMED)).toEqual(before);
  });

  it('known good: 8000 with a new need date changes both', async () => {
    await openCallOff(CONFIRMED);
    type(quantityField(), '8000');
    type(dateField(), NEW_DATE);
    typeReason();
    fireEvent.click(button('co.change.submit'));
    await comesToMatch(CONFIRMED, {
      quantity: 8000,
      needDate: NEW_DATE,
      status: 'Awaiting Confirmation'
    });
  });

  it('known good: a new need date alone still goes, and the quantity stays', async () => {
    await openCallOff(CONFIRMED);
    type(dateField(), NEW_DATE);
    typeReason();
    fireEvent.click(button('co.change.submit'));
    await comesToMatch(CONFIRMED, { quantity: 10000, needDate: NEW_DATE });
  });

  it('known good: a quantity of three decimals that nobody touched is not refused', async () => {
    // 12.345 reads two ways once it is text, but the planner did not type it.
    callOffStore.update(CONFIRMED, (c) => ({
      ...c,
      quantity: 12.345,
      confirmation: c.confirmation && {
        ...c.confirmation,
        deliveries: [{ quantity: 12.345, date: c.needDate }]
      }
    }));
    await openCallOff(CONFIRMED);
    expect(quantityField()).toHaveValue('12.345');
    expect(quantityField()).not.toHaveAttribute('aria-invalid');
    type(dateField(), NEW_DATE);
    typeReason();
    fireEvent.click(button('co.change.submit'));
    await comesToMatch(CONFIRMED, { quantity: 12.345, needDate: NEW_DATE });
  });
});

describe.each(LANGUAGES)('the field says why, in %s', (lng) => {
  beforeEach(async () => {
    await i18n.changeLanguage(lng);
  });

  it.each([
    { typed: '8.000', why: WORDS[lng].twoWays },
    { typed: '8,000', why: WORDS[lng].twoWays },
    { typed: '8 000', why: WORDS[lng].notNumeric },
    { typed: '', why: WORDS[lng].zero },
    { typed: '0', why: WORDS[lng].zero }
  ])('change: "$typed"', async ({ typed, why }) => {
    await openCallOff(CONFIRMED);
    expect(quantityField()).not.toHaveAttribute('aria-invalid');
    type(quantityField(), typed);
    expect(quantityField()).toHaveAttribute('aria-invalid', 'true');
    expect(quantityField()).toHaveAccessibleDescription(why);
    type(quantityField(), '8000');
    expect(quantityField()).not.toHaveAttribute('aria-invalid');
    expect(panel().queryByRole('alert')).toBeNull();
  });

  it('draft: 12.000, and a cleared need date', async () => {
    await openCallOff(DRAFT);
    type(quantityField(), '12.000');
    type(dateField(), '');
    expect(quantityField()).toHaveAccessibleDescription(WORDS[lng].twoWays);
    expect(dateField()).toHaveAccessibleDescription(WORDS[lng].date);
  });

  it('new call-off: 1.000 holds both buttons, and a blank does not nag', async () => {
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    const line = await screen.findByTestId('calloff-umbrella-po-017-li-017a');
    fireEvent.click(within(line).getByRole('button', { name: i18n.t('co.action.new') }));
    expect(panel().queryByRole('alert')).toBeNull();
    type(quantityField(), '1.000');
    type(dateField(), NEW_DATE);
    expect(quantityField()).toHaveAccessibleDescription(WORDS[lng].twoWays);
    expect(button('co.new.saveDraft')).toBeDisabled();
    expect(button('co.new.release')).toBeDisabled();
    type(quantityField(), '1000');
    expect(button('co.new.release')).toBeEnabled();
    fireEvent.click(button('co.new.saveDraft'));
    await waitFor(() =>
      expect(callOffStore.all().filter((c) => c.poId === 'po-017' && c.status === 'Draft')).toEqual(
        [expect.objectContaining({ quantity: 1000, needDate: NEW_DATE })]
      )
    );
  });
});

describe('BL-458 — a draft is released as it was saved', () => {
  it('a typed quantity that is not saved holds the release, and saving it lets it go', async () => {
    await openCallOff(DRAFT);
    expect(button('co.draft.release')).toBeEnabled();
    expect(panel().queryByTestId('calloff-draft-unsaved')).toBeNull();
    type(quantityField(), '14000');
    typeReason();
    await pressInVain(button('co.draft.release'));
    expect(stored(DRAFT)).toMatchObject({ status: 'Draft', quantity: 15000 });
    expect(panel().getByTestId('calloff-draft-unsaved')).toHaveTextContent(WORDS.en.unsaved);

    fireEvent.click(button('co.draft.save'));
    await comesToMatch(DRAFT, { status: 'Draft', quantity: 14000 });
    await waitFor(() => expect(button('co.draft.release')).toBeEnabled());
    expect(panel().queryByTestId('calloff-draft-unsaved')).toBeNull();
    fireEvent.click(button('co.draft.release'));
    await comesToMatch(DRAFT, { status: 'Awaiting Confirmation', quantity: 14000 });
  });

  it('a new need date, a new type and an unread quantity hold it too; undoing them frees it', async () => {
    await openCallOff(DRAFT);
    const { needDate, type: kind, quantity } = stored(DRAFT);
    const kindField = panel().getByLabelText('Type');
    for (const [field, changed, own] of /** @type {[HTMLElement, string, string][]} */ ([
      [dateField(), NEW_DATE, needDate],
      [kindField, kind === 'jit' ? 'forecast' : 'jit', kind],
      [quantityField(), '14.000', String(quantity)]
    ])) {
      type(field, changed);
      expect(button('co.draft.release')).toBeDisabled();
      type(field, own);
      expect(button('co.draft.release')).toBeEnabled();
    }
  });

  it('says so in Indonesian', async () => {
    await i18n.changeLanguage('id');
    await openCallOff(DRAFT);
    type(quantityField(), '14000');
    expect(panel().getByTestId('calloff-draft-unsaved')).toHaveTextContent(WORDS.id.unsaved);
  });
});

describe('the series form', () => {
  /** @param {string} total @param {string} each */
  const openSeries = async (total, each) => {
    renderWithProviders(<BuyerCallOffs />, { identity: PLANNER });
    const line = await screen.findByTestId('calloff-umbrella-po-017-li-017a');
    fireEvent.click(within(line).getByRole('button', { name: 'Generate series' }));
    type(panel().getByLabelText('Total quantity'), total);
    type(panel().getByLabelText('Quantity per call-off'), each);
    type(panel().getByLabelText('First need date'), '2026-09-07');
  };
  const drafts = () =>
    callOffStore
      .all()
      .filter((c) => c.poId === 'po-017' && c.status === 'Draft')
      .map((c) => [c.quantity, c.needDate]);

  it('a total or a quantity per call-off that reads two ways says so and holds the preview', async () => {
    await openSeries('7.000', '3.000');
    for (const label of ['Total quantity', 'Quantity per call-off'])
      expect(panel().getByLabelText(label)).toHaveAccessibleDescription(WORDS.en.twoWays);
    expect(panel().getByRole('button', { name: 'Preview' })).toBeDisabled();
    type(panel().getByLabelText('Total quantity'), '7000');
    expect(panel().getByLabelText('Total quantity')).not.toHaveAttribute('aria-invalid');
    expect(panel().getByRole('button', { name: 'Preview' })).toBeDisabled();
    type(panel().getByLabelText('Quantity per call-off'), '3000');
    fireEvent.click(panel().getByRole('button', { name: 'Preview' }));
    expect(panel().getByRole('button', { name: 'Create 3 drafts' })).toBeEnabled();
  });

  it('a row that reads two ways holds Create, so no draft of the series is made', async () => {
    await openSeries('7000', '3000');
    fireEvent.click(panel().getByRole('button', { name: 'Preview' }));
    const second = panel().getByLabelText('Quantity for call-off 2');
    type(second, '2.500');
    expect(second).toHaveAccessibleDescription(WORDS.en.twoWays);
    await pressInVain(panel().getByRole('button', { name: 'Create 3 drafts' }));
    expect(drafts()).toEqual([]);
    type(second, '2500');
    fireEvent.click(panel().getByRole('button', { name: 'Create 3 drafts' }));
    await waitFor(() =>
      expect(drafts()).toEqual([
        [3000, '2026-09-07'],
        [2500, '2026-09-14'],
        [1000, '2026-09-21']
      ])
    );
  });

  it('BL-459 — after a refused row, Create makes only the drafts that are still missing', async () => {
    await openSeries('7000', '3000');
    fireEvent.click(panel().getByRole('button', { name: 'Preview' }));
    type(panel().getByLabelText('Need date for call-off 2'), '2026-01-05');
    fireEvent.click(panel().getByRole('button', { name: 'Create 3 drafts' }));
    const again = await panel().findByRole('button', { name: 'Create 2 drafts' });
    expect(drafts()).toEqual([[3000, '2026-09-07']]);
    // The refused row is now the first one left, with what was typed in it.
    expect(panel().getByLabelText('Need date for call-off 1')).toHaveValue('2026-01-05');
    type(panel().getByLabelText('Need date for call-off 1'), '2026-09-14');
    fireEvent.click(again);
    await waitFor(() =>
      expect(drafts()).toEqual([
        [3000, '2026-09-07'],
        [3000, '2026-09-14'],
        [1000, '2026-09-21']
      ])
    );
  });
});
