// ────────────────────────────────────────────────────────────────────────────
// Mutable call-off store (REQ-E09-03). The hub is the record for call-offs.
//
// Same immutable-update contract as the other stores: commands swap in new
// objects, reads resolve from here, `reset()` restores the seed for tests.
// Numbers are store-assigned on creation.
// ────────────────────────────────────────────────────────────────────────────

import { CALL_OFF_SEED } from '../fixtures/callOffs';
// BL-64 — the delivery history behind the compliance gate's OTIF boundary.
import { GATE_DEMO_CALL_OFFS } from '../fixtures/gateDemo';
// E2E walkthrough 2026-11-12 — the pair's two call-offs, numbered after the gate demo.
import { SSTP_CALL_OFFS } from '../fixtures/walkthroughSstp';
// Scenario pack S5 — the pair's three December 2026 call-offs.
import { SCENARIO_S5_CALL_OFFS } from '../fixtures/scenarioPack/s5';
// Scenario pack S1/S2 — the December 2026 PET-bottle call-offs.
import { SCENARIO_S1_CALL_OFFS } from '../fixtures/scenarioPack/s1';
import { SCENARIO_S2_CALL_OFFS } from '../fixtures/scenarioPack/s2';
// Scenario pack S3 — the December 2026 raw-material call-off.
import { SCENARIO_S3_CALL_OFFS } from '../fixtures/scenarioPack/s3';
import { Q1 } from '../fixtures/q1/rows';
/** @import { CallOff, CallOffDelivery } from '../../types' */

/**
 * @param {CallOffDelivery} d
 * @returns {CallOffDelivery}
 */
const cloneDelivery = (d) => ({
  ...d,
  ...(d.lines ? { lines: d.lines.map((l) => ({ ...l })) } : {})
});
/**
 * @param {CallOff} c
 * @returns {CallOff}
 */
const clone = (c) => ({
  ...c,
  ...(c.lines ? { lines: c.lines.map((l) => ({ ...l })) } : {}),
  ...(c.deliveries ? { deliveries: c.deliveries.map(cloneDelivery) } : {}),
  ...(c.batches ? { batches: c.batches.map((b) => ({ ...b })) } : {}),
  ...(c.shortfallDecisions
    ? { shortfallDecisions: c.shortfallDecisions.map((d) => ({ ...d })) }
    : {}),
  ...(c.confirmation
    ? {
        confirmation: {
          ...c.confirmation,
          deliveries: c.confirmation.deliveries.map(cloneDelivery)
        }
      }
    : {}),
  dispatches: c.dispatches.map((d) => ({ ...d })),
  notes: c.notes.map((n) => ({ ...n }))
});

/** @type {readonly CallOff[]} */
const SEED = Q1
  ? Q1.callOffs
  : [
      ...CALL_OFF_SEED,
      ...GATE_DEMO_CALL_OFFS,
      ...SSTP_CALL_OFFS,
      ...SCENARIO_S5_CALL_OFFS,
      ...SCENARIO_S1_CALL_OFFS,
      ...SCENARIO_S2_CALL_OFFS,
      ...SCENARIO_S3_CALL_OFFS
    ];

/** @type {CallOff[]} */
let rows = SEED.map(clone);
let seq = SEED.length;

export const callOffStore = {
  /** @returns {readonly CallOff[]} */
  all() {
    return rows;
  },
  /**
   * @param {string} id
   * @returns {CallOff | undefined}
   */
  get(id) {
    return rows.find((c) => c.id === id);
  },
  /**
   * @param {CallOff} row
   * @returns {void}
   */
  add(row) {
    rows = [...rows, row];
  },
  /**
   * @param {string} id
   * @param {(c: CallOff) => CallOff} next
   * @returns {void}
   */
  update(id, next) {
    rows = rows.map((c) => (c.id === id ? next(c) : c));
  },
  /**
   * BL-461b — drop a draft that was combined into another draft. Only the
   * combine verb removes a row; nothing else deletes a call-off.
   * @param {string} id
   * @returns {void}
   */
  remove(id) {
    rows = rows.filter((c) => c.id !== id);
  },
  /**
   * Store-assigned id and number for a new call-off.
   * @returns {{ id: string; callOffNumber: string }}
   */
  nextIdentity() {
    seq += 1;
    const n = String(seq).padStart(4, '0');
    return { id: `co-${n}`, callOffNumber: `CO-2026-${n}` };
  },
  /** @returns {void} */
  reset() {
    rows = SEED.map(clone);
    seq = SEED.length;
  }
};
