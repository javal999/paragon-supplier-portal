// BL-429 on the screen — the SAP wide export on the batch LTP upload: the
// preview of a packaging and a raw material file, what uploads on confirm, what
// is skipped and why, a refusal in the planner's words, and the 50-a-page list.
// Every figure and unknown code is made up; the known codes are seeded members.

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { forecastVersionStore } from '@services/data/mock/stores/forecastHubStores';
import { consumptionStore } from '@services/data/mock/stores/consumptionStore';
import { ltpInputStore } from '@services/data/mock/stores/ltpInputStore';
import { sdcClock } from '@services/sdc';
import i18n from '@lib/i18n';
import BuyerDemandAnticipation from './BuyerDemandAnticipation';

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const PACK_KNOWN = ['PK-PETB-8802', 'PK-PETB-8801'];
const RAW_KNOWN = ['RM-STEAR-7300', '2000028400'];
const UNKNOWN = 'MADE-UP-0001';

beforeEach(() => {
  sdcClock.reset();
  demandAnticipationStore.reset();
  forecastVersionStore.reset();
  consumptionStore.reset();
  ltpInputStore.reset();
});
afterEach(() => {
  ltpInputStore.reset();
  sdcClock.reset();
  void i18n.changeLanguage('en');
});

const PACK_HEAD =
  'FG Code,FG Description,Component Code,CompntDescription,40.2026,41.2026,UoM,Scrap %';
const RAW_HEAD =
  'FG Code,SFG Code,SFG Description,Component Code,CompntDescription,40.2026,41.2026,UoM';

/** @param {string} component @param {string} a @param {string} b @param {string} [uom] */
const packRow = (component, a, b, uom = 'PC') =>
  `FG-1,"Made-up cream, 30 ml",${component},Made-up part,${a},${b},${uom},0`;
/** @param {string} component @param {string} sfg @param {string} a */
const rawRow = (component, sfg, a) => `FG-1,${sfg},Made-up base,${component},Made-up oil,${a},,KG`;

/** @param {'A' | 'Festive' | 'B'} series @param {string} text @param {string} fileName */
const uploadFile = async (series, text, fileName) => {
  const label = series === 'A' ? 'LTP A' : series === 'Festive' ? 'LTP Festive' : 'LTP B';
  fireEvent.click(screen.getByRole('tab', { name: label }));
  const input = await screen.findByTestId(`ltp-batch-file-${series}`);
  const file = new File([text], fileName, { type: 'text/csv' });
  if (typeof file.text !== 'function')
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(text) });
  fireEvent.change(input, { target: { files: [file] } });
};

const open = async () => {
  renderWithProviders(<BuyerDemandAnticipation />, {
    identity: PLANNER,
    route: '/buyer/demand-anticipation'
  });
  await screen.findByTestId('ltp-inputs');
};

describe('BL-429 — SAP files on the LTP screens', () => {
  it.each([
    [
      'packaging',
      PACK_KNOWN,
      [
        PACK_HEAD,
        packRow(PACK_KNOWN[0], '10', '0'),
        packRow(PACK_KNOWN[0], '5', ''),
        packRow(PACK_KNOWN[1], '7', '8'),
        packRow(UNKNOWN, '1', '2')
      ],
      { '2026-09-28': 15, '2026-10-05': 0 }
    ],
    [
      'raw material',
      RAW_KNOWN,
      [
        RAW_HEAD,
        rawRow(RAW_KNOWN[0], 'SFG-A', '1.5'),
        rawRow(RAW_KNOWN[0], 'SFG-B', '2'),
        rawRow(RAW_KNOWN[1], 'SFG-A', '4'),
        rawRow(UNKNOWN, 'SFG-A', '1')
      ],
      { '2026-09-28': 3.5, '2026-10-05': 0 }
    ]
  ])(
    'a %s file uploads the known components in LTP A and lists the unknown one as skipped',
    async (layout, known, lines, firstWeeks) => {
      await open();
      await uploadFile('A', lines.join('\r\n'), 'sap.csv');
      const summary = await screen.findByTestId('ltp-sap-summary-A');
      expect(summary).toHaveTextContent(`SAP ${layout}`);
      expect(summary).toHaveTextContent('Data rows: 4');
      expect(summary).toHaveTextContent('40.2026 to 41.2026');
      expect(summary).toHaveTextContent('2 will upload, 1 will be skipped');
      expect(summary).toHaveTextContent('different BOM alternatives');
      expect(screen.getByTestId(`ltp-sap-skipped-A-${UNKNOWN}`)).toHaveTextContent('Skipped');
      expect(screen.queryByTestId(`ltp-sap-totals-A-${UNKNOWN}`)).toBeNull();
      fireEvent.click(screen.getByTestId(`ltp-sap-totals-toggle-A-${UNKNOWN}`));
      expect(screen.getByTestId(`ltp-sap-totals-A-${UNKNOWN}`)).toHaveTextContent('2026-09-28');
      fireEvent.click(screen.getByTestId('ltp-batch-confirm-A'));
      await waitFor(() => expect(ltpInputStore.all()).toHaveLength(2));
      expect(ltpInputStore.all().map((r) => [r.materialCode, r.series, r.sourceFile])).toEqual(
        known.map((code) => [code, 'A', 'sap.csv'])
      );
      expect(ltpInputStore.all()[0].weeks).toEqual(firstWeeks);
    }
  );

  it.each(/** @type {const} */ (['Festive', 'B']))('the LTP %s screen takes it too', async (s) => {
    await open();
    await uploadFile(s, [PACK_HEAD, packRow(PACK_KNOWN[0], '1', '2')].join('\n'), 'sap.csv');
    fireEvent.click(await screen.findByTestId(`ltp-batch-confirm-${s}`));
    await waitFor(() => expect(ltpInputStore.all().map((r) => r.series)).toEqual([s]));
  });

  it.each(['en', 'id'])('the done message names the series once (%s)', async (lang) => {
    await i18n.changeLanguage(lang);
    for (const s of ['A', 'Festive', 'B']) {
      const text = i18n.t('ltpIn.batchDone', {
        series: i18n.t(`ltpIn.series.${s}`),
        count: 2
      });
      expect(text.startsWith(`LTP ${s} `)).toBe(true);
      expect(text).not.toContain('LTP LTP');
    }
  });

  it('with nothing to upload the preview shows and confirm is unavailable', async () => {
    await open();
    await uploadFile(
      'A',
      [
        PACK_HEAD,
        packRow(UNKNOWN, '1', '2'),
        packRow(PACK_KNOWN[0], '1', '2', 'PC'),
        packRow(PACK_KNOWN[0], '1', '2', 'KG')
      ].join('\n'),
      'sap.csv'
    );
    expect(await screen.findByTestId(`ltp-sap-skipped-A-${PACK_KNOWN[0]}`)).toHaveTextContent(
      'different units (PC, KG)'
    );
    expect(screen.getByTestId('ltp-batch-confirm-A')).toBeDisabled();
  });

  it('refuses in words that name the line and the week column, in EN and ID', async () => {
    const text = [
      PACK_HEAD,
      packRow(PACK_KNOWN[0], '1', '2'),
      packRow(PACK_KNOWN[0], '1', '"1,200"')
    ].join('\n');
    await open();
    await uploadFile('A', text, 'sap.csv');
    expect(await screen.findByTestId('ltp-batch-problem-A')).toHaveTextContent(
      'line 3, column 41.2026: "1,200"'
    );
    expect(screen.queryByTestId('ltp-batch-confirm-A')).toBeNull();
    await i18n.changeLanguage('id');
    await uploadFile('A', text, 'sap.csv');
    await waitFor(() =>
      expect(screen.getByTestId('ltp-batch-problem-A')).toHaveTextContent('baris 3, kolom 41.2026')
    );
  });

  it('shows 50 components at a time and reaches the rest', async () => {
    const rows = Array.from({ length: 120 }, (_, i) => packRow(`MADE-UP-${i}`, '1', '1'));
    await open();
    await uploadFile('A', [PACK_HEAD, ...rows].join('\n'), 'sap.csv');
    await screen.findByTestId('ltp-sap-summary-A');
    const listed = () => screen.getAllByTestId(/^ltp-sap-skipped-A-/);
    expect(listed()).toHaveLength(50);
    expect(screen.getByTestId('ltp-sap-prev-A')).toBeDisabled();
    fireEvent.click(screen.getByTestId('ltp-sap-next-A'));
    fireEvent.click(screen.getByTestId('ltp-sap-next-A'));
    expect(listed()).toHaveLength(20);
    expect(screen.getByTestId('ltp-sap-range-A')).toHaveTextContent('101 to 120 of 120');
    expect(screen.getByTestId('ltp-sap-next-A')).toBeDisabled();
  });
});
