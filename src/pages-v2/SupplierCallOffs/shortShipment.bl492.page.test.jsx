// ─────────────────────────────────────────────────────────────────────────────
// BL-492 — the supplier's side of a short shipment:
//   · AC-10 — the page shows the new text (PTI is informed, ship the rest now,
//             PTI can still close it) and no text that says to wait for PTI,
//             in EN and ID; the delivery state leads to "Add batch data";
//   · build item 6 — Supplier Home counts the rest of a short delivery in
//             "Deliveries without batch data";
//   · AC-1 / AC-11 on the page — batch data for the rest is saved, and the
//             mark step ships the rest with no decision of PTI.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@lib/i18n';
import { callOffsEn, callOffsId } from '@lib/i18n/callOffs';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { reasonCodeStore } from '@services/transitions/reasonCodes';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { callOffViews, deliveriesAwaitingBatch } from '@services/transitions/callOffRules';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import SupplierCallOffs from './index';
import SupplierHome from '../SupplierHome';
/** @import { CallOff, QueryScope } from '@services/data/types' */

vi.setConfig({ testTimeout: 20000 });

const svc = new MockCommandService();
const PO = 'PO-2025-00107';
const MAT = 'PK-PETB-8801';
const PO_ID = 'po-007';
const LINE_ID = 'li-007a';

/** @type {QueryScope} */
const buyer = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: PERSONA_SYSTEM_ROLES.buyer,
  actor: NO_PERSON
};
/** @type {QueryScope} */
const sup007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  inventoryDeclarationStore.reset();
  reasonCodeStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

/**
 * A new call-off of 1,000 with 800 shipped (its batch is 800, so the rest of
 * 200 has no batch data of its own).
 * @returns {Promise<{ id: string; callOffNumber: string }>}
 */
const shortShipped = async () => {
  const released = await svc.dispatch(buyer, {
    transitionId: 't_calloff_release',
    entity: 'callOff',
    payload: {
      lines: [{ poId: PO_ID, poLineId: LINE_ID, quantity: 1000 }],
      needDate: '2027-01-12',
      type: 'forecast'
    }
  });
  expect(released.status, released.reason).toBe('done');
  const id = /** @type {string} */ (released.entityId);
  expect(
    (
      await svc.dispatch(sup007, {
        transitionId: 't_calloff_confirm',
        entity: 'callOff',
        entityId: id,
        payload: {}
      })
    ).status
  ).toBe('done');
  expect(
    (
      await svc.dispatch(sup007, {
        transitionId: 't_calloff_batch',
        entity: 'callOff',
        entityId: id,
        payload: {
          deliveryId: 'd1',
          batches: [
            {
              poId: PO_ID,
              poLineId: LINE_ID,
              materialCode: MAT,
              batchNumber: 'LOT-1',
              manufacturingDate: '2026-08-01',
              quantity: 800
            }
          ]
        }
      })
    ).status
  ).toBe('done');
  const asn = await svc.dispatch(sup007, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId: id,
      deliveryId: 'd1',
      lines: [{ materialCode: MAT, shippedQty: 800 }]
    }
  });
  expect(asn.status, asn.reason).toBe('done');
  const asnNumber = /** @type {string} */ (asn.entityId);
  const submitted = await svc.dispatch(sup007, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: `TRK-492-${asnNumber}`,
      eta: '2027-01-12',
      shipDate: '2027-01-08',
      externalId: `SJ-492-${asnNumber}`,
      lines: [{ materialCode: MAT, shippedQty: 800, batchNumber: 'LOT-1' }]
    }
  });
  expect(submitted.status, submitted.reason).toBe('done');
  return {
    id,
    callOffNumber: /** @type {CallOff} */ (callOffStore.get(id)).callOffNumber
  };
};

/** @param {string} id @param {string} callOffNumber */
const openPanel = async (id, callOffNumber) => {
  const row = await screen.findByTestId(`supplier-calloff-row-${id}`);
  fireEvent.click(within(row).getByRole('button', { name: new RegExp(callOffNumber) }));
  return within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));
};

describe('BL-492 · the supplier’s texts after a short shipment', () => {
  it('AC-10: the supplier’s page shows the new text and no text that says to wait for PTI, in EN and ID', async () => {
    const { id, callOffNumber } = await shortShipped();

    // EN
    const first = renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    let p = await openPanel(id, callOffNumber);
    const enNote = await p.findByTestId('calloff-mark-short-shipment');
    expect(enNote).toHaveTextContent(i18n.t('co.markShipped.shortShipment'));
    expect(enNote.textContent).toMatch(/shipped less than agreed/i);
    expect(enNote.textContent).toMatch(/PTI is informed/i);
    expect(enNote.textContent).toMatch(/ship the rest now/i);
    expect(enNote.textContent).toMatch(/PTI can still close it/i);
    expect(document.body.textContent).not.toMatch(
      /PTI decides whether to wait for the rest or to close it/i
    );
    expect(document.body.textContent).not.toMatch(/wait for PTI/i);
    // The delivery state leads to the next step "Add batch data".
    expect(p.getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
      i18n.t('co.deliveryState.waitingRest')
    );
    expect(p.getByTestId('calloff-add-batch-d1')).toHaveTextContent(i18n.t('co.batch.add'));
    expect(p.queryByTestId('calloff-mark-shipped')).toBeNull();
    first.unmount();

    // ID
    await i18n.changeLanguage('id');
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    p = await openPanel(id, callOffNumber);
    const idNote = await p.findByTestId('calloff-mark-short-shipment');
    expect(idNote).toHaveTextContent(i18n.t('co.markShipped.shortShipment'));
    expect(idNote.textContent).toMatch(/kurang dari yang disepakati/i);
    expect(idNote.textContent).toMatch(/PTI sudah diberi tahu/i);
    expect(idNote.textContent).toMatch(/mengirim sisanya sekarang/i);
    expect(idNote.textContent).toMatch(/masih dapat menutupnya/i);
    expect(document.body.textContent).not.toMatch(
      /PTI memutuskan untuk menunggu sisanya atau menutupnya/i
    );
    expect(document.body.textContent).not.toMatch(/menunggu PTI/i);

    // Both language bundles carry the new text and drop the old one.
    expect(callOffsEn['co.markShipped.waitsForPti']).toBeUndefined();
    expect(callOffsId['co.markShipped.waitsForPti']).toBeUndefined();
    expect(callOffsEn['co.markShipped.shortShipment']).toBe(
      'You shipped less than agreed. PTI is informed: you can ship the rest now, and PTI can still close it.'
    );
    expect(callOffsId['co.markShipped.shortShipment']).toBe(
      'Anda mengirim kurang dari yang disepakati. PTI sudah diberi tahu: Anda dapat mengirim sisanya sekarang, dan PTI masih dapat menutupnya.'
    );
  });

  it('a short delivery without batch data for the rest is counted on Supplier Home in "Deliveries without batch data"', async () => {
    const { id, callOffNumber } = await shortShipped();
    const views = callOffViews(
      callOffStore.all(),
      asnStore.all(),
      goodsReceiptStore.all(),
      sdcClock.now()
    ).filter((v) => v.callOff.supplierId === 'sup-007');
    const due = deliveriesAwaitingBatch(views);
    expect(due.find((d) => d.callOffId === id)).toMatchObject({
      callOffNumber,
      deliveryId: 'd1',
      n: 1
    });

    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    const row = await screen.findByTestId('home-task-calloffs-batch', {}, { timeout: 8000 });
    expect(row.textContent?.trimStart().startsWith(String(due.length))).toBe(true);
    const detail = await screen.findByTestId('home-task-detail-calloffs-batch');
    expect(detail).toHaveTextContent(`${callOffNumber} · delivery 1`);
  });

  it('AC-1 and AC-11 on the supplier page: the rest takes batch data and is marked as shipped with no decision of PTI', async () => {
    const { id, callOffNumber } = await shortShipped();
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const p = await openPanel(id, callOffNumber);
    fireEvent.click(await p.findByTestId('calloff-add-batch-d1'));
    fireEvent.change(p.getByLabelText(i18n.t('co.batch.batchField', { material: MAT, n: 1 })), {
      target: { value: 'LOT-2' }
    });
    fireEvent.change(p.getByLabelText(i18n.t('co.batch.mfgField', { material: MAT, n: 1 })), {
      target: { value: '2026-08-20' }
    });
    fireEvent.change(p.getByLabelText(i18n.t('co.batch.qtyField', { material: MAT, n: 1 })), {
      target: { value: '200' }
    });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    await waitFor(() =>
      expect(p.getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
        i18n.t('co.deliveryState.readyToShip')
      )
    );

    const qtyInput = /** @type {HTMLInputElement} */ (
      p.getByLabelText(i18n.t('co.markShipped.quantity', { uom: 'PCS' }))
    );
    await waitFor(() => expect(qtyInput.value).toBe('200'));
    fireEvent.click(p.getByTestId('calloff-mark-shipped'));
    await waitFor(() => {
      const drafts = asnStore.all().filter((a) => a.callOffId === id && a.status === 'Draft');
      expect(drafts).toHaveLength(1);
      // A one-delivery call-off names no delivery on its ASN (asnDeliveryId reads d1).
      expect(drafts[0].status).toBe('Draft');
      expect(drafts[0].lineItems[0].shippedQty).toBe(200);
    });
  });
});
