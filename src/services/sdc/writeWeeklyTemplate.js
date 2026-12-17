// ────────────────────────────────────────────────────────────────────────────
// The weekly confirmation template's .xlsx WRITER — the one lazy IO seam, the
// mirror of `parseWorkbook`. The writer is loaded on demand (dynamic import) so
// its weight code-splits into an action-gated chunk. Pure in-browser: nothing
// is sent anywhere.
//
// Sheet 1 is the data (header in row 1, so `parseWorkbook` reads it as it reads
// any template); sheet 2 is a short instruction. The two columns SC Hub fills in
// (Material code, Description) carry a blue fill.
// ────────────────────────────────────────────────────────────────────────────

/**
 * @typedef {{
 *   readonly headers: readonly string[];
 *   readonly rows: readonly (readonly (string | number)[])[];
 *   readonly sheetName: string;
 *   readonly instructionSheetName: string;
 *   readonly instructionLines: readonly string[];
 * }} WeeklyTemplateFile
 */

const HUB_FILL = '#E8EFF9';
const HEADER_FILL = '#F1F4F8';

/**
 * Build the workbook as a Blob.
 * @param {WeeklyTemplateFile} file
 * @returns {Promise<Blob>}
 */
export async function writeWeeklyTemplate(file) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  /** @param {number} column */
  const hubColumn = (column) => column < 2;
  const header = file.headers.map((value, column) => ({
    value,
    fontWeight: /** @type {const} */ ('bold'),
    backgroundColor: hubColumn(column) ? HUB_FILL : HEADER_FILL
  }));
  const body = file.rows.map((row) =>
    row.map((value, column) => {
      const cell = value === '' ? { value: null } : { value };
      // Text, never a date cell: the day is written as the text `YYYY-MM-DD`.
      return hubColumn(column) ? { ...cell, backgroundColor: HUB_FILL } : cell;
    })
  );
  const blob = await writeXlsxFile([
    {
      sheet: file.sheetName,
      data: /** @type {any} */ ([header, ...body]),
      columns: [
        { width: 18 },
        { width: 30 },
        { width: 16 },
        { width: 18 },
        { width: 28 },
        { width: 20 }
      ],
      stickyRowsCount: 1
    },
    {
      sheet: file.instructionSheetName,
      data: /** @type {any} */ (file.instructionLines.map((line) => [{ value: line }])),
      columns: [{ width: 110 }]
    }
  ]).toBlob();
  return blob;
}
