// ────────────────────────────────────────────────────────────────────────────
// Supplier user test — keep the participant's work through a reload.
//
// The data lives in memory, so a reload used to start again from the fixtures.
// Now every command that is not refused is written to this browser's
// localStorage, and at startup the log is dispatched again, in order, after the
// prepared setup (`main.jsx`). Every write a page makes goes through
// `commands`, so this one seam covers them all. What it does not keep: text
// typed into a form that was never sent, and files picked in a session (they
// are not commands). Work stays in the browser it was done in.
//
// A replayed command that is refused now (the data moved on) leaves the log and
// is kept, with the reason, under `UT_SKIPPED_KEY`, so a researcher can read what
// a participant did that could not be applied again. The participant is not told.
// To start again from the prepared setup, open the test link with `ut=0`
// (`src/lib/utMode.js`), or remove the keys below.
//
// MOCK ONLY. This replays writes against the in-memory service, which is safe
// because a reload discards them. Against a real backend (`httpDataService`)
// every reload would send the same writes again. Delete this seam when that
// service lands, and replay only through `mockDataService.commands` until then.
// ────────────────────────────────────────────────────────────────────────────

/** @import { CommandInput, CommandResult, ICommandService, IDataService, QueryScope } from '../types' */

export const UT_LOG_KEY = 'paragon.utLog';
export const UT_SKIPPED_KEY = 'paragon.utLog.skipped';

/**
 * Where one account's work is saved. The sample login keeps the plain key.
 * @param {string | null} accountId
 * @returns {string}
 */
export const utLogKey = (accountId) => (accountId ? `${UT_LOG_KEY}.${accountId}` : UT_LOG_KEY);

/** @param {string} logKey */
const skippedKey = (logKey) => `${logKey}.skipped`;

/**
 * Every key that holds saved work in this browser, whichever account did it.
 * @param {Pick<Storage, 'length' | 'key'>} storage
 * @returns {string[]}
 */
export function savedWorkKeys(storage) {
  return Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? '').filter(
    (k) => k === UT_LOG_KEY || k.startsWith(`${UT_LOG_KEY}.`)
  );
}

/** @typedef {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} UtStorage */

/**
 * @typedef {(
 *   | { kind: 'dispatch'; scope: QueryScope; input: CommandInput; causationId?: string; correlationId: string }
 *   | { kind: 'settle'; scope: QueryScope; correlationId: string }
 * )} LoggedCommand
 */

/**
 * @param {UtStorage} storage
 * @param {string} [logKey]
 * @returns {LoggedCommand[]}
 */
export function readCommandLog(storage, logKey = UT_LOG_KEY) {
  try {
    const parsed = JSON.parse(storage.getItem(logKey) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * @param {UtStorage} storage
 * @param {LoggedCommand[]} log
 * @param {string} logKey
 */
function writeCommandLog(storage, log, logKey) {
  try {
    storage.setItem(logKey, JSON.stringify(log));
  } catch (err) {
    console.error('[UT setup] the work could not be saved for a reload:', err);
  }
}

/**
 * The commands a replay could not apply, with the reason. Each replay writes
 * this afresh, so it always describes the last reload. An empty list removes it.
 * @param {UtStorage} storage
 * @param {{ entry: LoggedCommand; reason?: string }[]} skipped
 * @param {string} logKey
 */
function writeSkippedLog(storage, skipped, logKey) {
  try {
    if (skipped.length === 0) storage.removeItem(skippedKey(logKey));
    else storage.setItem(skippedKey(logKey), JSON.stringify(skipped));
  } catch (err) {
    console.error('[UT setup] the skipped work could not be saved:', err);
  }
}

/**
 * A copy that survives JSON, or null when the command cannot be saved.
 * @template T
 * @param {T} value
 * @returns {T | null}
 */
function jsonCopy(value) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return null;
  }
}

/**
 * The service with its commands logged to `storage`.
 * @param {IDataService} inner
 * @param {UtStorage} storage
 * @param {string} [logKey]
 * @returns {IDataService}
 */
export function withCommandLog(inner, storage, logKey = UT_LOG_KEY) {
  const commands = inner.commands;
  /** @type {ICommandService} */
  const logged = {
    dispatch: async (scope, input, causationId) => {
      const result = await commands.dispatch(scope, input, causationId);
      if (result.status !== 'failed') {
        const entry = jsonCopy({
          kind: /** @type {const} */ ('dispatch'),
          scope,
          input,
          ...(causationId ? { causationId } : {}),
          correlationId: result.correlationId
        });
        if (entry) writeCommandLog(storage, [...readCommandLog(storage, logKey), entry], logKey);
      }
      return result;
    },
    getCommandStatus: (scope, correlationId) => commands.getCommandStatus(scope, correlationId),
    settle: async (scope, correlationId) => {
      const status = await commands.settle(scope, correlationId);
      const entry = status
        ? jsonCopy({ kind: /** @type {const} */ ('settle'), scope, correlationId })
        : null;
      if (entry) writeCommandLog(storage, [...readCommandLog(storage, logKey), entry], logKey);
      return status;
    }
  };
  return { ...inner, commands: logged };
}

/**
 * Dispatch the saved log again, in order. Correlation ids are new on a replay,
 * so a settle, and a `causationId` that names an earlier saved command, are
 * mapped to the id that command got this time. The log is rewritten with what
 * was applied, under the new ids. What was not applied is saved apart.
 * @param {ICommandService} commands the UNLOGGED commands
 * @param {UtStorage} storage
 * @param {string} [logKey]
 * @returns {Promise<{ applied: number; skipped: { entry: LoggedCommand; reason?: string }[] }>}
 */
export async function replayCommandLog(commands, storage, logKey = UT_LOG_KEY) {
  /** @type {Map<string, string>} */
  const ids = new Map();
  /** @type {LoggedCommand[]} */
  const kept = [];
  /** @type {{ entry: LoggedCommand; reason?: string }[]} */
  const skipped = [];
  for (const entry of readCommandLog(storage, logKey)) {
    try {
      if (entry.kind === 'dispatch') {
        const causationId = entry.causationId
          ? (ids.get(entry.causationId) ?? entry.causationId)
          : undefined;
        /** @type {CommandResult} */
        const result = await commands.dispatch(entry.scope, entry.input, causationId);
        if (result.status === 'failed') {
          skipped.push({ entry, reason: result.reason });
          continue;
        }
        ids.set(entry.correlationId, result.correlationId);
        kept.push({
          ...entry,
          ...(causationId ? { causationId } : {}),
          correlationId: result.correlationId
        });
      } else {
        const correlationId = ids.get(entry.correlationId);
        const status = correlationId ? await commands.settle(entry.scope, correlationId) : null;
        if (!status || !correlationId) {
          skipped.push({ entry });
          continue;
        }
        kept.push({ ...entry, correlationId });
      }
    } catch (err) {
      skipped.push({ entry, reason: String(err) });
    }
  }
  writeCommandLog(storage, kept, logKey);
  writeSkippedLog(storage, skipped, logKey);
  return { applied: kept.length, skipped };
}
