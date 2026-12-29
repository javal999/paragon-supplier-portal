// ────────────────────────────────────────────────────────────────────────────
// Q1 2027 DATA SET — the inputs, and where each one comes from.
//
// Source workbook: "Coret-coret demand ROP.xlsx" (copy of 24 November 2026),
// sheets "Simulasi SSTP - stable (2)", "Simulasi PCEB - stable (2)",
// "Simulasi Invisible - fluktuatif" and "LTP W32". The sheet "Simulasi PIPO" was
// read in the live workbook on 29 December 2026; the other three sheets were
// unchanged there. It holds the phase-out code only, so the phase-in code is
// made up from end to end.
//
// `[Sheet]`   the number is typed or calculated in the workbook.
// `[Assumed]` the workbook has no such number; it is hypothetical.
//
// Supplier names are the portal's own sample suppliers, never the real ones.
// ────────────────────────────────────────────────────────────────────────────

/**
 * One material's inputs.
 * `soh`: PTI stock at the start of W01. `mdq`: the size one delivery is a
 * multiple of. `deliveryDays`: days after Monday on which the supplier delivers.
 * `ltp`: weekly LTP from W01 (index 0). `history`: LTP of the 12 weeks before
 * W01, used as recorded consumption.
 * @typedef {{
 *   readonly code: string;
 *   readonly label: string;
 *   readonly story: 'stable' | 'fluctuating' | 'pipoOld' | 'pipoNew';
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly originCity: string;
 *   readonly unitPrice: number;
 *   readonly soh: number;
 *   readonly ropFisik: number;
 *   readonly maxStock: number;
 *   readonly mdq: number;
 *   readonly moq: number;
 *   readonly mpq: number;
 *   readonly koli: number;
 *   readonly leadTimeWeeks: number;
 *   readonly deliveryDays: readonly number[];
 *   readonly ospo: number;
 *   readonly weeklyCapacity: number;
 *   readonly supplierStock: number;
 *   readonly feedstock: number;
 *   readonly ltp: readonly number[];
 *   readonly history: readonly number[];
 * }} Q1Material
 */

/**
 * Each material plans its capacity alone, in its own planning group.
 * @param {string} code
 */
export const q1PlanningGroupId = (code) => `pg-q1-${code.toLowerCase()}`;

const PACKAGING = {
  supplierId: 'sup-007',
  supplierName: 'PT Sample Packaging Indonesia',
  originCity: 'Tangerang, ID'
};
const TUBES = {
  supplierId: 'sup-008',
  supplierName: 'PT Sample Carton Packaging',
  originCity: 'Surabaya, ID'
};

/**
 * The PIPO pair: the sheet's phase-out code, and a made-up code that follows it.
 * `switchWeek` [Assumed]: the first week the new code carries demand (25 January).
 */
export const PIPO = Object.freeze({
  oldCode: '2000021708',
  newCode: 'PK-PIPO-7702',
  switchWeek: 4
});

/** @type {readonly Q1Material[]} */
export const Q1_MATERIALS = Object.freeze([
  {
    // Sheet "Simulasi SSTP - stable (2)"; LTP row 20.
    code: '2000028400',
    label: 'CONTAINER SSTP REVAMP MO',
    story: 'stable',
    ...PACKAGING,
    unitPrice: 2_350, // [Assumed]
    soh: 31_630, // [Sheet] SOH of 4 November, used as the W01 opening
    ropFisik: 25_428, // [Sheet]
    maxStock: 25_488, // [Sheet] "Max PTI"
    mdq: 30_096, // [Sheet]
    moq: 30_096, // [Sheet]
    mpq: 3_281, // [Sheet] 24 November; the 11 November copy had 27,311
    koli: 144, // [Sheet]
    leadTimeWeeks: 5, // [Sheet]
    deliveryDays: [2], // [Assumed] Wednesday
    ospo: 386_784, // [Sheet] OSPO of W46, used as the W01 opening
    weeklyCapacity: 35_000, // [Assumed]
    supplierStock: 45_144, // [Assumed] 1.5 deliveries
    feedstock: 56_409, // [Assumed]
    ltp: [
      15_385, 26_729, 28_710, 10_063, 16_666, 15_385, 18_726, 13_405, 13_385, 16_645, 16_726,
      20_626, 30_191, 23_388, 30_710, 30_030, 22_128, 23_428
    ], // [Sheet] W01 to W18 2027
    // [Sheet] W45 to W53; the 3 weeks before are [Assumed] = W45
    history: [
      6_723, 6_723, 6_723, 6_723, 20_067, 25_348, 30_091, 16_806, 27_268, 30_131, 22_027, 23_388
    ]
  },
  {
    // Sheet "Simulasi PCEB - stable (2)"; LTP from "LTP W32".
    code: '2000040181',
    label: 'TUBE REVAMP PCEB FW 100 K',
    story: 'stable',
    ...TUBES,
    unitPrice: 1_450, // [Assumed]
    soh: 78_357, // [Sheet]
    ropFisik: 93_124, // [Sheet]
    maxStock: 93_960, // [Sheet]
    mdq: 23_040, // [Sheet]
    moq: 50_000, // [Sheet]
    mpq: 27_311, // [Sheet]
    koli: 72, // [Sheet]
    leadTimeWeeks: 4, // [Sheet]
    deliveryDays: [1, 3, 5], // [Assumed] Tuesday, Thursday, Saturday
    ospo: 1_575_522, // [Sheet]
    weeklyCapacity: 302_400, // [Sheet] 50,400 a day; [Assumed] 6 days a week
    supplierStock: 201_024, // [Sheet] "Max supplier"
    feedstock: 546_220, // [Sheet] safety stock, used as the feedstock on hand
    ltp: [
      273_140, 273_140, 300_454, 136_570, 163_884, 163_884, 136_570, 163_884, 163_884, 163_884,
      136_570, 273_140, 300_454
    ], // [Sheet] W01 to W13 2027
    history: [
      355_082, 355_082, 518_966, 491_652, 518_966, 518_966, 327_768, 273_140, 300_454, 300_454,
      300_454, 273_140
    ] // [Sheet] W42 to W53 2026
  },
  {
    // Sheet "Simulasi Invisible - fluktuatif"; LTP from "LTP W32".
    code: '2000041501',
    label: 'BOTOL+HOUSING INVISIBLE CARE DRO 45 K',
    story: 'fluctuating',
    ...PACKAGING,
    unitPrice: 3_900, // [Assumed]
    soh: 116_329, // [Sheet]
    ropFisik: 122_448, // [Sheet]
    maxStock: 122_580, // [Sheet]
    mdq: 23_040, // [Sheet]
    moq: 50_000, // [Assumed] the sheet's MOQ is not used in a formula
    mpq: 61_224, // [Sheet]
    koli: 180, // [Assumed] the box size with which ROP Fisik rounds up to the sheet's max stock
    leadTimeWeeks: 5, // [Sheet]
    deliveryDays: [2], // [Assumed] Wednesday
    ospo: 506_880, // [Assumed] OSPO is blank in the sheet; 22 deliveries
    weeklyCapacity: 115_200, // [Assumed]
    supplierStock: 138_240, // [Assumed]
    feedstock: 244_896, // [Sheet] safety stock, used as the feedstock on hand
    ltp: [
      64_624, 129_248, 64_624, 64_624, 0, 64_624, 0, 64_624, 64_624, 0, 64_624, 64_624, 129_248
    ], // [Sheet] W01 to W13 2027
    history: [64_624, 129_248, 64_624, 64_624, 0, 64_624, 64_624, 64_624, 0, 64_624, 64_624, 64_624] // [Assumed] same pattern; W52 and W53 are [Sheet]
  },
  {
    // Sheet "Simulasi PIPO": the last process order uses 7,222 of 7,992 pieces and
    // nothing is planned after it. The sheet's W50 2026 is used as W01 2027.
    code: PIPO.oldCode,
    label: 'STC VAR CVM LIP MOUSSE 17 W (phase-out)',
    story: 'pipoOld',
    ...PACKAGING,
    unitPrice: 150, // [Assumed]
    soh: 7_992, // [Sheet] SOH of 11 December, used as the W01 opening
    ropFisik: 0, // [Sheet]
    maxStock: 0, // [Sheet]
    mdq: 10_000, // [Sheet]
    moq: 10_000, // [Sheet]
    mpq: 7_104, // [Sheet]
    koli: 100, // [Sheet]
    leadTimeWeeks: 5, // [Sheet]
    deliveryDays: [2], // [Assumed] Wednesday
    ospo: 0, // [Sheet]
    weeklyCapacity: 20_000, // [Assumed]
    supplierStock: 0, // [Assumed] nothing left at the supplier
    feedstock: 0, // [Sheet] "Safety feedstock di supplier"
    ltp: [7_222, ...Array.from({ length: 12 }, () => 0)], // [Sheet]
    history: Array.from({ length: 12 }, () => 0) // [Assumed] fits the sheet's ROP Fisik of 0
  },
  {
    // [Assumed] every number: the sheet has no phase-in code. The order sizes are
    // the old code's; one production batch (MPQ) every second week.
    code: PIPO.newCode,
    label: 'SAMPLE STICKER LIP MOUSSE 17, NEW DESIGN (phase-in)',
    story: 'pipoNew',
    ...PACKAGING,
    unitPrice: 160,
    soh: 0,
    ropFisik: 14_208, // two production batches, the portal’s own rule
    maxStock: 14_300,
    mdq: 10_000,
    moq: 10_000,
    mpq: 7_104,
    koli: 100,
    leadTimeWeeks: 5,
    deliveryDays: [2],
    ospo: 60_000,
    weeklyCapacity: 20_000,
    supplierStock: 0,
    feedstock: 20_000,
    ltp: [0, 0, 0, 7_104, 0, 7_104, 0, 7_104, 0, 7_104, 0, 7_104, 0],
    history: []
  }
]);

/**
 * The pairs of the data set, supplier × material.
 * @param {(m: Q1Material) => number} value
 * @returns {Record<string, number>}
 */
export const q1ByPair = (value) =>
  Object.fromEntries(Q1_MATERIALS.map((m) => [`${m.supplierId}|${m.code}`, value(m)]));

/** The data set's rows of the material master. */
export const q1Master = () =>
  Object.fromEntries(
    Q1_MATERIALS.map((m) => [
      m.code,
      /** @type {const} */ ({
        materialCode: m.code,
        label: m.label,
        materialType: 'VERP',
        materialGroup: 'MG-20',
        canonicalUom: 'PCS',
        bpomApplicable: 'NOT_APPLICABLE',
        halalApplicable: 'UNDETERMINED',
        mrpController: 'P12',
        planningGroupId: q1PlanningGroupId(m.code)
      })
    ])
  );

/**
 * [Assumed] PTI's use against the LTP, per week W01 to W12.
 * January is close to plan. February runs above plan before Ramadan and Eid.
 * March has the Eid week (W10, 8 to 14 March, Eid on 10 March) almost closed,
 * then a slow restart.
 */
export const USE_FACTOR = Object.freeze([
  0.97, 1.02, 0.99, 1.03, 1.08, 1.12, 1.1, 1.06, 1.04, 1, 0.94, 0.98
]);

/** [Assumed] LTP Festive ÷ LTP A, uploaded with the February plan (W06 to W09).
 * @type {Readonly<Record<number, number>>}
 */
export const FESTIVE_FACTOR = Object.freeze({ 6: 1.1, 7: 1.15, 8: 1.15, 9: 1.1 });

/** [Assumed] The March plan cuts the LTP of the Eid week and the week after.
 * @type {Readonly<Record<number, number>>}
 */
export const MARCH_FACTOR = Object.freeze({ 10: 0.4, 11: 0.85 });

/** The weeks from which the February and the March plan are in force. */
export const FEBRUARY_PLAN_WEEK = 5;
export const MARCH_PLAN_WEEK = 9;

/** [Assumed] No delivery in the Eid week. */
export const CLOSED_WEEKS = Object.freeze([10]);

/**
 * [Assumed] The exceptions, one per process step, so each has a visible effect
 * on the numbers after it. Keyed material | week | delivery number in the week.
 * newDate   the supplier confirms a later day; the planner approves
 * partial   the supplier splits the quantity: the second part comes a week later
 * short     the ASN carries less than the confirmed quantity
 * reject    PTI refuses part of the goods at receipt
 * @type {Readonly<Record<string, { readonly kind: 'newDate' | 'partial' | 'short' | 'reject'; readonly days?: number; readonly qty?: number; readonly comment: string }>>}
 */
export const EXCEPTIONS = Object.freeze({
  '2000028400|7|1': {
    kind: 'newDate',
    days: 2,
    comment: 'Our resin arrived late after the Chinese New Year holiday; delivery moves two days.'
  },
  '2000041501|8|1': {
    kind: 'partial',
    qty: 23_040,
    comment: 'The mould is in repair: the last 23,040 pieces come one week later.'
  },
  '2000040181|7|2': {
    kind: 'short',
    qty: 2_304,
    comment: '32 cartons did not pass our final check and were not shipped.'
  },
  '2000040181|9|2': {
    kind: 'reject',
    qty: 1_440,
    comment: '20 cartons arrived wet and were rejected.'
  }
});
