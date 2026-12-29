// ─────────────────────────────────────────────────────────────────────────────
// BL-462b (CLO-4 BR-04, task 13B) — the supplier's screens, as the task names
// them:
//   AC-1  the first ASN form opens with the first delivery's quantity and batch
//         (nothing to type but transport details and the Surat Jalan);
//   AC-2  changing the batch without a reason is refused by the form;
//   AC-7  the manufacturing date shows on the form and on the supplier's ASN
//         details; an ASN from before this task shows none and no error;
//   the 2-batch delivery fills both rows;
//   a draft whose batch data moved underneath it says so and refills;
//   "Mark as shipped" opens its draft filled from the batch data too.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatDate } from '@lib/format';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { materialOverlayStore } from '@services/data/mock/stores/materialOverlayStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { markShippedDraft } from '@services/transitions/shipmentNotice';
/** @import { ASN, CallOff } from '@services/data/types' */
import SupplierShipments from './index';
import SupplierCallOffs from '../SupplierCallOffs';

const MAT = 'PK-PETB-8801';
const CO = 'co-0006';

/** @type {import('@services/data/types').QueryScope} */
const supScope = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
};

/**
 * Save batch data on co-0006 delivery d1.
 * @param {{ batchNumber: string; manufacturingDate: string; quantity: number; expiryDate?: string }[]} batches
 */
const seedBatch = async (batches) => {
  const res = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: CO,
    payload: {
      deliveryId: 'd1',
      batches: batches.map((b) => ({ poId: 'po-007', poLineId: 'li-007a', ...b }))
    }
  });
  expect(res.status, res.reason).toBe('done');
};

const twoBatches = () => [
  { batchNumber: 'B-1', manufacturingDate: '2026-08-10', quantity: 1200 },
  { batchNumber: 'B-2', manufacturingDate: '2026-08-11', quantity: 800 }
];

/** @param {string} asnNumber @returns {ASN} */
const asnOf = (asnNumber) => /** @type {ASN} */ (asnStore.get(asnNumber));

/**
 * Fill the two required logistics fields the batch data does not carry.
 * @param {string} [tracking]
 */
const fillLogisticsAndSJ = (tracking = 'TRK-13B') => {
  fireEvent.change(screen.getByLabelText(/^Tracking or vehicle number/), {
    target: { value: tracking }
  });
  fireEvent.change(screen.getByLabelText(/^Surat Jalan/), {
    target: { value: 'SJ-2026-13B' }
  });
};

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  inventoryDeclarationStore.reset();
  materialOverlayStore.reset();
  await i18n.changeLanguage('en');
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-462b AC-1 — the ASN form opens filled from the call-off batch data', () => {
  it('AC-1: two batches fill the form with quantity, batch, manufacturing date and arrival; only transport and Surat Jalan are typed', async () => {
    await seedBatch(twoBatches());
    const delivery = /** @type {CallOff} */ (callOffStore.get(CO)).confirmation?.deliveries[0];
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: `/supplier/shipments?tab=create&po=po-007&callOff=${CO}`
    });
    expect(await screen.findByRole('button', { name: /PO-2025-00107/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Planned arrival from the confirmed date.
    expect(await screen.findByLabelText(/^Estimated arrival/)).toHaveValue(
      /** @type {string} */ (delivery?.date)
    );
    // Both batches of the delivery, each with its own quantity, batch and date.
    expect(screen.getByLabelText(`Shipped quantity for ${MAT}, batch 1`)).toHaveValue('1200');
    expect(screen.getByLabelText(`Shipped quantity for ${MAT}, batch 2`)).toHaveValue('800');
    expect(screen.getByLabelText(`Batch number for ${MAT}, batch 1`)).toHaveValue('B-1');
    expect(screen.getByLabelText(`Batch number for ${MAT}, batch 2`)).toHaveValue('B-2');
    expect(screen.getByLabelText(`Manufacturing date for ${MAT}, batch 1`)).toHaveValue(
      '2026-08-10'
    );
    expect(screen.getByLabelText(`Manufacturing date for ${MAT}, batch 2`)).toHaveValue(
      '2026-08-11'
    );
    // Nothing else is asked: tracking and the Surat Jalan only.
    expect(screen.getByTestId('asn-wizard-missing')).toHaveTextContent(
      'To continue, fill in: Tracking or vehicle number, Surat Jalan (External ID).'
    );

    fillLogisticsAndSJ();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));

    await waitFor(() => {
      const submitted = asnStore.all().find((a) => a.callOffId === CO && a.status === 'Submitted');
      expect(submitted).toBeDefined();
    });
    const submitted = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === CO && a.status === 'Submitted')
    );
    expect(
      submitted.lineItems.map((l) => [l.lotNumber, l.shippedQty, l.manufacturingDate])
    ).toEqual([
      ['B-1', 1200, '2026-08-10'],
      ['B-2', 800, '2026-08-11']
    ]);
    expect(submitted.batchChanges).toBeUndefined();
  });

  it('AC-1: picking the call-off in step 1 fills the same form from its batch data', async () => {
    await seedBatch(twoBatches());
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments?tab=create&po=po-007'
    });
    const callOffPicker = await screen.findByLabelText('Call-off (optional)');
    await waitFor(() =>
      expect(callOffPicker.querySelector(`option[value="${CO}"]`)).not.toBeNull()
    );
    fireEvent.change(callOffPicker, { target: { value: CO } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByLabelText(`Shipped quantity for ${MAT}, batch 1`)).toHaveValue(
      '1200'
    );
    expect(screen.getByLabelText(`Batch number for ${MAT}, batch 2`)).toHaveValue('B-2');
    expect(screen.getByLabelText(/^Estimated arrival/)).toHaveValue(
      /** @type {string} */ (
        /** @type {CallOff} */ (callOffStore.get(CO)).confirmation?.deliveries[0]?.date
      )
    );
  });
});

describe('BL-462b AC-2 — the form refuses a changed batch without a reason', () => {
  it('AC-2: changing the batch shows the reason field, blocks Next without it, and submits with it', async () => {
    await seedBatch(twoBatches());
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: `/supplier/shipments?tab=create&po=po-007&callOff=${CO}`
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));

    const batch1 = screen.getByLabelText(`Batch number for ${MAT}, batch 1`);
    fireEvent.change(batch1, { target: { value: 'B-9' } });
    fillLogisticsAndSJ();

    // The form names what is missing and does not let Next pass.
    expect(screen.getByTestId('asn-wizard-missing')).toHaveTextContent(
      `To continue, fill in: Reason for changing the batch of ${MAT}.`
    );
    const reason = screen.getByLabelText(`Reason for changing the batch of ${MAT}, batch 1`);
    expect(reason).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById(`asn-reason-${MAT}-note`)?.textContent).toContain(
      'Batch changed from B-1'
    );
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    fireEvent.change(reason, { target: { value: 'B-1 was damaged in packing' } });
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));

    await waitFor(() => {
      const submitted = asnStore.all().find((a) => a.callOffId === CO && a.status === 'Submitted');
      expect(submitted).toBeDefined();
    });
    const submitted = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === CO && a.status === 'Submitted')
    );
    expect(submitted.batchChanges).toEqual([
      expect.objectContaining({
        materialCode: MAT,
        oldBatch: expect.objectContaining({ batchNumber: 'B-1' }),
        newBatch: expect.objectContaining({ batchNumber: 'B-9' }),
        reason: 'B-1 was damaged in packing'
      })
    ]);
  });
});

describe('BL-462b — a draft whose batch data moved says so and refills', () => {
  /**
   * The draft "Mark as shipped" opens on co-0006, while its batch data is
   * still B-1 (10,000).
   * @returns {Promise<string>}
   */
  const openDraft = async () => {
    await seedBatch([{ batchNumber: 'B-1', manufacturingDate: '2026-08-01', quantity: 10_000 }]);
    const c = /** @type {CallOff} */ (callOffStore.get(CO));
    const draft = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: markShippedDraft({
        callOff: c,
        shippedDate: '2026-08-31',
        expectedArrival: /** @type {string} */ (c.confirmation?.deliveries[0]?.date),
        quantity: 10_000
      })
    });
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    expect(asnOf(asnNumber).lineItems[0]).toMatchObject({ lotNumber: 'B-1', shippedQty: 10_000 });
    // The supplier edits the batch data of the delivery while the draft is open.
    expect(
      (
        await mockDataService.commands.dispatch(supScope, {
          transitionId: 't_calloff_batch',
          entity: 'callOff',
          entityId: CO,
          payload: {
            deliveryId: 'd1',
            batches: [
              {
                poId: 'po-007',
                poLineId: 'li-007a',
                batchNumber: 'B-2',
                manufacturingDate: '2026-08-02',
                quantity: 10_000
              }
            ]
          }
        })
      ).status
    ).toBe('done');
    return asnNumber;
  };

  it('the wizard that completes the draft shows the notice and fills the lines from the latest batch data', async () => {
    const asnNumber = await openDraft();
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: `/supplier/shipments?tab=create&po=po-007&callOff=${CO}&draft=${asnNumber}`
    });

    expect(await screen.findByTestId('asn-batch-data-notice')).toHaveTextContent(
      'The batch data of this delivery changed since this draft was saved'
    );
    expect(screen.getByLabelText(`Batch number for ${MAT}`)).toHaveValue('B-2');
    expect(screen.getByLabelText(`Shipped quantity for ${MAT}`)).toHaveValue('10000');
    expect(screen.getByLabelText(`Manufacturing date for ${MAT}`)).toHaveValue('2026-08-02');
    // The refilled data is the batch data: no reason is asked.
    expect(screen.queryByLabelText(`Reason for changing the batch of ${MAT}`)).toBeNull();

    fireEvent.change(screen.getByLabelText(/^Tracking or vehicle number/), {
      target: { value: 'TRK-13B' }
    });
    fireEvent.change(screen.getByLabelText(/^Surat Jalan/), {
      target: { value: 'SJ-2026-13B' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));

    await waitFor(() => expect(asnStore.get(asnNumber)?.status).toBe('Submitted'));
    expect(asnOf(asnNumber).lineItems[0]).toMatchObject({
      lotNumber: 'B-2',
      manufacturingDate: '2026-08-02'
    });
    expect(asnOf(asnNumber).batchChanges).toBeUndefined();
  });

  it('the Submit drawer on the draft shows the notice and refills the same way', async () => {
    const asnNumber = await openDraft();
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    const row = (await screen.findAllByText(asnNumber))[0].closest('tr');
    fireEvent.click(
      within(/** @type {HTMLElement} */ (row)).getByRole('button', { name: 'Submit' })
    );

    expect(await screen.findByTestId('asn-submit-batch-data-notice')).toHaveTextContent(
      'The batch data of this delivery changed since this draft was saved'
    );
    expect(screen.getByLabelText(`Batch number for ${MAT}`)).toHaveValue('B-2');
    expect(screen.getByLabelText(`Shipped quantity for ${MAT}`)).toHaveValue('10000');
  });
});

describe('BL-462b AC-5 — a filled batch with too little shelf life still asks for the exception', () => {
  it('AC-5: the filled expiry fails the shelf-life rule at the planned arrival and Quality is asked', async () => {
    materialOverlayStore.append({
      materialCode: MAT,
      shelfLifeRelevant: true,
      setAt: '2026-09-29T00:00:00.000Z',
      setBy: 'test'
    });
    await seedBatch([
      {
        batchNumber: 'B-1',
        manufacturingDate: '2026-08-01',
        quantity: 1200,
        // Less than 6 months after the delivery date (early September 2026).
        expiryDate: '2027-02-01'
      }
    ]);
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: `/supplier/shipments?tab=create&po=po-007&callOff=${CO}`
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));

    // Filled from the batch data: the expiry and the manufacturing date.
    expect(await screen.findByLabelText(`Expiry date for ${MAT}`)).toHaveValue('2027-02-01');
    expect(screen.getByLabelText(`Manufacturing date for ${MAT}`)).toHaveValue('2026-08-01');
    fillLogisticsAndSJ();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // The review step asks Quality for the exception instead of submitting.
    const box = await screen.findByTestId('asn-shelf-life-request');
    fireEvent.change(within(box).getByRole('textbox'), {
      target: { value: 'Only this batch is ready before the run' }
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Request shelf-life exception' }));

    await waitFor(() => {
      expect(
        asnStore.all().some((a) => a.callOffId === CO && a.status === 'Awaiting exception')
      ).toBe(true);
    });
    const asked = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === CO && a.status === 'Awaiting exception')
    );
    expect(asked.lineItems[0]).toMatchObject({
      lotNumber: 'B-1',
      expiryDate: '2027-02-01',
      manufacturingDate: '2026-08-01'
    });
  });
});

describe('BL-462b AC-7 — the manufacturing date on the supplier’s ASN details', () => {
  it('AC-7: the submitted ASN shows the manufacturing date; an ASN from before this task shows a dash and no error', async () => {
    await seedBatch(twoBatches());
    const c = /** @type {CallOff} */ (callOffStore.get(CO));
    const draft = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: 'PO-2025-00107',
        callOffId: CO,
        carrier: 'Sample Courier',
        trackingNumber: 'TRK-13B',
        eta: /** @type {string} */ (c.confirmation?.deliveries[0]?.date),
        shipDate: '2026-08-31',
        externalId: 'SJ-2026-13B',
        lines: [
          {
            materialCode: MAT,
            shippedQty: 1200,
            batchNumber: 'B-1',
            manufacturingDate: '2026-08-10'
          },
          {
            materialCode: MAT,
            shippedQty: 800,
            batchNumber: 'B-2',
            manufacturingDate: '2026-08-11'
          }
        ]
      }
    });
    expect(draft.status, draft.reason).toBe('done');
    const asnNumber = /** @type {string} */ (draft.entityId);
    const submitted = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: asnNumber,
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'TRK-13B',
        eta: /** @type {string} */ (c.confirmation?.deliveries[0]?.date),
        shipDate: '2026-08-31',
        externalId: 'SJ-2026-13B'
      }
    });
    expect(submitted.status, submitted.reason).toBe('done');

    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    const row = (await screen.findAllByText(asnNumber))[0].closest('tr');
    fireEvent.click(
      within(/** @type {HTMLElement} */ (row)).getByRole('button', { name: 'Expand' })
    );
    expect(await screen.findByTestId(`asn-line-mfg-${asnNumber}-${MAT}`)).toHaveTextContent(
      formatDate('2026-08-10')
    );
    expect(screen.getByTestId(`asn-line-mfg-${asnNumber}-${MAT}-2`)).toHaveTextContent(
      formatDate('2026-08-11')
    );

    // An ASN from before this task (fixture): no manufacturing date, a dash, no error.
    const oldRow = (await screen.findAllByText('ASN-2025-00211'))[0].closest('tr');
    fireEvent.click(
      within(/** @type {HTMLElement} */ (oldRow)).getByRole('button', { name: 'Expand' })
    );
    const oldMfg = await screen.findByTestId('asn-line-mfg-ASN-2025-00211-FR-ROUD-4470');
    expect(oldMfg).toHaveTextContent('—');
  });
});

describe('BL-462b — Mark as shipped opens its draft filled from the batch data', () => {
  it('the draft the call-off opens carries both batches and their manufacturing dates', async () => {
    await seedBatch(twoBatches());
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const row = await screen.findByTestId('supplier-calloff-row-co-0006');
    fireEvent.click(within(row).getByRole('button', { name: /View/ }));
    const panel = within(
      /** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]'))
    );
    fireEvent.click(await panel.findByRole('button', { name: 'Mark as shipped' }));

    await waitFor(() => {
      expect(asnStore.all().some((a) => a.callOffId === CO && a.status === 'Draft')).toBe(true);
    });
    const draft = /** @type {ASN} */ (
      asnStore.all().find((a) => a.callOffId === CO && a.status === 'Draft')
    );
    expect(draft.lineItems.map((l) => [l.lotNumber, l.shippedQty, l.manufacturingDate])).toEqual([
      ['B-1', 1200, '2026-08-10'],
      ['B-2', 800, '2026-08-11']
    ]);
  });
});
