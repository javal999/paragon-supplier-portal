/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { PoLineFollowUp, PoLineFollowUpChoice } from '@services/data/types' */
/** @import { ClosedLineRow } from '@services/transitions/poChangesRules' */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import SubTabs from '@components/ui-v2/SubTabs';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import StatusPill from '@components/ui-v2/StatusPill';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import EmptyState from '@components/ui-v2/EmptyState';
import { usePurchaseOrders, useSuppliers } from '@services/query/hooks';
import { usePurchaseOrderLineFollowup } from '@services/query/commandHooks';
import {
  FOLLOWUP_CHOICES,
  closedLineRows,
  currentFollowUp,
  matchesPoChange,
  prLinkOf
} from '@services/transitions/poChangesRules';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useRefusalText } from '@hooks/useRefusalText';
import { useToast } from '@hooks/useToast';
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { useReasonLabel } from './admin/reasonCodeDisplay';

// ────────────────────────────────────────────────────────────────────────────
// PO changes (BL-480, OAG-3) — the Material Planner's follow-up on closed PO
// lines.
//
// Procurement owns the decision on the line; the planner owns the missing
// material and decides how to cover it. A closed line (a supplier's Cannot
// supply rejection that Procurement approved, task 8) appears under "To
// decide". The planner records one follow-up — New PO, Move demand or No action
// — with an optional note; a later change appends to the line, and the last one
// counts while the earlier ones stay visible with their own time.
//
// ⚠️ THE PAGE ONLY RECORDS THE DECISION. It creates no PO and moves no demand
// (`t_po_line_followup` is `statePreserving` on the order), and "New PO" only
// links to the PR from ROP Order at Demand anticipation for the line's own
// supplier and material (owner, 2026-12-29) so the same quantity is not
// ordered twice. The page never proposes an order quantity.
//
// ⚠️ THE ACTION IS GATED ON `pochange:decide` (the planning lane). A seat
// without it reads the whole page and sees the usual handoff notice naming the
// owner instead of the controls. A supplier cannot open the page at all.
// ────────────────────────────────────────────────────────────────────────────

/** @typedef {'toDecide' | 'decided'} PoChangesTab */

/**
 * @typedef {object} FollowUpFormProps
 * @property {ClosedLineRow} row
 * @property {PoLineFollowUp | undefined} current
 * @property {boolean} pending
 * @property {TFunction} t
 * @property {(choice: PoLineFollowUpChoice, note: string) => void} onSubmit
 */

/** @type {React.FC<FollowUpFormProps>} */
const FollowUpForm = ({ row, current, pending, t, onSubmit }) => {
  const [choice, setChoice] = useState(
    /** @type {PoLineFollowUpChoice | ''} */ (current?.choice ?? '')
  );
  const [note, setNote] = useState(current?.note ?? '');
  return (
    <div className="mt-2 space-y-2" data-testid={`followup-form-${row.lineId}`}>
      <select
        id={`followup-choice-${row.lineId}`}
        data-testid={`followup-choice-${row.lineId}`}
        aria-label={t('poChanges.field.choice')}
        className="w-full px-2 py-1.5 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action"
        value={choice}
        onChange={(e) => setChoice(/** @type {PoLineFollowUpChoice | ''} */ (e.target.value))}
      >
        <option value="">{t('poChanges.field.choose')}</option>
        {FOLLOWUP_CHOICES.map((c) => (
          <option key={c} value={c}>
            {t(`poChanges.choice.${c}`)}
          </option>
        ))}
      </select>
      <input
        id={`followup-note-${row.lineId}`}
        data-testid={`followup-note-${row.lineId}`}
        aria-label={t('poChanges.field.note')}
        className="w-full px-2 py-1.5 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action placeholder:text-text-tertiary"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t('poChanges.field.notePlaceholder')}
      />
      <Button
        variant="outline"
        disabled={!choice || pending}
        data-testid={`followup-submit-${row.lineId}`}
        onClick={() => {
          if (choice) onSubmit(choice, note.trim());
        }}
      >
        {t(current ? 'poChanges.action.change' : 'poChanges.action.record')}
      </Button>
    </div>
  );
};

/** @type {React.FC} */
const BuyerPoChanges = () => {
  const { t } = useTranslation();
  const { identity } = useCurrentIdentity();
  const { toast } = useToast();
  const refusalText = useRefusalText();
  const reasonLabel = useReasonLabel();
  const availability = useVerbAvailability('pochange:decide');
  const posQuery = usePurchaseOrders();
  const suppliersQuery = useSuppliers();
  const followup = usePurchaseOrderLineFollowup();
  const [tab, setTab] = useState(/** @type {PoChangesTab} */ ('toDecide'));
  const [search, setSearch] = useState('');
  const crumb = [t('hub.nav.section.orders'), t('poChanges.title')];

  const rows = useMemo(
    () => closedLineRows(posQuery.data?.items ?? [], suppliersQuery.data?.items ?? []),
    [posQuery.data, suppliersQuery.data]
  );
  const toDecide = useMemo(() => rows.filter((r) => r.followUps.length === 0), [rows]);
  const decided = useMemo(() => rows.filter((r) => r.followUps.length > 0), [rows]);
  const filtered = useMemo(() => {
    const byTab = tab === 'toDecide' ? toDecide : decided;
    return byTab.filter((r) => matchesPoChange(r, search));
  }, [tab, toDecide, decided, search]);

  /**
   * @param {ClosedLineRow} row
   * @param {PoLineFollowUpChoice} choice
   * @param {string} note
   */
  const record = (row, choice, note) => {
    followup.mutate(
      { poId: row.poId, lineId: row.lineId, choice, ...(note ? { note } : {}) },
      {
        onSuccess: (res) => {
          if (res.status === 'failed') {
            toast({
              variant: 'warning',
              title: t('poChanges.toast.failed', {
                po: row.poNumber,
                material: row.materialCode
              }),
              description: refusalText(res.reason) ?? res.reason ?? ''
            });
            return;
          }
          toast({
            variant: 'success',
            title: t('poChanges.toast.recorded', {
              po: row.poNumber,
              material: row.materialCode
            })
          });
        },
        onError: () => toast({ variant: 'error', title: t('poChanges.toast.denied') })
      }
    );
  };

  // AC-5 — a supplier cannot open the page.
  if (identity.personaType !== 'buyer')
    return (
      <AppShellV2>
        <PageHeader breadcrumb={crumb} title={t('poChanges.title')} />
        <div
          className="bg-bg-surface border border-border-subtle rounded-lg py-10 px-6 text-center"
          data-testid="po-changes-supplier"
        >
          <p className="text-base font-semibold text-text-primary mb-1">
            {t('poChanges.supplier.title')}
          </p>
          <p className="text-sm text-text-tertiary">{t('poChanges.supplier.body')}</p>
        </div>
      </AppShellV2>
    );

  if (posQuery.isPending || suppliersQuery.isPending) return <LoadingState breadcrumb={crumb} />;
  if (posQuery.isError || suppliersQuery.isError)
    return (
      <ErrorState
        breadcrumb={crumb}
        error={posQuery.error ?? suppliersQuery.error}
        onRetry={() => {
          posQuery.refetch();
          suppliersQuery.refetch();
        }}
      />
    );

  // AC-6 — no closed line yet: say what will appear here.
  if (rows.length === 0)
    return (
      <EmptyState
        breadcrumb={crumb}
        title={t('poChanges.empty.title')}
        subtitle={t('poChanges.empty.subtitle')}
        message={t('poChanges.empty.message')}
      />
    );

  return (
    <AppShellV2>
      <PageHeader
        breadcrumb={crumb}
        title={t('poChanges.title')}
        subtitle={t('poChanges.subtitle')}
      />
      <p className="mb-4 text-sm text-text-secondary" data-testid="po-changes-disclaimer">
        {t('poChanges.disclaimer')}
      </p>

      <SubTabs
        options={[
          { id: 'toDecide', label: t('poChanges.tab.toDecide'), count: toDecide.length },
          { id: 'decided', label: t('poChanges.tab.decided'), count: decided.length }
        ]}
        value={tab}
        onChange={setTab}
        className="mb-4"
      />

      <div className="mb-4 max-w-sm">
        <label htmlFor="po-changes-search" className="sr-only">
          {t('poChanges.search.label')}
        </label>
        <input
          id="po-changes-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('poChanges.search.placeholder')}
          className="w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action placeholder:text-text-tertiary"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-text-secondary" data-testid="po-changes-no-match">
          {t('poChanges.list.empty')}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="po-changes-table">
            <thead>
              <tr className="text-label text-text-tertiary uppercase text-left border-b border-border-subtle">
                <th className="py-2 pr-3">{t('poChanges.col.po')}</th>
                <th className="py-2 pr-3">{t('poChanges.col.supplier')}</th>
                <th className="py-2 pr-3">{t('poChanges.col.material')}</th>
                <th className="py-2 pr-3 text-right">{t('poChanges.col.quantity')}</th>
                <th className="py-2 pr-3">{t('poChanges.col.needDate')}</th>
                <th className="py-2 pr-3">{t('poChanges.col.reason')}</th>
                <th className="py-2 pr-3">{t('poChanges.col.closedBy')}</th>
                <th className="py-2 pr-3">{t('poChanges.col.closedAt')}</th>
                <th className="py-2">{t('poChanges.col.followUp')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const current = currentFollowUp(row.followUps);
                const earlier = row.followUps.slice(0, -1);
                return (
                  <tr
                    key={`${row.poId}|${row.lineId}`}
                    className="border-b border-border-subtle align-top"
                    data-testid={`po-change-row-${row.lineId}`}
                  >
                    <td className="py-2 pr-3">
                      <Data>{row.poNumber}</Data>
                    </td>
                    <td className="py-2 pr-3 text-text-primary">{row.supplierName}</td>
                    <td className="py-2 pr-3">
                      <Data as="div" className="text-xs text-text-tertiary">
                        {row.materialCode}
                      </Data>
                      <div className="text-text-primary mt-0.5">{row.description}</div>
                    </td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">
                      <Data>{formatNumber(row.quantity)}</Data>{' '}
                      <span className="text-text-tertiary">{row.uom}</span>
                      {row.approvedQuantity !== undefined && (
                        <div
                          className="text-xs text-text-secondary"
                          data-testid={`po-change-approved-qty-${row.lineId}`}
                        >
                          {t('poChanges.answer.approvedQty', {
                            qty: formatNumber(row.approvedQuantity),
                            uom: row.uom
                          })}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <Data>{formatDate(row.needDate)}</Data>
                      {row.approvedDate && (
                        <div
                          className="text-xs text-text-secondary"
                          data-testid={`po-change-approved-date-${row.lineId}`}
                        >
                          {t('poChanges.answer.approvedDate', {
                            date: formatDate(row.approvedDate)
                          })}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="text-text-primary">
                        {reasonLabel('poAdjust', row.reasonCode, 'record')}
                        {row.reasonNote ? ` — ${row.reasonNote}` : ''}
                      </div>
                      {row.closedComment ? (
                        <div className="text-xs text-text-tertiary">
                          {t('poChanges.closedComment', { comment: row.closedComment })}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3 text-text-primary">
                      {row.closedByRole
                        ? t(`roles.owner.${row.closedByRole}`)
                        : t('poChanges.none')}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <Data>{formatDateTime(row.closedAt)}</Data>
                    </td>
                    <td className="py-2 min-w-[16rem]">
                      {current && (
                        <div className="space-y-1" data-testid={`po-change-followup-${row.lineId}`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusPill variant="neutral">
                              {t(`poChanges.choice.${current.choice}`)}
                            </StatusPill>
                            <Data className="text-xs text-text-secondary">
                              {formatDateTime(current.decidedAt)}
                            </Data>
                          </div>
                          {current.note ? (
                            <div className="text-xs text-text-secondary">{current.note}</div>
                          ) : null}
                          {current.choice === 'newPo' && (
                            <Link
                              to={prLinkOf(row)}
                              data-testid={`po-change-pr-link-${row.lineId}`}
                              className="text-xs text-action-hover hover:underline"
                            >
                              {t('poChanges.link.seePr')}
                            </Link>
                          )}
                          {earlier.length > 0 && (
                            <div
                              className="mt-1 space-y-1"
                              data-testid={`po-change-history-${row.lineId}`}
                            >
                              <div className="text-xs text-text-tertiary uppercase">
                                {t('poChanges.followUp.earlier')}
                              </div>
                              {earlier.map((f) => (
                                <div
                                  key={`${f.decidedAt}|${f.choice}|${f.note ?? ''}`}
                                  className="text-xs text-text-secondary"
                                >
                                  <span>{t(`poChanges.choice.${f.choice}`)}</span>
                                  {' · '}
                                  <Data>{formatDateTime(f.decidedAt)}</Data>
                                  {f.note ? ` — ${f.note}` : ''}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {availability.kind === 'held' ? (
                        <FollowUpForm
                          key={`${row.lineId}|${row.followUps.length}`}
                          row={row}
                          current={current}
                          pending={followup.isPending}
                          t={t}
                          onSubmit={(choice, note) => record(row, choice, note)}
                        />
                      ) : (
                        <div className="mt-2">
                          <HandoffNotice
                            availability={availability}
                            testId={`handoff-po-change-${row.lineId}`}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppShellV2>
  );
};

export default BuyerPoChanges;
