// ────────────────────────────────────────────────────────────────────────────
// DRC-2 (BL-188) and DRC-4 (BL-190) — the rolling demand anticipation read
// model over the mock stores.
//
// ONE place gathers the inputs and hands them to the pure rules
// (`demandAnticipationRules`, which call `osipRules.js`), so the read service,
// the publish target and its policy hook see the same figures:
//   · LTP — every current forecast version's lines (`allCommitmentLines`),
//     spread by day per week (`groupWeekLtp`), as capacity and CAP-9 read it;
//   · SOH — the supplier's share of PTI's stock on hand (`ptiStockStore`, BL-199), as the
//     page computed it before (CAP-D11);
//   · lead time and MPQ — the pair's source in the engine dataset:
//     `leadTimeBreakdown(...).totalWeeks` (DRC-6, BL-192) and `orderMultiple`
//     (MPQ = orderMultiple until the master data feed carries MPQ, wave 2
//     default);
//   · call-offs — released call-offs by need-date week (`openSupplyIndex`,
//     CAP-12's own classification);
//   · OSPO — open PO quantity not yet called off: the balance of the pair's
//     blanket lines (`blanketBalances`, CAP-12), the chain's start when the
//     previous planning week was not published;
//   · the previous planning week's publication — OSPO and additional PO (the
//     chain, [Default A9]) and the remainders it carried;
//   · OSPR and the last 4 weeks of sales orders per supplier × material — the
//     hub holds neither (PRs carry no material code; sales orders are per FG
//     SKU), so both are passed as null and every figure is flagged;
//   · recorded consumption — `consumptionStore` (CAP-11, kept), split by LTP
//     share (BL-211);
//   · BL-210 — the supplier's consumption share, MOQ and koli as ROP Order's
//     safety order reads them (`osipSafetySizes`), so the week-1 safety order
//     is ROP Order's under every `sdSource` and `safetyRounding` variant.
// Today's figures and "would be" are computed here at read, never stored.
// ────────────────────────────────────────────────────────────────────────────

/** @import { DemandAnticipationPair, DemandAnticipationPublication, DemandAnticipationRow, PairFigure, RollingDaInputs, UnabsorbedExcess } from '../../transitions/demandAnticipationRules' */
import { NO_PERSON } from '@context/noPerson';
import { SDC_SIMULATED_NOW, materialEntry, sdcClock } from '../../sdc';
import { leadTimeBreakdown } from '../../engine/leadTimeSteps';
import {
  DEMAND_ANTICIPATION_RULES,
  chainFor,
  demandAnticipationPairs,
  demandAnticipationRows,
  entriesOf,
  hubWeeks,
  ltpSplitShares,
  pairKey,
  publicationOf,
  rollingDaFigure,
  unabsorbedOf
} from '../../transitions/demandAnticipationRules';
import { withConsumption } from '../../transitions/consumptionRules';
import { blanketBalances, openSupplyIndex } from '../../transitions/supplyBelowDemandRules';
import { groupWeekLtp } from '../../transitions/capacityRules';
import { ltpWeeks, materialLtpInputs } from '../../transitions/ltpInputRules';
import { bufferModelAFor } from './bufferModelARead';
import { protectionAdder } from '../../transitions/bufferModelA';
import { ltpInputStore } from './stores/ltpInputStore';
import { osipParamStore } from './stores/osipParamStore';
import { safetyOrderChoiceStore } from './stores/safetyOrderChoiceStore';
import { safetyOrderChoiceFor, safetyOrderHistory } from '../../transitions/safetyOrderChoiceRules';
import { daCauses, daMoved } from '../../transitions/daCauseRules';
import { consumptionStore } from './stores/consumptionStore';
import { callOffStore } from './stores/callOffStore';
import { purchaseOrderStore } from './stores/purchaseOrderStore';
import { goodsReceiptStore } from './stores/goodsReceiptStore';
import { asnStore } from './stores/asnStore';
import { inventoryDeclarationStore } from './stores/inventoryDeclarationStore';
import { incomingFor } from '../../transitions/callOffRules';
import { allCommitmentLines } from './forecastReadModel';
import { engineDataset } from './fixtures/engineDataset';
import { ptiStockStore } from './stores/ptiStockStore';
import { supplierNameOf } from './inventoryReadModel';
import { demandAnticipationStore } from './stores/demandAnticipationStore';
import { standingAgreements } from '../../transitions/daAgreementRules';
import { osipSafetySizes } from './osipSafetyReadModel';
/** @import { SupplierDaRowCore } from '../../transitions/supplierDaView' */
import { supplierDaRows } from '../../transitions/supplierDaView';
import { daConfirmationDueAt, daDeadlinePublication } from '../../transitions/daConfirmationRules';
/** @import { DaConfirmationView } from './daConfirmationReadModel' */
import { daConfirmationView } from './daConfirmationReadModel';
import { hubWorkingCalendar } from '../../transitions/workingCalendarStore';

/**
 * The pair's source in the engine dataset (lead time, MPQ), or undefined.
 * @param {string} supplierId
 * @param {string} materialCode
 */
const sourceOf = (supplierId, materialCode) =>
  engineDataset().sources.find(
    (s) => s.supplierId === supplierId && s.materialCode === materialCode
  );

/**
 * DRC-2 BR-01 — the pair's lead time in weeks (DRC-6), or null with no source.
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {number | null}
 */
export function leadTimeWeeksOf(supplierId, materialCode) {
  const src = sourceOf(supplierId, materialCode);
  return src ? leadTimeBreakdown(src).totalWeeks : null;
}

/**
 * BL-267 (PEX-5) — the pair's LTP weeks: the three series and the buffers.
 * `source` is the forecast spread by week. PSC-4 (BL-339) — DA reads LTP A
 * (`ltpWeeks().used`, BR-01); the choice no longer picks the series.
 * PEX-D25 (BL-293) — an uploaded series is split to the supplier by the
 * sourcing share on record (`ltpSplitShares`); the LTP share over the first
 * share-window weeks only when the material has none. `split` says which.
 * @param {{ supplierId: string; materialCode: string }} p
 * @param {readonly string[]} weeks hub Mondays from the current week
 * @param {readonly import('../../transitions/capacityRules').LtpLine[]} lines
 */
export function ltpWeeksOf(p, weeks, lines) {
  const inputs = materialLtpInputs(ltpInputStore.all(), p.materialCode);
  // Nothing uploaded: the forecast source stands and nothing here needs the
  // weekly spread, which is the costly part (a day loop per line and week).
  if (!inputs.hasUpload)
    return {
      aFromUpload: false,
      a: /** @type {readonly number[]} */ ([]),
      festive: /** @type {readonly (number | null)[]} */ ([]),
      b: /** @type {readonly (number | null)[]} */ ([]),
      used: /** @type {readonly number[]} */ ([]),
      strategicBuffer: /** @type {readonly (number | null)[]} */ ([]),
      protectionBuffer: /** @type {readonly (number | null)[]} */ ([]),
      flags: /** @type {readonly import('../../transitions/ltpInputRules').LtpInputFlag[]} */ ([]),
      inputs,
      hasUpload: false,
      split: /** @type {LtpSplit | null} */ (null)
    };
  const source = weeks.map((w) => groupWeekLtp(lines, p.supplierId, [p.materialCode], w));
  const suppliers = [
    ...new Set(lines.filter((l) => l.materialCode === p.materialCode).map((l) => l.supplierId))
  ].sort();
  const { shares, from } = ltpSplitShares(
    engineDataset().sources,
    lines,
    p.materialCode,
    suppliers.length ? suppliers : [p.supplierId],
    weeks.slice(0, DEMAND_ANTICIPATION_RULES.shareWindowWeeks)
  );
  const share = shares.get(p.supplierId) ?? 0;
  return {
    ...ltpWeeks(weeks, source, inputs, share),
    hasUpload: true,
    inputs,
    split: /** @type {LtpSplit | null} */ ({ share, from })
  };
}

/** @typedef {{ readonly share: number; readonly from: 'sourcing' | 'ltp' }} LtpSplit */

/**
 * Every pair the LTP names, over enough weeks for its horizon plus one.
 * @param {string} nowIso
 * @returns {DemandAnticipationPair[]}
 */
function pairsAt(nowIso) {
  const input = { ltpLines: allCommitmentLines(null), ptiStock: ptiStockStore.combined() };
  // BL-267 — a material with uploaded LTP inputs reads the chosen series (BR-04).
  /** @param {DemandAnticipationPair[]} pairs */
  const withChosen = (pairs) =>
    pairs.map((p) => {
      const lw = ltpWeeksOf(p, p.weeks, input.ltpLines);
      return lw.hasUpload ? { ...p, ltp: [...lw.used] } : p;
    });
  const first = withChosen(
    demandAnticipationPairs(input, nowIso, DEMAND_ANTICIPATION_RULES.shownWeeks)
  );
  const longest = Math.max(
    0,
    ...first.map(
      (p) =>
        leadTimeWeeksOf(p.supplierId, p.materialCode) ??
        DEMAND_ANTICIPATION_RULES.fallbackHorizonWeeks
    )
  );
  return longest + 1 <= DEMAND_ANTICIPATION_RULES.shownWeeks
    ? first
    : withChosen(demandAnticipationPairs(input, nowIso, longest + 1));
}

/**
 * The inputs of every pair's figure for the planning week of `nowIso`.
 * @param {readonly DemandAnticipationPublication[]} publications
 * @param {string} nowIso
 * @param {ReadonlySet<string> | null} agreed  The agreements to compute with; null
 *   = the ones the publication in force for the planning week recorded.
 * @returns {(DemandAnticipationPair & { inputs: RollingDaInputs })[]}
 */
function pairInputs(publications, nowIso, agreed) {
  const planningWeek = hubWeeks(nowIso, 1)[0];
  const pos = purchaseOrderStore.all();
  const callOffs = callOffStore.all();
  const receipts = goodsReceiptStore.all();
  const asns = asnStore.all();
  const supply = openSupplyIndex(callOffs);
  const sizes = osipSafetySizes(nowIso);
  const lines = allCommitmentLines(null);
  return pairsAt(nowIso).map((p) => {
    const chain = chainFor(publications, p.supplierId, p.materialCode, planningWeek);
    /** @param {string} week */
    const calledOff = (week) => supply.get(`${p.supplierId}|${p.materialCode}|${week}`) ?? 0;
    // BL-481b (CLO-7) — call-offs on their way (released, not received yet) and
    // their stages.
    const incoming = incomingFor({
      callOffs,
      receipts,
      asns,
      pos,
      supplierId: p.supplierId,
      materialCode: p.materialCode,
      nowIso
    });
    const src = sourceOf(p.supplierId, p.materialCode);
    // BL-210 — ROP Order's own consumption, MOQ and koli; none for a pair with no source.
    const size = sizes.get(pairKey(p.supplierId, p.materialCode));
    // PSC-4 (BL-339) — model A's buffers: Protection and the Strategic total,
    // each added to ROP Order once (BR-06); a buffer whose input is missing
    // adds nothing (BR-08), and so does a protection buffer the planner switched
    // off (PEX-13 BR-05). LTP A is the baseline (BR-01, BR-02).
    const lw = ltpWeeksOf(p, p.weeks, lines);
    const leadTimeWeeks = src ? leadTimeBreakdown(src).totalWeeks : null;
    const choice = safetyOrderChoiceFor(
      safetyOrderChoiceStore.all(),
      planningWeek,
      p.supplierId,
      p.materialCode
    );
    const buffers = bufferModelAFor({
      materialCode: p.materialCode,
      week: planningWeek,
      ltpA: lw.hasUpload ? lw.a : p.ltp,
      ltpB: lw.hasUpload ? lw.b : null,
      ltpFestive: lw.hasUpload ? lw.festive : null,
      leadTimeWeeks
    });
    const protection = protectionAdder(buffers);
    return {
      ...p,
      inputs: {
        weeks: p.weeks,
        ltp: p.ltp,
        leadTimeWeeks,
        mpq: src ? src[DEMAND_ANTICIPATION_RULES.mpqField] : 0,
        soh: p.soh,
        ospoOpen: blanketBalances(pos, callOffs, p.supplierId, p.materialCode, receipts).reduce(
          (n, l) => n + l.balance,
          0
        ),
        previous: chain.previous,
        // BL-481b — the open PO of every planning week comes from the PO
        // records (`ospoOpen`), not a chain from last week's shortage.
        callOffPrev: 0,
        carries: chain.carries,
        callOff: calledOff(planningWeek),
        agreedFirstOutside: agreed
          ? agreed.has(pairKey(p.supplierId, p.materialCode))
          : chain.agreedFirstOutside,
        // [Default A8b] — the hub holds no sales-order quantity per supplier × material.
        salesOrderQty4w: null,
        // The hub's PRs carry no material code: no open PR quantity per pair.
        ospr: null,
        // BL-481b — SAP does not send the process order yet: not known, counts 0.
        processOrder: null,
        incoming: incoming.total,
        incomingParts: incoming,
        // PSC-4 BR-06 — the two model A quantities ROP Order adds, once each.
        ...(protection !== null && protection > 0 ? { protectionBuffer: protection } : {}),
        ...(buffers.strategic.value !== null && buffers.strategic.value > 0
          ? { strategicBuffer: buffers.strategic.value }
          : {}),
        ...(size
          ? {
              consumption: size.consumption,
              moq: size.moq,
              koli: size.koli,
              z: size.z,
              safetyOn: size.safetyOn
            }
          : {}),
        // BL-481a — a keep (value null) follows the calculated value, so only a
        // chosen number is passed.
        ...(choice && typeof choice.value === 'number' ? { safetyOrderChoice: choice.value } : {})
      }
    };
  });
}

/**
 * Every pair's figure for the planning week.
 * @param {readonly DemandAnticipationPublication[]} publications
 * @param {string} nowIso
 * @param {ReadonlySet<string> | null} [agreed]
 * @returns {(PairFigure & DemandAnticipationPair)[]}
 */
function figuresAt(publications, nowIso, agreed = null) {
  return pairInputs(publications, nowIso, agreed).map((p) => ({
    ...p,
    figure: rollingDaFigure(p.inputs)
  }));
}

/**
 * What the publish verb and its policy hook read: the planning week, today's
 * remainders (an agreement needs one), the publication in force for the week,
 * and the figures a publication with `agreed` would store.
 * @param {readonly string[]} agreed
 * @param {string} [nowIso]
 */
export function demandAnticipationToPublish(agreed, nowIso = sdcClock.now()) {
  const publications = demandAnticipationStore.all();
  const planningWeek = hubWeeks(nowIso, 1)[0];
  // UCX-P6 — today's figures compute with the STANDING agreements, so the
  // remainders the verb checks are the ones the page shows (UCX-D19).
  const standingKeys = new Set(standingAgreements(publications).keys());
  const today = figuresAt(publications, nowIso, standingKeys);
  const ltpRows = ltpInputStore.all();
  const osipRows = osipParamStore.all();
  const choiceRows = safetyOrderChoiceStore.all();
  return {
    // BL-268 (PEX-6 BR-02) — what a publication made now would record of the
    // ledgers; BL-481a adds the safety-order choice ledger.
    ledgerMark: {
      ltp: ltpRows.length,
      osip: osipRows.length,
      safetyOrderChoice: choiceRows.length
    },
    planningWeek,
    remainders: new Map(
      today.map((f) => [pairKey(f.supplierId, f.materialCode), f.figure.remainder])
    ),
    inForce: publicationOf(publications, planningWeek),
    // BL-268 (PEX-6 BR-02) — each figure carries the causes since the previous
    // publication of the pair (the one in force for the week, else the latest).
    figures: figuresAt(publications, nowIso, new Set(agreed)).map((f) => {
      const holds = (/** @type {DemandAnticipationPublication} */ p) =>
        p.entries.some((e) => e.supplierId === f.supplierId && e.materialCode === f.materialCode);
      const prevPub =
        publicationOf(publications, planningWeek) ??
        [...publications].reverse().find(holds) ??
        null;
      const prev = prevPub?.entries.find(
        (e) => e.supplierId === f.supplierId && e.materialCode === f.materialCode
      );
      if (!prevPub || !prev) return { ...f, causes: [] };
      return {
        ...f,
        causes: daCauses({
          materialCode: f.materialCode,
          supplierId: f.supplierId,
          planningWeek,
          since: prevPub.ledgerMark ?? { ltp: 0, osip: 0, safetyOrderChoice: 0 },
          moved: daMoved(prev.figure.value.weeks, f.figure.weeks),
          ltpRows,
          osipRows,
          safetyOrderChoiceRows: choiceRows,
          safetyOrderCalculated: f.figure.safetyOrder
        })
      };
    })
  };
}

// The seed (store header): one publication of the hub's present planning
// week, computed by the same function the verb stores with. Nobody published it.
demandAnticipationStore.useSeeder(() => {
  // The hub's declared present, not the clock at the first read.
  const now = SDC_SIMULATED_NOW;
  const figures = figuresAt([], now);
  return figures.length === 0
    ? null
    : {
        publishedAt: now,
        actor: NO_PERSON,
        source: 'sampleSeed',
        planningWeek: hubWeeks(now, 1)[0],
        agreedFirstOutside: [],
        entries: entriesOf(figures),
        ledgerMark: {
          ltp: ltpInputStore.all().length,
          osip: osipParamStore.all().length,
          safetyOrderChoice: safetyOrderChoiceStore.all().length
        }
      };
});

/**
 * The page's rows: the figure in force, today's recomputation, the weeks and
 * the recorded consumption.
 * @param {string} [nowIso]
 * @returns {DemandAnticipationRow[]}
 */
export function allDemandAnticipation(nowIso = sdcClock.now()) {
  const publications = demandAnticipationStore.all();
  const standing = standingAgreements(publications);
  const lines = allCommitmentLines(null);
  /** @param {string} supplierId */
  const nameOf = (supplierId) =>
    lines.find((l) => l.supplierId === supplierId)?.supplierName ?? supplierNameOf(supplierId);
  const planningWeek = hubWeeks(nowIso, 1)[0];
  const pairs = figuresAt(publications, nowIso, new Set(standing.keys())).map((f) => ({
    ...f,
    today: f.figure
  }));
  return withConsumption(
    demandAnticipationRows(publications, pairs, planningWeek),
    consumptionStore.all()
  ).map((r) => {
    const entry = materialEntry(r.materialCode);
    const choice = safetyOrderChoiceFor(
      safetyOrderChoiceStore.all(),
      planningWeek,
      r.supplierId,
      r.materialCode
    );
    // BL-481b (CLO-7) — what the supplier last reported in production for the
    // material; information only, never a stage or the PR quantity.
    const declaration = inventoryDeclarationStore.latestFor(r.supplierId, r.materialCode);
    const inProduction =
      declaration && typeof declaration.inProductionQty === 'number'
        ? { qty: declaration.inProductionQty, reportedAt: declaration.declaredAt }
        : null;
    return {
      ...r,
      supplierName: nameOf(r.supplierId),
      materialLabel: entry?.label ?? r.materialCode,
      uom: entry?.canonicalUom ?? '',
      inProduction,
      agreement: standing.get(pairKey(r.supplierId, r.materialCode)) ?? null,
      safetyOrderChoice: {
        calculated: r.today.safetyOrder,
        used: r.today.safetyOrderUsed,
        value: choice ? choice.value : null,
        reason: choice ? choice.reason : null,
        setAt: choice ? choice.setAt : null,
        setBy: choice ? choice.setBy : null
      },
      safetyOrderHistory: safetyOrderHistory(
        publications,
        r.supplierId,
        r.materialCode,
        planningWeek
      )
    };
  });
}

/**
 * DRC-4 / DRC-B7 — the surpluses the figure in force could not absorb in the
 * last week of the horizon (the planner's alert).
 * @param {string} [nowIso]
 * @returns {UnabsorbedExcess[]}
 */
export function demandAnticipationUnabsorbed(nowIso = sdcClock.now()) {
  return unabsorbedOf(allDemandAnticipation(nowIso));
}

/**
 * BL-204 (DRC-1) — one supplier view row: the latest publication's figure for
 * the pair, with names for the page.
 *
 * `confirmation`:  PSC-1 (BL-336) — where this supplier × planning week stands
 *   in the weekly confirmation (first due, carried forward, confirmed or
 *   changed), the Wednesday deadline, and the confirmed SOH per material. Per
 *   supplier × week, so every row of the same supplier and week carries the
 *   same status.
 * @typedef {SupplierDaRowCore & {
 *   readonly supplierName: string;
 *   readonly materialLabel: string;
 *   readonly uom: string;
 *   readonly confirmation: DaConfirmationView & {
 *     readonly dueAt: string;
 *     readonly publishedAt: string;
 *   };
 * }} SupplierDaRow
 */

/**
 * BL-204 (DRC-1) — every pair's published DA as a supplier may read it (the
 * service narrows it to the reader). Stored figures only: the same numbers the
 * planner's page shows as published for the pair.
 * @returns {SupplierDaRow[]}
 */
export function supplierDemandAnticipation() {
  const calendar = hubWorkingCalendar();
  const publications = demandAnticipationStore.all();
  const rows = supplierDaRows(publications);
  if (rows.length === 0) return [];
  // BL-483 — the one deadline: the first publication of a weekly plan sets it.
  const deadline = daDeadlinePublication(publications, sdcClock.now(), calendar);
  if (deadline === null) return [];
  const dueAt = daConfirmationDueAt(deadline.publishedAt, calendar);
  return rows.map((r) => {
    const entry = materialEntry(r.materialCode);
    return {
      ...r,
      supplierName: supplierNameOf(r.supplierId),
      materialLabel: entry?.label ?? r.materialCode,
      uom: entry?.canonicalUom ?? '',
      // PSC-1 — the confirmation is per supplier × week (BR-10).
      confirmation: {
        ...daConfirmationView(r.supplierId, r.planningWeek),
        dueAt,
        publishedAt: r.publishedAt
      }
    };
  });
}

/**
 * BL-204 (DRC-8) — the published DA a supplier confirms as Incoming DA for one
 * pair, or undefined when no publication holds the pair.
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {SupplierDaRowCore | undefined}
 */
export function incomingDaFor(supplierId, materialCode) {
  return supplierDaRows(demandAnticipationStore.all()).find(
    (r) => r.supplierId === supplierId && r.materialCode === materialCode
  );
}

/**
 * BL-267 (PEX-5 BR-03) — what the DA grid adds to a row: the three LTP series
 * per week, and DA's series (LTP A, PSC-4 BR-01) with where the upload came
 * from. `byWeek` is keyed by the row's week Monday.
 * PSC-4 (BL-339) — the chosen-LTP field is gone (BR-09): DA reads LTP A. The
 * grid no longer renders the per-week buffer rows (model A's buffers are
 * quantities on Safety stock targets), but the read keeps them: the Capacity
 * page's DRC-9a fallback display reads the same weekly figures, and a spec
 * checks the two agree (`strategicBufferInputs.pexd10.test.js`).
 * @typedef {{
 *   readonly hasUpload: boolean;
 *   readonly aFromUpload: boolean;
 *   readonly flags: readonly string[];
 *   readonly uploads: Readonly<Record<'A' | 'Festive' | 'B', { readonly sourceFile: string; readonly setAt: string; readonly setBy: import('@lib/enforcement').ActorAttribution } | null>>;
 *   readonly byWeek: Readonly<Record<string, {
 *     readonly a: number;
 *     readonly festive: number | null;
 *     readonly b: number | null;
 *     readonly used: number;
 *     readonly strategicBuffer: number | null;
 *     readonly protectionBuffer: number | null;
 *   }>>;
 * }} RowLtpInputs
 */

/**
 * Adds `ltpInputs` to each DA row (BL-267). Read only.
 * @template {{ supplierId: string; materialCode: string; share: number | null; weeks: readonly { week: string }[] }} R
 * @param {readonly R[]} rows
 * @returns {(R & { readonly ltpInputs: RowLtpInputs })[]}
 */
export function withLtpInputsRead(rows) {
  const lines = allCommitmentLines(null);
  return rows.map((r) => {
    const weeks = r.weeks.map((w) => w.week);
    const lw = ltpWeeksOf(r, weeks, lines);
    /** @param {'A' | 'Festive' | 'B'} s */
    const meta = (s) => {
      const u = lw.inputs.uploads[s];
      return u && u.sourceFile !== null
        ? { sourceFile: u.sourceFile, setAt: u.setAt, setBy: u.setBy }
        : null;
    };
    return {
      ...r,
      ltpInputs: {
        hasUpload: lw.hasUpload,
        aFromUpload: lw.aFromUpload,
        flags: lw.flags,
        uploads: { A: meta('A'), Festive: meta('Festive'), B: meta('B') },
        // Without an upload the grid shows no LTP rows, so there is no weekly figure to carry.
        byWeek: Object.fromEntries(
          (lw.hasUpload ? weeks : []).map((w, i) => [
            w,
            {
              a: lw.a[i],
              festive: lw.festive[i],
              b: lw.b[i],
              used: lw.used[i],
              strategicBuffer: lw.strategicBuffer[i],
              protectionBuffer: lw.protectionBuffer[i]
            }
          ])
        )
      }
    };
  });
}

/**
 * BL-268 (PEX-6 BR-01) — a published DA that an input change moved is out of
 * date, with the causes since that publication.
 * @typedef {{
 *   readonly publicationId: string;
 *   readonly causes: readonly import('../../transitions/daCauseRules').DaCause[];
 * }} DaOutOfDate
 */

/**
 * Adds `outOfDate` to each DA row: null unless the week is published, a DA week
 * moved and at least one ledger change since the publication can explain it.
 * A move no ledger change explains (a new forecast version, a call-off) stays
 * the "Would be" delta it already is. Read only.
 * @template {Pick<DemandAnticipationRow, 'materialCode' | 'supplierId' | 'planningWeek' | 'today' | 'planSource' | 'weeks' | 'publishedBy'>} R
 * @param {readonly R[]} rows
 * @returns {(R & { readonly outOfDate: DaOutOfDate | null })[]}
 */
export function withOutOfDateRead(rows) {
  const ltpRows = ltpInputStore.all();
  const osipRows = osipParamStore.all();
  const choiceRows = safetyOrderChoiceStore.all();
  return rows.map((r) => {
    const pub = r.publishedBy ? demandAnticipationStore.get(r.publishedBy.publicationId) : null;
    if (!pub || r.planSource !== 'published') return { ...r, outOfDate: null };
    const moved = r.weeks.some((w) => w.delta !== null && w.delta !== 0);
    const causes = daCauses({
      materialCode: r.materialCode,
      supplierId: r.supplierId,
      planningWeek: r.planningWeek,
      since: pub.ledgerMark ?? { ltp: 0, osip: 0, safetyOrderChoice: 0 },
      moved,
      ltpRows,
      osipRows,
      safetyOrderChoiceRows: choiceRows,
      safetyOrderCalculated: r.today.safetyOrder
    });
    return {
      ...r,
      outOfDate: causes.length > 0 ? { publicationId: pub.id, causes } : null
    };
  });
}
