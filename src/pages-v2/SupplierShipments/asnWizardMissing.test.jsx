import { describe, it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@test/test-utils';
import '@lib/i18n';
import { DECLARED_PRESENT } from '@services/data/fixturePresent';
import { EMPTY_FORM } from './const';
import { missingDeliveryFields, missingLogistics, newAsnForm } from './utils';
import WizardDetailsStep from './components/WizardDetailsStep';

// BL-303 (UL-05, UI layering review 2026-11). On GitLab main a8eecbc7 the ASN
// wizard's Next stayed disabled with Carrier, Ship date and Estimated arrival
// filled, because the step rule also required the tracking number, which the
// form did not mark; and the ship date opened on 2026-04-07.
//
// UCX-P3 (BL-364) — the details step names EVERY missing field in ONE message
// (UCX-F8, UCX-F32), marks the batch column required, and explains Surat Jalan
// with a visible hint (UCX-D30: no (i) tip on a form field).
// BL-474 — the hub assigns the sequence at submit; the form shows the notice.

const MATERIAL = 'PK-PETB-8801';

/** @param {Partial<import('./const').AsnForm>} patch */
const form = (patch) => ({ ...newAsnForm(), ...patch });

/** The open line the step lists. */
const open = [
  { materialCode: MATERIAL, description: 'PET Bottle 200ml Frosted', uom: 'PCS', open: 10_000 }
];

/**
 * The read the step receives: one carried line with no batch, and whatever
 * sequence read the case needs.
 * @param {any} [sequenceRead]
 * @returns {any}
 */
const readOf = (sequenceRead = null) => ({
  complete: false,
  onlyShelfLife: false,
  overCount: 0,
  aboveAvailable: [],
  sequenceRead,
  lines: [
    {
      line: open[0],
      input: { materialCode: MATERIAL, shippedQty: 10_000, batchNumber: '' },
      refusal: 'batch',
      qtyOk: true,
      over: false,
      batchSource: 'declared',
      aboveAvailable: null,
      shelfLife: null
    }
  ]
});

/**
 * @param {import('./const').AsnForm} f
 * @param {any} [read]
 * @param {{ updateForm?: (p: Partial<import('./const').AsnForm>) => void; withLine?: boolean }} [opts]
 */
const renderStep = (f, read = readOf(), opts = {}) =>
  renderWithProviders(
    <WizardDetailsStep
      form={f}
      updateForm={opts.updateForm ?? (() => {})}
      onLineChange={() => {}}
      wizardOpenLines={opts.withLine === false ? [] : open}
      wizardRead={read}
      declaredBatches={{}}
    />
  );

/** The complete logistics-only form, before UCX-P3's inbound fields. */
const logisticsOnly = () =>
  form({ carrier: 'Sample Express', trackingNumber: 'TRK-1', eta: '2026-09-28' });

describe('ASN wizard step 2 says what blocks Next (BL-303)', () => {
  it('the ship date opens on the hub today, not 2026-04-07', () => {
    expect(EMPTY_FORM.shipDate).toBe(DECLARED_PRESENT);
    expect(EMPTY_FORM.shipDate).not.toBe('2026-04-07');
  });

  it('names the tracking number when it is the only logistics gap', () => {
    const f = form({
      carrier: 'Sample Express',
      eta: '2026-09-28',
      shipDate: '2026-09-25',
      externalId: 'SJ-1'
    });
    expect(missingLogistics(f)).toEqual(['tracking']);
    renderStep(f, { ...readOf(), lines: [] }, { withLine: false });
    expect(screen.getByTestId('asn-wizard-missing')).toHaveTextContent(
      'To continue, fill in: Tracking or vehicle number.'
    );
    // The required marker is drawn after the label, as "Carrier *" reads.
    expect(screen.getByText('Tracking or vehicle number').className).toContain(
      "after:content-['_*']"
    );
    expect(screen.getByLabelText(/Tracking or vehicle number/)).toHaveAttribute(
      'aria-required',
      'true'
    );
  });

  it('says the arrival is before the ship date', () => {
    const f = form({
      carrier: 'Sample Express',
      trackingNumber: 'TRK-1',
      shipDate: '2026-09-25',
      eta: '2026-09-20',
      externalId: 'SJ-1'
    });
    expect(missingLogistics(f)).toEqual(['etaBeforeShip']);
    renderStep(f, { ...readOf(), lines: [] }, { withLine: false });
    expect(screen.getByTestId('asn-wizard-missing')).toHaveTextContent(
      'Estimated arrival is before the ship date.'
    );
  });

  it('shows nothing once every field is complete', () => {
    const f = form({
      carrier: 'Sample Express',
      trackingNumber: 'TRK-1',
      shipDate: '2026-09-25',
      eta: '2026-09-28',
      externalId: 'SJ-1'
    });
    renderStep(f, { ...readOf(), lines: [] }, { withLine: false });
    expect(screen.queryByTestId('asn-wizard-missing')).toBeNull();
  });
});

describe('UCX-P3 — one message names every missing field (UCX-F8, UCX-F32)', () => {
  it('names logistics, Surat Jalan and the line without a batch in one sentence', () => {
    const f = form({ carrier: 'Sample Express' }); // no tracking, ETA, SJ
    expect(missingDeliveryFields(f, readOf())).toEqual([
      'tracking',
      'eta',
      'externalId',
      `batch:${MATERIAL}`
    ]);
    renderStep(f);
    expect(screen.getByTestId('asn-wizard-missing')).toHaveTextContent(
      'To continue, fill in: Tracking or vehicle number, Estimated arrival, Surat Jalan (External ID), Batch number for PK-PETB-8801.'
    );
    // ONE message: the second paragraph the two used to be does not exist.
    expect(screen.queryByTestId('asn-wizard-missing-inbound')).toBeNull();
  });

  it('marks the batch column required, like every required field', () => {
    renderStep(logisticsOnly(), readOf(), { withLine: true });
    const header = screen.getByText('Batch number').closest('th');
    expect(header?.className).toContain("after:content-['_*']");
  });
});

describe('BL-474 — the sequence is assigned by the hub, not typed on the form', () => {
  it('shows "Assigned when you submit" with no sequence input and no numbers in use', () => {
    renderStep(
      form({
        carrier: 'Sample Express',
        trackingNumber: 'TRK-1',
        eta: '2026-09-28',
        externalId: 'SJ-1'
      }),
      readOf()
    );
    expect(screen.queryByLabelText('Sequence')).toBeNull();
    expect(screen.queryByRole('textbox', { name: /sequence/i })).toBeNull();
    expect(screen.getByText('Assigned when you submit')).toBeInTheDocument();
    expect(screen.queryByTestId('asn-wizard-sequence-in-use')).toBeNull();
    expect(screen.queryByText(/in use:/i)).toBeNull();
    // The notice is plain text, holding no input and no (i) tip button.
    const notice = screen.getByTestId('asn-wizard-sequence-assigned').closest('div');
    expect(notice).not.toBeNull();
    expect(within(/** @type {HTMLElement} */ (notice)).queryByRole('button')).toBeNull();
  });

  it('the Surat Jalan carries its visible hint too', () => {
    renderStep(logisticsOnly(), readOf());
    expect(screen.getByTestId('asn-wizard-external-id-hint')).toHaveTextContent(
      'The number printed on your delivery note (Surat Jalan) for this shipment.'
    );
  });
});

describe('UCX-P3 — the SAP sequence rules still run (UCX-D13)', () => {
  it('with the hub assigning the number, the form has no sequence clash warning to show', () => {
    renderStep(
      form({
        carrier: 'Sample Express',
        trackingNumber: 'TRK-1',
        eta: '2026-09-28',
        externalId: 'SJ-1'
      }),
      readOf({
        ok: true,
        sequenceMissing: false,
        externalIdMissing: false,
        alreadyUsedBy: null,
        lines: []
      })
    );
    expect(screen.queryByTestId('asn-wizard-sequence-used')).toBeNull();
    expect(screen.queryByLabelText('Sequence')).toBeNull();
    expect(screen.getByText('Assigned when you submit')).toBeInTheDocument();
  });

  it('a line that names another PO is still refused with a message that names both POs', () => {
    renderStep(
      form({
        carrier: 'Sample Express',
        trackingNumber: 'TRK-1',
        eta: '2026-09-28',
        externalId: 'SJ-1'
      }),
      readOf({
        ok: false,
        sequenceMissing: false,
        externalIdMissing: false,
        alreadyUsedBy: null,
        lines: [
          {
            materialCode: MATERIAL,
            code: 'po',
            value: '4200000199',
            expected: '4200000113'
          }
        ]
      })
    );
    expect(
      screen.getByText('This line names PO 4200000199 but the sequence names 4200000113.')
    ).toBeInTheDocument();
  });
});
