// PIPO DA transition — [Proposed, 2026-12-01]. The pure rule the S7 and S8
// scenarios read: the old-to-new split preserves the pair's weekly LTP.

import { describe, expect, it } from 'vitest';
import {
  PIPO_RULES_VERSION,
  pipoSwitchIndex,
  pipoWeeks,
  splitPipoLtp
} from './pipoTransitionRules';

const WEEKS = pipoWeeks('2026-12-07', 6);
const LTP = [100, 200, 300, 400, 500, 600];

describe('PIPO DA transition [Proposed]', () => {
  it('is pinned by a rules version the registry cites', () => {
    expect(PIPO_RULES_VERSION).toBe('pipo-2026-12-01.1');
  });

  it('S7: half the LTP moves at the switch week and the pair’s total holds', () => {
    const split = splitPipoLtp(
      LTP,
      { fromCode: 'PK-PETB-8801', toCode: 'PK-PETB-8802', switchWeek: '2027-01-04', share: 0.5 },
      WEEKS
    );
    expect(split.switchIndex).toBe(4);
    expect(split.from).toEqual([100, 200, 300, 400, 250, 300]);
    expect(split.to).toEqual([0, 0, 0, 0, 250, 300]);
    split.from.forEach((qty, i) => expect(qty + split.to[i]).toBe(LTP[i]));
  });

  it('S8: a retired SKU fades over its run-out and the successor absorbs it', () => {
    const split = splitPipoLtp(
      [400, 400, 400, 400, 400, 400],
      {
        fromCode: 'PK-PETB-8801',
        toCode: 'PK-PETB-8802',
        switchWeek: '2026-12-21',
        share: 0,
        runOutWeeks: 4
      },
      WEEKS
    );
    expect(split.switchIndex).toBe(2);
    expect(split.from).toEqual([400, 400, 300, 200, 100, 0]);
    expect(split.to).toEqual([0, 0, 100, 200, 300, 400]);
  });

  it('rounds the moved share and gives the remainder to the old code, so no unit is created', () => {
    const split = splitPipoLtp(
      [101, 103, 107],
      { fromCode: 'A', toCode: 'B', switchWeek: '2026-12-07', share: 0.5 },
      pipoWeeks('2026-12-07', 3)
    );
    expect(split.from).toEqual([50, 51, 53]);
    expect(split.to).toEqual([51, 52, 54]);
    [101, 103, 107].forEach((qty, i) => expect(split.from[i] + split.to[i]).toBe(qty));
  });

  it('refuses a switch week outside the horizon, a share outside 0 to 1, and a negative run-out', () => {
    expect(() =>
      pipoSwitchIndex({ fromCode: 'A', toCode: 'B', switchWeek: '2027-06-07', share: 0.5 }, WEEKS)
    ).toThrow(/not in the horizon/);
    expect(() =>
      pipoSwitchIndex({ fromCode: 'A', toCode: 'B', switchWeek: '2026-12-07', share: 1.2 }, WEEKS)
    ).toThrow(/share must be between 0 and 1/);
    expect(() =>
      pipoSwitchIndex(
        { fromCode: 'A', toCode: 'B', switchWeek: '2026-12-07', share: 0.5, runOutWeeks: -1 },
        WEEKS
      )
    ).toThrow(/runOutWeeks/);
  });
});
