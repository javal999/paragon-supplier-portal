// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — the editable need date beside every "Create draft call-off" button
// on What to order: it starts at the later of the date from ROP Fisik
// and the row's Monday (CLO-1 BR-02), the planner can change it, and the draft carries the date in the field. A material with no
// default (RM-EMUL-9410 has no ROP Fisik) names the missing figure and waits
// for a typed date.
// ─────────────────────────────────────────────────────────────────────────────

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { callOffTriggerStore } from '@services/data/mock/stores/callOffTriggerStore';
import { ptiStockStore } from '@services/data/mock/stores/ptiStockStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { sdcClock } from '@services/sdc/clock';
import BuyerOrderPlan from '../BuyerOrderPlan';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const NO_ROP = 'RM-EMUL-9410';
const TYPED = '2026-10-15';
// The page runs the engine first; under a loaded machine the default 1 s wait is too short.
const WAIT = { timeout: 10_000 };
const LONG = 120_000;
/** Every "Create draft call-off" button, both tables. */
const DRAFT_BUTTON = /^op-(gap-)?draft-/;

beforeEach(() => {
  sdcClock.reset();
  callOffStore.reset();
  callOffTriggerStore.reset();
  ptiStockStore.reset();
  purchaseOrderStore.reset();
});
afterEach(async () => {
  sdcClock.reset();
  await i18n.changeLanguage('en');
});

/** @param {QueryClient} [queryClient] */
const openPage = async (queryClient) => {
  const page = renderWithProviders(<BuyerOrderPlan />, {
    identity: PLANNER,
    route: '/buyer/order-plan',
    queryClient
  });
  await screen.findAllByTestId(/^op-gap-sup-/, {}, WAIT);
  for (const id of ['op-recs-toggle', 'op-below-demand-toggle']) {
    const toggle = screen.queryByTestId(id);
    if (toggle) fireEvent.click(toggle);
  }
  return page;
};

const buttonIds = () =>
  screen.getAllByTestId(DRAFT_BUTTON).map((b) => /** @type {string} */ (b.dataset.testid));

/**
 * The need date field beside a draft button.
 * @param {string} buttonId
 */
const fieldOf = (buttonId) =>
  /** @type {HTMLInputElement} */ (
    screen.getByTestId(buttonId.replace(/^op-(gap-)?draft-/, 'op-$1need-date-'))
  );

/** @param {string} buttonId */
const basisOf = (buttonId) => screen.getByTestId(`${fieldOf(buttonId).dataset.testid}-basis`);

/** @param {string} buttonId */
const clickAndReadDraft = async (buttonId) => {
  const before = callOffStore.all().length;
  await waitFor(() => expect(screen.getByTestId(buttonId)).toBeEnabled(), WAIT);
  fireEvent.click(screen.getByTestId(buttonId));
  await waitFor(() => expect(callOffStore.all()).toHaveLength(before + 1), WAIT);
  return callOffStore.all()[before];
};

const gapId = () => /** @type {string} */ (buttonIds().find((id) => id.includes('RM-STEAR-7300')));
const recId = () => /** @type {string} */ (buttonIds().find((id) => id.startsWith('op-draft-')));
const noRopId = () => /** @type {string} */ (buttonIds().find((id) => id.includes(NO_ROP)));

describe('BL-460 · the need date field on What to order', () => {
  it(
    'every "Create draft call-off" button on the page creates a draft with the date in its field',
    async () => {
      await openPage();
      const ids = buttonIds();
      expect(ids.some((id) => id.startsWith('op-gap-draft-'))).toBe(true);
      expect(ids.some((id) => id.startsWith('op-draft-'))).toBe(true);
      for (const id of ids) {
        const field = fieldOf(id);
        if (field.value === '') fireEvent.change(field, { target: { value: TYPED } });
        const date = fieldOf(id).value;
        const draft = await clickAndReadDraft(id);
        expect([id, draft.status, draft.needDate]).toEqual([id, 'Draft', date]);
      }
    },
    LONG
  );

  it(
    'RM-EMUL-9410 has no default: the field is empty, the missing figure is named, and only a valid typed date drafts',
    async () => {
      await openPage();
      const ids = buttonIds().filter((id) => id.includes(NO_ROP));
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) {
        expect(fieldOf(id)).toHaveValue('');
        expect(basisOf(id)).toHaveTextContent(i18n.t('co.needDate.missingRopFisik'));
        expect(screen.getByTestId(id)).toBeDisabled();
      }
      const id = ids[0];
      const before = callOffStore.all().length;
      fireEvent.click(screen.getByTestId(id));
      // A day before the hub's today is a date the draft verb refuses.
      fireEvent.change(fieldOf(id), { target: { value: '2026-08-30' } });
      expect(screen.getByTestId(id)).toBeDisabled();
      expect(callOffStore.all()).toHaveLength(before);
      fireEvent.change(fieldOf(id), { target: { value: TYPED } });
      expect(await clickAndReadDraft(id)).toMatchObject({
        materialCode: NO_ROP,
        status: 'Draft',
        needDate: TYPED
      });
    },
    LONG
  );

  it(
    'the default shows how it was found, and a changed date is the date of the draft, in both tables',
    async () => {
      await openPage();
      for (const [id, basis] of /** @type {const} */ ([
        [gapId(), /reorder point/i],
        [recId(), /^Monday of the recommended week, .+ Stock needs it from /]
      ])) {
        expect(fieldOf(id).value).not.toBe('');
        expect(basisOf(id)).toHaveTextContent(basis);
        fireEvent.change(fieldOf(id), { target: { value: TYPED } });
        expect((await clickAndReadDraft(id)).needDate).toBe(TYPED);
      }
    },
    LONG
  );

  it(
    'a cleared default disables the button and does not come back by itself',
    async () => {
      await openPage();
      const id = gapId();
      fireEvent.change(fieldOf(id), { target: { value: '' } });
      expect(fieldOf(id)).toHaveValue('');
      expect(screen.getByTestId(id)).toBeDisabled();
    },
    LONG
  );

  it(
    'a typed date stays when the page reads its data again and when the planner changes tab',
    async () => {
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      await openPage(queryClient);
      const ids = [noRopId(), gapId(), recId()];
      for (const id of ids) fireEvent.change(fieldOf(id), { target: { value: TYPED } });

      await act(() => queryClient.invalidateQueries());
      for (const id of ids) expect(fieldOf(id)).toHaveValue(TYPED);

      fireEvent.click(screen.getByRole('tab', { name: i18n.t('op.tab.fill') }));
      expect(screen.queryByTestId(ids[0])).toBeNull();
      fireEvent.click(screen.getByRole('tab', { name: i18n.t('op.tab.orders') }));
      await screen.findAllByTestId(/^op-gap-sup-/, {}, WAIT);
      for (const id of ids) expect(fieldOf(id)).toHaveValue(TYPED);
    },
    LONG
  );

  it.each(['en', 'id'])(
    'each field in a table has its own label with the material and the week (%s)',
    async (lang) => {
      await i18n.changeLanguage(lang);
      await openPage();
      for (const testId of ['op-recs', 'op-below-demand']) {
        const fields = within(screen.getByTestId(testId)).getAllByLabelText(
          new RegExp(`^${i18n.t('co.field.needDate')}`)
        );
        const labels = fields.map((f) => f.getAttribute('aria-label') ?? '');
        expect(new Set(labels).size).toBe(labels.length);
        for (const f of fields) {
          expect(f).toHaveAttribute('type', 'date');
          expect(f.getAttribute('aria-label')).toMatch(/[A-Z0-9-]{8,}.*W\d+/);
        }
      }
    },
    LONG
  );
});
