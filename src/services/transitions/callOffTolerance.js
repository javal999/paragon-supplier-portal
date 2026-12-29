// ─────────────────────────────────────────────────────────────────────────────
// CALL-OFF CONFIRMATION RULE VALUES — read here from the registry (BL-32).
//
// CLO-4 BR-05 / BR-06 (BL-463a, 2026-12-28): THERE IS NO TOLERANCE on a
// call-off confirmation. CR-05 is retired and the settings `callOff.overPct`
// and `callOff.earlyAllowanceDays` are removed from `hubSettings.js`: exactly
// the requested quantity on the requested date is accepted automatically, and
// any other quantity or date — higher or lower, earlier or later — waits for
// the planner. See `callOffRules.checkTolerance`.
//
// The only value still read here is the supplier's confirmation deadline.
// ─────────────────────────────────────────────────────────────────────────────

import { hubSetting } from './hubSettingsStore';

/**
 * Working days the supplier has to confirm a released call-off (REQ-E09-03 BR-05), in force now (default 1).
 * @returns {number}
 */
export function callOffConfirmWorkingDays() {
  return hubSetting('callOff.confirmWorkingDays');
}
