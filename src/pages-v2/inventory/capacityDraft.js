import { clearDraft, draftSavedNow, writeDraft } from '../rfx/responseDraft';

// ─────────────────────────────────────────────────────────────────────────────
// CAPACITY DRAFT — "Save as draft" on the supplier Capacity page.
//
// The supplier's unsent edits (week and month figures, additional capacity
// confirmations, reasons, notes), kept in THIS browser per supplier and planning
// group, with the id of the latest submission they were typed on top of. Nothing
// is dispatched: PTI sees nothing, the plan's status and "Last submitted" do not
// move. It reuses the write, clear and clock helpers of the RFx response draft
// (`responseDraft.js`); only the read is its own, because the page must tell an
// unreadable draft from an absent one and say so (`responseDraft.readDraft`
// returns null for both).
//
// Why the draft is not a store: the app has no backend yet, so a draft that must
// survive a reload can only live in `localStorage`.
// ─────────────────────────────────────────────────────────────────────────────

/** Every key this module writes starts with this; the test setup clears them. */
export const CAPACITY_DRAFT_PREFIX = 'paragon.capacityDraft.';

/**
 * @typedef {object} CapacityDraftWeek
 * @property {string} allocated
 * @property {string} upside
 * @property {boolean} upsideConfirmed
 * @property {string} reason
 * @property {string} note
 */

/** @typedef {Record<string, { allocated: string; upside: string }>} CapacityDraftMonths */

/**
 * @typedef {object} CapacityDraft
 * @property {string} savedAt ISO time of the save.
 * @property {string | null} basedOn The latest submission's id when it was saved.
 * @property {boolean} [partial] A submit that half landed left this: the weeks went, the months did not.
 * @property {CapacityDraftWeek[]} weeks
 * @property {CapacityDraftMonths} months
 */

/**
 * @param {string} supplierId
 * @param {string} planningGroupId
 * @returns {string}
 */
export const capacityDraftKey = (supplierId, planningGroupId) =>
  `${CAPACITY_DRAFT_PREFIX}${supplierId}.${planningGroupId}`;

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * @param {unknown} w
 * @returns {w is CapacityDraftWeek}
 */
const isWeek = (w) =>
  isObject(w) &&
  typeof w.allocated === 'string' &&
  typeof w.upside === 'string' &&
  typeof w.upsideConfirmed === 'boolean' &&
  typeof w.reason === 'string' &&
  typeof w.note === 'string';

/**
 * Read the draft for one key against the plan's week count.
 * `none`: nothing stored. `unreadable`: something is stored and cannot be used
 * (not JSON, the wrong shape, or a different number of weeks than the plan now has).
 * @param {string} key
 * @param {number} weekCount
 * @returns {{ kind: 'none' } | { kind: 'unreadable' } | { kind: 'ok'; draft: CapacityDraft }}
 */
export function readCapacityDraft(key, weekCount) {
  /** @type {string | null} */
  let raw = null;
  try {
    raw = globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return { kind: 'unreadable' };
  }
  if (raw === null) return { kind: 'none' };
  try {
    const v = JSON.parse(raw);
    if (
      !isObject(v) ||
      typeof v.savedAt !== 'string' ||
      !(v.basedOn === null || typeof v.basedOn === 'string') ||
      !Array.isArray(v.weeks) ||
      v.weeks.length !== weekCount ||
      !v.weeks.every(isWeek) ||
      !isObject(v.months) ||
      !Object.values(v.months).every(
        (m) => isObject(m) && typeof m.allocated === 'string' && typeof m.upside === 'string'
      )
    )
      return { kind: 'unreadable' };
    return { kind: 'ok', draft: /** @type {CapacityDraft} */ (v) };
  } catch {
    return { kind: 'unreadable' };
  }
}

/**
 * Save the draft. Returns the saved record, or null when the browser refused the write.
 * @param {string} key
 * @param {{ basedOn: string | null; weeks: CapacityDraftWeek[]; months: CapacityDraftMonths; partial?: boolean }} body
 * @returns {CapacityDraft | null}
 */
export function saveCapacityDraft(key, body) {
  /** @type {CapacityDraft} */
  const draft = { savedAt: draftSavedNow(), ...body };
  return writeDraft(key, draft) ? draft : null;
}

export { clearDraft as clearCapacityDraft };
