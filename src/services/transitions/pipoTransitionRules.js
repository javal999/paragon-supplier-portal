// ────────────────────────────────────────────────────────────────────────────
// PIPO DA TRANSITION — [Proposed, 2026-12-01] — the split of one material's
// weekly LTP between an old SAP code and its successor at a switch week.
//
// WHY THIS EXISTS. S7 and S8 of the scenario data pack move demand from an old
// SKU to a new one. The DA plan has no rule for the old-to-new quantity split,
// and the owner ruled on 2026-12-01 ("proceed with your recommendations") that
// the transition is built after such a rule exists. Until Material Planning
// confirms the rule, THIS DEFINITION IS [Proposed]; the educated guesses are
// marked below and recorded in the pack plan.
//
// THE RULE, in words:
//   · Weeks before the switch week: the old code carries the whole LTP, the
//     new code carries nothing.
//   · The switch week and after: a `share` of the LTP moves to the new code.
//     The old code keeps the rest. The pair's total LTP NEVER changes: the new
//     share is rounded to whole units and the old code takes the remainder, so
//     the two sides add up to the week's LTP exactly (the unit rule the DA
//     grid uses).
//   · A retired SKU (`runOutWeeks` > 0): the old code's residual fades to zero
//     linearly over `runOutWeeks` weeks from the switch week, and the new code
//     absorbs the fading share. After the run-out the old code carries nothing.
//
// ⚠️ THE GUESSES (Material Planning confirms or overrules each one):
//   G1. The split preserves the pair's total; it never creates or drops demand.
//   G2. `share` is the share of the LTP that moves AT the switch, and it stays
//       constant. A ramp is expressed as a retirement, not as a share.
//   G3. The retirement fades linearly over whole weeks (the sandbox's
//       `skuRetire` shape uses its own 4-week window; this rule is not that
//       shape).
//   G4. Weeks are the hub's Monday-keyed weeks; the switch week must be one of
//      the horizon's weeks.
//   G5. The split applies to the LTP (the planner's demand row), not to the
//       published DA: DA, ROP and the call-off trigger follow the split code.
// ────────────────────────────────────────────────────────────────────────────

/**
 * The rule's version, stamped on every read (the sandbox pattern).
 * @type {string}
 */
export const PIPO_RULES_VERSION = 'pipo-2026-12-01.1';

/**
 * @typedef {object} PipoConfig
 * @property {string} fromCode  The old SAP code.
 * @property {string} toCode  The successor SAP code.
 * @property {string} switchWeek  The first hub week the new code carries demand (a Monday).
 * @property {number} share  Share of the week's LTP that moves at the switch, 0 to 1.
 * @property {number} [runOutWeeks]  Weeks the old code's residual fades to 0; 0 keeps it.
 */

/**
 * @typedef {object} PipoSplit
 * @property {readonly number[]} from  The old code's weekly LTP.
 * @property {readonly number[]} to  The new code's weekly LTP.
 * @property {number} switchIndex  The first split week (0-based in the horizon).
 */

/**
 * Validates one config against a horizon. Throws a RangeError naming the field,
 * so a bad registry row fails loudly instead of splitting silently.
 * @param {PipoConfig} config
 * @param {readonly string[]} weeks  The hub's Monday-keyed weeks.
 * @returns {number} The switch week's index in `weeks`.
 */
export function pipoSwitchIndex(config, weeks) {
  const index = weeks.indexOf(config.switchWeek);
  if (index < 0)
    throw new RangeError(`pipo: switch week ${config.switchWeek} is not in the horizon`);
  if (!(config.share >= 0 && config.share <= 1))
    throw new RangeError(`pipo: share must be between 0 and 1, got ${config.share}`);
  const runOut = config.runOutWeeks ?? 0;
  if (!Number.isInteger(runOut) || runOut < 0)
    throw new RangeError(`pipo: runOutWeeks must be a whole number, got ${config.runOutWeeks}`);
  return index;
}

/**
 * The split of one LTP array between the two codes. The returned arrays add up
 * to the input week by week (the pair's total is preserved).
 * @param {readonly number[]} ltp
 * @param {PipoConfig} config
 * @param {readonly string[]} weeks  The hub's Monday-keyed weeks, one per LTP entry.
 * @returns {PipoSplit}
 */
export function splitPipoLtp(ltp, config, weeks) {
  const switchIndex = pipoSwitchIndex(config, weeks);
  const runOut = config.runOutWeeks ?? 0;
  /** @type {number[]} */
  const from = [];
  /** @type {number[]} */
  const to = [];
  ltp.forEach((weekLtp, i) => {
    if (i < switchIndex) {
      from.push(weekLtp);
      to.push(0);
      return;
    }
    const moved = Math.round(weekLtp * config.share);
    let oldSide = weekLtp - moved;
    if (runOut > 0) {
      // G3 — the old code's residual fades linearly over the run-out weeks.
      const offset = i - switchIndex + 1;
      const factor = Math.max(0, 1 - offset / runOut);
      oldSide = Math.round(oldSide * factor);
    }
    from.push(oldSide);
    to.push(weekLtp - oldSide);
  });
  return { from, to, switchIndex };
}

/**
 * The weekly Mondays from a planning week, `count` entries (the pack's helper;
 * the hub calendar's Mondays, not working days).
 * @param {string} planningWeek  An ISO date that is a Monday.
 * @param {number} count
 * @returns {string[]}
 */
export function pipoWeeks(planningWeek, count) {
  const start = new Date(`${planningWeek}T00:00:00.000Z`);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
}
