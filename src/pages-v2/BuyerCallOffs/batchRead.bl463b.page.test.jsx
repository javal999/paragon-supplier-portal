// ─────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — the planner's read of the batch data:
//   · AC-7 — batch number, manufacturing date and expiry date before the goods
//            leave;
//   · the planner sees "Waiting for batch data" and, when fewer goods are
//     batched, the missing quantity (AC-5: 100 missing on 2,000).
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate } from '@lib/format';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { NO_PERSON } from '@context/noPerson';
/** @import { QueryScope } from '@services/data/types' */
import BuyerCallOffs from '../BuyerCallOffs';

const svc = new MockCommandService();
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

/** @param {string} id @param {string} number */
const openCallOff = async (id, number) => {
  renderWithProviders(<BuyerCallOffs />, { identity: BUYER });
  fireEvent.click(await screen.findByRole('tab', { name: i18n.t('co.tab.all') }));
  const row = await screen.findByTestId(`calloff-row-${id}`);
  fireEvent.click(within(row).getByRole('button', { name: new RegExp(number) }));
  return panel();
};

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-463b — the planner reads the batch data before the goods leave', () => {
  it('AC-7: batch number, manufacturing date and expiry date show before shipment, with the 100 missing', async () => {
    const saved = await svc.dispatch(sup007, {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: 'co-0006',
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId: 'po-007',
            poLineId: 'li-007a',
            batchNumber: 'LOT-77A',
            manufacturingDate: '2026-08-01',
            expiryDate: '2027-06-30',
            quantity: 6000
          },
          {
            poId: 'po-007',
            poLineId: 'li-007a',
            batchNumber: 'LOT-77B',
            manufacturingDate: '2026-08-10',
            expiryDate: '2027-07-31',
            quantity: 3900
          }
        ]
      }
    });
    expect(saved.status, saved.reason).toBe('done');

    const p = await openCallOff('co-0006', 'CO-2026-0006');
    const delivery = await p.findByTestId('calloff-delivery-d1');
    expect(delivery).toHaveTextContent(i18n.t('co.deliveryState.readyToShip'));

    // Nothing shipped yet: the batch is read before the goods leave.
    expect(
      /** @type {import('@services/data/types').ASN[]} */ (asnStore.all()).filter(
        (a) => a.callOffId === 'co-0006'
      )
    ).toHaveLength(0);

    const batches = await p.findByTestId('calloff-batches');
    expect(batches).toHaveTextContent('LOT-77A');
    expect(batches).toHaveTextContent('LOT-77B');
    expect(batches).toHaveTextContent(formatDate('2026-08-01'));
    expect(batches).toHaveTextContent(formatDate('2026-08-10'));
    expect(batches).toHaveTextContent(formatDate('2027-06-30'));
    expect(batches).toHaveTextContent(formatDate('2027-07-31'));
    expect(batches).toHaveTextContent(i18n.t('fc.asn.batch.notDeclared'));
    expect(await p.findByTestId('calloff-batch-missing-d1')).toHaveTextContent(
      i18n.t('co.batch.missing', { quantity: '100', uom: 'PCS' })
    );
  });

  it('the planner sees "Waiting for batch data" for a confirmed delivery without batch data', async () => {
    const p = await openCallOff('co-0006', 'CO-2026-0006');
    const delivery = await p.findByTestId('calloff-delivery-d1');
    expect(delivery).toHaveTextContent(i18n.t('co.deliveryState.awaitingBatch'));
    expect(p.queryByTestId('calloff-batch-d1')).toBeNull();
  });
});
