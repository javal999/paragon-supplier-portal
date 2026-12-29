// ────────────────────────────────────────────────────────────────────────────
// BL-461a (task 11A) — call-off lines in the data, with no visible change.
// ────────────────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { callOffLines, callOffLineQty, withCallOffLines } from './callOffLines';
import { callOffStore } from '../data/mock/stores/callOffStore';
import { isSourceFile, isTestFile } from '@test/sourceFiles';

describe('AC-1 — the sample call-offs keep their expected values and hold 1 line', () => {
  it('AC-1: every sample call-off keeps its single fields and holds exactly 1 matching line', () => {
    const sample = callOffStore.all();
    expect(sample.length).toBeGreaterThan(0);
    for (const c of sample) {
      expect(Array.isArray(c.lines), `${c.id} has no lines`).toBe(true);
      expect(c.lines, `${c.id} line count`).toHaveLength(1);
      const [line] = c.lines ?? [];
      expect(line, `${c.id} line`).toEqual({
        poId: c.poId,
        poNumber: c.poNumber,
        poLineId: c.poLineId,
        materialCode: c.materialCode,
        quantity: c.quantity
      });
    }
  });
});

describe('AC-2 — one shared function reads the lines, and an old record still gives 1', () => {
  it('AC-2: an old record without lines gives 1 line with the same PO, material and quantity', () => {
    const old = {
      poId: 'po-1',
      poNumber: 'PO-1',
      poLineId: 'li-1',
      materialCode: 'PK-1',
      quantity: 42
    };
    expect(callOffLines(old)).toEqual([
      {
        poId: 'po-1',
        poNumber: 'PO-1',
        poLineId: 'li-1',
        materialCode: 'PK-1',
        quantity: 42
      }
    ]);
  });

  it('AC-2: when a record has lines they win over its single fields', () => {
    const record = {
      poId: 'po-1',
      poNumber: 'PO-1',
      poLineId: 'li-1',
      materialCode: 'PK-1',
      quantity: 42,
      lines: [
        {
          poId: 'po-2',
          poNumber: 'PO-2',
          poLineId: 'li-2',
          materialCode: 'PK-2',
          quantity: 7
        }
      ]
    };
    expect(callOffLines(record)).toEqual([
      {
        poId: 'po-2',
        poNumber: 'PO-2',
        poLineId: 'li-2',
        materialCode: 'PK-2',
        quantity: 7
      }
    ]);
    expect(callOffLineQty(record, 'li-1')).toBe(0);
    expect(callOffLineQty(record, 'li-2')).toBe(7);
  });

  it('callOffLineQty returns the quantity one call-off takes from a PO line, and withCallOffLines writes the single fields', () => {
    const lines = [
      { poId: 'po-1', poNumber: 'PO-1', poLineId: 'li-1', materialCode: 'PK-1', quantity: 1200 },
      { poId: 'po-2', poNumber: 'PO-2', poLineId: 'li-2', materialCode: 'PK-1', quantity: 800 }
    ];
    const c = withCallOffLines({ id: 'co-1' }, lines);
    expect(c).toMatchObject({
      id: 'co-1',
      lines,
      poId: 'po-1',
      poNumber: 'PO-1',
      poLineId: 'li-1',
      materialCode: 'PK-1',
      quantity: 2000
    });
    expect(callOffLineQty(c, 'li-1')).toBe(1200);
    expect(callOffLineQty(c, 'li-2')).toBe(800);
    expect(callOffLineQty(c, 'li-3')).toBe(0);
  });
});

const SRC = path.resolve(__dirname, '../..');

/**
 * @param {string} dir
 * @returns {string[]}
 */
const sourceFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? sourceFiles(p) : [p];
  });

/** Where `poLineId` may still be named, and why. */
const PO_LINE_ID_ALLOWED = new Set([
  // The type.
  'services/data/types.js',
  // The shared functions.
  'services/transitions/callOffLines.js',
  // The commands that receive it.
  'services/transitions/flows/callOff.flow.js',
  'services/data/mock/MockCommandService.js',
  'services/data/mock/callOffTriggerReadModel.js',
  'services/query/commandHooks.js',
  'pages-v2/BuyerCallOffs/hooks/callOffActions.js',
  'pages-v2/BuyerOrderPlan/hooks/useDraftCallOff.js',
  'pages-v2/BuyerOrderPlan/hooks/useDraftGapCallOff.js',
  // Readers that loop over the shared function's result (a line's own field).
  'services/transitions/callOffRules.js',
  'services/transitions/callOffTriggerRules.js',
  'pages-v2/BuyerCallOffs/hooks/useCallOffSections.js',
  'pages-v2/BuyerCallOffs/index.jsx',
  // BL-461b — readers and editors of a call-off's several lines.
  'pages-v2/BuyerCallOffs/components/CallOffFacts.jsx',
  'pages-v2/BuyerCallOffs/components/CallOffPanelBody.jsx',
  'pages-v2/BuyerCallOffs/components/DraftSection.jsx',
  'pages-v2/BuyerCallOffs/components/NewCallOffPanel.jsx',
  // BL-464 — the series preview lists each call-off's PO lines.
  'pages-v2/BuyerCallOffs/components/SeriesPreview.jsx',
  'pages-v2/BuyerCallOffs/utils.js',
  'pages-v2/BuyerCallOffs/hooks/useHighlightArrival.js',
  'pages-v2/SupplierCallOffs/components/CallOffDetails.jsx',
  // The sample data.
  'services/data/mock/fixtures/callOffs.js',
  'services/data/mock/fixtures/stockSimulationSample.js',
  // BL-463b — batch data belongs to one delivery LINE: two lines of a delivery
  // can carry the same material, so the batch rule keys by poId + poLineId
  // (`callOffBatches`), the supplier's batch form prints a row per line
  // (`BatchDataSection`), and the sample shipped-batch helper copies the line's
  // key onto each seeded batch.
  'services/transitions/callOffBatches.js',
  'pages-v2/SupplierCallOffs/components/BatchDataSection.jsx',
  'services/data/mock/fixtures/shippedBatchData.js',
  // PO On Hold's execution key, not a call-off reader.
  'services/transitions/poOnHoldExecution.js',
  // BL-481c — the PO On Hold decision belongs to one PO line: the decision row
  // carries its PO line (`poLineId`), the read model finds the row's decision by
  // it, the store types it, the executor records it, the suggest command sends
  // it and the panel's picker names it.
  'services/data/mock/stores/poOnHoldStore.js',
  'services/data/mock/poOnHoldReadModel.js',
  'services/data/mock/poOnHoldExecutor.js',
  'services/data/mock/targets/poOnHoldDecision.js',
  'services/transitions/flows/poOnHoldDecision.flow.js',
  'pages-v2/poOnHold/PoOnHoldPanel.jsx'
]);

describe('AC-3 — poLineId stays only where the task allows it', () => {
  it('AC-3: poLineId appears only in the allowed files, each with its reason', () => {
    const offenders = sourceFiles(SRC)
      .filter((p) => isSourceFile(p) && !isTestFile(p))
      .filter((p) => /\bpoLineId\b/.test(fs.readFileSync(p, 'utf8')))
      .map((p) => path.relative(SRC, p).split(path.sep).join('/'))
      .filter((p) => !PO_LINE_ID_ALLOWED.has(p))
      .sort();
    expect(offenders).toEqual([]);
  });
});
