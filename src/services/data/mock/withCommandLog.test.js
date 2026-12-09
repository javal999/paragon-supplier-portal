// The participant's work comes back after a reload: the setup is applied
// again, then the saved commands are replayed in order.
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { MockCommandService } from './MockCommandService';
import { callOffStore } from './stores/callOffStore';
import { asnStore } from './stores/asnStore';
import { seedUserTestSetup } from './utSupplierSeed';
import { UT_LOG_KEY, readCommandLog, replayCommandLog, withCommandLog } from './withCommandLog';
import { PERSONA_SYSTEM_ROLES } from '../../transitions/businessRoles';
import { pendingDelay } from '../../transitions/callOffRules';
/** @import { CallOff, IDataService, QueryScope } from '../types' */

/** @type {QueryScope} */
const SUP_007 = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: PERSONA_SYSTEM_ROLES.supplier,
  actor: NO_PERSON
};

/** @returns {Storage} */
const memoryStorage = () => {
  /** @type {Map<string, string>} */
  const m = new Map();
  return /** @type {Storage} */ (
    /** @type {unknown} */ ({
      getItem: (/** @type {string} */ k) => m.get(k) ?? null,
      setItem: (/** @type {string} */ k, /** @type {string} */ v) => void m.set(k, v),
      removeItem: (/** @type {string} */ k) => void m.delete(k)
    })
  );
};

const row = (/** @type {string} */ id) => /** @type {CallOff} */ (callOffStore.get(id));
/** @param {string} entityId @param {Record<string, unknown>} payload */
const confirm = (entityId, payload) => ({
  transitionId: 't_calloff_confirm',
  entity: 'callOff',
  entityId,
  payload
});

/** A fresh page load: fixtures, then the setup. */
const reload = async () => {
  callOffStore.reset();
  asnStore.reset();
  await seedUserTestSetup();
};

describe('withCommandLog', () => {
  /** @type {Storage} */
  let storage;
  /** @type {IDataService} */
  let service;
  beforeEach(async () => {
    storage = memoryStorage();
    await reload();
    service = withCommandLog(
      /** @type {IDataService} */ (/** @type {unknown} */ ({ commands: new MockCommandService() })),
      storage
    );
  });

  it('the participant’s answers survive a reload', async () => {
    const delay = await service.commands.dispatch(
      SUP_007,
      confirm('co-0017', { delayAnswer: 'approve' })
    );
    expect(delay.status).toBe('done');
    const qty = await service.commands.dispatch(SUP_007, confirm('co-0015', {}));
    expect(qty.status).toBe('done');
    const answered = { co17: row('co-0017'), co15: row('co-0015') };
    expect(readCommandLog(storage)).toHaveLength(2);

    await reload();
    expect(row('co-0017').status).toBe('Awaiting Confirmation');

    const replay = await replayCommandLog(new MockCommandService(), storage);
    expect(replay).toMatchObject({ applied: 2, skipped: [] });
    expect(row('co-0017').status).toBe(answered.co17.status);
    expect(row('co-0017').needDate).toBe('2026-09-21');
    expect(pendingDelay(row('co-0017'))).toBeNull();
    expect(row('co-0015').status).toBe(answered.co15.status);
    expect(row('co-0015').quantity).toBe(8000);
  });

  it('a refused command is not saved', async () => {
    const res = await service.commands.dispatch(
      SUP_007,
      confirm('co-0003', { delayAnswer: 'approve' })
    );
    expect(res.status).toBe('failed');
    expect(readCommandLog(storage)).toEqual([]);
  });

  it('a saved command refused on replay is dropped and reported', async () => {
    await service.commands.dispatch(SUP_007, confirm('co-0003', {}));
    // the same answer twice: the second is refused once the first is applied
    const [entry] = readCommandLog(storage);
    storage.setItem(UT_LOG_KEY, JSON.stringify([entry, entry]));

    await reload();
    const replay = await replayCommandLog(new MockCommandService(), storage);
    expect(replay.applied).toBe(1);
    expect(replay.skipped).toHaveLength(1);
    expect(readCommandLog(storage)).toHaveLength(1);
  });

  it('an unreadable log replays nothing and does not throw', async () => {
    storage.setItem(UT_LOG_KEY, '{not json');
    expect(await replayCommandLog(new MockCommandService(), storage)).toEqual({
      applied: 0,
      skipped: []
    });
  });
});
