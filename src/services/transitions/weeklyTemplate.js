// ────────────────────────────────────────────────────────────────────────────
// THE WEEKLY CONFIRMATION EXCEL TEMPLATE — pure (owner decision 2026-12-17).
//
// Columns, in order: Material code · Description · Stock on hand · In
// production qty · Production date (YYYY-MM-DD) · Feedstock (optional). Read by
// POSITION, never by header text, so a file downloaded in Indonesian uploads in
// English. One row per material; a material with more than one production run
// has one extra row per run, with the same material code, carrying only the
// run's quantity and date.
//
// `templateRowsOf` writes the file's rows; `readTemplateRows` is the whole of
// the file's validation. Both use the page's own row form, so a figure cannot be
// valid in the file and refused in the table.
// ────────────────────────────────────────────────────────────────────────────

import { qtyOf, rowProblemOf } from './weeklyConfirmationForm';

/** @import { RowForm } from './weeklyConfirmationForm' */

/** The number of columns the template carries. */
export const TEMPLATE_COLUMN_COUNT = 6;

/**
 * `W51` for the template's file name.
 * @param {number} weekNumber
 */
export const templateFileName = (weekNumber) => `weekly-confirmation-W${weekNumber}.xlsx`;

/**
 * The data rows of the template: the first row of a material carries its stock,
 * its first run and its feedstock; every further run is a row of its own.
 * @param {readonly { materialCode: string; materialLabel: string; form: RowForm }[]} materials
 * @returns {(string | number)[][]}
 */
export function templateRowsOf(materials) {
  /** @type {(string | number)[][]} */
  const rows = [];
  for (const m of materials) {
    const num = (/** @type {string} */ t) => qtyOf(t) ?? t.trim();
    const runs = m.form.runs.length > 0 ? m.form.runs : [{ qty: '', date: '' }];
    runs.forEach((run, i) => {
      rows.push([
        m.materialCode,
        m.materialLabel,
        i === 0 ? num(m.form.soh) : '',
        num(run.qty),
        run.date,
        i === 0 ? num(m.form.feedstock) : ''
      ]);
    });
  }
  return rows;
}

/**
 * @typedef {'codeMissing' | 'unknownMaterial' | 'sohEmpty' | 'sohInvalid' | 'feedstockInvalid' | 'runQtyInvalid' | 'runDateMissing' | 'runDateInvalid'} TemplateReason
 */

/**
 * `row`: the file row of the material's FIRST line (the header is row 1).
 * @typedef {{ readonly row: number; readonly materialCode: string; readonly reason: TemplateReason }} TemplateRefusal
 */

/**
 * `form`:  the figures as the table's own form holds them (feedstock '' when the cell is blank).
 * @typedef {{ readonly row: number; readonly materialCode: string; readonly form: RowForm }} TemplateMaterial
 */

/**
 * Read the template's data rows (cells already text, in column order) into one
 * form per material, or a refusal naming the row, the material and the reason.
 * An entirely blank row is skipped. A refused material is refused ONCE, whole:
 * none of its rows are saved.
 * @param {readonly (readonly string[])[]} rows data rows, header excluded
 * @param {readonly string[]} assigned the supplier's own material codes
 * @returns {{ accepted: TemplateMaterial[]; refused: TemplateRefusal[] }}
 */
export function readTemplateRows(rows, assigned) {
  const own = new Set(assigned);
  /** @type {Map<string, { row: number; lines: string[][] }>} */
  const groups = new Map();
  /** @type {TemplateRefusal[]} */
  const refused = [];
  rows.forEach((cells, i) => {
    const row = i + 2;
    const line = Array.from({ length: TEMPLATE_COLUMN_COUNT }, (_, c) => (cells[c] ?? '').trim());
    if (line.every((c) => c === '')) return;
    const code = line[0];
    if (code === '') {
      refused.push({ row, materialCode: '', reason: 'codeMissing' });
      return;
    }
    const group = groups.get(code);
    if (group) group.lines.push(line);
    else groups.set(code, { row, lines: [line] });
  });

  /** @type {TemplateMaterial[]} */
  const accepted = [];
  for (const [materialCode, { row, lines }] of groups) {
    if (!own.has(materialCode)) {
      refused.push({ row, materialCode, reason: 'unknownMaterial' });
      continue;
    }
    const soh = lines.map((l) => l[2]).find((v) => v !== '') ?? '';
    const feedstock = lines.map((l) => l[5]).find((v) => v !== '') ?? '';
    const form = {
      soh,
      feedstock,
      runs: lines
        .map((l) => ({ qty: l[3], date: l[4] }))
        .filter((r) => r.qty !== '' || r.date !== '')
    };
    const problem = soh === '' ? 'sohEmpty' : rowProblemOf(form);
    if (problem !== null) refused.push({ row, materialCode, reason: problem });
    else accepted.push({ row, materialCode, form });
  }
  refused.sort((a, b) => a.row - b.row);
  accepted.sort((a, b) => a.row - b.row);
  return { accepted, refused };
}
