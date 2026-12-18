// The weekly page's row form, its Excel template and its draft — the pure rules
// the page, the file and the draft all share (owner decision 2026-12-17).

import { describe, expect, it } from 'vitest';
import {
  declareFiguresOf,
  rowFormOf,
  rowProblemOf,
  runsTotal,
  sameRow
} from './weeklyConfirmationForm';
import { readTemplateRows, templateRowsOf } from './weeklyTemplate';
import { readWeeklyDraft, weeklyDraftKey, writeWeeklyDraft } from './weeklyDraft';

/** @returns {{ store: Record<string, string>; storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> }} */
const memoryStorage = () => {
  /** @type {Record<string, string>} */
  const store = {};
  return {
    store,
    storage: {
      getItem: (k) => store[k] ?? null,
      setItem: (k, v) => {
        store[k] = v;
      },
      removeItem: (k) => {
        delete store[k];
      }
    }
  };
};

describe('the row form', () => {
  it('reads a position into one run per production entry, in date order', () => {
    const form = rowFormOf({
      supplierSoh: 100,
      feedstock: undefined,
      incoming: [
        { source: 'production', date: '2027-01-05', quantity: 15, reference: null },
        { source: 'production', date: '2026-12-22', quantity: 20, reference: null },
        { source: 'asn', date: '2026-12-20', quantity: 9, reference: 'ASN-1' }
      ]
    });
    expect(form.runs).toEqual([
      { qty: '20', date: '2026-12-22' },
      { qty: '15', date: '2027-01-05' }
    ]);
    expect(runsTotal(form.runs)).toBe(35);
    expect(form.feedstock).toBe('');
  });

  it('feedstock is optional; a run above 0 needs its own date; a blank run is ignored', () => {
    const ok = { soh: '10', feedstock: '', runs: [{ qty: '', date: '' }] };
    expect(rowProblemOf(ok)).toBeNull();
    expect(rowProblemOf({ ...ok, feedstock: '-1' })).toBe('feedstockInvalid');
    expect(rowProblemOf({ ...ok, soh: '' })).toBe('sohInvalid');
    expect(rowProblemOf({ ...ok, runs: [{ qty: '5', date: '' }] })).toBe('runDateMissing');
    expect(rowProblemOf({ ...ok, runs: [{ qty: '5', date: '22/12/2026' }] })).toBe(
      'runDateInvalid'
    );
    expect(rowProblemOf({ ...ok, runs: [{ qty: 'x', date: '2026-12-22' }] })).toBe('runQtyInvalid');
  });

  it('compares figures, not text, and ignores blank runs', () => {
    const a = { soh: '10', feedstock: '', runs: [{ qty: '5', date: '2026-12-22' }] };
    expect(sameRow(a, { ...a, soh: '10.0', runs: [...a.runs, { qty: '', date: '' }] })).toBe(true);
    expect(sameRow(a, { ...a, soh: '11' })).toBe(false);
  });

  it('writes every run above 0, the total and the latest date', () => {
    expect(
      declareFiguresOf({
        soh: '10',
        feedstock: '',
        runs: [
          { qty: '20', date: '2026-12-22' },
          { qty: '0', date: '' },
          { qty: '15', date: '2027-01-05' }
        ]
      })
    ).toEqual({
      totalQty: 10,
      inProductionQty: 35,
      productionCompletionDate: '2027-01-05',
      inProductionRuns: [
        { quantity: 20, completionDate: '2026-12-22' },
        { quantity: 15, completionDate: '2027-01-05' }
      ]
    });
    expect(declareFiguresOf({ soh: '3', feedstock: '', runs: [] })).toEqual({
      totalQty: 3,
      inProductionQty: 0
    });
  });
});

describe('the Excel template', () => {
  const materials = [
    {
      materialCode: 'A',
      materialLabel: 'Bottle',
      form: {
        soh: '45000',
        feedstock: '12000',
        runs: [
          { qty: '20000', date: '2026-12-22' },
          { qty: '15000', date: '2027-01-05' }
        ]
      }
    },
    { materialCode: 'B', materialLabel: 'Cap', form: { soh: '80000', feedstock: '', runs: [] } }
  ];

  it('writes one row per material and one more per extra run, which carries only the run', () => {
    expect(templateRowsOf(materials)).toEqual([
      ['A', 'Bottle', 45000, 20000, '2026-12-22', 12000],
      ['A', 'Bottle', '', 15000, '2027-01-05', ''],
      ['B', 'Cap', 80000, '', '', '']
    ]);
  });

  it('reads its own output back as the same figures', () => {
    const rows = templateRowsOf(materials).map((r) => r.map(String));
    const read = readTemplateRows(rows, ['A', 'B']);
    expect(read.refused).toEqual([]);
    expect(read.accepted.map((m) => m.materialCode)).toEqual(['A', 'B']);
    expect(read.accepted[0].form.runs).toHaveLength(2);
    for (const m of read.accepted)
      expect(
        sameRow(
          m.form,
          /** @type {NonNullable<typeof materials[number]['form']>} */ (
            materials.find((x) => x.materialCode === m.materialCode)?.form
          )
        )
      ).toBe(true);
  });

  it('refuses a whole material once, naming its first row and the reason, and skips blank rows', () => {
    const read = readTemplateRows(
      [
        ['A', 'Bottle', '', '5', '2026-12-22', ''],
        ['', '', '', '', '', ''],
        ['B', 'Cap', '10', '5', '', ''],
        ['Z', 'Ghost', '1', '', '', ''],
        ['', '', '1', '', '', '']
      ],
      ['A', 'B']
    );
    expect(read.accepted).toEqual([]);
    expect(read.refused).toEqual([
      { row: 2, materialCode: 'A', reason: 'sohEmpty' },
      { row: 4, materialCode: 'B', reason: 'runDateMissing' },
      { row: 5, materialCode: 'Z', reason: 'unknownMaterial' },
      { row: 6, materialCode: '', reason: 'codeMissing' }
    ]);
  });
});

describe('the draft store', () => {
  const key = weeklyDraftKey('sup-1', '2026-08-31');
  const row = { soh: '1', feedstock: '', runs: [{ qty: '2', date: '2026-12-22' }] };

  it('round-trips, is keyed by supplier and week, and an empty draft removes the key', () => {
    const { store, storage } = memoryStorage();
    expect(readWeeklyDraft(key, storage).status).toBe('none');
    expect(
      writeWeeklyDraft(key, { savedAt: '2026-12-17T07:05:00.000Z', rows: { A: row } }, storage)
    ).toBe(true);
    expect(readWeeklyDraft(key, storage)).toEqual({
      status: 'ok',
      savedAt: '2026-12-17T07:05:00.000Z',
      rows: { A: row }
    });
    expect(readWeeklyDraft(weeklyDraftKey('sup-2', '2026-08-31'), storage).status).toBe('none');
    expect(readWeeklyDraft(weeklyDraftKey('sup-1', '2026-09-07'), storage).status).toBe('none');
    writeWeeklyDraft(key, { savedAt: '', rows: {} }, storage);
    expect(Object.keys(store)).toEqual([]);
  });

  it('reports a stored value it cannot read, never a guess', () => {
    const { store, storage } = memoryStorage();
    for (const bad of ['{nope', '[]', '{"savedAt":"x","rows":{"A":{"soh":1}}}', '"text"']) {
      store[key] = bad;
      expect(readWeeklyDraft(key, storage).status).toBe('unreadable');
    }
  });

  it('says false when the browser refuses the write', () => {
    expect(
      writeWeeklyDraft(
        key,
        { savedAt: 'x', rows: { A: row } },
        {
          setItem: () => {
            throw new Error('quota');
          },
          removeItem: () => {}
        }
      )
    ).toBe(false);
  });
});
