// ────────────────────────────────────────────────────────────────────────────
// Q1 2027 DATA SET — the weekly forecast publications and the suppliers' answers.
//
// One version per week, published on the Friday before it. The supplier of the
// tubes has answered every version; the other supplier still has to answer the
// newest one. An answer is the forecast, capped by the supplier's capacity.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ForecastPublication, Provenance, RequirementResponse } from '../../../../sdc/types' */
import { Q1_WEEK, q1Monday } from '@lib/datasetMode';
import { materialEntry } from '../../../../sdc/materialMaster';
import { buildVersion } from '../../../../transitions/forecastRules';
import { q1Demand, q1Pairs } from './rows';
import { plusDays, q1Tracks } from './timeline';
import { CLOSED_WEEKS, Q1_MATERIALS } from './inputs';

/** Weeks a supplier answers per version. */
const ANSWERED_WEEKS = 5;
/** @type {Provenance} */
const SUBMITTED = { source: 'SUPPLIER', liveness: 'SIMULATED', planState: 'committed' };

/** @param {number} asOf */
export function q1Forecast(asOf) {
  const versions = Array.from({ length: asOf }, (_, i) => {
    const week = i + 1;
    return buildVersion({
      stream: 'packaging',
      version: week,
      publishedAt: `${plusDays(q1Monday(week), -3)}T08:00:00.000Z`,
      sources: q1Pairs().map((p) => ({ ...p, share: 1 })),
      master: materialEntry,
      demand: (code, period) => q1Demand(code, period, week)
    });
  });
  const newest = versions[versions.length - 1];
  /** @type {RequirementResponse[]} */
  const commitments = [];
  versions.forEach((/** @type {ForecastPublication} */ pub, i) => {
    for (const m of Q1_MATERIALS) {
      if (pub === newest && m.supplierId === 'sup-007') continue;
      for (let w = i + 1; w <= i + ANSWERED_WEEKS; w += 1) {
        const bucket = q1Monday(w);
        const line = pub.lines.find((l) => l.materialCode === m.code && l.periodBucket === bucket);
        if (!line) continue;
        const capacity = CLOSED_WEEKS.includes(w) ? m.weeklyCapacity * 0.3 : m.weeklyCapacity;
        const confirmedQty = Math.min(line.forecastQty, Math.round(capacity));
        commitments.push({
          id: `rr-q1-${String(commitments.length + 1).padStart(4, '0')}`,
          supplierId: m.supplierId,
          materialCode: m.code,
          periodBucket: bucket,
          publicationId: pub.publicationId,
          planVersion: pub.planVersion,
          submissionVersion: 1,
          submittedAt: `${plusDays(q1Monday(i + 1), -2)}T03:00:00.000Z`,
          status: 'Submitted',
          forecastConfirmation: { confirmedQty, uom: line.uom, committedDate: bucket },
          ...(confirmedQty < line.forecastQty
            ? { rootCause: { level1: /** @type {const} */ ('capacity') } }
            : {}),
          provenance: SUBMITTED
        });
      }
    }
  });
  const suppliers = [...new Set(q1Tracks().map((t) => t.material.supplierId))];
  const views = versions.flatMap((pub, i) =>
    suppliers
      .filter((s) => pub !== newest || s !== 'sup-007')
      .map((supplierId) => ({
        id: `fv-q1-${i + 1}-${supplierId}`,
        publicationId: pub.publicationId,
        supplierId,
        viewedAt: `${plusDays(q1Monday(i + 1), -2)}T02:00:00.000Z`
      }))
  );
  return { versions, commitments, views };
}

/** This page load's publications, or null: the portal's normal sample data. */
export const Q1_FORECAST = Q1_WEEK === null ? null : q1Forecast(Q1_WEEK);
