// ─────────────────────────────────────────────────────────────────────────────
// BL-429 — the SAP wide LTP file, accepted beside the 3-column batch CSV
// (`parseLtpBatchCsv`). A capability test: planners upload the SAP packaging or
// raw material export as it is. One row per FG × component, one column per week.
//
//   · SAP file: the header has `Component Code` and at least one `ww.yyyy` column.
//   · Material is `Component Code`; each week column is the Monday of that ISO week.
//   · Every row of a component is added together per week, across finished goods,
//     semi-finished goods and BOM alternatives. No row is filtered by status, MRP
//     type or material type. An empty week cell is 0.
//   · Columns are found by name, never by position.
//   · A quantity is digits with an optional `.` decimal part. The number format
//     of real exports is not known yet, so anything else refuses the file.
//
// Pure: text in, figures or a refusal out. The page owns the words.
// ─────────────────────────────────────────────────────────────────────────────

import { addDays, isoWeek, mondayOf } from '@services/engine/dates';
import { csvRecords } from './inventoryRules';

const COMPONENT = 'Component Code';
const UOM = 'UoM';
/** The raw material export carries semi-finished goods columns; packaging does not. */
const SFG = 'SFG Code';
const WEEK_COLUMN = /^(\d{2})\.(\d{4})$/;
const QUANTITY = /^\d+(\.\d+)?$/;
const INVISIBLE_CHARS = /[\u200B-\u200D\u2060\uFEFF]/g;

/** @typedef {'packaging' | 'rawMaterial'} LtpSapLayout */

/**
 * Why a SAP file is refused: a code and what the message names.
 * @typedef {{
 *   readonly code: 'quote' | 'noRows' | 'repeatedWeek' | 'noSuchWeek' | 'cellCount'
 *     | 'noComponent' | 'quantity';
 *   readonly line?: number;
 *   readonly week?: string;
 *   readonly value?: string;
 *   readonly cells?: number;
 *   readonly expected?: number;
 * }} LtpSapRefusal
 */

/**
 * One component: the quantity per Monday (all its rows added) and the units its
 * rows name.
 * @typedef {{
 *   readonly materialCode: string;
 *   readonly weeks: Readonly<Record<string, number>>;
 *   readonly uoms: readonly string[];
 * }} LtpSapComponent
 */

/**
 * @typedef {{
 *   readonly layout: LtpSapLayout;
 *   readonly rowCount: number;
 *   readonly weeks: readonly { readonly column: string; readonly monday: string }[];
 *   readonly components: readonly LtpSapComponent[];
 * }} LtpSapFile
 */

/**
 * The Monday of ISO week `week` of `year`, or null when the year has no such week.
 * @param {number} week
 * @param {number} year
 * @returns {string | null}
 */
export function isoWeekMonday(week, year) {
  // 4 January is always in ISO week 1.
  const monday = addDays(mondayOf(`${year}-01-04`), (week - 1) * 7);
  const sameYear = addDays(monday, 3).startsWith(`${year}-`);
  return week >= 1 && sameYear && isoWeek(monday) === week ? monday : null;
}

/** Strips the float noise of adding decimals (0.1 + 0.2). @param {number} n */
const tidy = (n) => Number(n.toPrecision(15));

/**
 * Reads a SAP wide file. Null: not a SAP file (the 3-column parser takes it).
 * @param {string} text
 * @returns {{ readonly file: LtpSapFile } | { readonly refusal: LtpSapRefusal } | null}
 */
export function parseLtpSapFile(text) {
  const clean = text.replace(INVISIBLE_CHARS, '');
  // Detection reads the header alone, so a long file is never refused by this reader.
  const headerLine = clean.replace(/^[\r\n]+/, '').split(/\r?\n/, 1)[0];
  const header = (csvRecords(headerLine, { standardQuotes: true }).records[0]?.cells ?? []).map(
    (h) => h.trim()
  );
  const weekColumns = header.flatMap((name, index) => {
    const m = WEEK_COLUMN.exec(name);
    return m ? [{ column: name, index, week: Number(m[1]), year: Number(m[2]) }] : [];
  });
  const componentAt = header.indexOf(COMPONENT);
  if (componentAt < 0 || weekColumns.length === 0) return null;

  const { records, unterminatedLine } = csvRecords(clean, { standardQuotes: true });
  if (unterminatedLine !== null) return { refusal: { code: 'quote', line: unterminatedLine } };

  /** @type {{ column: string; index: number; monday: string }[]} */
  const weeks = [];
  const named = new Set();
  for (const w of weekColumns) {
    if (named.has(w.column)) return { refusal: { code: 'repeatedWeek', week: w.column } };
    named.add(w.column);
    const monday = isoWeekMonday(w.week, w.year);
    if (monday === null) return { refusal: { code: 'noSuchWeek', week: w.column } };
    weeks.push({ column: w.column, index: w.index, monday });
  }

  // Blank lines are skipped; the header is the first line that is not blank.
  const rows = records.filter((r) => r.cells.length > 1 || r.cells[0].trim() !== '').slice(1);
  if (rows.length === 0) return { refusal: { code: 'noRows' } };

  const uomAt = header.indexOf(UOM);
  /** @type {Map<string, { totals: number[]; uoms: Set<string> }>} */
  const byComponent = new Map();
  for (const { line, cells } of rows) {
    if (cells.length !== header.length)
      return {
        refusal: { code: 'cellCount', line, cells: cells.length, expected: header.length }
      };
    const materialCode = cells[componentAt].trim();
    if (materialCode === '') return { refusal: { code: 'noComponent', line } };
    let entry = byComponent.get(materialCode);
    if (!entry) {
      entry = { totals: weeks.map(() => 0), uoms: new Set() };
      byComponent.set(materialCode, entry);
    }
    const uom = uomAt < 0 ? '' : cells[uomAt].trim();
    if (uom !== '') entry.uoms.add(uom);
    for (let i = 0; i < weeks.length; i++) {
      const value = cells[weeks[i].index].trim();
      if (value === '') continue;
      const n = QUANTITY.test(value) ? Number(value) : Number.NaN;
      if (!Number.isFinite(n))
        return { refusal: { code: 'quantity', line, week: weeks[i].column, value } };
      entry.totals[i] += n;
    }
  }

  const ordered = weeks
    .map((w, i) => ({ column: w.column, monday: w.monday, i }))
    .sort((a, b) => a.monday.localeCompare(b.monday));
  return {
    file: {
      layout: header.includes(SFG) ? 'rawMaterial' : 'packaging',
      rowCount: rows.length,
      weeks: ordered.map(({ column, monday }) => ({ column, monday })),
      components: [...byComponent].map(([materialCode, e]) => ({
        materialCode,
        weeks: Object.fromEntries(ordered.map((w) => [w.monday, tidy(e.totals[w.i])])),
        uoms: [...e.uoms]
      }))
    }
  };
}

/**
 * Which components upload and which are skipped: unknown to SC Hub, or known
 * with rows in different units (their sum would mean nothing).
 * @param {readonly LtpSapComponent[]} components
 * @param {(materialCode: string) => boolean} isKnown
 * @returns {{
 *   readonly upload: readonly LtpSapComponent[];
 *   readonly skipped: readonly (LtpSapComponent & { readonly reason: 'unknown' | 'mixedUom' })[];
 * }}
 */
export function splitLtpSapComponents(components, isKnown) {
  /** @type {LtpSapComponent[]} */
  const upload = [];
  /** @type {(LtpSapComponent & { reason: 'unknown' | 'mixedUom' })[]} */
  const skipped = [];
  for (const c of components) {
    if (!isKnown(c.materialCode)) skipped.push({ ...c, reason: 'unknown' });
    else if (c.uoms.length > 1) skipped.push({ ...c, reason: 'mixedUom' });
    else upload.push(c);
  }
  return { upload, skipped };
}
