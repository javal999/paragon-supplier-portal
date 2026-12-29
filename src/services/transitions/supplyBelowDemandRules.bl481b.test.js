// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — a quantity no open PO covers (AC-7): 2,000 against 1,200
// left on the open POs leaves 800 not covered, shown for information with
// "ROP Order decides the new order", never a PR recommendation.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { proposeForGaps } from './supplyBelowDemandRules';
import { supplyGapEn, supplyGapId } from '@lib/i18n/supplyGap';

describe('BL-481b — What to order, supply below demand', () => {
  it('AC-7 — 2,000 with 1,200 left on the open POs shows 800 not covered; no page recommends a PR for 800', () => {
    const proposal = proposeForGaps(
      [{ week: '2026-09-14', gap: 2000 }],
      [
        {
          poId: 'po-1',
          poNumber: 'PO-1',
          orderDate: '2026-01-01',
          lineId: 'li-1',
          balance: 1200,
          open: true
        }
      ]
    ).get('2026-09-14');
    expect(proposal?.callOffs).toEqual([
      { poId: 'po-1', poNumber: 'PO-1', lineId: 'li-1', qty: 1200, balance: 1200 }
    ]);
    expect(proposal?.newPoQty).toBe(800);

    const en = supplyGapEn['supplyGap.proposal.newPo']
      .replace('{{qty}}', '800')
      .replace('{{uom}}', 'PCS');
    expect(en).toContain('800');
    expect(en).toContain('Not covered by open PO');
    expect(en).toContain('ROP Order decides the new order');
    expect(en).not.toMatch(/\bPR\b|recommend|New PO needed/i);

    const id = supplyGapId['supplyGap.proposal.newPo']
      .replace('{{qty}}', '800')
      .replace('{{uom}}', 'PCS');
    expect(id).toContain('800');
    expect(id).toContain('Tidak tertutup PO terbuka');
    expect(id).toContain('ROP Order yang menentukan pesanan baru');
    expect(id).not.toMatch(/\bPR\b|rekomendasi|Perlu PO baru/i);
  });
});
