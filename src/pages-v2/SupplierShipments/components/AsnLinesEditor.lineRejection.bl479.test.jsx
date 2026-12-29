// ─────────────────────────────────────────────────────────────────────────────
// BL-479 — a PO line that is not open on the ASN form: the line shows its
// state and its fields are disabled; wizard step 1 and the awaiting-ASN list
// name a line that is still open. AC-15.
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders } from '@test/test-utils';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { POStatus } from '@services/data/types';
import { ordersNow } from '../../orders/PoCollaboration';
import { openLinesFor, readLines, seedLines } from '../../shipments/asnLines';
import AsnLinesEditor from './AsnLinesEditor';
import WizardPoCard from './WizardPoCard';
import PendingAsnPanel from './PendingAsnPanel';

const PO_ID = 'po-029';

/**
 * PO-2026-00129: line 1 rejected (waiting, or closed after approval), line 2 open.
 * @param {'pending' | 'closed'} state
 */
const seedPoWithRejectedFirstLine = (state = 'pending') =>
  purchaseOrderStore.update(PO_ID, (po) => ({
    ...po,
    status: POStatus.CONFIRMED,
    confirmedDeliveryDate: po.requestedDeliveryDate,
    response: { option: 'approve', respondedAt: ordersNow() },
    lineItems: po.lineItems.map((li, i) =>
      i === 0
        ? {
            ...li,
            confirmedQty: 0,
            rejection: {
              reasonCode: 'capacity',
              rejectedAt: ordersNow(),
              ...(state === 'closed'
                ? {
                    decision: {
                      result: /** @type {const} */ ('approved'),
                      comment: 'Capacity is fully booked',
                      decidedAt: ordersNow()
                    }
                  }
                : {})
            }
          }
        : { ...li, confirmedQty: li.quantity }
    )
  }));

const renderEditor = () => {
  const po = purchaseOrderStore.get(PO_ID);
  if (!po) throw new Error('po-029 missing');
  const open = openLinesFor(po, []);
  const entries = seedLines(open);
  const read = readLines(entries, open, { po, asns: [], eta: '', overShipReason: '', batches: {} });
  const rendered = renderWithProviders(
    <AsnLinesEditor
      open={open}
      entries={entries}
      read={read}
      batches={{}}
      onChange={() => {}}
      overShipReason=""
      onReasonChange={() => {}}
    />
  );
  const rows = [...rendered.container.querySelectorAll('tbody tr')];
  const byMaterial = (/** @type {string} */ material) =>
    /** @type {HTMLElement} */ (rows.find((r) => r.textContent?.includes(material)));
  return { ...rendered, byMaterial };
};

beforeEach(() => {
  purchaseOrderStore.reset();
  asnStore.reset();
});
afterEach(async () => {
  purchaseOrderStore.reset();
  await i18n.changeLanguage('en');
});

describe('BL-479 · ASN form — a line that is not open', () => {
  it('AC-15 · the rejected line shows its state and its fields are disabled; the open line stays editable', () => {
    seedPoWithRejectedFirstLine('pending');
    const { byMaterial } = renderEditor();
    const rejected = byMaterial('PK-PETB-8801');
    const openRow = byMaterial('PK-PETB-8802');
    expect(rejected).toHaveTextContent(i18n.t('oc.lineReject.waiting'));
    expect(
      rejected.querySelector(
        `input[aria-label="${i18n.t('fc.asn.shippedFor', { material: 'PK-PETB-8801' })}"]`
      )
    ).toBeDisabled();
    expect(
      rejected.querySelector(
        `input[aria-label="${i18n.t('fc.asn.batchFor', { material: 'PK-PETB-8801' })}"]`
      )
    ).toBeDisabled();
    expect(
      rejected.querySelector(
        `input[aria-label="${i18n.t('fc.asn.expiryFor', { material: 'PK-PETB-8801' })}"]`
      )
    ).toBeDisabled();
    expect(
      openRow.querySelector(
        `input[aria-label="${i18n.t('fc.asn.shippedFor', { material: 'PK-PETB-8802' })}"]`
      )
    ).not.toBeDisabled();
  });

  it('AC-15 · after approval the closed line shows the closed flag and stays disabled', () => {
    seedPoWithRejectedFirstLine('closed');
    const { byMaterial } = renderEditor();
    const closed = byMaterial('PK-PETB-8801');
    expect(closed).toHaveTextContent(i18n.t('oc.lineReject.closed'));
    expect(
      closed.querySelector(
        `input[aria-label="${i18n.t('fc.asn.shippedFor', { material: 'PK-PETB-8801' })}"]`
      )
    ).toBeDisabled();
  });

  it('AC-15 · wizard step 1 and the awaiting-ASN list name a line that is still open', () => {
    seedPoWithRejectedFirstLine('pending');
    const po = purchaseOrderStore.get(PO_ID);
    if (!po) throw new Error('po-029 missing');

    const card = renderWithProviders(
      <WizardPoCard po={po} asns={[]} selected={false} updateForm={() => {}} />
    );
    expect(card.container).toHaveTextContent('PET Bottle 100ml Clear — Emina Series');
    expect(card.container).not.toHaveTextContent('PET Bottle 200ml Frosted — Wardah Series');
    card.unmount();

    const pending = renderWithProviders(
      <PendingAsnPanel
        pendingPOs={[po]}
        create={/** @type {any} */ ({ kind: 'held' })}
        onCreateAsnForPO={() => {}}
        onGoToCallOffs={() => {}}
        callOffs={[]}
      />
    );
    expect(pending.container).toHaveTextContent('PET Bottle 100ml Clear — Emina Series');
    expect(pending.container).not.toHaveTextContent('PET Bottle 200ml Frosted — Wardah Series');
    pending.unmount();
  });
});
