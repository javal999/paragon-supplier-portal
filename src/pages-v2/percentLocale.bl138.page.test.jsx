// BL-138 — a percentage follows the interface language, as a quantity does:
// "2.10%" in English, "2,10%" in Indonesian. These screens printed the English
// point in both.

import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { formatPercent, formatPercentText } from '@lib/format';
import { BUYER, renderWithProviders, SUPPLIER } from '@test/test-utils';
import BuyerCallOffs from './BuyerCallOffs';
import BuyerCommitments from './BuyerCommitments';
import BuyerDataHealth from './BuyerDataHealth';
import BuyerGoodsReceipt from './BuyerGoodsReceipt';
import BuyerSafetyStock from './BuyerSafetyStock';
import BuyerScorecard from './BuyerScorecard';
import SupplierCallOffs from './SupplierCallOffs';
import SupplierPerformance from './SupplierPerformance';
import { PriceCheckCell } from './invoices/InvoiceCollaboration';
import ReceiptToleranceNote from './receipts/ReceiptToleranceNote';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

/** A percentage with an English point. A material name such as "Glycerin 99.5%" is data. */
const englishPoint = () =>
  (document.body.textContent ?? '')
    .replace(/(Glycerin|Acid|USP|Grade) (USP )?99\.5%/g, '')
    .match(/\d\.\d+%/g);

describe('formatPercent', () => {
  it('keeps the digits and changes only the separator', async () => {
    expect([formatPercent(2.1, 2), formatPercent(-9.6, 1), formatPercent(0, 1)]).toEqual([
      '2.10%',
      '-9.6%',
      '0.0%'
    ]);
    expect([formatPercent(5), formatPercent(2.5), formatPercent(null)]).toEqual([
      '5%',
      '2.5%',
      '—'
    ]);
    await i18n.changeLanguage('id');
    expect([formatPercent(2.1, 2), formatPercent(-9.6, 1), formatPercent(2.5)]).toEqual([
      '2,10%',
      '-9,6%',
      '2,5%'
    ]);
    expect([
      formatPercentText('97.8%'),
      formatPercentText('1.0%'),
      formatPercentText('42 hrs')
    ]).toEqual(['97,8%', '1,0%', '42 hrs']);
  });
});

describe.each([
  ['PTI goods receipts', <BuyerGoodsReceipt key="p" />, BUYER],
  ['PTI call-offs', <BuyerCallOffs key="p" />, BUYER],
  ['PTI commitments', <BuyerCommitments key="p" />, BUYER],
  ['safety stock', <BuyerSafetyStock key="p" />, BUYER],
  ['data health', <BuyerDataHealth key="p" />, BUYER],
  ['scorecard', <BuyerScorecard key="p" />, BUYER],
  ['supplier call-offs', <SupplierCallOffs key="p" />, SUPPLIER],
  ['my performance', <SupplierPerformance key="p" />, SUPPLIER]
])('%s', (_name, page, identity) => {
  // The shape is asserted, not a sample figure: new sample data must not break it.
  it('shows the percentage the way each language writes it', async () => {
    renderWithProviders(page, { identity });
    await waitFor(() => expect(document.body.textContent).toMatch(/\d\.\d+%/), { timeout: 4000 });
    cleanup();
    await i18n.changeLanguage('id');
    renderWithProviders(page, { identity });
    await waitFor(() => expect(document.body.textContent).toMatch(/\d,\d+%/), { timeout: 4000 });
    expect(englishPoint()).toBeNull();
  });
});

describe('the invoice price check and the receipt note', () => {
  it('writes 2.10% as 2,10% in Indonesian', async () => {
    await i18n.changeLanguage('id');
    renderWithProviders(
      <>
        <PriceCheckCell
          testId="price"
          check={
            /** @type {import('@services/transitions').PriceCheck} */ ({
              rule: 'standard',
              outcome: 'overPercent',
              held: true,
              difference: 2_100_000,
              percent: 2.1
            })
          }
        />
        <ReceiptToleranceNote
          testId="note"
          line={{
            materialCode: 'X',
            difference: -1050,
            differencePct: 2.1,
            qtyOutcome: 'shortWithin'
          }}
        />
      </>
    );
    expect(screen.getByTestId('price')).toHaveTextContent('2,10%');
    expect(screen.getByTestId('note')).toHaveTextContent('2,10%');
  });
});
