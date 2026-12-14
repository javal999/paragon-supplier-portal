// BL-429 — the SAP wide LTP file reader. Every figure and code is made up.
import { describe, expect, it } from 'vitest';
import { isoWeekMonday, parseLtpSapFile, splitLtpSapComponents } from './ltpSapFile';
import { ltpUploadRefusal } from './ltpInputRules';

const PACK = 'FG Code,FG Description,FG BOM Alt.,Component Code,CompntDescription';
const RAW = 'FG Code,SFG Code,SFG Description,Component Code,CompntDescription';
const TAIL = 'UoM,Scrap %,Material Type,Dosage';

/** @param {string[]} lines */
const csv = (...lines) => lines.join('\r\n') + '\r\n';
/** A packaging file with 2 week columns. @param {string[]} rows */
const pack = (...rows) => csv(`${PACK},40.2026,41.2026,${TAIL}`, ...rows);
/** @param {string} component @param {string} a @param {string} b @param {string} [uom] */
const row = (component, a, b, uom = 'PC') =>
  `FG-1,Made-up cream,1,${component},Made-up part,${a},${b},${uom},0,X,1`;

/** @param {string} text */
const read = (text) => {
  const parsed = parseLtpSapFile(text);
  if (!parsed || 'refusal' in parsed) throw new Error(JSON.stringify(parsed));
  return parsed.file;
};
/** @param {string} text */
const refusal = (text) => {
  const parsed = parseLtpSapFile(text);
  return parsed && 'refusal' in parsed ? parsed.refusal : null;
};

describe('ISO week columns', () => {
  it('reads ww.yyyy as the Monday of that ISO week', () => {
    expect(isoWeekMonday(40, 2026)).toBe('2026-09-28');
    expect(isoWeekMonday(53, 2026)).toBe('2026-12-28');
    expect(isoWeekMonday(1, 2027)).toBe('2027-01-04');
  });

  it('holds no week 0, no week 54, and week 53 only in a 53-week year', () => {
    expect(isoWeekMonday(0, 2026)).toBeNull();
    expect(isoWeekMonday(54, 2026)).toBeNull();
    expect(isoWeekMonday(53, 2027)).toBeNull();
  });
});

describe('detection', () => {
  it('leaves the 3-column CSV, and a header lacking either mark, to the other parser', () => {
    expect(parseLtpSapFile('material,week,quantity\nC-1,2026-09-28,5')).toBeNull();
    expect(parseLtpSapFile('C-1,2026-09-28,5')).toBeNull();
    expect(parseLtpSapFile('Component Code,UoM\nC-1,PC')).toBeNull();
    expect(parseLtpSapFile('Material,40.2026\nC-1,5')).toBeNull();
    expect(parseLtpSapFile('')).toBeNull();
  });

  it('finds columns by name in any order and tells the two layouts apart', () => {
    const moved = read(csv('41.2026,UoM,Component Code,40.2026', '2,PC,C-1,1'));
    expect(moved.layout).toBe('packaging');
    expect(moved.components[0]).toEqual({
      materialCode: 'C-1',
      weeks: { '2026-09-28': 1, '2026-10-05': 2 },
      uoms: ['PC']
    });
    expect(moved.weeks.map((w) => w.column)).toEqual(['40.2026', '41.2026']);
    expect(read(csv(`${RAW},40.2026,${TAIL}`, 'FG-1,SFG-A,x,C-1,y,1,KG,0,X,1')).layout).toBe(
      'rawMaterial'
    );
  });
});

describe('reading', () => {
  it('example 1: the same component under 2 finished goods is added, an empty cell is 0', () => {
    const file = read(pack(row('C-100', '10', '0'), row('C-100', '5', '').replace('FG-1', 'FG-2')));
    expect(file.rowCount).toBe(2);
    expect(file.components).toHaveLength(1);
    expect(file.components[0].weeks).toEqual({ '2026-09-28': 15, '2026-10-05': 0 });
    expect(ltpUploadRefusal({ sourceFile: 'x.csv', weeks: file.components[0].weeks })).toBeNull();
  });

  it('example 2: the same component through 2 semi-finished goods is added', () => {
    const file = read(
      csv(
        `${RAW},40.2026,${TAIL}`,
        'FG-1,SFG-A,Made-up base,C-200,Made-up oil,1.5,KG,0,X,1',
        'FG-1,SFG-B,Made-up phase,C-200,Made-up oil,2,KG,0,X,1'
      )
    );
    expect(file.layout).toBe('rawMaterial');
    expect(file.components[0].weeks).toEqual({ '2026-09-28': 3.5 });
  });

  it('adds decimals without float noise', () => {
    const file = read(pack(row('C-1', '0.1', '0'), row('C-1', '0.2', '0')));
    expect(file.components[0].weeks['2026-09-28']).toBe(0.3);
  });

  it('keeps columns in place around quoted commas, quoted line breaks and an unquoted inch mark', () => {
    const file = read(
      pack(
        'FG-1,"Cream, 30 ml",1,C-1,"Cap ""A"",\r\nwhite",3,4,PC,0,X,1',
        'FG-1,Tube 5" long,1,C-2,Made-up,5,6,PC,0,X,1',
        'FG-1,Tube 6" long,1,C-3,Made-up,7,8,PC,0,X,1'
      )
    );
    expect(file.components.map((c) => [c.materialCode, Object.values(c.weeks)])).toEqual([
      ['C-1', [3, 4]],
      ['C-2', [5, 6]],
      ['C-3', [7, 8]]
    ]);
  });
});

describe('refusals', () => {
  it('example 3: "1,200" in 41.2026 on line 3 refuses the file and names both', () => {
    expect(refusal(pack(row('C-1', '1', '2'), row('C-1', '1', '"1,200"')))).toEqual({
      code: 'quantity',
      line: 3,
      week: '41.2026',
      value: '1,200'
    });
  });

  it.each(['-5', '1.', '.5', '1e3', 'abc', '1 200'])('refuses the quantity %s', (value) => {
    expect(refusal(pack(row('C-1', value, '0')))).toMatchObject({
      code: 'quantity',
      line: 2,
      week: '40.2026'
    });
  });

  it('refuses a header with no data row', () => {
    expect(refusal(pack())).toEqual({ code: 'noRows' });
  });

  it('refuses a row with a different cell count', () => {
    expect(refusal(pack(row('C-1', '1', '2'), `${row('C-1', '1', '2')},extra`))).toEqual({
      code: 'cellCount',
      line: 3,
      cells: 12,
      expected: 11
    });
  });

  it('refuses a row with no component code', () => {
    expect(refusal(pack(row('', '1', '2')))).toEqual({ code: 'noComponent', line: 2 });
  });

  it('refuses a repeated week column', () => {
    expect(refusal(csv('Component Code,40.2026,40.2026', 'C-1,1,2'))).toEqual({
      code: 'repeatedWeek',
      week: '40.2026'
    });
  });

  it('refuses a week that does not exist in its year', () => {
    expect(refusal(csv('Component Code,53.2027', 'C-1,1'))).toEqual({
      code: 'noSuchWeek',
      week: '53.2027'
    });
  });

  it('refuses a quoted field that never closes', () => {
    expect(refusal(pack(row('C-1', '1', '2'), 'FG-1,"open,1,C-1,y,1,2,PC,0,X,1'))).toEqual({
      code: 'quote',
      line: 3
    });
  });

  it('counts the line a record starts on, after a quoted line break', () => {
    expect(
      refusal(pack('FG-1,"two\r\nlines",1,C-1,y,1,2,PC,0,X,1', row('C-1', 'x', '2')))
    ).toMatchObject({ line: 4 });
  });
});

describe('what uploads', () => {
  it('skips an unknown component and one with 2 units, each with its reason', () => {
    const file = read(
      pack(
        row('C-1', '1', '1'),
        row('C-2', '1', '1', 'PC'),
        row('C-2', '1', '1', 'KG'),
        row('C-9', '1', '1')
      )
    );
    const split = splitLtpSapComponents(file.components, (code) => code !== 'C-9');
    expect(split.upload.map((c) => c.materialCode)).toEqual(['C-1']);
    expect(split.skipped.map((c) => [c.materialCode, c.reason])).toEqual([
      ['C-2', 'mixedUom'],
      ['C-9', 'unknown']
    ]);
  });
});
