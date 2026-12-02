// ─────────────────────────────────────────────────────────────────────────────
// DRC-2 (BL-188) — what the Demand anticipation page derives from the read for
// display: the planning week, whether it is published and how many figures
// changed since, the publication in force, the pairs with a remainder a
// supplier could agree to take outside the horizon, and the "would be" text.
// No figure is computed here; every number is the read's.
// ─────────────────────────────────────────────────────────────────────────────

import { addDays, isoWeek } from '@services/engine/dates';
import { formatDate, formatNumber } from '@lib/format';
import { askStateOf } from '@services/transitions/daAgreementRules';
import { daPairsChanged, daPublished } from '@components/forecast/cycleCounts';
/** @import { DemandAnticipationRow, DemandAnticipationWeekView } from '@services/transitions/demandAnticipationRules' */

/** `W42` for a week's Monday. @param {string} week */
export const weekLabel = (week) => `W${isoWeek(week)}`;

/**
 * The planning weeks the page's week selector offers: `count` Monday-keyed
 * weeks from the Monday of `nowIso` (the app clock's week first). The pack's
 * December week (2026-12-07) sits inside this list, so the scenario data is
 * readable on the page without moving the app clock.
 * @param {string} nowIso
 * @param {number} [count]
 * @returns {string[]}
 */
export function planningWeekOptions(nowIso, count = 26) {
  const at = new Date(nowIso);
  const monday = new Date(
    Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate() - ((at.getUTCDay() + 6) % 7))
  );
  return Array.from({ length: count }, (_, i) =>
    new Date(monday.getTime() + i * 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
}

/**
 * `W42–W45` for a run of Mondays.
 * @param {readonly string[]} weeks
 * @returns {string}
 */
export const weekRange = (weeks) =>
  weeks.length === 0
    ? ''
    : weeks.length === 1
      ? weekLabel(weeks[0])
      : `${weekLabel(weeks[0])}–${weekLabel(weeks[weeks.length - 1])}`;

/**
 * `12 Oct 2026 – 08 Nov 2026`: the first Monday to the last week's Sunday.
 * @param {readonly string[]} weeks
 * @returns {string}
 */
export const weekDates = (weeks) =>
  weeks.length === 0
    ? ''
    : `${formatDate(weeks[0])} – ${formatDate(addDays(weeks[weeks.length - 1], 6))}`;

/**
 * DRC-2 — the planning week (the current hub week, as the read names it on
 * every row), whether a publication records it for every pair, and how many
 * pairs' figures today differ from the published ones (or are unpublished).
 * The two rules live in `cycleCounts.js` (FSR-D3, BL-251), so the weekly
 * step strip's figure for this page is the page's own headline.
 * @param {readonly DemandAnticipationRow[]} rows
 * @param {string} nowIso
 * @returns {{ planningWeek: string; published: boolean; changed: number }}
 */
export function publishPreview(rows, nowIso) {
  const planningWeek = rows[0]?.planningWeek ?? nowIso.slice(0, 10);
  return {
    planningWeek,
    published: daPublished(rows),
    changed: daPairsChanged(rows)
  };
}

/**
 * The publication in force for the planning week, or null.
 * @param {readonly DemandAnticipationRow[]} rows
 * @returns {DemandAnticipationWeekView['publishedBy']}
 */
export function latestPublication(rows) {
  return rows.find((r) => r.publishedBy !== null)?.publishedBy ?? null;
}

/**
 * [Owner A8] — the pairs whose remainder a supplier could agree to take in the
 * first week outside the horizon: a remainder above 0 today and a week to put
 * it in.
 * @param {readonly DemandAnticipationRow[]} rows
 * @returns {DemandAnticipationRow[]}
 */
export const agreementCandidates = (rows) =>
  rows.filter((r) => r.today.remainder > 0 && r.today.firstOutsideWeek !== null);

/**
 * UCX-P6 (BL-367) · UCX-D19 — what the confirm asks about each candidate:
 * `new` (no standing agreement), `changed` (its remainder moved since the
 * agreement), or `standing` (an agreement that carries, shown with its date
 * and no decision needed).
 * @param {DemandAnticipationRow} row
 * @returns {'new' | 'changed' | 'standing'}
 */
export const askState = (row) =>
  askStateOf({ agreement: row.agreement, remainder: row.today.remainder });

/**
 * `+2,800` / `−1,000` / null for no change.
 * @param {number} delta
 * @returns {string | null}
 */
export const signedDelta = (delta) =>
  delta === 0 ? null : `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))}`;

/** `70%` for a share of 0 to 1. @param {number} share */
export const sharePct = (share) => `${formatNumber(Math.round(share * 1000) / 10)}%`;
