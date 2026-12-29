// BL-233 — the term-label glossary's guards (spec AC-01, AC-04, AC-05, AC-06).
//
// AC-04: a label shown through an i18n key (a CSV header, a sentence, an older
// call site) must be the label of its glossary entry, in EN and in ID; the
// label shown through `TermLabel` IS the entry, so this pins the other copies.
// AC-05: every line of every entry has EN and ID text. AC-06: every "Also
// called" name names its source (BR-10). Each predicate is fired at a known-bad
// and a known-good input below, so a predicate that matches nothing cannot pass
// green over the real glossary.
import { describe, it, expect } from 'vitest';
import { resources } from '@lib/i18n';
import { TERM_LABEL_GLOSSARY } from './index';

/** @typedef {import('./types').TermEntry} TermEntry */
/** @typedef {{ readonly en: string; readonly id: string }} LocaleText */

/** @type {Record<string, string>} */
const EN = resources.en.translation;
/** @type {Record<string, string>} */
const ID = resources.id.translation;

const ENTRIES = /** @type {[string, TermEntry][]} */ (Object.entries(TERM_LABEL_GLOSSARY));

/**
 * A locale pair with a side missing or blank.
 * @param {LocaleText | undefined} text
 * @returns {boolean}
 */
const lacksALocale = (text) => text !== undefined && (!text.en?.trim() || !text.id?.trim());

/**
 * The lines of an entry that lack EN or ID (AC-05).
 * @param {TermEntry} e
 * @returns {string[]}
 */
const missingLocales = (e) =>
  [
    ['label', e.label],
    ['definition', { en: e.en, id: e.id }],
    ['formula', e.formula],
    ['notToConfuse', e.notToConfuse],
    ...(e.alsoCalled ?? []).map((a, i) => [`alsoCalled[${i}].source`, a.source])
  ]
    .filter(([, text]) => lacksALocale(/** @type {LocaleText | undefined} */ (text)))
    .map(([line]) => /** @type {string} */ (line));

/**
 * "Also called" names with no name or no source (AC-06, BR-10).
 * @param {TermEntry} e
 * @returns {string[]}
 */
const unsourcedNames = (e) =>
  (e.alsoCalled ?? [])
    .filter((a) => !a.name?.trim() || lacksALocale(a.source) || !a.source)
    .map((a) => a.name || '(no name)');

/**
 * The i18n keys whose text differs from the entry's label (AC-04).
 * @param {TermEntry} e
 * @param {Record<string, string>} en
 * @param {Record<string, string>} id
 * @returns {string[]}
 */
const drifted = (e, en, id) =>
  (e.labelKeys ?? []).flatMap((k) => [
    ...(en[k] === e.label.en ? [] : [`${k} (en: ${JSON.stringify(en[k])})`]),
    ...(id[k] === e.label.id ? [] : [`${k} (id: ${JSON.stringify(id[k])})`])
  ]);

/** @param {string} text */
const words = (text) => text.trim().split(/\s+/).length;

/**
 * A requirement or decision code (DRC-10, CR-24, MR-7, E14-04, BR-05, INV-D8 …).
 * Codes are for the builders' documents; the reader sees words (F-18).
 */
const CODE = /\b(?:DRC|CR|MR|CAP|INV|ENG|E14|BR|REQ|TL)-[A-Z]?\d+[a-z]?\b/;

/**
 * The lines of an entry, in both locales, that show a requirement code.
 * @param {TermEntry} e
 * @returns {(string | undefined)[]}
 */
const codedLines = (e) =>
  [
    e.label.en,
    e.label.id,
    e.en,
    e.id,
    e.formula?.en,
    e.formula?.id,
    e.notToConfuse?.en,
    e.notToConfuse?.id,
    ...(e.alsoCalled ?? []).flatMap((a) => [a.name, a.source.en, a.source.id])
  ].filter((line) => typeof line === 'string' && CODE.test(line));

describe('term-label glossary (BL-233)', () => {
  it('holds the wave 1 to 11 population, named', () => {
    // A named member, not a count: the guards below run over these entries.
    expect(Object.keys(TERM_LABEL_GLOSSARY)).toEqual(
      expect.arrayContaining([
        'demandAnticipation',
        'carryOver',
        'alertDemandAnticipationUnabsorbed',
        'freeToCallOff',
        'tradeNameStatus',
        'ropFisik',
        'maxStockSupplier',
        'prGenerated',
        'ruleOverride',
        'grAccepted',
        'supConfirmed',
        'invThreeWayMatch',
        'asnShippedQuantity',
        'deliveryRemaining',
        'certInSap',
        'relMascI',
        'poAvgOverdue',
        'fvaValue',
        'tplOnNewAsns',
        'mbFillRate',
        'candComb',
        'commitmentGap',
        'dhAffects'
      ])
    );
  });

  it('AC-04: every i18n copy of a label is the label of its glossary entry, in EN and ID', () => {
    const bad = ENTRIES.flatMap(([term, e]) => drifted(e, EN, ID).map((d) => `${term}: ${d}`));
    expect(bad, `label drifted from its glossary entry:\n${bad.join('\n')}`).toEqual([]);
  });

  it('AC-05: every line of every entry has EN and ID text', () => {
    const bad = ENTRIES.flatMap(([term, e]) => missingLocales(e).map((l) => `${term}.${l}`));
    expect(bad, `line missing a locale:\n${bad.join('\n')}`).toEqual([]);
  });

  it('AC-06: every "Also called" name names its source', () => {
    const bad = ENTRIES.flatMap(([term, e]) => unsourcedNames(e).map((n) => `${term}: ${n}`));
    expect(bad, `name with no source:\n${bad.join('\n')}`).toEqual([]);
  });

  it('F-18: no line of any tip shows a requirement code', () => {
    const bad = ENTRIES.flatMap(([term, e]) => codedLines(e).map((l) => `${term}: ${l}`));
    expect(bad, `requirement code on screen:\n${bad.join('\n')}`).toEqual([]);
  });

  it('BR-07: a definition is at most 40 words', () => {
    const long = ENTRIES.filter(([, e]) => words(e.en) > 40).map(
      ([term, e]) => `${term} (${words(e.en)})`
    );
    expect(long, `definition over 40 words:\n${long.join('\n')}`).toEqual([]);
  });

  it('every i18n key an entry names exists', () => {
    const bad = ENTRIES.flatMap(([term, e]) =>
      (e.labelKeys ?? []).filter((k) => !(k in EN)).map((k) => `${term}: ${k}`)
    );
    expect(bad).toEqual([]);
  });

  it('TL-D1: the figure reads "Demand anticipation (DA)" in EN and ID and says it is not a Delivery Agreement', () => {
    const e = TERM_LABEL_GLOSSARY.demandAnticipation;
    expect(e.label).toEqual({ en: 'Demand anticipation (DA)', id: 'Demand anticipation (DA)' });
    expect(e.notToConfuse?.en).toMatch(/^Delivery Agreement/);
    expect(e.alsoCalled?.map((a) => a.name)).toEqual(['DA']);
  });

  it('TL-D8: the carried quantity reads "Carry-over" in EN and ID, also called sisa DA', () => {
    const e = TERM_LABEL_GLOSSARY.carryOver;
    expect(e.label).toEqual({ en: 'Carry-over', id: 'Carry-over' });
    expect(e.alsoCalled?.map((a) => a.name)).toEqual(['sisa DA']);
  });

  it('TL-D14: the 13-week average reads the team’s "Moving average consumption" in EN and ID', () => {
    expect(TERM_LABEL_GLOSSARY.consumptionAverage.label).toEqual({
      en: 'Moving average consumption',
      id: 'Moving average consumption'
    });
  });

  it('TL-D15: ROP Order is under the safety order’s "Not", never its "Also called"', () => {
    const e = TERM_LABEL_GLOSSARY.safetyOrder;
    expect(e.notToConfuse?.en).toMatch(/ROP Order \(LTP × lead time \+ safety order\)/);
    const names = ENTRIES.flatMap(([, x]) => (x.alsoCalled ?? []).map((a) => a.name));
    expect(names).not.toContain('ROP Order');
  });

  it('TL-D12: Max reads "Max Stock" and the supplier’s "Max Stock Supplier", in EN and ID', () => {
    expect(TERM_LABEL_GLOSSARY.maxStock.label).toEqual({ en: 'Max Stock', id: 'Max Stock' });
    expect(TERM_LABEL_GLOSSARY.maxStockSupplier.label).toEqual({
      en: 'Max Stock Supplier',
      id: 'Max Stock Supplier'
    });
  });

  it('U-08 (BL-246): the LTP tip says how a monthly LTP lands in a week, in EN and ID', () => {
    const { formula } = TERM_LABEL_GLOSSARY.ltp;
    expect(formula?.en).toBe(
      'A monthly LTP (raw material) is spread evenly over the month’s days; a week that straddles two months takes each month’s share.'
    );
    expect(formula?.id).toMatch(/^LTP bulanan \(bahan baku\) dibagi rata/);
  });

  it('TL-D6 / TL-D11: the team’s English words stay English in ID', () => {
    for (const term of /** @type {const} */ ([
      'ropSupplier',
      'protectionBuffer',
      'strategicBuffer',
      'replenishmentCycle',
      'ropFisikSafety',
      'ropToPrincipal'
    ])) {
      const { label } = TERM_LABEL_GLOSSARY[term];
      expect(label.id, term).toBe(label.en);
    }
    expect(TERM_LABEL_GLOSSARY.safetyOrderRopOrder.label.id).toBe('Safety order');
    expect(TERM_LABEL_GLOSSARY.bottleneckLeadTime.label.id).toMatch(/\(ROP Supplier\)$/);
  });

  it('PEX-1 (BL-264): no zone label reads Firm, Trade-off or Forecast; the two zone names stay English in ID', () => {
    const zoneTerms = /** @type {const} */ ([
      'forecastZone',
      'ruleFirmFrozen',
      'ruleForecast',
      'ruleDamped',
      'ruleBandHeld',
      'ruleCumulativeHeld',
      'ruleOverride',
      'tradeOffWithinLimits',
      'seriesHeld',
      'firmDemand',
      'commitmentDue'
    ]);
    for (const term of zoneTerms) {
      const e = TERM_LABEL_GLOSSARY[term];
      for (const text of [e.label.en, e.label.id, e.en, e.id])
        expect(text, term).not.toMatch(
          /\bFirm\b|Trade-off|Forecast —|zona Forecast|Kompromi|\bPasti\b/
        );
    }
    expect(TERM_LABEL_GLOSSARY.forecastZone.en).toMatch(/^Zone Liability: .* Zone Capacity: /);
    expect(TERM_LABEL_GLOSSARY.forecastZone.id).toMatch(/^Zone Liability: .* Zone Capacity: /);
  });

  it('TL-D19 to TL-D22, TL-D26, TL-D27: the owner’s renames to the source wording', () => {
    expect(TERM_LABEL_GLOSSARY.supplierAvailable.label.en).toBe('Supplier available stock');
    expect(TERM_LABEL_GLOSSARY.ptiRop.label).toEqual({ en: 'PTI ROP', id: 'ROP PTI' });
    expect(TERM_LABEL_GLOSSARY.safetyOrderRopOrder.label.en).toBe('Safety order');
    expect(TERM_LABEL_GLOSSARY.ropFisikSafety.label.en).toBe('Safety ROP Fisik');
    expect(TERM_LABEL_GLOSSARY.ropToPrincipal.label.en).toBe('ROP order to principal');
    expect(TERM_LABEL_GLOSSARY.replenishmentCycle.label.en).toBe('Cycle replenishment (f)');
    // TL-D26, TL-D27.
    expect(TERM_LABEL_GLOSSARY.supplierCover.label.id).toBe('Risiko · cakupan stok pemasok');
    expect(TERM_LABEL_GLOSSARY.whatIfMax.label).toEqual({ en: 'Max Stock', id: 'Max Stock' });
  });

  it('TL-D23: a source from the team names only the team, never a question ID', () => {
    const sources = ENTRIES.flatMap(([term, e]) =>
      (e.alsoCalled ?? []).flatMap((a) => [`${term}: ${a.source.en}`, `${term}: ${a.source.id}`])
    );
    expect(sources.filter((s) => /Q-file|playbook|deck|MoM|sheet/i.test(s))).toEqual([]);
    expect(sources).toContain('demandAnticipation: Material Planning team');
  });

  it('TL-D12 / TL-D8 / TL-D1 on the what-if: PR Generated, Incoming, Carry-over, (DA)', () => {
    expect(TERM_LABEL_GLOSSARY.prGenerated.label).toEqual({
      en: 'PR Generated',
      id: 'PR Generated'
    });
    expect(TERM_LABEL_GLOSSARY.whatIfIncoming.label.en).toBe('Incoming');
    expect(TERM_LABEL_GLOSSARY.whatIfIncoming.notToConfuse?.en).toMatch(/^Incoming DA/);
    expect(TERM_LABEL_GLOSSARY.whatIfCarryOver.label).toEqual({
      en: 'Carry-over',
      id: 'Carry-over'
    });
    for (const term of /** @type {const} */ (['daOverLeadTime', 'daCurrentPlan', 'daScenario'])) {
      const { label } = TERM_LABEL_GLOSSARY[term];
      expect(label.en, term).toMatch(/^Demand anticipation \(DA\)/);
      expect(label.id, term).toMatch(/^Demand anticipation \(DA\)/);
    }
  });

  it('TL-D12 on the goods receipts and TL-D11 on the order summary', () => {
    // TL-D46 replaces "Diterima" (TL-D12, TL-D29): the received column has that name.
    expect(TERM_LABEL_GLOSSARY.grAccepted.label).toEqual({ en: 'Accepted', id: 'Lolos inspeksi' });
    expect(TERM_LABEL_GLOSSARY.grReceived.label.id).toBe('Diterima');
    expect(TERM_LABEL_GLOSSARY.supDiscrepancy.label.id).toBe('Ketidaksesuaian');
    expect(TERM_LABEL_GLOSSARY.supDifference.label.id).toBe('Selisih');
    expect(TERM_LABEL_GLOSSARY.summaryCallOffs.label.id).toBe('Call-off');
  });

  it('TL-D12 on invoices and shipments: one word on both sides', () => {
    // TL-D30 (supersedes Q17): Returned and Disputed are different states.
    expect(TERM_LABEL_GLOSSARY.supInvDisputed.label).toEqual({
      en: 'Returned',
      id: 'Dikembalikan'
    });
    expect(TERM_LABEL_GLOSSARY.invDisputed.label.en).toBe('Disputed');
    expect(TERM_LABEL_GLOSSARY.supThreeWayMatch.label).toEqual(
      TERM_LABEL_GLOSSARY.invThreeWayMatch.label
    );
    expect(TERM_LABEL_GLOSSARY.asnDiscrepancy.label.id).toBe('Ketidaksesuaian');
  });

  it('TL-D12 Q25: the agreement card’s Remaining reads "Sisa kuantitas", apart from sisa DA', () => {
    expect(TERM_LABEL_GLOSSARY.deliveryRemaining.label).toEqual({
      en: 'Remaining',
      id: 'Sisa kuantitas'
    });
    expect(TERM_LABEL_GLOSSARY.deliveryRemaining.notToConfuse?.en).toMatch(/sisa DA/);
  });

  it('TL-D12 Q26 and TL-D11 on the supplier pages', () => {
    expect(TERM_LABEL_GLOSSARY.supplierChannel.label.en).toBe('Channel');
    expect(TERM_LABEL_GLOSSARY.catalogLeadTime.label).toEqual({ en: 'Lead time', id: 'Lead time' });
    expect(TERM_LABEL_GLOSSARY.mrpLeadTime.label.id).toBe('Lead time');
    expect(TERM_LABEL_GLOSSARY.mbMaterialLead.label.id).toBe('Lead time');
  });

  it('TL-D12 Q11, Q14, Q15 and TL-D11 on the warehouse and collaboration pages', () => {
    expect(TERM_LABEL_GLOSSARY.commitmentGap.label.en).toBe('Commitment gap');
    expect(TERM_LABEL_GLOSSARY.fillStatus.label).toEqual({ en: 'Status', id: 'Status' });
    // PEX-1 (BL-264) — the zone is renamed; TL-D11 still keeps the zone name English in ID.
    expect(TERM_LABEL_GLOSSARY.firmDemand.label).toEqual({
      en: 'Zone Liability demand',
      id: 'Kebutuhan Zone Liability'
    });
    expect(TERM_LABEL_GLOSSARY.maxStock.labelKeys).toContain('co.trigger.max');
  });

  it('TL-D31, TL-D32: rates are named as rates; band and stale period', () => {
    expect(TERM_LABEL_GLOSSARY.relConfirmation.label.en).toBe('Confirmation rate');
    expect(TERM_LABEL_GLOSSARY.relCommitment.label.en).toBe('Commitment reliability');
    // TL-D34: the two CFOT measures stay apart by their basis (FUX-D5).
    expect(TERM_LABEL_GLOSSARY.relCfot.label.en).toBe('CFOT, by PO line');
    expect(TERM_LABEL_GLOSSARY.perfCfot.label.en).toBe('CFOT, confirmed for the requested date');
    // TL-D35: the owner accepted the proposed label changes.
    expect(TERM_LABEL_GLOSSARY.grExpected.label.en).toBe('Shipped');
    expect(TERM_LABEL_GLOSSARY.poOverdue.label.id).toBe('Lewat jatuh tempo');
    expect(TERM_LABEL_GLOSSARY.invOverdue.label.id).toBe('Lewat jatuh tempo');
    expect(TERM_LABEL_GLOSSARY.poPendingConfirmation.label.en).toBe('Awaiting response');
    expect(TERM_LABEL_GLOSSARY.counterQty.label.en).toBe('Counter-offer quantity');
    expect(TERM_LABEL_GLOSSARY.counterDate.label.en).toBe('Counter-offer date');
    expect(TERM_LABEL_GLOSSARY.performanceBand.label).toEqual({
      en: 'Performance band',
      id: 'Kelompok kinerja'
    });
    expect(TERM_LABEL_GLOSSARY.staleAfter.label).toEqual({
      en: 'Stale period',
      id: 'Periode usang'
    });
  });

  it('TL-D9 / TL-D13: the labels waiting on the team keep their wording', () => {
    expect(TERM_LABEL_GLOSSARY.wouldBe.label).toEqual({
      en: 'Would be',
      id: 'Jika dihitung ulang'
    });
    expect(TERM_LABEL_GLOSSARY.surplusAbsorbed.label).toEqual({
      en: 'Surplus absorbed',
      id: 'Kelebihan diserap'
    });
    expect(TERM_LABEL_GLOSSARY.daAfterCheck.label).toEqual({
      en: 'After the check',
      id: 'Setelah pemeriksaan'
    });
  });
});

describe('the predicates still fire, both ways', () => {
  /** @type {TermEntry} */
  const good = {
    label: { en: 'Gap', id: 'Kekurangan' },
    en: 'A real definition.',
    id: 'Definisi yang nyata.',
    alsoCalled: [{ name: 'X', source: { en: 'Team', id: 'Tim' } }],
    labelKeys: ['k']
  };

  it('drifted flags a key whose text differs in either locale, and passes an equal one', () => {
    expect(drifted(good, { k: 'Gap' }, { k: 'Kekurangan' })).toEqual([]);
    expect(drifted(good, { k: 'Gaps' }, { k: 'Kekurangan' })).toEqual(['k (en: "Gaps")']);
    expect(drifted(good, { k: 'Gap' }, {})).toEqual(['k (id: undefined)']);
  });

  it('missingLocales flags a blank ID line, and passes a full entry', () => {
    expect(missingLocales(good)).toEqual([]);
    expect(missingLocales({ ...good, formula: { en: 'a − b', id: ' ' } })).toEqual(['formula']);
  });

  it('codedLines flags a code in a formula or a source, and passes plain words', () => {
    expect(codedLines(good)).toEqual([]);
    expect(codedLines({ ...good, formula: { en: 'LTP × lead time (DRC-10).', id: 'x' } })).toEqual([
      'LTP × lead time (DRC-10).'
    ]);
    expect(
      codedLines({ ...good, alsoCalled: [{ name: 'X', source: { en: 'hub, CR-24', id: 'hub' } }] })
    ).toEqual(['hub, CR-24']);
  });

  it('unsourcedNames flags a name with no source, and passes a sourced one', () => {
    expect(unsourcedNames(good)).toEqual([]);
    expect(
      unsourcedNames({
        ...good,
        alsoCalled: [{ name: 'Y', source: /** @type {LocaleText} */ ({ en: '', id: '' }) }]
      })
    ).toEqual(['Y']);
  });
});
