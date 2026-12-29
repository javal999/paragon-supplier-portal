/** @import React from 'react' */
/** @import { CallOff } from '@services/data/types' */
/** @import { NoNeedDateView } from '@services/transitions/callOffTriggerRules' */
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import Button from '@components/ui-v2/Button';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import StatusPill from '@components/ui-v2/StatusPill';
import Data from '@components/ui-v2/Data';
import { CALL_OFF_TRIGGER_QUESTIONS } from '@services/transitions/callOffTriggerRules';
import { provisionalBasis } from '@components/forecast/provisionalBasis';
import { formatDateTime } from '@lib/format';
import { useRopFisikPrRecommendations } from '@services/query/hooks';
import { qty } from './callOffDisplay';

// ─────────────────────────────────────────────────────────────────────────────
// BL-199 (DRC-13) — a draft the hub made when PTI SOH reached ROP Fisik, on the
// planner's Call-offs page: the row marker and, in the draft's panel, the
// figures behind it (SOH, ROP Fisik, Max, quantity) as the trigger stored them
// (DRC-D16). Every figure rests on [Default] rules, so it carries
// "Provisional: rule awaiting Material Planning" with F1 and the ROP questions
// (design rule 5); U-15 (BL-262): the MPQ default in that list reads as words,
// not as a question ID (`provisionalBasis`). Nothing here computes a figure.
// U-04 (BL-252): where no draft or PR shows, `RopFisikNotYet` says the trigger
// has not drafted yet.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The questions behind the trigger's figures, for the provisional label.
 * @type {React.FC<{ testId: string }>}
 */
export const TriggerProvisional = ({ testId }) => {
  const { t } = useTranslation();
  return (
    <p className="text-xs text-text-tertiary" data-testid={testId}>
      {t('co.trigger.provisional', { questions: provisionalBasis(CALL_OFF_TRIGGER_QUESTIONS, t) })}
    </p>
  );
};

/**
 * BR-04 — where the SOH comes from until the eWM feed is connected.
 * @type {React.FC<{ testId: string }>}
 */
export const TriggerRefreshNote = ({ testId }) => {
  const { t } = useTranslation();
  return (
    <p className="text-xs text-text-tertiary" data-testid={testId}>
      {t('co.trigger.refresh')}
    </p>
  );
};

/**
 * U-04 (BL-252) — the empty state where hub-made drafts or PR recommendations
 * would show: nothing drafted at ROP Fisik yet, why, and when the trigger last
 * checked a material (the trigger ledger's latest row), when it has. Nothing
 * renders once a check has drafted a call-off that is still there.
 * @type {React.FC<{ testId: string; className?: string }>}
 */
export const RopFisikNotYet = ({ testId, className = '' }) => {
  const { t } = useTranslation();
  const query = useRopFisikPrRecommendations();
  if (!query.data) return null;
  // A material whose latest check drafted, or still holds a pending draft, has
  // a call-off at ROP Fisik: "not yet" would be false (the startup seed, BL-199).
  if (query.data.lastChecks.some((c) => c.state === 'drafted' || c.state === 'pending'))
    return null;
  // BL-487 — a "no draft" message already says what the check found.
  if (query.data.noNeedDate.length > 0) return null;
  const last = query.data.lastChecks.reduce(
    (latest, c) => (latest === null || c.observedAt > latest ? c.observedAt : latest),
    /** @type {string | null} */ (null)
  );
  return (
    <p className={`text-sm text-text-tertiary ${className}`} data-testid={testId}>
      {t('co.trigger.notYet')}
      {last === null ? null : (
        <>
          {' '}
          <span data-testid={`${testId}-last`}>
            {t('co.trigger.lastChecked', { date: formatDateTime(last) })}
          </span>
        </>
      )}
    </p>
  );
};

/**
 * BL-487 — one warning per PO line the trigger could not draft on, because no
 * need date could be calculated: the material, quantity, supplier, PO and what
 * is missing. Its action opens the new call-off form on that line, where the
 * planner types the date. Renders nothing while no message is open.
 * @type {React.FC<{
 *   testId: string;
 *   onCreate: (line: NoNeedDateView) => void;
 *   className?: string;
 * }>}
 */
export const RopFisikNoNeedDate = ({ testId, onCreate, className = '' }) => {
  const { t } = useTranslation();
  const query = useRopFisikPrRecommendations();
  const planAvailability = useVerbAvailability('calloff:plan');
  const lines = query.data?.noNeedDate ?? [];
  if (lines.length === 0) return null;
  const planHeld = planAvailability.kind === 'held';
  return (
    <div
      role="status"
      data-testid={testId}
      className={`bg-warning-soft border-l-2 border-warning rounded px-4 py-3 text-sm text-warning-hover space-y-2 ${className}`}
    >
      {lines.map((l) => (
        <div
          key={l.lineId}
          className="flex flex-wrap items-center gap-x-3 gap-y-2"
          data-testid={`${testId}-${l.lineId}`}
        >
          <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
          <span className="flex-1 min-w-[240px]">
            {t(`co.trigger.noDraft.${l.reason}`, {
              material: l.materialCode,
              quantity: qty(l.quantity),
              uom: l.uom,
              supplier: l.supplierName,
              po: l.poNumber
            })}
          </span>
          {planHeld ? (
            <Button variant="outline" onClick={() => onCreate(l)}>
              {t('co.trigger.noDraft.action')}
            </Button>
          ) : null}
        </div>
      ))}
      {planHeld ? null : (
        <HandoffNotice availability={planAvailability} testId="handoff-calloff-no-need-date" />
      )}
    </div>
  );
};

/**
 * The row marker of a hub-made draft.
 * @type {React.FC<{ testId: string }>}
 */
export const RopFisikMarker = ({ testId }) => {
  const { t } = useTranslation();
  return (
    <span data-testid={testId}>
      <StatusPill variant="info">{t('co.trigger.marker')}</StatusPill>
    </span>
  );
};

/**
 * The figures behind a hub-made draft, as stored on it.
 * @type {React.FC<{ callOff: CallOff }>}
 */
export const RopFisikFigures = ({ callOff }) => {
  const { t } = useTranslation();
  const stamped = callOff.trigger;
  if (callOff.origin !== 'ropFisik' || !stamped) return null;
  const f = stamped.value;
  /** @param {number | null} n */
  const figure = (n) => (n === null ? '—' : `${qty(n)} ${callOff.uom}`);
  return (
    <section className="space-y-2" data-testid="calloff-trigger">
      <div>
        <RopFisikMarker testId="calloff-panel-origin-rop-fisik" />
      </div>
      <h3 className="text-label text-text-tertiary uppercase">{t('co.trigger.title')}</h3>
      <p className="text-xs text-text-secondary">{t('co.trigger.intro')}</p>
      <dl className="grid grid-cols-[200px_1fr] gap-y-1 text-sm">
        <dt className="text-text-tertiary">{t('co.trigger.soh')}</dt>
        <dd>
          <Data data-testid="calloff-trigger-soh">{figure(f.soh)}</Data>
          {f.plants.length > 1 ? (
            <span className="block text-xs text-text-tertiary">
              {t('co.trigger.plants', {
                plants: f.plants.map((p) => `${p.plant} ${qty(p.soh)}`).join(', ')
              })}
            </span>
          ) : null}
        </dd>
        <dt className="text-text-tertiary">{t('co.trigger.ropFisik')}</dt>
        <dd>
          <Data data-testid="calloff-trigger-rop-fisik">{figure(f.ropFisik)}</Data>
          {/* BL-482c (CLO-8 BR-04) — PTI's event stock part, as stored on the draft. */}
          {(f.eventStock ?? []).map((part) => (
            <span
              key={`${part.supplierId}-${part.kind}`}
              className="block text-xs text-text-secondary"
              data-testid="calloff-trigger-event-stock"
            >
              {t('eventStock.includes', {
                quantity: qty(part.pti),
                event: t(`eventStock.kind.${part.kind}`)
              })}
            </span>
          ))}
        </dd>
        <dt className="text-text-tertiary">{t('co.trigger.max')}</dt>
        <dd>
          <Data data-testid="calloff-trigger-max">{figure(f.max)}</Data>
          {f.maxSource === 'calculated' ? (
            <span
              className="block text-xs text-text-tertiary"
              data-testid="calloff-trigger-max-source"
            >
              {t('co.trigger.maxCalculated')}
            </span>
          ) : null}
        </dd>
        <dt className="text-text-tertiary">{t('co.trigger.openSupply')}</dt>
        <dd>
          <Data data-testid="calloff-trigger-open-supply">{figure(f.openSupply)}</Data>
        </dd>
        <dt className="text-text-tertiary">{t('co.trigger.quantity')}</dt>
        <dd>
          <Data data-testid="calloff-trigger-quantity">{figure(f.quantity)}</Data>
        </dd>
        {typeof f.minDelivery === 'number' ? (
          <>
            <dt className="text-text-tertiary">{t('co.trigger.minDelivery')}</dt>
            <dd>
              <Data data-testid="calloff-trigger-min-delivery">{figure(f.minDelivery)}</Data>
            </dd>
          </>
        ) : null}
      </dl>
      <p className="text-xs text-text-tertiary">{t('co.trigger.quantityBasis')}</p>
      {f.flags.includes('BELOW_MIN_DELIVERY') && typeof f.minDelivery === 'number' ? (
        <div className="space-y-1" data-testid="calloff-trigger-below-min-delivery">
          <StatusPill variant="warning">{t('co.trigger.belowMinDelivery.pill')}</StatusPill>
          <p className="text-xs text-text-secondary">
            {t(
              f.prQty > 0
                ? 'co.trigger.belowMinDelivery.withPr'
                : 'co.trigger.belowMinDelivery.body',
              {
                quantity: qty(f.quantity),
                min: qty(f.minDelivery),
                pr: qty(f.prQty),
                uom: callOff.uom
              }
            )}
          </p>
        </div>
      ) : null}
      {f.flags.includes('ABOVE_MAX') ? (
        <div className="space-y-1" data-testid="calloff-trigger-above-max">
          <StatusPill variant="warning">{t('co.trigger.aboveMax.pill')}</StatusPill>
          <p className="text-xs text-text-secondary">{t('co.trigger.aboveMax.body')}</p>
        </div>
      ) : null}
      <TriggerProvisional testId="calloff-trigger-provisional" />
      <TriggerRefreshNote testId="calloff-trigger-refresh" />
      <p className="text-xs text-text-tertiary" data-testid="calloff-trigger-rules-version">
        {t('co.trigger.rulesVersion', { version: stamped.rulesVersion })}
      </p>
    </section>
  );
};
