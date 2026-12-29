import React from 'react';
import { useTranslation } from 'react-i18next';
import StatusPill from '@components/ui-v2/StatusPill';
/** @import { StatusTone } from '@lib/statusTone' */
/** @import { CallOffDeliveryState, CallOffDeliveryStatus, CallOffView, ToleranceCheck, ToleranceFinding } from '@services/transitions/callOffRules' */
import { useCallOffs, useASNs, useGoodsReceipts } from '@services/query/hooks';
import { callOffViews } from '@services/transitions/callOffRules';
import { formatDate } from '@lib/format';
/** @import { CallOffConfirmation } from '@services/data/types' */
import { sdcClock } from '@services/sdc';
import { normalizeQty } from '@lib/localeNumber';
import { qty } from '../inventory/inventoryDisplay';

// ─────────────────────────────────────────────────────────────────────────────
// Call-off status pills and the shared read (REQ-E09-03, REQ-E09-04). Both the
// planner and the supplier page read the same projection, on the same clock
// the call-off commands stamp with, so a deadline and its escalation agree.
// ─────────────────────────────────────────────────────────────────────────────

/** @typedef {CallOffView['confirmation']} ConfirmationStatus */

/**
 * i18n key suffix per confirmation status.
 * @type {Record<ConfirmationStatus, string>}
 */
const CONFIRMATION_KEY = {
  Draft: 'draft',
  'Awaiting Confirmation': 'awaitingConfirmation',
  Confirmed: 'confirmed',
  'Confirmed with New Date': 'confirmedNewDate',
  'Confirmed with Changes': 'confirmedChanges',
  'Partially Confirmed': 'partiallyConfirmed',
  Rejected: 'rejected',
  Dismissed: 'dismissed',
  'Awaiting Approval': 'awaitingApproval',
  Escalated: 'escalated'
};

/** @type {Record<ConfirmationStatus, StatusTone>} */
const CONFIRMATION_TONE = {
  Draft: 'neutral',
  'Awaiting Confirmation': 'neutral',
  Confirmed: 'success',
  'Confirmed with New Date': 'success',
  'Confirmed with Changes': 'success',
  'Partially Confirmed': 'success',
  Rejected: 'danger',
  Dismissed: 'neutral',
  'Awaiting Approval': 'warning',
  Escalated: 'danger'
};

/** @type {Record<CallOffDeliveryStatus, StatusTone>} */
const DELIVERY_TONE = {
  notDue: 'neutral',
  dispatched: 'info',
  atRisk: 'warning',
  deliveredOnTime: 'success',
  late: 'danger',
  missed: 'danger'
};

/** @type {React.FC<{ status: ConfirmationStatus }>} */
export const ConfirmationPill = ({ status }) => {
  const { t } = useTranslation();
  return (
    <StatusPill variant={CONFIRMATION_TONE[status]}>
      {t(`co.status.${CONFIRMATION_KEY[status]}`)}
    </StatusPill>
  );
};

/** @type {React.FC<{ status: CallOffDeliveryStatus | null }>} */
export const DeliveryPill = ({ status }) => {
  const { t } = useTranslation();
  if (!status) return <span className="text-xs text-text-tertiary">{t('co.delivery.none')}</span>;
  return <StatusPill variant={DELIVERY_TONE[status]}>{t(`co.delivery.${status}`)}</StatusPill>;
};

/** @type {Record<CallOffDeliveryState, StatusTone>} */
const DELIVERY_STATE_TONE = {
  awaitingBatch: 'neutral',
  readyToShip: 'info',
  draft: 'neutral',
  shipped: 'info',
  shortfall: 'warning',
  waitingRest: 'warning',
  closed: 'neutral',
  received: 'success'
};

/** BL-462a — the state of one delivery of a call-off. */
/** @type {React.FC<{ state: CallOffDeliveryState }>} */
export const DeliveryStatePill = ({ state }) => {
  const { t } = useTranslation();
  return (
    <StatusPill variant={DELIVERY_STATE_TONE[state]}>{t(`co.deliveryState.${state}`)}</StatusPill>
  );
};

// ── CLO-4 BR-05 · the confirmation rule applied, said out loud (BL-463a) ─────
//
// The planner and the supplier read the SAME findings the verb decided on, so a
// screen can never explain a rule the dispatcher did not apply. Each finding is
// one sentence: which rule applied, on what figures, and what follows from it.

/**
 * The i18n key per finding.
 * @param {ToleranceFinding} f
 * @returns {string}
 */
const findingKey = (f) => `co.tol.${f.kind}`;

/**
 * @param {ToleranceFinding} f
 * @param {string} uom
 * @param {string} needDate
 */
const findingParams = (f, uom, needDate) => ({
  qty: f.qty === undefined ? '' : `${qty(f.qty)} ${uom}`,
  pct: f.pct ?? 0,
  days: f.days ?? 0,
  date: f.date ? formatDate(f.date) : '',
  needDate: formatDate(needDate)
});

/**
 * The rules applied to one confirmation, with their reasons. With `approval`,
 * a note says so when the recorded verdict disagrees with the rule now.
 * @type {React.FC<{ check: ToleranceCheck; uom: string; needDate: string; approval?: CallOffConfirmation['approval']; testId?: string; }>}
 */
export const ToleranceFindings = ({ check, uom, needDate, approval, testId }) => {
  const { t } = useTranslation();
  const drift = approval ? toleranceDrift(check, approval) : null;
  return (
    <div data-testid={testId} className="space-y-1">
      <h4 className="text-label text-text-tertiary uppercase">{t('co.tol.title')}</h4>
      <ul className="text-xs space-y-1">
        {/* checkTolerance emits each finding kind at most once, so kind is unique. */}
        {check.findings.map((f) => (
          <li
            key={f.kind}
            className={f.needsApproval ? 'text-warning-hover' : 'text-text-secondary'}
          >
            {t(findingKey(f), {
              ...findingParams(f, uom, needDate),
              // BL-138 — the percentage in the UI language, as the quantity beside it.
              pct: qty(f.pct ?? 0)
            })}
          </li>
        ))}
      </ul>
      {drift && (
        <p
          className="text-xs text-text-tertiary"
          data-testid={testId ? `${testId}-changed` : undefined}
        >
          {t(`co.tol.changedSince.${drift}`)}
        </p>
      )}
    </div>
  );
};

/**
 * The same findings as short tags, for a table row. The finding is the rule's;
 * the verdict beside it is the call-off's own: a finding that needs approval
 * reads "approved by PTI" once the planner has approved it, never "needs
 * approval" on an answer that is already accepted.
 * @type {React.FC<{ check: ToleranceCheck; uom: string; approval: CallOffConfirmation['approval']; testId?: string; }>}
 */
export const ToleranceTags = ({ check, uom, approval, testId }) => {
  const { t } = useTranslation();
  const tags = check.findings.filter((f) => f.kind !== 'asRequested');
  if (tags.length === 0) return null;
  // BL-32 / BL-463a — the verdict is the one RECORDED when the supplier sent
  // the answer. The findings are re-read under the rule now, so an answer
  // accepted under the retired tolerance can disagree with it; the record wins
  // on the tag and a note says what today's rule would decide.
  const drift = toleranceDrift(check, approval);
  /** @param {ToleranceFinding} f */
  const verdictOf = (f) => {
    if (approval === 'approved') return f.needsApproval ? 'approved' : 'accepted';
    if (approval === 'auto') return 'accepted';
    return f.needsApproval || (drift === 'nowAccepted' && f.kind !== 'short')
      ? 'needsApproval'
      : 'accepted';
  };
  return (
    <div data-testid={testId} className="mt-1 space-y-0.5">
      {/* checkTolerance emits each finding kind at most once, so kind is unique. */}
      {tags.map((f) => (
        <div
          key={f.kind}
          className={`text-[length:var(--fs-label-3)] ${verdictOf(f) === 'needsApproval' ? 'text-warning-hover' : 'text-text-tertiary'}`}
        >
          {t('co.tol.tagLine', {
            finding: t(`co.tol.tag.${f.kind}`, {
              qty: f.qty === undefined ? '' : `${qty(f.qty)} ${uom}`,
              pct: qty(f.pct ?? 0)
            }),
            verdict: t(`co.tol.verdict.${verdictOf(f)}`)
          })}
        </div>
      ))}
      {drift && (
        <div
          className="text-[length:var(--fs-label-3)] text-text-tertiary"
          data-testid={testId ? `${testId}-changed` : undefined}
        >
          {t(`co.tol.changedSince.${drift}`)}
        </div>
      )}
    </div>
  );
};

/**
 * BL-32 / BL-463a — whether today's rule would decide this answer differently
 * from what was recorded when it was sent. `null` when they agree.
 * @param {ToleranceCheck} check
 * @param {CallOffConfirmation['approval']} approval
 * @returns {'nowAccepted' | 'nowNeedsApproval' | null}
 */
export function toleranceDrift(check, approval) {
  const needsNow = check.findings.some((f) => f.needsApproval);
  if (approval === 'awaiting' && !needsNow) return 'nowAccepted';
  if (approval === 'auto' && needsNow) return 'nowNeedsApproval';
  return null;
}

/** The call-off projection for the current scope, with its loading state. */
export function useCallOffViews() {
  const callOffs = useCallOffs();
  const asns = useASNs();
  const receipts = useGoodsReceipts();
  const nowIso = sdcClock.now();
  const views = React.useMemo(
    () =>
      callOffViews(
        callOffs.data?.items ?? [],
        asns.data?.items ?? [],
        receipts.data?.items ?? [],
        nowIso
      ),
    [callOffs.data, asns.data, receipts.data, nowIso]
  );
  return {
    views,
    nowIso,
    asns: asns.data?.items ?? [],
    isPending: callOffs.isPending || asns.isPending || receipts.isPending,
    error: callOffs.error ?? asns.error ?? receipts.error,
    refetch: () => {
      callOffs.refetch();
      asns.refetch();
      receipts.refetch();
    }
  };
}

// A quantity in the reader's locale (X-01, BL-223): the inventory helper, not a
// second copy. "15,000" in English, "15.000" in Indonesian, at most two decimals.
export { qty };

export const inputClass =
  'w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action';

export const labelClass = 'block text-label text-text-tertiary uppercase mb-1';

/**
 * A typed quantity, read by the one legal parser (CR-18); NaN when unreadable.
 * @param {string} raw
 * @returns {number}
 */
export const numberOf = (raw) => {
  if (raw.trim() === '') return Number.NaN;
  const r = normalizeQty(raw);
  return r.ok ? r.value : Number.NaN;
};

/**
 * BL-457 — the i18n key that says why a typed quantity cannot be used, or
 * `null` when it reads as a number above zero. "8.000" is 8,000 in Indonesian
 * and 8 in English, so it is refused and never guessed (CR-18).
 * @param {string} raw
 * @returns {string | null}
 */
export const quantityRefusal = (raw) => {
  const read = normalizeQty(raw);
  if (read.ok) return read.value > 0 ? null : 'co.qty.zero';
  if (read.reason === 'EMPTY_QTY') return 'co.qty.zero';
  return read.reason === 'AMBIGUOUS_QTY' ? 'co.qty.twoWays' : 'co.qty.notNumeric';
};

/**
 * The same, for a field that opens empty: nothing typed yet is not refused.
 * @param {string} raw
 * @returns {string | null}
 */
export const typedQuantityRefusal = (raw) => (raw.trim() === '' ? null : quantityRefusal(raw));

/**
 * What ties a field to its `FieldRefusal`; nothing while the value is usable.
 * @param {string} id
 * @param {string | null} refusal
 */
export const refusedField = (id, refusal) =>
  refusal === null ? {} : /** @type {const} */ ({ 'aria-invalid': true, 'aria-describedby': id });

/**
 * Why the value of the field above is refused; nothing while it is usable.
 * @type {React.FC<{ id: string; refusal: string | null }>}
 */
export const FieldRefusal = ({ id, refusal }) => {
  const { t } = useTranslation();
  if (refusal === null) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-danger">
      {t(refusal)}
    </p>
  );
};
