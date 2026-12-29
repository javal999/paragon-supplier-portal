// BL-484 (PEX-13 BR-05) on the Demand anticipation page: ROP Order and the PR
// quantity leave out a protection buffer that is switched off. A published week
// shows the figure stored at publication, so it follows at the next publication.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { MockCommandService } from '@services/data/mock/MockCommandService';
import { mockDataService } from '@services/data/mock/mockDataService';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { ltpInputStore } from '@services/data/mock/stores/ltpInputStore';
import { osipParamStore } from '@services/data/mock/stores/osipParamStore';
import { hubWeeks } from '@services/transitions/demandAnticipationRules';
import { sdcClock } from '@services/sdc';
import { NO_PERSON } from '@context/noPerson';
import { formatNumber } from '@lib/format';
import i18n from '@lib/i18n';
import BuyerDemandAnticipation from './BuyerDemandAnticipation';

const MAT = 'RM-STEAR-7300';
const SUP = 'sup-002';
const KEY = `${SUP}-${MAT}`;
/** @type {import('@services/data/types').QueryScope} */
const planning = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};

const resetAll = () => {
  sdcClock.reset();
  ltpInputStore.reset();
  osipParamStore.reset();
  demandAnticipationStore.reset();
};
beforeEach(() => {
  resetAll();
  demandAnticipationStore.all();
});
afterEach(async () => {
  sdcClock.reset();
  resetAll();
  await i18n.changeLanguage('en');
});

/** @param {Parameters<MockCommandService['dispatch']>[1]} vars */
const done = async (vars) => {
  const res = await new MockCommandService().dispatch(planning, vars);
  expect(res.status, res.reason).toBe('done');
};
/** @param {'A' | 'B'} series @param {number} qty */
const upload = (series, qty) =>
  done({
    transitionId: 't_ltpinput_set',
    entity: 'ltpInput',
    entityId: `upload|${MAT}|${series}`,
    payload: {
      weeks: Object.fromEntries(hubWeeks(sdcClock.now(), 26).map((w) => [w, qty])),
      sourceFile: `${series}.csv`
    }
  });
const publish = () =>
  done({
    transitionId: 't_demandanticipation_publish',
    entity: 'demandAnticipation',
    payload: { planningWeek: hubWeeks(sdcClock.now(), 1)[0], agreedFirstOutside: [] }
  });
const switchOff = () =>
  done({
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `protectionBufferOn|${MAT}`,
    payload: { osipParamValue: false, osipParamReason: 'Planner reviewed the buffer' }
  });
const planOf = async () => {
  const row = (await mockDataService.procurement.getDemandAnticipation(planning)).items.find(
    (r) => r.supplierId === SUP && r.materialCode === MAT
  );
  if (!row) throw new Error(`no row ${KEY}`);
  return row.plan;
};
const open = () =>
  renderWithProviders(<BuyerDemandAnticipation />, {
    identity: { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer },
    route: '/buyer/demand-anticipation'
  });
/** @param {number} rop @param {number} pr */
const expectOnPage = async (rop, pr) => {
  const cell = await screen.findByTestId(`dant-check-rop-${KEY}`, {}, { timeout: 15000 });
  expect(cell.textContent?.startsWith(`${formatNumber(rop)} `)).toBe(true);
  expect(screen.getByTestId(`dant-check-mrp-${KEY}`).textContent).toMatch(
    new RegExp(`PR ${formatNumber(pr).replace(/\./g, '\\.')}$`)
  );
};

describe('BL-484 · Demand anticipation page', () => {
  it.each(['en', 'id'])(
    '%s: ROP Order and the PR drop by the buffer in the next publication',
    async (lang) => {
      await i18n.changeLanguage(lang);
      await upload('A', 100_000);
      await upload('B', 130_000);
      await publish();
      const { ropOrder, pr, protectionBuffer } = await planOf();
      expect(protectionBuffer).toBeGreaterThan(0);
      expect(pr).toBeGreaterThan(protectionBuffer);
      const first = open();
      await expectOnPage(ropOrder, pr);
      first.unmount();

      await switchOff();
      // The published figure is a stored record: the switch does not rewrite it.
      const second = open();
      await expectOnPage(ropOrder, pr);
      second.unmount();

      await publish();
      open();
      await expectOnPage(ropOrder - protectionBuffer, pr - protectionBuffer);
    }
  );

  it('a week that is not published shows the drop at once', async () => {
    sdcClock.set('2026-09-07T03:00:00.000Z');
    await upload('A', 100_000);
    await upload('B', 130_000);
    const { ropOrder, pr, protectionBuffer } = await planOf();
    expect(protectionBuffer).toBeGreaterThan(0);
    await switchOff();
    open();
    await expectOnPage(ropOrder - protectionBuffer, pr - protectionBuffer);
  });
});
