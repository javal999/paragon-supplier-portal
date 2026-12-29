// ─────────────────────────────────────────────────────────────────────────────
// BL-462b (CLO-4 BR-04, task 13B) — PTI's side on Shipments & ASN:
//   AC-3  the planner reads the old batch, the new batch and the reason;
//   AC-7  the planner reads the manufacturing date on the ASN's lines, and an
//         ASN from before this task shows no date and no error.
// ─────────────────────────────────────────────────────────────────────────────

import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { mockDataService } from '@services/data/mock/mockDataService';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
/** @import { ASN, CallOff } from '@services/data/types' */
import BuyerShipments from './index';

const MAT = 'PK-PETB-8801';
const PO = 'PO-2025-00107';
const CO = 'co-0006';

/** @type {import('@services/data/types').QueryScope} */
const supScope = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier
};

beforeEach(() => {
  asnStore.reset();
  callOffStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
});

/**
 * A submitted ASN on co-0006 whose batch changed from the batch data's B-1 to
 * B-9 with a reason, and the batch data's manufacturing date carried on it.
 * @returns {Promise<string>}
 */
const submitChangedBatchAsn = async () => {
  const c = /** @type {CallOff} */ (callOffStore.get(CO));
  const eta = /** @type {string} */ (c.confirmation?.deliveries[0]?.date);
  const batched = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_calloff_batch',
    entity: 'callOff',
    entityId: CO,
    payload: {
      deliveryId: 'd1',
      batches: [
        {
          poId: 'po-007',
          poLineId: 'li-007a',
          batchNumber: 'B-1',
          manufacturingDate: '2026-08-01',
          quantity: 10_000
        }
      ]
    }
  });
  expect(batched.status, batched.reason).toBe('done');
  const created = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_asn_create',
    entity: 'advanceShipNotice',
    payload: {
      poReference: PO,
      callOffId: CO,
      carrier: 'Sample Courier',
      trackingNumber: 'TRK-13B',
      eta,
      shipDate: '2026-08-31',
      externalId: 'SJ-2026-13B',
      lines: [
        {
          materialCode: MAT,
          shippedQty: 10_000,
          batchNumber: 'B-9',
          manufacturingDate: '2026-08-02',
          batchChangeReason: 'B-1 was damaged in packing'
        }
      ]
    }
  });
  expect(created.status, created.reason).toBe('done');
  const asnNumber = /** @type {string} */ (created.entityId);
  const submitted = await mockDataService.commands.dispatch(supScope, {
    transitionId: 't_asn_submit',
    entity: 'advanceShipNotice',
    entityId: asnNumber,
    payload: {
      carrier: 'Sample Courier',
      trackingNumber: 'TRK-13B',
      eta,
      shipDate: '2026-08-31',
      externalId: 'SJ-2026-13B'
    }
  });
  expect(submitted.status, submitted.reason).toBe('done');
  return asnNumber;
};

/**
 * Cancel every other active ASN of the PO, so the drilled PO shows the one
 * ASN's lines open (the drill renders lines only for a single active ASN).
 * @param {string} keepAsn
 */
const cancelOtherAsnsOnPo = (keepAsn) => {
  for (const a of asnStore.all()) {
    if (a.poReference === PO && a.asnNumber !== keepAsn && a.status !== 'Cancelled') {
      asnStore.update(a.asnNumber, (row) => ({
        ...row,
        status: /** @type {const} */ ('Cancelled')
      }));
    }
  }
};

describe('BL-462b AC-3 — the planner reads old batch, new batch and reason on PTI’s Shipments & ASN', () => {
  it('AC-3: the hub ASN row and the drilled ASN show the old batch, the new batch and the reason', async () => {
    const asnNumber = await submitChangedBatchAsn();
    const first = renderWithProviders(<BuyerShipments />, { identity: BUYER });

    const hubRow = await screen.findByTestId(`hub-asn-${asnNumber}`);
    const changes = within(hubRow).getByTestId(`hub-asn-batch-changes-${asnNumber}`);
    expect(changes).toHaveTextContent('Batch changes');
    expect(changes).toHaveTextContent(MAT);
    expect(changes).toHaveTextContent('B-1');
    expect(changes).toHaveTextContent('B-9');
    expect(changes).toHaveTextContent('B-1 was damaged in packing');
    first.unmount();

    cancelOtherAsnsOnPo(asnNumber);
    renderWithProviders(<BuyerShipments />, {
      identity: BUYER,
      route: `/buyer/shipments?po=po-007&from=order-summary`
    });
    const drilled = await screen.findByTestId(`drill-asn-${asnNumber}`);
    const detail = within(drilled).getByTestId(`asn-batch-changes-${asnNumber}`);
    expect(detail).toHaveTextContent(
      `${MAT}: B-1 (made 01 Aug 2026) → B-9 (made 02 Aug 2026) — B-1 was damaged in packing`
    );
  });
});

describe('BL-462b AC-7 — the planner reads the manufacturing date on the ASN’s lines', () => {
  it('AC-7: the submitted ASN shows the manufacturing date; an ASN from before this task shows none and no error', async () => {
    const asnNumber = await submitChangedBatchAsn();
    cancelOtherAsnsOnPo(asnNumber);
    const first = renderWithProviders(<BuyerShipments />, {
      identity: BUYER,
      route: `/buyer/shipments?po=po-007&from=order-summary`
    });
    const mfg = await screen.findByTestId(`asn-line-mfg-${asnNumber}-${MAT}`);
    expect(mfg).toHaveTextContent(/Made/);
    expect(mfg).toHaveTextContent('2026-08-02');
    first.unmount();

    // An ASN from before this task (fixture ASN-2025-00211): its lines carry
    // no manufacturing date — the drill shows them and no mfg marker.
    asnStore.reset();
    for (const a of asnStore.all()) {
      if (a.poReference === PO && a.asnNumber !== 'ASN-2025-00211' && a.status !== 'Cancelled') {
        asnStore.update(a.asnNumber, (row) => ({
          ...row,
          status: /** @type {const} */ ('Cancelled')
        }));
      }
    }
    renderWithProviders(<BuyerShipments />, {
      identity: BUYER,
      route: `/buyer/shipments?po=po-007&from=order-summary`
    });
    const old = await screen.findByTestId('drill-asn-ASN-2025-00211');
    expect(old).toHaveTextContent('LOT-A4481');
    expect(screen.queryByTestId('asn-line-mfg-ASN-2025-00211-FR-ROUD-4470')).toBeNull();
    expect(old.querySelector('[data-testid^="asn-line-mfg-ASN-2025-00211"]')).toBeNull();
    // Its lines from before this task read without error and without a change.
    expect(screen.queryByTestId('asn-batch-changes-ASN-2025-00211')).toBeNull();
    expect(/** @type {ASN} */ (asnStore.get('ASN-2025-00211')).status).toBe('In Transit');
  });
});
