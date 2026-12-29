import { useState } from 'react';
/** @import { CallOffNeedDateDefault } from '@services/transitions/callOffNeedDate' */

/**
 * One draft button's need date: the date in its field and how the default was found.
 * @typedef {{ readonly value: string; readonly info: CallOffNeedDateDefault }} FieldNeedDate
 */

/**
 * BL-460 — the need dates the planner typed on What to order, by draft key.
 * A key the planner never touched reads the shared default, so it follows the
 * data; a typed (or cleared) date stays when the data is read again. Called by
 * the page, not by a table, so it also outlives a change of tab.
 * @returns {{
 *   dateFor: (key: string, info: CallOffNeedDateDefault) => FieldNeedDate;
 *   setDate: (key: string, value: string) => void;
 * }}
 */
export const useNeedDates = () => {
  const [typed, setTyped] = useState(/** @type {ReadonlyMap<string, string>} */ (new Map()));
  return {
    dateFor: (key, info) => ({ value: typed.get(key) ?? info.needDate, info }),
    setDate: (key, value) => setTyped((prev) => new Map(prev).set(key, value))
  };
};
