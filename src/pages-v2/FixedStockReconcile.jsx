/** @import React from 'react' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import PageMetaLine from '@components/ui-v2/PageMetaLine';
import SampleDataBadge from '@components/ui-v2/SampleDataBadge';
import Table from '@components/ui-v2/Table';
import TableHeader, { TableHeaderCell } from '@components/ui-v2/TableHeader';
import TableRow from '@components/ui-v2/TableRow';
import TableCell from '@components/ui-v2/TableCell';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import SidePanel from '@components/ui-v2/SidePanel';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import PurposeHeader from '@components/forecast/PurposeHeader';
import SimulatedDataBanner from '@components/forecast/SimulatedDataBanner';
import AboutThisPage from '@components/forecast/AboutThisPage';
import DataAsOf from '@components/forecast/DataAsOf';
import { forecastCrumb, forecastTitle } from '@components/forecast/forecastPages';
import { FIELD_FOCUS_RING, TOUCH_TARGET } from '@components/forecast/focusRing';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useRefusalText } from '@hooks/useRefusalText';
import { useToast } from '@hooks/useToast';
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { useFixedStockReconcile, usePoOnHold } from '@services/query/hooks';
import { useMaxStockSet } from '@services/query/commandHooks';
/** @import { FixedStockReconcileRow } from '@services/data/types' */
/** @import { ActorAttribution } from '@lib/enforcement' */
import { maxStockRefusal, maxStockStore } from '@services/transitions/maxStock';
import { forecastNow } from './forecasts/forecastDisplay';
import { inputClass, labelClass } from './inventory/inventoryDisplay';
import PoOnHoldPanel from './poOnHold/PoOnHoldPanel';

// C2 (WCAG 2.4.7): the shared field class shows focus only as a 1 px border
// tint; the forecast fields add a ring.
const fieldClass = `${inputClass} ${FIELD_FOCUS_RING}`;

// ─────────────────────────────────────────────────────────────────────────────
// FEEDSTOCK (FS) RECONCILE — DRC-15a (BL-201), replacing the fixed stock
// reconcile of REQ-E06-04 [DRC-D14]. The file, the component names and the
// routes `/buyer/fs-reconcile` and `/supplier/fs-reconcile` are kept so links
// and the router stay as they are (DRC-15a BR-05); FS now reads "feedstock".
//
// Per supplier × material, read on the hub's current day (BR-01): what PTI
// ordered on POs, what it called off, what the supplier shipped on ASNs against
// those call-offs, and the two remainders, with no outcome or settlement (BR-02).
// PEX-9 BR-02/BR-03 (BL-271): "Not yet called off" links to the PO On Hold line
// of the same supplier × material and shows its option and status; PO On Hold
// replaces the [Proposed] leftover rule of BL-207.
// PSC-6 BR-03 to BR-05 (BL-347): the row also shows DA, DA not yet called off,
// the PO On Hold quantity split into In grace and PO On Hold (each with its
// date — one 14-calendar-day clock, PSC-6 BR-01) and Total OSPO.
// The max stock stays on the row and Procurement sets it with `maxstock:set`
// (BR-03); any other PTI seat sees whose act it is; a supplier reads it only.
// The planner sees every supplier; the supplier sees its own rows, scoped by
// the service (BR-04).
// ─────────────────────────────────────────────────────────────────────────────

/** @type {React.FC<{ value: number; uom: string; testId?: string }>} */
const Qty = ({ value, uom, testId }) => (
  <Data className="whitespace-nowrap" data-testid={testId}>{`${formatNumber(value)} ${uom}`}</Data>
);

const note = 'block text-xs text-text-tertiary';

/** @type {React.FC<{ persona: 'buyer' | 'supplier' }>} */
const FixedStockReconcile = ({ persona }) => {
  const { t } = useTranslation();
  const query = useFixedStockReconcile();
  const onHold = usePoOnHold();
  const [editing, setEditing] = useState(/** @type {FixedStockReconcileRow | null} */ (null));
  const [draft, setDraft] = useState('');
  const setMax = useMaxStockSet();
  const refusalText = useRefusalText();
  const { toast } = useToast();
  const maxAvailability = useVerbAvailability('maxstock:set');
  const isPti = persona === 'buyer';
  const canSetMax = isPti && maxAvailability.kind === 'held';
  // FUX A4: the planner's page sits under Review and is named by its menu label;
  // the supplier's keeps its own name and section.
  const crumb = isPti
    ? forecastCrumb(t, 'stockCheck')
    : [t('hub.nav.section.planning'), t('fsr.title')];

  if (query.isPending) return <LoadingState breadcrumb={crumb} />;
  if (query.isError)
    return <ErrorState breadcrumb={crumb} error={query.error} onRetry={() => query.refetch()} />;

  const rows = query.data?.items ?? [];
  const cols = isPti ? 13 : 12;
  // BL-481c — the panel reads one row per PO line; the reconcile row is per
  // supplier and material, so its link sums the pair's PO lines.
  /** @type {Map<string, import('@services/data/types').PoOnHoldRow[]>} */
  const holdByPair = new Map();
  for (const h of onHold.data?.items ?? []) {
    const k = `${h.supplierId}|${h.materialCode}`;
    holdByPair.set(k, [...(holdByPair.get(k) ?? []), h]);
  }
  const draftQty = draft.trim() === '' ? null : Number(draft.trim());
  const draftInvalid =
    draft.trim() !== '' && (Number.isNaN(draftQty) || maxStockRefusal(draftQty) !== null);

  /** @param {FixedStockReconcileRow} r */
  const openEditor = (r) => {
    setDraft(r.maxStock === null ? '' : String(r.maxStock));
    setEditing(r);
  };

  // BL-136 — the pair's append-only record, newest first. Read straight from
  // the store the verb writes: the panel closes on every save, so opening it
  // again is what refreshes the list, alongside the query invalidation.
  const history = editing
    ? [...maxStockStore.history(editing.supplierId, editing.materialCode)].reverse()
    : [];

  /**
   * The portal's fixed label for an act no person can be named for (C10 §6.2).
   * @param {ActorAttribution} a
   */
  const byLabel = (a) =>
    a.kind === 'RESOLVED' ? a.person.displayName : t('fsr.max.history.unattributed');

  /** @param {number | null} quantity */
  const save = async (quantity) => {
    if (!editing) return;
    const result = await setMax.mutateAsync({
      supplierId: editing.supplierId,
      materialCode: editing.materialCode,
      quantity
    });
    if (result.status === 'failed') {
      toast({
        variant: 'error',
        title: refusalText(result.reason) ?? t('fsr.max.refused', { reason: result.reason ?? '' })
      });
      return;
    }
    toast({
      variant: 'success',
      title:
        quantity === null
          ? t('fsr.max.cleared', { material: editing.materialCode })
          : t('fsr.max.saved', {
              material: editing.materialCode,
              qty: formatNumber(quantity),
              uom: editing.uom
            })
    });
    setEditing(null);
  };

  /**
   * PEX-9 BR-02 — the link from "Not yet called off" to the PO On Hold line of
   * the same supplier × material, with its option and status.
   * @param {FixedStockReconcileRow} r
   */
  const holdLink = (r) => {
    const all = holdByPair.get(r.key);
    if (!all || all.length === 0) return null;
    // A closed row says what an earlier round did: its quantity is in the live row.
    const live = all.filter((x) => !x.closed);
    const lines = live.length > 0 ? live : all.slice(-1);
    // The status is of the first line that waits for a decision, when there is one.
    const h = lines.find((x) => x.leftoverState !== 'expected') ?? lines[0];
    const total = lines.reduce((n, x) => n + x.qty, 0);
    const option = h.effective ?? h.decision?.suggested ?? null;
    return (
      <span className={note} data-testid={`fsr-hold-${r.key}`}>
        <button
          type="button"
          className={`text-action-hover hover:underline ${TOUCH_TARGET}`}
          onClick={() => {
            const el = document.getElementById(`poh-row-${h.key}`);
            el?.scrollIntoView({ block: 'center' });
            el?.focus();
          }}
          aria-label={`${t('poh.link.go')}: ${r.materialCode}`}
          data-testid={`fsr-hold-go-${r.key}`}
        >
          {t('poh.link')} <Qty value={total} uom={r.uom} />
        </button>
        <span data-testid={`fsr-hold-status-${r.key}`}>
          {' · '}
          {h.leftoverState === 'expected'
            ? t('poh.state.expected')
            : t(`poh.status.${h.status}`, {
                option: t(`poh.opt.${option ?? 'fsOnly'}`)
              })}
        </span>
      </span>
    );
  };

  /** @param {FixedStockReconcileRow} r */
  const maxCell = (r) => (
    <>
      <span className="block text-sm" data-testid={`fsr-max-${r.key}`}>
        {r.maxStock === null ? (
          <span className="text-text-tertiary">{t('fsr.noMax')}</span>
        ) : (
          <>
            {t('fsr.max')} <Qty value={r.maxStock} uom={r.uom} />
          </>
        )}
      </span>
      {!isPti ? null : !r.maxStockSettable ? (
        <span className={note} data-testid={`fsr-max-unassigned-${r.key}`}>
          {t('fsr.max.notAssigned')}
        </span>
      ) : canSetMax ? (
        <button
          type="button"
          className={`text-xs text-action-hover hover:underline ${TOUCH_TARGET}`}
          onClick={() => openEditor(r)}
          data-testid={`fsr-max-edit-${r.key}`}
          aria-label={t('fsr.max.editFor', {
            material: r.materialCode,
            supplier: r.supplierName
          })}
        >
          {t(r.maxStock === null ? 'fsr.max.set' : 'fsr.max.change')}
        </button>
      ) : (
        <HandoffNotice availability={maxAvailability} testId={`handoff-maxstock-${r.key}`} />
      )}
    </>
  );

  return (
    <AppShellV2>
      {isPti ? (
        <>
          <PageHeader breadcrumb={crumb} title={forecastTitle(t, 'stockCheck')} />
          <PurposeHeader page="stockCheck" />
          <SimulatedDataBanner />
          <DataAsOf date={forecastNow()} />
        </>
      ) : (
        <>
          <PageHeader breadcrumb={crumb} title={t('fsr.title')} subtitle={t('fsr.subtitle.sup')} />
          <PageMetaLine className="-mt-6 mb-4">
            {t('fsr.asOf')} <Data>{formatDate(forecastNow())}</Data>
            <SampleDataBadge className="ml-3 align-middle" />
          </PageMetaLine>
        </>
      )}

      <div
        className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm overflow-x-auto mb-2"
        data-testid="fsr-table"
      >
        <Table>
          <TableHeader>
            {isPti ? <TableHeaderCell>{t('fsr.col.supplier')}</TableHeaderCell> : null}
            <TableHeaderCell>{t('fsr.col.material')}</TableHeaderCell>
            <TableHeaderCell term="poOrdered" />
            <TableHeaderCell term="demandAnticipation" />
            <TableHeaderCell term="reconcileCalledOff" />
            <TableHeaderCell term="daNotYetCalledOff" />
            <TableHeaderCell term="asnRequested" />
            <TableHeaderCell term="notYetCalledOff" />
            {/* BL-481c — the PO lines add up in 3 columns, each with the
                earliest date among its lines; Total open PO = the plan the open
                PO lines will still use + the 3 columns. PEX-9 BR-01 keeps
                "Called off, not yet shipped" off the page; its remainder stays
                on the row. */}
            <TableHeaderCell term="expectedLeftover" />
            <TableHeaderCell term="inGrace" />
            <TableHeaderCell term="poOnHold" />
            <TableHeaderCell term="totalOspo" />
            <TableHeaderCell term="maxStockSupplier" />
          </TableHeader>
          <tbody>
            {rows.map((r) => (
              <TableRow key={r.key} data-testid={`fsr-row-${r.key}`}>
                {isPti ? (
                  <TableCell className="align-top max-w-[11rem]">
                    <span className="block text-sm text-text-primary">{r.supplierName}</span>
                    <Data className="text-xs text-text-tertiary">{r.supplierId}</Data>
                  </TableCell>
                ) : null}
                <TableCell className="align-top max-w-[10rem]">
                  <Data className="whitespace-nowrap">{r.materialCode}</Data>
                  <span className={note}>{r.materialLabel}</span>
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.poOrdered} uom={r.uom} testId={`fsr-po-${r.key}`} />
                  <span className={note}>{t('fsr.poCount', { count: r.poNumbers.length })}</span>
                  {r.valueOnlyLines > 0 && (
                    <span className={note} data-testid={`fsr-value-only-${r.key}`}>
                      {t('fsr.valueOnly', { count: r.valueOnlyLines })}
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  {r.da === null ? (
                    <span className="text-text-tertiary" data-testid={`fsr-da-${r.key}`}>
                      {t('fsr.none')}
                    </span>
                  ) : (
                    <Qty value={r.da} uom={r.uom} testId={`fsr-da-${r.key}`} />
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.calledOff} uom={r.uom} testId={`fsr-called-${r.key}`} />
                  <span className={note}>
                    {t('fsr.callOffCount', { count: r.callOffNumbers.length })}
                  </span>
                </TableCell>
                <TableCell className="align-top">
                  {r.daNotCalledOff === null ? (
                    <span className="text-text-tertiary" data-testid={`fsr-da-uncalled-${r.key}`}>
                      {t('fsr.none')}
                    </span>
                  ) : (
                    <Qty value={r.daNotCalledOff} uom={r.uom} testId={`fsr-da-uncalled-${r.key}`} />
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.asnRequested} uom={r.uom} testId={`fsr-asn-${r.key}`} />
                  <span className={note}>{t('fsr.asnCount', { count: r.asnNumbers.length })}</span>
                  {/* BL-274 — the flag rode in the removed column; it reads the
                      ASN figure against the call-offs, so it stays, here. */}
                  {r.shippedBeyondCalledOff > 0 && (
                    <span className={note} data-testid={`fsr-shipped-beyond-${r.key}`}>
                      {t('fsr.shippedBeyond')} <Qty value={r.shippedBeyondCalledOff} uom={r.uom} />
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.notYetCalledOff} uom={r.uom} testId={`fsr-uncalled-${r.key}`} />
                  {r.calledBeyondPo > 0 && (
                    <span className={note} data-testid={`fsr-beyond-${r.key}`}>
                      {t('fsr.calledBeyond')} <Qty value={r.calledBeyondPo} uom={r.uom} />
                    </span>
                  )}
                  {holdLink(r)}
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.expectedQty} uom={r.uom} testId={`fsr-expected-${r.key}`} />
                  {r.expectedFrom !== null && (
                    <span className={note} data-testid={`fsr-expected-date-${r.key}`}>
                      {t('fsr.expected.date', { date: formatDate(r.expectedFrom) })}
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.inGraceQty} uom={r.uom} testId={`fsr-ingrace-${r.key}`} />
                  {r.inGraceUntil !== null && (
                    <span className={note} data-testid={`fsr-ingrace-date-${r.key}`}>
                      {t('fsr.inGrace.until', { date: formatDate(r.inGraceUntil) })}
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <Qty value={r.onHoldQty} uom={r.uom} testId={`fsr-onhold-${r.key}`} />
                  {r.onHoldSince !== null && (
                    <span className={note} data-testid={`fsr-onhold-date-${r.key}`}>
                      {t('fsr.onHold.since', { date: formatDate(r.onHoldSince) })}
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  {r.totalOspo === null ? (
                    <span className="text-text-tertiary" data-testid={`fsr-total-ospo-${r.key}`}>
                      {t('fsr.none')}
                    </span>
                  ) : (
                    <Qty value={r.totalOspo} uom={r.uom} testId={`fsr-total-ospo-${r.key}`} />
                  )}
                </TableCell>
                <TableCell className="align-top">{maxCell(r)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={cols}
                  className="text-center text-sm text-text-tertiary py-10"
                  data-testid="fsr-empty"
                >
                  {t('fsr.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
      <PoOnHoldPanel persona={persona} />

      <section
        className="bg-bg-surface border border-border-subtle rounded-lg p-4 text-sm text-text-secondary space-y-2"
        data-testid="fsr-rules"
      >
        <h2 className="text-section text-text-primary">{t('fsr.rules.title')}</h2>
        <p>{t('fsr.rules.daily')}</p>
        <p>{t('fsr.rules.figures')}</p>
        <p>{t('fsr.rules.remainders')}</p>
        <p>{t('fsr.rules.hold')}</p>
      </section>

      {isPti ? (
        <AboutThisPage>
          <p>{t('fsr.subtitle.pti')}</p>
        </AboutThisPage>
      ) : null}

      <SidePanel
        open={editing !== null && canSetMax}
        onClose={() => setEditing(null)}
        title={editing ? t('fsr.max.panelTitle', { material: editing.materialCode }) : ''}
        footerActions={
          editing && canSetMax ? (
            <>
              {editing.maxStock !== null && (
                <Button
                  variant="secondary"
                  disabled={setMax.isPending}
                  onClick={() => void save(null)}
                  data-testid="fsr-max-clear"
                >
                  {t('fsr.max.clear')}
                </Button>
              )}
              <Button
                variant="outline"
                disabled={setMax.isPending || draftQty === null || draftInvalid}
                // C2 (WCAG 4.1.2): a switched-off Save says why.
                aria-describedby={draftQty === null || draftInvalid ? 'fsr-max-why' : undefined}
                onClick={() => void save(draftQty)}
                data-testid="fsr-max-save"
              >
                {t('fsr.max.save')}
              </Button>
            </>
          ) : undefined
        }
      >
        {editing ? (
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">
              {editing.supplierName} · <Data>{editing.materialCode}</Data> {editing.materialLabel}
            </p>
            <p className="text-sm text-text-secondary">{t('fsr.max.panelHint')}</p>
            <label className="block">
              <span className={labelClass}>{t('fsr.max.input', { uom: editing.uom })}</span>
              <input
                className={fieldClass}
                inputMode="numeric"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                data-testid="fsr-max-input"
                aria-invalid={draftInvalid}
                aria-describedby={draftInvalid ? 'fsr-max-why' : undefined}
              />
            </label>
            {draftInvalid ? (
              <p
                id="fsr-max-why"
                className="text-sm text-danger"
                role="alert"
                data-testid="fsr-max-invalid"
              >
                {t('fsr.max.invalid')}
              </p>
            ) : draftQty === null ? (
              <span id="fsr-max-why" className="sr-only">
                {t('fsr.max.invalid')}
              </span>
            ) : null}
            {/* BL-136 — every change on record for this pair, newest first:
                the value before, the value after, who set it and when. */}
            <section
              className="border-t border-border-subtle pt-4 space-y-2"
              data-testid="fsr-max-history"
            >
              <h3 className="text-label uppercase text-text-tertiary">
                {t('fsr.max.history.title')}
              </h3>
              {history.length === 0 ? (
                <p className="text-sm text-text-tertiary" data-testid="fsr-max-history-empty">
                  {t('fsr.max.history.empty')}
                </p>
              ) : (
                <ul className="space-y-3">
                  {history.map((c, i) => (
                    // The record is append-only, so an entry's position never
                    // shifts; two changes can share an instant, so the fixed
                    // position is the stable key.
                    <li
                      // eslint-disable-next-line react/no-array-index-key -- append-only record: index i is the entry's fixed position
                      key={`${c.setAt}-${i}`}
                      data-testid="fsr-max-history-row"
                      className="text-sm"
                    >
                      <div className="text-text-secondary">
                        <span className="text-text-tertiary">{t('fsr.max.history.before')} </span>
                        {c.previous === null ? (
                          <span className="text-text-tertiary">{t('fsr.max.history.none')}</span>
                        ) : (
                          <Qty value={c.previous} uom={editing.uom} />
                        )}
                        {' · '}
                        <span className="text-text-tertiary">{t('fsr.max.history.after')} </span>
                        {c.quantity === null ? (
                          <span className="text-text-tertiary">{t('fsr.max.history.cleared')}</span>
                        ) : (
                          <Qty value={c.quantity} uom={editing.uom} />
                        )}
                      </div>
                      <div className="flex items-baseline justify-between gap-2 text-xs text-text-tertiary">
                        <span>{t('fsr.max.history.by', { by: byLabel(c.setBy) })}</span>
                        <Data className="whitespace-nowrap">{formatDateTime(c.setAt)}</Data>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </SidePanel>
    </AppShellV2>
  );
};

/** @type {React.FC} */
export const BuyerFixedStockReconcile = () => <FixedStockReconcile persona="buyer" />;
/** @type {React.FC} */
export const SupplierFixedStockReconcile = () => <FixedStockReconcile persona="supplier" />;

export default FixedStockReconcile;
