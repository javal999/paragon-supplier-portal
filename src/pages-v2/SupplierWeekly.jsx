/** @import React from 'react' */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Download, Upload, X } from 'lucide-react';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import NumberInput from '@components/ui-v2/NumberInput';
import StatusPill from '@components/ui-v2/StatusPill';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import EmptyState from '@components/ui-v2/EmptyState';
import NoSupplierIdentity from '@components/ui-v2/NoSupplierIdentity';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useRefusalText } from '@hooks/useRefusalText';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { isoWeek } from '@services/engine/dates';
import { sdcClock } from '@services/sdc/clock';
/** @import { InventoryPosition, PurchaseOrder } from '@services/data/types' */
import {
  useCapacityPlans,
  useForecastCommitments,
  useInventory,
  usePurchaseOrders,
  useSupplierWeeklyPublication
} from '@services/query/hooks';
import {
  useDaConfirmation,
  useFeedstockConfirm,
  useInventoryCommand
} from '@services/query/commandHooks';
import { isAwaitingResponse } from '@services/data/poResponseProjection';
import { parseWorkbook } from '@services/sdc/parseWorkbook';
import { isCapacityConfirmationDue, planStatus } from '@services/transitions/capacityRules';
import {
  FEEDSTOCK_RULES,
  feedstockCycleStatus,
  feedstockRefusalOf
} from '@services/transitions/feedstockRules';
import { updateCycleSettings } from '@services/transitions/inventoryConfig';
import { hubWorkingCalendar } from '@services/transitions/workingCalendarStore';
import { weeklyUpdateStatus } from '@services/transitions/updateCycle';
import { daStockCutoffAt } from '@services/transitions/daConfirmationRules';
import { dayOf } from '@services/transitions/inventoryRules';
import {
  declareFiguresOf,
  isBlankRun,
  qtyOf,
  rowFormOf,
  rowProblemOf,
  runsTotal,
  sameRow
} from '@services/transitions/weeklyConfirmationForm';
/** @import { RowForm, RunForm } from '@services/transitions/weeklyConfirmationForm' */
import {
  readWeeklyDraft,
  weeklyDraftKey,
  writeWeeklyDraft
} from '@services/transitions/weeklyDraft';
import {
  readTemplateRows,
  templateFileName,
  templateRowsOf
} from '@services/transitions/weeklyTemplate';
import {
  capacityLastChanged,
  carriedForwardItems,
  feedstockApplies,
  lastConfirmedAt,
  materialConfirmed,
  publishedMaterialsOf,
  weeklyProgress
} from '@services/transitions/weeklyConfirmationRules';
import { CapacityStatusPill, inventoryNow } from './inventory/inventoryDisplay';
import { usePlanningGroupLabel } from './inventory/planningGroupDisplay';
import { foresightPublishedInWeek } from './demandAnticipation/DaConfirmationPanel';

// ─────────────────────────────────────────────────────────────────────────────
// SUPPLIER · WEEKLY CONFIRMATION — UCX-P4 v2 (BL-365), PSC-1; reshaped by the
// owner decision of 2026-12-17 (one-tap confirm, Excel upload, several
// production runs, save as draft).
//
// The one weekly page (UCX-F2, UCX-F11, UCX-F30): the weekly items in one
// table, ONE confirmation per material each week — stock on hand, in
// production and feedstock (UCX-D17) — with a "Last confirmed" date. Capacity
// keeps its own 13-week page and shows only its status and "Last changed" date
// here. "Confirm the week" confirms every material not yet confirmed (or edited)
// from the figures on screen and THEN carries ONLY the demand anticipation, the
// due POs and the Foresight periods (UCX-D17); stock, in production, feedstock
// and capacity are never carried. FEEDSTOCK IS OPTIONAL (2026-12-17): a blank
// feedstock leaves the figure on record as it is and does not hold a material
// back — this changes UCX-D17's reading that a packaging material counted only
// once its feedstock was confirmed.
//
// THE WRITE PATH IS THE EXISTING ONE (UCX-D18): a material confirm dispatches
// the stock declaration verb (`t_inventorydeclaration_declare`, with every
// production run in `inProductionRuns`) and, for a packaging material with a
// feedstock figure, the feedstock confirmation verb (`t_feedstock_confirm`); the
// week confirm dispatches the PSC-1 DA confirmation (`t_daconfirmation_confirm`).
// The Excel upload and the draft add NO verb: the upload goes through the same
// material confirm, and a draft dispatches nothing. A refusal from any verb is
// rendered on its own row rather than swallowed.
//
// THE SUPPLIER DA VIEW STAYS OFF (DRC-D10, UCX-D2): `SUPPLIER_DA_VIEW_ENABLED`
// is untouched, and this page never renders a published DA figure. The read it
// needs for the week's confirmation is publication IDENTITY only — week, id,
// the materials it holds and the confirmation state (`getSupplierWeeklyPublication`)
// — so the DA is a carried item named by week, never a row of figures.
// ─────────────────────────────────────────────────────────────────────────────

const INPUT_CLASS =
  'w-28 px-2 py-1 text-sm text-right font-mono text-text-primary bg-white border rounded-md focus:outline-none focus:border-action';
const RUN_QTY_CLASS =
  'w-28 px-2 py-1 text-sm text-right font-mono text-text-primary bg-white border rounded-md focus:outline-none focus:border-action';
const DATE_CLASS =
  'px-2 py-1 text-sm font-mono text-text-primary bg-white border rounded-md focus:outline-none focus:border-action';
const LINK_BUTTON_CLASS =
  'text-xs text-action-hover hover:underline bg-transparent border-0 p-0 cursor-pointer';

/** @param {boolean} bad */
const borderOf = (bad) => (bad ? 'border-danger' : 'border-border-input');

/**
 * `W36` for a week's Monday.
 * @param {string} week
 */
const weekLabel = (week) => `W${isoWeek(week)}`;

/**
 * The day after the week's Sunday — the exclusive bound `foresightPublishedInWeek` reads.
 * @param {string} week
 */
const weekEndOf = (week) =>
  new Date(Date.parse(`${week}T00:00:00.000Z`) + 7 * 24 * 3_600_000).toISOString().slice(0, 10);

/**
 * The banner above the card: one result or one error, with a Close.
 * @typedef {{
 *   kind: 'good' | 'bad' | 'info';
 *   title: string;
 *   body?: string;
 *   lines?: string[];
 *   testId?: string;
 * }} Banner
 */

/** The stock-and-feedstock table's head, extracted to keep JSX nesting shallow. @type {React.FC} */
const StockHead = () => {
  const { t } = useTranslation();
  return (
    <thead>
      <tr className="text-label text-text-tertiary uppercase">
        <th className="text-left py-1">{t('wk.col.material')}</th>
        <th className="text-right py-1">{t('wk.col.soh')}</th>
        <th className="text-left py-1 pl-4">{t('wk.col.inProduction')}</th>
        <th className="text-right py-1">{t('wk.col.feedstock')}</th>
        <th className="text-left py-1 pl-4">{t('wk.col.lastConfirmed')}</th>
        <th className="text-left py-1">{t('wk.col.status')}</th>
        <th className="text-right py-1">{t('wk.col.action')}</th>
      </tr>
    </thead>
  );
};

/** The capacity table's head, extracted for the same reason. @type {React.FC} */
const CapacityHead = () => {
  const { t } = useTranslation();
  return (
    <thead>
      <tr className="text-label text-text-tertiary uppercase">
        <th className="text-left py-1">{t('wk.col.group')}</th>
        <th className="text-left py-1">{t('wk.capacity.weeks')}</th>
        <th className="text-left py-1">{t('wk.capacity.lastChanged')}</th>
        <th className="text-left py-1">{t('wk.col.status')}</th>
        <th className="text-right py-1">
          <span className="sr-only">{t('wk.col.action')}</span>
        </th>
      </tr>
    </thead>
  );
};

/**
 * The In production cell (change 4): none → "+ Add production"; one run on one
 * line; two or more collapsed to their total, opened to one editable line each.
 * @type {React.FC<{
 *   code: string;
 *   runs: readonly RunForm[];
 *   open: boolean;
 *   bad: boolean;
 *   onToggle: () => void;
 *   onRuns: (runs: RunForm[]) => void;
 * }>}
 */
const RunsCell = ({ code, runs, open, bad, onToggle, onRuns }) => {
  const { t } = useTranslation();
  const multi = runs.length > 1;
  /**
   * @param {number} i
   * @param {Partial<RunForm>} change
   */
  const patch = (i, change) => onRuns(runs.map((r, j) => (j === i ? { ...r, ...change } : r)));
  /** @param {number} i */
  const remove = (i) => onRuns(runs.filter((_, j) => j !== i));
  const add = () => onRuns([...runs, { qty: '', date: '' }]);
  return (
    <div className="space-y-1.5 min-w-[17rem]" data-testid={`weekly-runs-${code}`}>
      {multi && (
        <button
          type="button"
          className="w-full flex items-center justify-between gap-3 px-2 py-1 border border-border-subtle rounded-md bg-bg-hover text-sm"
          onClick={onToggle}
          aria-expanded={open}
          data-testid={`weekly-runs-toggle-${code}`}
        >
          <Data
            className="font-bold text-text-primary"
            data-testid={`weekly-production-${code}`}
            aria-label={t('wk.field.runsTotalFor', { material: code })}
          >
            {formatNumber(runsTotal(runs))}
          </Data>
          <span className="text-xs text-action-hover">
            {t(open ? 'wk.run.hide' : 'wk.run.see', { count: runs.length })}
          </span>
        </button>
      )}
      {(!multi || open) &&
        runs.map((run, i) => {
          const qty = qtyOf(run.qty);
          const qtyBad = bad && !isBlankRun(run) && qty === null;
          const dateBad = bad && !isBlankRun(run) && (qty ?? 0) > 0 && run.date.trim() === '';
          return (
            // A run has no id of its own: the index is its identity while it is in a form.
            // eslint-disable-next-line react/no-array-index-key
            <div key={i} className="flex items-center gap-1.5">
              <NumberInput
                placeholder={t('wk.run.qty')}
                className={`${RUN_QTY_CLASS} ${borderOf(qtyBad)}`}
                aria-label={t('wk.field.runQtyFor', { material: code, n: i + 1 })}
                aria-invalid={qtyBad || undefined}
                aria-describedby={qtyBad ? `weekly-problem-${code}` : undefined}
                data-testid={multi ? `weekly-run-qty-${code}-${i}` : `weekly-production-${code}`}
                value={run.qty}
                onChange={(v) => patch(i, { qty: v })}
              />
              <input
                type="date"
                className={`${DATE_CLASS} ${borderOf(dateBad)}`}
                aria-label={t('wk.field.runDateFor', { material: code, n: i + 1 })}
                aria-invalid={dateBad || undefined}
                aria-describedby={dateBad ? `weekly-problem-${code}` : undefined}
                data-testid={multi ? `weekly-run-date-${code}-${i}` : `weekly-completion-${code}`}
                value={run.date}
                onChange={(e) => patch(i, { date: e.target.value })}
              />
              <button
                type="button"
                className="p-1 text-text-tertiary hover:text-text-primary"
                aria-label={t('wk.run.remove')}
                data-testid={`weekly-run-remove-${code}-${i}`}
                onClick={() => remove(i)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      {(!multi || open) && (
        <button
          type="button"
          className={LINK_BUTTON_CLASS}
          data-testid={`weekly-run-add-${code}`}
          onClick={add}
        >
          {t(runs.length === 0 ? 'wk.run.add' : 'wk.run.addAnother')}
        </button>
      )}
    </div>
  );
};

/** @type {React.FC} */
const SupplierWeekly = () => {
  const { t } = useTranslation();
  const { identity } = useCurrentIdentity();
  const supplierId = identity.supplierId;
  const groupLabel = usePlanningGroupLabel();
  const inventory = useInventory();
  const capacity = useCapacityPlans();
  const pos = usePurchaseOrders();
  const commitments = useForecastCommitments();
  const publication = useSupplierWeeklyPublication();
  const stockCommand = useInventoryCommand();
  const feedstockCommand = useFeedstockConfirm();
  const daConfirm = useDaConfirmation();
  const stockAvailability = useVerbAvailability('inventorydeclaration:declare');
  const feedstockAvailability = useVerbAvailability('feedstock:confirm');
  const daAvailability = useVerbAvailability('da:confirm');
  const refusalText = useRefusalText();
  const fileRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  /** Unsaved AND drafted figures, per material: what the table shows. */
  const [edits, setEdits] = useState(/** @type {Record<string, RowForm>} */ ({}));
  /** The saved draft (also in localStorage), per supplier and week. */
  const [draft, setDraft] = useState(
    /** @type {{ key: string | null; rows: Record<string, RowForm>; savedAt: string | null; unreadable: boolean }} */ ({
      key: null,
      rows: {},
      savedAt: null,
      unreadable: false
    })
  );
  const [refusals, setRefusals] = useState(/** @type {Record<string, string>} */ ({}));
  const [invalid, setInvalid] = useState(/** @type {string[]} */ ([]));
  const [openRuns, setOpenRuns] = useState(/** @type {Record<string, boolean>} */ ({}));
  const [banner, setBanner] = useState(/** @type {Banner | null} */ (null));
  const [weekDone, setWeekDone] = useState(/** @type {string | null} */ (null));
  const [uploadOpen, setUploadOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [working, setWorking] = useState(false);

  const nowIso = inventoryNow();
  const calendar = hubWorkingCalendar();
  const settings = updateCycleSettings();
  const crumb = [t('hub.nav.section.planning'), t('hub.nav.sup.weekly')];

  // The draft belongs to ONE supplier and ONE week: it is read when that pair is
  // first known and again whenever it changes (another seat, another week).
  const draftKey =
    supplierId && !publication.isPending
      ? weeklyDraftKey(supplierId, publication.data?.week ?? 'none')
      : null;
  if (draftKey !== null && draft.key !== draftKey) {
    const stored = readWeeklyDraft(draftKey);
    setDraft({
      key: draftKey,
      rows: stored.rows,
      savedAt: stored.savedAt,
      unreadable: stored.status === 'unreadable'
    });
    setEdits(stored.rows);
  }

  /** @param {string} code */
  const clearRefusal = (code) =>
    setRefusals((r) => {
      const next = { ...r };
      delete next[code];
      return next;
    });
  /** @param {string[]} codes */
  const markValid = (codes) => setInvalid((list) => list.filter((c) => !codes.includes(c)));

  /**
   * A material left the draft (it was confirmed) or the draft was emptied.
   * @param {readonly string[]} codes
   */
  const leaveDraft = (codes) => {
    setEdits((prev) => {
      const next = { ...prev };
      for (const c of codes) delete next[c];
      return next;
    });
    setDraft((d) => {
      if (d.key === null || codes.every((c) => d.rows[c] === undefined)) return d;
      const rows = { ...d.rows };
      for (const c of codes) delete rows[c];
      writeWeeklyDraft(d.key, { savedAt: d.savedAt ?? '', rows });
      return { ...d, rows, savedAt: Object.keys(rows).length === 0 ? null : d.savedAt };
    });
  };

  if (!supplierId) return <NoSupplierIdentity />;
  if (inventory.isPending || capacity.isPending || publication.isPending)
    return <LoadingState breadcrumb={crumb} />;
  if (inventory.isError)
    return (
      <ErrorState breadcrumb={crumb} error={inventory.error} onRetry={() => inventory.refetch()} />
    );

  const own = (inventory.data?.items ?? []).filter((p) => p.supplierId === supplierId);
  if (own.length === 0)
    return (
      <EmptyState
        breadcrumb={crumb}
        title={t('wk.title')}
        subtitle={t('wk.subtitle')}
        message={t('wk.hint.prefill')}
      />
    );

  // A supplier whose figures arrive by pull does not use this page (the Stock
  // page shows the sync, MR-1 B2) — say so rather than offer a second write.
  if (own.some((p) => p.apiConnected))
    return (
      <AppShellV2>
        <PageHeader breadcrumb={crumb} title={t('wk.title')} subtitle={t('wk.subtitle')} />
        <div
          className="bg-bg-surface border border-border-subtle rounded-lg p-4"
          data-testid="weekly-api"
          role="status"
        >
          <p className="text-base font-semibold text-text-primary mb-1">{t('wk.api.title')}</p>
          <p className="text-sm text-text-secondary">{t('wk.api.body')}</p>
          <Link
            to="/supplier/inventory"
            className="text-sm text-action-hover hover:underline mt-2 inline-block"
          >
            {t('hub.nav.sup.stock')}
          </Link>
        </div>
      </AppShellV2>
    );

  const stock = weeklyUpdateStatus(supplierId, own, nowIso, calendar, settings);
  const dailyFeedstock = own.some((p) => p.pullAgreement === true);
  const feedstockStatus = feedstockCycleStatus(
    supplierId,
    own.map((p) => ({
      supplierId: p.supplierId,
      materialCode: p.materialCode,
      feedstockRecordedAt: p.feedstock?.recordedAt ?? null
    })),
    nowIso,
    calendar,
    settings,
    dailyFeedstock
  );
  const progress = weeklyProgress({ positions: own, stockUpdated: stock.updated });

  /** The figures the table shows for a material: its edits, else its last confirmation. */
  const formOf = (/** @type {InventoryPosition} */ p) => edits[p.materialCode] ?? rowFormOf(p);
  /** The figures an edit is measured against: the saved draft, else the last confirmation. */
  const baseOf = (/** @type {InventoryPosition} */ p) => draft.rows[p.materialCode] ?? rowFormOf(p);
  /** @param {InventoryPosition} p */
  const confirmedNow = (p) =>
    materialConfirmed({
      stockUpdated: stock.updated.includes(p.materialCode),
      feedstockUpdated: feedstockStatus.updated.includes(p.materialCode),
      feedstockApplies: feedstockApplies(p)
    });
  /** Edited since the last save (or since the last confirmation, with no draft). @param {InventoryPosition} p */
  const unsavedNow = (p) => edits[p.materialCode] !== undefined && !sameRow(formOf(p), baseOf(p));
  /** The figures on screen differ from the last confirmation. @param {InventoryPosition} p */
  const differsNow = (p) => !sameRow(formOf(p), rowFormOf(p));
  /** @param {InventoryPosition} p */
  const draftedNow = (p) => draft.rows[p.materialCode] !== undefined;
  /** @param {InventoryPosition} p */
  const statusOf = (p) =>
    unsavedNow(p)
      ? 'changed'
      : draftedNow(p)
        ? 'draft'
        : confirmedNow(p)
          ? 'confirmed'
          : 'toConfirm';
  /** @param {InventoryPosition} p */
  const problemOf = (p) => rowProblemOf(formOf(p));

  const heldStock = stockAvailability.kind === 'held';
  const heldFeedstock = feedstockAvailability.kind === 'held';
  const heldDa = daAvailability.kind === 'held';
  const anyFeedstock = own.some(feedstockApplies);
  // EVERY entrance that writes is held by every verb it dispatches (the
  // ENTRANCE is the unit): the week button and the upload each need the stock
  // verb, the feedstock verb where a packaging material is held, and — for the
  // week — the DA confirmation.
  const heldWrite = heldStock && (heldFeedstock || !anyFeedstock);
  const today = dayOf(nowIso);
  const busy = working || stockCommand.isPending || feedstockCommand.isPending;

  /** @param {string | null | undefined} reason */
  const reasonText = (reason) =>
    refusalText(reason ?? undefined) ?? reason ?? t('inv.refusal.generic');

  /**
   * Write one material's figures through the existing verbs.
   * @param {InventoryPosition} p
   * @param {RowForm} form a VALID form
   * @returns {Promise<{ ok: true } | { ok: false; reason: string }>}
   */
  const writeMaterial = async (p, form) => {
    try {
      const figures = declareFiguresOf(form);
      const result = await stockCommand.mutateAsync({
        verb: 'declare',
        channel: 'manual',
        supplierId,
        materialCode: p.materialCode,
        ...figures
      });
      if (result.status === 'failed') return { ok: false, reason: reasonText(result.reason) };
      if (feedstockApplies(p) && form.feedstock.trim() !== '') {
        const feedResult = await feedstockCommand.mutateAsync({
          supplierId,
          materialCode: p.materialCode,
          feedstockQty: qtyOf(form.feedstock) ?? 0,
          confirmedOn: today,
          note: ''
        });
        if (feedResult.status === 'failed') {
          const code = feedstockRefusalOf(feedResult.reason ?? undefined);
          return {
            ok: false,
            reason:
              code === null
                ? reasonText(feedResult.reason)
                : t(`fsConfirm.refusal.${code}`, { max: FEEDSTOCK_RULES.noteMaxLength })
          };
        }
      }
      return { ok: true };
    } catch (err) {
      // A scope refusal is thrown, not returned.
      const code = /** @type {{ code?: string } | null} */ (err)?.code;
      return {
        ok: false,
        reason: code === 'SCOPE_DENIED' ? t('inv.refusal.notAssigned') : t('inv.refusal.generic')
      };
    }
  };

  /** The row's own button. @param {InventoryPosition} p */
  const confirmMaterial = async (p) => {
    const form = formOf(p);
    clearRefusal(p.materialCode);
    setBanner(null);
    if (rowProblemOf(form) !== null) {
      setInvalid((list) => [...new Set([...list, p.materialCode])]);
      return;
    }
    markValid([p.materialCode]);
    const result = await writeMaterial(p, form);
    if (!result.ok) {
      setRefusals((r) => ({
        ...r,
        [p.materialCode]: t('wk.refusal.row', { reason: result.reason })
      }));
      return;
    }
    leaveDraft([p.materialCode]);
  };

  // ── Save as draft (change 5): nothing is sent, nothing is confirmed ────────
  const unsavedCodes = own.filter(unsavedNow).map((p) => p.materialCode);
  const draftCodes = Object.keys(draft.rows);
  const saveDraft = () => {
    if (draft.key === null || unsavedCodes.length === 0) return;
    const rows = { ...draft.rows };
    for (const p of own.filter(unsavedNow)) {
      // Back to the last confirmed figures is no draft at all.
      if (sameRow(formOf(p), rowFormOf(p))) delete rows[p.materialCode];
      else rows[p.materialCode] = formOf(p);
    }
    const savedAt = sdcClock.now();
    const stored = writeWeeklyDraft(draft.key, { savedAt, rows });
    if (!stored) {
      setBanner({ kind: 'bad', title: t('wk.draft.saveFailed') });
      return;
    }
    setBanner(null);
    setDraft({
      ...draft,
      rows,
      savedAt: Object.keys(rows).length === 0 ? null : savedAt,
      unreadable: false
    });
  };
  const discardDraft = () => {
    if (draft.key === null) return;
    writeWeeklyDraft(draft.key, { savedAt: '', rows: {} });
    setEdits((prev) => {
      const next = { ...prev };
      for (const c of draftCodes) delete next[c];
      return next;
    });
    markValid(draftCodes);
    setDraft({ ...draft, rows: {}, savedAt: null, unreadable: false });
  };

  const plans = (capacity.data?.items ?? []).filter((p) => p.supplierId === supplierId);
  // BL-488 — the same rule Supplier home counts: only the groups that wait
  // (Not started or Update needed); a Gap group was already answered.
  const groupsToConfirm = plans.filter(isCapacityConfirmationDue).length;

  const duePos = (pos.data?.items ?? []).filter(
    (/** @type {PurchaseOrder} */ po) => po.supplierId === supplierId && isAwaitingResponse(po)
  );
  const pub = publication.data ?? null;
  const foresight =
    pub === null
      ? []
      : foresightPublishedInWeek(
          (commitments.data?.items ?? []).map((l) => ({
            materialCode: l.materialCode,
            periodBucket: l.periodBucket,
            publishedAt: l.publishedAt
          })),
          pub.week,
          weekEndOf(pub.week)
        );
  const carried = carriedForwardItems({
    duePurchaseOrderCount: duePos.length,
    foresightCount: foresight.length
  });

  const publishedOwn =
    pub === null
      ? []
      : publishedMaterialsOf(
          [...pub.materialCodes],
          own.map((p) => p.materialCode)
        );
  const weekConfirmed = weekDone ?? pub?.confirmedAt ?? null;
  const weekDisabled = !heldDa || !heldWrite || pub === null || weekConfirmed !== null || busy;

  // ── Confirm the week (change 2): every material still to confirm, then the week ─
  const confirmWeek = async () => {
    if (weekDisabled || pub === null) return;
    setBanner(null);
    setRefusals({});
    const targets = own.filter((p) => !confirmedNow(p) || differsNow(p));
    const forms = new Map(own.map((p) => [p.materialCode, formOf(p)]));
    const bad = targets.filter((p) => rowProblemOf(formOf(p)) !== null);
    if (bad.length > 0) {
      setInvalid(bad.map((p) => p.materialCode));
      setBanner({
        kind: 'bad',
        title: t('wk.msg.nothing'),
        lines: bad.map((p) =>
          t('wk.msg.line', {
            material: p.materialCode,
            problem: t(`wk.problem.${rowProblemOf(formOf(p))}`)
          })
        ),
        testId: 'weekly-message-invalid'
      });
      return;
    }
    setInvalid([]);
    setWorking(true);
    try {
      let done = 0;
      let failed = 0;
      for (const p of targets) {
        const form = forms.get(p.materialCode) ?? formOf(p);
        const result = await writeMaterial(p, form);
        if (result.ok) {
          done += 1;
          leaveDraft([p.materialCode]);
        } else {
          failed += 1;
          setRefusals((r) => ({
            ...r,
            [p.materialCode]: t('wk.refusal.row', { reason: result.reason })
          }));
        }
      }
      if (failed > 0) {
        setBanner({
          kind: 'bad',
          title: t('wk.msg.partialTitle'),
          body: t('wk.msg.partialBody', { done, failed }),
          testId: 'weekly-message-partial'
        });
        return;
      }
      /** @type {{ materialCode: string; soh: number }[]} */
      const soh = [];
      for (const code of publishedOwn) {
        const value = qtyOf(forms.get(code)?.soh ?? '');
        if (value === null) return;
        soh.push({ materialCode: code, soh: value });
      }
      if (soh.length === 0) {
        setBanner({ kind: 'bad', title: t('wk.week.noPublication') });
        return;
      }
      const result = await daConfirm.mutateAsync({
        supplierId,
        week: pub.week,
        publicationId: pub.publicationId,
        soh
      });
      if (result.status === 'failed') {
        setBanner({
          kind: 'bad',
          title: t('wk.week.failed'),
          body: reasonText(result.reason),
          testId: 'weekly-week-refusal'
        });
        return;
      }
      setWeekDone(pub.week);
      setBanner({
        kind: 'good',
        title: t('wk.week.done', { week: isoWeek(pub.week) }),
        body: t('wk.week.sees'),
        testId: 'weekly-week-done'
      });
    } finally {
      setWorking(false);
    }
  };

  // ── Template download and upload (change 3) ────────────────────────────────
  const downloadTemplate = async () => {
    const { writeWeeklyTemplate } = await import('@services/sdc/writeWeeklyTemplate');
    const blob = await writeWeeklyTemplate({
      headers: [
        t('wk.tpl.code'),
        t('wk.tpl.description'),
        t('wk.tpl.soh'),
        t('wk.tpl.qty'),
        t('wk.tpl.date'),
        t('wk.tpl.feedstock')
      ],
      rows: templateRowsOf(
        own.map((p) => ({
          materialCode: p.materialCode,
          materialLabel: p.materialLabel,
          form: rowFormOf(p)
        }))
      ),
      sheetName: t('wk.tpl.sheet'),
      instructionSheetName: t('wk.tpl.instructionsSheet'),
      instructionLines: [t('wk.tpl.i1'), t('wk.tpl.i2'), t('wk.tpl.i3'), t('wk.tpl.i4')]
    });
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = templateFileName(pub === null ? isoWeek(today) : isoWeek(pub.week));
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  /** @param {File | undefined} file */
  const handleFile = async (file) => {
    if (!file || !heldWrite) return;
    setBanner(null);
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setBanner({
        kind: 'bad',
        title: t('wk.upload.error.notXlsx'),
        testId: 'weekly-upload-error'
      });
      return;
    }
    setWorking(true);
    try {
      const book = await parseWorkbook(file);
      if (!book.ok) {
        setBanner({
          kind: 'bad',
          title: t(
            book.reason === 'EMPTY_SHEET' ? 'wk.upload.error.empty' : 'wk.upload.error.unreadable'
          ),
          testId: 'weekly-upload-error'
        });
        return;
      }
      const read = readTemplateRows(
        book.rows.map((r) => book.headers.map((h) => r[h] ?? '')),
        own.map((p) => p.materialCode)
      );
      /** @type {string[]} */
      const lines = [];
      /** @param {number} row @param {string} material @param {string} reason */
      const refusedLine = (row, material, reason) =>
        material === ''
          ? t('wk.upload.refusedNoCode', { row, reason })
          : t('wk.upload.refused', { row, material, reason });
      for (const r of read.refused)
        lines.push(refusedLine(r.row, r.materialCode, t(`wk.problem.${r.reason}`)));
      let done = 0;
      for (const m of read.accepted) {
        const p = own.find((x) => x.materialCode === m.materialCode);
        if (!p) continue;
        const result = await writeMaterial(p, m.form);
        if (result.ok) {
          done += 1;
          clearRefusal(p.materialCode);
          leaveDraft([p.materialCode]);
        } else lines.push(refusedLine(m.row, m.materialCode, result.reason));
      }
      markValid(own.map((p) => p.materialCode));
      setUploadOpen(false);
      setBanner({
        kind: done > 0 ? 'good' : 'bad',
        title: done > 0 ? t('wk.upload.done', { count: done }) : t('wk.upload.nothing'),
        ...(lines.length > 0 ? { lines, body: t('wk.upload.fixHint') } : {}),
        testId: 'weekly-upload-result'
      });
    } finally {
      setWorking(false);
    }
  };

  // BL-483 — the one deadline: the first publication of a weekly plan sets it
  // (`supplierWeeklyPublication.dueAt` reads `daDeadlinePublication`).
  const confirmationDue = pub === null ? null : pub.dueAt;
  const stockCutoff = daStockCutoffAt(nowIso, calendar, settings);
  const stockDay = t(`adminSet.unit.weekday.${settings.cutoffDay}`);

  return (
    <AppShellV2>
      <PageHeader
        breadcrumb={crumb}
        title={t('wk.title')}
        subtitle={t('wk.subtitle')}
        actionsOnTitleLine
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={Download}
              data-testid="weekly-download"
              onClick={() => void downloadTemplate()}
            >
              {t('wk.header.download')}
            </Button>
            <Button
              variant="secondary"
              icon={Upload}
              disabled={!heldWrite || busy}
              data-testid="weekly-upload-open"
              onClick={() => setUploadOpen((open) => !open)}
            >
              {t('wk.header.upload')}
            </Button>
          </div>
        }
      />
      <div data-testid="supplier-weekly">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {pub === null && (
            <span className="text-sm text-text-primary" data-testid="weekly-publication">
              {t('wk.noPublication')}
            </span>
          )}
          {confirmationDue !== null && (
            <span
              className="inline-flex items-center rounded-sm border border-warning/30 bg-warning-soft px-2 py-0.5 text-xs text-warning-hover"
              data-testid="weekly-plan-due"
            >
              {t('wk.due.confirmation')} · <Data>{formatDateTime(confirmationDue)}</Data>
            </span>
          )}
          {pub !== null && pub.planUpdatedAt !== null && (
            <span data-testid="weekly-plan-updated">
              <StatusPill variant="info">
                {t('wk.plan.updated', { date: formatDate(pub.planUpdatedAt) })}
              </StatusPill>
            </span>
          )}
          {pub !== null && pub.overdueWeek !== null && (
            <span data-testid="weekly-plan-overdue">
              <StatusPill variant="danger">
                {t('wk.plan.overdue', { date: formatDate(pub.overdueWeek) })}
              </StatusPill>
            </span>
          )}
          {pub !== null && pub.carriedFromWeek !== null && (
            <span data-testid="weekly-plan-carried-forward">
              <StatusPill variant="neutral">
                {t('wk.plan.carriedForward', { week: weekLabel(pub.carriedFromWeek) })}
              </StatusPill>
            </span>
          )}
          <span className="inline-flex items-center rounded-sm border border-border-subtle bg-bg-hover px-2 py-0.5 text-xs text-text-secondary">
            {t('wk.due.stock', { day: stockDay })} · <Data>{formatDateTime(stockCutoff)}</Data>
          </span>
        </div>

        {banner !== null && (
          <div
            role={banner.kind === 'bad' ? 'alert' : 'status'}
            data-testid="weekly-message"
            className={`flex items-start gap-3 rounded-md px-4 py-3 mb-4 text-sm ${
              banner.kind === 'good'
                ? 'bg-success-soft text-success'
                : banner.kind === 'bad'
                  ? 'bg-danger-soft text-danger'
                  : 'bg-action-soft text-action-hover'
            }`}
          >
            <div className="flex-1 space-y-1" data-testid={banner.testId}>
              <p className="font-semibold">{banner.title}</p>
              {banner.lines?.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {banner.body !== undefined && <p>{banner.body}</p>}
            </div>
            <button
              type="button"
              className="underline bg-transparent border-0 cursor-pointer"
              data-testid="weekly-message-close"
              onClick={() => setBanner(null)}
            >
              {t('wk.msg.close')}
            </button>
          </div>
        )}

        <section className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm mb-4">
          <header className="px-4 py-3 border-b border-border-subtle flex flex-wrap items-center gap-3">
            <h2 className="text-section text-text-primary">{t('wk.table.title')}</h2>
            <span data-testid="weekly-count">
              <StatusPill variant={progress.confirmed === progress.total ? 'success' : 'warning'}>
                {t('wk.count', { confirmed: progress.confirmed, total: progress.total })}
              </StatusPill>
            </span>
            <span className="flex-1" />
            <Button
              variant="secondary"
              disabled={unsavedCodes.length === 0 || busy}
              data-testid="weekly-save-draft"
              onClick={saveDraft}
            >
              {t('wk.draft.save')}
            </Button>
            <Button
              variant="outline"
              disabled={weekDisabled}
              data-testid="weekly-confirm-week"
              onClick={() => void confirmWeek()}
            >
              {t('wk.week.confirm')}
            </Button>
          </header>
          <div className="px-4 py-3 space-y-3">
            {!heldStock && (
              <HandoffNotice availability={stockAvailability} testId="handoff-weekly-stock" />
            )}
            {!heldFeedstock && anyFeedstock && (
              <HandoffNotice
                availability={feedstockAvailability}
                testId="handoff-weekly-feedstock"
              />
            )}
            {!heldDa && <HandoffNotice availability={daAvailability} testId="handoff-weekly-da" />}

            {uploadOpen && (
              <div
                className={`flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed p-4 ${
                  dragging ? 'border-action bg-action-soft' : 'border-border-input bg-bg-hover'
                }`}
                data-testid="weekly-upload-panel"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void handleFile(e.dataTransfer.files[0]);
                }}
              >
                <div className="flex-1 basis-80 space-y-1">
                  <p className="text-sm font-semibold text-text-primary">{t('wk.upload.title')}</p>
                  <p className="text-sm text-text-secondary">{t('wk.upload.hint')}</p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  data-testid="weekly-upload-file"
                  aria-label={t('wk.upload.choose')}
                  onChange={(e) => {
                    const input = e.target;
                    // Cleared once read, so choosing the same file again re-runs it.
                    void handleFile(input.files?.[0]).then(() => {
                      input.value = '';
                    });
                  }}
                />
                <Button
                  variant="outline"
                  disabled={busy}
                  data-testid="weekly-upload-choose"
                  onClick={() => fileRef.current?.click()}
                >
                  {t('wk.upload.choose')}
                </Button>
                <Button
                  variant="secondary"
                  data-testid="weekly-upload-cancel"
                  onClick={() => setUploadOpen(false)}
                >
                  {t('wk.upload.cancel')}
                </Button>
                {busy && (
                  <p className="basis-full text-sm text-text-tertiary">{t('wk.upload.reading')}</p>
                )}
              </div>
            )}

            {draft.unreadable && (
              <p className="text-sm text-danger" role="alert" data-testid="weekly-draft-unreadable">
                {t('wk.draft.unreadable')}
              </p>
            )}
            {draftCodes.length > 0 && draft.savedAt !== null && (
              <div
                className="flex flex-wrap items-center gap-3 rounded-md bg-bg-hover px-3 py-2 text-sm text-text-secondary"
                data-testid="weekly-draft-line"
              >
                <span>{t('wk.draft.line', { when: formatDateTime(draft.savedAt) })}</span>
                <span className="text-xs text-text-tertiary">{t('wk.draft.browser')}</span>
                <button
                  type="button"
                  className="text-action-hover underline bg-transparent border-0 p-0 cursor-pointer"
                  data-testid="weekly-draft-discard"
                  onClick={discardDraft}
                >
                  {t('wk.draft.discard')}
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <StockHead />
                <tbody>
                  {own.map((p) => {
                    const form = formOf(p);
                    const status = statusOf(p);
                    const problem = problemOf(p);
                    const marked = invalid.includes(p.materialCode);
                    const last = lastConfirmedAt(p.lastUpdatedAt, p.feedstock?.recordedAt ?? null);
                    const rowHeld = heldStock && (!feedstockApplies(p) || heldFeedstock);
                    /** @param {Partial<RowForm>} patch */
                    const edit = (patch) => {
                      markValid([p.materialCode]);
                      setEdits((prev) => ({
                        ...prev,
                        [p.materialCode]: { ...(prev[p.materialCode] ?? rowFormOf(p)), ...patch }
                      }));
                    };
                    return (
                      <tr
                        key={p.materialCode}
                        className="border-t border-border-subtle align-top"
                        data-testid={`weekly-row-${p.materialCode}`}
                      >
                        <td className="py-1.5">
                          <Data className="text-xs font-bold text-text-primary">
                            {p.materialCode}
                          </Data>
                          <span className="ml-2 text-text-primary">{p.materialLabel}</span>
                        </td>
                        <td className="py-1.5 text-right whitespace-nowrap">
                          <NumberInput
                            className={`${INPUT_CLASS} ${borderOf(marked && problem === 'sohInvalid')}`}
                            aria-label={t('wk.field.sohFor', { material: p.materialCode })}
                            aria-invalid={(marked && problem === 'sohInvalid') || undefined}
                            aria-describedby={
                              marked && problem === 'sohInvalid'
                                ? `weekly-problem-${p.materialCode}`
                                : undefined
                            }
                            data-testid={`weekly-soh-${p.materialCode}`}
                            value={form.soh}
                            onChange={(v) => edit({ soh: v })}
                          />
                        </td>
                        <td className="py-1.5 pl-4">
                          <RunsCell
                            code={p.materialCode}
                            runs={form.runs}
                            open={openRuns[p.materialCode] === true}
                            bad={marked}
                            onToggle={() =>
                              setOpenRuns((o) => ({ ...o, [p.materialCode]: !o[p.materialCode] }))
                            }
                            onRuns={(runs) => {
                              if (runs.length > form.runs.length)
                                setOpenRuns((o) => ({ ...o, [p.materialCode]: true }));
                              edit({ runs });
                            }}
                          />
                        </td>
                        <td className="py-1.5 text-right whitespace-nowrap">
                          {feedstockApplies(p) ? (
                            <NumberInput
                              placeholder={t('wk.feedstock.optional')}
                              className={`${INPUT_CLASS} ${borderOf(marked && problem === 'feedstockInvalid')}`}
                              aria-label={t('wk.field.feedstockFor', {
                                material: p.materialCode
                              })}
                              data-testid={`weekly-feedstock-${p.materialCode}`}
                              value={form.feedstock}
                              onChange={(v) => edit({ feedstock: v })}
                            />
                          ) : (
                            <span className="text-xs text-text-tertiary">
                              {t('wk.hint.feedstockRaw')}
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 pl-4 whitespace-nowrap">
                          <Data
                            className="text-xs text-text-tertiary"
                            data-testid={`weekly-last-${p.materialCode}`}
                          >
                            {last === null ? t('wk.last.never') : formatDate(last)}
                          </Data>
                        </td>
                        <td className="py-1.5 whitespace-nowrap">
                          <span data-testid={`weekly-status-${p.materialCode}`}>
                            <StatusPill
                              variant={
                                status === 'confirmed'
                                  ? 'success'
                                  : status === 'changed'
                                    ? 'info'
                                    : status === 'draft'
                                      ? 'neutral'
                                      : 'warning'
                              }
                            >
                              {t(`wk.status.${status}`)}
                            </StatusPill>
                          </span>
                          {refusals[p.materialCode] !== undefined && (
                            <p
                              role="alert"
                              className="text-xs text-danger mt-1 max-w-xs whitespace-normal"
                              data-testid={`weekly-refusal-${p.materialCode}`}
                            >
                              {refusals[p.materialCode]}
                            </p>
                          )}
                        </td>
                        <td className="py-1.5 text-right whitespace-nowrap">
                          {marked && problem !== null && (
                            <p
                              className="text-xs text-danger mb-1 max-w-xs whitespace-normal"
                              id={`weekly-problem-${p.materialCode}`}
                              data-testid={`weekly-problem-${p.materialCode}`}
                            >
                              {t(`wk.problem.${problem}`)}
                            </p>
                          )}
                          <Button
                            variant="outline"
                            className="!px-3 !py-1 text-xs"
                            disabled={!rowHeld || busy || status === 'confirmed'}
                            aria-label={t('wk.action.confirmFor', {
                              material: p.materialCode
                            })}
                            data-testid={`weekly-confirm-${p.materialCode}`}
                            onClick={() => void confirmMaterial(p)}
                          >
                            {t('wk.action.confirm')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-text-tertiary">{t('wk.hint.prefill')}</p>
          </div>
        </section>

        <section
          className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm mb-4"
          data-testid="weekly-capacity"
        >
          <header className="px-4 py-3 border-b border-border-subtle flex flex-wrap items-baseline gap-2">
            <h2 className="text-section text-text-primary">{t('wk.capacity.title')}</h2>
            {groupsToConfirm > 0 && (
              <span className="text-sm text-text-secondary">
                · {t('wk.capacity.still', { count: groupsToConfirm })}
              </span>
            )}
          </header>
          <div className="px-4 py-3 space-y-2">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <CapacityHead />
                <tbody>
                  {plans.map((plan) => {
                    const status = planStatus(plan);
                    const lastChanged = capacityLastChanged(plan);
                    return (
                      <tr
                        key={plan.planningGroupId}
                        className="border-t border-border-subtle"
                        data-testid={`weekly-group-${plan.planningGroupId}`}
                      >
                        <td className="py-1.5 text-text-primary">
                          {groupLabel(plan.planningGroupId)}
                        </td>
                        <td className="py-1.5 text-text-tertiary">
                          {status === 'notStarted'
                            ? t('wk.capacity.notStarted')
                            : t('wk.capacity.same')}
                        </td>
                        <td className="py-1.5 whitespace-nowrap">
                          <Data
                            className="text-xs text-text-tertiary"
                            data-testid={`weekly-changed-${plan.planningGroupId}`}
                          >
                            {lastChanged === null
                              ? t('wk.capacity.notYet')
                              : formatDate(lastChanged)}
                          </Data>
                        </td>
                        <td className="py-1.5">
                          <CapacityStatusPill status={status} />
                        </td>
                        <td className="py-1.5 text-right whitespace-nowrap">
                          <Link
                            to={`/supplier/capacity?group=${encodeURIComponent(plan.planningGroupId)}`}
                            className="text-sm text-action-hover hover:underline"
                            data-testid={`weekly-open-${plan.planningGroupId}`}
                          >
                            {t('wk.capacity.open')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-text-tertiary">{t('wk.capacity.note')}</p>
          </div>
        </section>

        <section
          className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm mb-4 px-4 py-3 space-y-2"
          data-testid="weekly-carry"
        >
          <h2 className="text-section text-text-primary">{t('wk.carry.title')}</h2>
          <p className="text-sm text-text-secondary">{t('wk.carry.hint')}</p>
          <dl className="grid gap-3 sm:grid-cols-3">
            {carried.map((item) => (
              <div key={item.kind} data-testid={`weekly-carry-${item.kind}`}>
                <dt className="text-label text-text-tertiary uppercase">
                  {item.kind === 'demandAnticipation'
                    ? t('wk.carry.da')
                    : item.kind === 'purchaseOrders'
                      ? t('wk.carry.pos')
                      : t('wk.carry.foresight')}
                </dt>
                <dd className="text-sm text-text-primary">
                  {item.kind === 'demandAnticipation' &&
                    (pub === null
                      ? t('wk.carry.daNone')
                      : t('wk.carry.daValue', { week: weekLabel(pub.week) }))}
                  {item.kind === 'purchaseOrders' && (
                    <>
                      {t('wk.carry.posValue', { count: item.count ?? 0 })}
                      {' · '}
                      <Link
                        to="/supplier/orders"
                        className="text-action-hover hover:underline"
                        data-testid="weekly-open-orders"
                      >
                        {t('wk.carry.openOrders')}
                      </Link>
                    </>
                  )}
                  {item.kind === 'foresight' &&
                    ((item.count ?? 0) === 0 ? (
                      t('wk.carry.foresightNone')
                    ) : (
                      <>
                        {t('wk.carry.foresightCount', { count: item.count ?? 0 })}
                        {' · '}
                        <Link
                          to="/supplier/forecasts"
                          className="text-action-hover hover:underline"
                          data-testid="weekly-open-foresight"
                        >
                          {t('wk.carry.openForesight')}
                        </Link>
                      </>
                    ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </AppShellV2>
  );
};

export default SupplierWeekly;
