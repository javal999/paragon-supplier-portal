import { useState } from 'react';
/** @import { CallOffNeedDateDefault } from '@services/transitions/callOffNeedDate' */

/**
 * The default need date of one row on What to order. `week` is the row's Monday
 * when that is the date used; null when the date from ROP Fisik is used, or
 * when there is no default. `info` is always the default from ROP Fisik.
 * @typedef {{
 *   readonly needDate: string;
 *   readonly week: string | null;
 *   readonly info: CallOffNeedDateDefault;
 * }} RowNeedDate
 */

/**
 * One draft button's need date: the date in its field and how the default was found.
 * @typedef {{ readonly value: string; readonly basis: RowNeedDate }} FieldNeedDate
 */

/**
 * CLO-1 BR-02 (owner, 2026-12-29) — on What to order the default need date is
 * the LATER of the date from ROP Fisik and the Monday of the row's week.
 * Without a date from ROP Fisik there is no default. Only this page: the
 * automatic draft, Stock simulation, a manual call-off and a series keep the
 * date from ROP Fisik.
 * [Proposed]: the "Below demand anticipation" rows use it with the gap's week.
 * @param {CallOffNeedDateDefault} info The shared default from ROP Fisik.
 * @param {string} week The row's week, its Monday `YYYY-MM-DD`.
 * @returns {RowNeedDate}
 */
export const laterOfRopAndWeek = (info, week) =>
  info.needDate !== '' && week > info.needDate
    ? { needDate: week, week, info }
    : { needDate: info.needDate, week: null, info };

/**
 * BL-460 — the need dates the planner typed on What to order, by draft key.
 * A key the planner never touched reads its row's default, so it follows the
 * data; a typed (or cleared) date stays when the data is read again. Called by
 * the page, not by a table, so it also outlives a change of tab.
 * @returns {{
 *   dateFor: (key: string, basis: RowNeedDate) => FieldNeedDate;
 *   setDate: (key: string, value: string) => void;
 * }}
 */
export const useNeedDates = () => {
  const [typed, setTyped] = useState(/** @type {ReadonlyMap<string, string>} */ (new Map()));
  return {
    dateFor: (key, basis) => ({ value: typed.get(key) ?? basis.needDate, basis }),
    setDate: (key, value) => setTyped((prev) => new Map(prev).set(key, value))
  };
};
