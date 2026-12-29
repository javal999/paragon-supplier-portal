// ─────────────────────────────────────────────────────────────────────────────
// BL-460 — CLO-1 BR-02: on What to order the default need date is the LATER of
// the date from ROP Fisik and the Monday of the row's week, and the sentence
// under the field says which one was used. The other ways to create a call-off
// keep the date from ROP Fisik.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { callOffTriggerStore } from '@services/data/mock/stores/callOffTriggerStore';
import { ptiStockStore } from '@services/data/mock/stores/ptiStockStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { sdcClock } from '@services/sdc/clock';
import BuyerCallOffs from '../BuyerCallOffs';
import BuyerOrderPlan from '../BuyerOrderPlan';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
// The page runs the engine first; under a loaded machine the default 1 s wait is too short.
const WAIT = { timeout: 10_000 };
const LONG = 60_000;
const BOTTLE = 'PK-PETB-8802';
const BOTTLE_WEEKS = ['2026-12-21', '2027-01-04', '2027-01-18', '2027-02-01', '2027-02-15'];

beforeEach(() => {
  sdcClock.reset();
  callOffStore.reset();
  callOffTriggerStore.reset();
  ptiStockStore.reset();
  purchaseOrderStore.reset();
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

const openPage = async () => {
  renderWithProviders(<BuyerOrderPlan />, { identity: PLANNER, route: '/buyer/order-plan' });
  await screen.findAllByTestId(/^op-gap-sup-/, {}, WAIT);
  for (const id of ['op-recs-toggle', 'op-below-demand-toggle']) {
    const toggle = screen.queryByTestId(id);
    if (toggle) fireEvent.click(toggle);
  }
};

/** Every need date field on the page, with the Monday in its test id. */
const fields = () =>
  /** @type {HTMLInputElement[]} */ (
    screen.getAllByTestId(/^op-(gap-)?need-date-.*(?<!-basis)$/)
  ).map((field) => {
    const id = field.dataset.testid ?? '';
    return {
      id,
      field,
      monday: (/\d{4}-\d{2}-\d{2}/.exec(id) ?? [''])[0],
      basis: () => screen.getByTestId(`${id}-basis`)
    };
  });

describe('BL-460 · What to order uses the later of the ROP Fisik date and the Monday', () => {
  it(
    'the 5 recommended orders of PK-PETB-8802 each get the Monday of their own week',
    async () => {
      await openPage();
      const own = fields().filter((f) => f.id.startsWith(`op-need-date-${BOTTLE}`));
      expect(own.map((f) => f.field.value)).toEqual(BOTTLE_WEEKS);
    },
    LONG
  );

  it(
    'no default on the page is before the Monday of its row, in both tables',
    async () => {
      await openPage();
      const all = fields();
      expect(all.some((f) => f.id.startsWith('op-need-date-'))).toBe(true);
      expect(all.some((f) => f.id.startsWith('op-gap-need-date-'))).toBe(true);
      expect(all.every((f) => f.monday !== '')).toBe(true);
      const early = all.filter((f) => f.field.value !== '' && f.field.value < f.monday);
      expect(early.map((f) => `${f.id}: ${f.field.value}`)).toEqual([]);
    },
    LONG
  );

  it.each([
    [
      'en',
      'Monday of the recommended week, 21 Dec 2026. Stock needs it from 08 Sept 2026.',
      /reorder point/
    ],
    [
      'id',
      'Senin pada minggu yang direkomendasikan, 21 Des 2026. Stok membutuhkannya mulai 08 Sep 2026.',
      /titik pesan ulang/
    ]
  ])(
    'the sentence names the date that was used (%s)',
    async (lang, mondaySentence, ropSentence) => {
      await i18n.changeLanguage(lang);
      await openPage();
      const all = fields();
      const week = all.find((f) => f.id === `op-need-date-${BOTTLE}-2026-12-21`);
      expect(week?.basis()).toHaveTextContent(mondaySentence);
      const rop = all.find((f) => f.id.includes('RM-STEAR-7300') && f.monday === '2026-08-31');
      expect(rop?.basis()).toHaveTextContent(ropSentence);
    },
    LONG
  );

  it(
    'a row whose week starts before the ROP Fisik date keeps the ROP Fisik date',
    async () => {
      await openPage();
      const row = fields().find((f) => f.id.includes('RM-STEAR-7300') && f.monday === '2026-08-31');
      expect(row?.field).toHaveValue('2026-09-02');
    },
    LONG
  );

  it(
    'equal dates keep the ROP Fisik sentence',
    async () => {
      await openPage();
      const row = fields().find(
        (f) => f.id.includes('sup-012-PK-PETB-8801') && f.monday === '2026-09-07'
      );
      expect(row?.field).toHaveValue('2026-09-07');
      expect(row?.basis()).toHaveTextContent(/reorder point/);
    },
    LONG
  );

  it(
    'RM-EMUL-9410 has no ROP Fisik date, so its field stays empty',
    async () => {
      await openPage();
      const rows = fields().filter((f) => f.id.includes('RM-EMUL-9410'));
      expect(rows.length).toBeGreaterThan(0);
      for (const f of rows) {
        expect(f.field).toHaveValue('');
        expect(f.basis()).toHaveTextContent(i18n.t('co.needDate.missingRopFisik'));
      }
    },
    LONG
  );

  it(
    'a manual call-off for PK-PETB-8802 keeps the ROP Fisik date',
    async () => {
      renderWithProviders(<BuyerCallOffs />, {
        identity: PLANNER,
        route: `/buyer/call-offs?newFor=sup-007&material=${BOTTLE}`
      });
      const panel = await waitFor(() => {
        const el = document.querySelector('aside[role="dialog"]');
        expect(el).not.toBeNull();
        return within(/** @type {HTMLElement} */ (el));
      }, WAIT);
      expect(panel.getByLabelText(i18n.t('co.field.needDate'))).toHaveValue('2026-09-08');
    },
    LONG
  );
});
