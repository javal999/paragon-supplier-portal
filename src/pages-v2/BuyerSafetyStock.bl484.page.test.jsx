// BL-484 (PEX-13 BR-05) on Safety stock targets: with the protection buffer
// switched off, the column reads "Switched off" and ROP Order drops by the buffer.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { systemRopFigures } from '@services/data/mock/osipRopReadModel';
import { ltpInputStore } from '@services/data/mock/stores/ltpInputStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { hubWeeks } from '@services/transitions/demandAnticipationRules';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import { formatNumber } from '@lib/format';
import i18n from '@lib/i18n';
import BuyerSafetyStock from './BuyerSafetyStock';

const MAT = 'RM-STEAR-7300';
const SUP = 'sup-002';
const ID = `sst-buffers-${SUP}`;

const resetAll = () => {
  sdcClock.reset();
  ltpInputStore.reset();
  osipParamStore.reset();
};
beforeEach(resetAll);
afterEach(async () => {
  resetAll();
  await i18n.changeLanguage('en');
});

const load = async () => {
  for (const [series, qty] of /** @type {const} */ ([
    ['A', 10_000],
    ['B', 13_000]
  ])) {
    const res = await new MockCommandService().dispatch(
      { personaType: 'buyer', supplierId: null, businessRoles: ['planning'], actor: NO_PERSON },
      {
        transitionId: 't_ltpinput_set',
        entity: 'ltpInput',
        entityId: `upload|${MAT}|${series}`,
        payload: {
          weeks: Object.fromEntries(hubWeeks(sdcClock.now(), 26).map((w) => [w, qty])),
          sourceFile: `${series}.csv`
        }
      }
    );
    expect(res.status, res.reason).toBe('done');
  }
};

describe('BL-484 · Safety stock targets', () => {
  it.each([
    ['en', 'Switched off'],
    ['id', 'Dimatikan']
  ])('%s: the column reads "%s" and ROP Order drops by the buffer', async (lang, off) => {
    await i18n.changeLanguage(lang);
    await load();
    const rop = systemRopFigures().get(`${SUP}|${MAT}`)?.ropOrder;
    const value = Number(rop?.value);
    const buffer = Number(rop?.protection);
    expect(buffer).toBeGreaterThan(0);

    renderWithProviders(<BuyerSafetyStock />, {
      identity: BUYER,
      route: `/buyer/safety-stock?material=${MAT}`
    });
    const panel = await screen.findByTestId('sst-rop-detail', {}, { timeout: 15000 });
    expect(await screen.findByTestId(`${ID}-protection`)).toHaveTextContent(formatNumber(buffer));
    expect(screen.getByTestId(`${ID}-rop-order`)).toHaveTextContent(`${formatNumber(value)} KG`);

    fireEvent.click(within(panel).getByTestId('pex-switch-protectionBufferOn-toggle'));
    fireEvent.change(within(panel).getByTestId('pex-switch-protectionBufferOn-reason'), {
      target: { value: 'Planner reviewed the buffer' }
    });
    fireEvent.click(within(panel).getByTestId('pex-switch-protectionBufferOn-save'));

    await waitFor(() => expect(screen.getByTestId(`${ID}-protection`)).toHaveTextContent(off));
    const dropped = `${formatNumber(value - buffer)} KG`;
    expect(screen.getByTestId(`${ID}-rop-order`)).toHaveTextContent(dropped);
    expect(screen.getByTestId(`sst-rop-ropOrder-${MAT}-${SUP}`)).toHaveTextContent(dropped);
  });
});
