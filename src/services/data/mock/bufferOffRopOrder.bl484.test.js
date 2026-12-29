// BL-484 (PEX-13 BR-05, CLO-8 BR-06) through the real command service: LTP A and
// B are loaded and published, then the planner switches the protection buffer
// off. ROP Order and the PR quantity lose the buffer in the DA read and in the
// Safety stock read. ROP Fisik, max stock, the strategic buffer and DA stay.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockCommandService } from './MockCommandService';
import { MockProcurementService } from './MockProcurementService';
import { systemRopFigures } from './osipRopReadModel';
import { allDemandAnticipationHistory } from './demandAnticipationHistoryReadModel';
import { ltpInputStore } from './stores/ltpInputStore';
import { osipParamStore } from './stores/osipParamStore';
import { demandAnticipationStore } from './stores/demandAnticipationStore';
import { hubWeeks } from '../../transitions/demandAnticipationRules';
import { sdcClock } from '../../sdc';
import { NO_PERSON } from '@context/noPerson';

const cmd = new MockCommandService();
const svc = new MockProcurementService();
/** @type {import('../types').QueryScope} */
const planning = {
  personaType: 'buyer',
  supplierId: null,
  businessRoles: ['planning'],
  actor: NO_PERSON
};
const MAT = 'RM-STEAR-7300';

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
afterEach(resetAll);

/** @param {Parameters<typeof cmd.dispatch>[1]} vars */
const done = async (vars) => {
  const res = await cmd.dispatch(planning, vars);
  expect(res.status, res.reason).toBe('done');
};
/** @param {'A' | 'B' | 'Festive'} series @param {number} qty */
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
/** @param {boolean} on */
const setSwitch = (on) =>
  done({
    transitionId: 't_osipparam_set',
    entity: 'osipParam',
    entityId: `protectionBufferOn|${MAT}`,
    payload: { osipParamValue: on, osipParamReason: 'Planner reviewed the buffer' }
  });
const publish = () =>
  done({
    transitionId: 't_demandanticipation_publish',
    entity: 'demandAnticipation',
    payload: { planningWeek: hubWeeks(sdcClock.now(), 1)[0], agreedFirstOutside: [] }
  });
const daRows = async () =>
  (await svc.getDemandAnticipation(planning)).items.filter((r) => r.materialCode === MAT);
/** @param {string} supplierId */
const safetyFigures = (supplierId) => {
  const f = systemRopFigures().get(`${supplierId}|${MAT}`);
  if (!f) throw new Error(`no figures for ${supplierId}`);
  return f;
};
const snapshot = async () =>
  (await daRows()).map((r) => ({ da: r, stock: safetyFigures(r.supplierId) }));
const versions = () => allDemandAnticipationHistory().filter((h) => h.materialCode === MAT).length;

const load = async () => {
  await upload('A', 100_000);
  await upload('B', 130_000);
  await upload('Festive', 110_000);
  await publish();
};

describe('BL-484 · the switch through the command service', () => {
  it('off: ROP Order and the PR lose the buffer, the same quantity in both reads', async () => {
    await load();
    const before = await snapshot();
    expect(before.length).toBeGreaterThan(0);
    await setSwitch(false);
    const after = await snapshot();
    before.forEach((b, i) => {
      const a = after[i];
      const buffer = b.da.today.protectionBuffer;
      expect(buffer).toBeGreaterThan(0);
      expect(b.stock.ropOrder.protection).toBe(buffer);
      expect(a.da.today.protectionBuffer).toBe(0);
      expect(a.da.today.ropOrder).toBe(b.da.today.ropOrder - buffer);
      // The PR is above the buffer here, so nothing is hidden by its floor of 0.
      expect(b.da.today.pr).toBeGreaterThan(buffer);
      expect(a.da.today.pr).toBe(b.da.today.pr - buffer);
      expect(a.stock.ropOrder.value).toBe(Number(b.stock.ropOrder.value) - buffer);
    });
  });

  it('off: ROP Fisik, max stock, the strategic buffer and every DA week are equal', async () => {
    await load();
    const before = await snapshot();
    await setSwitch(false);
    const after = await snapshot();
    // The control: the switch did move ROP Order.
    expect(after[0].stock.ropOrder.value).not.toBe(before[0].stock.ropOrder.value);
    before.forEach((b, i) => {
      const a = after[i];
      expect(a.stock.ropFisik).toEqual(b.stock.ropFisik);
      expect(a.stock.max).toEqual(b.stock.max);
      expect(b.stock.ropOrder.strategic).toBeGreaterThan(0);
      expect(a.stock.ropOrder.strategic).toBe(b.stock.ropOrder.strategic);
      expect(a.da.today.strategicBuffer).toBe(b.da.today.strategicBuffer);
      expect(a.da.today.weeks).toEqual(b.da.today.weeks);
      expect(a.da.today.daInForce).toEqual(b.da.today.daInForce);
      expect(a.da.weeks).toEqual(b.da.weeks);
    });
  });

  it('off: no DA version is added and the DA is not out of date', async () => {
    await load();
    const publications = demandAnticipationStore.all().length;
    const count = versions();
    await setSwitch(false);
    expect((await daRows())[0].today.protectionBuffer).toBe(0);
    expect(demandAnticipationStore.all()).toHaveLength(publications);
    expect(versions()).toBe(count);
    for (const r of await daRows()) expect(r.outOfDate).toBeNull();
  });

  it('back on: both reads return to the first figures', async () => {
    await load();
    const before = await snapshot();
    await setSwitch(false);
    await setSwitch(true);
    const after = await snapshot();
    before.forEach((b, i) => {
      expect(after[i].da.today).toEqual(b.da.today);
      expect(after[i].stock).toEqual(b.stock);
    });
  });
});
