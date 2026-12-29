/** @import React from 'react' */
/** @import { OsipSupplierInput } from '@services/transitions/osipSafetyRules' */
/** @import { OsipRopFigures } from '@services/transitions/osipRopRules' */
/** @import { EventStockEventKind, EventStockSplitRow } from '@services/transitions/eventStockSplitRules' */
/** @import { ActorAttribution } from '@lib/enforcement' */
/** @import { Uom } from '@services/sdc/types' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { useEventStockSplitSet } from '@services/query/commandHooks';
import {
  EVENT_STOCK_EVENTS,
  eventStockAboveMax,
  eventStockSplitRefusal
} from '@services/transitions/eventStockSplitRules';
import { inputClass, labelClass } from '../inventory/inventoryDisplay';
import { qtyOf } from '../materialPlan/planDisplay';

// ─────────────────────────────────────────────────────────────────────────────
// BL-482c (CLO-8 BR-04) — EVENT STOCK SPLIT on Safety stock targets, in the
// buffers section: who keeps the stock for a season or an event.
//
//   · Per supplier and kind of event (Chinese New Year, Typhoon, Ramadan to
//     Lebaran) the Material Planner records the share of the strategic buffer
//     PTI keeps, 0% to 100%, with a reason; the rest is the supplier's part.
//     An earlier split is never overwritten — every row stays in the history.
//   · The quantity is the strategic buffer shown above (`sst-buffers-table`).
//     PTI's part is added to ROP Fisik while the event runs; max stock does
//     not change.
//   · The planner sees a warning when ROP Fisik with PTI's part is above PTI's
//     max stock; the split can still be saved.
//   · With no split recorded the kind says "Not decided yet". A missing
//     strategic part is named; with no part available the page says so and
//     the split can still be recorded.
// Every figure is the read's (`osipRops` → `eventStockEffect`); none is
// computed here. The form calls the same `eventStockSplitRefusal` the command
// layer calls, and a seat without the planner's atom reads the notice.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The portal's fixed label for an act no person can be named for (C10 §6.2).
 * @param {(k: string) => string} t
 * @param {ActorAttribution} a
 */
const byLabel = (t, a) =>
  a.kind === 'RESOLVED' ? a.person.displayName : t('sst.ptiMax.history.unattributed');

/**
 * The form that records one supplier's split. Gated on the planner's atom.
 * @type {React.FC<{
 *   materialCode: string;
 *   supplierId: string;
 *   supplierName: string;
 * }>}
 */
const SplitForm = ({ materialCode, supplierId, supplierName }) => {
  const { t } = useTranslation();
  const toast = useToast().toast;
  const refusalText = useRefusalText();
  const setSplit = useEventStockSplitSet();
  const [kind, setKind] = useState(/** @type {EventStockEventKind} */ ('CNY'));
  const [pctText, setPctText] = useState('');
  const [reason, setReason] = useState('');

  const pct = pctText.trim() === '' ? Number.NaN : Number(pctText.trim());
  const refusal = eventStockSplitRefusal({ pct, reason });
  const touched = pctText.trim() !== '' || reason.trim() !== '';

  const save = async () => {
    if (refusal !== null) return;
    const result = await setSplit.mutateAsync({ kind, supplierId, materialCode, pct, reason });
    if (result.status === 'failed') {
      toast({
        variant: 'error',
        title: t('sst.eventStock.refused', {
          reason: refusalText(result.reason) ?? result.reason ?? ''
        })
      });
      return;
    }
    toast({
      variant: 'success',
      title: t('sst.eventStock.saved', { supplier: supplierName, material: materialCode })
    });
    setPctText('');
    setReason('');
  };

  return (
    <div className="mt-2" data-testid={`sst-event-split-form-${supplierId}`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block">
          <span className={labelClass}>{t('sst.eventStock.label.kind')}</span>
          <select
            className={`${inputClass} w-full`}
            data-testid={`sst-event-split-kind-${supplierId}`}
            value={kind}
            disabled={setSplit.isPending}
            onChange={(e) => setKind(/** @type {EventStockEventKind} */ (e.target.value))}
          >
            {EVENT_STOCK_EVENTS.map((k) => (
              <option key={k} value={k}>
                {t(`eventStock.kind.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>{t('sst.eventStock.label.pct')}</span>
          <input
            className={`${inputClass} w-full`}
            inputMode="decimal"
            value={pctText}
            disabled={setSplit.isPending}
            onChange={(e) => setPctText(e.target.value)}
            data-testid={`sst-event-split-pct-${supplierId}`}
          />
        </label>
        <label className="block">
          <span className={labelClass}>{t('sst.eventStock.label.reason')}</span>
          <input
            className={`${inputClass} w-full`}
            value={reason}
            disabled={setSplit.isPending}
            onChange={(e) => setReason(e.target.value)}
            data-testid={`sst-event-split-reason-${supplierId}`}
          />
        </label>
      </div>
      {refusal !== null && touched ? (
        <p
          className="text-sm text-danger mt-2"
          role="alert"
          data-testid={`sst-event-split-invalid-${supplierId}`}
        >
          {t('sst.eventStock.invalid')}
        </p>
      ) : null}
      <Button
        variant="outline"
        className="mt-2"
        disabled={refusal !== null || setSplit.isPending}
        aria-describedby={
          refusal !== null && touched ? `sst-event-split-invalid-${supplierId}` : undefined
        }
        onClick={() => void save()}
        data-testid={`sst-event-split-save-${supplierId}`}
      >
        {t('sst.eventStock.save')}
      </Button>
    </div>
  );
};

/**
 * One split record in the history list: kind, percentage, reason, time and who.
 * @type {React.FC<{ row: EventStockSplitRow }>}
 */
const HistoryRow = ({ row }) => {
  const { t } = useTranslation();
  return (
    <li data-testid={`sst-event-split-history-row-${row.supplierId}`} className="text-sm">
      <div className="text-text-secondary">
        {t(`eventStock.kind.${row.kind}`)} · {t('sst.eventStock.ptiPct', { pct: row.pct })}
      </div>
      <div className="text-xs text-text-secondary">{row.reason}</div>
      <div className="flex items-baseline justify-between gap-2 text-xs text-text-tertiary">
        <span>{t('sst.eventStock.history.by', { by: byLabel(t, row.setBy) })}</span>
        <span className="whitespace-nowrap">{formatDateTime(row.setAt)}</span>
      </div>
    </li>
  );
};

/**
 * @type {React.FC<{
 *   materialCode: string;
 *   uom: Uom;
 *   suppliers: readonly OsipSupplierInput[];
 *   figures: readonly OsipRopFigures[];
 *   ptiMaxValue: number | null;
 * }>}
 */
const EventStockSplitPanel = ({ materialCode, uom, suppliers, figures, ptiMaxValue }) => {
  const { t } = useTranslation();
  const availability = useVerbAvailability('eventstocksplit:set');
  const held = availability.kind === 'held';
  if (suppliers.length === 0) return null;
  return (
    <div className="mt-4" data-testid="sst-event-split">
      <h3 className="text-sm font-semibold text-text-primary mb-1">{t('sst.eventStock.title')}</h3>
      <p className="text-xs text-text-tertiary mb-2">{t('sst.eventStock.intro')}</p>
      {!held && <HandoffNotice availability={availability} testId="handoff-event-split" />}
      {suppliers.map((s, i) => {
        const f = figures[i];
        if (!f) return null;
        const sid = s.supplierId;
        const active = s.eventStockActive ?? null;
        const history = s.eventSplitHistory ?? [];
        return (
          <div
            key={sid}
            className="border-t border-border-subtle pt-3 mt-3"
            data-testid={`sst-event-split-${sid}`}
          >
            <div className="text-sm text-text-primary mb-1">{s.supplierName}</div>
            <ul className="space-y-2">
              {EVENT_STOCK_EVENTS.map((kind) => {
                const split = s.eventSplits?.[kind] ?? null;
                const isActive = f.eventStock.kind === kind && f.eventStock.pct !== null;
                return (
                  <li key={kind} data-testid={`sst-event-split-row-${sid}-${kind}`}>
                    <span className="text-sm text-text-primary">
                      {t(`eventStock.kind.${kind}`)}
                    </span>
                    {' · '}
                    {split ? (
                      <>
                        <span
                          className="text-sm text-text-secondary"
                          data-testid={`sst-event-split-status-${sid}-${kind}`}
                        >
                          {t('sst.eventStock.ptiPct', { pct: split.pct })} — {split.reason}
                        </span>
                        <span
                          className="block text-xs text-text-tertiary"
                          data-testid={`sst-event-split-meta-${sid}-${kind}`}
                        >
                          {formatDateTime(split.setAt)} ·{' '}
                          {t('sst.eventStock.history.by', { by: byLabel(t, split.setBy) })}
                        </span>
                      </>
                    ) : (
                      <span
                        className="text-sm text-text-tertiary"
                        data-testid={`sst-event-split-undecided-${sid}-${kind}`}
                      >
                        {t('sst.eventStock.notDecided')}
                      </span>
                    )}
                    {isActive && active ? (
                      <>
                        <span
                          className="block text-xs text-text-tertiary"
                          data-testid={`sst-event-split-window-${sid}`}
                        >
                          {t('sst.eventStock.running', {
                            from: formatDate(active.startsOn),
                            to: formatDate(active.endsOn)
                          })}
                        </span>
                        {f.eventStock.available ? (
                          <>
                            <p
                              className="text-sm text-text-primary"
                              data-testid={`sst-event-split-parts-${sid}`}
                            >
                              {t('sst.eventStock.parts', {
                                total: formatNumber(f.eventStock.total),
                                pti: formatNumber(f.eventStock.pti),
                                supplier: formatNumber(f.eventStock.supplier),
                                uom
                              })}
                            </p>
                            {f.eventStock.pti > 0 ? (
                              <p
                                className="text-xs text-text-secondary"
                                data-testid={`sst-event-split-includes-${sid}`}
                              >
                                {t('eventStock.includes', {
                                  quantity: qtyOf(f.eventStock.pti, uom),
                                  event: t(`eventStock.kind.${f.eventStock.kind}`)
                                })}
                              </p>
                            ) : null}
                            {eventStockAboveMax({
                              ropFisik: f.ropFisik.value,
                              maxStock: ptiMaxValue
                            }) ? (
                              <p
                                className="text-sm text-warning-hover"
                                role="status"
                                data-testid={`sst-event-split-warning-${sid}`}
                              >
                                {t('sst.eventStock.aboveMax', {
                                  rop: formatNumber(f.ropFisik.value ?? 0),
                                  max: formatNumber(ptiMaxValue ?? 0),
                                  uom
                                })}
                              </p>
                            ) : null}
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {!f.eventStock.available ? (
              <p
                className="text-sm text-text-secondary mt-1"
                data-testid={`sst-event-split-nopart-${sid}`}
              >
                {t('sst.eventStock.noPart')}
              </p>
            ) : null}
            {f.eventStock.missing.length > 0 ? (
              <p
                className="text-xs text-text-tertiary mt-1"
                data-testid={`sst-event-split-missing-${sid}`}
              >
                {t('sst.buffers.missing', {
                  parts: f.eventStock.missing.map((m) => t(`sst.buffers.col.${m}`)).join(', ')
                })}
              </p>
            ) : null}
            {held ? (
              <SplitForm
                key={`${materialCode}-${sid}`}
                materialCode={materialCode}
                supplierId={sid}
                supplierName={s.supplierName}
              />
            ) : null}
            <div className="mt-3" data-testid={`sst-event-split-history-${sid}`}>
              <h4 className="text-label uppercase text-text-tertiary mb-1">
                {t('sst.eventStock.history.title')}
              </h4>
              {history.length === 0 ? (
                <p
                  className="text-xs text-text-tertiary"
                  data-testid="sst-event-split-history-empty"
                >
                  {t('sst.eventStock.history.empty')}
                </p>
              ) : (
                <ul className="space-y-2">
                  {history.map((row, i) => (
                    // append-only record: the fixed position is the stable key.
                    // eslint-disable-next-line react/no-array-index-key -- append-only record: index i is the entry's fixed position
                    <HistoryRow key={`${row.setAt}-${i}`} row={row} />
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default EventStockSplitPanel;
