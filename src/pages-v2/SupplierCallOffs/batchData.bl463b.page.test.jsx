// ─────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — the supplier's batch step on a confirmed call-off:
//   · AC-3 — the form refuses a missing batch number / manufacturing date,
//            naming the line;
//   · AC-4 — the form refuses a manufacturing date after the hub's today and a
//            shelf-life material without an expiry date;
//   · the next step "Add batch data", "Ready to ship", the mark step's
//     quantity from the batches, editing until the ASN is submitted, and the
//     "not in declared stock" marker on a typed batch.
// ─────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import SupplierCallOffs from './index';

/** @import { CallOff } from '@services/data/types' */

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

const FRAGRANCE = {
  ...SUPPLIER,
  supplierId: 'sup-003',
  supplierName: 'Sample Fragrance House Indonesia'
};

/**
 * @param {string} id
 * @param {string} number
 * @param {typeof SUPPLIER} [identity]
 */
const openCallOff = async (id, number, identity = SUPPLIER) => {
  renderWithProviders(<SupplierCallOffs />, { identity });
  const row = await screen.findByTestId(`supplier-calloff-row-${id}`);
  fireEvent.click(within(row).getByRole('button', { name: new RegExp(number) }));
  return panel();
};

/**
 * @param {ReturnType<typeof within>} p
 * @param {string} material
 * @param {number} n
 * @param {'batch' | 'mfg' | 'expiry' | 'qty'} [kind]
 */
const field = (p, material, n, kind) =>
  p.getByLabelText(
    i18n.t(
      kind === 'mfg'
        ? 'co.batch.mfgField'
        : kind === 'expiry'
          ? 'co.batch.expiryField'
          : kind === 'qty'
            ? 'co.batch.qtyField'
            : 'co.batch.batchField',
      { material, n }
    )
  );

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  inventoryDeclarationStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-463b — the batch form refuses what the command layer refuses', () => {
  it('AC-3: a missing batch number and a missing manufacturing date are refused by the form, naming the line', async () => {
    const p = await openCallOff('co-0006', 'CO-2026-0006');
    fireEvent.click(await p.findByTestId('calloff-add-batch-d1'));

    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'mfg'), {
      target: { value: '2026-08-20' }
    });
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'qty'), { target: { value: '10000' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));

    const refusal = await p.findByTestId('calloff-batch-refusal-d1');
    expect(refusal).toHaveTextContent(
      i18n.t('co.batch.refusal.BATCH_NUMBER_REQUIRED', {
        line: 1,
        material: 'PK-PETB-8801'
      })
    );
    expect(refusal.textContent).toMatch(/Line 1/);
    expect(refusal.textContent).toMatch(/batch number/i);
    expect(/** @type {CallOff} */ (callOffStore.get('co-0006')).batches ?? []).toHaveLength(0);

    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'batch'), { target: { value: 'LOT-A' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'mfg'), { target: { value: '' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    await waitFor(() =>
      expect(p.getByTestId('calloff-batch-refusal-d1')).toHaveTextContent(
        i18n.t('co.batch.refusal.BATCH_MFG_REQUIRED', {
          line: 1,
          material: 'PK-PETB-8801'
        })
      )
    );
    expect(p.getByTestId('calloff-batch-refusal-d1').textContent).toMatch(/Line 1/);
    expect(p.getByTestId('calloff-batch-refusal-d1').textContent).toMatch(/manufacturing date/i);
    expect(/** @type {CallOff} */ (callOffStore.get('co-0006')).batches ?? []).toHaveLength(0);
  });

  it('AC-4: a manufacturing date after the hub today is refused, and a shelf-life material needs an expiry date', async () => {
    const p = await openCallOff('co-0006', 'CO-2026-0006');
    fireEvent.click(await p.findByTestId('calloff-add-batch-d1'));
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'batch'), { target: { value: 'LOT-A' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'mfg'), { target: { value: '2026-09-01' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'qty'), { target: { value: '10000' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    const refusal = await p.findByTestId('calloff-batch-refusal-d1');
    expect(refusal).toHaveTextContent(
      i18n.t('co.batch.refusal.BATCH_MFG_FUTURE', {
        line: 1,
        material: 'PK-PETB-8801',
        batch: 'LOT-A',
        today: '2026-08-31'
      })
    );
    expect(/** @type {CallOff} */ (callOffStore.get('co-0006')).batches ?? []).toHaveLength(0);

    // The hub's today itself is accepted.
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'mfg'), { target: { value: '2026-08-31' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    await waitFor(() => expect(p.queryByTestId('calloff-batch-form-d1')).not.toBeInTheDocument());
    expect(/** @type {CallOff} */ (callOffStore.get('co-0006')).batches?.[0]).toMatchObject({
      batchNumber: 'LOT-A',
      manufacturingDate: '2026-08-31'
    });
  });

  it('AC-4: a shelf-life material without an expiry date is refused by the form', async () => {
    const p = await openCallOff('co-0020', 'CO-2026-0020', FRAGRANCE);
    fireEvent.click(await p.findByTestId('calloff-add-batch-d1'));
    fireEvent.change(field(p, 'FR-WARD-4410', 1, 'batch'), { target: { value: 'F-1' } });
    fireEvent.change(field(p, 'FR-WARD-4410', 1, 'mfg'), { target: { value: '2026-08-20' } });
    fireEvent.change(field(p, 'FR-WARD-4410', 1, 'qty'), { target: { value: '100' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    const refusal = await p.findByTestId('calloff-batch-refusal-d1');
    expect(refusal).toHaveTextContent(
      i18n.t('co.batch.refusal.BATCH_EXPIRY_REQUIRED', {
        line: 1,
        material: 'FR-WARD-4410'
      })
    );

    fireEvent.change(field(p, 'FR-WARD-4410', 1, 'expiry'), {
      target: { value: '2027-08-20' }
    });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    await waitFor(() => expect(p.queryByTestId('calloff-batch-form-d1')).not.toBeInTheDocument());
    expect(/** @type {CallOff} */ (callOffStore.get('co-0020')).batches?.[0]).toMatchObject({
      batchNumber: 'F-1',
      expiryDate: '2027-08-20'
    });
  });
});

describe('BL-463b — next step, ready to ship, the mark quantity and edits', () => {
  it('a confirmed call-off shows Add batch data, then Ready to ship; the mark step opens with the batches quantity; batches can be edited until the ASN is submitted', async () => {
    const p = await openCallOff('co-0006', 'CO-2026-0006');

    // Delivery without batch data: next step "Add batch data", no mark form.
    expect(p.getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
      i18n.t('co.deliveryState.awaitingBatch')
    );
    expect(p.getByTestId('calloff-add-batch-d1')).toHaveTextContent(i18n.t('co.batch.add'));
    expect(p.queryByTestId('calloff-mark-shipped')).toBeNull();
    expect(p.getByTestId('calloff-mark-needs-batch')).toHaveTextContent(/add batch data first/i);

    fireEvent.click(p.getByTestId('calloff-add-batch-d1'));
    // A typed batch is marked "not in declared stock".
    expect(p.getAllByText(i18n.t('fc.asn.batch.notDeclaredNote')).length).toBeGreaterThan(0);

    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'batch'), { target: { value: 'LOT-A' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'mfg'), { target: { value: '2026-08-01' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'qty'), { target: { value: '6000' } });
    const line = p.getByTestId('calloff-batch-line-d1-0');
    fireEvent.click(within(line).getByRole('button', { name: i18n.t('co.batch.addRow') }));
    fireEvent.change(field(p, 'PK-PETB-8801', 2, 'batch'), { target: { value: 'LOT-B' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 2, 'mfg'), { target: { value: '2026-08-02' } });
    fireEvent.change(field(p, 'PK-PETB-8801', 2, 'qty'), { target: { value: '4000' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));

    await waitFor(() =>
      expect(p.getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
        i18n.t('co.deliveryState.readyToShip')
      )
    );
    expect(p.getByTestId('calloff-batch-list-d1')).toHaveTextContent('LOT-A');
    expect(p.getByTestId('calloff-batch-list-d1')).toHaveTextContent('LOT-B');
    expect(p.getByTestId('calloff-batch-list-d1')).toHaveTextContent(
      i18n.t('fc.asn.batch.notDeclared')
    );
    // The mark step opens with the quantity of the batches (6,000 + 4,000).
    const qtyInput = /** @type {HTMLInputElement} */ (
      p.getByLabelText(i18n.t('co.markShipped.quantity', { uom: 'PCS' }))
    );
    await waitFor(() => expect(qtyInput.value).toBe('10000'));
    expect(p.getByTestId('calloff-mark-shipped')).toBeInTheDocument();

    // The supplier can change the batch data: 5,900 + 4,000 makes the mark open at 9,900.
    fireEvent.click(p.getByTestId('calloff-edit-batch-d1'));
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'qty'), { target: { value: '5900' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    await waitFor(() =>
      expect(
        /** @type {HTMLInputElement} */ (
          p.getByLabelText(i18n.t('co.markShipped.quantity', { uom: 'PCS' }))
        ).value
      ).toBe('9900')
    );

    // After "Mark as shipped" opens a draft ASN, the batch data can still be changed.
    fireEvent.click(p.getByTestId('calloff-mark-shipped'));
    await waitFor(() =>
      expect(p.getByTestId('supplier-calloff-delivery-d1')).toHaveTextContent(
        i18n.t('co.deliveryState.draft')
      )
    );
    expect(p.getByTestId('calloff-edit-batch-d1')).toBeInTheDocument();
  });

  it('a batch picked from the declared stock fills its dates and is saved as declared', async () => {
    inventoryDeclarationStore.add({
      id: 'inv-9902',
      supplierId: 'sup-007',
      materialCode: 'PK-PETB-8801',
      declaredAt: '2026-08-20T02:00:00.000Z',
      totalQty: 3000,
      uom: 'PCS',
      batches: [
        {
          batchNumber: 'PET-A',
          qty: 3000,
          uom: 'PCS',
          manufacturingDate: '2026-08-01',
          expiryDate: '2028-01-31'
        }
      ],
      provenance: { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' }
    });
    const p = await openCallOff('co-0006', 'CO-2026-0006');
    fireEvent.click(await p.findByTestId('calloff-add-batch-d1'));
    const picker = /** @type {HTMLSelectElement} */ (field(p, 'PK-PETB-8801', 1, 'batch'));
    await waitFor(() => expect(picker.tagName).toBe('SELECT'));
    fireEvent.change(picker, { target: { value: 'PET-A' } });
    expect(/** @type {HTMLInputElement} */ (field(p, 'PK-PETB-8801', 1, 'expiry')).value).toBe(
      '2028-01-31'
    );
    expect(/** @type {HTMLInputElement} */ (field(p, 'PK-PETB-8801', 1, 'mfg')).value).toBe(
      '2026-08-01'
    );
    fireEvent.change(field(p, 'PK-PETB-8801', 1, 'qty'), { target: { value: '10000' } });
    fireEvent.click(p.getByTestId('calloff-batch-save-d1'));
    await waitFor(() =>
      expect(/** @type {CallOff} */ (callOffStore.get('co-0006')).batches?.[0]).toMatchObject({
        batchNumber: 'PET-A',
        expiryDate: '2028-01-31',
        source: 'declared'
      })
    );
  });
});
