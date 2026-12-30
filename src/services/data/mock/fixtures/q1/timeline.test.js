import { describe, expect, it } from 'vitest';
import { Q1_WEEK_COUNT, q1Monday } from '@lib/datasetMode';
import { CLOSED_WEEKS, EXCEPTIONS, PIPO } from './inputs';
import { q1Rows } from './rows';
import { q1Tracks } from './timeline';

const sum = (/** @type {readonly number[]} */ xs) => xs.reduce((a, b) => a + b, 0);
const ALL_WEEKS = Array.from({ length: Q1_WEEK_COUNT }, (_, i) => i + 1);

describe.each(q1Tracks().map((t) => [t.material.label, t]))(
  'Q1 2027 timeline — %s',
  (_label, track) => {
    const {
      material: m,
      weeks,
      callOffs,
      pos
    } = /** @type {import('./timeline').Q1Track} */ (track);

    it('stock, open PO, supplier stock and feedstock balance every week and chain to the next', () => {
      weeks.forEach((w, i) => {
        expect(w.closing).toBe(w.opening + w.accepted - w.used);
        expect(w.ospoClosing).toBe(w.ospoOpening + w.newPo - w.calledOff);
        expect(w.fgClosing).toBe(w.fgOpening + w.produced - w.shipped);
        expect(w.feedClosing).toBe(w.feedOpening + w.feedReceived - w.produced);
        const next = weeks[i + 1];
        if (!next) return;
        expect(next.opening).toBe(w.closing);
        expect(next.ospoOpening).toBe(w.ospoClosing);
        expect(next.fgOpening).toBe(w.fgClosing);
        expect(next.feedOpening).toBe(w.feedClosing);
      });
    });

    it('never runs out at PTI or at the supplier, and never makes more than capacity', () => {
      for (const w of weeks) {
        expect(w.lowest).toBeGreaterThanOrEqual(0);
        expect(w.fgClosing).toBeGreaterThanOrEqual(0);
        expect(w.feedClosing).toBeGreaterThanOrEqual(0);
        expect(w.produced).toBeLessThanOrEqual(w.capacity);
      }
    });

    it('each week’s totals are the sum of its documents', () => {
      for (const w of weeks) {
        const parts = callOffs.flatMap((c) => c.parts).filter((p) => p.week === w.week);
        expect(w.accepted).toBe(sum(parts.map((p) => p.accepted)));
        expect(w.shipped).toBe(sum(parts.map((p) => p.shipped)));
        expect(w.calledOff).toBe(
          sum(callOffs.filter((c) => c.releaseWeek === w.week).map((c) => c.quantity))
        );
      }
    });

    it('no PO line gives more than it holds, and a call-off never precedes its PO', () => {
      for (const po of pos) {
        const mine = callOffs.filter((c) => c.poId === po.id);
        expect(sum(mine.map((c) => c.quantity))).toBeLessThanOrEqual(po.quantity);
        for (const c of mine) expect(q1Monday(c.releaseWeek) >= po.orderDate).toBe(true);
      }
    });

    it('opens on the workbook’s stock and open PO, and nothing arrives in the Eid week', () => {
      expect(weeks[0].opening).toBe(m.soh);
      expect(weeks[0].ospoOpening).toBe(m.ospo);
      for (const w of CLOSED_WEEKS) expect(weeks[w - 1].accepted).toBe(0);
    });
  }
);

describe('Q1 2027 timeline — the stories', () => {
  it('every exception in the inputs really happens', () => {
    const seen = q1Tracks().flatMap((t) => t.callOffs.filter((c) => c.exception));
    expect(seen.map((c) => c.exception).sort()).toEqual(
      Object.values(EXCEPTIONS)
        .map((e) => e.kind)
        .sort()
    );
  });

  it('PIPO: the worksheet’s one last order covers its schedule, then the new code takes over', () => {
    const [old, next] = [PIPO.oldCode, PIPO.newCode].map(
      (code) =>
        /** @type {import('./timeline').Q1Track} */ (
          q1Tracks().find((t) => t.material.code === code)
        )
    );
    // The worksheet: 10,182 to make, 7,992 in stock, 2,190 short, order 10,000.
    expect(sum(old.weeks.map((w) => w.used))).toBe(10_182);
    expect(old.weeks[0].prNeed).toBe(2_190);
    expect(old.weeks.map((w) => w.newPo)).toEqual([10_000, ...Array(11).fill(0)]);
    expect(old.weeks[Q1_WEEK_COUNT - 1].closing).toBe(7_810);
    // One code at a time carries demand.
    next.weeks.forEach((w) => expect(w.ltp > 0).toBe(w.week >= PIPO.switchWeek));
    expect(old.weeks.slice(PIPO.switchWeek - 1).every((w) => w.ltp === 0)).toBe(true);
  });

  it('max stock is at least ROP Fisik plus one delivery', () => {
    for (const { material: m } of q1Tracks())
      expect(m.maxStock).toBeGreaterThanOrEqual(m.ropFisik + m.mdq);
  });

  it('LTP and the first weeks are the workbook’s own figures', () => {
    const sstp = q1Tracks()[0];
    expect(sstp.weeks.slice(0, 4).map((w) => w.ltp)).toEqual([15_385, 26_729, 28_710, 10_063]);
    // One production batch: the sheet's SS with MPQ 27,311.
    expect(sstp.weeks[0].safetyOrder).toBe(27_311);
  });
});

describe('Q1 2027 rows — every document names the one before it', () => {
  it.each(ALL_WEEKS)('week %i', (week) => {
    const r = q1Rows(week);
    const po = new Map(r.purchaseOrders.map((x) => [x.id, x]));
    const co = new Map(r.callOffs.map((x) => [x.id, x]));
    const asn = new Map(r.asns.map((x) => [x.asnNumber, x]));
    const gr = new Map(r.goodsReceipts.map((x) => [x.id, x]));
    for (const c of r.callOffs) expect(po.get(c.poId)?.poNumber).toBe(c.poNumber);
    for (const a of r.asns) {
      const c = co.get(a.callOffId ?? '');
      expect(c?.poNumber).toBe(a.poReference);
      expect(c?.materialCode).toBe(a.lineItems[0].materialCode);
      expect(c?.confirmation?.deliveries.map((d) => d.date)).toContain(a.eta);
    }
    for (const g of r.goodsReceipts) {
      const line = g.inspectionResults[0];
      expect(line.qtyExpected).toBe(asn.get(g.asnNumber ?? '')?.lineItems[0].shippedQty);
      expect(line.qtyAccepted + line.qtyRejected).toBe(line.qtyReceived);
      expect(g.receivedDate < q1Monday(week)).toBe(true);
    }
    for (const i of r.invoices)
      expect(i.lines?.[0].quantity).toBe(
        gr.get(i.lines?.[0].receiptId ?? '')?.inspectionResults[0].qtyAccepted
      );
    for (const rows of [r.purchaseOrders, r.callOffs, r.goodsReceipts, r.invoices])
      expect(new Set(rows.map((x) => x.id)).size).toBe(rows.length);
  });
});
