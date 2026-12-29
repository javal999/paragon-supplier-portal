// ─────────────────────────────────────────────────────────────────────────────
// BL-457 — the supplier's call-off forms refuse a quantity that reads two ways
// (CR-18), and now say so. The button used to stay off without a reason. A
// field nobody filled in does not nag.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
import SupplierCallOffs from '../SupplierCallOffs';

/** @import { CallOff } from '@services/data/types' */

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));
const svc = new MockCommandService();
/** BL-463b — batch data for co-0006: the mark step requires it. */
const seedBatch = async () => {
  const res = await svc.dispatch(
    {
      personaType: 'supplier',
      supplierId: 'sup-007',
      businessRoles: PERSONA_SYSTEM_ROLES.supplier,
      actor: NO_PERSON
    },
    {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: 'po-007',
            poLineId: 'li-007a',
            batchNumber: 'LOT-457',
            manufacturingDate: '2026-08-01',
            quantity: 10000
          }
        ]
      }
    }
  );
  expect(res.status, res.reason).toBe('done');
};
/**
 * @param {string} key
 * @param {Record<string, unknown>} [opts]
 */
const field = (key, opts) => panel().getByLabelText(i18n.t(key, opts));
/** @param {string} key */
const button = (key) => panel().getByRole('button', { name: i18n.t(key) });
/**
 * @param {HTMLElement} target
 * @param {string} value
 */
const type = (target, value) => fireEvent.change(target, { target: { value } });

/** @param {string} id */
const openCallOff = async (id) => {
  renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
  const row = await screen.findByTestId(`supplier-calloff-row-${id}`);
  const number = /** @type {CallOff} */ (callOffStore.get(id)).callOffNumber;
  fireEvent.click(within(row).getByRole('button', { name: new RegExp(number) }));
};

describe.each([
  {
    lng: 'en',
    twoWays: /^This can be read two ways .* Type it without separators: 1500\.$/,
    notNumeric: 'That is not a quantity — type digits only, e.g. 8000.'
  },
  {
    lng: 'id',
    twoWays: /^Ini bisa dibaca dua cara .* Ketik tanpa pemisah: 1500\.$/,
    notNumeric: 'Itu bukan kuantitas — ketik angka saja, misalnya 8000.'
  }
])(
  'the supplier’s quantities say why they are refused, in $lng',
  ({ lng, twoWays, notNumeric }) => {
    beforeEach(async () => {
      await i18n.changeLanguage(lng);
    });

    it('a different quantity', async () => {
      await openCallOff('co-0003');
      fireEvent.click(panel().getByLabelText(i18n.t('co.respond.option.changes')));
      const quantity = field('co.field.quantity', { uom: 'PCS' });
      expect(panel().queryByRole('alert')).toBeNull();
      type(quantity, '14.000');
      expect(quantity).toHaveAccessibleDescription(twoWays);
      expect(button('co.respond.send')).toBeDisabled();
      type(quantity, '14 000');
      expect(quantity).toHaveAccessibleDescription(notNumeric);
      type(quantity, '14000');
      expect(quantity).not.toHaveAttribute('aria-invalid');
      expect(button('co.respond.send')).toBeEnabled();
    });

    it('two deliveries: only the field that reads two ways is marked', async () => {
      await openCallOff('co-0003');
      fireEvent.click(panel().getByLabelText(i18n.t('co.respond.option.partial')));
      const first = field('co.respond.deliveryQty', { n: 1 });
      const second = field('co.respond.deliveryQty', { n: 2 });
      type(first, '7.000');
      type(second, '8000');
      expect(first).toHaveAccessibleDescription(twoWays);
      expect(second).not.toHaveAttribute('aria-invalid');
    });

    it('Mark as shipped', async () => {
      await seedBatch();
      await openCallOff('co-0006');
      const quantity = field('co.markShipped.quantity', { uom: 'PCS' });
      expect(quantity).toHaveValue('10000');
      expect(quantity).not.toHaveAttribute('aria-invalid');
      type(quantity, '9.000');
      expect(quantity).toHaveAccessibleDescription(twoWays);
      expect(button('co.markShipped.action')).toBeDisabled();
      type(quantity, '9000');
      expect(quantity).not.toHaveAttribute('aria-invalid');
      expect(button('co.markShipped.action')).toBeEnabled();
    });
  }
);
