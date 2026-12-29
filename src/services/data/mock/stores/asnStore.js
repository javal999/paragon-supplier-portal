// ────────────────────────────────────────────────────────────────────────────
// Mutable ASN store (v2.2 Step 4 batch i).
//
// Same contract as purchaseOrderStore: reads resolve from here, commands mutate
// IMMUTABLY (new object + new array — never in place), so the invalidated query
// yields new references and every derivation re-derives together. Creation ADDS
// a new ASN with a store-assigned number (no fabricated document id). Keyed by
// asnNumber (the ASN has no separate id).
// ────────────────────────────────────────────────────────────────────────────

import { MOCK_ASNS } from '../fixtures/supplierShipments';
// E2E walkthrough 2026-11-12 — the ASNs of the pair's two call-offs.
import { SSTP_ASNS } from '../fixtures/walkthroughSstp';
// Scenario pack S5 — the ASNs of the pair's December 2026 call-offs.
import { SCENARIO_S5_ASNS } from '../fixtures/scenarioPack/s5';
// Scenario pack S1/S2 — the ASNs of the December 2026 PET-bottle call-offs.
import { SCENARIO_S1_ASNS } from '../fixtures/scenarioPack/s1';
import { SCENARIO_S2_ASNS } from '../fixtures/scenarioPack/s2';
// Scenario pack S3 — the ASN of the December 2026 raw-material call-off.
import { SCENARIO_S3_ASNS } from '../fixtures/scenarioPack/s3';
// BL-139 — the Delivered ASNs the sample goods receipts name. The RECEIPTS
// corpus and the ASN read now share one series; before this the receipts cited
// the shipments' numbers and no comparison could resolve.
import { RECEIVED_ASNS } from '../fixtures/receivedAsns';
import { Q1 } from '../fixtures/q1/rows';
/** @import { ASN } from '../../types' */

/**
 * @param {ASN} a
 * @returns {ASN}
 */
function clone(a) {
  return { ...a, details: { ...a.details }, lineItems: a.lineItems.map((li) => ({ ...li })) };
}

/** The seed set, built once so `reset` restores the same rows. */
const SEED = Q1
  ? Q1.asns
  : [
      ...MOCK_ASNS,
      ...SSTP_ASNS,
      ...RECEIVED_ASNS,
      ...SCENARIO_S5_ASNS,
      ...SCENARIO_S1_ASNS,
      ...SCENARIO_S2_ASNS,
      ...SCENARIO_S3_ASNS
    ];
/** @type {ASN[]} */
let rows = SEED.map(clone);
let seq = 0;

/**
 * BL-474 — the highest numeric ZWME021 sequence issued per supplier in this
 * store's life, including a number whose ASN was later returned to Draft. Seeded
 * from the fixed ASN rows so a fixture number is never handed out again, and
 * cleared by `reset()`.
 * @param {readonly ASN[]} list
 * @returns {Map<string, number>}
 */
const seededSequenceWatermark = (list) => {
  /** @type {Map<string, number>} */
  const mark = new Map();
  for (const a of list) {
    if (a.status === 'Draft') continue;
    const n = Number(String(a.sequence ?? '').trim());
    if (!Number.isInteger(n) || n <= 0) continue;
    if (n > (mark.get(a.supplierId) ?? 0)) mark.set(a.supplierId, n);
  }
  return mark;
};

/** @type {Map<string, number>} */
let sequenceWatermark = seededSequenceWatermark(SEED);

export const asnStore = {
  /** @returns {readonly ASN[]} */
  all() {
    return rows;
  },
  /**
   * @param {string} asnNumber
   * @returns {ASN | undefined}
   */
  get(asnNumber) {
    return rows.find((a) => a.asnNumber === asnNumber);
  },
  /**
   * Immutable update — swap in a new ASN + new array (see purchaseOrderStore).
   * @param {string} asnNumber
   * @param {(a: ASN) => ASN} next
   * @returns {void}
   */
  update(asnNumber, next) {
    rows = rows.map((a) => (a.asnNumber === asnNumber ? next(a) : a));
  },
  /**
   * Add a newly-created ASN (creation). New array reference.
   * @param {ASN} asn
   * @returns {void}
   */
  add(asn) {
    rows = [asn, ...rows];
  },
  /**
   * Store-assigned ASN number for a creation (the supplier's own document).
   * @returns {string}
   */
  nextNumber() {
    seq += 1;
    return `ASN-2026-${900 + seq}`;
  },
  /**
   * BL-474 — the highest numeric sequence issued to this supplier, or 0. A
   * rejected shelf-life exception returns its ASN to Draft with no number, but
   * this mark keeps that number used (never issued twice).
   * @param {string} supplierId
   * @returns {number}
   */
  sequenceHighWater(supplierId) {
    return sequenceWatermark.get(supplierId) ?? 0;
  },
  /**
   * Remember a numeric sequence issued to this supplier.
   * @param {string} supplierId
   * @param {string | undefined} value
   * @returns {void}
   */
  noteSequence(supplierId, value) {
    const n = Number(String(value ?? '').trim());
    if (!Number.isInteger(n) || n <= 0) return;
    if (n > (sequenceWatermark.get(supplierId) ?? 0)) sequenceWatermark.set(supplierId, n);
  },
  /** @returns {void} */
  reset() {
    rows = SEED.map(clone);
    seq = 0;
    sequenceWatermark = seededSequenceWatermark(SEED);
  }
};
