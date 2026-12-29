import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { mockDataService } from '@services/data/mock/mockDataService';
import { withChaos } from '@services/data/mock/withChaos';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { commandAuditSink } from '@services/data/mock/MockCommandService';
/** @import { IDataService, QueryScope } from '@services/data/types' */
import i18n from '@lib/i18n';
import SupplierShipments from './SupplierShipments';
import { PERSONA_SYSTEM_ROLES } from '@services/transitions/businessRoles';
import { nextFreeSequence } from '@services/transitions/shipmentNotice';

beforeEach(() => {
  purchaseOrderStore.reset();
  callOffStore.reset();
  asnStore.reset();
  goodsReceiptStore.reset();
  commandAuditSink.clear();
});

/**
 * BL-463b — save batch data for a call-off delivery through the new verb so
 * the ASN can be created.
 * @param {string} callOffId
 * @param {string} poId
 * @param {string} poLineId
 * @param {number} quantity
 */
const seedBatch = async (callOffId, poId, poLineId, quantity) => {
  const res = await mockDataService.commands.dispatch(
    {
      personaType: 'supplier',
      supplierId: 'sup-007',
      businessRoles: PERSONA_SYSTEM_ROLES.supplier,
      actor: /** @type {const} */ ({ kind: 'UNATTRIBUTED', reason: 'NO_PERSON_IN_SESSION' })
    },
    {
      transitionId: 't_calloff_batch',
      entity: 'callOff',
      entityId: callOffId,
      payload: {
        deliveryId: 'd1',
        batches: [
          {
            poId,
            poLineId,
            batchNumber: 'LOT-SHIP',
            manufacturingDate: '2026-08-01',
            quantity
          }
        ]
      }
    }
  );
  if (res.status !== 'done') throw new Error(`batch: ${res.reason ?? ''}`);
};

const alwaysFails = withChaos(mockDataService, { minMs: 0, maxMs: 0, failureRate: 1 });
const alwaysPending = withChaos(mockDataService, { minMs: 1e7, maxMs: 1e7, failureRate: 0 });

// Empty = no ASNs AND no confirmed POs. Override both reads to [] while a valid
// supplier (sup-007) still resolves, so the empty branch is what renders.
/** @type {IDataService} */
const nothingToShip = {
  ...mockDataService,
  procurement: new Proxy(mockDataService.procurement, {
    get(target, prop, receiver) {
      if (prop === 'getASNs' || prop === 'getPurchaseOrders') return async () => ({ items: [] });
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  })
};

describe('SupplierShipments — four honest states', () => {
  it('data: renders the ASN workspace scoped to the seeded supplier', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    expect(await screen.findByText('Shipments & ASN')).toBeInTheDocument();
    // A real sup-007 ASN proves the wired, scoped read drove the list.
    expect(await screen.findByText('ASN-2025-00211')).toBeInTheDocument();
    // Another supplier's ASN must not leak in.
    expect(screen.queryByText('ASN-2025-00301')).not.toBeInTheDocument();
  });

  it('loading: shows LoadingState while the reads are pending', () => {
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      service: alwaysPending
    });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    // ASN rows only render in the data branch.
    expect(screen.queryByText('ASN-2025-00211')).not.toBeInTheDocument();
  });

  it('error: shows ErrorState when a read throws', async () => {
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      service: alwaysFails
    });
    expect(await screen.findByText('Unable to load this page')).toBeInTheDocument();
  });

  it('empty: shows EmptyState when there are no ASNs or confirmed POs', async () => {
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      service: nothingToShip
    });
    expect(await screen.findByText('No shipments yet')).toBeInTheDocument();
  });

  // BL-84 (WCAG 1.3.1) — the page went h1 → h3: the list's "Advance Ship
  // Notices" heading skipped a level under the page title.
  it('BL-84: one h1, and no heading level is skipped', async () => {
    const { container } = renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    await screen.findByText('ASN-2025-00211');
    const headings = [...container.querySelectorAll('h1,h2,h3,h4,h5,h6')];
    expect(headings.filter((h) => h.tagName === 'H1')).toHaveLength(1);
    const levels = headings.map((h) => Number(h.tagName.slice(1)));
    for (let i = 1; i < levels.length; i += 1) {
      expect(
        levels[i] - levels[i - 1],
        `heading order skipped at ${headings[i]?.textContent}`
      ).toBeLessThanOrEqual(1);
    }
    // The list section is an h2 beneath the page title.
    expect(
      screen.getByRole('heading', { level: 2, name: /Advance Ship Notices/ })
    ).toBeInTheDocument();
  });
});

describe('SupplierShipments — ASN verbs (Step 4 batch i)', () => {
  /** @type {QueryScope} */
  const supScope = {
    personaType: 'supplier',
    supplierId: 'sup-007',
    businessRoles: PERSONA_SYSTEM_ROLES.supplier
  };

  it('chain: confirm PO → create ASN (creation-shape) → submit (Draft→Submitted)', async () => {
    // Confirm PO-2025-00108 so it is a Confirmed PO awaiting an ASN.
    await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_po_confirm',
      entity: 'purchaseOrder',
      entityId: 'po-008',
      payload: { confirmedQuantities: [150000] }
    });
    // BL-463b — the confirmed delivery needs its batch data before an ASN.
    await seedBatch('co-0013', 'po-008', 'li-008a', 95000);

    // Creation verb: no input id; the store assigns the ASN number (no fabrication).
    const createRes = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_create',
      entity: 'advanceShipNotice',
      payload: {
        poReference: 'PO-2025-00108',
        // BL-475 — directMaterial PO-2025-00108 is on the call-off route: an
        // ASN names a confirmed call-off on it (CO-2026-0013).
        callOffId: 'co-0013',
        carrier: 'Sample Courier',
        trackingNumber: 'SMPL123',
        eta: '2026-05-10',
        // AIB-1 BR-04 (BL-348) — the Surat Jalan. BL-474 — the hub assigns the
        // sequence at submit, so the caller sends none.
        externalId: 'SJ-TEST-38'
      }
    });
    expect(createRes.status).toBe('done');
    expect(createRes.entityId).toMatch(/^ASN-2026-9\d+$/);
    const created = asnStore.get(
      /** @type {NonNullable<typeof createRes.entityId>} */ (createRes.entityId)
    );
    expect(created?.status).toBe('Draft');
    expect(created?.poReference).toBe('PO-2025-00108');
    expect(created?.lineItems.length).toBeGreaterThan(0); // derived from the PO

    // Submit verb: Draft → Submitted. ⚠️ REQ-E07-04 BR-04 changed the premise:
    // a submitted ASN also needs its ship date and a batch number on every line.
    const submitRes = await mockDataService.commands.dispatch(supScope, {
      transitionId: 't_asn_submit',
      entity: 'advanceShipNotice',
      entityId: /** @type {NonNullable<typeof createRes.entityId>} */ (createRes.entityId),
      payload: {
        carrier: 'Sample Courier',
        trackingNumber: 'SMPL123',
        eta: '2026-05-10',
        shipDate: '2026-05-08',
        lines: /** @type {import('@services/data/types').ASN} */ (created).lineItems.map((l) => ({
          materialCode: l.materialCode,
          shippedQty: l.shippedQty,
          // BL-462b — the batch data's lot (LOT-SHIP); another lot would be a
          // changed batch and need a reason.
          batchNumber: 'LOT-SHIP'
        }))
      }
    });
    expect(submitRes.status).toBe('done');
    expect(
      asnStore.get(/** @type {NonNullable<typeof createRes.entityId>} */ (createRes.entityId))
        ?.status
    ).toBe('Submitted');
  });

  it('UI: "Create ASN" on a confirmed PO drafts a store-assigned ASN', async () => {
    // ⚠️ THE SUBJECT MOVED AT BL-139, AND THE REASON IS A FACT ABOUT THE FIXTURE.
    // `PO-2025-00108` was the previous subject because it was confirmed and
    // named no ASN. The receipts now name ASNs the store holds, and `gr-003`
    // names `ASN-2025-00403` on this PO — so it is no longer "awaiting ASN" and
    // cannot be the subject of this claim. `PO-2026-00127` is sup-007's
    // confirmed order that still names none.
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });

    // The confirmed PO surfaces in the "awaiting ASN" panel with a Create action.
    // ⚠️ SCOPED TO THE PANEL AND TO ITS OWN ROW — sup-007 has several confirmed
    // orders with open quantity (the demo-data walkthrough set), so the panel
    // offers several Create actions and a bare `findByText` could match the ASN
    // table instead. The panel is the only surface the claim is about.
    const heading = await screen.findByText(/confirmed purchase orders? awaiting ASN/);
    const panel = /** @type {HTMLElement} */ (heading.closest('section'));
    const cell = within(panel).getByText('PO-2026-00127');
    const row = /** @type {HTMLElement} */ (cell.closest('div') ?? cell.parentElement);
    fireEvent.click(within(row).getByRole('button', { name: 'Create ASN' }));

    // A Draft ASN was created for that PO — store re-derives; no fabricated id.
    await waitFor(() =>
      expect(asnStore.all().some((a) => a.poReference === 'PO-2026-00127')).toBe(true)
    );
    const done = commandAuditSink.byEvent('t_asn_create').filter((e) => e.outcome === 'done');
    expect(done).toHaveLength(1);
    expect(done[0].actor).toBe('supplier:sup-007');
  });

  it('UI: a value-limit callOffs PO sends the supplier to its call-offs, not a blind draft (BL-475)', async () => {
    // The value-limit fixture is PO-2026-00128 (sup-003), an mrp PO (BL-475):
    // the awaiting-ASN row offers Go to call-offs, and no ASN is drafted from it.
    const fragrance = {
      ...SUPPLIER,
      supplierId: 'sup-003',
      supplierName: 'Sample Fragrance House Indonesia'
    };
    renderWithProviders(<SupplierShipments />, { identity: fragrance });
    const heading = await screen.findByText(/confirmed purchase orders? awaiting ASN/);
    const panel = /** @type {HTMLElement} */ (heading.closest('section'));
    const cell = within(panel).getByText('PO-2026-00128');
    const row = /** @type {HTMLElement} */ (cell.closest('div') ?? cell.parentElement);
    expect(within(row).getByRole('button', { name: 'Go to call-offs' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Create ASN' })).toBeNull();
    expect(asnStore.all().some((a) => a.poReference === 'PO-2026-00128')).toBe(false);
    expect(commandAuditSink.byEvent('t_asn_create')).toHaveLength(0);
  });

  it('UI: submit drawer with no fields → dispatcher rejects (MISSING_FIELDS, stays Draft)', async () => {
    // Fixture Draft ASN-2025-00215 has blank shipment details.
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    expect(await screen.findByText('ASN-2025-00215')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' })); // opens the drawer
    // Submit without filling tracking / ETA → the requiredFields enforcement rejects.
    fireEvent.click(await screen.findByRole('button', { name: 'Submit ASN' }));
    await waitFor(() =>
      expect(commandAuditSink.byEvent('t_asn_submit').some((e) => e.outcome === 'failed')).toBe(
        true
      )
    );
    expect(asnStore.get('ASN-2025-00215')?.status).toBe('Draft');
  });

  it('UI: submit drawer WITH fields → Submitted (list re-derives)', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    expect(await screen.findByText('ASN-2025-00215')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    // ⚠️ REQ-E07-04 changed the premise: the field reads "Tracking or vehicle
    // number", and BR-04 adds the ship date and a batch number per line.
    fireEvent.change(await screen.findByLabelText('Tracking or vehicle number'), {
      target: { value: 'SMPL999' }
    });
    fireEvent.change(screen.getByLabelText('Ship date'), { target: { value: '2026-05-18' } });
    fireEvent.change(screen.getByLabelText('Estimated arrival'), {
      target: { value: '2026-05-20' }
    });
    // AIB-1 BR-04 (BL-348) — the Surat Jalan. BL-474 — the hub assigns the
    // sequence at submit; the drawer shows the notice, not an input.
    expect(screen.queryByLabelText('Sequence')).toBeNull();
    expect(screen.getByText('Assigned when you submit')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Surat Jalan (External ID)'), {
      target: { value: 'SJ-TEST-39' }
    });
    for (const batch of screen.getAllByLabelText(/^Batch number for /)) {
      fireEvent.change(batch, { target: { value: 'BATCH-99' } });
    }
    const expectedSequence = nextFreeSequence(
      asnStore.all().filter((a) => a.supplierId === 'sup-007')
    );
    fireEvent.click(screen.getByRole('button', { name: 'Submit ASN' }));
    await waitFor(() => expect(asnStore.get('ASN-2025-00215')?.status).toBe('Submitted'));
    expect(asnStore.get('ASN-2025-00215')?.sequence).toBe(expectedSequence);
    expect(
      commandAuditSink.byEvent('t_asn_submit').filter((e) => e.outcome === 'done')
    ).toHaveLength(1);
  });

  it('AIB-2 (BL-350) — the supplier sees the Expeditor’s acknowledgment on its ASN', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    const cell = await screen.findByText('ASN-2025-00198');
    const row = /** @type {HTMLElement} */ (cell.closest('tr'));
    fireEvent.click(within(row).getByRole('button', { name: 'Expand' }));
    const line = await screen.findByTestId('asn-acknowledgment-ASN-2025-00198');
    expect(line).toHaveTextContent('Acknowledged by Expeditor at');
  });

  it('submit rejection copy is human-readable with the code retained (i18n)', () => {
    const desc = i18n.t('asn.submit.missingFields', { code: 'MISSING_FIELDS:eta' });
    expect(desc).toContain('Carrier, tracking number and ETA are required');
    expect(desc).toContain('MISSING_FIELDS:eta');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// THE DISCREPANCY CELL — a button that lied, replaced by the wait.
//
// It rendered "Resolve", fired an info toast reading "Discrepancy handling
// pending", and changed nothing. Both halves were false: the verb has been
// dispatchable since it was authored, and its atom `asn:flag` sits in the
// buyer's `receiving` lane, which NO supplier lane holds — so the act was never
// the supplier's to take however well it had been wired.
// ─────────────────────────────────────────────────────────────────────────────

describe('a flagged ASN shows the supplier a wait, not a false commit', () => {
  it('⚠️ IT REACHES THE ROW FIRST — the seeded ASN really is in Discrepancy here', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    expect(await screen.findByText('ASN-2025-00201')).toBeInTheDocument();
    expect(asnStore.get('ASN-2025-00201')?.status).toBe('Discrepancy');
  });

  it('the notice stands where the button stood, and names the dock', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    await screen.findByText('ASN-2025-00201');
    const notice = screen.getByTestId('handoff-asn-resolve');
    expect(notice).toHaveAttribute('data-handoff', 'withheld');
    expect(notice).toHaveTextContent('Awaiting Receiving');
  });

  it('no Resolve button survives on this side', async () => {
    renderWithProviders(<SupplierShipments />, { identity: SUPPLIER });
    await screen.findByText('ASN-2025-00201');
    expect(screen.queryByRole('button', { name: 'Resolve' })).not.toBeInTheDocument();
  });

  it('⚠️ THE FALSE STRINGS ARE GONE FROM BOTH LOCALES, NOT REPURPOSED', () => {
    // §82's lesson: a stale key is a finding, a repurposed one is a lie with
    // provenance. These described a state that no longer exists, so they are
    // DELETED. i18next returns the key itself when nothing resolves.
    for (const lng of ['en', 'id']) {
      for (const key of ['asn.discrepancy.deferred.title', 'asn.discrepancy.deferred.desc']) {
        expect(i18n.getFixedT(lng)(key)).toBe(key);
      }
    }
    // The control (§39): a key that DOES exist must not report as missing by
    // this same instrument, or the assertion above proves nothing. It is a key
    // with a REAL consumer on this page (the page's breadcrumb) — using the
    // now-orphaned `action.resolve` as the control would have kept a dead
    // string alive purely to serve the test that proves another string is gone.
    // (BL-233 moved the discrepancy KPI tile, the earlier control, to the glossary.)
    expect(i18n.getFixedT('en')('supplierShipments.crumb.shipments')).toBe('SHIPMENTS & ASN');
    expect(i18n.getFixedT('id')('supplierShipments.crumb.shipments')).toBe('PENGIRIMAN & ASN');
    // And the button's own label is gone too — the affordance and its word left
    // together, so no future reader finds a "Resolve" string looking for a home.
    for (const lng of ['en', 'id']) {
      expect(i18n.getFixedT(lng)('supplierShipments.action.resolve')).toBe(
        'supplierShipments.action.resolve'
      );
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// BL-325 — the deep link seeds the wizard from the receipts read too.
//
// `?tab=create&po=<id>` seeded the form and latched `startedFor` once the
// call-offs read settled. If the receipts read had not resolved by then, the
// seed used an EMPTY receipt list — so the kept-open quantity was missing — and
// the latch prevented any correction. The receipts read is one of the reads
// `poSelection` derives from, so the seed must wait for it.
// ─────────────────────────────────────────────────────────────────────────────

describe('deep link — the seed waits for every read it derives from', () => {
  /** @type {QueryScope} */
  const supScope = {
    personaType: 'supplier',
    supplierId: 'sup-007',
    businessRoles: PERSONA_SYSTEM_ROLES.supplier
  };

  it('does not latch a seed while the receipts read is still pending', async () => {
    // BL-139 — PO-2025-00107 opens at 80,000, not 200,000: `gr-002` covers
    // ASN-2025-00402's 120,000 in full, and the receipt is the authority. So
    // the ASN here ships the 80,000 that is open, and a kept-open receipt for
    // 76,000 leaves 4,000 owed — what the addressed wizard must propose.
    // BL-462b — the draft ASN is added to the store directly, so co-0006 keeps
    // NO batch data: the wizard's line then comes from the PO seed (the
    // reopened quantity), which is what this claim is about. (With batch data
    // the line is filled from the batch data instead — AC-1.)
    asnStore.add({
      asnNumber: 'ASN-2026-9325',
      supplierId: 'sup-007',
      poReference: 'PO-2025-00107',
      status: 'Draft',
      carrier: 'Sample Courier',
      trackingNumber: '',
      eta: '2026-09-03',
      details: {
        originCity: 'Bekasi, ID',
        destinationWarehouse: 'NDC Jatake 6, Tangerang',
        totalCartons: 0,
        grossWeightKg: 0,
        temperatureRequirement: 'Ambient'
      },
      lineItems: [
        {
          materialCode: 'PK-PETB-8801',
          description: 'PET Bottle 200ml Frosted',
          orderedQty: 80_000,
          shippedQty: 80_000,
          lotNumber: '',
          uom: 'PCS'
        }
      ]
    });
    const created = { entityId: 'ASN-2026-9325' };
    goodsReceiptStore.add({
      id: 'gr-bl325',
      grNumber: 'GR-2026-925',
      asnId: 'shp-bl325',
      asnNumber: /** @type {string} */ (created.entityId),
      poNumber: 'PO-2025-00107',
      supplierId: 'sup-007',
      supplierName: 'PT Sample Packaging Indonesia',
      receivedDate: '2026-11-17',
      receivedBy: 'Warehouse Supervisor',
      status: 'Approved',
      disposition: 'Accept',
      inspectionResults: [
        {
          materialCode: 'PK-PETB-8801',
          description: 'PET Bottle 200ml Frosted',
          qtyExpected: 80_000,
          qtyReceived: 76_000,
          qtyAccepted: 76_000,
          qtyRejected: 0,
          visualCheck: 'Pass',
          packagingCheck: 'Pass'
        }
      ]
    });

    // Defer the receipts read. The PO read is chained behind the ASN read, so
    // the effect's first eligible run is exactly "every read but receipts has
    // resolved" — the race the defect needs.
    /** @type {() => void} */
    let markAsnsRead = () => {};
    const asnsRead = new Promise((resolve) => {
      markAsnsRead = () => resolve(undefined);
    });
    /** @type {(value: Awaited<ReturnType<typeof mockDataService.procurement.getGoodsReceipts>>) => void} */
    let releaseReceipts = () => {};
    /** @type {Promise<Awaited<ReturnType<typeof mockDataService.procurement.getGoodsReceipts>>>} */
    const receiptsRead = new Promise((resolve) => {
      releaseReceipts = resolve;
    });
    /**
     * @param {QueryScope} scope
     * @param {Parameters<typeof mockDataService.procurement.getASNs>[1]} [filter]
     */
    const readAsns = async (scope, filter) => {
      const res = await mockDataService.procurement.getASNs(scope, filter);
      markAsnsRead();
      return res;
    };
    /**
     * @param {QueryScope} scope
     * @param {Parameters<typeof mockDataService.procurement.getPurchaseOrders>[1]} [filter]
     */
    const readPurchaseOrders = async (scope, filter) => {
      await asnsRead;
      return mockDataService.procurement.getPurchaseOrders(scope, filter);
    };
    /** @type {IDataService} */
    const service = {
      ...mockDataService,
      procurement: new Proxy(mockDataService.procurement, {
        get(target, prop, receiver) {
          if (prop === 'getASNs') return readAsns;
          if (prop === 'getPurchaseOrders') return readPurchaseOrders;
          if (prop === 'getGoodsReceipts') return () => receiptsRead;
          const value = Reflect.get(target, prop, receiver);
          return typeof value === 'function' ? value.bind(target) : value;
        }
      })
    };
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderWithProviders(<SupplierShipments />, {
      identity: SUPPLIER,
      route: '/supplier/shipments?tab=create&po=po-007&callOff=co-0006',
      service,
      queryClient
    });

    // Every OTHER read settles; the page still shows Loading on the receipts.
    await waitFor(() => {
      const stillPending = queryClient
        .getQueryCache()
        .getAll()
        .filter((q) => !q.queryKey.includes('goodsReceipts'))
        .filter((q) => q.state.status === 'pending');
      expect(stillPending).toEqual([]);
    });
    expect(screen.getByText('Loading…')).toBeInTheDocument();

    // Resolve the receipts read. The seed must not already be latched without it.
    releaseReceipts(await mockDataService.procurement.getGoodsReceipts(supScope));

    expect((await screen.findAllByText('PO-2025-00107')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    // The seeded line carries the reopened 4,000 — not the empty seed the
    // pending receipts read produced.
    expect(screen.getByLabelText('Shipped quantity for PK-PETB-8801')).toHaveValue('4000');
  });
});
