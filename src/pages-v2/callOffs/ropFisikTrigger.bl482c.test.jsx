// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — AC-11 on the hub-made call-off draft: the figures
// stored on the draft keep the figure of their own moment and say what was
// added: "Includes 145 for Chinese New Year".
// ─────────────────────────────────────────────────────────────────────────────

import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@test/test-utils';
import i18n from '@lib/i18n';
import { RopFisikFigures } from './ropFisikTrigger';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

/** @type {any} */
const draft = {
  id: 'co-x',
  origin: 'ropFisik',
  uom: 'PCS',
  trigger: {
    value: {
      soh: 1_100,
      plants: [{ plant: 'J6', soh: 1_100 }],
      ropFisik: 1_145,
      max: 5_000,
      maxSource: 'entered',
      openSupply: 0,
      room: 3_900,
      quantity: 1_400,
      prQty: 0,
      demandPerDay: 100,
      leadTimeDays: 30,
      flags: [],
      eventStock: [{ supplierId: 'sup-002', kind: 'CNY', pti: 145 }]
    },
    inputs: {},
    rulesVersion: 'test'
  }
};

describe('AC-11 — a call-off drafted during the event keeps the figure of its own moment', () => {
  it('shows ROP Fisik 1,145 with "Includes 145 for Chinese New Year"', () => {
    renderWithProviders(<RopFisikFigures callOff={draft} />);
    expect(screen.getByTestId('calloff-trigger-rop-fisik')).toHaveTextContent('1,145');
    expect(screen.getByTestId('calloff-trigger-event-stock')).toHaveTextContent(
      'Includes 145 for Chinese New Year'
    );
  });

  it('Indonesian: "Termasuk 145 untuk Tahun Baru Imlek"', async () => {
    await i18n.changeLanguage('id');
    renderWithProviders(<RopFisikFigures callOff={draft} />);
    expect(screen.getByTestId('calloff-trigger-event-stock')).toHaveTextContent(
      'Termasuk 145 untuk Tahun Baru Imlek'
    );
  });
});
