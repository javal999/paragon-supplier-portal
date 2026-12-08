// The edge cases of the replay that a page flow cannot reach cheaply: a settle,
// a cause link, work that cannot be applied again, and a store that refuses
// writes. A stub stands in for the command service so each case is one line of
// setup. The page-level behaviour is in `withCommandLog.test.js`.
import { describe, expect, it, vi } from 'vitest';
import { NO_PERSON } from '@context/noPerson';
import { MockCommandService } from './MockCommandService';
import {
  UT_LOG_KEY,
  UT_SKIPPED_KEY,
  readCommandLog,
  replayCommandLog,
  withCommandLog
} from './withCommandLog';
/** @import { ICommandService, IDataService, QueryScope } from '../types' */
/** @import { LoggedCommand } from './withCommandLog' */

/** @type {QueryScope} */
const SCOPE = {
  personaType: 'supplier',
  supplierId: 'sup-007',
  businessRoles: ['supplier'],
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

/**
 * A command service that numbers each dispatch `new-1`, `new-2`, … and refuses
 * any entity named `refuse-me`. It settles only ids it issued.
 */
const stubCommands = () => {
  let n = 0;
  /** @type {{ kind: string; entityId?: string; causationId?: string; id?: string }[]} */
  const calls = [];
  const commands = /** @type {ICommandService} */ (
    /** @type {unknown} */ ({
      dispatch: async (
        /** @type {QueryScope} */ _scope,
        /** @type {{ entityId: string }} */ input,
        /** @type {string | undefined} */ causationId
      ) => {
        calls.push({ kind: 'dispatch', entityId: input.entityId, causationId });
        n += 1;
        return input.entityId === 'refuse-me'
          ? { status: 'failed', reason: 'ILLEGAL_TRANSITION', correlationId: `new-${n}` }
          : { status: 'submitted', correlationId: `new-${n}` };
      },
      settle: async (/** @type {QueryScope} */ _scope, /** @type {string} */ id) => {
        calls.push({ kind: 'settle', id });
        return id.startsWith('new-') ? { correlationId: id, status: 'done' } : null;
      },
      getCommandStatus: async () => null
    })
  );
  return { commands, calls };
};

/**
 * @param {string} entityId
 * @param {string} correlationId
 * @param {string} [causationId]
 * @returns {LoggedCommand}
 */
const dispatched = (entityId, correlationId, causationId) => ({
  kind: 'dispatch',
  scope: SCOPE,
  input: { transitionId: 't_x', entity: 'callOff', entityId, payload: {} },
  ...(causationId ? { causationId } : {}),
  correlationId
});

/** @param {string} correlationId @returns {LoggedCommand} */
const settled = (correlationId) => ({ kind: 'settle', scope: SCOPE, correlationId });

/**
 * @param {Storage} storage
 * @param {LoggedCommand[]} log
 */
const save = (storage, log) => storage.setItem(UT_LOG_KEY, JSON.stringify(log));

describe('replayCommandLog — settle and cause links', () => {
  it('a settle is replayed against the id its dispatch got this time', async () => {
    const storage = memoryStorage();
    save(storage, [dispatched('a', 'old-1'), settled('old-1')]);
    const { commands, calls } = stubCommands();

    const replay = await replayCommandLog(commands, storage);

    expect(replay).toMatchObject({ applied: 2, skipped: [] });
    expect(calls).toEqual([
      { kind: 'dispatch', entityId: 'a', causationId: undefined },
      { kind: 'settle', id: 'new-1' }
    ]);
    expect(readCommandLog(storage).map((e) => e.correlationId)).toEqual(['new-1', 'new-1']);
  });

  it('a settle whose dispatch was refused is skipped with it', async () => {
    const storage = memoryStorage();
    save(storage, [dispatched('refuse-me', 'old-1'), settled('old-1')]);
    const { commands } = stubCommands();

    const replay = await replayCommandLog(commands, storage);

    expect(replay.applied).toBe(0);
    expect(replay.skipped).toHaveLength(2);
    expect(readCommandLog(storage)).toEqual([]);
  });

  it('a cause link to an earlier saved command follows that command’s new id', async () => {
    const storage = memoryStorage();
    save(storage, [dispatched('a', 'old-1'), dispatched('b', 'old-2', 'old-1')]);
    const { commands, calls } = stubCommands();

    await replayCommandLog(commands, storage);

    expect(calls[1]).toMatchObject({ entityId: 'b', causationId: 'new-1' });
    expect(readCommandLog(storage)[1]).toMatchObject({
      correlationId: 'new-2',
      causationId: 'new-1'
    });
  });

  it('a cause link to a command that was never saved keeps its own value', async () => {
    const storage = memoryStorage();
    save(storage, [dispatched('a', 'old-1', 'outside-9')]);
    const { commands, calls } = stubCommands();

    await replayCommandLog(commands, storage);

    expect(calls[0]).toMatchObject({ causationId: 'outside-9' });
  });
});

describe('replayCommandLog — work that cannot be applied again', () => {
  it('is saved apart with its reason, and the log keeps only what was applied', async () => {
    const storage = memoryStorage();
    save(storage, [dispatched('a', 'old-1'), dispatched('refuse-me', 'old-2')]);
    const { commands } = stubCommands();

    await replayCommandLog(commands, storage);

    expect(readCommandLog(storage)).toHaveLength(1);
    const apart = JSON.parse(storage.getItem(UT_SKIPPED_KEY) ?? '[]');
    expect(apart).toHaveLength(1);
    expect(apart[0]).toMatchObject({
      reason: 'ILLEGAL_TRANSITION',
      entry: { input: { entityId: 'refuse-me' } }
    });
  });

  it('a later replay that skips nothing removes the old record', async () => {
    const storage = memoryStorage();
    storage.setItem(UT_SKIPPED_KEY, '[{"stale":true}]');
    save(storage, [dispatched('a', 'old-1')]);
    const { commands } = stubCommands();

    await replayCommandLog(commands, storage);

    expect(storage.getItem(UT_SKIPPED_KEY)).toBeNull();
  });
});

describe('withCommandLog — settle and a store that refuses writes', () => {
  it('saves a settle that found its command, and not one that did not', async () => {
    const storage = memoryStorage();
    const { commands } = stubCommands();
    const service = withCommandLog(
      /** @type {IDataService} */ (/** @type {unknown} */ ({ commands })),
      storage
    );

    await service.commands.settle(SCOPE, 'new-1');
    await service.commands.settle(SCOPE, 'nobody');

    expect(readCommandLog(storage)).toEqual([settled('new-1')]);
  });

  it('a store that refuses writes does not stop the command, and the failure is reported', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const refusing = /** @type {Storage} */ (
      /** @type {unknown} */ ({
        getItem: () => null,
        setItem: () => {
          throw new DOMException('quota exceeded', 'QuotaExceededError');
        },
        removeItem: () => undefined
      })
    );
    const service = withCommandLog(
      /** @type {IDataService} */ (/** @type {unknown} */ ({ commands: new MockCommandService() })),
      refusing
    );

    const res = await service.commands.dispatch(
      { ...SCOPE, businessRoles: ['supplier', 'commercial', 'fulfilment', 'back_office'] },
      { transitionId: 't_calloff_confirm', entity: 'callOff', entityId: 'co-0003', payload: {} }
    );

    expect(res.status).not.toBe('failed');
    expect(error).toHaveBeenCalledWith(
      '[UT setup] the work could not be saved for a reload:',
      expect.anything()
    );
    error.mockRestore();
  });
});
